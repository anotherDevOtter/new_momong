"""남자 헤어이미지맵(design/app-images/male-hair-map-37.png) 만들기.

여자 맵(design/app-images/hair-map-37.png)을 바탕으로 깔고, 사진 칸만 남자 사진으로 바꾼다.
축·글자·칸 위치가 여자 맵과 똑같아서 화면 위 표식 좌표를 그대로 쓸 수 있다.

남자 사진: design/male-hair-map/<사분면>-<1..4>.jpg  (ws · cs · wh · ch, 각 4장, 왼쪽→오른쪽)
없는 사분면은 여자 사진이 그대로 남는다.

    python3 tools/compose-male-hair-map.py
"""
import os
from PIL import Image, ImageOps

from to_webp import to_webp

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'design', 'male-hair-map')
BASE = os.path.join(ROOT, 'design', 'app-images', 'hair-map-37.png')
OUT = os.path.join(ROOT, 'design', 'app-images', 'male-hair-map-37.png')

# 여자 맵에서 잰 사진 칸 (x0, x1) · (y0, y1). 가운데 축선(x 834-835, y 453-454)은 피한다.
COLS_W = [(83, 265), (270, 455), (460, 644), (649, 832)]
COLS_C = [(838, 1022), (1027, 1211), (1216, 1401), (1406, 1587)]
ROW_S = (193, 452)
ROW_H = (458, 712)
QUADS = {'ws': (COLS_W, ROW_S), 'cs': (COLS_C, ROW_S), 'wh': (COLS_W, ROW_H), 'ch': (COLS_C, ROW_H)}


def fit(photo, w, h):
    """얼굴이 여자 칸과 비슷한 크기로 오도록 위쪽 중심으로 잘라 맞춘다."""
    pw, ph = photo.size
    cw = int(pw * 0.74)
    ch = int(cw * h / w)
    left = (pw - cw) // 2
    top = int(ph * 0.05)
    if top + ch > ph:
        top = ph - ch
    return photo.crop((left, top, left + cw, top + ch)).resize((w, h), Image.LANCZOS)


def main():
    im = Image.open(BASE).convert('RGB')
    for q, (cols, (y0, y1)) in QUADS.items():
        for i, (x0, x1) in enumerate(cols, 1):
            p = os.path.join(SRC, f'{q}-{i}.jpg')
            if not os.path.exists(p):
                continue
            photo = ImageOps.exif_transpose(Image.open(p)).convert('RGB')
            im.paste(fit(photo, x1 - x0 + 1, y1 - y0 + 1), (x0, y0))
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    im.save(OUT, optimize=True)
    print('saved', OUT)
    to_webp('male-hair-map-37')  # 앱에서 쓰는 파일


if __name__ == '__main__':
    main()
