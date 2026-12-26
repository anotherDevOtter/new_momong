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
// 눈썹마다 따로, 사진에서 눈썹 윗선 · 아랫선을 따라가 그 가운데(중심선) 점을 15개 넘게 뽑는다.
// 중심선 앞머리–꼬리를 이은 선에서
//   눈썹산 높이 비율 = 중심선이 가장 높이 솟은 거리 ÷ 눈썹 길이
//   눈썹산 폭 비율   = 눈썹산 높이의 80% 넘게 솟은 구간의 폭 ÷ 눈썹 길이
// 높이 5% 미만 일자형(N) · 그 위에서 폭 30% 미만 각진형(C) · 30% 이상 아치형(W).
// 5% · 30% · 80% 는 처음 시험용 값 — 고객 데이터로 다시 맞출 수 있게 아래 숫자만 바꾸면 된다.
// 앞머리–꼬리 선 기준이라 고개 기울기에 영향이 없고, 잔털은 눈썹 두께 제한 · 중간값으로 걸러 낸다.
// 눈썹을 길이의 50% 넘게 따라가지 못하면(앞머리로 가림 등) 판정을 보류한다(null).
// 눈썹 방향(올라감 · 수평 · 내려감)은 browdir 에서 따로 잰다.

export const BROW_SHAPE_RULE = { heightMin: 5, peakWidthMin: 30, peakLevel: 0.8, minPoints: 15, minCover: 0.5 };

const BROW_UP = { L: [107, 66, 105, 63, 70], R: [336, 296, 334, 293, 300] }; // 앞머리 → 꼬리 (윗선)
const BROW_LO = { L: [55, 65, 52, 53, 46], R: [285, 295, 282, 283, 276] };

function grayAtF(input: MeasureInput, x: number, y: number): number {
  const { width, height, channels, data } = input.image;
  const xx = Math.round(x), yy = Math.round(y);
  if (xx < 0 || yy < 0 || xx >= width - 1 || yy >= height - 1) return 255;
  const k = (yy * width + xx) * channels;
  return (data[k] + data[k + 1] + data[k + 2]) / 3;
}

function median(v: number[]): number {
  const s = [...v].sort((x, y) => x - y);
  const n = s.length;
  return n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2;
}

type BrowKind = '일자형' | '각진형' | '아치형';
const kindOf = (height: number, width: number): BrowKind =>
  height < BROW_SHAPE_RULE.heightMin ? '일자형' : width < BROW_SHAPE_RULE.peakWidthMin ? '각진형' : '아치형';
const gradeOf: Record<BrowKind, FormGrade> = { 일자형: 'N', 각진형: 'C', 아치형: 'W' };

interface BrowTrace { height: number; width: number; kind: BrowKind; center: P[]; peak: P; peakSpan: [P, P] }

/** 눈썹 하나의 중심선을 따라 눈썹산 높이 · 폭 비율(%)을 잰다. 눈썹이 불분명하면 null */
function traceBrow(input: MeasureInput, side: 'L' | 'R'): BrowTrace | null {
  const { w, h } = size(input);
  const up = BROW_UP[side].map((i) => pt(input.landmarks, i, w, h));
  const lo = BROW_LO[side].map((i) => pt(input.landmarks, i, w, h));
  const head: P = [(up[0][0] + lo[0][0]) / 2, (up[0][1] + lo[0][1]) / 2];
  const tail: P = [(up[4][0] + lo[4][0]) / 2, (up[4][1] + lo[4][1]) / 2];
  const len = dist(head, tail);
  if (len <= 0) return null;
  const u: P = [(tail[0] - head[0]) / len, (tail[1] - head[1]) / len];
  let n: P = [u[1], -u[0]];
  if (n[1] > 0) n = [-n[0], -n[1]]; // 이마 쪽
  const th = up.reduce((a, p, i) => a + dist(p, lo[i]), 0) / up.length;
  if (th <= 0) return null;
  const at = (t: number, s: number): P => [head[0] + u[0] * t * len + n[0] * s, head[1] + u[1] * t * len + n[1] * s];
  const g = (q: P) => grayAtF(input, q[0], q[1]);

  // 피부 = 눈썹 위 이마 띠
  const sk: number[] = [];
  for (let i = 0; i < 30; i++) for (let d = 0; d < 4; d++) sk.push(g(at(0.1 + (0.8 * i) / 29, th * 1.6 + d)));
  const skin = median(sk);

  const ss: number[] = [];
  for (let s = -th * 1.2; s < th * 2.2; s += 0.5) ss.push(s);
  let c0 = 0;
  for (let i = 1; i < ss.length; i++) if (Math.abs(ss[i] - th * 0.4) < Math.abs(ss[c0] - th * 0.4)) c0 = i;

  const STEPS = 90;
  const pts: ([number, number, number] | null)[] = []; // [t, 윗선, 아랫선]
  for (let j = 0; j < STEPS; j++) {
    const t = -0.05 + (1.15 * j) / (STEPS - 1);
    const dark = ss.map((s) => g(at(t, s)) < skin * 0.82);
    if (dark.filter(Boolean).length < 3) { pts.push(null); continue; }
    const runs: [number, number][] = [];
    let st = -1;
    dark.concat(false).forEach((d, i) => {
      if (d && st < 0) st = i;
      if (!d && st >= 0) { runs.push([st, i - 1]); st = -1; }
    });
    const gap = (r: [number, number]) => (r[0] <= c0 && c0 <= r[1] ? 0 : Math.min(Math.abs(r[0] - c0), Math.abs(r[1] - c0)));
    const best = runs.reduce((a, r) => (gap(r) < gap(a) ? r : a));
    pts.push(best[1] - best[0] < 2 ? null : [t, ss[best[1]], ss[best[0]]]);
  }

  // 가운데에서 양쪽으로 이어지는 부분만 (갑자기 튀면 머리카락 · 그늘)
  let mid = -1;
  for (let i = 0; i < STEPS; i++) {
    if (pts[i] && (mid < 0 || Math.abs(i - (STEPS >> 1)) < Math.abs(mid - (STEPS >> 1)))) mid = i;
  }
  if (mid < 0) return null;
  const keep = new Set([mid]);
  for (const step of [1, -1]) {
    let i = mid, last = pts[mid]![1], miss = 0;
    while (i + step >= 0 && i + step < STEPS) {
      i += step;
      const q = pts[i];
      if (!q || Math.abs(q[1] - last) > 0.5 * th) { if (++miss > 2) break; continue; }
      miss = 0; last = q[1]; keep.add(i);
    }
  }
  const seq = [...keep].sort((a, b) => a - b).map((i) => pts[i]!);
  if (seq.length < BROW_SHAPE_RULE.minPoints) return null;
  if (seq[seq.length - 1][0] - seq[0][0] < BROW_SHAPE_RULE.minCover) return null;

  // 잔털 · 그늘 걸러내기: 윗선 · 아랫선 각각 중간값, 두께는 얼굴 점 눈썹 두께의 1.3배까지
  const sm = (v: number[]) => v.map((_, i) => median(v.slice(Math.max(0, i - 3), i + 4)));
  const tops = sm(seq.map((p) => p[1]));
  const bots = sm(seq.map((p) => p[2])).map((b, i) => Math.max(b, tops[i] - 1.3 * th));
  const X = seq.map((p) => p[0] * len);
  // 중심선을 한 번 더 고르게 (이웃 평균 두 번) — 털 한 올 높이로 눈썹산이 뾰족해 보이지 않게
  const avg = (v: number[], r: number) => v.map((_, i) => { const a = v.slice(Math.max(0, i - r), i + r + 1); return a.reduce((x, y) => x + y, 0) / a.length; });
  const Y = avg(avg(tops.map((tp, i) => (tp + bots[i]) / 2), 5), 5);

  const dx = X[X.length - 1] - X[0], dy = Y[Y.length - 1] - Y[0];
  const L = Math.hypot(dx, dy);
  if (L <= 0) return null;
  const d = X.map((x, i) => (dx * (Y[i] - Y[0]) - dy * (x - X[0])) / L); // 앞머리–꼬리 선 위로 솟은 거리
  const along = X.map((x, i) => (dx * (x - X[0]) + dy * (Y[i] - Y[0])) / L);
  let k = 0;
  for (let i = 1; i < d.length; i++) if (d[i] > d[k]) k = i;
  const height = (Math.max(0, d[k]) / L) * 100;
  let i0 = k, i1 = k;
  const lvl = d[k] * BROW_SHAPE_RULE.peakLevel;
  while (i0 > 0 && d[i0 - 1] >= lvl) i0--;
  while (i1 < d.length - 1 && d[i1 + 1] >= lvl) i1++;
  const width = ((along[i1] - along[i0]) / L) * 100;

  const center = seq.map((p, i) => at(p[0], Y[i]));
  return { height, width, kind: kindOf(height, width), center, peak: center[k], peakSpan: [center[i0], center[i1]] };
}

function browAngle(head: P, tail: P): number {
  const dy = tail[1] - head[1];
  const dx = tail[0] - head[0];
  if (dx === 0) return 0;
  return deg(Math.atan2(-dy, Math.abs(dx)));
}

export function browshape(input: MeasureInput): MeasureResult | null {
  const { w, h } = size(input);
  const left = traceBrow(input, 'L');
  const right = traceBrow(input, 'R');
  if (!left || !right) return null; // 눈썹 인식이 불분명하면 판정 보류

  // 좌우는 따로 판정한다. 둘이 다르면 두 눈썹 비율의 평균으로 정한다.
  const kind = left.kind === right.kind ? left.kind : kindOf((left.height + right.height) / 2, (left.width + right.width) / 2);
  const grade = gradeOf[kind];
  const side = (t: BrowTrace) => `높이 ${fmt(t.height, 1)}% · 폭 ${fmt(t.width, 0)}% ${t.kind}`;
  const thin = (sh: MeasurementShape): MeasurementShape => ({ ...sh, stroke_width: 1 } as MeasurementShape);
  const draw = (t: BrowTrace, name: string): MeasurementShape[] => [
    thin(polyline(t.center.map(toPt), `${name} 눈썹 중심선`)),
    thin(line(toPt(t.center[0]), toPt(t.center[t.center.length - 1]), `${name} 앞머리–꼬리`, true)),
    line(toPt(t.peakSpan[0]), toPt(t.peakSpan[1]), `${name} 눈썹산 폭(80%)`),
    dot(toPt(t.peak), `${name} 눈썹산`),
    text(xy(t.peak[0] - 20, Math.max(t.peak[1] - 22, 0)), `${fmt(t.height, 1)}%`, 13),
  ];

  return {
    name: '눈썹 형태',
    grade,
    value: round((left.height + right.height) / 2, 2),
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
 * 정면 사진만 있어서 MediaPipe 가 추정한 깊이(z)로 대신한다:
 *   코끝 돌출 = 콧볼 옆(129·358) 깊이 − 코끝(4) 깊이,  코 길이 = 코뿌리(168)~코끝(4) 3차원 거리.
 * ⚠ 깊이는 한 장의 정면 사진에서 추정한 값이라 옆모습 실측보다 거칠다. 숫자도 0.57 과 직접 비교할 수 없어
 *   사람들 분포로 나눈다. 낮을수록 낮은 코(W), 높을수록 높은 코(C).
 */
export function nosehigh(input: MeasureInput): MeasureResult | null {
  const { w, h } = size(input);
  const lm = input.landmarks;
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
  // 얼굴기준표(2026-12-23)의 이상 비율: 두께 1 : 입 폭 2 (여자) · 1 : 2.5 (남자). 이걸 보통으로 둔다(±5%).
  // 두꺼우면 W(도톰), 얇으면 C(얇음). 성별을 모르면 여자 기준.
  // (예전 12/12 기준: 남녀 같이 0.40 이상 도톰 · 0.32 미만 얇음)
  const std = input.sex === 'male' ? 1 / 2.5 : 1 / 2;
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
