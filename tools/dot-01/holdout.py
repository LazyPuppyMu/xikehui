"""A separate set of layouts. No imports from the checker or the main sample generator."""
from io import BytesIO
from itertools import permutations
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

from PIL import Image, ImageDraw, ImageFont
from pypdf import PdfReader
import pypdfium2 as pdfium
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.cidfonts import UnicodeCIDFont
from reportlab.pdfbase.pdfmetrics import stringWidth


def compose(records):
    buf = BytesIO()
    c = Canvas(buf, invariant=1)
    for n, turn, heading, footer, kind in records:
        width, height = 420, 600
        size = (height, width) if turn % 180 else (width, height)
        c.setPageSize(size)
        c.translate(size[0]/2, size[1]/2)
        c.rotate(turn)
        c.translate(-width/2, -height/2)
        c.setFont("Times-Bold", 16)
        c.drawCentredString(210, 565, heading)
        c.setFont("Helvetica", 12)
        if kind in ("Algebra", "Biology"):
            c.drawCentredString(210, 535, kind)
        if kind == "conflict":
            c.drawRightString(395, 520, "Page 2 of 2")
        c.drawString(46, 350, f"Region {n}")
        c.drawString(46, 300, "A body fraction 1 / 7 is not a page number.")
        c.setFillColorRGB(.05, .16, .34)
        c.rect(42, 160, 57 if kind == "shared-layout" else n*57, 75, fill=1)
        c.setFillColorRGB(0, 0, 0)
        c.drawRightString(395, 24, footer)
        if kind == "masked":
            c.setFillColorRGB(1, 1, 1)
            c.rect(395 - stringWidth("0", "Helvetica", 12), 21, 10, 15, stroke=0, fill=1)
        c.showPage()
    c.save()
    return buf.getvalue()


def scanned(n, turn, *, english=False):
    size = (1050, 1500)
    im = Image.new("RGB", size, "#fdfdfb")
    ink = ImageDraw.Draw(im)
    face = "msyh.ttc" if os.name == "nt" else "DejaVuSans.ttf"
    head = "Practice Exam ORBIT" if english else "合成电路测试 乙卷"
    foot = f"Page {n} of 2" if english else f"共 3 页 第 {n} 页"
    ink.text((525, 96), head, font=ImageFont.truetype(face, 43), fill="#202020", anchor="mm")
    ink.text((525, 1410), foot, font=ImageFont.truetype(face, 34), fill="#111111", anchor="mm")
    ink.rectangle((105, 912, 105 + n*142, 1101), fill="#0e3150")
    return im.rotate(-turn, expand=True)


def run_batch(root, groups):
    items = [{"id": name, "files": files} for name, files in groups.items()]
    job = root / "test.json"
    job.write_text(json.dumps({"batch": "blind2", "items": items}), encoding="utf-8")
    cli = Path(__file__).with_name("check.py").resolve()
    result = subprocess.run([sys.executable, "-B", str(cli), "--manifest", job.name,
                             "--input", "cards", "--output", "result"],
                            cwd=root, text=True, capture_output=True, timeout=120)
    if result.returncode not in (0, 1):
        raise RuntimeError("CLI did not produce a report")
    out = root / "result"
    rows = json.loads((out / "report.json").read_bytes())["items"]
    return out, {row["id"]: row for row in rows}


class IndependentLayouts(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        temp = TemporaryDirectory(prefix="dot01-independent-")
        cls.addClassCleanup(temp.cleanup)
        root = Path(temp.name)
        src = root / "cards"
        src.mkdir()
        title = "Synthetic Exam Board 7"
        cases = {
            "content-turns": [(n, r, title, f"  {n:02d} / 04  ", "")
                              for n, r in [(4,270), (2,180), (1,90), (3,0)]],
            "different-subjects": [(1,0,title,"Page 1 of 2","Algebra"),
                                   (2,0,title,"Page 2 of 2","Biology")],
            "masked-total": [(1,0,title,"Page 1 of 10","masked")],
            "conflicting": [(1,0,title,"Page 1 of 2","conflict"), (2,0,title,"Page 2 of 2","")],
            "no-total": [(1,0,title,"Page 1",""), (2,0,title,"Page 2","")],
            "partial": [(1,0,title,"Page 1 of 2",""), (2,0,title,"","")],
            "references": [(1,0,title,"Refer to Page 1 of 1 in the insert","")],
            "bad-total": [(1,0,title,"Page 1 of 0","")],
            "reprinted": [(1,0,title,"Page 1 of 2",""), (1,0,title,"Page 2 of 2","")],
            "shared-layout": [(n,0,title,f"Page {n} of 2","shared-layout") for n in (2,1)],
            "single": [(1,0,"Practice Exam ORBIT","Page 1 of 2","")],
        }
        for name, records in cases.items():
            (src / (name + ".pdf")).write_bytes(compose(records))
        scans = [scanned(n, r) for n,r in [(2,90), (3,0), (1,180)]]
        scans[0].save(src / "raster.pdf", save_all=True, append_images=scans[1:], resolution=180)
        scanned(2,270,english=True).save(src / "last.png")
        groups = {name:[name + ".pdf"] for name in cases if name != "single"}
        groups["mixed-formats"] = ["last.png", "single.pdf"]
        groups["raster"] = ["raster.pdf"]
        cls.out, cls.items = run_batch(root, groups)

    def test_reprinted_body_preserves_both_sources(self):
        row = self.items["reprinted"]
        self.assertEqual(row["status"], "review")
        self.assertIn("possible_duplicate_body", row["issues"])
        self.assertIsNone(row["readingPdf"])
        self.assertEqual([(p["sourcePage"], p["printedPage"], p["outputPage"])
                          for p in row["pages"]], [(1, 1, None), (2, 2, None)])

    def test_shared_layout_with_one_changed_digit(self):
        row = self.items["shared-layout"]
        self.assertEqual(row["status"], "ready", row["issues"])
        self.assertEqual([p["outputPage"] for p in row["pages"]], [2, 1])
        pdf = PdfReader(self.out / row["readingPdf"])
        self.assertEqual(len(pdf.pages), 2)
        for n, page in enumerate(pdf.pages, 1):
            self.assertIn(f"Region {n}", page.extract_text())

    def test_content_rotated_inside_pdf(self):
        item = self.items["content-turns"]
        self.assertEqual(item["status"], "ready", item["issues"])
        self.assertEqual([p["rotation"] for p in item["pages"]], [270,180,90,0])
        result = PdfReader(self.out / item["readingPdf"])
        self.assertEqual(len(result.pages), 4)
        for i, page in enumerate(result.pages, 1):
            self.assertIn(f"Region {i}", page.extract_text())

    def test_risk_cases(self):
        for name in ("different-subjects", "masked-total", "conflicting", "no-total",
                     "partial", "references", "bad-total"):
            with self.subTest(case=name):
                item = self.items[name]
                self.assertEqual(item["status"], "review")
                self.assertIsNone(item["readingPdf"])
                self.assertTrue(all(p["outputPage"] is None for p in item["pages"]))

    def test_hybrid_sources(self):
        item = self.items["mixed-formats"]
        if os.name != "nt":
            self.assertEqual(item["status"], "review")
            return
        self.assertEqual(item["status"], "ready", item["issues"])
        self.assertEqual([p["outputPage"] for p in item["pages"]], [2, 1])
        # The source was turned 270 degrees clockwise. Undo it with a clockwise 90.
        self.assertEqual([p["rotation"] for p in item["pages"]], [90, 0])
        with pdfium.PdfDocument((self.out / item["readingPdf"]).read_bytes()) as doc:
            self.assertEqual(len(doc), 2)
            im = doc[1].render().to_pil().convert("L").resize((105,150))
            self.assertLess(im.getpixel((32,100)), 110)
            self.assertGreater(im.getpixel((72,50)), 200)

    def test_scanned_pdf_order_and_pixels(self):
        item = self.items["raster"]
        if os.name != "nt":
            self.assertEqual(item["status"], "review")
            return
        self.assertEqual(item["status"], "ready", item["issues"])
        self.assertEqual([p["outputPage"] for p in item["pages"]], [2,3,1])
        self.assertEqual([p["rotation"] for p in item["pages"]], [270,0,180])
        with pdfium.PdfDocument((self.out / item["readingPdf"]).read_bytes()) as doc:
            self.assertEqual(len(doc), 3)
            for i in range(3):
                im = doc[i].render().to_pil().convert("L").resize((105,150))
                self.assertEqual([im.getpixel((x,100)) < 110 for x in [17,32,45]],
                                 [j <= i for j in range(3)])


def scan_card(path, n, total=2, *, body=None, course="机械基础", form="甲卷", flag="", turn=0):
    im = Image.new("RGB", (1250, 1780), "white")
    draw = ImageDraw.Draw(im)
    face = "msyh.ttc" if os.name == "nt" else "DejaVuSans.ttf"

    def label(y, text, size=48):
        draw.text((625, y), text, fill="#151515", font=ImageFont.truetype(face, size), anchor="mm")

    label(105, f"合成演练 {course} {form}")
    body = n if body is None else body
    label(535, f"校验样例 {body}")
    for j in range(8):
        draw.rectangle((180, 735+j*66, 400+body*(50+j*21), 755+j*66), fill="#1b3540")
    if flag != "none":
        label(1675, f"第 {n} 页 共 {total} 页", 39)
    if flag == "edge":
        draw.rectangle((0, 1200, 140, 1300), fill="black")
    if flag == "crop":
        im = im.crop((0, 0, 1250, 1610))
    im.rotate(turn, expand=True).save(path, quality=93)


class ScanRisks(unittest.TestCase):
    def test_unambiguous_copy_and_risks(self):
        with TemporaryDirectory(prefix="dot01-scan-") as tmp:
            root = Path(tmp)
            src = root / "cards"
            src.mkdir()
            scan_card(src / "a.png", 1)
            scan_card(src / "b.jpg", 2, turn=90)
            scan_card(src / "gap.png", 1, 3)
            scan_card(src / "end.jpg", 3, 3, turn=180)
            scan_card(src / "other.png", 2, form="乙卷")
            scan_card(src / "course.png", 2, course="建筑基础")
            scan_card(src / "trim.png", 2, flag="crop")
            scan_card(src / "unmarked.png", 2, flag="none")
            scan_card(src / "edge.png", 2, flag="edge")
            scan_card(src / "dup.png", 2, body=1)
            scan_card(src / "turned.jpg", 2, body=1, turn=270)
            groups = {
                "clear": ["b.jpg", "a.png"], "gap": ["gap.png", "end.jpg"],
                "mixed": ["a.png", "other.png"], "course": ["a.png", "course.png"],
                "repeat": ["a.png", "b.jpg", "a.png"], "trim": ["a.png", "trim.png"],
                "unmarked": ["a.png", "unmarked.png"], "edge": ["a.png", "edge.png"],
                "duplicate-body": ["a.png", "dup.png"], "turned-body": ["a.png", "turned.jpg"],
            }
            before = {f: f.read_bytes() for f in src.iterdir()}
            out, rows = run_batch(root, groups)
            self.assertEqual(list(rows), list(groups))
            self.assertTrue(all(f.read_bytes() == data for f, data in before.items()))
            for key, files in groups.items():
                with self.subTest(group=key):
                    row = rows[key]
                    self.assertEqual([p["file"] for p in row["pages"]], files)
                    if key == "clear" and os.name == "nt":
                        self.assertEqual(row["status"], "ready", row["issues"])
                        self.assertEqual([p["outputPage"] for p in row["pages"]], [2, 1])
                        self.assertEqual([p["rotation"] for p in row["pages"]], [90, 0])
                        self.assertEqual(len(PdfReader(out / row["readingPdf"]).pages), 2)
                        continue
                    self.assertEqual(row["status"], "review")
                    self.assertIsNone(row["readingPdf"])
                    self.assertTrue(all(p["outputPage"] is None for p in row["pages"]))
                    if os.name == "nt":
                        if key == "gap":
                            self.assertEqual(row["missingPages"], [2])
                        if key in ("duplicate-body", "turned-body"):
                            self.assertIn("possible_duplicate_body", row["issues"])
                            self.assertEqual([p["printedPage"] for p in row["pages"]], [1, 2])
            self.assertEqual(len(list(out.glob("*.pdf"))), int(os.name == "nt"))


class Permutations(unittest.TestCase):
    def test_all_three_page_orders_and_four_formats(self):
        pdfmetrics.registerFont(UnicodeCIDFont("STSong-Light"))
        forms = ["第 {} 页（共 3 页）", "共3页，第{}页", "Page {} of 3", "{} / 3"]
        with TemporaryDirectory(prefix="dot01-permutations-") as folder:
            root = Path(folder)
            src = root / "material"
            src.mkdir()
            items, refs = [], {}
            for k, fmt in enumerate(forms):
                for j, order in enumerate(permutations((1, 2, 3))):
                    key = f"group-{k}-{j}"
                    name = key + ".PDF"
                    canvas = Canvas(str(src / name), invariant=1)
                    turns = []
                    for n in order:
                        angle = (j+n+k) % 4 * 90
                        turns.append(angle)
                        dims = (648, 864) if angle % 180 == 0 else (864, 648)
                        canvas.setPageSize(dims)
                        canvas.translate(dims[0]/2, dims[1]/2)
                        canvas.rotate(angle)
                        canvas.setFont("STSong-Light", 22)
                        canvas.drawCentredString(0, 385, "基础统计测验 乙卷")
                        canvas.setFont("STSong-Light" if k <= 1 else "Times-Roman", 15)
                        canvas.drawCentredString(0, -386, fmt.format(n))
                        canvas.setFont("Helvetica-Bold", 16)
                        canvas.drawString(-247, 196, f"New sample block {n}")
                        canvas.circle(105*n-210, -110, n*29)
                        canvas.showPage()
                    canvas.save()
                    items.append({"id":key, "files":[name]})
                    refs[key] = (list(order), turns)
            (src / "unlisted.jpg").write_bytes(b"not in the manifest")
            job = root / "manifest.json"
            job.write_text(json.dumps({"batch":"extra", "items":items}), encoding="utf-8-sig")
            cli = Path(__file__).with_name("check.py").resolve()
            result = subprocess.run([sys.executable, "-B", str(cli), "--manifest", job.name,
                                     "--input", "material", "--output", "result"],
                                    cwd=root, text=True, capture_output=True, timeout=120)
            self.assertEqual(result.returncode, 0)
            out = root / "result"
            rows = json.loads((out / "report.json").read_bytes())["items"]
            self.assertEqual([item["id"] for item in rows], list(refs))
            for row in rows:
                order, turns = refs[row["id"]]
                self.assertEqual(row["status"], "ready", row["issues"])
                self.assertEqual([p["outputPage"] for p in row["pages"]], order)
                self.assertEqual([p["rotation"] for p in row["pages"]], turns)
                pdf = PdfReader(out / row["readingPdf"])
                self.assertEqual(len(pdf.pages), 3)
                for n, page in enumerate(pdf.pages, 1):
                    self.assertIn(f"New sample block {n}", page.extract_text())


if __name__ == "__main__":
    unittest.main(verbosity=2)
