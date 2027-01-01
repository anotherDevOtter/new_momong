'use client';

/**
 * 옆모습 사진 한 장 + 정면 측정(BodyMeasure)으로 가슴·허리·엉덩이 둘레를 어림한다. (2026-12-23)
 *
 * 정면 사진은 너비, 옆모습 사진은 앞뒤 두께를 준다. 그 높이의 몸 단면을 타원으로 보고 둘레를 구한다
 * (라마누잔 타원 둘레 공식). 따로 맞춘 보정값은 없다 — 그대로 실측과 거의 1:1 로 나왔다.
 *
 * 확인: AI Hub 실측 남녀 8명(정면 A자 사진 + 옆모습 A자 사진 한 장, 왼쪽·오른쪽 옆 각각). 사진 둘레와 줄자 둘레 차이는
 *   가슴 ±2.8cm · 허리 ±4.5cm · 엉덩이 ±4.4cm. 같은 성별 사람끼리 차이(±5~8cm)보다 작다.
 *   (옆모습을 왼쪽·오른쪽 두 장 평균하면 엉덩이가 ±2.4cm 까지 줄었다 — 한 장은 몸이 살짝 돌아가면 흔들린다)
 * 높이는 '바닥에서 키의 몇 %' 로 잡는다(사진마다 키가 같게 나오도록 머리 꼭대기~발바닥을 1로 본다).
 *   허리   키의 55~66% 중 정면 너비가 가장 좁은 높이
 *   엉덩이 키의 44~54% 중 옆 두께가 가장 두꺼운 높이
 *   가슴   키의 66~72% 중 옆 두께가 가장 두꺼운 높이 (정면 너비는 69.5% 위로 올라가지 않게, 어깨 점 안쪽으로 자름)
 */

import { detectPose, LM, type BodyMeasure, type Sex } from './poseMeasure';
import stats from './koreanBodyStats.json';

export type GirthKey = 'chestGirth' | 'waistGirth' | 'hipGirth';

/** 옆모습 사진에서 찾은 몸 윤곽 */
export interface SideScan {
  width: number;
  height: number;
  mask: Float32Array;
  /** 머리 꼭대기 · 발바닥 줄 */
  top: number;
  bottom: number;
  /** 엉덩이 가운데 x — 줄마다 이 x 에 가장 가까운 사람 구간을 몸통으로 본다 */
  cx: number;
}

export interface Girths {
  cm: Record<GirthKey, number>;
  /** 앞뒤 두께 cm */
  depth: Record<GirthKey, number>;
  /** 옆모습 사진에서 두께를 잰 줄 [y, 앞 x, 뒤 x] — 그림용 */
  sideSpans: Record<GirthKey, [number, number, number]>;
}

export async function scanSide(canvas: HTMLCanvasElement): Promise<SideScan | null> {
  const d = await detectPose(canvas);
  if (!d) return null;
  const { lm, mask, w, h } = d;
  let top = -1, bottom = -1;
  for (let y = 0; y < h; y++) {
    let hit = false;
    for (let x = 0; x < w; x++) if (mask[y * w + x] > 0.5) { hit = true; break; }
    if (hit) { if (top < 0) top = y; bottom = y; }
  }
  if (top < 0 || bottom - top < h * 0.3) return null;
  return { width: w, height: h, mask, top, bottom, cx: ((lm[LM.lHip].x + lm[LM.rHip].x) / 2) * w };
}

/** y 줄에서 cx 를 품은(없으면 가장 가까운) 사람 구간 [왼, 오] */
function runNear(mask: Float32Array, w: number, y: number, cx: number): [number, number] | null {
  let best: [number, number] | null = null, bestDist = Infinity;
  const row = Math.round(y) * w;
  let x = 0;
  while (x < w) {
    if (!(mask[row + x] > 0.5)) { x++; continue; }
    const l = x;
    while (x < w && mask[row + x] > 0.5) x++;
    const r = x - 1;
    const dist = cx < l ? l - cx : cx > r ? cx - r : 0;
    if (dist < bestDist) { bestDist = dist; best = [l, r]; }
  }
  return best;
}

/** 바닥에서 키의 f 만큼 올라간 높이의 몸통 폭(cm, 위아래 한 줄씩 평균) */
function profile(mask: Float32Array, w: number, h: number, top: number, bottom: number, cx: number, heightCm: number, clip?: [number, number]) {
  const cmPerPx = heightCm / (bottom - top);
  const yAt = (f: number) => Math.min(h - 2, Math.max(1, Math.round(bottom - (bottom - top) * f)));
  const width = (f: number) => {
    const y = yAt(f);
    let t = 0;
    for (let k = -1; k <= 1; k++) {
      const r = runNear(mask, w, y + k, cx);
      if (r) t += Math.min(r[1], clip ? clip[1] : Infinity) - Math.max(r[0], clip ? clip[0] : -Infinity) + 1;
    }
    return (t / 3) * cmPerPx;
  };
  return { width, yAt, span: (f: number) => runNear(mask, w, yAt(f), cx) };
}

const ellipse = (width: number, depth: number) => {
  const a = width / 2, b = depth / 2;
  return Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
};

function scanRange(from: number, to: number, value: (f: number) => number, pick: 'min' | 'max') {
  let bestF = from, best = pick === 'min' ? Infinity : -Infinity;
  for (let f = from; f <= to + 1e-9; f += 0.005) {
    const v = value(f);
    if (pick === 'min' ? v < best : v > best) { best = v; bestF = f; }
  }
  return bestF;
}

/**
 * 가슴 높이의 정면 너비는 양쪽 어깨 점(어깨 관절) 사이를 어깨너비의 5% 만큼 안으로 줄여 자른다.
 * 팔을 살짝 뗀 A자 사진은 겨드랑이 높이에서 팔이 몸통에 붙어 보여, 자르지 않으면 가슴둘레가 최대 40cm 크게 나왔다.
 * (AI Hub 8명: 자르면 A자 ±2.8cm, T자 ±3.0cm — T자는 잘라도 값이 그대로다)
 */
const CHEST_CLIP = -0.05;

export function girthsFrom(front: BodyMeasure, side: SideScan, heightCm: number): Girths | null {
  const fcx = (front.points[LM.lHip].x + front.points[LM.rHip].x) / 2;
  const F = profile(front.mask, front.width, front.height, front.lines.headTop, front.lines.floor, fcx, heightCm);
  const ls = front.points[LM.lShoulder].x, rs = front.points[LM.rShoulder].x;
  const margin = Math.abs(ls - rs) * CHEST_CLIP;
  const FC = profile(front.mask, front.width, front.height, front.lines.headTop, front.lines.floor, fcx, heightCm,
    [Math.min(ls, rs) - margin, Math.max(ls, rs) + margin]);
  const S = profile(side.mask, side.width, side.height, side.top, side.bottom, side.cx, heightCm);

  const waistF = scanRange(0.55, 0.66, F.width, 'min');
  const hipF = scanRange(0.44, 0.54, S.width, 'max');
  const chestF = scanRange(0.66, 0.72, S.width, 'max');
  const rows: Record<GirthKey, { front: number; side: number }> = {
    chestGirth: { front: Math.min(chestF, 0.695), side: chestF },
    waistGirth: { front: waistF, side: waistF },
    hipGirth: { front: hipF, side: hipF },
  };

  const cm = {} as Record<GirthKey, number>;
  const depth = {} as Record<GirthKey, number>;
  const sideSpans = {} as Record<GirthKey, [number, number, number]>;
  for (const k of Object.keys(rows) as GirthKey[]) {
    const wcm = (k === 'chestGirth' ? FC : F).width(rows[k].front), dcm = S.width(rows[k].side);
    if (!(wcm > 0 && dcm > 0)) return null;
    cm[k] = Math.round(ellipse(wcm, dcm) * 10) / 10;
    depth[k] = Math.round(dcm * 10) / 10;
    const sp = S.span(rows[k].side);
    sideSpans[k] = [S.yAt(rows[k].side), sp ? sp[0] : 0, sp ? sp[1] : 0];
  }
  return { cm, depth, sideSpans };
}

/** 같은 성별 한국인 평균 둘레 (키와는 거의 상관이 없어 키 비율이 아닌 cm 평균) */
export const averageGirth = (sex: Sex, key: GirthKey): number => stats.sexes[sex].abs[key].mean;

/**
 * 화면 항목. 같은 성별 평균과 gap 이상 차이 날 때만 '큰 편 · 작은 편'.
 * AI Hub 8명 48칸에서 말이 실제와 다른 칸은 9칸, 모두 '보통 ↔ 큰/작은 편' 한 칸 차이였다(큰 편 ↔ 작은 편으로 뒤집힌 적은 없음).
 */
export const GIRTH_ROWS: { key: GirthKey; label: string; error: string; gap: number }[] = [
  { key: 'chestGirth', label: '가슴둘레', error: '±3cm', gap: 6 },
  { key: 'waistGirth', label: '허리둘레', error: '±4~5cm', gap: 8 },
  { key: 'hipGirth', label: '엉덩이둘레', error: '±4~5cm', gap: 5 },
];

export function girthWord(row: (typeof GIRTH_ROWS)[number], v: number, sex: Sex) {
  const d = v - averageGirth(sex, row.key);
  return d >= row.gap ? '큰 편' : d <= -row.gap ? '작은 편' : '보통';
}
