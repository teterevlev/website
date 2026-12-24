#!/usr/bin/env python3
"""Front-matter check for news digests in research/content/news/.

Run from the repo root or research/:  python3 research/scripts/check_news.py
Exits 1 if any digest breaks the contract described in research/README.md
("News digests"). No third-party packages needed.
"""
import pathlib
import re
import sys
from datetime import datetime

ROOT = pathlib.Path(__file__).resolve().parent.parent  # research/
NEWS = ROOT / "content" / "news"
REPO = ROOT.parent

OFFSET_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?([+-]\d{2}:\d{2}|Z)$")
SLUG = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
FAQ_HEAD = re.compile(r"^## (FAQ|Frequently asked questions)\s*$", re.M)
FAQ_ITEM = re.compile(r"^\*\*[^*\n]+\?\*\* \S", re.M)


def unquote(v):
    v = v.strip()
    if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":
        v = v[1:-1]
    return v


def front_matter(text):
    if not text.startswith("---\n"):
        return None, text
    end = text.find("\n---\n", 4)
    if end < 0:
        return None, text
    fm = {}
    for line in text[4:end].splitlines():
        m = re.match(r"^([A-Za-z_][\w-]*):\s*(.*)$", line)
        if m:
            fm[m.group(1)] = unquote(m.group(2))
    return fm, text[end + 5:]


def parse_date(v):
    return datetime.fromisoformat(v.replace("Z", "+00:00"))


def check(path):
    errors, warnings = [], []
    text = path.read_text(encoding="utf-8")
    if re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", text):
        errors.append("contains control characters (breaks the RSS feed)")
    fm, body = front_matter(text)
    if fm is None:
        return ["front matter must start on line 1 with '---' and end with '---'"], warnings
    for key in ("title", "date", "lastmod", "slug", "description", "draft"):
        if not fm.get(key):
            errors.append(f"missing `{key}`")
    for key in ("date", "lastmod"):
        v = fm.get(key, "")
        if v and not OFFSET_DATE.match(v):
            errors.append(f"`{key}` needs a time and offset, e.g. 2026-12-24T07:00:00-03:00 (got {v!r})")
    if OFFSET_DATE.match(fm.get("date", "")) and OFFSET_DATE.match(fm.get("lastmod", "")):
        if parse_date(fm["lastmod"]) < parse_date(fm["date"]):
            errors.append("`lastmod` is earlier than `date`")
    slug = fm.get("slug", "")
    if slug and not SLUG.match(slug):
        errors.append(f"`slug` must be lowercase words joined by '-' (got {slug!r})")
    stem = path.parent.name if path.name == "index.md" else path.stem
    if slug and slug != stem:
        errors.append(f"`slug` {slug!r} must match the file name {stem!r}")
    desc = fm.get("description", "")
    if len(desc) > 160:
        errors.append(f"`description` is {len(desc)} characters; keep it to 160 or fewer")
    if fm.get("draft") not in ("", "false", "true"):
        errors.append("`draft` must be true or false")
    if FAQ_HEAD.search(body):
        section = FAQ_HEAD.split(body, maxsplit=1)[-1]
        section = re.split(r"^## ", section, maxsplit=1, flags=re.M)[0]
        if not FAQ_ITEM.search(section):
            warnings.append("FAQ section has no '**Question?** Answer' paragraphs, so no FAQPage markup")
    if re.search(r"^Written by\b", body, re.M):
        warnings.append("trailing 'Written by' line is not needed; the page shows the author card")
    return errors, warnings


def main():
    failed = False
    if (REPO / "news.md").exists():
        print("ERROR news.md: scratch file at the repo root; put the issue in research/content/news/")
        failed = True
    files = sorted(p for p in NEWS.rglob("*.md") if p.name != "_index.md")
    for path in files:
        errors, warnings = check(path)
        rel = path.relative_to(REPO)
        for e in errors:
            print(f"ERROR {rel}: {e}")
        for w in warnings:
            print(f"WARN  {rel}: {w}")
        failed = failed or bool(errors)
    print(f"Checked {len(files)} news file(s): {'FAILED' if failed else 'OK'}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
