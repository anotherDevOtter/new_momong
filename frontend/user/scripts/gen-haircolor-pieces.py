"""리포트 '어울리는 헤어 컬러' 피스 이미지 생성.
실사 모발 피스 사진(haircolor/_source.png, 흰 배경 · 중간 브라운) 한 장에
계절별 색을 입혀 투명 배경 PNG 20장을 만든다. 결 · 윤기는 원본 사진 것을 그대로 쓴다.
사용: python scripts/gen-haircolor-pieces.py scripts/haircolor-source.png public/new/haircolor
원본 사진: ChatGPT 이미지 생성 (2026-12-07)
"""
import sys
import numpy as np
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
SIZE = 360

# 계절 성격에 맞춘 염색 컬러 (2026-12-07)
#  봄 = 라이트 · 웜 · 브라이트   여름 = 라이트 · 뮤트 · 쿨
#  가을 = 뮤트 · 웜 · 다크       겨울 = 브라이트 · 쿨 · 딥
COLORS = {
    'spring': ['#7A4A26', '#9A5A34', '#A8703C', '#BB8648', '#C99C66'],
    'summer': ['#5C504A', '#6C5D56', '#76605F', '#84756C', '#968A80'],
    'autumn': ['#3A2619', '#4E3220', '#55452C', '#683823', '#5C4232'],
    'winter': ['#121113', '#0F1220', '#2A2228', '#2E1424', '#1C1D22'],
}


def hex2rgb(c):
    return np.array([int(c[k:k+2], 16) for k in (1, 3, 5)], float)/255


im = Image.open(src).convert('RGB').resize((SIZE, SIZE), Image.LANCZOS)
p = np.asarray(im, float)/255
L = p @ np.array([0.299, 0.587, 0.114])
# 흰 배경 → 투명. 머리카락은 어둡고 배경은 거의 흰색이라 밝기로 가린다.
alpha = np.clip((0.975 - L)/(0.975 - 0.70), 0, 1)
hair = alpha > 0.98
Lm = np.median(L[hair])
r = L/Lm                                   # 원본 대비 밝기(결 · 윤기)
for s, cs in COLORS.items():
    for i, c in enumerate(cs, start=1):
        t = hex2rgb(c)
        lo = t[None, None, :]*np.minimum(r, 1)[..., None]
        # 원본보다 밝은 곳(윤기)은 흰색 쪽으로 — 어두운 색도 윤기가 보이게
        k = 0.55 if t.mean() < 0.2 else 0.75
        hi = t + (1 - t)*np.clip((r - 1)*k, 0, 1)[..., None]*(0.6 + 0.4*(1 - t.mean()))
        rgb = np.where((r > 1)[..., None], hi, lo)
        rgba = np.dstack([np.clip(rgb, 0, 1), alpha])
        Image.fromarray((rgba*255).astype(np.uint8), 'RGBA').save(f'{out}/{s}-{i}.png', optimize=True)
print('ok')
