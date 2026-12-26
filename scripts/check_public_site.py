#!/usr/bin/env python3
"""Check browser-facing HTML, navigation and publisher setup without making requests.

Run from the repository: python3 scripts/check_public_site.py [unpacked-pages-directory]
Uses only the standard library. The optional directory must be a built copy of this checkout.
"""
import argparse
import json
import re
import subprocess
import sys
from collections import Counter, defaultdict
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

from generate_sitemap import ROOT, ORIGIN, EXCLUDED, canonical_url, render, sitemap_urls

# These anchors are registered after the home app starts.
APP_ROUTES = {"arcadeProfile", "arcadeRankings", "favorites", "shelf", "arcadeFeed", "arcadeMissions",
              "arcadeAchievements", "arcadeCommunityPublish"}


class Page(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=True)
        self.tags = defaultdict(list)
        self.ids = set()
        self.meta = defaultdict(list)
        self.canonical = []
        self.refs = []
        self.scripts = []
        self.title = ""
        self.part = ""
        self.feed(source)
        self.close()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.tags[tag].append(a)
        if a.get("id"):
            self.ids.add(a["id"])
        if tag == "meta":
            self.meta[a.get("name") or a.get("property")].append(a.get("content"))
        if tag == "link" and "canonical" in (a.get("rel") or "").split():
            self.canonical.append(a.get("href"))
        if tag == "script" and a.get("type") == "application/ld+json":
            self.part = "json"
        elif tag == "title" and not self.title:
            self.part = "title"
        for key in ("src", "href", "poster"):
            if a.get(key) and tag != "use":
                self.refs.append(a[key])

    def handle_data(self, data):
        if self.part == "title":
            self.title += data.strip()
        if self.part == "json":
            self.scripts.append(json.loads(data))

    def handle_endtag(self, tag):
        if tag in ("title", "script"):
            self.part = ""


def check(root, built):
    issues = []
    files = subprocess.check_output(["git", "ls-files", "-z", "--", "*.html"], cwd=ROOT)
    paths = [p for p in files.decode().split("\0") if p and not EXCLUDED.match(p)]
    pages = {}
    for name in paths:
        file = root / name
        if not file.is_file():
            issues.append(f"Missing page: {name}")
            continue
        try:
            pages[canonical_url(name)] = Page(file.read_text(encoding="utf-8"))
        except ValueError as err:
            issues.append(f"{name}: {err}")
    public = sitemap_urls()
    if (root / "sitemap.xml").read_text(encoding="utf-8") != render(public):
        issues.append("Regenerate sitemap.xml with scripts/generate_sitemap.py")
    if not set(public) <= pages.keys():
        issues.append("A sitemap entry has no HTML page")
    if (root / "CNAME").read_text().strip() != urlsplit(ORIGIN).hostname:
        issues.append("CNAME and canonical host differ")
    robots = (root / "robots.txt").read_text()
    if f"Sitemap: {ORIGIN}/sitemap.xml" not in robots or re.search(r"(?im)^Disallow:\s*/\s*$", robots):
        issues.append("Check robots.txt access and sitemap location")

    targets = set()
    for url, page in pages.items():
        if not page.title:
            issues.append(f"{url}: missing title")
        if url in public:
            if page.canonical != [url] or page.meta["og:url"] != [url]:
                issues.append(f"{url}: canonical and og:url must match the page")
            for field in ("description", "og:title", "og:description", "og:image"):
                if len(page.meta[field]) != 1 or not page.meta[field][0]:
                    issues.append(f"{url}: expected one {field}")
            if len(page.tags["h1"]) != 1:
                issues.append(f"{url}: expected one h1")
        elif not any("noindex" in item for item in page.meta["robots"]):
            issues.append(f"{url}: expected explicit noindex or a canonical page")
        for data in page.scripts:
            if data.get("url", url) != url:
                issues.append(f"{url}: wrong URL in structured data")
        for ref in page.refs + page.meta["og:image"]:
            u = urlsplit(urljoin(url, ref))
            if u.hostname != urlsplit(ORIGIN).hostname:
                continue
            if u.scheme != "https":
                issues.append(f"{url}: non-HTTPS link {ref}")
            name = unquote(u.path).lstrip("/")
            if EXCLUDED.match(name):
                issues.append(f"{url}: private or internal path {ref}")
                continue
            target = root / name
            if target.is_dir():
                target = target / "index.html"
            targets.add(target)
            if not target.is_file():
                issues.append(f"{url}: missing {ref}")
                continue
            if u.fragment and target.suffix == '.html':
                base = canonical_url(target.relative_to(root).as_posix())
                fragment = unquote(u.fragment)
                if base == ORIGIN + "/" and fragment in APP_ROUTES:
                    continue
                if base not in pages or fragment not in pages[base].ids:
                    issues.append(f"{url}: missing anchor {ref}")

    # A game's trail follows the public catalog, even for a separate noindex play URL.
    trails = {ORIGIN + "/": [ORIGIN + "/"]}
    for url in public:
        page = pages.get(url)
        if not page or not any(d.get("@type") in {"CollectionPage", "VideoGame", "Article"}
                               for d in page.scripts):
            continue
        lists = [d.get("itemListElement") for d in page.scripts if d.get("@type") == "BreadcrumbList"]
        if len(lists) != 1 or not isinstance(lists[0], list) or len(lists[0]) < 2:
            issues.append(f"{url}: expected one breadcrumb trail")
            continue
        if not all(isinstance(x, dict) and x.get("@type") == "ListItem" and x.get("name")
                   and x.get("position") == i and x.get("item") in public
                   for i, x in enumerate(lists[0], 1)):
            issues.append(f"{url}: invalid breadcrumb name, position or URL")
            continue
        trails[url] = [x["item"] for x in lists[0]]
    for url, trail in trails.items():
        if len(trail) > 1 and (trail[-1] != url or trails.get(trail[-2]) != trail[:-1]):
            issues.append(f"{url}: breadcrumb differs from canonical URL or parent trail")

    for label, values in (("title", (p.title for p in pages.values())),
                          ("description", (pages[u].meta["description"][0] for u in public
                                           if u in pages and pages[u].meta["description"]))):
        for value, count in Counter(values).items():
            if count > 1:
                issues.append(f"Repeated {label}: {value}")

    home = pages.get(ORIGIN + "/")
    catalog = pages.get(ORIGIN + "/games.html")
    if not home or not catalog:
        sys.exit("Home or catalog page is missing")
    account = home.meta["google-adsense-account"]
    ads = (root / "ads.txt").read_text().strip().splitlines()
    if len(account) != 1 or not re.fullmatch(r"ca-pub-\d{16}", account[0] or ""):
        issues.append("Expected one AdSense verification meta tag")
    else:
        if f"google.com, {account[0][3:]}, DIRECT, f08c47fec0942fa0" not in ads:
            issues.append("ads.txt does not match the verified publisher")
        src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + account[0]
        for url, page in pages.items():
            tags = [link for link in page.refs if "adsbygoogle.js" in link]
            if tags != ([src] if page is home else []):
                issues.append(f"{url}: unexpected advertising script")
            if any("adsbygoogle" in item.get("class", "") for item in page.tags["ins"]):
                issues.append(f"{url}: review unapproved ad slot")

    cards = re.findall(r"\{ id: '([^']+)', title: '[^']+', href: '([^']+)'", (root / "home-catalog.js").read_text())
    if not cards or len(cards) != len(set(item[0] for item in cards)):
        issues.append("Game registry empty or has duplicate IDs")
    practices = set()
    for game, play in cards:
        guide = "/choice-ten/" if game == "choice-ten" else f"/guides/{game}/"
        for source in (home, catalog):
            if not {play, guide} <= set(source.refs):
                issues.append(f"{source.title}: missing play or guide link for {game}")
        if ORIGIN + guide not in public or ORIGIN + guide not in pages or play not in pages[ORIGIN + guide].refs:
            issues.append(f"{guide}: guide must link to the game and be in sitemap")
        # Ordinary articles may also use #practice for written advice. A local
        # practice module marks an interactive lesson in the public catalog.
        script = root / guide.lstrip("/") / "practice.js"
        lesson = pages.get(ORIGIN + guide)
        if not lesson or not script.is_file():
            continue
        practices.add(guide + "#practice")
        paths = {urlsplit(urljoin(guide, ref)).path for ref in lesson.refs}
        if ("practice" not in lesson.ids or "#practice" not in lesson.refs
                or not {guide + "practice.js", guide + "practice.css"} <= paths):
            issues.append(f"{guide}: check practice navigation, script and style")

        # An import can fail while the article, CSS and script all return 200.
        for ref in re.findall(r"""\bfrom\s+['"]([^'"]+)['"]""", script.read_text(encoding="utf-8")):
            module = urlsplit(urljoin(ORIGIN + guide, ref))
            if module.hostname != urlsplit(ORIGIN).hostname or not (root / module.path.lstrip("/")).is_file():
                issues.append(f"{guide}: missing local practice dependency {ref}")
    for source in (home, catalog):
        linked = {ref for ref in source.refs if ref.startswith("/guides/") and ref.endswith("/#practice")}
        if linked != practices:
            issues.append(f"{source.title}: practice links differ from guides: {sorted(linked ^ practices)}")

    sw = (root / "service-worker.js").read_text()
    for source in (home, catalog):
        for script in source.tags["script"] + source.tags["link"]:
            ref = script.get("src") or (script.get("href") if script.get("rel") == "stylesheet" else "")
            if ref and ref.startswith("/") and repr(ref) not in sw:
                issues.append(f"Missing versioned asset in service worker: {ref}")
    if built:
        for path in ("ops", "scripts", "dev", "AGENTS.md", "AGENTS.html", "gunman-worker.mjs"):
            if (root / path).exists():
                issues.append(f"Internal file in Pages build: {path}")
        for ext in ("*.mjs", "*.cjs", "*.sql"):
            if any(root.rglob(ext)):
                issues.append(f"Internal file in Pages build: {ext}")
    print(f"Checked {len(pages)} pages, {len(public)} sitemap URLs, {len(cards)} games, {len(practices)} practices, "
          f"{len(targets)} distinct local targets and the home AdSense ID.")
    for issue in issues:
        print(issue, file=sys.stderr)
    return int(bool(issues))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("site", type=Path, nargs="?")
    args = parser.parse_args()
    sys.exit(check(args.site.resolve() if args.site else ROOT, bool(args.site)))
