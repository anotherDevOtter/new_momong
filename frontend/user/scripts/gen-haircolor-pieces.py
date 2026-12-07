"""리포트 '어울리는 헤어 컬러' 피스 이미지 생성.
실사 모발 피스 사진(scripts/haircolor-source.png, 흰 배경 · 중간 브라운) 한 장에
계절 톤별 추천 색을 입혀 투명 배경 PNG 를 만든다. 결 · 윤기는 원본 사진 것을 그대로 쓴다.
색 목록: src/components/new/hairColorPieces.json  (계절 → 톤 3개 → 색 4개)
원본 사진: ChatGPT 이미지 생성 (2026-12-07)
사용 (frontend/user 에서):
  python scripts/gen-haircolor-pieces.py scripts/haircolor-source.png public/new/haircolor
"""
import json
import os
import sys
import numpy as np
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
SIZE = 360
HERE = os.path.dirname(os.path.abspath(__file__))
with open(os.path.join(HERE, '..', 'src', 'components', 'new', 'hairColorPieces.json'), encoding='utf-8') as f:
    DATA = {k: v for k, v in json.load(f).items() if not k.startswith('_')}


def hex2rgb(c):
    return np.array([int(c[k:k+2], 16) for k in (1, 3, 5)], float)/255


im = Image.open(src).convert('RGB').resize((SIZE, SIZE), Image.LANCZOS)
p = np.asarray(im, float)/255
L = p @ np.array([0.299, 0.587, 0.114])
# 흰 배경 → 투명. 머리카락은 어둡고 배경은 거의 흰색이라 밝기로 가린다.
alpha = np.clip((0.975 - L)/(0.975 - 0.70), 0, 1)
Lm = np.median(L[alpha > 0.98])
r = L/Lm                                   # 원본 대비 밝기(결 · 윤기)

n = 0
for season, tones in DATA.items():
    for tone in tones:
        for i, (_name, c) in enumerate(tone['colors'], start=1):
            t = hex2rgb(c)
            lo = t[None, None, :]*np.minimum(r, 1)[..., None]
            # 원본보다 밝은 곳(윤기)은 흰색 쪽으로 — 어두운 색도 윤기가 보이게
            k = 0.55 if t.mean() < 0.2 else 0.75
            hi = t + (1 - t)*np.clip((r - 1)*k, 0, 1)[..., None]*(0.6 + 0.4*(1 - t.mean()))
            rgb = np.where((r > 1)[..., None], hi, lo)
            rgba = np.dstack([np.clip(rgb, 0, 1), alpha])
            Image.fromarray((rgba*255).astype(np.uint8), 'RGBA').save(
                f"{out}/{season}-{tone['key']}-{i}.png", optimize=True)
            n += 1
print('ok', n)
