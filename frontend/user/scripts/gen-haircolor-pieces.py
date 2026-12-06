"""리포트 '어울리는 헤어 컬러' 염색약 차트 피스 이미지 생성.
계절별 색은 원본 스와치(.jpg)의 평균색에서 뽑아 두었다 — 아래 COLORS.
사용: python3 scripts/gen-haircolor-pieces.py public/new/haircolor
"""
import sys, numpy as np
from PIL import Image
out = sys.argv[1]
W, H, SS = 140, 520, 2            # 결과 크기, 슈퍼샘플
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
    shade *= 0.90 + 0.10*np.clip((t-0.13)/0.10,0,1)
    img = base[None,None,:]*shade[...,None]
    # 윤기 띠 (결 따라 끊기는 하이라이트)
    band = np.exp(-((t-0.34)/0.05)**2) + 0.35*np.exp(-((t-0.66)/0.04)**2)
    gl = band*np.clip(0.55 + 0.45*n1, 0, 1.3)*(0.30 if light < 0.25 else 0.22)
    if light > 0.6: gl *= 0.6
    img = img + (1-img)*gl[...,None]*0.9
    img = np.clip(img, 0, 1)
    # 염색약 차트 피스 — 위는 흰 플라스틱 탭, 곧게 내려와 끝은 일자로 자른 모발 다발
    TAB = 0.13
    half = np.where(t < TAB + 0.05, 0.30 + 0.06*np.clip((t-TAB)/0.05, 0, 1), 0.36)
    d = np.abs(u - 0.5)/half
    alpha = np.clip((1 - d)*w*half/1.5, 0, 1)
    endn = strand_noise(rng, w)[xx.astype(int)]
    endt = 0.975 + 0.008*endn                      # 일자 컷, 가닥 끝만 살짝 들쭉날쭉
    alpha *= np.clip((endt - t)/0.006, 0, 1)
    alpha *= (t > TAB - 0.01)
    # 탭 (흰 플라스틱, 위아래 살짝 음영)
    tab = (t < TAB) & (np.abs(u-0.5) < 0.40)
    ty = t/TAB; tx = np.abs(u-0.5)/0.40
    tv = 0.97 - 0.10*ty**3 - 0.05*tx**6 + 0.02*np.exp(-((ty-0.25)/0.12)**2)
    edge = np.minimum((0.40 - np.abs(u-0.5))*w, np.minimum(t*h, (TAB - t)*h))
    tv = np.where(edge < 2.2*SS/2, 0.80, tv)        # 흰 바탕에서도 보이게 얇은 테두리
    img = np.where(tab[...,None], np.dstack([tv, tv, tv*0.995]), img)
    rr = 0.06  # 둥근 모서리
    corner = np.clip((0.40 - np.abs(u-0.5))*w/1.5, 0, 1) * np.clip(t*h/1.5, 0, 1)
    alpha = np.where(tab, corner, alpha)
    # 탭 아래 그림자 한 줄
    sh = np.exp(-((t-TAB)/0.008)**2)*0.35*(np.abs(u-0.5) < 0.36)
    img = img*(1-sh[...,None])
    rgba = np.dstack([img, alpha])
    im = Image.fromarray((rgba*255).astype(np.uint8), 'RGBA').resize((W,H), Image.LANCZOS)
    im.save(f'{out}/{s}-{i}.png', optimize=True)
print('ok')
