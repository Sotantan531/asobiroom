"""Independent optical readback of the 3 real PNGs from test-voyages.py."""
from pathlib import Path
from urllib.parse import urlsplit
import sys

from PIL import Image
import zxingcpp
from portal_fixture import mount


def verify(root):
    destinations=set()
    for i,dims in enumerate([(1080,1080),(1080,1920),(1200,630)]):
        with Image.open(Path(root)/('card-'+str(i)+'.png')) as image:
            assert image.size==dims
            codes=zxingcpp.read_barcodes(image)
            assert len(codes)==1,codes
            url=urlsplit(codes[0].text)
            assert url.scheme=='http' and url.hostname=='127.0.0.1'
            assert not (url.username or url.password or url.query or url.fragment)
            assert url.path==mount
            destinations.add(codes[0].text)
    assert len(destinations)==1
    print('PASS three PNG dimensions, same clean game URL')


if __name__=='__main__':
    verify(sys.argv[1])
