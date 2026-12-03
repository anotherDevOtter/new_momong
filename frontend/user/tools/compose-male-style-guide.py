"""남자 헤어스타일 가이드 시트(public/new/male/style-guide-<타입>.png) 만들기.

여자 시트(public/new/style-guide-<타입>.png)를 바탕으로 깔고, 오른쪽 3×3 사진 칸만
남자 사진으로 바꾼다. 가운데 칸(Warm Soft 같은 글자 칸)과 왼쪽 표는 그대로 둔다.

남자 사진: design/male-style-guide/<타입>-<1..8>.jpg
  칸 순서: 윗줄 왼→오 (1·2·3), 가운데 줄 왼·오 (4·5), 아랫줄 왼→오 (6·7·8)
없는 칸은 여자 사진이 그대로 남는다.

    python3 tools/compose-male-style-guide.py fresh
"""
import os
import sys
from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'design', 'male-style-guide')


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


def find_slots(im):
    """시트 오른쪽 사진 격자의 칸 경계를 찾는다 (시트마다 몇 px씩 다르다)."""
    g = im.convert('L')
    W, H = g.size
    px = g.load()
    x_start = W * 2 // 5  # 왼쪽 표는 건너뛴다
    cols = runs([x >= x_start and sum(px[x, y] < 235 for y in range(H // 14, H * 3 // 8, 2)) > 40 for x in range(W)])
    cols = [c for c in cols if c[1] - c[0] > W // 8][:3]
    x0, x1 = cols[0]
    rows = runs([sum(px[x, y] < 235 for x in range(x0 + 3, x1 - 3, 2)) > 40 for y in range(H)])
    rows = [r for r in rows if r[1] - r[0] > H // 8][:3]
    assert len(cols) == 3 and len(rows) == 3, (cols, rows)
    return [(c, r) for ri, r in enumerate(rows) for ci, c in enumerate(cols) if not (ri == 1 and ci == 1)]


def fit(photo, w, h):
    """칸 비율로 자르되 머리가 잘리지 않게 위쪽에 맞춘다."""
    pw, ph = photo.size
    if pw / ph > w / h:
        cw, ch = int(ph * w / h), ph
        left, top = (pw - cw) // 2, 0
    else:
        cw, ch = pw, int(pw * h / w)
        left, top = 0, min(int(ph * 0.04), ph - ch)
    return photo.crop((left, top, left + cw, top + ch)).resize((w, h), Image.LANCZOS)


def build(key):
    im = Image.open(os.path.join(ROOT, 'public', 'new', f'style-guide-{key}.png')).convert('RGB')
    filled = 0
    for n, ((x0, x1), (y0, y1)) in enumerate(find_slots(im), 1):
        p = os.path.join(SRC, f'{key}-{n}.jpg')
        if not os.path.exists(p):
            continue
        photo = ImageOps.exif_transpose(Image.open(p)).convert('RGB')
        im.paste(fit(photo, x1 - x0 + 1, y1 - y0 + 1), (x0, y0))
        filled += 1
    out = os.path.join(ROOT, 'public', 'new', 'male', f'style-guide-{key}.png')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    im.save(out, optimize=True)
    print(f'{key}: {filled}/8 칸 -> {out}')


if __name__ == '__main__':
    for k in sys.argv[1:] or ['nutral', 'cute', 'feminine', 'fresh', 'modern']:
        build(k)
