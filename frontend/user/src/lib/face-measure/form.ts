// 형태 (Warm / Neutral / Cool) 7개 항목 + 1way 표 전용 피부톤.
// 각 함수 위에 원본 Python 모듈 이름을 적었다. 계산 · 기준값 · 설명 문구는 원본 그대로다.

import { meanLabL } from './imageops';
import { angleAt, deg, dist, dot, floorDiv, fmt, line, P, polyline, pt, round, text, toPt, xy } from './geometry';
import type { FormGrade, MeasureInput, MeasureResult, MeasurementShape } from './types';


const size = (i: MeasureInput) => ({ w: i.image.width, h: i.image.height });
const imageSize = (w: number, h: number) => ({ width: w, height: h });

/** 페이스라인 ← WNC_TYPE_02_jaw_angle */
export function faceline(input: MeasureInput): MeasureResult | null {
  const { w, h } = size(input);
  const lm = input.landmarks;
  const leftEar = pt(lm, 234, w, h);
  const leftJaw = pt(lm, 172, w, h);
  const chin = pt(lm, 152, w, h);
  const rightJaw = pt(lm, 397, w, h);
  const rightEar = pt(lm, 454, w, h);

  const la = angleAt(leftEar, leftJaw, chin);
  const ra = angleAt(chin, rightJaw, rightEar);
  const a = (la + ra) / 2;
  const grade: FormGrade = a >= 120 ? 'W' : a >= 100 ? 'N' : 'C';

  return {
    name: '페이스라인',
    grade,
    value: round(a, 2),
    description: `평균 턱 각도 ${fmt(a, 1)}° (L:${fmt(la, 1)}°, R:${fmt(ra, 1)}°)`,
    measurement: {
      image_size: imageSize(w, h),
      shapes: [
        polyline([toPt(leftEar), toPt(leftJaw), toPt(chin)], '왼쪽 턱 각도'),
        polyline([toPt(chin), toPt(rightJaw), toPt(rightEar)], '오른쪽 턱 각도'),
        dot(toPt(leftJaw), '왼쪽 턱 꼭짓점'),
        dot(toPt(rightJaw), '오른쪽 턱 꼭짓점'),
        dot(toPt(chin), '턱 끝'),
        text(xy(Math.max(leftJaw[0] - 60, 0), Math.max(leftJaw[1] - 25, 0)), `L:${fmt(la, 1)}°`, 16),
        text(xy(rightJaw[0] + 10, Math.max(rightJaw[1] - 25, 0)), `R:${fmt(ra, 1)}°`, 16),
      ],
    },
  };
}

/** 광대 발달 ← WNC_TYPE_03_cheekbone */
export function cheek(input: MeasureInput): MeasureResult | null {
  const { w, h } = size(input);
  const lm = input.landmarks;
  const lc = pt(lm, 234, w, h);
  const rc = pt(lm, 454, w, h);
  const le = pt(lm, 127, w, h);
  const re = pt(lm, 356, w, h);

  const lp = Math.abs(lc[0] - le[0]);
  const rp = Math.abs(rc[0] - re[0]);
  const avg = (lp + rp) / 2;
  const pxPerCm = Math.abs(re[0] - le[0]) / 15.0; // 15cm = 평균 얼굴 폭
  const cm = avg / pxPerCm;
  const grade: FormGrade = cm <= 0.5 ? 'W' : cm <= 1.0 ? 'N' : 'C';

  return {
    name: '광대 발달',
    grade,
    value: round(cm, 3),
    description: `평균 광대 돌출 ${fmt(cm, 2)}cm (${grade})`,
    measurement: {
      image_size: imageSize(w, h),
      shapes: [
        line(xy(le[0], le[1] - 50), xy(le[0], le[1] + 50), '왼쪽 측면 기준선'),
        line(xy(re[0], re[1] - 50), xy(re[0], re[1] + 50), '오른쪽 측면 기준선'),
        line(xy(le[0], lc[1]), xy(lc[0], lc[1]), '왼쪽 광대 돌출', true),
        line(xy(re[0], rc[1]), xy(rc[0], rc[1]), '오른쪽 광대 돌출', true),
        dot(toPt(lc), '왼쪽 광대'),
        dot(toPt(rc), '오른쪽 광대'),
        dot(toPt(le), '왼쪽 귀'),
        dot(toPt(re), '오른쪽 귀'),
        text(xy(floorDiv(le[0] + lc[0], 2), Math.max(lc[1] - 10, 0)), `${fmt(lp / pxPerCm, 2)}cm`, 14),
        text(xy(floorDiv(re[0] + rc[0], 2), Math.max(rc[1] - 10, 0)), `${fmt(rp / pxPerCm, 2)}cm`, 14),
      ],
    },
  };
}

// ── 눈썹 형태 — 원장님 판정 기준 (2026-12-26) ─────────────────────────────────────
// 원장님이 직접 그린 선 · 판정한 사진 56장(매장 12 · 휴대폰 44)에 맞춘 기준이다.
// 사진에서 눈썹 윗선 · 아랫선(피부와 눈썹의 경계)을 앞머리부터 꼬리까지 따라가서
//   오름        = 윗선이 앞머리에서 눈썹산까지 올라간 높이 ÷ 눈썹 길이 (%)
//   앞쪽 기울기 = 윗선 · 아랫선 가운데 선의 앞쪽(10~60%) 기울기 (%)
//   꺾임        = 눈썹산 앞뒤 윗선이 이루는 각도 (도)
// 오름 · 앞쪽 기울기 중 하나라도 작으면 기본형(N) · 둘 다 크면 아치형(W) · 거기에 꺾임까지 크면 각진형(C).
// 고개 기울기는 두 눈꼬리 선으로 빼 준다. 경계가 흐리면(앞머리로 가림 등) 판정을 보류한다(null).
// 숫자는 판정이 더 모이면 아래만 바꾸면 된다. 각진형은 판정 사진이 6장뿐이라 특히 임시 값이다.
// 눈썹 방향(올라감 · 수평 · 내려감)은 browdir 에서 따로 잰다.

export const BROW_SHAPE_RULE = { riseMin: 4, frontMin: 13, bendMin: 40, minClear: 0.5, minClearSide: 0.4 };

const BROW_UP = { L: [107, 66, 105, 63, 70], R: [336, 296, 334, 293, 300] }; // 앞머리 → 꼬리 (윗선)
const BROW_LO = { L: [55, 65, 52, 53, 46], R: [285, 295, 282, 283, 276] };
const BROW_N = 81; // 눈썹 하나를 따라가는 점 수
const BROW_LEVELS = 61; // 점마다 살펴보는 높이 칸 수

type BrowKind = '기본형' | '각진형' | '아치형';
interface BrowRatio { rise: number; front: number; bend: number }
const kindOf = (r: BrowRatio): BrowKind =>
  r.rise < BROW_SHAPE_RULE.riseMin || r.front < BROW_SHAPE_RULE.frontMin ? '기본형'
    : r.bend >= BROW_SHAPE_RULE.bendMin ? '각진형' : '아치형';
const gradeOf: Record<BrowKind, FormGrade> = { 기본형: 'N', 각진형: 'C', 아치형: 'W' };

const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** 눈썹 둘레만 잘라 흐리게 한 밝기 (털 한 올에 흔들리지 않게). 돌려주는 함수는 사진 좌표의 밝기 */
function blurredGray(input: MeasureInput, pts: P[], pad: number, sigma: number): (x: number, y: number) => number {
  const { width, height, channels, data } = input.image;
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.floor(Math.min(...xs) - pad), y0 = Math.floor(Math.min(...ys) - pad);
  const W = Math.ceil(Math.max(...xs) + pad) - x0 + 1, H = Math.ceil(Math.max(...ys) + pad) - y0 + 1;
  const r = Math.max(1, Math.floor(3 * sigma + 0.5));
  const ker = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma)));
  const sum = ker.reduce((a, b) => a + b, 0);
  const at = (x: number, y: number) => {
    const k = (clamp(y, 0, height - 1) * width + clamp(x, 0, width - 1)) * channels;
    return (data[k] + data[k + 1] + data[k + 2]) / 3;
  };
  const row = new Float64Array(W * (H + 2 * r)); // 가로로 먼저, 그다음 세로로
  const src = new Float64Array(W + 2 * r);
  for (let y = 0; y < H + 2 * r; y++) {
    for (let x = 0; x < W + 2 * r; x++) src[x] = at(x0 + x - r, y0 + y - r);
    for (let x = 0; x < W; x++) {
      let v = 0;
      for (let i = 0; i <= 2 * r; i++) v += src[x + i] * ker[i];
      row[y * W + x] = v / sum;
    }
  }
  const out = new Float64Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = 0;
    for (let i = 0; i <= 2 * r; i++) v += row[(y + i) * W + x] * ker[i];
    out[y * W + x] = v / sum;
  }
  return (px, py) => {
    const x = clamp(clamp(px, 0, width - 1.001) - x0, 0, W - 1.001), y = clamp(clamp(py, 0, height - 1.001) - y0, 0, H - 1.001);
    const j = Math.floor(x), i = Math.floor(y), a = x - j, b = y - i, k = i * W + j;
    return (out[k] * (1 - b) + out[k + W] * b) * (1 - a) + (out[k + 1] * (1 - b) + out[k + W + 1] * b) * a;
  };
}

interface BrowEdge { pts: P[]; clear: number }

/**
 * 눈썹 경계 하나를 앞머리부터 꼬리까지 따라간다. near = 찾는 쪽 얼굴 점, far = 반대쪽 얼굴 점.
 * 바깥(피부)은 밝고 안쪽(눈썹)은 어두운 곳을 고르되, 옆 점과 높이가 갑자기 튀지 않는 길을 찾는다.
 */
function traceEdge(gray: (x: number, y: number) => number, near: P[], far: P[], upper: boolean): BrowEdge | null {
  const head: P = [(near[0][0] + far[0][0]) / 2, (near[0][1] + far[0][1]) / 2];
  const tail: P = [(near[4][0] + far[4][0]) / 2, (near[4][1] + far[4][1]) / 2];
  const len = dist(head, tail);
  if (len <= 0) return null;
  const u: P = [(tail[0] - head[0]) / len, (tail[1] - head[1]) / len];
  let n: P = [u[1], -u[0]];
  if (n[1] > 0 === upper) n = [-n[0], -n[1]]; // 바깥쪽 (윗선은 이마 쪽, 아랫선은 눈 쪽)
  const along = (p: P) => ((p[0] - head[0]) * u[0] + (p[1] - head[1]) * u[1]) / len;
  const out = (p: P) => ((p[0] - head[0]) * n[0] + (p[1] - head[1]) * n[1]) / len;
  const nt = near.map(along), ns = near.map(out);
  const thick = mean(near.map((p, i) => ns[i] - out(far[i])));
  if (thick <= 0) return null;
  const base = (t: number) => {
    if (t <= nt[0]) return ns[0];
    for (let i = 1; i < nt.length; i++) if (t <= nt[i]) return ns[i - 1] + ((ns[i] - ns[i - 1]) * (t - nt[i - 1])) / (nt[i] - nt[i - 1]);
    return ns[ns.length - 1];
  };
  const at = (t: number, s: number): P => [head[0] + (u[0] * t + n[0] * s) * len, head[1] + (u[1] * t + n[1] * s) * len];

  const off = Array.from({ length: BROW_LEVELS }, (_, k) => thick * (-1 + (1.9 * k) / (BROW_LEVELS - 1)));
  const ts = Array.from({ length: BROW_N }, (_, j) => j / (BROW_N - 1));
  const diff = ts.map((t) => off.map((o) => {
    const a = at(t, base(t) + o + 0.03), b = at(t, base(t) + o - 0.03);
    return gray(a[0], a[1]) - gray(b[0], b[1]);
  }));
  const sorted = diff.flat().sort((a, b) => a - b);
  const q = 0.98 * (sorted.length - 1), qi = Math.floor(q);
  const top = sorted[qi] + (sorted[Math.min(qi + 1, sorted.length - 1)] - sorted[qi]) * (q - qi);
  if (top <= 0) return null;
  const score = diff.map((r) => r.map((v, k) => v / (top + 1e-6) - 0.15 * (off[k] / thick) ** 2));

  let acc = score[0].map((v) => -v);
  const back: number[][] = [];
  for (let j = 1; j < BROW_N; j++) {
    const from: number[] = [];
    acc = score[j].map((v, k) => {
      let best = Infinity, bi = k;
      for (let m = Math.max(0, k - 4); m <= Math.min(BROW_LEVELS - 1, k + 4); m++) {
        const c = acc[m] + 0.06 * (m - k) ** 2;
        if (c < best) { best = c; bi = m; }
      }
      from.push(bi);
      return best - v;
    });
    back.push(from);
  }
  const path = [acc.indexOf(Math.min(...acc))];
  for (let j = back.length - 1; j >= 0; j--) path.unshift(back[j][path[0]]);
  const raw = path.map((k, j) => base(ts[j]) + off[k]);
  const smooth = raw.map((_, j) => mean(Array.from({ length: 9 }, (_v, i) => raw[clamp(j + i - 4, 0, BROW_N - 1)])));
  return { pts: ts.map((t, j) => at(t, smooth[j])), clear: mean(path.map((k, j) => score[j][k])) };
}

interface BrowTrace extends BrowRatio { kind: BrowKind; top: P[]; peak: P; clear: number }

/** 눈썹 하나의 오름 · 앞쪽 기울기 · 꺾임을 잰다. roll = 두 눈꼬리를 이은 선의 기울기(라디안) */
function traceBrow(input: MeasureInput, side: 'L' | 'R', roll: number): BrowTrace | null {
  const { w, h } = size(input);
  const p = (i: number): P => [input.landmarks[i].x * w, input.landmarks[i].y * h];
  const up = BROW_UP[side].map(p), lo = BROW_LO[side].map(p);
  const len = dist([(up[0][0] + lo[0][0]) / 2, (up[0][1] + lo[0][1]) / 2], [(up[4][0] + lo[4][0]) / 2, (up[4][1] + lo[4][1]) / 2]);
  if (len <= 0) return null;
  const gray = blurredGray(input, [...up, ...lo], len * 0.35, len * 0.012);
  const top = traceEdge(gray, up, lo, true);
  const bottom = traceEdge(gray, lo, up, false);
  if (!top || !bottom) return null;

  const T = top.pts, last = BROW_N - 1;
  const span = dist(T[0], T[last]);
  const c = Math.cos(roll), s = Math.sin(roll);
  const level = (q: P): P => [q[0] * c + q[1] * s, -q[0] * s + q[1] * c]; // 고개 기울기 빼기
  const lt = T.map(level), lb = bottom.pts.map(level);

  const minY = Math.min(...lt.map((q) => q[1]));
  const rise = ((mean(lt.slice(0, 7).map((q) => q[1])) - minY) / span) * 100;

  // 가운데 선 앞쪽의 기울기 (최소제곱 직선)
  const cen = lt.map((q, i): P => [(q[0] + lb[i][0]) / 2, (q[1] + lb[i][1]) / 2]).slice(8, 49);
  const fx = cen.map((q) => Math.abs(q[0] - cen[0][0])), mx = mean(fx), my = mean(cen.map((q) => q[1]));
  const front = (-fx.reduce((a, x, i) => a + (x - mx) * (cen[i][1] - my), 0) / fx.reduce((a, x) => a + (x - mx) ** 2, 0)) * 100;

  // 눈썹산 = 앞머리–꼬리 선에서 가장 멀리 솟은 곳. 그 앞뒤 1/4 길이씩의 방향 차이가 꺾임
  const chord: P = [(T[last][0] - T[0][0]) / span, (T[last][1] - T[0][1]) / span];
  const up1 = chord[0] > 0 ? -1 : 1; // 이마 쪽이 + 가 되게
  const lift = T.map((q) => up1 * (chord[0] * (q[1] - T[0][1]) - chord[1] * (q[0] - T[0][0])));
  const k = lift.indexOf(Math.max(...lift));
  const pos = ((T[k][0] - T[0][0]) * chord[0] + (T[k][1] - T[0][1]) * chord[1]) / span;
  const i = clamp(Math.trunc(pos * last), 20, last - 20);
  const bend = 180 - angleAt(T[i - 20], T[i], T[i + 20]);

  const r = { rise, front, bend };
  return { ...r, kind: kindOf(r), top: T, peak: T[k], clear: top.clear };
}

function browAngle(head: P, tail: P): number {
  const dy = tail[1] - head[1];
  const dx = tail[0] - head[0];
  if (dx === 0) return 0;
  return deg(Math.atan2(-dy, Math.abs(dx)));
}

export function browshape(input: MeasureInput): MeasureResult | null {
  const { w, h } = size(input);
  const a = input.landmarks[33], b = input.landmarks[263];
  const roll = Math.atan2((b.y - a.y) * h, (b.x - a.x) * w);
  const left = traceBrow(input, 'L', roll);
  const right = traceBrow(input, 'R', roll);
  if (!left || !right) return null;
  // 눈썹 경계가 불분명하면 판정 보류 (양쪽 평균, 또는 한쪽만 심하게 가려진 경우)
  if ((left.clear + right.clear) / 2 < BROW_SHAPE_RULE.minClear) return null;
  if (Math.min(left.clear, right.clear) < BROW_SHAPE_RULE.minClearSide) return null;

  // 좌우를 따로 재고, 최종 형태는 두 눈썹 숫자의 평균으로 정한다 (원장님 판정에 맞춘 방식)
  const avg: BrowRatio = { rise: (left.rise + right.rise) / 2, front: (left.front + right.front) / 2, bend: (left.bend + right.bend) / 2 };
  const kind = kindOf(avg);
  const side = (t: BrowTrace) => `오름 ${fmt(t.rise, 1)}% · 앞쪽 기울기 ${fmt(t.front, 1)}% · 꺾임 ${fmt(t.bend, 0)}° ${t.kind}`;
  const thin = (sh: MeasurementShape): MeasurementShape => ({ ...sh, stroke_width: 1 } as MeasurementShape);
  const draw = (t: BrowTrace, name: string): MeasurementShape[] => [
    thin(polyline(t.top.map(toPt), `${name} 눈썹 윗선`)),
    thin(line(toPt(t.top[0]), toPt(t.peak), `${name} 앞머리→눈썹산`, true)),
    dot(toPt(t.peak), `${name} 눈썹산`),
    text(xy(t.peak[0] - 20, Math.max(t.peak[1] - 22, 0)), `${fmt(t.rise, 1)}%`, 13),
  ];

  return {
    name: '눈썹 형태',
    grade: gradeOf[kind],
    value: round(avg.rise, 2),
    description: `L: ${side(left)} / R: ${side(right)} → ${kind}`,
    measurement: { image_size: imageSize(w, h), shapes: [...draw(left, '왼쪽'), ...draw(right, '오른쪽')] },
  };
}

// ── 기준표 3항목 (2026-12-25 추가) ───────────────────────────────────────────
// 「3WAY 남녀통합 얼굴기준표(최종)」의 눈썹 방향 · 눈 앞머리 · 코 높이를 자동으로 잰다.
// 기준표는 눈으로 보는 기준이라, 나누는 숫자는 한국인 사진 724장(스튜디오 424 · 휴대폰 300)의
// 하위 30% · 상위 30% 자리로 임시로 정했다. 원장님 판정이 모이면 다시 맞춘다.

/** 두 눈꼬리(33 · 263)를 이은 선의 기울기 — 고개가 기울어진 만큼 빼 준다 */
function rollDeg(input: MeasureInput): number {
  const { w, h } = size(input);
  const a = pt(input.landmarks, 33, w, h);
  const b = pt(input.landmarks, 263, w, h);
  return deg(Math.atan2(b[1] - a[1], b[0] - a[0]));
}

const mid = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/**
 * 눈썹 방향 — 눈썹 앞머리에서 그은 수평선보다 꼬리가 위인지 아래인지 (꼬리가 위면 +).
 * 앞머리 = 107·55 가운데, 꼬리 = 70·46 가운데 (오른쪽 336·285 / 300·276). 좌우 평균.
 * MediaPipe 꼬리 점이 실제보다 조금 아래에 찍혀서 숫자는 대개 음수다 — 사람들 분포로 나눈다.
 * 기준표의 남녀 차이(여자 표준은 꼬리가 살짝 위)는 여자 기준을 1° 위로 옮겨 반영했다.
 */
export function browdir(input: MeasureInput): MeasureResult | null {
  const { w, h } = size(input);
  const lm = input.landmarks;
  const roll = rollDeg(input);
  const side = (h1: number, h2: number, t1: number, t2: number, sign: 1 | -1) => {
    const head = mid(pt(lm, h1, w, h), pt(lm, h2, w, h));
    const tail = mid(pt(lm, t1, w, h), pt(lm, t2, w, h));
    return { head, tail, a: browAngle(head, tail) + sign * roll };
  };
  // 사진 왼쪽 눈썹은 꼬리가 바깥(왼쪽)이라 고개가 오른쪽으로 기울면 꼬리가 올라가 보인다 → 기울기를 뺀다
  const L = side(107, 55, 70, 46, -1);
  const R = side(336, 285, 300, 276, 1);
  const a = (L.a + R.a) / 2;
  const female = input.sex === 'female';
  const [lo, hi] = female ? [-8, -4] : [-9, -5];
  const grade: FormGrade = a < lo ? 'W' : a > hi ? 'C' : 'N';

  const shapes: MeasurementShape[] = [L, R].flatMap((s) => [
    line(toPt(s.head), xy(s.tail[0], s.head[1]), '앞머리 수평선', true),
    line(toPt(s.head), toPt(s.tail), '앞머리→꼬리'),
    dot(toPt(s.head), '눈썹 앞머리'),
    dot(toPt(s.tail), '눈썹 꼬리'),
  ]);
  shapes.push(text(xy(Math.max(L.tail[0] - 40, 0), Math.max(L.tail[1] - 18, 0)), `${fmt(a, 1)}°`, 16));
  return {
    name: '눈썹 방향',
    grade,
    value: round(a, 2),
    description: `눈썹 꼬리 기울기 ${fmt(a, 1)}° (L:${fmt(L.a, 1)}°, R:${fmt(R.a, 1)}°, ${female ? '여자' : '남자'} 기준) (${grade})`,
    measurement: { image_size: imageSize(w, h), shapes },
  };
}

/**
 * 눈 앞머리 — 눈 안쪽 끝(133 / 362)에서 윗눈꺼풀(173 / 398)과 아랫눈꺼풀(155 / 382)이 벌어지는 각도.
 * 각도가 크면 둥근 끝(부드러운 눈매, W), 작으면 뾰족한 끝(날카로운 눈매, C). 남녀 같은 기준.
 */
export function eyefront(input: MeasureInput): MeasureResult | null {
  const { w, h } = size(input);
  const lm = input.landmarks;
  const side = (c: number, u: number, l: number) => {
    const C = pt(lm, c, w, h);
    const U = pt(lm, u, w, h);
    const Lo = pt(lm, l, w, h);
    return { C, U, Lo, a: angleAt(U, C, Lo) };
  };
  // 눈을 감았거나 거의 감은 사진은 눈머리 모양이 안 보인다 — 재지 않는다 (휴대폰 300장 중 6장)
  const open = (t: number, b: number, o: number, i: number) => {
    const eyeW = Math.abs(pt(lm, o, w, h)[0] - pt(lm, i, w, h)[0]);
    return eyeW > 0 ? Math.abs(pt(lm, t, w, h)[1] - pt(lm, b, w, h)[1]) / eyeW : 0;
  };
  if (Math.min(open(159, 145, 33, 133), open(386, 374, 263, 362)) < 0.15) return null;
  const L = side(133, 173, 155);
  const R = side(362, 398, 382);
  if (!Number.isFinite(L.a) || !Number.isFinite(R.a)) return null;
  const a = (L.a + R.a) / 2;
  const grade: FormGrade = a > 66 ? 'W' : a < 61 ? 'C' : 'N';

  const shapes: MeasurementShape[] = [L, R].flatMap((s) => [
    polyline([toPt(s.U), toPt(s.C), toPt(s.Lo)], '눈 앞머리 각도'),
    dot(toPt(s.C), '눈 앞머리'),
  ]);
  shapes.push(text(xy(L.C[0] + 6, L.C[1] + 22), `${fmt(a, 0)}°`, 14));
  return {
    name: '눈 앞머리',
    grade,
    value: round(a, 2),
    description: `눈 앞머리 각도 ${fmt(a, 1)}° (L:${fmt(L.a, 1)}°, R:${fmt(R.a, 1)}°) (${grade})`,
    measurement: { image_size: imageSize(w, h), shapes },
  };
}

/**
 * 코 높이 — 기준표는 옆모습에서 「코끝 돌출 ÷ 코 길이」(표준 0.57)를 잰다.
 * 45도 사진(input.side)이 있으면 그걸로 잰다(위 sideNoseRatio). 정면 사진만 있으면 MediaPipe 가 추정한 깊이(z)로 대신한다:
 *   코끝 돌출 = 콧볼 옆(129·358) 깊이 − 코끝(4) 깊이,  코 길이 = 코뿌리(168)~코끝(4) 3차원 거리.
 * ⚠ 깊이는 한 장의 정면 사진에서 추정한 값이라 옆모습 실측보다 거칠다. 숫자도 0.57 과 직접 비교할 수 없어
 *   사람들 분포로 나눈다. 낮을수록 낮은 코(W), 높을수록 높은 코(C).
 */
/** 45도 사진으로 인정하는 각도 범위 (도) */
export const SIDE_YAW_MIN = 30;
export const SIDE_YAW_MAX = 60;

/** 랜드마크 3차원 좌표 (z 는 MediaPipe 관례대로 사진 가로 폭 단위) */
const p3of = (lm: MeasureInput['landmarks'], w: number, h: number) => (i: number): [number, number, number] =>
  [lm[i].x * w, lm[i].y * h, (lm[i].z ?? 0) * w];

/**
 * 얼굴이 좌우로 돌아간 각도(도, 0 = 정면 · 90 = 완전 옆). 양쪽 얼굴 옆(234 · 454)의 가로 차와 깊이 차로 잰다.
 * 깊이(z)가 없으면 null.
 */
export function yawDeg(lm: MeasureInput['landmarks'], w: number, h: number): number | null {
  if (lm.length < 455 || [234, 454].some((i) => !Number.isFinite(lm[i].z))) return null;
  const p = p3of(lm, w, h);
  const a = p(234), b = p(454);
  return deg(Math.atan2(Math.abs(b[2] - a[2]), Math.abs(b[0] - a[0])));
}

/** 정면 사진에서 이 각도(도)보다 고개를 들면 턱이 넓고 각져 보여 얼굴형을 잘못 잰다 → 다시 찍기를 권한다 */
export const HEAD_UP_MAX = 7;

/**
 * 고개를 든 각도(도, 양수 = 들림 · 음수 = 숙임). 이마(10)와 턱(152)의 앞뒤 차이로 잰다.
 * 코 위치 비율로 재면 턱이 긴 얼굴도 고개를 든 것으로 잡혀서 쓰지 않는다. 깊이(z)가 없으면 null.
 */
export function headUpDeg(lm: MeasureInput['landmarks'], w: number, h: number): number | null {
  if (lm.length < 153 || [10, 152].some((i) => !Number.isFinite(lm[i].z))) return null;
  const p = p3of(lm, w, h);
  const top = p(10), chin = p(152);
  return deg(Math.atan2(top[2] - chin[2], Math.hypot(chin[0] - top[0], chin[1] - top[1])));
}

/**
 * 45도 사진의 코 높이 = 기준표와 같은 「코끝 돌출 ÷ 코 길이」.
 * 얼굴을 돌아간 각도만큼 되돌려(정면 방향으로) 놓고, 옆에서 본 것처럼 잰다:
 *   코끝 돌출 = 콧볼 옆(129·358) 깊이 − 코끝(4) 깊이,  코 길이 = 코뿌리(168)~코끝(4) 거리.
 * 45도에서는 코의 앞뒤가 사진 가로로 드러나서 정면보다 깊이가 훨씬 잘 잡힌다.
 */
function sideNoseRatio(side: NonNullable<MeasureInput['side']>): number | null {
  const { landmarks: lm, width: w, height: h } = side;
  if (lm.length < 455 || [4, 168, 129, 358, 234, 454].some((i) => !Number.isFinite(lm[i].z))) return null;
  const p = p3of(lm, w, h);
  const a = p(234), b = p(454);
  const ang = Math.atan2(b[2] - a[2], b[0] - a[0]);
  const c = Math.cos(ang), s = Math.sin(ang);
  // y축으로 −ang 만큼 돌려 얼굴이 정면을 보게 한다
  const q = (i: number): [number, number, number] => {
    const [x, y, z] = p(i);
    return [x * c + z * s, y, -x * s + z * c];
  };
  const tip = q(4), root = q(168);
  const len = Math.hypot(tip[0] - root[0], tip[1] - root[1], tip[2] - root[2]);
  if (len <= 0) return null;
  const alarZ = (q(129)[2] + q(358)[2]) / 2;
  return (alarZ - tip[2]) / len;
}

export function nosehigh(input: MeasureInput): MeasureResult | null {
  const { w, h } = size(input);
  const lm = input.landmarks;
  // 45도 사진이 있고 각도가 맞으면 그걸로 잰다 — 기준표 0.57 을 보통으로(±5%)
  if (input.side) {
    const yaw = yawDeg(input.side.landmarks, input.side.width, input.side.height);
    const r = yaw !== null && yaw >= SIDE_YAW_MIN && yaw <= SIDE_YAW_MAX ? sideNoseRatio(input.side) : null;
    if (r !== null) {
      const std = 0.57;
      const g: FormGrade = r < std * 0.95 ? 'W' : r > std * 1.05 ? 'C' : 'N';
      return {
        name: '코 높이',
        grade: g,
        value: round(r, 3),
        description: `코끝 돌출/코 길이 ${fmt(r, 2)} (45도 사진 · ${Math.round(yaw as number)}° · 표준 0.57) (${g})`,
        measurement: null,
      };
    }
  }
  const zs = [4, 168, 129, 358].map((i) => lm[i].z);
  if (zs.some((v) => v === undefined || !Number.isFinite(v))) return null;
  const p3 = (i: number) => [lm[i].x * w, lm[i].y * h, (lm[i].z as number) * w];
  const tip = p3(4);
  const root = p3(168);
  const len = Math.hypot(tip[0] - root[0], tip[1] - root[1], tip[2] - root[2]);
  if (len <= 0) return null;
  const alarZ = (p3(129)[2] + p3(358)[2]) / 2;
  const ratio = (alarZ - tip[2]) / len;
  const grade: FormGrade = ratio < 0.625 ? 'W' : ratio > 0.654 ? 'C' : 'N';

  const t2 = pt(lm, 4, w, h);
  const r2 = pt(lm, 168, w, h);
  return {
    name: '코 높이',
    grade,
    value: round(ratio, 3),
    description: `코끝 돌출/코 길이 ${fmt(ratio, 2)} (정면 사진 깊이 추정) (${grade})`,
    measurement: {
      image_size: imageSize(w, h),
      shapes: [
        line(toPt(r2), toPt(t2), '코 길이'),
        dot(toPt(r2), '코뿌리'),
        dot(toPt(t2), '코끝'),
        text(xy(t2[0] + 10, t2[1] - 10), fmt(ratio, 2), 16),
      ],
    },
  };
}

/** 눈 형태 ← WNC_TYPE_06_eye_shape */
export function eyeshape(input: MeasureInput): MeasureResult | null {
  const { w, h } = size(input);
  const lm = input.landmarks;
  const p159 = pt(lm, 159, w, h);
  const p145 = pt(lm, 145, w, h);
  const p133 = pt(lm, 133, w, h);
  const p33 = pt(lm, 33, w, h);

  const eyeH = Math.abs(p159[1] - p145[1]);
  const eyeW = Math.abs(p133[0] - p33[0]);
  if (eyeW <= 0) return null;
  const ratio = eyeH / eyeW;
  // 얼굴기준표(2026-12-23): 표준 세로 1 : 가로 3. 표준 ±5% 안은 N, 더 둥글면 W, 더 길면 C.
  // (예전 1:3.5 · 1:4.25 기준을 바꿨다)
  const grade: FormGrade = ratio > (1 / 3) * 1.05 ? 'W' : ratio >= (1 / 3) * 0.95 ? 'N' : 'C';

  const vx = floorDiv(p159[0] + p145[0], 2);
  const hy = floorDiv(p133[1] + p33[1], 2);
  return {
    name: '눈 형태',
    grade,
    value: round(ratio, 3),
    description: `눈 세로:가로 비율 1:${fmt(1 / ratio, 1)} (${grade})`,
    measurement: {
      image_size: imageSize(w, h),
      shapes: [
        line(xy(vx, p159[1]), xy(vx, p145[1]), '눈 세로 길이'),
        line(xy(p33[0], hy), xy(p133[0], hy), '눈 가로 길이'),
        text(xy(Math.max(p33[0] - 80, 0), hy - 10), `1:${fmt(1 / ratio, 1)}`, 18),
      ],
    },
  };
}

/** 눈꼬리 ← WNC_TYPE_07_eye_tail_angle */
export function eyetail(input: MeasureInput): MeasureResult | null {
  const { w, h } = size(input);
  const lm = input.landmarks;
  // 얼굴기준표(2026-12-23): 눈 앞머리(133)의 수평선과 눈꼬리(33, 눈 바깥 끝) 연결선 사이 각도.
  // 0° 미만 내려간 눈(W) · 0~10° 표준(N) · 10° 초과 올라간 눈(C).
  // (예전에는 아래 눈꺼풀 바깥 점 226 과 −10° · 10° 기준을 썼다)
  const p226 = pt(lm, 33, w, h);
  const p133 = pt(lm, 133, w, h);

  const hd = p133[0] - p226[0];
  const vd = p133[1] - p226[1];
  const slope = hd !== 0 ? deg(Math.atan(vd / hd)) : vd > 0 ? 90 : -90;
  const grade: FormGrade = slope < 0 ? 'W' : slope <= 10 ? 'N' : 'C';

  return {
    name: '눈꼬리',
    grade,
    value: round(slope, 2),
    description: `눈꼬리 기울기 ${fmt(slope, 1)}° (${grade})`,
    measurement: {
      image_size: imageSize(w, h),
      shapes: [
        line(xy(Math.max(0, p133[0] - 140), p133[1]), toPt(p133), '수평 기준선', true),
        line(toPt(p226), toPt(p133), '눈꼬리→눈 앞머리'),
        dot(toPt(p226), '눈꼬리'),
        dot(toPt(p133), '눈 앞머리'),
        text(xy(p226[0], Math.min(p226[1], p133[1]) - 10), `${fmt(slope, 1)}°`, 18),
      ],
    },
  };
}

/**
 * 코 너비 — 얼굴기준표(2026-12-23): 양쪽 눈 앞머리(133 · 362)에서 내린 수직선과 콧볼 폭(64 · 294) 비교.
 * 표준 = 눈 앞머리 간격 1 : 콧볼 폭 1. ±5% 안은 N, 콧볼이 선 바깥(넓음) W, 선 안쪽(좁음) C.
 * (예전에는 픽셀 절대값으로 코 길이·폭·곧음을 섞은 점수를 썼다)
 */
export function nosewidth(input: MeasureInput): MeasureResult | null {
  const { w, h } = size(input);
  const lm = input.landmarks;
  const ei = pt(lm, 133, w, h);
  const eo = pt(lm, 362, w, h);
  const ln = pt(lm, 64, w, h);
  const rn = pt(lm, 294, w, h);

  const inner = Math.abs(eo[0] - ei[0]);
  if (inner <= 0) return null;
  const noseW = Math.abs(rn[0] - ln[0]);
  const ratio = noseW / inner;
  const grade: FormGrade = ratio > 1.05 ? 'W' : ratio >= 0.95 ? 'N' : 'C';

  const yb = Math.max(ln[1], rn[1]) + 10;
  return {
    name: '코 너비',
    grade,
    value: round(ratio, 3),
    description: `눈 앞머리 간격 1 : 콧볼 폭 ${fmt(ratio, 2)} (${grade})`,
    measurement: {
      image_size: imageSize(w, h),
      shapes: [
        line(toPt(ei), xy(ei[0], yb), '왼쪽 눈 앞머리 수직선', true),
        line(toPt(eo), xy(eo[0], yb), '오른쪽 눈 앞머리 수직선', true),
        line(toPt(ln), toPt(rn), '콧볼 폭'),
        dot(toPt(ln), '왼쪽 콧볼'),
        dot(toPt(rn), '오른쪽 콧볼'),
        text(xy(rn[0] + 10, rn[1]), fmt(ratio, 2), 18),
      ],
    },
  };
}

/** 입술 두께 ← WNC_TYPE_09_lip_thickness */
export function lips(input: MeasureInput): MeasureResult | null {
  const { w, h } = size(input);
  const lm = input.landmarks;
  const ut = pt(lm, 0, w, h);
  const ub = pt(lm, 13, w, h);
  const lt = pt(lm, 14, w, h);
  const lb = pt(lm, 17, w, h);
  const lc = pt(lm, 61, w, h);
  const rc = pt(lm, 291, w, h);

  const upper = Math.abs(ut[1] - ub[1]);
  const lower = Math.abs(lb[1] - lt[1]);
  const mouthW = dist(rc, lc);
  const ratio = mouthW > 0 ? (upper + lower) / mouthW : 0;
  // 두께 1 : 입 폭 2.5 를 남녀 모두 보통으로 둔다(±5%) — 원장님 결정 (2026-12-26).
  // (기준표는 여자 1:2 · 남자 1:2.5 였지만, 여자 1:2 로는 실제 얼굴이 거의 다 '얇음'으로 나왔다)
  // 두꺼우면 W(도톰), 얇으면 C(얇음).
  const std = 1 / 2.5;
  const grade: FormGrade = ratio > std * 1.05 ? 'W' : ratio >= std * 0.95 ? 'N' : 'C';

  const shapes: MeasurementShape[] = [
    line(xy(ut[0], ut[1]), xy(ut[0], ub[1]), '윗입술 두께', true),
    line(xy(lb[0], lt[1]), xy(lb[0], lb[1]), '아랫입술 두께', true),
    line(toPt(lc), toPt(rc), '입 너비'),
    dot(toPt(ut), '윗입술 상단'),
    dot(toPt(ub), '윗입술 하단'),
    dot(toPt(lt), '아랫입술 상단'),
    dot(toPt(lb), '아랫입술 하단'),
    text(xy(rc[0] + 10, floorDiv(ut[1] + lb[1], 2)), fmt(ratio, 2), 18),
  ];
  return {
    name: '입술 두께',
    grade,
    value: round(ratio, 3),
    description: `입 폭 1 : 입술 두께 ${fmt(ratio, 2)} (표준 ${fmt(std, 2)}) (${grade})`,
    measurement: { image_size: imageSize(w, h), shapes },
  };
}

/**
 * 피부톤 ← WNC_TYPE_01_skin_tone (키는 예전 번호 '1' 그대로 — 1way 표 · module_configs 가 이 키를 쓴다)
 * new 코스 화면에는 없는 항목이다. 2026-10-11 1way 전환 점검 중 추가.
 */
export function skintone(input: MeasureInput): MeasureResult | null {
  const { w, h } = size(input);
  const lm = input.landmarks;
  const forehead = pt(lm, 10, w, h);
  const regions: { center: P; name: string }[] = [
    { center: [forehead[0], Math.max(0, forehead[1] - 50)], name: 'forehead' },
    { center: pt(lm, 205, w, h), name: 'left_cheek' },
    { center: pt(lm, 425, w, h), name: 'right_cheek' },
    { center: pt(lm, 4, w, h), name: 'nose' },
  ];
  const S = 20;
  const boxes: { x1: number; y1: number; x2: number; y2: number; l: number; name: string }[] = [];
  const lValues: number[] = [];
  for (const r of regions) {
    const [cx, cy] = r.center;
    const x1 = Math.max(0, cx - S);
    const y1 = Math.max(0, cy - S);
    const x2 = Math.min(w, cx + S);
    const y2 = Math.min(h, cy + S);
    if (x2 > x1 && y2 > y1) {
      const meanL = meanLabL(input.image, x1, y1, x2, y2);
      lValues.push(meanL);
      boxes.push({ x1, y1, x2, y2, l: meanL / 2.55, name: r.name });
    }
  }
  if (!lValues.length) return null;
  const avg = lValues.reduce((a, b) => a + b, 0) / lValues.length / 2.55;
  // ⚠ 원본 기준값(≤19 W, ≤22 N)이 실제 피부 L 값(60~70대)과 맞지 않아 거의 항상 C 가 나온다 — 원본 그대로
  const grade: FormGrade = avg <= 19 ? 'W' : avg <= 22 ? 'N' : 'C';
  const shapes: MeasurementShape[] = boxes.flatMap((b) => [
    { type: 'rectangle' as const, points: [xy(b.x1, b.y1), xy(b.x2, b.y2)], stroke: '#FFFFFF', stroke_width: 2, dashed: false, label: `${b.name} L:${fmt(b.l, 1)}` },
    text(xy(b.x1, Math.max(b.y1 - 5, 0)), `L:${fmt(b.l, 1)}`, 14),
  ]);
  return {
    name: '피부톤',
    grade,
    value: round(avg, 2),
    description: `평균 피부 밝기 L값 ${fmt(avg, 1)} (${grade})`,
    measurement: { image_size: imageSize(w, h), shapes },
  };
}
