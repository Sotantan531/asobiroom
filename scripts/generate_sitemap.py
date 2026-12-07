#!/usr/bin/env python3
"""Generate the public sitemap from tracked, self-canonical HTML files."""
import argparse
import re
import subprocess
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://asobiroom.net"
EXCLUDED = re.compile(r"^(?:dev|ops|share-test|sector-\d+-preview|\.github|scripts)(?:/|$)")

class Metadata(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.canonical = []
        self.noindex = False
        self.done = False
    def handle_starttag(self, tag, attrs):
        if self.done:
            return
        if tag == "body":
            self.done = True
            return
        a = dict(attrs)
        if tag == "link" and "canonical" in (a.get("rel") or "").lower().split():
            self.canonical.append(a.get("href"))
        if tag == "meta" and (a.get("name") or "").lower() in ("robots", "googlebot"):
            if re.search(r"(?:^|[\s,])(?:noindex|none)(?:$|[\s,])", (a.get("content") or "").lower()):
                self.noindex = True
    def handle_endtag(self, tag):
        if tag == "head":
            self.done = True

def canonical_url(path):
    if path == "index.html":
        return ORIGIN + "/"
    if path.endswith("/index.html"):
        path = path[:-len("index.html")]
    return ORIGIN + "/" + quote(path, safe="/-._~")

def sitemap_urls():
    files = subprocess.check_output(
        ["git", "ls-files", "-z", "--", "*.html"], cwd=ROOT
    ).decode("utf-8").split("\0")
    urls = set()
    for path in files:
        if not path or EXCLUDED.match(path):
            continue
        file = ROOT / path
        if not file.is_file():
            continue
        parser = Metadata()
        parser.feed(file.read_text(encoding="utf-8"))
        if parser.noindex or not parser.canonical:
            continue
        expected = canonical_url(path)
        if parser.canonical != [expected]:
            raise ValueError(f"Unexpected canonical for {path}: {parser.canonical}")
        urls.add(expected)
    return sorted(urls)

def render(urls):
    return ('<?xml version="1.0" encoding="UTF-8"?>\n'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
            + "".join(f"  <url><loc>{escape(url)}</loc></url>\n" for url in urls)
            + "</urlset>\n")

def main():
    argp = argparse.ArgumentParser()
    argp.add_argument("--check", action="store_true", help="fail if sitemap.xml is stale")
    args = argp.parse_args()
    urls = sitemap_urls()
    expected = render(urls)
    target = ROOT / "sitemap.xml"
    if args.check:
        if not target.exists() or target.read_text(encoding="utf-8") != expected:
            raise SystemExit("Sitemap is stale. Run: python3 scripts/generate_sitemap.py")
    else:
        target.write_text(expected, encoding="utf-8")
    print(f"Sitemap: {len(urls)} public canonical URLs")

if __name__ == "__main__":
    main()
