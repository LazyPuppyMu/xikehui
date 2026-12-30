"""Synthetic material for the CLI smoke tests. Never imported by the checker."""
from io import BytesIO
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from pypdf import PdfReader, PdfWriter
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.cidfonts import UnicodeCIDFont
from reportlab.pdfgen.canvas import Canvas


def vector(path, numbers, total=3, *, title="Example Algebra Exam A", turns=None, clipped=False,
           footer=True, chinese=False, revision=0):
    buf = BytesIO()
    canvas = Canvas(buf, pagesize=(595, 842), invariant=1)
    if chinese:
        pdfmetrics.registerFont(UnicodeCIDFont("STSong-Light"))
    for index, n in enumerate(numbers):
        canvas.setFont("STSong-Light" if chinese else "Helvetica", 17)
        canvas.drawCentredString(298, 790, title[index] if isinstance(title, list) else title)
        if footer:
            mark = f"第 {n} 页  共 {total} 页" if chinese else f"Page {n} of {total}"
            canvas.drawCentredString(298, 39, mark)
        canvas.setFont("Helvetica", 20)
        canvas.drawString(72, 590, f"Synthetic panel {n} / revision {revision}")
        canvas.rect(72, 370, n * 60, 130, fill=1)
        canvas.setFont("Helvetica", 10)
        canvas.setFillGray(.55)
        canvas.drawString(72, 96, "SYNTHETIC WATERMARK")
        canvas.showPage()
    canvas.save()
    writer = PdfWriter()
    for i, page in enumerate(PdfReader(buf).pages):
        target = writer.add_page(page)
        if turns:
            target.rotate(turns[i])
        if clipped:
            target.cropbox.lower_left = (0, 70)
    with path.open("wb") as stream:
        writer.write(stream)


def raster(path, number, *, turn=0, title="Sample Physics Paper B", footer=True, edge=False):
    im = Image.new("RGB", (1200, 1697), "white")
    draw = ImageDraw.Draw(im)
    font = "arial.ttf" if Path("C:/Windows/Fonts/arial.ttf").exists() else "DejaVuSans.ttf"
    draw.text((600, 104), title, anchor="mm", fill="black", font=ImageFont.truetype(font, 49))
    if footer:
        draw.text((600, 1600), f"Page {number} of 2", anchor="mm",
                  fill="black", font=ImageFont.truetype(font, 40))
    draw.rectangle((90, 510, 90+number*200, 730), fill=(30, 80, 125))
    draw.text((110, 1100), "SYNTHETIC", fill="#ababab", font=ImageFont.truetype(font, 35))
    if edge:
        draw.line((0, 830, 400, 830), fill="black", width=8)
    im.rotate(-turn, expand=True).save(path, quality=92)


def manifest(path, pairs, batch="demo"):
    items = [{"id": name, "files": files} for name, files in pairs]
    path.write_text(json.dumps({"batch": batch, "items": items}, ensure_ascii=False), encoding="utf-8")


def create_demo(root):
    root.mkdir()
    src = root / "in"
    src.mkdir()
    vector(src / "a.pdf", [3, 2, 1], turns=[0, 90, 180])
    vector(src / "b.pdf", [1, 3])
    manifest(root / "job.json", [("sort", ["a.pdf"]), ("gap", ["b.pdf"])])


if __name__ == "__main__":
    create_demo(Path("dot01-demo"))
