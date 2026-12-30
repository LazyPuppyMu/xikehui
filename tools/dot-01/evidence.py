"""Read margin evidence only. Recognized strings and thumbnails stay in memory."""
import base64
from collections import Counter
from contextlib import closing, suppress
from dataclasses import dataclass, field
import json
import math
import os
from pathlib import Path
import re
import subprocess
import unicodedata

from PIL import Image
from pypdfium2 import raw


# Only count explicit pagination in the outer bands, never filenames or question numbers.
HEADER_END, FOOTER_START = .18, .84
NUMBER = re.compile(
    r"第(?P<cn>\d{1,4})页[,，、/·\-]*(?:共|总计|总)?(?P<ct>\d{1,4})页"
    r"|共(?P<rt>\d{1,4})页[,，、/·\-]*第(?P<rev>\d{1,4})页"
    r"|(?:page|p\.)[:.]?(?P<en>\d{1,4})(?:of|/)(?P<et>\d{1,4})(?!\d)"
    r"|^(?P<bare>\d{1,4})(?:/|of)(?P<bt>\d{1,4})$"
)
SINGLE = re.compile(r"^(?:第(\d{1,4})页|page[:.]?(\d{1,4}))$")
TITLE = re.compile(r"卷|试题|考试|测验|课程|科目|期末|期中|学期|学年|paper|exam|test|form|course|subject")
TRIM = " \t-—–·()[]【】,，.。:：|/"


def clean(line):
    text = "".join(unicodedata.normalize("NFKC", line).lower().split())
    return text.replace("页(共", "页共").replace("页,(共", "页共").strip(TRIM)


@dataclass
class Evidence:
    number: int | None = None
    total: int | None = None
    rotation: int | None = None
    confidence: str | None = None
    title: tuple = ()
    issues: list = field(default_factory=list)


def margins(top, bottom, rotation):
    """Return only coherent evidence in this orientation."""
    top = [clean(s) for s in top]
    bottom = [clean(s) for s in bottom]
    pairs, titles, singles = set(), [], set()
    result = Evidence(rotation=rotation)
    for band, lines in (("head", top), ("foot", bottom)):
        for line in lines:
            if m := SINGLE.fullmatch(line):
                singles.add(int(m[1] or m[2]))
                continue
            matches = list(NUMBER.finditer(line))
            rest = NUMBER.sub("", line).strip(TRIM)
            # A number embedded in a sentence can refer to another sheet.
            if matches and rest and not (TITLE.search(rest) and
                                         (line.startswith(rest) or line.endswith(rest)) and
                                         not re.search(r"refer|see|参见|参考|详见|转至", rest)):
                result.issues.append("ambiguous_number")
                continue
            for m in matches:
                i = m["cn"] or m["rev"] or m["en"] or m["bare"]
                n = m["ct"] or m["rt"] or m["et"] or m["bt"]
                pairs.add((int(i), int(n)))
            # Keep subheadings, too: a common school/exam heading can cover two subjects.
            if rest and (band == "head" or TITLE.search(rest)):
                titles.append(rest)
    generic = {"试卷", "试题", "考试", "期末考试", "期末试卷", "exam", "paper", "test", "finalexam"}
    if any(t not in generic and (TITLE.search(t) or len(t) >= 4) for t in titles):
        result.title = tuple(titles)
    if result.issues:
        return result
    if len(pairs) > 1 or len(singles) > 1:
        result.issues.append("conflicting_numbers")
    elif pairs:
        i, n = pairs.pop()
        if not 1 <= i <= n or (singles and i not in singles):
            result.issues.append("conflicting_numbers")
        else:
            result.number, result.total = i, n
    elif singles:
        result.number = singles.pop() or None
    return result


def corrected_xy(x, y, turn):
    return {0: (x, y), 90: (1-y, x), 180: (1-x, 1-y), 270: (y, 1-x)}[turn]


def native_text(page, bitmap, gray):
    """Use visible glyphs at their rendered coordinates, accounting for PDF /Rotate."""
    conv = bitmap.get_posconv(page)
    angles = Counter()
    glyphs = []
    obscured = set()
    rotation = page.get_rotation()
    with closing(page.get_textpage()) as text:
        for index in range(text.count_chars()):
            ch = chr(raw.FPDFText_GetUnicode(text, index))
            if not ch.isprintable() or ch.isspace():
                continue
            obj = raw.FPDFText_GetTextObject(text, index)
            if not obj or raw.FPDFTextObj_GetTextRenderMode(obj) in (
                raw.FPDF_TEXTRENDERMODE_INVISIBLE, raw.FPDF_TEXTRENDERMODE_CLIP
            ):
                continue  # invisible OCR text or clipping path
            angle = math.degrees(raw.FPDFText_GetCharAngle(text, index)) + rotation
            turn = (-round(angle / 90) * 90) % 360
            if abs(angle + turn - 360 * round((angle + turn) / 360)) > 3:
                continue
            l, b, r, t = text.get_charbox(index)
            x0, y0 = conv.to_bitmap(l, b)
            x1, y1 = conv.to_bitmap(r, t)
            x, y = (x0+x1) / (2*gray.width), (y0+y1) / (2*gray.height)
            if not (0 < x < 1 and 0 < y < 1):
                continue
            x, y = corrected_xy(x, y, turn)
            if y < HEADER_END or y > FOOTER_START:
                box = (max(0, min(x0,x1)), max(0, min(y0,y1)),
                       min(gray.width, max(x0,x1)), min(gray.height, max(y0,y1)))
                patch = gray.crop(box)
                if not patch.width or not patch.height or patch.getextrema()[0] > 185:
                    if ch.isdecimal():
                        obscured.add(turn)
                    continue
                height = patch.height / gray.height if turn % 180 == 0 else patch.width / gray.width
                glyphs.append((turn, x, y, height, ch))
            angles[turn] += 1
    if not angles:
        return Evidence()
    turn, count = angles.most_common(1)[0]
    if count < .75 * angles.total():
        return Evidence(issues=["orientation_conflict"])
    if turn in obscured:
        return Evidence(rotation=turn, issues=["number_obscured"])
    rows = []
    for direction, x, y, h, ch in sorted(glyphs, key=lambda g: g[2]):
        if direction != turn:
            continue
        if not rows or y - rows[-1][0] > max(.003, .55 * h):
            rows.append((y, []))
        rows[-1][1].append((x, ch))
    top, bottom = [], []
    for y, chars in rows:
        (top if y < HEADER_END else bottom).append("".join(c for _, c in sorted(chars)))
    result = margins(top, bottom, turn)
    if result.total:
        result.confidence = "visible_text"
    return result


class LocalOCR:
    """One system OCR worker per run. It sees only grayscale strips through stdin."""
    def __init__(self, enabled=True):
        self.process = None
        self.available = enabled and os.name == "nt"

    def close(self):
        if self.process:
            with suppress(OSError):
                self.process.stdin.close()
            self.process.wait()
            self.process.stdout.close()
            self.process = None

    def read(self, image):
        if not self.available:
            return []
        try:
            if self.process is None:
                shell = Path(os.environ["SystemRoot"]) / "System32/WindowsPowerShell/v1.0/powershell.exe"
                self.process = subprocess.Popen(
                    [str(shell), "-NoProfile", "-NonInteractive", "-File", str(Path(__file__).with_name("win_ocr.ps1"))],
                    stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                    creationflags=subprocess.CREATE_NO_WINDOW,
                )
            line = f"{image.width} {image.height} ".encode() + base64.b64encode(image.tobytes())
            self.process.stdin.write(line + b"\n")
            self.process.stdin.flush()
            result = json.loads(self.process.stdout.readline())
            if result is not None:
                return result
        except (OSError, ValueError):
            pass
        self.available = False
        return []

    def inspect(self, gray):
        if not self.available:
            return Evidence(issues=["ocr_unavailable"])
        if min(gray.size) < 120 or max(gray.size) > 6 * min(gray.size):
            return Evidence(issues=["ocr_uncertain"])
        candidates = []
        for turn in (0, 90, 180, 270):
            upright = gray.rotate(-turn, expand=True)
            w, h = upright.size
            top = upright.crop((0, 0, w, round(h * HEADER_END)))
            bottom = upright.crop((0, round(h * FOOTER_START), w, h))

            def read_at(width):
                def lines(strip):
                    size = (width, round(strip.height * width / w))
                    return self.read(strip.resize(size, Image.Resampling.LANCZOS))
                return margins(lines(top), lines(bottom), turn)

            a = read_at(1350)
            if not (a.number or a.issues):
                continue
            b = read_at(1720)
            if a.issues or b.issues or (a.number, a.total) != (b.number, b.total):
                candidates.append(Evidence(issues=["ocr_uncertain"]))
            elif a.number and a.total:
                a.confidence = "ocr_agreement"
                if a.title != b.title:
                    a.title = ()
                candidates.append(a)
            elif a.number:
                candidates.append(a)
        if not self.available:
            return Evidence(issues=["ocr_unavailable"])
        if len(candidates) > 1:
            return Evidence(issues=["orientation_conflict"])
        if candidates:
            return candidates[0]
        return Evidence()
