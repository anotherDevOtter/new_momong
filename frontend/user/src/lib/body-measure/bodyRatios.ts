/**
 * 몸 비율 4개 — 정면 사진의 어깨·가슴·허리·엉덩이 너비를 서로 나눈 값. (2026-12-27)
 *
 * 둘레(sideMeasure)와 재는 자리가 다르다. 둘레는 줄자에 맞춘 높이에서 재고, 비율은 눈에 보이는 몸통 너비를 잰다.
 *   가슴: 허리에서 위로 올라가다 팔이 몸통에 붙는 줄(겨드랑이) 바로 아래까지에서 가장 넓은 줄
 *   허리: 아래 WAIST_AT 안에서 가장 좁은 줄 · 엉덩이: 골반 아래에서 가장 넓은 줄(poseMeasure 가 찾은 것)
 *   어깨: poseMeasure 의 어깨 끝(줄자 어깨사이너비에 맞춘 자리)
 * 같은 사진 안의 픽셀끼리 나누므로 키를 5cm 잘못 적어도 어깨가 0.2cm 안으로만 달라진다.
 *
 * 팔이 몸통 너비에 섞인 줄은 숫자를 내지 않고 까닭을 적어 '측정 보류'로 둔다.
 *
 * 확인: AI Hub 붙는 옷 정면 사진.
 *   사람이 그린 몸 윤곽과 비교(6명, 규칙을 찾을 때 쓴 사람들) — 가슴너비 오차 평균 2.0 → 0.4cm, 허리 굴곡 4.9 → 2.8%p(최대 7.2).
 *   규칙을 찾을 때 쓰지 않은 483명 — 팔을 뗀 사진은 481장에서 네 값이 모두 나오고, 차렷 사진은 483장 모두 하나 이상 보류된다.
 *   이 483명은 너비 실측이 없어 비율이 몇 % 틀리는지는 모른다. 줄자 가슴둘레와의 상관은 둘레용 너비보다 높다(여 0.70 → 0.80 · 남 0.42 → 0.50).
 */

import { LM, runNear, type BodyMeasure, type Pt } from './poseMeasure';

/** 선을 찾는 규칙이나 계산식을 바꾸면 올린다 */
export const RATIO_VERSION = 'ratio-1';

export type RatioPart = 'chest' | 'waist' | 'hip';
export interface RatioLine { y: number; l: number; r: number }
export interface RatioScan {
  lines: Record<RatioPart, RatioLine>;
  /** 믿을 수 없는 줄과 그 까닭 */
  hold: Partial<Record<RatioPart, string>>;
}

export const RATIO_LABEL: Record<RatioPart, string> = { chest: '가슴', waist: '허리', hip: '엉덩이' };
export const RATIO_PARTS: RatioPart[] = ['chest', 'waist', 'hip'];

/**
 * 허리를 찾는 범위 — 바닥에서 키의 몇 배. 둘레의 WAIST_BAND(0.58~0.64)보다 넓다. 둘레 보정은 그 범위에 맞춰져 있어 따로 둔다.
 * 3D 스캔 289명으로 정하고 쓰지 않은 124명으로 채점: 허리 굴곡 오차 평균 1.84 → 1.28%p, 5%p 넘게 틀린 사람 4 → 0명.
 * 실제 사진(윤곽 정답이 있는 6명)에서는 달라지지 않았다 — 남은 오차 2.8%p 는 주로 윤곽에 배경이 섞인 것이다.
 */
const WAIST_AT = [0.56, 0.66] as const;
/** 아랫줄보다 한쪽 끝이 키의 이만큼(약 2.5cm) 튀어 나가면 팔이 붙기 시작한 줄 */
const ARM_JUMP = 0.015;
/** 겨드랑이 바로 아래 이만큼은 살이 접혀 넓게 나오므로 뺀다 */
const PIT_GAP = 0.005;
/** 겨드랑이를 찾는 가장 높은 자리 — 바닥에서 키의 몇 배 */
const PIT_TOP = 0.8;
/**
 * 가슴 선이 이보다 낮으면 팔이 옆구리까지 붙어 진짜 가슴을 못 잰 것 — 바닥에서 키의 몇 배.
 * 차렷 사진에서는 이런 가슴이 평균 4cm 좁게 나왔다. 팔을 뗀 사진 483장 중에는 2장만 걸린다.
 */
const CHEST_LOW = 0.64;
/** 가슴을 제대로 못 찾았을 때 선을 놓아 두는 자리 — 팔을 뗀 483명의 가운데 값 */
const CHEST_GUESS = 0.69;

/** y 줄을 지나는 팔(어깨→팔꿈치→손목→손)의 x */
function armXs(m: BodyMeasure, y: number): number[] {
  return ([[LM.lShoulder, LM.lElbow, LM.lWrist], [LM.rShoulder, LM.rElbow, LM.rWrist]] as const).flatMap(([s, e, w]) => {
    const [a, b, c] = [m.points[s], m.points[e], m.points[w]];
    const hand: Pt = { x: c.x + (c.x - b.x) * 0.6, y: c.y + (c.y - b.y) * 0.6 };
    return ([[a, b], [b, c], [c, hand]] as [Pt, Pt][]).flatMap(([p, q]) => {
      if (p.y === q.y || y < Math.min(p.y, q.y) || y > Math.max(p.y, q.y)) return [];
      return [p.x + ((q.x - p.x) * (y - p.y)) / (q.y - p.y)];
    });
  });
}

/** y 줄의 몸통 양 끝 — 선 높이를 옮겼을 때 끝을 다시 찾는 데도 쓴다 */
export function bodyEnds(m: BodyMeasure, y: number): RatioLine {
  const row = Math.min(m.height - 1, Math.max(0, Math.round(y)));
  const cx = (m.points[LM.lHip].x + m.points[LM.rHip].x) / 2;
  const run = runNear(m.mask, m.width, row, cx);
  return run ? { y: row, l: run[0], r: run[1] } : { y: row, l: cx - 2, r: cx + 2 };
}

/** 위아래 한 줄씩 합친 너비가 가장 좁은 줄 */
function findWaist(m: BodyMeasure): RatioLine {
  const { headTop, floor } = m.lines;
  let best = bodyEnds(m, floor), least = Infinity;
  for (let f = WAIST_AT[0]; f <= WAIST_AT[1] + 1e-9; f += 0.005) {
    const y = Math.round(floor - (floor - headTop) * f);
    const rows = [y - 1, y, y + 1].map((row) => bodyEnds(m, row));
    const sum = rows.reduce((t, r) => t + lineWidth(r), 0);
    if (sum < least) { least = sum; best = rows[1]; }
  }
  return best;
}

function findChest(m: BodyMeasure, from: number): RatioLine | null {
  const { headTop, floor } = m.lines;
  const tall = floor - headTop;
  let prev = bodyEnds(m, from);
  const rows: RatioLine[] = [];
  for (let y = prev.y; y > floor - tall * PIT_TOP; y--) {
    const run = bodyEnds(m, y);
    if (prev.l - run.l > ARM_JUMP * tall || run.r - prev.r > ARM_JUMP * tall) {
      const below = rows.filter((r) => r.y >= y + tall * PIT_GAP);
      return below.length ? below.reduce((a, b) => (b.r - b.l > a.r - a.l ? b : a)) : null;
    }
    rows.push(run);
    prev = run;
  }
  return null;
}

export function scanRatios(m: BodyMeasure): RatioScan {
  const { headTop, floor } = m.lines;
  const at = (f: number) => floor - (floor - headTop) * f;
  const hold: RatioScan['hold'] = {};
  const waist = findWaist(m);
  const hip: RatioLine = m.spans.hip && m.spanY.hip !== null
    ? { y: m.spanY.hip, l: m.spans.hip[0], r: m.spans.hip[1] } : bodyEnds(m, at(0.48));
  if (!m.spans.waist) hold.waist = '허리 윤곽을 찾지 못했어요';
  if (!m.spans.hip) hold.hip = '엉덩이 윤곽을 찾지 못했어요';
  const found = findChest(m, waist.y);
  if (!found) hold.chest = '팔이 몸에 붙어 겨드랑이를 찾지 못했어요';
  else if (found.y > at(CHEST_LOW)) hold.chest = '팔이 옆구리까지 붙어 가슴이 좁게 잡혔어요';
  const lines = { chest: found && !hold.chest ? found : bodyEnds(m, at(CHEST_GUESS)), waist, hip };
  for (const k of RATIO_PARTS) hold[k] ??= armHold(m, k, lines[k]);
  return { lines, hold };
}

/** 그 줄의 몸통 너비에 팔이 섞였으면 까닭 */
function armHold(m: BodyMeasure, k: RatioPart, line: RatioLine): string | undefined {
  return armXs(m, line.y).some((x) => x >= line.l && x <= line.r) ? `팔이 ${RATIO_LABEL[k]} 쪽에 붙어 너비에 섞였어요` : undefined;
}

export type RatioKey = 'shoulderHip' | 'hipChest' | 'waistHip' | 'curve';

export const RATIO_ROWS: { key: RatioKey; label: string; hint: string; parts: RatioPart[] }[] = [
  { key: 'shoulderHip', label: '어깨 ÷ 엉덩이', hint: '1보다 크면 어깨가 더 넓어요', parts: ['hip'] },
  { key: 'hipChest', label: '엉덩이 ÷ 가슴', hint: '1보다 크면 엉덩이가 더 넓어요', parts: ['hip', 'chest'] },
  { key: 'waistHip', label: '허리 ÷ 엉덩이', hint: '작을수록 허리가 엉덩이보다 좁아요', parts: ['waist', 'hip'] },
  { key: 'curve', label: '허리 굴곡', hint: '클수록 허리가 가슴·엉덩이보다 잘록해요', parts: ['waist', 'chest', 'hip'] },
];

/** 너비(단위는 무엇이든 같기만 하면 된다) → 비율 4개. curve 는 % */
export function ratiosOf(w: { shoulder: number } & Record<RatioPart, number>): Record<RatioKey, number> {
  return {
    shoulderHip: w.shoulder / w.hip,
    hipChest: w.hip / w.chest,
    waistHip: w.waist / w.hip,
    curve: (1 - (2 * w.waist) / (w.chest + w.hip)) * 100,
  };
}

export const ratioText = (key: RatioKey, v: number) => (key === 'curve' ? `${v.toFixed(1)}%` : v.toFixed(2));

/** 선의 너비(px) — 양 끝 픽셀을 모두 센다 */
export const lineWidth = (line: RatioLine) => line.r - line.l + 1;

/** 사람이 옮긴 비율 선. set 은 직접 맞춘 끝 — 양 끝을 다 맞춘 선은 팔이 섞였던 줄이라도 그 값을 쓴다 */
export type RatioEdits = Partial<Record<RatioPart, RatioLine & { set: { l?: boolean; r?: boolean } }>>;

export interface RatioResult extends RatioScan {
  /** 너비 px */
  px: { shoulder: number } & Record<RatioPart, number>;
  /** 보류한 줄이 들어간 비율은 null */
  values: Record<RatioKey, number | null>;
}

/** 찾은 선에 사람이 고친 선을 얹어 비율을 낸다. edits 를 비우면 자동으로 잰 값 */
export function measureRatios(m: BodyMeasure, scan: RatioScan, tips: [Pt, Pt] = m.shoulderTips, edits: RatioEdits = {}): RatioResult {
  const lines = { ...scan.lines };
  const hold = { ...scan.hold };
  for (const k of RATIO_PARTS) {
    const e = edits[k];
    if (!e) continue;
    lines[k] = { y: e.y, l: e.l, r: e.r };
    // 한쪽 끝만 맞추면 반대쪽에 팔이 남아 있을 수 있다 → 보류는 양 끝을 다 맞춰야 풀린다
    if (e.set.l && e.set.r) hold[k] = undefined;
    else hold[k] = armHold(m, k, lines[k]) ?? (k === 'chest' ? scan.hold.chest : undefined);
  }
  const px = {
    shoulder: Math.hypot(tips[0].x - tips[1].x, tips[0].y - tips[1].y),
    chest: lineWidth(lines.chest), waist: lineWidth(lines.waist), hip: lineWidth(lines.hip),
  };
  const all = ratiosOf(px);
  const values = Object.fromEntries(RATIO_ROWS.map((r) => [r.key, r.parts.some((p) => hold[p]) ? null : all[r.key]])) as RatioResult['values'];
  return { lines, hold, px, values };
}
