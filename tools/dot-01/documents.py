"""Read each source without editing it. Keep the source order in the page map."""
from contextlib import closing
from dataclasses import dataclass
from io import BytesIO

from PIL import Image, ImageChops, ImageOps
import pypdfium2 as pdfium
from pypdf import PdfReader, PdfWriter
from reportlab.pdfgen.canvas import Canvas

from evidence import Evidence, FOOTER_START, HEADER_END, native_text


PREVIEW_SIZE = (160, 220)


@dataclass
class Sheet:
    file: str
    index: int
    source: int
    evidence: Evidence
    edges: str
    ratio: float | None
    preview: bytes | None

    def mapping(self, ready):
        e = self.evidence
        return {
            "file": self.file, "fileIndex": self.index, "sourcePage": self.source,
            "printedPage": e.number, "total": e.total, "rotation": e.rotation,
            "confidence": e.confidence, "outputPage": e.number if ready else None,
            "edges": self.edges, "issues": e.issues,
        }


def preview(gray):
    return gray.resize(PREVIEW_SIZE, Image.Resampling.BOX).tobytes()


def repeated_body(pages):
    """A repeated scan can have a new page number stamped in the margin."""
    w, h = PREVIEW_SIZE
    region = (0, round(h * HEADER_END), w, round(h * FOOTER_START))
    seen = []
    for page in pages:
        number = page.evidence.number
        if number is None or page.evidence.rotation is None:
            continue
        body = Image.frombytes("L", PREVIEW_SIZE, page.preview).crop(region)
        if body.getextrema()[0] >= 180:
            continue  # Don't treat matching empty space as a repeated scan.
        for earlier_number, earlier in seen:
            # Allow small JPEG rounding errors, but require agreement at every pixel.
            if number != earlier_number and ImageChops.difference(body, earlier).getextrema()[1] <= 8:
                return True
        seen.append((number, body))
    return False


def measure(name, index, source, gray, evidence, cropped=False):
    e = evidence
    if e.rotation is None:
        e.issues.append("orientation_unknown")
    if e.number is None:
        e.issues.append("printed_page_unknown")
    if e.total is None:
        e.issues.append("total_unknown")

    # Inspect the original edges. Cropping for OCR never changes the reading copy.
    bbox = gray.point(lambda p: 255 if p < 180 else 0).getbbox()
    w, h = gray.size
    if cropped or (bbox and min(bbox[0]/w, bbox[1]/h, 1-bbox[2]/w, 1-bbox[3]/h) < .006):
        edges = "suspected_cut"
        e.issues.append("possible_crop")
    elif not bbox or e.number is None:
        edges = "unknown"
        e.issues.append("crop_unknown")
    else:
        edges = "no_visible_cut"
    upright = gray.rotate(-(e.rotation or 0), expand=True)
    return Sheet(name, index, source, e, edges, upright.width / upright.height, preview(upright))


def image_from(data, name):
    kind = "PNG" if name.lower().endswith(".png") else "JPEG"
    with Image.open(BytesIO(data), formats=[kind]) as im:
        if getattr(im, "is_animated", False):
            raise ValueError("multiple_frames")
        display = ImageOps.exif_transpose(im).convert("RGBA")
        canvas = Image.new("RGB", display.size, "white")
        canvas.paste(display, mask=display.getchannel("A"))
        return canvas


def inspect_source(name, index, data, ocr):
    if not name.lower().endswith(".pdf"):
        gray = image_from(data, name).convert("L")
        return [measure(name, index, 1, gray, ocr.inspect(gray))]

    reader = PdfReader(BytesIO(data), strict=True)
    if reader.is_encrypted or not reader.pages:
        raise ValueError("unreadable_pdf")
    result = []
    with pdfium.PdfDocument(data) as doc:
        if len(doc) != len(reader.pages):
            raise ValueError("page_count_conflict")
        for n in range(len(doc)):
            try:
                with closing(doc[n]) as page:
                    if min(page.get_size()) <= 0:
                        raise ValueError("empty_page_box")
                    scale = min(3, 2400 / max(page.get_size()))
                    with closing(page.render(scale=scale)) as bitmap:
                        gray = bitmap.to_pil().convert("L")
                        e = native_text(page, bitmap, gray)
                    if not e.number and not e.issues and (e.rotation is None or
                            any(page.get_objects(filter=[pdfium.raw.FPDF_PAGEOBJ_IMAGE]))):
                        e = ocr.inspect(gray)
                    cropped = any(abs(a-b) > .5 for a,b in zip(page.get_bbox(), page.get_mediabox()))
                    result.append(measure(name, index, n+1, gray, e, cropped))
            except Exception:
                # The page tree is readable, so keep this physical slot and continue.
                failure = Evidence(issues=["unreadable_page"])
                result.append(Sheet(name, index, n+1, failure, "unknown", None, None))
    return result


def check_set(pages, *, all_readable):
    """A known total and a bijection to 1..N are necessary but not sufficient."""
    issues = {code for p in pages for code in p.evidence.issues}
    missing = None
    numbered = [p.evidence.number for p in pages if p.evidence.number is not None]
    totals = {p.evidence.total for p in pages if p.evidence.total is not None}
    if len(numbered) != len(set(numbered)):
        issues.add("duplicate_number")
    if len(totals) > 1:
        issues.update(["inconsistent_totals", "possible_mixed_papers"])
    elif all_readable and totals and len(numbered) == len(pages) and all(p.evidence.total for p in pages):
        expected = set(range(1, next(iter(totals)) + 1))
        missing = sorted(expected.difference(numbered))
        if missing:
            issues.add("missing_pages")
        if set(numbered).difference(expected):
            issues.add("inconsistent_totals")
    pages = [p for p in pages if p.preview is not None]
    if len(pages) > 1:
        titles = {p.evidence.title for p in pages if p.evidence.title}
        if len(titles) > 1:
            issues.add("possible_mixed_papers")
        if not all(p.evidence.title for p in pages):
            issues.add("identity_unknown")
        if max(p.ratio for p in pages) > min(p.ratio for p in pages) * 1.04:
            issues.add("inconsistent_geometry")
        if any(p.preview == earlier.preview for i,p in enumerate(pages) for earlier in pages[:i]):
            issues.add("duplicate_image")
        if repeated_body(pages):
            issues.add("possible_duplicate_body")
    return sorted(issues), missing


def image_page(data, name, rotation):
    upright = image_from(data, name).rotate(-rotation, expand=True)
    scale = 842 / max(upright.size)
    w, h = upright.width * scale, upright.height * scale
    buf = BytesIO()
    canvas = Canvas(buf, pagesize=(w, h), invariant=1)
    canvas.drawInlineImage(upright, 0, 0, width=w, height=h)
    canvas.save()
    return PdfReader(buf).pages[0]


def reading_copy(pages, sources):
    ordered = sorted(pages, key=lambda p: p.evidence.number)
    if [p.evidence.number for p in ordered] != list(range(1, len(ordered)+1)):
        raise ValueError("invalid_order")
    out = PdfWriter()
    readers = {}
    for p in ordered:
        data = sources[p.index]
        if p.file.lower().endswith(".pdf"):
            if p.index not in readers:
                readers[p.index] = PdfReader(BytesIO(data), strict=True)
            added = out.add_page(readers[p.index].pages[p.source-1])
            added.rotate(p.evidence.rotation)
        else:
            out.add_page(image_page(data, p.file, p.evidence.rotation))
    content = BytesIO()
    out.write(content)
    result = content.getvalue()
    # Reopen the result and check that each full page resembles its upright source.
    with pdfium.PdfDocument(result) as doc:
        if len(doc) != len(ordered):
            raise ValueError("output_count")
        for i, p in enumerate(ordered):
            with closing(doc[i]) as page:
                with closing(page.render(scale=min(3, 2400 / max(page.get_size())))) as bitmap:
                    actual = preview(bitmap.to_pil().convert("L"))
                error = sum(abs(a-b) for a,b in zip(p.preview, actual)) / len(actual)
                if error > 4 or abs(page.get_width()/page.get_height() - p.ratio) > .005:
                    raise ValueError("output_render")
    return result
