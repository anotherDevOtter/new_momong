// ── 쌍꺼풀 — 원장님 판정 기준 (2026-12-26) ─────────────────────────────────────
// 원장님이 판정한 눈 사진 30장(매장 15 · 휴대폰 15)에 맞췄다.
// 맞출 때 쓰지 않은 예전 판정 63장에서 49장(78%)이 같았다. 예전 방식(주름 진하기)은 13장(21%).
// 속눈썹 줄을 먼저 찾고, 그 위에 따로 떠 있는 주름선만 본다. 순서대로
//   잔주름이 여러 줄이거나 선이 아주 높다        → 무쌍 (S)
//   앞머리 쪽까지 선이 떠 있다                   → 인아웃 · 아웃라인 (H)
//   앞쪽 선은 없고 눈꼬리 쪽 속눈썹 띠가 두껍다  → 속쌍 · 인라인 (N)
//   그 밖                                        → 무쌍 (S)
// 길이는 모두 눈 폭(앞머리–눈꼬리)에 대한 비율이고, 두 눈의 평균으로 정한다.
// 속쌍 · 인라인은 판정 사진이 적어 가장 약하다. 판정이 더 모이면 아래 숫자만 바꾸면 된다.

import { dist, fmt, P, polyline, round, text, toPt, xy } from './geometry';
import type { MeasureInput, MeasureResult, MeasurementShape, PropGrade } from './types';

export const EYELID_RULE = { wrinkleCover: 0.6, wrinkleLines: 2, wrinkleHeight: 0.14, frontMin: 0.4, bandMin: 0.1 };

// 앞머리 → 눈꼬리 (윗눈꺼풀)
const LID = { L: [133, 173, 157, 158, 159, 160, 161, 246, 33], R: [362, 398, 384, 385, 386, 387, 388, 466, 263] };
const COLS = 49;            // 눈 폭을 나누는 칸
const ROWS = 72;            // 눈꺼풀 위로 나누는 칸
const S_LO = -0.14, S_HI = 0.4;
const DS = (S_HI - S_LO) / (ROWS - 1);
const MIN_EYE_PX = 20;      // 이보다 작으면 선이 보이지 않아 판정하지 않는다
const LABEL: Record<PropGrade, string> = { S: '무쌍', N: '속쌍 · 인라인', H: '인아웃 · 아웃라인' };

const sAt = (i: number) => S_LO + DS * i;
const tAt = (j: number) => j / (COLS - 1);
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function quantile(v: number[], q: number): number {
  const a = [...v].sort((x, y) => x - y);
  const p = q * (a.length - 1), i = Math.floor(p);
  return a[i] + (a[Math.min(i + 1, a.length - 1)] - a[i]) * (p - i);
}

/** 1차원 흐림 (끝 값은 이어 붙인다) */
function blur1(v: number[], sigma: number): number[] {
  const r = Math.floor(3 * sigma + 0.5);
  const ker = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma)));
  const sum = ker.reduce((a, b) => a + b, 0);
  return v.map((_, i) => ker.reduce((a, k, m) => a + k * v[clamp(i + m - r, 0, v.length - 1)], 0) / sum);
}
const transpose = (m: number[][]) => m[0].map((_, j) => m.map((r) => r[j]));

/** 점들을 지나는 4차 곡선 (최소제곱) */
function fitQuartic(t: number[], h: number[]): (x: number) => number {
  const n = 5, c = 0.5;
  const pow = (x: number) => Array.from({ length: n }, (_, k) => (x - c) ** k);
  const rows = t.map(pow);
  const A = Array.from({ length: n }, (_, a) => [
    ...Array.from({ length: n }, (_v, b) => rows.reduce((s, r) => s + r[a] * r[b], 0)),
    rows.reduce((s, r, i) => s + r[a] * h[i], 0),
  ]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k;
    [A[i], A[p]] = [A[p], A[i]];
    for (let k = 0; k < n; k++) {
      if (k === i) continue;
      const f = A[k][i] / A[i][i];
      for (let m = i; m <= n; m++) A[k][m] -= f * A[i][m];
    }
  }
  const w = A.map((r, i) => r[n] / r[i]);
  return (x) => pow(x).reduce((s, v, k) => s + v * w[k], 0);
}

/** 왼쪽 칸부터 오른쪽 칸까지, 높이가 갑자기 튀지 않으면서 점수 합이 가장 큰 길. score[줄][칸] */
function bestPath(score: number[][], penalty: number): number[] {
  const m = score.length, n = score[0].length;
  let acc = score.map((r) => r[0]);
  const back: number[][] = [];
  for (let j = 1; j < n; j++) {
    const step = new Array<number>(m).fill(0);
    const next = new Array<number>(m).fill(-1e9);
    for (let d = -2; d <= 2; d++) {
      for (let i = Math.max(0, d); i < Math.min(m, m + d); i++) {
        const v = acc[i - d] - penalty * Math.abs(d);
        if (v > next[i]) { next[i] = v; step[i] = d; }
      }
    }
    acc = next.map((v, i) => v + score[i][j]);
    back.push(step);
  }
  const path = [acc.indexOf(Math.max(...acc))];
  for (let j = back.length - 1; j >= 0; j--) path.unshift(path[0] - back[j][path[0]]);
  return path;
}

interface LidTrace {
  cover: number;  // 떠 있는 선이 보이는 비율 (눈 전체)
  front: number;  // 떠 있는 선이 보이는 비율 (앞머리 쪽)
  lines: number;  // 세로로 겹친 주름 수
  height: number; // 속눈썹 줄에서 선까지 높이
  band: number;   // 눈꼬리 쪽 어두운 띠의 두께
  crease: P[][];  // 화면에 그릴 선 (끊긴 곳에서 나눈다)
}

/** 눈 하나의 윗눈꺼풀을 반듯하게 펴서 속눈썹 줄과 그 위의 주름선을 찾는다 */
function traceLid(input: MeasureInput, side: 'L' | 'R'): LidTrace | null {
  const { width: w, height: h, channels, data } = input.image;
  const pts = LID[side].map((i): P => [input.landmarks[i].x * w, input.landmarks[i].y * h]);
  const head = pts[0], tail = pts[pts.length - 1];
  const len = dist(head, tail);
  if (!(len >= MIN_EYE_PX)) return null;
  const u: P = [(tail[0] - head[0]) / len, (tail[1] - head[1]) / len];
  const nv: P = u[0] > 0 ? [u[1], -u[0]] : [-u[1], u[0]]; // 이마 쪽
  const base = fitQuartic(
    pts.map((p) => ((p[0] - head[0]) * u[0] + (p[1] - head[1]) * u[1]) / len),
    pts.map((p) => ((p[0] - head[0]) * nv[0] + (p[1] - head[1]) * nv[1]) / len),
  );
  const at = (t: number, s: number): P => {
    const v = base(t) + s;
    return [head[0] + (u[0] * t + nv[0] * v) * len, head[1] + (u[1] * t + nv[1] * v) * len];
  };
  const px = (x: number, y: number) => {
    const k = (y * w + x) * channels;
    return (data[k] + data[k + 1] + data[k + 2]) / 3;
  };
  const gray = (p: P) => {
    const x = clamp(p[0], 0, w - 1.01), y = clamp(p[1], 0, h - 1.01);
    const j = Math.floor(x), i = Math.floor(y), a = x - j, b = y - i;
    return (px(j, i) * (1 - b) + px(j, i + 1) * b) * (1 - a) + (px(j + 1, i) * (1 - b) + px(j + 1, i + 1) * b) * a;
  };

  // 줄 = 눈꺼풀에서의 높이(아래→위), 칸 = 앞머리→눈꼬리
  const strip = Array.from({ length: ROWS }, (_, i) => Array.from({ length: COLS }, (_v, j) => gray(at(tAt(j), sAt(i)))));
  const soft = strip.map((r) => blur1(r, 1.2));
  const fine = transpose(transpose(soft).map((c) => blur1(c, 0.7)));
  const skinOf = (m: number[][]) => transpose(m.filter((_, i) => sAt(i) > 0.1)).map((c) => Math.max(1, quantile(c, 0.8)));
  const skinRaw = skinOf(fine);
  const skin = skinRaw.map((_, j) => mean(Array.from({ length: 13 }, (_v, m) => skinRaw[clamp(j + m - 6, 0, COLS - 1)])));
  const softSkin = skinOf(soft);
  const cols = Array.from({ length: COLS }, (_, j) => j).filter((j) => tAt(j) >= 0.1 && tAt(j) <= 0.9);
  const ts = cols.map(tAt);
  const N = fine.map((r) => cols.map((j) => r[j] / skin[j])); // 피부 밝기로 나눠 조명 차이를 없앤다

  // 속눈썹 줄 = 위(피부)는 밝고 아래(눈)는 어두운 가장 뚜렷한 경계
  const k = Math.max(2, Math.round(0.05 / DS));
  const lash = bestPath(N.map((_, i) => ts.map((_t, j) => {
    if (Math.abs(sAt(i)) >= 0.1) return -1;
    if (i < k || i >= ROWS - k) return 0;
    let v = 0;
    for (let m = 0; m < k; m++) v += N[i + m][j] - N[i - 1 - m][j];
    return v / k;
  })), 0.03);

  // 주름 = 속눈썹 줄 위에서, 위아래보다 어두운 골
  const below = Math.round(0.09 / DS), above = Math.round(0.07 / DS);
  const valley = N.map((r, i) => r.map((v, j) => {
    if (i < 1 || i >= ROWS - 1 || sAt(i) <= sAt(lash[j]) + 0.02 || sAt(i) > 0.32) return 0;
    let dn = 0, up = 0;
    for (let m = Math.max(lash[j] - 1, i - below, 0); m < i; m++) dn = Math.max(dn, N[m][j]);
    for (let m = i + 1; m < Math.min(ROWS, i + 2 + above); m++) up = Math.max(up, N[m][j]);
    return Math.max(0, Math.min(up, dn) - v);
  }));
  const path = bestPath(valley.map((r) => r.map((v) => Math.min(v, 0.12))), 0.006);
  const seen = path.map((i, j) => valley[i][j] > 0.035);
  const high = path.map((i, j) => sAt(i) - sAt(lash[j]));
  const near = seen.map((v, j) => v && high[j] < 0.17);
  const share = (v: boolean[]) => v.filter(Boolean).length / v.length;

  const lines = mean(ts.map((_, j) => {
    let c = 0;
    for (let i = 0; i < ROWS; i++) {
      const v = valley[i][j];
      if (v <= 0.025) continue;
      let top = true;
      for (let m = Math.max(0, i - 2); m <= Math.min(ROWS - 1, i + 2); m++) if (valley[m][j] > v) top = false;
      if (top) c++;
    }
    return c;
  }));
  const band = mean(ts.flatMap((t, j) => {
    if (t <= 0.7) return [];
    let c = 0;
    for (let i = 0; i < ROWS; i++) {
      const d = sAt(i) - sAt(lash[j]);
      if (d <= 0.06 && d > -0.09 && soft[i][cols[j]] / softSkin[cols[j]] < 0.72) c++;
    }
    return [c * DS];
  }));

  const crease: P[][] = [];
  near.forEach((v, j) => {
    if (!v) return;
    if (!near[j - 1]) crease.push([]);
    crease[crease.length - 1].push(at(ts[j], sAt(path[j])));
  });
  const heights = high.filter((_, j) => seen[j]);
  return {
    cover: share(near),
    front: share(near.filter((_, j) => ts[j] < 0.45)),
    lines,
    height: heights.length ? quantile(heights, 0.5) : 0,
    band,
    crease: crease.filter((c) => c.length >= 8),
  };
}

export function eyelid(input: MeasureInput): MeasureResult | null {
  const left = traceLid(input, 'L');
  const right = traceLid(input, 'R');
  if (!left || !right) return null;
  const avg = (f: (t: LidTrace) => number) => (f(left) + f(right)) / 2;
  const cover = avg((t) => t.cover), front = avg((t) => t.front), lines = avg((t) => t.lines);
  const height = avg((t) => t.height), band = avg((t) => t.band);

  const R = EYELID_RULE;
  const wrinkled = cover >= R.wrinkleCover && (lines >= R.wrinkleLines || height >= R.wrinkleHeight);
  const grade: PropGrade = wrinkled ? 'S' : front >= R.frontMin ? 'H' : band >= R.bandMin ? 'N' : 'S';

  // 무쌍은 그릴 선이 없다 (잔주름이라 무쌍인 눈은 어떤 선을 봤는지 보여 준다)
  const draw = (t: LidTrace, name: string): MeasurementShape[] =>
    (grade === 'S' && !wrinkled ? [] : t.crease).map((c) => ({ ...polyline(c.map(toPt), `${name} 쌍꺼풀 선`), stroke_width: 1 } as MeasurementShape));
  const pct = (v: number) => `${fmt(v * 100, 0)}%`;
  return {
    name: '쌍꺼풀',
    grade,
    value: round(front * 100, 1),
    description: `앞쪽 선 ${pct(front)} (L:${pct(left.front)}, R:${pct(right.front)}) · 주름 ${fmt(lines, 1)}줄 · 눈꼬리 띠 ${pct(band)} → ${LABEL[grade]}${wrinkled ? ' (잔주름)' : ''}`,
    measurement: {
      image_size: { width: input.image.width, height: input.image.height },
      shapes: [...draw(left, '왼쪽'), ...draw(right, '오른쪽'), text(xy(50, 50), LABEL[grade], 18)],
    },
  };
}
