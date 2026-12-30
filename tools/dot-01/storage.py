"""Only named ordinary inputs, and append-only, byte-verified result versions."""
import json
import os
from pathlib import Path, PureWindowsPath
import stat


class Invalid(ValueError):
    """A public reason code, never a path or exception message from a library."""


def checked(root, name, *, folder=False, create=False):
    # Apply both separator conventions even when a Windows batch is read on Unix.
    if not isinstance(name, str) or not name or PureWindowsPath(name).anchor:
        raise Invalid("unsafe_path")
    parts = name.replace("\\", "/").split("/")
    if folder and parts[-1] == "":
        parts.pop()
    if parts and parts[0] == ".":
        parts = parts[1:]
    current = root
    for i, part in enumerate(parts):
        if (not part or part in (".", "..") or ":" in part or part.endswith((".", " "))
                or PureWindowsPath(part).is_reserved() or any(ord(c) < 32 for c in part)):
            raise Invalid("unsafe_path")
        current = current / part
        try:
            info = current.lstat()
        except FileNotFoundError:
            if create:
                continue
            raise Invalid("missing_path") from None
        if stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT:
            raise Invalid("link_rejected")
        if folder or i < len(parts)-1:
            if not stat.S_ISDIR(info.st_mode):
                raise Invalid("not_directory")
        elif not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
            raise Invalid("not_regular_file")
    if not parts or not current.resolve().is_relative_to(root):
        raise Invalid("unsafe_path")
    return current


def locations(manifest, source, output):
    base = Path.cwd().resolve()
    job = checked(base, manifest)
    inbox = checked(base, source, folder=True)
    out = checked(base, output, folder=True, create=True)
    a, b = inbox.resolve(), out.resolve()
    if a.is_relative_to(b) or b.is_relative_to(a) or job.resolve().is_relative_to(b):
        raise Invalid("overlapping_paths")
    return job, inbox, out


def json_bytes(value):
    return (json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode("utf-8")


def read_source(inbox, name):
    path = checked(inbox, name)
    if path.suffix.lower() not in {".pdf", ".jpg", ".png"}:
        raise Invalid("unsupported_type")
    with path.open("rb") as stream:
        info = os.fstat(stream.fileno())
        data = stream.read()
        after = os.fstat(stream.fileno())
    if len(data) != info.st_size or info.st_mtime_ns != after.st_mtime_ns:
        raise Invalid("input_changed")
    # Version hints only. They never bypass analysis or comparison of the outputs.
    return data, [len(data), info.st_mtime_ns, info.st_ctime_ns]


def publish(root, files):
    """The first result is at the requested path. Preserve it on every later run."""
    version = 1
    while True:
        dest = root if version == 1 else checked(
            root, f"versions/{version:06d}", folder=True, create=True)
        if not dest.exists() or next(dest.iterdir(), None) is None:
            dest.mkdir(parents=True, exist_ok=True)
            # Exclusive creates also prevent writing through a pre-existing output link.
            for name, data in files.items():
                with (dest / name).open("xb") as stream:
                    stream.write(data)
            return dest, False
        marker = checked(dest, "report.json")
        report = json.loads(marker.read_bytes())
        if not isinstance(report, dict) or report.get("format") != "DOT-01/1":
            raise Invalid("output_occupied")
        if all(checked(dest, name, create=True).is_file() and (dest / name).read_bytes() == data
               for name, data in files.items()):
            return dest, True
        version += 1
