"""Pack the DEV game for local review, using only the checked-in client files.

Run with Python 3. No network, account, Worker, build tool or server required.
The HTML accepts file: and loopback HTTP. The map covers lazy movie exports.
"""

from base64 import b64encode
from io import BytesIO
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
GAME = HERE / 'life-jackpot'
DEST = HERE / 'preview' / 'life-jackpot-dev.zip'
MODULE = re.compile(r"""(\bfrom\s+|\bimport\s*\(\s*)(['"])\./([a-z0-9-]+\.js)\2""")
POLICY = ("default-src 'none'; script-src 'unsafe-inline' data:; style-src 'unsafe-inline' data:; "
          "img-src data: blob:; media-src blob:; connect-src 'none'; object-src 'none'; "
          "frame-src 'none'; base-uri 'none'; form-action 'none'")


def data(mime, payload):
    if isinstance(payload, str):
        payload = payload.encode('utf-8')
    return 'data:' + mime + ';base64,' + b64encode(payload).decode('ascii')


def replace_once(text, before, after):
    if text.count(before) != 1:
        raise ValueError('Unexpected source while packaging ' + before[:80])
    return text.replace(before, after)


def source(path):
    return path.read_text(encoding='utf-8')


def modules():
    # Follow only relative client imports within this one directory. Reject an
    # unfamiliar path instead of copying a directory tree into the preview.
    pending = ['life.js']
    imports = {}

    def specifier(match):
        filename = match[3]
        pending.append(filename)
        return match[1] + match[2] + 'life/' + filename + match[2]

    while pending:
        name = pending.pop()
        key = 'life/' + name
        if key in imports:
            continue
        path = GAME / name
        if path.is_symlink() or path.resolve().parent != GAME:
            raise ValueError(name)
        code = MODULE.sub(specifier, source(path))
        if name == 'life.js':
            code = replace_once(code, 'const VIEWER = DEV_HOST &&',
                                "const VIEWER = (location.protocol === 'file:' || location.hostname === '127.0.0.1') &&")
        if re.search(r"""(?:\bfrom\s+|\bimport\s*\(?\s*)['"](?!life/)""", code):
            raise ValueError('Unsupported module path in ' + name)
        imports[key] = data('text/javascript;charset=utf-8', code)
    return json.dumps({'imports': imports}, separators=(',', ':'), sort_keys=True)


def controls(icon):
    code = source(ROOT / 'asobi-controls.js')
    css = data('text/css;charset=utf-8', source(ROOT / 'asobi-controls.css'))
    code = replace_once(code, "new URL('asobi-controls.css?v=room1', room.root)", repr(css))
    code = replace_once(code, "new URL('icon-192.png', room.root)", repr(icon))
    code = code.replace('ゲーム一覧に戻ります', 'このファイルのタイトル画面に戻ります')
    code = replace_once(code, 'この端末の全ゲームに適用されます。', 'この試遊版の音量を調整します。')
    # Provide the same non-recording gallery as the DEV URL, from the More panel.
    code = replace_once(code, "html = shortcuts() + button('favorite', 'favorite', 'お気に入り')",
                        """html = shortcuts() + (location.search ? '' :
        '<a class="guide" href="?effects=1">演出一覧を開く（記録なし）</a>')""")
    return code


def page():
    html = source(GAME / 'classic.html')
    icon = data('image/png', (ROOT / 'icon-192.png').read_bytes())
    html = replace_once(html, '/dev/refresh/icon-192.png', icon)
    html = replace_once(html, '<meta charset="utf-8" />',
                        '<meta charset="utf-8" />\n<meta http-equiv="Content-Security-Policy" content="' + POLICY + '">')
    html = replace_once(html, 'Asobiroom DEV</title>', 'Asobiroom DEV・端末内の試遊版</title>')
    html = html.replace('/dev/home-library/', '?')
    html = replace_once(html, 'src="/dev/refresh/asobi-runtime.js?v=room1"', '')
    html = replace_once(html, 'data-experimental\n    ></script>',
                        'data-experimental>' + source(ROOT / 'asobi-runtime.js') + '</script>')
    html = replace_once(html, '<script defer src="/dev/refresh/asobi-controls.js?v=room1"></script>', '')
    html = replace_once(html, '<link rel="stylesheet" href="/dev/refresh/asobi-stage.css?v=room1" />',
                        '<style>' + source(ROOT / 'asobi-stage.css') + '</style>')
    html = re.sub(r'<link rel="stylesheet" href="\./([a-z-]+\.css)" />',
                  lambda m: '<style>' + source(GAME / m[1]) + '</style>', html)
    if re.search(r'<(?:link rel="stylesheet"|(?:a|link|script) [^>]*(?:src|href|data-home)="/)', html):
        raise ValueError('Unexpected page reference')
    boot = """<script type="module">
if (location.protocol === "file:" ||
    (location.protocol === "http:" && location.hostname === "127.0.0.1")) {
  try {
    await import("life/life.js");
  } catch (error) {
    document.body.replaceChildren("起動できませんでした。展開したHTMLを最新版のブラウザで開いてください。");
    console.error(error);
  }
} else {
  document.body.replaceChildren("端末内で試すための開発版です。HTMLファイルを保存して開いてください。");
}
</script>"""
    html = replace_once(html, '<script type="module" src="./life.js"></script>',
                        '<script>' + controls(icon) + '</script>\n' +
                        '<script type="importmap">' + modules() + '</script>\n' + boot)
    return html


def archive():
    contents = BytesIO()
    with ZipFile(contents, mode='w') as z:
        file = ZipInfo('life-jackpot-dev.html')
        file.create_system = 3
        file.external_attr = 0o100644 << 16
        z.writestr(file, page().encode('utf-8'), compress_type=ZIP_DEFLATED, compresslevel=9)
    return contents.getvalue()


if __name__ == '__main__':
    result = archive()
    DEST.parent.mkdir(exist_ok=True)
    DEST.write_bytes(result)
    print(DEST.name, len(result), 'bytes')
