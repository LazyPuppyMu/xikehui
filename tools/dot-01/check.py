"""DOT-01: check a named, local batch. This command never searches for inputs."""
import argparse
from collections import Counter
from contextlib import closing
import json
import logging
import re
import sys
import warnings

from storage import Invalid, json_bytes, locations, publish, read_source


class Parser(argparse.ArgumentParser):
    def error(self, message):
        raise Invalid("invalid_arguments")


def identifier(value):
    return isinstance(value, str) and re.fullmatch(r"[\w-][\w.-]{0,99}", value) is not None


def process(item, inbox, ocr, batch, position, ids, products):
    from documents import check_set, inspect_source, reading_copy

    code = item.get("id") if isinstance(item, dict) else None
    record = {"batch": batch, "id": code if identifier(code) else None, "status": "error",
              "issues": [], "pages": [], "errors": [], "missingPages": None, "readingPdf": None}
    versions = []
    if not identifier(code) or not isinstance(item.get("files"), list) or not item["files"]:
        record["issues"].append("invalid_item")
        return record, versions
    if ids[code] > 1:
        record["issues"].append("duplicate_id")
        return record, versions

    pages, sources = [], {}
    for index, name in enumerate(item["files"], 1):
        try:
            data, version = read_source(inbox, name)
            versions.append([index, *version])
            pages.extend(inspect_source(name, index, data, ocr))
            sources[index] = data
            continue
        except Invalid as exc:
            reason = str(exc)
        except Exception:
            # Decoders raise different exception classes and can include private text.
            reason = "unreadable_file"
        record["errors"].append({"fileIndex": index, "code": reason})

    for page in pages:
        if "unreadable_page" in page.evidence.issues:
            record["errors"].append({"fileIndex": page.index, "sourcePage": page.source, "code": "unreadable_page"})
    issues, missing = check_set(pages, all_readable=not record["errors"])
    record["missingPages"] = missing
    if record["errors"]:
        issues.extend(error["code"] for error in record["errors"])
    elif not pages or issues:
        record["status"] = "review"
    else:
        try:
            path = f"reading-{position:04d}.pdf"
            products[path] = reading_copy(pages, sources)
            record["readingPdf"] = path
            record["status"] = "ready"
        except Exception:
            record["status"] = "review"
            issues.append("output_unverified")
    record["issues"] = sorted(set(issues))
    record["pages"] = [p.mapping(record["status"] == "ready") for p in pages]
    return record, versions


def run(args):
    parser = Parser(description="Offline page check. Use relative paths under the current directory.")
    parser.add_argument("--manifest", required=True)
    parser.add_argument("--input", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--no-ocr", action="store_true", help="Use visible PDF text only; review scans.")
    opts = parser.parse_args(args)
    job, inbox, out = locations(opts.manifest, opts.input, opts.output)
    request = json.loads(job.read_text(encoding="utf-8-sig"))
    if (not isinstance(request, dict) or not identifier(request.get("batch"))
            or not isinstance(request.get("items"), list) or not request["items"]):
        raise Invalid("invalid_manifest")
    batch, items = request["batch"], request["items"]
    ids = Counter(i["id"] for i in items if isinstance(i, dict) and identifier(i.get("id")))
    products, records, mapping, versions = {}, [], [], []
    from evidence import LocalOCR

    with closing(LocalOCR(enabled=not opts.no_ocr)) as ocr:
        for position, item in enumerate(items, 1):
            record, revision = process(item, inbox, ocr, batch, position, ids, products)
            records.append(record)
            versions.append(revision)
            for page in record["pages"]:
                mapping.append({"id": record["id"], "itemIndex": position, "status": record["status"],
                                "readingPdf": record["readingPdf"], **page})

    totals = Counter(r["status"] for r in records)
    counts = {key: totals[key] for key in ("ready", "review", "error")}
    products[".sources.json"] = json_bytes(versions)
    products["page-map.json"] = json_bytes({"batch": batch, "pages": mapping})
    products["report.json"] = json_bytes({"format": "DOT-01/1", "batch": batch, "counts": counts, "items": records})
    result, reused = publish(out, products)
    report = (result / "report.json").relative_to(out).as_posix()
    print(json.dumps({"report": report, "reused": reused, **counts}))
    return 1 if counts["error"] or counts["review"] else 0


if __name__ == "__main__":
    logging.disable(logging.CRITICAL)
    warnings.filterwarnings("ignore", category=UserWarning)
    try:
        sys.exit(run(sys.argv[1:]))
    except Invalid as exc:
        print(str(exc), file=sys.stderr)
    except ImportError:
        print("missing_dependencies: use the offline environment in tools/dot-01/README.md", file=sys.stderr)
    except (OSError, ValueError, RuntimeError):
        print("invalid_input_or_output", file=sys.stderr)
    sys.exit(2)
