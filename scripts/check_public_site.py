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

# Only these client-side modules are needed for public result images.
# All other tournament assets belong to the authenticated DEV deployment.
RESULT_MODULES = {"asobi-result.mjs", "grand-prix/qr.mjs"}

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
        if built and name.startswith("grand-prix/"):
            continue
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
    clips = set()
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
        if lesson:
            videos = lesson.tags["video"]
            path = f"/assets/home/previews/{game}.webm"
            if len(videos) != 1 or urlsplit(videos[0].get("src") or "").path != path:
                issues.append(f"{guide}: expected one gameplay clip for {game}")
            else:
                video = videos[0]
                clips.add(path)
                if (video.get("preload") != "none" or "autoplay" in video or "loop" in video
                        or not {"controls", "muted", "playsinline"} <= video.keys()
                        or not video.get("poster") or not video.get("aria-labelledby")
                        or not video.get("aria-describedby") or not lesson.tags["figcaption"]):
                    issues.append(f"{guide}: check manual video controls, poster and accessible caption")
                for key in ("aria-labelledby", "aria-describedby"):
                    for target_id in (video.get(key) or "").split():
                        if target_id not in lesson.ids:
                            issues.append(f"{guide}: missing {key} target {target_id}")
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
        for path in RESULT_MODULES:
            if not (root / path).is_file():
                issues.append(f"Missing public result image module: {path}")
        for file in (root / "grand-prix").rglob("*"):
            if file.is_file() and file.relative_to(root).as_posix() not in RESULT_MODULES:
                issues.append(f"DEV tournament asset in Pages build: {file}")
        for ext in ("*.mjs", "*.cjs", "*.sql"):
            for file in root.rglob(ext):
                if file.relative_to(root).as_posix() not in RESULT_MODULES:
                    issues.append(f"Internal file in Pages build: {file}")
    print(f"Checked {len(pages)} pages, {len(public)} sitemap URLs, {len(cards)} games, {len(practices)} practices, {len(clips)} video guides, "
          f"{len(targets)} distinct local targets and the home AdSense ID.")
    for issue in issues:
        print(issue, file=sys.stderr)
    return int(bool(issues))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("site", type=Path, nargs="?")
    args = parser.parse_args()
    sys.exit(check(args.site.resolve() if args.site else ROOT, bool(args.site)))
