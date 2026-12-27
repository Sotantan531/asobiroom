"""Decode the six PNGs produced by browser.py using local Pillow + zxing-cpp."""
from pathlib import Path
import sys

from PIL import Image
import zxingcpp

for width in (1366,390):
    for index,size in enumerate(((1080,1080),(1080,1920),(1200,630))):
        path=Path(sys.argv[1])/f'clear-{width}-portrait{index}.png'
        with Image.open(path) as image:
            assert image.size == size,path
            result=zxingcpp.read_barcode(image)
            assert result and result.text=='http://localhost/dev/refresh/labs/dungeon-jackpot/#tower=1.0.0.5791'
            print('PASS PNG size and challenge QR',width,size)
