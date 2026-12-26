'use client';

/**
 * 옆모습 사진 한 장 + 정면 측정(BodyMeasure)으로 가슴·허리·엉덩이 둘레를 어림한다. (2026-12-23)
 *
 * 정면 사진은 너비, 옆모습 사진은 앞뒤 두께를 준다. 그 높이의 몸 단면을 타원으로 보고 둘레를 구한다
 * (라마누잔 타원 둘레 공식). 사진이 크게 재는 만큼은 GIRTH_OVER 에서 빼고, 여자 엉덩이는 HIP_PULL_F 로 평균 쪽으로 당긴다.
 *
 * 확인: AI Hub 실측 남녀 8명(정면 A자 사진 + 옆모습 A자 사진 한 장, 왼쪽·오른쪽 옆 각각). 사진 둘레와 줄자 둘레 차이는
 *   가슴 ±2.8cm · 허리 ±4.5cm · 엉덩이 ±4.4cm. 같은 성별 사람끼리 차이(±5~8cm)보다 작다.
 *   (옆모습을 왼쪽·오른쪽 두 장 평균하면 엉덩이가 ±2.4cm 까지 줄었다 — 한 장은 몸이 살짝 돌아가면 흔들린다)
 * 높이는 '바닥에서 키의 몇 %' 로 잡는다(사진마다 키가 같게 나오도록 머리 꼭대기~발바닥을 1로 본다).
 *   허리   키의 58~64% 중 정면 너비가 가장 좁은 높이
 *   엉덩이 키의 48%
 *   가슴   키의 69.5% (정면 너비는 어깨 점 안쪽으로 자름)
 * 가슴·엉덩이는 옆 두께가 가장 두꺼운 높이를 찾았으나, 배·팔·겨드랑이에 끌려 올라가 고객이 직접 옮긴 자리로 바꿨다. (2026-12-26)
 *   AI Hub 여자 194명 · 남자 288명, 옆모습 한 장일 때 줄자와 평균 차이(보정은 반씩 나눠 엇갈려 확인):
 *   여자 가슴 2.7 → 2.1 · 허리 2.8 → 2.4 · 엉덩이 2.9 → 2.1cm, 남자 가슴 2.8 → 2.5 · 허리 2.6 → 2.5 · 엉덩이 3.4 → 2.4cm.
 */

import { detectPose, headTopFrom, LM, runNear, WAIST_BAND, type BodyMeasure, type Sex } from './poseMeasure';
import { averageBody, type AgeBand } from './ageAverage';

export type GirthKey = 'chestGirth' | 'waistGirth' | 'hipGirth';

export type Facing = 'left' | 'right';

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
  /** 사진 속 사람이 바라보는 쪽 — 왼쪽·오른쪽 옆모습을 구분한다 */
  facing: Facing;
}

export interface Girths {
  cm: Record<GirthKey, number>;
  /** 앞뒤 두께 cm */
  depth: Record<GirthKey, number>;
  /** 정면 너비 cm (가슴은 팔을 뺀 너비) */
  width: Record<GirthKey, number>;
  /** 옆모습 사진에서 두께를 잰 줄 [y, 앞 x, 뒤 x] — 그림용 */
  sideSpans: Record<GirthKey, [number, number, number]>;
  /** 정면 사진에서 너비를 잰 줄 [y, 왼 x, 오른 x] — 그림용 */
  frontSpans: Record<GirthKey, [number, number, number]>;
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
  const tall = bottom - top;
  const head = runNear(mask, w, top + tall * 0.07, ((lm[LM.lEar].x + lm[LM.rEar].x) / 2) * w);
  if (head) top = headTopFrom(mask, w, (head[0] + head[1]) / 2, top, top + tall * 0.1, tall * 0.065);
  return { width: w, height: h, mask, top, bottom, cx: ((lm[LM.lHip].x + lm[LM.rHip].x) / 2) * w, facing: lm[LM.nose].x < (lm[LM.lEar].x + lm[LM.rEar].x) / 2 ? 'left' : 'right' };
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

/** 팔을 빼는 범위(바닥에서 키의 몇 배) — 가슴은 진짜 가슴까지 깎일 때가 있어 뺐다 */
const ARM_ROWS = [0.4, 0.8] as const;
const ARM_BELOW = 0.67;

/**
 * 옆모습에서 팔이 몸 앞(뒤)으로 나와 허리·엉덩이 두께에 섞이는 것을 뺀다. (2026-12-26)
 * 몸통에 붙은 팔은 윤곽이 바깥으로 비스듬히 나가다 팔이 몸에서 떨어지는 줄에서 갑자기 안으로 끊긴다.
 * 그 끊긴 자리와, 위쪽에서 바깥으로 나가기 시작한 자리를 곧게 이어 몸통 가장자리로 본다.
 * AI Hub 여자 54명(옆모습 108장)에서 허리가 달라진 것은 팔이 실제로 섞인 사진뿐이었다.
 */
function torsoEdge(edge: number[], out: 1 | -1, tall: number): number[] {
  const o = edge.map((x) => x * out);
  let from = 0;
  for (let i = 0; i < o.length - 3; i++) {
    if (!(o[i] - o[i + 2] > 0.02 * tall)) continue;
    const end = i + 3;
    let m = i, found = false;
    for (let j = i - 1; j >= from && i - j < 0.16 * tall; j--) {
      if (o[j] < o[m]) m = j;
      // 다시 바깥으로 나가면 그 사이가 팔이 시작된 자리. 바로 위에서 다른 팔이 끊겼으면 거기부터 시작한다
      if (o[i] - o[m] > 0.015 * tall && (o[j] > o[m] + 0.003 * tall || (from > 0 && j === from))) { found = true; break; }
    }
    if (found) for (let y = m; y < end; y++) o[y] = Math.min(o[y], o[m] + ((o[end] - o[m]) * (y - m)) / (end - m));
    from = end;
    i = end - 1;
  }
  return o.map((x) => x * out);
}

/** 옆모습 몸통 [왼 x, 오른 x] — 높이 f(바닥에서 키의 몇 배) */
function sideTorso(side: SideScan) {
  const { mask, width, top, bottom, cx } = side;
  const tall = bottom - top;
  const y0 = Math.round(bottom - tall * ARM_ROWS[1]), y1 = Math.round(bottom - tall * ARM_ROWS[0]);
  const left: number[] = [], right: number[] = [];
  for (let y = y0; y <= y1; y++) {
    const r = runNear(mask, width, y, cx) ?? [cx, cx];
    left.push(r[0]);
    right.push(r[1]);
  }
  const l = torsoEdge(left, -1, tall), r = torsoEdge(right, 1, tall);
  return (f: number): [number, number] | null => {
    const i = Math.round(bottom - tall * f) - y0;
    return f >= ARM_BELOW || i < 0 || i >= l.length ? null : [l[i], r[i]];
  };
}

const ellipse = (width: number, depth: number) => {
  const a = width / 2, b = depth / 2;
  return Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
};

/** 가슴·엉덩이를 재는 높이 — 바닥에서 키의 몇 배 (맨 위 설명) */
const CHEST_AT = 0.695;
const HIP_AT = 0.48;

/** 허리 범위에서 정면 너비가 가장 좁은 높이 */
function narrowest(width: (f: number) => number) {
  let bestF: number = WAIST_BAND[0], best = Infinity;
  for (let f = WAIST_BAND[0]; f <= WAIST_BAND[1] + 1e-9; f += 0.005) {
    const v = width(f);
    if (v < best) { best = v; bestF = f; }
  }
  return bestF;
}

/**
 * 가슴 높이의 정면 너비는 양쪽 어깨 점(어깨 관절) 사이를 어깨너비의 5% 만큼 안으로 줄여 자른다.
 * 팔을 살짝 뗀 A자 사진은 겨드랑이 높이에서 팔이 몸통에 붙어 보여, 자르지 않으면 가슴둘레가 최대 40cm 크게 나왔다.
 * (AI Hub 8명: 자르면 A자 ±2.8cm, T자 ±3.0cm — T자는 잘라도 값이 그대로다)
 */
const CHEST_CLIP = -0.05;

/**
 * 사진 둘레가 줄자보다 크게 나오는 만큼(cm) — 둘레에서 뺀다(음수면 더한다). 너비·두께(입체감)는 그대로 둔다. (2026-12-26)
 * AI Hub 사진(붙는 옷 A자 정면 + 옆모습 한 장) 여자 194명 · 남자 288명의 가운데 값:
 *   여자 가슴 -1.1 · 허리 +4.8, 남자 가슴 -0.8 · 허리 +4.7(20~30대 +3.5) · 엉덩이 +3.2(20~30대 +2.6).
 */
const GIRTH_OVER: Record<Sex, Record<GirthKey, number>> = {
  F: { chestGirth: -1, waistGirth: 5, hipGirth: 0 },
  M: { chestGirth: -1, waistGirth: 4, hipGirth: 3 },
};

/**
 * 여자 엉덩이둘레는 사진에서 큰 값은 더 크게, 작은 값은 더 작게 나온다. 똑같이 빼서는 고칠 수 없어
 * 가운데 값과의 차이를 줄인다. AI Hub 여자 194명에 맞춘 값으로, 평균 차이 2.1cm · 20~30대 치우침 +0.1cm. (2026-12-26)
 */
const HIP_PULL_F = { center: 89, keep: 0.7 };

function correctGirth(k: GirthKey, raw: number, sex: Sex) {
  if (sex === 'F' && k === 'hipGirth') return HIP_PULL_F.center + (raw - HIP_PULL_F.center) * HIP_PULL_F.keep;
  return raw - GIRTH_OVER[sex][k];
}

/** 옆모습 선의 양 끝 [왼 x, 오른 x] — 사람이 옮긴 것만 */
export type SideEnds = Partial<Record<GirthKey, [number, number]>>;

/**
 * at — 사람이 고친 높이(바닥에서 키의 몇 배). 있으면 자동으로 찾지 않고 정면·옆 모두 그 높이에서 잰다
 * ends — 사람이 옮긴 옆모습 선의 양 끝. 있으면 그 사이를 두께로 쓴다
 */
export function girthsFrom(front: BodyMeasure, side: SideScan, heightCm: number, sex: Sex, at: Partial<Record<GirthKey, number>> = {}, ends: SideEnds = {}): Girths | null {
  const fcx = (front.points[LM.lHip].x + front.points[LM.rHip].x) / 2;
  const F = profile(front.mask, front.width, front.height, front.lines.headTop, front.lines.floor, fcx, heightCm);
  const ls = front.points[LM.lShoulder].x, rs = front.points[LM.rShoulder].x;
  const margin = Math.abs(ls - rs) * CHEST_CLIP;
  const clip: [number, number] = [Math.min(ls, rs) - margin, Math.max(ls, rs) + margin];
  const FC = profile(front.mask, front.width, front.height, front.lines.headTop, front.lines.floor, fcx, heightCm, clip);
  const S = profile(side.mask, side.width, side.height, side.top, side.bottom, side.cx, heightCm);

  const torso = sideTorso(side);
  const sideCm = heightCm / (side.bottom - side.top);

  const rows: Record<GirthKey, number> = {
    chestGirth: at.chestGirth ?? CHEST_AT,
    waistGirth: at.waistGirth ?? narrowest(F.width),
    hipGirth: at.hipGirth ?? HIP_AT,
  };

  const cm = {} as Record<GirthKey, number>;
  const depth = {} as Record<GirthKey, number>;
  const width = {} as Record<GirthKey, number>;
  const sideSpans = {} as Record<GirthKey, [number, number, number]>;
  const frontSpans = {} as Record<GirthKey, [number, number, number]>;
  for (const k of Object.keys(rows) as GirthKey[]) {
    const wcm = (k === 'chestGirth' ? FC : F).width(rows[k]), full = S.span(rows[k]), body = torso(rows[k]);
    // 팔이 섞이지 않았으면 전처럼 위아래 한 줄씩 평균한 폭을 쓴다
    const cutArm = !!full && !!body && body[1] - body[0] < full[1] - full[0] - 1;
    const sp = ends[k] ?? (cutArm ? body : full);
    const dcm = sp && (ends[k] || cutArm) ? (sp[1] - sp[0] + 1) * sideCm : S.width(rows[k]);
    if (!(wcm > 0 && dcm > 0)) return null;
    cm[k] = Math.round(correctGirth(k, ellipse(wcm, dcm), sex) * 10) / 10;
    depth[k] = Math.round(dcm * 10) / 10;
    width[k] = Math.round(wcm * 10) / 10;
    sideSpans[k] = [S.yAt(rows[k]), sp ? sp[0] : 0, sp ? sp[1] : 0];
    const fp = F.span(rows[k]) ?? [0, 0];
    frontSpans[k] = [F.yAt(rows[k]), ...(k === 'chestGirth' ? [Math.max(fp[0], clip[0]), Math.min(fp[1], clip[1])] as const : fp)];
  }
  return { cm, depth, width, sideSpans, frontSpans };
}

/** 왼쪽·오른쪽 옆모습 값을 평균낸다. 한 장이면 그대로 */
export function averageGirths(list: Girths[]): Pick<Girths, 'cm' | 'depth' | 'width'> | null {
  if (!list.length) return null;
  const avg = (part: 'cm' | 'depth' | 'width') => {
    const out = {} as Record<GirthKey, number>;
    for (const k of Object.keys(list[0][part]) as GirthKey[]) {
      out[k] = Math.round((list.reduce((t, g) => t + g[part][k], 0) / list.length) * 10) / 10;
    }
    return out;
  };
  return { cm: avg('cm'), depth: avg('depth'), width: avg('width') };
}

/**
 * 몸통 입체감 — 정면 너비를 100으로 봤을 때 앞뒤 두께.
 *
 * 근거: 골격진단 연구에서 두께를 진단 항목으로 다룬다.
 *   박선미·정은영(2024, KCI ART003098459, 초록만 확인) 신체 두께 /
 *   開·秋岡(2022, 정보처리학회) 갈비뼈 아래 두께·너비 — 카메라로 재지 않고 사람이 확인한 항목 /
 *   原井·井村(2023, 인터랙션) 진단사가 가슴판 두께를 만져 본다고 소개 — 두께를 숫자로 재지는 않았다.
 * 타입을 나누는 경계값은 어느 연구에도 공개돼 있지 않다 → 숫자만 보여 주고 타입은 말하지 않는다.
 *
 * 확인(2026-12-23): AI Hub 남녀 8명이 옷을 갈아입으며 다시 찍은 A자 사진(정면 + 왼쪽·오른쪽 옆, 배꼽 높이 카메라).
 *   줄자로 잰 두께가 자료에 없어 '맞는 값인지'는 확인하지 못했고, '다시 찍어도 같은지'만 봤다.
 *   - 붙는 옷 두 번(6명), 양쪽 평균: 차이가 가슴 2 이하 · 허리 4 이하. 사람끼리는 가슴 71~90 · 허리 72~94.
 *   - 한쪽만: 같은 사람의 왼쪽·오른쪽 가슴 값이 17까지 벌어졌다 → 양쪽 평균을 쓴다.
 *   - 일반 옷: 가슴이 대개 10 안팎, 맨투맨은 38까지 크게 나왔다 → 붙는 옷 안내.
 *   - 엉덩이 비율, 목 길이·굵기, 어깨선 기울기는 다시 찍으면 값이 달라져 넣지 않았다.
 */
export const THICKNESS_ROWS: { key: GirthKey; label: string }[] = [
  { key: 'chestGirth', label: '가슴' },
  { key: 'waistGirth', label: '허리(갈비뼈 아래)' },
];

export const thicknessPer100 = (g: Pick<Girths, 'depth' | 'width'>, key: GirthKey) =>
  Math.round((g.depth[key] / g.width[key]) * 100);

/**
 * 화면 항목. 같은 성별·나이대 평균과 gap 이상 차이 날 때만 '큰 편 · 작은 편'.
 * AI Hub 8명 48칸에서 말이 실제와 다른 칸은 9칸, 모두 '보통 ↔ 큰/작은 편' 한 칸 차이였다(큰 편 ↔ 작은 편으로 뒤집힌 적은 없음).
 */
export const GIRTH_ROWS: { key: GirthKey; label: string; error: string; gap: number }[] = [
  { key: 'chestGirth', label: '가슴둘레', error: '±3cm', gap: 6 },
  { key: 'waistGirth', label: '허리둘레', error: '±4~5cm', gap: 8 },
  { key: 'hipGirth', label: '엉덩이둘레', error: '±4~5cm', gap: 5 },
];

export function girthWord(row: (typeof GIRTH_ROWS)[number], v: number, sex: Sex, band: AgeBand) {
  const d = v - averageBody(sex, band)[row.key];
  return d >= row.gap ? '큰 편' : d <= -row.gap ? '작은 편' : '보통';
}
