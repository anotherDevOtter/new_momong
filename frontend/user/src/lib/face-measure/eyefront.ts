// 눈 앞머리 — 눈으로 보이는 눈꺼풀 테두리와 눈 앞머리 끝의 모양을 사진에서 잰다.
//
// 얼굴 점은 눈 앞머리 끝에 두세 개뿐이라, 점으로 만든 각도로는 날카로운 눈과 기본 눈이 거의 같게 나왔다
// (원장님이 날카롭다고 한 예시 5명이 57~61°, 휴대폰 사진 가운데 값이 57°). 그래서 사진 밝기를 직접 본다.
// 길이는 모두 눈 폭(눈 앞머리 점 ~ 눈꼬리 점)에 대한 비율이다.

import { brightAt } from './eyetail';
import { deg, dist, dot, fmt, P, polyline, round } from './geometry';
import type { FormGrade, MeasureInput, MeasureResult, MeasurementShape, RgbImage } from './types';

/** 눈꺼풀 점 — 눈 앞머리 쪽부터 눈꼬리까지 */
const EYES = [
  { inner: 133, outer: 33, up: [173, 157, 158, 159, 160, 161, 246, 33], low: [155, 154, 153, 145, 144, 163, 7, 33], lids: [159, 145] },
  { inner: 362, outer: 263, up: [398, 384, 385, 386, 387, 388, 466, 263], low: [382, 381, 380, 374, 373, 390, 249, 263], lids: [386, 374] },
] as const;
const OPEN_MIN = 0.15; // 이보다 덜 뜬 눈은 눈머리 모양이 안 보인다 (휴대폰 300장 중 6장)

/** 눈 앞머리 점을 원점으로 한 눈 좌표: u = 눈꼬리 쪽, n = 아래쪽 */
interface Frame { a: P; u: P; n: P; w: number }

function frameOf(a: P, o: P): Frame {
  const w = dist(a, o);
  const u: P = [(o[0] - a[0]) / w, (o[1] - a[1]) / w];
  const s = u[0] > 0 ? 1 : -1;
  return { a, u, n: [-u[1] * s, u[0] * s], w };
}

const median = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

// ── 눈꺼풀 테두리 ───────────────────────────────────────────────────────

const CENTER = 0.24;                 // 눈 안쪽 24% 지점에서 코 쪽으로 부챗살을 편다
const RAYS = 61, RAY_MAX = 80;       // 위 80° ~ 아래 80°
const STEPS = 48, R_FROM = -0.09, R_TO = 0.15; // 얼굴 점 테두리에서 안팎으로 찾는 범위
const EDGE = 0.022;                  // 이만큼 안팎의 밝기 차이를 본다
const STEP_MAX = 3, STEP_COST = 0.012, AWAY_COST = 0.4;

/** 어두운 눈꺼풀 선이 밝은 피부로 바뀌는 자리를 위 → 눈 앞머리 → 아래로 이은 선 (눈 좌표, 눈 폭 단위) */
function lidOutline(img: RgbImage, f: Frame, up: P[], low: P[]): P[] | null {
  const { a, u, n, w } = f;
  const cross = (pts: P[]): P | null => {
    const at = w * CENTER;
    let q = a, dq = 0;
    for (const r of pts) {
      const dr = (r[0] - a[0]) * u[0] + (r[1] - a[1]) * u[1];
      if (dq <= at && at <= dr && dr > dq) {
        const t = (at - dq) / (dr - dq);
        return [q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t];
      }
      q = r;
      dq = dr;
    }
    return null;
  };
  const cu = cross(up), cl = cross(low);
  if (!cu || !cl) return null;
  const c: P = [(cu[0] + cl[0]) / 2, (cu[1] + cl[1]) / 2];

  const dirs: P[] = [], base: number[] = [];
  for (let t = 0; t < RAYS; t++) {
    const th = ((RAY_MAX - (2 * RAY_MAX * t) / (RAYS - 1)) * Math.PI) / 180;
    const d: P = [-Math.cos(th) * u[0] - Math.sin(th) * n[0], -Math.cos(th) * u[1] - Math.sin(th) * n[1]];
    // 얼굴 점을 이은 테두리와 부챗살이 만나는 거리
    let best = Infinity;
    for (const pts of [[a, ...up], [a, ...low]]) {
      for (let i = 1; i < pts.length; i++) {
        const p = pts[i - 1], e: P = [pts[i][0] - p[0], pts[i][1] - p[1]], g: P = [p[0] - c[0], p[1] - c[1]];
        const det = d[1] * e[0] - d[0] * e[1];
        if (Math.abs(det) < 1e-9) continue;
        const r = (g[1] * e[0] - g[0] * e[1]) / det, v = (d[0] * g[1] - d[1] * g[0]) / det;
        if (r > 0 && v >= -1e-9 && v <= 1 + 1e-9) best = Math.min(best, r);
      }
    }
    dirs.push(d);
    base.push(best < Infinity ? best : CENTER * w);
  }

  const off = Array.from({ length: STEPS }, (_, j) => (R_FROM + ((R_TO - R_FROM) * j) / (STEPS - 1)) * w);
  const bright = (t: number, r: number) => {
    const d = dirs[t], x = c[0] + d[0] * r, y = c[1] + d[1] * r, sx = -d[1] * 0.015 * w, sy = d[0] * 0.015 * w;
    return (brightAt(img, x, y) * 2 + brightAt(img, x + sx, y + sy) + brightAt(img, x - sx, y - sy)) / 4;
  };
  const skin = Math.max(median(base.flatMap((b, t) => off.map(k => bright(t, b + k + 0.05 * w)))), 1);
  const gain = base.map((b, t) => off.map(k => {
    const g = (bright(t, b + k + EDGE * w) - bright(t, b + k - EDGE * w)) / skin;
    return Math.min(Math.max(g, 0), 0.5) - (AWAY_COST * Math.abs(k)) / w;
  }));

  // 밝기가 가장 뚜렷하게 바뀌는 매끈한 길
  let score = gain[0];
  const from: number[][] = [[]];
  for (let t = 1; t < RAYS; t++) {
    const next: number[] = [], prev: number[] = [];
    for (let j = 0; j < STEPS; j++) {
      let best = -Infinity, arg = j;
      for (let q = Math.max(0, j - STEP_MAX); q <= Math.min(STEPS - 1, j + STEP_MAX); q++) {
        const z = score[q] - STEP_COST * Math.abs(q - j);
        if (z > best) { best = z; arg = q; }
      }
      next.push(gain[t][j] + best);
      prev.push(arg);
    }
    score = next;
    from.push(prev);
  }
  const path = new Array<number>(RAYS);
  path[RAYS - 1] = score.indexOf(Math.max(...score));
  for (let t = RAYS - 1; t > 0; t--) path[t - 1] = from[t][path[t]];

  const raw = path.map((j, t): P => {
    const r = base[t] + off[j], x = c[0] + dirs[t][0] * r - a[0], y = c[1] + dirs[t][1] * r - a[1];
    return [(x * u[0] + y * u[1]) / w, (x * n[0] + y * n[1]) / w];
  });
  // 이웃 다섯 점으로 부드럽게
  const smooth = (t: number, k: 0 | 1) =>
    [1, 2, 3, 2, 1].reduce((s, m, i) => s + m * raw[Math.min(Math.max(t + i - 2, 0), RAYS - 1)][k], 0) / 9;
  return raw.map((_, t): P => [smooth(t, 0), smooth(t, 1)]);
}

const TIP_AT = 0.05; // 끝에서 눈 폭의 5% 들어간 곳에서 벌어진 정도를 잰다

/** 테두리 끝부분이 벌어진 각도(도). 테두리가 거기까지 닿지 않으면 null */
function tipAngle(o: P[]): number | null {
  const x0 = Math.min(...o.map(q => q[0]));
  const y0 = mean(o.filter(q => q[0] < x0 + 0.008).map(q => q[1]));
  const near = o.map(q => Math.abs(q[1] - y0) + 9 * (q[0] - x0));
  const tip = near.indexOf(Math.min(...near));
  const yAt = (step: 1 | -1): number | null => {
    for (let i = tip; i + step >= 0 && i + step < o.length; i += step) {
      const p = o[i], q = o[i + step];
      if (q[0] >= x0 + TIP_AT) return p[1] + ((q[1] - p[1]) * (x0 + TIP_AT - p[0])) / Math.max(q[0] - p[0], 1e-6);
    }
    return null;
  };
  const up = yAt(-1), low = yAt(1);
  return up === null || low === null ? null : deg(Math.atan2(y0 - up, TIP_AT) + Math.atan2(low - y0, TIP_AT));
}

// ── 끝이 꺾인 정도 ──────────────────────────────────────────────────────

const X0 = -22, X1 = 16, Y0 = -16, Y1 = 24;  // 눈 앞머리 둘레를 눈 폭의 1% 간격으로 읽는다
const BLUR = [0, 1, 2, 3].map(d => Math.exp(-(d * d) / (2 * 0.8 * 0.8)));
const BLUR_SUM = BLUR[0] + 2 * (BLUR[1] + BLUR[2] + BLUR[3]);

/** 눈 앞머리 끝에서 코 쪽 아래가 코 쪽 위보다 얼마나 더 어두운지 — 끝이 아래로 꺾여 내려간 눈일수록 크다 */
function hookDown(img: RgbImage, { a, u, n, w }: Frame): number {
  const nx = X1 - X0 + 1, ny = Y1 - Y0 + 1;
  const g = Array.from({ length: ny }, (_, j) => Array.from({ length: nx }, (_, i) => {
    const x = ((X0 + i) / 100) * w, y = ((Y0 + j) / 100) * w;
    return brightAt(img, a[0] + u[0] * x + n[0] * y, a[1] + u[1] * x + n[1] * y);
  }));
  const back = (i: number, len: number) => (i < 0 ? -i : i >= len ? 2 * len - 2 - i : i); // 가장자리는 거울처럼
  const blur = (get: (i: number) => number, i: number, len: number) => {
    let s = 0;
    for (let d = -3; d <= 3; d++) s += BLUR[Math.abs(d)] * get(back(i + d, len));
    return s / BLUR_SUM;
  };
  const gx = g.map(row => row.map((_, i) => blur(k => row[k], i, nx)));
  const z = gx.map((row, j) => row.map((_, i) => blur(k => gx[k][i], j, ny)));

  const skin: number[] = [], up: number[] = [], low: number[] = [];
  z.forEach((row, j) => row.forEach((b, i) => {
    const x = X0 + i, y = Y0 + j, r2 = x * x + y * y, th = deg(Math.atan2(y, -x));
    if (x < -12 && y < 10) skin.push(b);
    if (r2 <= 9 || r2 >= 100) return;
    if (th > 10 && th < 80) low.push(b);
    if (th < -10 && th > -80) up.push(b);
  }));
  return (mean(up) - mean(low)) / Math.max(median(skin), 1);
}

// ── 판정 ────────────────────────────────────────────────────────────────

/** 원장님이 판정한 63명의 가운데 값과 퍼진 정도 — 단위가 다른 세 값을 더하려고 맞춘다 */
const BASE = { hook: [0.0222, 0.0632], tip: [85.2612, 9.0539], tilt: [9.2079, 2.7723] } as const;
const SHARP_MIN = 0.68; // 날카로움 점수가 이 이상이면 C
const ROUND_MIN = 106;  // 끝부분이 이 각도(도)보다 넓게 벌어졌으면 W

/**
 * 눈 앞머리 — 날카로운(C) · 기본(N) · 둥근(W). 좌우 평균, 남녀 같은 기준 (원장님 판정 12/28 에 맞춤).
 *   날카로움 = 끝이 코 쪽 아래로 꺾인 정도 + 끝부분이 좁은 정도 + 눈 앞머리가 눈꼬리보다 낮은 정도
 */
export function eyefront(input: MeasureInput): MeasureResult | null {
  const { landmarks: lm, image } = input;
  const { width: w, height: h } = image;
  const p = (i: number): P => [lm[i].x * w, lm[i].y * h];

  const hooks: number[] = [], tips: number[] = [], tilts: number[] = [];
  const shapes: MeasurementShape[] = [];
  for (const e of EYES) {
    const a = p(e.inner), o = p(e.outer);
    const wide = Math.abs(o[0] - a[0]);
    if (wide <= 0 || Math.abs(p(e.lids[0])[1] - p(e.lids[1])[1]) / wide < OPEN_MIN) return null;
    const f = frameOf(a, o);
    hooks.push(hookDown(image, f));
    tilts.push(deg(Math.atan2(a[1] - o[1], wide)));
    const line = lidOutline(image, f, e.up.map(p), e.low.map(p));
    if (!line) continue;
    const tip = tipAngle(line);
    if (tip !== null) tips.push(tip);
    const xy = ([x, y]: P) => ({
      x: round(f.a[0] + (f.u[0] * x + f.n[0] * y) * f.w, 1),
      y: round(f.a[1] + (f.u[1] * x + f.n[1] * y) * f.w, 1),
    });
    shapes.push(polyline(line.filter((_, i) => i % 3 === 0).map(xy), '눈 앞머리 테두리'));
    shapes.push(dot(xy(line.reduce((m, q) => (q[0] < m[0] ? q : m))), '눈 앞머리'));
  }
  if (!tips.length) return null;

  const hook = mean(hooks), tip = mean(tips), tilt = mean(tilts);
  const z = (v: number, [mid, spread]: readonly [number, number]) => (v - mid) / spread;
  const sharp = z(hook, BASE.hook) - z(tip, BASE.tip) + z(tilt, BASE.tilt);
  if (!Number.isFinite(sharp)) return null;
  const grade: FormGrade = sharp >= SHARP_MIN ? 'C' : tip > ROUND_MIN ? 'W' : 'N';

  return {
    name: '눈 앞머리',
    grade,
    value: round(sharp, 2),
    description: `눈 앞머리 날카로움 ${fmt(sharp, 2)} (꺾임 ${fmt(hook, 3)}, 끝 각도 ${fmt(tip, 0)}°, 기울기 ${fmt(tilt, 1)}°) (${grade})`,
    measurement: { image_size: { width: w, height: h }, shapes },
  };
}
