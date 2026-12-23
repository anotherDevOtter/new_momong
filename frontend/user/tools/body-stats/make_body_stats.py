"""
한국인 전신 치수 1,000명(AI Hub 151. 한국인 전신 형상 및 치수 측정 데이터,
'신체정보데이터.zip')에서 사진 측정과 비교할 기준표를 만든다.

원본 CSV(사람마다 한 파일)는 저장소에 넣지 않는다. 여기서 만든 JSON 은
사람별 값이 아니라 성별 분포(5% 간격 분위수)만 담는다.

사용법:
  python tools/body-stats/make_body_stats.py <신체정보데이터 압축 푼 폴더> src/lib/body-measure/koreanBodyStats.json

사진에서는 키를 기준으로 길이를 재므로 '키 대비 비율'로 비교하면 입력한 키가
조금 틀려도 결과가 흔들리지 않는다. 그래서 비율 분포를 함께 만든다.
"""

import csv
import glob
import io
import json
import os
import statistics
import sys

# 사진으로 잴 수 있는 항목만. (CSV 열 이름, 저장 키, 그럴듯한 범위 cm)
ITEMS = [
    ('키', 'height', (130, 200)),
    ('어깨사이너비', 'shoulderWidth', (25, 50)),
    ('허리높이', 'waistHeight', (75, 125)),
    ('엉덩이높이', 'hipHeight', (60, 100)),
    ('샅높이', 'crotchHeight', (55, 95)),
    ('무릎높이', 'kneeHeight', (35, 60)),
    ('목뒤높이', 'neckBackHeight', (110, 170)),
    # 둘레 — 옆모습 사진과 정면 너비로 추정한 둘레와 비교한다(2026-12-23)
    ('젖가슴둘레', 'chestGirth', (60, 140)),
    ('허리둘레', 'waistGirth', (50, 140)),
    ('엉덩이둘레', 'hipGirth', (70, 140)),
]


def decode(b):
    for enc in ('utf-8-sig', 'cp949'):
        try:
            return b.decode(enc)
        except UnicodeDecodeError:
            pass
    raise ValueError('알 수 없는 인코딩')


def num(v):
    try:
        return float(v.strip().replace(',', '.'))  # "98,6" 처럼 쉼표로 적은 칸이 있다
    except (ValueError, AttributeError):
        return None


def quantiles(values):
    v = sorted(values)
    out = []
    for i in range(21):  # 0%, 5%, ... 100%
        p = i / 20 * (len(v) - 1)
        lo = int(p)
        hi = min(lo + 1, len(v) - 1)
        out.append(round(v[lo] + (v[hi] - v[lo]) * (p - lo), 4))
    return out


def main(src, out):
    people = []
    for f in sorted(glob.glob(os.path.join(src, '*.csv'))):
        rows = list(csv.reader(io.StringIO(decode(open(f, 'rb').read()))))
        header = rows[1]  # 0행은 측정 번호, 1행이 한글 이름
        for line in rows[2:]:
            if len(line) > 3 and line[2]:
                people.append(dict(zip(header[3:], line[3:])))

    stats = {'source': 'AI Hub 151. 한국인 전신 형상 및 치수 측정 데이터 (신체정보데이터)', 'unit': 'cm', 'sexes': {}}
    for sex in ('F', 'M'):
        group = [p for p in people if p.get('성별') == sex]
        sex_stats = {'count': len(group), 'abs': {}, 'ratio': {}}
        for col, key, (lo, hi) in ITEMS:
            pairs = []
            for p in group:
                v, h = num(p.get(col, '')), num(p.get('키', ''))
                if v is None or h is None or not (lo <= v <= hi) or not (130 <= h <= 200):
                    continue  # 빈칸·오타(몸무게 6.0 같은 값)는 뺀다
                pairs.append((v, v / h))
            vals = [a for a, _ in pairs]
            sex_stats['abs'][key] = {'n': len(vals), 'mean': round(statistics.mean(vals), 2), 'q': quantiles(vals)}
            if key != 'height':
                ratios = [r for _, r in pairs]
                sex_stats['ratio'][key] = {'n': len(ratios), 'mean': round(statistics.mean(ratios), 4), 'q': quantiles(ratios)}
        stats['sexes'][sex] = sex_stats

    with open(out, 'wb') as fp:  # 줄 끝을 LF 로 고정한다
        fp.write((json.dumps(stats, ensure_ascii=False, indent=1) + '\n').encode('utf-8'))
    print(f'{len(people)}명 → {out}')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')  # 윈도우 콘솔에서 한글 출력이 깨지지 않게
    main(sys.argv[1], sys.argv[2])
