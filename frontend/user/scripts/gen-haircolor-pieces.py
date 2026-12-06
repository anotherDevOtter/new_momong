"""리포트 '어울리는 헤어 컬러' 가발 피스 이미지 생성.
계절별 색은 원본 스와치(.jpg)의 평균색에서 뽑아 두었다 — 아래 COLORS.
사용: python3 scripts/gen-haircolor-pieces.py public/new/haircolor
"""
import sys, numpy as np
from PIL import Image
out = sys.argv[1]
W, H, SS = 240, 560, 2            # 결과 크기, 슈퍼샘플
w, h = W*SS, H*SS
COLORS = {
    'spring': ['#35261C', '#4E3320', '#583C22', '#896235', '#967350'],
    'summer': ['#696053', '#72635A', '#57504D', '#45403B', '#484647'],
    'autumn': ['#170F0D', '#23160F', '#322115', '#43331C', '#65462E'],
    'winter': ['#15120F', '#1B1716', '#0C0C0C', '#16151F', '#DBD9DA'],
}
cols = {(s, i+1): np.array([int(c[k:k+2], 16) for k in (1, 3, 5)], float)/255
        for s, cs in COLORS.items() for i, c in enumerate(cs)}

def strand_noise(rng, n):
    # 가는 결 여러 겹 — 굵기가 다른 머리카락 다발
    x = np.arange(n, dtype=float); v = np.zeros(n)
    for period, amp in [(3,1.0),(7,0.8),(16,0.6),(40,0.5),(110,0.35)]:
        k = n//period + 3
        pts = rng.standard_normal(k)
        v += amp*np.interp(x/period, np.arange(k), pts)
    v = (v - v.mean())/v.std()
    return v

for (s,i), base in cols.items():
    rng = np.random.default_rng(list(COLORS).index(s) * 10 + i)
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    u = xx/w; t = yy/h
    # 살짝 흐르는 결 (아래로 갈수록 흔들림)
    drift = 6*SS*np.sin(t*np.pi*1.3 + u*2.1) * t + 3*SS*np.sin(t*7 + u*9)*t
    xs = np.clip(xx + drift, 0, w-1).astype(int)
    n1 = strand_noise(rng, w)[xs]
    n2 = strand_noise(rng, w)[np.clip(xx*1.0 - drift*0.5, 0, w-1).astype(int)]
    lowy = np.interp(t, np.linspace(0,1,9), rng.uniform(-0.5,0.5,9))
    tex = 0.6*n1 + 0.4*n2*(0.6+lowy)
    light = base.mean()
    contrast = 0.10 if light > 0.6 else 0.16
    shade = 1 + contrast*tex
    # 둥근 다발 — 가장자리 어둡게
    shade *= 0.80 + 0.20*np.sin(np.pi*np.clip(u,0,1))**0.6
    # 위쪽은 묶인 부분이라 조금 어둡게
    shade *= 0.88 + 0.12*np.clip(t/0.18,0,1)
    img = base[None,None,:]*shade[...,None]
    # 윤기 띠 (결 따라 끊기는 하이라이트)
    band = np.exp(-((t-0.30)/0.06)**2) + 0.45*np.exp(-((t-0.62)/0.05)**2)
    gl = band*np.clip(0.55 + 0.45*n1, 0, 1.3)*(0.30 if light < 0.25 else 0.22)
    if light > 0.6: gl *= 0.6
    img = img + (1-img)*gl[...,None]*0.9
    img = np.clip(img, 0, 1)
    # 가발 피스 모양 — 위는 클립(웨프트) 띠, 아래로 갈수록 가늘어지며 끝이 결대로 흩어진다
    CLIP = 0.075
    half = np.where(t < 0.70, 0.40 + 0.04*np.clip((t-CLIP)/0.25,0,1),
                    0.44 - 0.30*(np.clip(t-0.70,0,None)/0.30)**1.4)
    cx = 0.5 + 0.012*np.sin(t*5.0)*t
    d = np.abs(u - cx)/np.maximum(half, 1e-3)
    alpha = np.clip((1 - d)*w*half/2.5, 0, 1)
    # 끝 — 가닥마다 길이를 다르게, 부드럽게 사라짐
    endn = strand_noise(rng, w)[xs]
    endt = 0.93 + 0.035*endn - 0.10*np.abs(u-0.5)*2
    alpha *= np.clip((endt - t)/0.04, 0, 1)
    alpha *= (t > CLIP*0.6)
    # 클립 띠
    clip = (t >= 0.012) & (t < CLIP) & (np.abs(u-0.5) < 0.43)
    cy = (t - 0.012)/(CLIP-0.012)
    metal = 0.22 + 0.28*np.exp(-((cy-0.35)/0.18)**2)
    img = np.where(clip[...,None], np.dstack([metal, metal, metal*1.04]), img)
    alpha = np.where(clip, np.clip((0.43-np.abs(u-0.5))*w/2,0,1), alpha)
    rgba = np.dstack([img, alpha])
    im = Image.fromarray((rgba*255).astype(np.uint8), 'RGBA').resize((W,H), Image.LANCZOS)
    im.save(f'{out}/{s}-{i}.png', optimize=True)
print('ok')
