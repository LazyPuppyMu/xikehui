"""Black-box CLI regression. All files, including the link targets, are synthetic."""
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

from pypdf import PdfReader, PdfWriter
from pypdf.generic import RectangleObject

from samples import manifest, raster, vector


CLI = Path(__file__).with_name("check.py").resolve()


def invoke(root, *, source="in", target="out", job="job.json", no_ocr=False):
    return subprocess.run(
        [sys.executable, "-B", str(CLI), "--manifest", job, "--input", source, "--output", target,
         *(["--no-ocr"] if no_ocr else [])],
        cwd=root, capture_output=True, text=True, encoding="utf-8", timeout=120,
    )


def contents(directory):
    return {p.name: (p.read_bytes(), p.stat().st_mtime_ns) for p in directory.iterdir() if p.is_file()}


def directory_link(path, target):
    if os.name == "nt":
        # Does not require the developer-mode privilege needed for file symlinks.
        import _winapi
        _winapi.CreateJunction(str(target), str(path))
    else:
        path.symlink_to(target, target_is_directory=True)


class Batch(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        tmp = TemporaryDirectory(prefix="dot01-batch-")
        cls.addClassCleanup(tmp.cleanup)
        cls.root = Path(tmp.name)
        src = cls.root / "in"
        src.mkdir()
        other = cls.root / "other"
        other.mkdir()
        vector(other / "outside.pdf", [1], 1)
        directory_link(src / "junction", other)
        os.link(other / "outside.pdf", src / "hard.pdf")
        vector(src / "forward.pdf", [1, 2, 3])
        vector(src / "逆序.pdf", [3, 2, 1], chinese=True, title="合成数学测验 A卷")
        vector(src / "side.pdf", [3, 1, 2], turns=[90, 180, 270])
        vector(src / "gap.pdf", [1, 3])
        vector(src / "double.pdf", [1, 2, 2, 3])
        vector(src / "clipped.pdf", [1, 2, 3], clipped=True)
        vector(src / "plain.pdf", [1, 2], 2, footer=False)
        vector(src / "mix.pdf", [1, 2], 2, title=["Model Paper A", "Model Paper B"])
        vector(src / "a.pdf", [1], 2)
        vector(src / "b.pdf", [2], 3)
        vector(src / "anonymous.pdf", [1, 2], 2, title="")
        raster(src / "x.jpg", 1, turn=90)
        raster(src / "y.PNG", 2, turn=270)
        raster(src / "cut.png", 1, edge=True)
        (src / "bad.pdf").write_bytes(b"%PDF-1.7\nnot a PDF")
        (src / "bad.jpg").write_bytes(b"broken JPEG")
        (src / "other.txt").write_bytes(b"unlisted type")
        pairs = [
            ("broken", ["bad.pdf"]), ("bad-image", ["bad.jpg"]),
            ("partial", ["bad.pdf", "forward.pdf"]),
            ("forward", ["forward.pdf"]), ("reverse", ["逆序.pdf"]), ("side", ["side.pdf"]),
            ("gap", ["gap.pdf"]), ("double", ["double.pdf"]), ("clipped", ["clipped.pdf"]),
            ("plain", ["plain.pdf"]), ("mix", ["mix.pdf"]), ("totals", ["a.pdf", "b.pdf"]),
            ("anonymous", ["anonymous.pdf"]), ("images", ["y.PNG", "x.jpg"]),
            ("edge", ["cut.png", "y.PNG"]), ("repeat", ["a.pdf", "a.pdf"]),
            ("parent", ["../other/outside.pdf"]), ("backslash", ["..\\other\\outside.pdf"]),
            ("absolute", [str(other / "outside.pdf")]), ("drive", ["C:\\elsewhere\\file.pdf"]),
            ("network", ["\\\\example.invalid\\share\\paper.pdf"]), ("link", ["junction/outside.pdf"]),
            ("hard", ["hard.pdf"]), ("directory", ["junction"]), ("type", ["other.txt"]),
            ("absent", ["missing.pdf"]), ("last", ["forward.pdf"]),
        ]
        manifest(cls.root / "job.json", pairs)
        cls.originals = contents(src)
        cls.response = invoke(cls.root)
        cls.out = cls.root / "out"
        report = json.loads((cls.out / "report.json").read_bytes())
        cls.rows = {r["id"]: r for r in report["items"]}
        cls.expected = [name for name, _ in pairs]

    def test_01_bad_files_do_not_stop_later_items(self):
        self.assertEqual(self.response.returncode, 1)
        self.assertEqual(self.response.stderr, "")
        self.assertEqual(list(self.rows), self.expected)
        for case in ("broken", "bad-image", "partial"):
            self.assertEqual(self.rows[case]["status"], "error")
            self.assertIn("unreadable_file", self.rows[case]["issues"])
        self.assertEqual(len(self.rows["partial"]["pages"]), 3)
        self.assertIsNone(self.rows["partial"]["missingPages"])
        self.assertEqual(self.rows["last"]["missingPages"], [])
        self.assertIsNone(self.rows["plain"]["missingPages"])
        self.assertEqual(self.rows["last"]["status"], "ready")

    def test_02_actual_reading_order_rotation_and_watermark(self):
        for case, positions, angles in (
            ("forward", [1, 2, 3], [0, 0, 0]),
            ("reverse", [3, 2, 1], [0, 0, 0]),
            ("side", [3, 1, 2], [270, 180, 90]),
        ):
            with self.subTest(case=case):
                row = self.rows[case]
                self.assertEqual(row["status"], "ready", row["issues"])
                pages = row["pages"]
                self.assertEqual([p["sourcePage"] for p in pages], [1, 2, 3])
                self.assertEqual([p["outputPage"] for p in pages], positions)
                self.assertEqual([p["rotation"] for p in pages], angles)
                pdf = PdfReader(self.out / row["readingPdf"])
                self.assertEqual(len(pdf.pages), 3)
                for n, page in enumerate(pdf.pages, 1):
                    self.assertEqual(page.rotation % 360, 0)
                    self.assertIn(f"Synthetic panel {n} / revision 0", page.extract_text())
                    self.assertIn("SYNTHETIC WATERMARK", page.extract_text())

    def test_03_missing_and_repeated_pages_retained(self):
        self.assertEqual(self.rows["gap"]["missingPages"], [2])
        self.assertEqual([p["printedPage"] for p in self.rows["double"]["pages"]], [1, 2, 2, 3])
        self.assertEqual([p["fileIndex"] for p in self.rows["repeat"]["pages"]], [1, 2])
        self.assertIn("duplicate_image", self.rows["double"]["issues"])

    def test_04_uncertain_or_incomplete_never_ready(self):
        for case, reason in {
            "gap":"missing_pages", "double":"duplicate_number", "repeat":"duplicate_number",
            "clipped":"possible_crop", "plain":"printed_page_unknown", "mix":"possible_mixed_papers",
            "totals":"inconsistent_totals", "anonymous":"identity_unknown", "edge":"possible_crop",
        }.items():
            with self.subTest(case=case):
                self.assertEqual(self.rows[case]["status"], "review")
                self.assertIn(reason, self.rows[case]["issues"])
        for case in ("clipped", "plain"):
            for page in self.rows[case]["pages"]:
                self.assertIsNone(page["printedPage"])
                self.assertIsNone(page["total"])
                self.assertIsNone(page["confidence"])

    def test_05_images_sorted_and_rotated(self):
        row = self.rows["images"]
        if os.name != "nt":
            self.assertEqual(row["status"], "review")
            self.assertIn("ocr_unavailable", row["issues"])
            return
        self.assertEqual(row["status"], "ready", row["issues"])
        self.assertEqual([p["rotation"] for p in row["pages"]], [90, 270])
        self.assertEqual([p["outputPage"] for p in row["pages"]], [2, 1])
        self.assertEqual([p["file"] for p in row["pages"]], ["y.PNG", "x.jpg"])
        pdf = PdfReader(self.out / row["readingPdf"])
        self.assertEqual(len(pdf.pages), 2)
        for i, page in enumerate(pdf.pages):
            image = page.images[0].image.convert("RGB")
            self.assertEqual(image.size, (1200, 1697))
            self.assertEqual(image.getpixel((400, 630))[0] < 80, i == 1)

    def test_06_restricted_inputs_and_no_path_leak(self):
        for case in ("parent","backslash","absolute","drive","network","link","hard","directory","type","absent"):
            self.assertEqual(self.rows[case]["status"], "error", case)
        self.assertIn("link_rejected", self.rows["link"]["issues"])
        self.assertIn("not_regular_file", self.rows["hard"]["issues"])
        text = self.response.stdout + self.response.stderr
        for file in ("report.json", "page-map.json", ".sources.json"):
            text += (self.out / file).read_text(encoding="utf-8")
        for forbidden in (self.root.name, "outside.pdf", "elsewhere", "example.invalid",
                          "Synthetic panel", "Example Algebra", "WATERMARK"):
            self.assertNotIn(forbidden, text)

    def test_07_full_map_and_no_extra_pdfs(self):
        mapping = json.loads((self.out / "page-map.json").read_bytes())
        expected, files = [], []
        for i, row in enumerate(self.rows.values(), 1):
            self.assertEqual(row["batch"], "demo")
            if row["status"] == "ready":
                self.assertFalse(row["issues"])
                files.append(row["readingPdf"])
            else:
                self.assertIsNone(row["readingPdf"])
            for p in row["pages"]:
                fields = {"file","sourcePage","printedPage","total","rotation","confidence","outputPage"}
                self.assertTrue(fields.issubset(p))
                if row["status"] != "ready":
                    self.assertIsNone(p["outputPage"])
                expected.append({"id": row["id"], "itemIndex": i, "status": row["status"],
                                 "readingPdf": row["readingPdf"], **p})
        self.assertEqual(mapping["pages"], expected)
        self.assertCountEqual(files, [p.name for p in self.out.glob("*.pdf")])

    def test_08_replay_and_source_bytes(self):
        before = contents(self.out)
        replay = invoke(self.root)
        self.assertEqual(replay.returncode, 1)
        self.assertTrue(json.loads(replay.stdout)["reused"])
        self.assertTrue(before == contents(self.out))
        self.assertFalse((self.out / "versions").exists())
        self.assertTrue(self.originals == contents(self.root / "in"))


class Boundaries(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory(prefix="dot01-paths-")
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.src = self.root / "in"
        self.src.mkdir()
        vector(self.src / "a.pdf", [1], 1)
        manifest(self.root / "job.json", [("valid", ["a.pdf"])])

    def test_input_revision_preserves_old_result(self):
        self.assertEqual(invoke(self.root).returncode, 0)
        out = self.root / "out"
        previous = contents(out)
        vector(self.src / "a.pdf", [1], 1, revision=1)
        response = invoke(self.root)
        self.assertEqual(response.returncode, 0)
        new = out / json.loads(response.stdout)["report"]
        self.assertNotEqual(new, out / "report.json")
        path = new.parent / "reading-0001.pdf"
        self.assertIn("revision 1", PdfReader(path).pages[0].extract_text())
        self.assertTrue(previous == contents(out))
        again = json.loads(invoke(self.root).stdout)
        self.assertTrue(again["reused"])
        self.assertEqual(out / again["report"], new)

    def test_reject_invalid_arguments_before_writing(self):
        directory_link(self.root / "alias", self.src)
        for kwargs in (
            {"job":str(self.root / "job.json")}, {"source":str(self.src)}, {"target":str(self.root / "out")},
            {"source":"alias"}, {"target":"alias/x"}, {"target":"in/sub"}, {"target":"../out"},
        ):
            result = invoke(self.root, **kwargs)
            self.assertEqual(result.returncode, 2)
            self.assertNotIn(self.root.name, result.stderr)
        self.assertFalse((self.root / "out").exists())
        self.assertEqual([p.name for p in self.src.iterdir()], ["a.pdf"])

    def test_unrenderable_middle_page_keeps_its_slot(self):
        # The middle CropBox has no intersection with its MediaBox.
        vector(self.src / "base.pdf", [1, 2, 3])
        writer = PdfWriter()
        for i, page in enumerate(PdfReader(self.src / "base.pdf").pages):
            added = writer.add_page(page)
            if i == 1:
                added.cropbox = RectangleObject([1000, 1500, 1600, 2000])
        with (self.src / "a.pdf").open("wb") as stream:
            writer.write(stream)
        self.assertEqual(invoke(self.root).returncode, 1)
        row = json.loads((self.root / "out/report.json").read_bytes())["items"][0]
        self.assertEqual(row["status"], "error")
        self.assertEqual(row["errors"], [{"fileIndex":1, "sourcePage":2, "code":"unreadable_page"}])
        self.assertEqual([p["sourcePage"] for p in row["pages"]], [1, 2, 3])
        self.assertEqual([p["printedPage"] for p in row["pages"]], [1, None, 3])
        self.assertTrue(all(p["outputPage"] is None for p in row["pages"]))
        self.assertIsNone(row["missingPages"])
        self.assertIsNone(row["readingPdf"])

    def test_disabled_ocr_and_following_vector(self):
        raster(self.src / "page.png", 1)
        manifest(self.root / "job.json", [("image", ["page.png"]), ("next", ["a.pdf"])])
        self.assertEqual(invoke(self.root, no_ocr=True).returncode, 1)
        image, pdf = json.loads((self.root / "out/report.json").read_bytes())["items"]
        self.assertEqual(image["status"], "review")
        self.assertIn("ocr_unavailable", image["issues"])
        self.assertIsNone(image["pages"][0]["rotation"])
        self.assertIsNone(image["pages"][0]["printedPage"])
        self.assertIsNone(image["readingPdf"])
        self.assertEqual(pdf["status"], "ready")

    def test_foreign_output_and_invalid_manifest(self):
        existing = self.root / "out"
        existing.mkdir()
        (existing / "report.json").write_bytes(b"[]")
        before = contents(existing)
        self.assertEqual(invoke(self.root).returncode, 2)
        self.assertTrue(before == contents(existing))
        (self.root / "job.json").write_bytes(b"not UTF-8: "+bytes([255]))
        self.assertEqual(invoke(self.root, target="absent").returncode, 2)
        self.assertFalse((self.root / "absent").exists())

    def test_malformed_items_and_duplicate_ids(self):
        manifest(self.root / "job.json", [
            ("same", ["a.pdf"]), ("same", ["a.pdf"]), ("empty", []),
            ("../bad", ["a.pdf"]), ("invalid", [None]), ("good", ["a.pdf"]),
        ])
        self.assertEqual(invoke(self.root).returncode, 1)
        rows = json.loads((self.root / "out/report.json").read_bytes())["items"]
        self.assertEqual([row["status"] for row in rows], ["error"] * 5 + ["ready"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
