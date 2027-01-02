"""앱 안내용 이미지 원본(design/app-images/*.png)을 앱에서 쓰는 WebP(src/assets/guide/*.webp)로 바꾼다.

원본 PNG 는 한 장에 1~2MB 라 매장 와이파이에서 늦게 떴다. 품질 95 는 머릿결까지 원본과 거의 같다 (2027-01-02).
앱은 이 WebP 를 import 로 쓴다 — 파일 이름에 내용 해시가 붙어 기기에 1년 저장되고, 그림을 바꾸면 바로 새로 받는다.

    python3 tools/to_webp.py                # 전부
    python3 tools/to_webp.py report-cover   # 하나만
"""
import os
import sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ORIGINALS = os.path.join(ROOT, 'design', 'app-images')
OUT_DIR = os.path.join(ROOT, 'src', 'assets', 'guide')


def to_webp(name):
    os.makedirs(OUT_DIR, exist_ok=True)
    out = os.path.join(OUT_DIR, f'{name}.webp')
    Image.open(os.path.join(ORIGINALS, f'{name}.png')).convert('RGB').save(out, 'WEBP', quality=95, method=6)
    print('saved', out, os.path.getsize(out) // 1024, 'KB')


if __name__ == '__main__':
    for n in sys.argv[1:] or sorted(f[:-4] for f in os.listdir(ORIGINALS) if f.endswith('.png')):
        to_webp(n)
