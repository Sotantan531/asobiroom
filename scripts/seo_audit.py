#!/usr/bin/env python3
"""Audit public pages without modifying games; stdlib only."""
import argparse
import collections
import json
import re
import subprocess
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote
from generate_sitemap import ROOT, ORIGIN, canonical_url, sitemap_urls, render, EXCLUDED

class Page(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.title = []
        self.in_title = False
        self.desc = []
        self.canonical = []
        self.links = []
        self.assets = []
        self.noindex = False
        self.warnings = []
        self.blocking = []
        self.in_body = False
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'body': self.in_body = True
        if tag == 'title':
            self.in_title = True
            self.title.append('')
        if tag == 'meta':
            name = (a.get('name') or '').lower()
            content = a.get('content') or ''
            if name == 'description': self.desc.append(content)
            if name in ('robots','googlebot') and re.search(r'(?:^|[\s,])(?:noindex|none)(?:$|[\s,])',content.lower()):
                self.noindex = True
        if tag == 'link' and 'canonical' in (a.get('rel') or '').lower().split():
            self.canonical.append(a.get('href'))
        if tag == 'a' and a.get('href'): self.links.append(a['href'])
        if tag in ('img','script','audio','video','source') and a.get('src'):
            self.assets.append(a['src'])
        if tag == 'link' and a.get('href') and (a.get('rel') or '').lower() in ('stylesheet','preload','modulepreload','icon','manifest'):
            self.assets.append(a['href'])
        if tag == 'img' and 'alt' not in a: self.warnings.append('image missing alt')
        if tag == 'img' and not ('width' in a and 'height' in a): self.warnings.append('image has no explicit width/height (CSS may reserve space)')
        if tag == 'script' and not self.in_body and a.get('src') and 'defer' not in a and 'async' not in a and a.get('type') != 'module':
            self.blocking.append(a['src'])
    def handle_endtag(self, tag):
        if tag == 'title': self.in_title = False
    def handle_data(self, data):
        if self.in_title: self.title[-1] += data

def local_target(base, target):
    if target.startswith(('#','data:','mailto:','tel:','javascript:','blob:')): return None
    try: u = urlsplit(urljoin(base,target))
    except ValueError: return None
    if u.scheme not in ('http','https') or u.netloc not in ('asobiroom.net','www.asobiroom.net'): return None
    p = unquote(u.path).lstrip('/')
    if not p or p.endswith('/'): p += 'index.html'
    if not p.endswith('.html') and not (ROOT / p).is_file() and (ROOT / p / 'index.html').is_file(): p += '/index.html'
    return p

def run():
    files = [p for p in subprocess.check_output(['git','ls-files','-z'],cwd=ROOT).decode().split('\0') if p and (ROOT/p).is_file()]
    known=set(files)
    errors=[]; warnings=[]; titles=collections.defaultdict(list); descriptions=collections.defaultdict(list); rows=[]; inbound=collections.Counter()
    expected=sitemap_urls()
    if (ROOT/'sitemap.xml').read_text(encoding='utf-8') != render(expected): errors.append('sitemap.xml differs from canonical pages')
    robots=(ROOT/'robots.txt').read_text(encoding='utf-8')
    if 'Sitemap: '+ORIGIN+'/sitemap.xml' not in robots: errors.append('robots.txt lacks sitemap URL')
    for p in files:
        if not p.endswith('.html') or EXCLUDED.match(p): continue
        m=Page();m.feed((ROOT/p).read_text(encoding='utf-8'))
        base=canonical_url(p);indexable=base in expected
        if indexable:
            if len(m.title)!=1 or not m.title[0].strip(): errors.append(p+': missing or duplicate title')
            else: titles[m.title[0].strip()].append(p)
            if len(m.desc)!=1 or not m.desc[0].strip(): errors.append(p+': missing or duplicate description')
            else: descriptions[m.desc[0].strip()].append(p)
        for link in set(m.links+m.assets):
            local=local_target(base,link)
            if local is not None:
                if local not in known: warnings.append(p+': unresolved local reference '+link[:200])
                elif link in m.links and local.endswith('.html'): inbound[local]+=1
        for w,n in collections.Counter(m.warnings).items(): warnings.append(f'{p}: {w} ({n})')
        size=(ROOT/p).stat().st_size
        if size>200000: warnings.append(f'{p}: HTML {size} bytes; profile embedded scripts before splitting')
        if m.blocking: warnings.append(f'{p}: {len(m.blocking)} head blocking scripts; inspect execution dependencies')
        local_assets={local_target(base,a) for a in m.assets}
        asset_bytes=sum((ROOT/a).stat().st_size for a in local_assets if a in known)
        rows.append(dict(path=p,indexable=indexable,html_bytes=size,direct_asset_bytes=asset_bytes,blocking_head=len(m.blocking)))
    for label,items in [('title',titles),('description',descriptions)]:
        for pages in items.values():
            if len(pages)>1: errors.append('duplicate '+label+': '+', '.join(pages))
    for row in rows:
        if row['indexable'] and row['path']!='index.html' and not inbound[row['path']]: warnings.append(row['path']+': no static inbound links')
    return dict(indexable=len(expected),checked=len(rows),errors=errors,warnings=warnings,pages=rows)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--json', action='store_true')
    args=parser.parse_args()
    result=run()
    if args.json: print(json.dumps(result,ensure_ascii=False,indent=2))
    else:
        print(f"{result['checked']} HTML pages; {result['indexable']} sitemap URLs; {len(result['errors'])} errors; {len(result['warnings'])} warnings")
        for item in result['errors']: print('ERROR',item)
        for item in result['warnings']: print('WARN',item)
        print('Sizes are source bytes, not transfer bytes or Core Web Vitals.')
    raise SystemExit(bool(result['errors']))

if __name__=='__main__': main()
