"""남자 헤어스타일 가이드 시트(design/app-images/male-style-guide-<남자타입>.png) 만들기.

같은 자리의 여자 시트(design/app-images/style-guide-<여자타입>.png)를 바탕으로 깔고
  1) 오른쪽 3×3 사진 칸을 남자 사진으로 바꾸고
  2) 왼쪽 3×3 표의 이름 중 남자 표(MALE_IMAP)와 다른 세 칸
     (chic→sporty, feminine→gentle, modern→masculine)을 남자 이름으로 다시 쓴다.
가운데 칸(Warm Hard 같은 글자 칸)과 동그라미 표시는 그대로 둔다 (자리가 같으므로).

남자 사진: design/male-style-guide/<남자타입>-<1..8>.jpg
  칸 순서: 윗줄 왼→오 (1·2·3), 가운데 줄 왼·오 (4·5), 아랫줄 왼→오 (6·7·8)
없는 칸은 여자 사진이 그대로 남는다.

    python3 tools/compose-male-style-guide.py gentle fresh
"""
import os
import sys
from PIL import Image, ImageDraw, ImageFont, ImageOps

from to_webp import to_webp

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'design', 'male-style-guide')
FONTS = os.path.join(ROOT, 'tools', 'fonts')

# 남자 타입 → 같은 자리의 여자 시트
BASE = {
    'cute': 'cute', 'fresh': 'fresh', 'natural': 'natural',
    'gentle': 'feminine', 'masculine': 'modern',
}

# 왼쪽 표에서 이름을 바꿀 칸: (줄, 칸) → (영문, 한글, 원래 영문)
RELABEL = {
    (1, 2): ('sporty', '스포티', 'chic'),
    (2, 0): ('gentle', '젠틀', 'feminine'),
    (2, 2): ('masculine', '매스큘린', 'modern'),
}

EN_FONT = os.path.join(FONTS, 'cormorant-garamond-latin-500-normal.woff')
# Noto Sans KR 은 글자 범위별로 쪼개진 파일이다 — 필요한 글자가 든 조각만 둔다.
KO_FONTS = sorted(os.path.join(FONTS, f) for f in os.listdir(FONTS) if f.startswith('noto-sans-kr-'))


def runs(flags):
    out, s = [], None
    for i, v in enumerate(flags):
        if v and s is None:
            s = i
        if not v and s is not None:
            out.append((s, i - 1))
            s = None
    if s is not None:
        out.append((s, len(flags) - 1))
    return out


def groups(vals):
    g = []
    for a in vals:
        if g and a - g[-1][-1] <= 2:
            g[-1].append(a)
        else:
            g.append([a])
    return [(x[0], x[-1]) for x in g]


# ── 오른쪽 사진 격자 ─────────────────────────────────────────────

def find_slots(im):
    g = im.convert('L')
    W, H = g.size
    px = g.load()
    x_start = W * 2 // 5
    cols = runs([x >= x_start and sum(px[x, y] < 235 for y in range(H // 14, H * 3 // 8, 2)) > 40 for x in range(W)])
    cols = [c for c in cols if c[1] - c[0] > W // 8][:3]
    x0, x1 = cols[0]
    rows = runs([sum(px[x, y] < 235 for x in range(x0 + 3, x1 - 3, 2)) > 40 for y in range(H)])
    rows = [r for r in rows if r[1] - r[0] > H // 8][:3]
    assert len(cols) == 3 and len(rows) == 3, (cols, rows)
    return [(c, r) for ri, r in enumerate(rows) for ci, c in enumerate(cols) if not (ri == 1 and ci == 1)]


def fit(photo, w, h):
    pw, ph = photo.size
    if pw / ph > w / h:
        cw, ch = int(ph * w / h), ph
        left, top = (pw - cw) // 2, 0
    else:
        cw, ch = pw, int(pw * h / w)
        left, top = 0, min(int(ph * 0.04), ph - ch)
    return photo.crop((left, top, left + cw, top + ch)).resize((w, h), Image.LANCZOS)


# ── 인물 크기 맞추기 ─────────────────────────────────────────────
# 머리카락 양은 사진마다 달라서, 얼굴(눈~턱) 길이로 크기를 맞춘다.
# 사진마다 (눈 높이 y, 턱 y, 얼굴 가운데 x) 를 사진 높이·너비 대비 비율로 적어 둔다.
# (눈금 그은 사진을 보고 잰 값 — 사진을 바꾸면 이 줄도 다시 잰다)
# 모든 시트·모든 칸에서 눈~턱 길이가 FACE_PX 픽셀, 눈 높이가 칸 위에서 EYE_Y 가 되도록 자른다.
FACE = {
    'natural-1': (0.33, 0.58, 0.51), 'natural-2': (0.33, 0.59, 0.38),
    'natural-3': (0.34, 0.56, 0.56), 'natural-4': (0.32, 0.57, 0.55),
    'natural-5': (0.30, 0.54, 0.43), 'natural-6': (0.32, 0.56, 0.50),
    'natural-7': (0.41, 0.625, 0.50), 'natural-8': (0.345, 0.55, 0.53),
    'cute-1': (0.44, 0.71, 0.50), 'cute-2': (0.42, 0.68, 0.48),
    'cute-3': (0.36, 0.58, 0.57), 'cute-4': (0.39, 0.71, 0.54),
    'cute-5': (0.36, 0.65, 0.49), 'cute-6': (0.31, 0.505, 0.56),
    'cute-7': (0.39, 0.69, 0.51), 'cute-8': (0.40, 0.68, 0.52),
    'gentle-1': (0.34, 0.58, 0.53), 'gentle-2': (0.33, 0.48, 0.49),
    'gentle-3': (0.37, 0.63, 0.40), 'gentle-4': (0.28, 0.52, 0.48),
    'gentle-5': (0.44, 0.69, 0.38), 'gentle-6': (0.37, 0.74, 0.37),
    'gentle-7': (0.43, 0.66, 0.66), 'gentle-8': (0.29, 0.56, 0.48),
    'fresh-1': (0.38, 0.63, 0.52), 'fresh-2': (0.35, 0.52, 0.50),
    'fresh-3': (0.41, 0.63, 0.42), 'fresh-4': (0.37, 0.595, 0.55),
    'fresh-5': (0.43, 0.69, 0.46), 'fresh-6': (0.37, 0.68, 0.42),
    'fresh-7': (0.435, 0.71, 0.55), 'fresh-8': (0.217, 0.315, 0.53),
    'masculine-1': (0.45, 0.80, 0.50), 'masculine-2': (0.35, 0.49, 0.44),
    'masculine-3': (0.375, 0.55, 0.45), 'masculine-4': (0.36, 0.535, 0.54),
    'masculine-5': (0.40, 0.625, 0.40), 'masculine-6': (0.36, 0.595, 0.49),
    'masculine-7': (0.35, 0.595, 0.52), 'masculine-8': (0.225, 0.324, 0.51),
}
FACE_PX = 80        # 칸 안에서 눈~턱 길이 (칸 높이 약 265px)
EYE_Y = 0.45        # 칸 위에서 눈 높이 (칸 높이 대비)
MAX_ZOOM_OUT = 1.3  # SIDE_PAD 사진은 원본보다 이만큼까지 넓게 자르고, 바깥은 가장자리를 늘려 채운다
# 눈으로 보고 사진마다 더 손볼 때: 1보다 크면 더 확대, 작으면 더 축소
ZOOM = {'fresh-3': 0.85}  # 옆모습은 뒤통수까지 커 보여서 조금 작게
# 옆까지 배경을 늘려 채워도 되는 사진 (옆이 흰 커튼·벽이라 번져도 티가 안 나는 것만)
SIDE_PAD = {'fresh-7'}


def pad_extend(photo, left, top, right, bottom):
    """사진 바깥을 가장자리 색으로 늘리고, 늘린 부분만 흐리게 해서 벽처럼 보이게"""
    from PIL import ImageFilter
    w, h = photo.size
    W, H = w + left + right, h + top + bottom
    big = Image.new('RGB', (W, H))
    big.paste(photo, (left, top))
    if left:
        big.paste(photo.crop((0, 0, 1, h)).resize((left, h)), (0, top))
    if right:
        big.paste(photo.crop((w - 1, 0, w, h)).resize((right, h)), (left + w, top))
    if top:
        big.paste(big.crop((0, top, W, top + 1)).resize((W, top)), (0, 0))
    if bottom:
        big.paste(big.crop((0, top + h - 1, W, top + h)).resize((W, bottom)), (0, top + h))
    blurred = big.filter(ImageFilter.GaussianBlur(max(W, H) // 60))
    mask = Image.new('L', (W, H), 255)
    ImageDraw.Draw(mask).rectangle((left, top, left + w - 1, top + h - 1), fill=0)
    mask = mask.filter(ImageFilter.GaussianBlur(max(W, H) // 120))
    return Image.composite(blurred, big, mask)


def fit_face(photo, w, h, face, zoom=1.0, side_pad=False):
    """눈~턱 길이가 FACE_PX, 눈 높이가 EYE_Y 가 되도록 자르기"""
    pw, ph = photo.size
    eye, chin, cx = face
    scale = FACE_PX * zoom / ((chin - eye) * ph)   # 원본 1px → 칸 몇 px
    # 옆으로 늘려 채우면 줄무늬가 생겨서, 원본 너비보다 넓게는 자르지 않는다
    # (얼굴이 아주 큰 사진 몇 장은 그래서 조금 크게 남는다)
    scale = max(scale, w / (pw * (MAX_ZOOM_OUT if side_pad else 1)), h / (ph * MAX_ZOOM_OUT))
    cw, ch = w / scale, h / scale
    y0 = eye * ph - EYE_Y * ch
    x0 = cx * pw - cw / 2
    # 원본 안에 들어가면 안으로 밀어 넣는다 — 머리·옷을 늘려 채우면 번져 보인다.
    # (그만큼 눈 높이가 칸마다 조금 달라질 수 있지만 크기는 그대로다)
    if cw <= pw:
        x0 = min(max(x0, 0), pw - cw)
    if ch <= ph:
        y0 = min(max(y0, 0), ph - ch)
    x0, y0, x1, y1 = round(x0), round(y0), round(x0 + cw), round(y0 + ch)
    pad = (max(0, -x0), max(0, -y0), max(0, x1 - pw), max(0, y1 - ph))
    if any(pad):
        photo = pad_extend(photo, *pad)
        x0, y0, x1, y1 = x0 + pad[0], y0 + pad[1], x1 + pad[0], y1 + pad[1]
    return photo.crop((x0, y0, x1, y1)).resize((w, h), Image.LANCZOS)


# ── 왼쪽 표 이름 다시 쓰기 ───────────────────────────────────────

def find_table(im):
    """표의 세로선 4개 · 가로선 4개 (연회색 선)"""
    g = im.convert('L')
    W, H = g.size
    px = g.load()
    cols = groups([x for x in range(int(W * 0.45)) if sum(1 for y in range(0, H, 2) if 150 < px[x, y] < 238) > H * 0.25])[:4]
    rows = groups([y for y in range(H) if sum(1 for x in range(0, int(W * 0.42), 2) if 150 < px[x, y] < 238) > W * 0.12])[:4]
    assert len(cols) == 4 and len(rows) == 4, (cols, rows)
    return cols, rows


def bbox_where(px, box, pred):
    x0, y0, x1, y1 = box
    xs, ys = [], []
    for y in range(y0, y1):
        for x in range(x0, x1):
            if pred(px[x, y]):
                xs.append(x)
                ys.append(y)
    return (min(xs), min(ys), max(xs), max(ys)) if xs else None


def cell_text(px, box):
    """칸 안의 영문 줄 · 한글 줄 bbox.
    진한 픽셀(<160)이 있는 가로줄을 위아래 간격으로 묶어 첫 줄=영문, 다음 줄=한글.
    (한글이 진한 시트도 있고, 동그라미 선은 연해서 여기서 빠진다)"""
    x0, y0, x1, y1 = box

    def line_runs(xa, xb, th):
        flags = [sum(px[x, y] < th for x in range(xa, xb)) >= 2 for y in range(y0, y1)]
        rs = []
        for a, b in runs(flags):
            if rs and a - rs[-1][1] <= 4:
                rs[-1] = (rs[-1][0], b)
            else:
                rs.append((a, b))
        # 칸 위·아래 끝에 붙은 줄은 동그라미 선이다
        return [(a + y0, b + y0) for a, b in rs if b - a >= 6 and a > 12 and b < (y1 - y0) - 12]

    rs = line_runs(x0 + 8, x1 - 8, 160)  # 영문은 늘 진하다
    assert rs, box
    # 영문 줄의 가로 범위 안에서만 다시 나눈다 (옆을 지나는 동그라미 선을 빼기 위해)
    e0 = bbox_where(px, (x0 + 8, rs[0][0], x1 - 8, rs[0][1] + 1), lambda v: v < 160)
    # 한글은 시트마다 진하기가 달라 연한 기준(<200)으로 찾는다
    rs = line_runs(max(x0, e0[0] - 2), min(x1, e0[2] + 3), 200) or rs
    def bb(ya, yb, xa, xb, th):
        return bbox_where(px, (xa, ya, xb, yb + 1), lambda v: v < th)
    en = bb(rs[0][0], rs[0][1], x0 + 8, x1 - 8, 160)
    en = bb(en[1], en[3], max(x0, en[0] - 3), min(x1, en[2] + 4), 200)
    ko = None
    if len(rs) > 1:
        ko = bb(rs[1][0] - 1, rs[1][1] + 1, max(x0, en[0] - 10), min(x1, en[2] + 10), 200)
    return en, ko


def fit_size(font_path, text, target_h):
    """원래 글자 높이에 맞는 글꼴 크기"""
    best = 10
    for size in range(10, 160):
        b = ImageFont.truetype(font_path, size).getbbox(text)
        if b[3] - b[1] > target_h:
            break
        best = size
    return best


def ko_font_for(ch, size):
    for f in KO_FONTS:
        ft = ImageFont.truetype(f, size)
        if ft.getmask(ch).getbbox() and bytes(ft.getmask(ch)) != bytes(ft.getmask('')):
            return ft
    raise SystemExit(f'tools/fonts 에 "{ch}" 글자가 든 Noto Sans KR 조각이 없다')


def draw_ko(draw, text, cx, top, height, fill):
    size = 10
    for s in range(10, 80):
        b = ko_font_for(text[0], s).getbbox(text[0])
        if b[3] - b[1] > height:
            break
        size = s
    fonts = [ko_font_for(ch, size) for ch in text]
    spacing = size * 0.12
    widths = [f.getlength(ch) for f, ch in zip(fonts, text)]
    total = sum(widths) + spacing * (len(text) - 1)
    x = cx - total / 2
    for f, ch, w in zip(fonts, text, widths):
        b = f.getbbox(ch)
        draw.text((x, top - b[1]), ch, font=f, fill=fill)
        x += w + spacing


def relabel(im):
    cols, rows = find_table(im)
    g = im.convert('L')
    px = g.load()
    rgb = im.load()
    draw = ImageDraw.Draw(im)
    def cell_box(r, c):
        return (cols[c][1] + 6, rows[r][1] + 6, cols[c + 1][0] - 6, rows[r + 1][0] - 6)

    # 한글 크기·높이는 같은 줄 세 칸의 중앙값에 맞춘다
    # (동그라미 선이 지나는 칸은 선까지 글자로 잡히므로 한 칸만 믿지 않는다)
    def row_ref(r):
        bs = [b for b in (cell_text(px, cell_box(r, c))[1] for c in range(3)) if b]
        med = lambda v: sorted(v)[len(v) // 2]
        return (0, med([b[1] for b in bs]), 0, med([b[3] for b in bs]))
    ref_ko = {r: row_ref(r) for r in {r for r, _ in RELABEL}}
    for (r, c), (en, ko, old_en) in RELABEL.items():
        en_b, ko_b = cell_text(px, cell_box(r, c))
        # 글자색 — 가장 진한 픽셀
        en_col = min((rgb[x, y] for x in range(en_b[0], en_b[2] + 1) for y in range(en_b[1], en_b[3] + 1)), key=sum)
        ko_col = min((rgb[x, y] for x in range(ko_b[0], ko_b[2] + 1) for y in range(ko_b[1], ko_b[3] + 1)), key=sum) if ko_b else en_col
        # 배경색 — 지울 영역 바로 바깥 테두리 픽셀의 중앙값 (종이 질감이 미세하게 있다)
        # 지우기 (동그라미 선은 글자에서 멀어서 건드리지 않는다)
        pad = 6
        erase = [min(en_b[0], ko_b[0] if ko_b else en_b[0]) - pad, en_b[1] - pad,
                 max(en_b[2], ko_b[2] if ko_b else en_b[2]) + pad, (ko_b[3] if ko_b else en_b[3]) + pad]
        ring = [rgb[x, y] for x in range(erase[0] - 3, erase[2] + 4) for y in (erase[1] - 3, erase[3] + 3)] + \
               [rgb[x, y] for y in range(erase[1] - 3, erase[3] + 4) for x in (erase[0] - 3, erase[2] + 3)]
        ring = [p for p in ring if sum(p) > 3 * 225]  # 선·글자 픽셀은 뺀다
        bg = tuple(sorted(ch)[len(ch) // 2] for ch in zip(*ring))
        draw.rectangle(erase, fill=bg)
        # 영문 — 원래 단어와 같은 높이가 되는 크기로, 같은 가로 중심 · 같은 윗선
        size = fit_size(EN_FONT, old_en, en_b[3] - en_b[1] + 1)
        ft = ImageFont.truetype(EN_FONT, size)
        ob = ft.getbbox(old_en)
        nb = ft.getbbox(en)
        cx = (en_b[0] + en_b[2]) / 2
        baseline_y = en_b[1] - ob[1]  # 원래 단어의 글꼴 기준 y
        draw.text((cx - (nb[0] + nb[2]) / 2, baseline_y), en, font=ft, fill=en_col)
        if ko_b:
            ref = ref_ko.get(r) or ko_b
            draw_ko(draw, ko, (ko_b[0] + ko_b[2]) / 2, ref[1], ref[3] - ref[1] + 1, ko_col)


# 사진 틀(오른쪽)을 다른 시트에서 빌려 올 타입.
# 여자 FEMININE 시트는 위 'FIND YOUR STYLE' 줄 없이 사진이 맨 위부터 시작해서
# 남자 GENTLE 만 사진 칸이 위로 튀어나와 보인다 → MASCULINE 바탕(modern)의 틀을 쓴다.
LAYOUT = {'gentle': 'modern'}


def grid(im):
    slots = find_slots(im)
    return sorted({c for c, _ in slots}), sorted({r for _, r in slots})


def borrow_layout(im, ref_key):
    """im 의 오른쪽 사진 틀을 ref 시트의 틀(머리글·칸 위치)로 바꾸고, 가운데 글자 칸은 im 것을 옮겨 붙인다"""
    ref = Image.open(os.path.join(ROOT, 'design', 'app-images', f'style-guide-{ref_key}.png')).convert('RGB')
    cols, rows = grid(im)
    center = im.crop((cols[1][0], rows[1][0], cols[1][1] + 1, rows[1][1] + 1))
    old_x = cols[0][0] - 12
    rcols, _ = grid(ref)
    right = ref.crop((rcols[0][0] - 12, 0, ref.width, ref.height))
    k = im.height / ref.height
    right = right.resize((round(right.width * k), im.height), Image.LANCZOS)
    x = im.width - right.width
    ImageDraw.Draw(im).rectangle((min(x, old_x), 0, im.width, im.height), fill=im.getpixel((im.width - 3, im.height - 3)))
    im.paste(right, (x, 0))
    cols, rows = grid(im)
    im.paste(center.resize((cols[1][1] - cols[1][0] + 1, rows[1][1] - rows[1][0] + 1), Image.LANCZOS), (cols[1][0], rows[1][0]))


def build(key):
    base = BASE[key]
    im = Image.open(os.path.join(ROOT, 'design', 'app-images', f'style-guide-{base}.png')).convert('RGB')
    if key in LAYOUT:
        borrow_layout(im, LAYOUT[key])
    slots = find_slots(im)
    relabel(im)
    filled = 0
    for n, ((x0, x1), (y0, y1)) in enumerate(slots, 1):
        p = os.path.join(SRC, f'{key}-{n}.jpg')
        if not os.path.exists(p):
            continue
        photo = ImageOps.exif_transpose(Image.open(p)).convert('RGB')
        name = f'{key}-{n}'
        face = FACE.get(name)
        size = (x1 - x0 + 1, y1 - y0 + 1)
        cell = fit_face(photo, *size, face, ZOOM.get(name, 1.0), name in SIDE_PAD) if face else fit(photo, *size)
        im.paste(cell, (x0, y0))
        filled += 1
    out = os.path.join(ROOT, 'design', 'app-images', f'male-style-guide-{key}.png')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    im.save(out, optimize=True)
    print(f'{key} (바탕 {base}): 사진 {filled}/8 칸 -> {out}')
    to_webp(f'male-style-guide-{key}')  # 앱에서 쓰는 파일


if __name__ == '__main__':
    for k in sys.argv[1:] or list(BASE):
        build(k)
