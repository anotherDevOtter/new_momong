'use client';

/**
 * 전신 사진 한 장에서 몸의 점(33개)과 몸 윤곽(마스크)을 찾아 길이·너비를 잰다. (시험용, 2026-12-22)
 *
 * - 점과 윤곽은 얼굴 분석과 같은 MediaPipe(브라우저 실행)로 찾는다. 사진은 서버로 가지 않는다.
 * - 사진에는 cm 가 없으므로 고객이 입력한 키를 '머리 꼭대기 ~ 발바닥' 픽셀 길이에 맞춰 cm 로 바꾼다.
 * - '같은 키 평균'은 한국인 1,000명의 키 대비 비율 평균 × 입력한 키로 구한다. 순위는 보여 주지 않는다(MEASURE_ROWS 설명).
 *
 * 정면 · 몸에 붙는 옷 · 팔을 몸에서 살짝 뗀 A자 자세 · 다리를 살짝 벌린 사진을 전제로 한다.
 * 정확도: AI Hub 검증 사진(실측이 있는 여성 4명 × 카메라 4대 × 자세 2개 × 옷 2벌 = 64장)으로 맞추고,
 *   남성 4명(64장)으로 같은 보정이 맞는지 확인했다.
 *   카메라 높이에 따라 다리 쪽 값이 ±5cm 까지 흔들린다 — 휴대폰을 배꼽 높이에 두고 찍는 것을 전제로 한다.
 */

import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import { silenceMediapipeInfoLog } from '@/lib/mediapipeLog';
import stats from './koreanBodyStats.json';

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/1/pose_landmarker_heavy.task';

/** 너무 큰 사진은 줄여서 돌린다 — 마스크가 사진 크기만큼 커져 느려진다 */
const MAX_SIDE = 1280;

/**
 * 길이 선의 자리 — 골반 점·무릎 점 높이의 몇 배. 고객이 사진에서 직접 옮긴 자리에 맞췄다. (2026-12-26)
 * 허벅지 안쪽이 붙으면 윤곽으로는 가랑이를 못 찾고(평균 10cm 낮게 나옴) 엉덩이의 가장 넓은 줄도 ±7cm 흔들려 점에서 비율로 잡는다.
 */
const LINE_AT = { hip: 0.98, crotch: 0.8865, knee: 0.975 };
/**
 * 사진에서 보이는 엉덩이·가랑이 자리는 줄자로 잰 높이보다 3cm 쯤 낮다 → cm 로 바꿀 때 곱해 줄자에 맞춘다.
 * AI Hub 정면 A자 사진(여자 194명 · 남자 288명)의 줄자 높이와 평균 차이:
 *   엉덩이 여 2.3 → 1.4 · 남 3.1 → 1.6cm, 가랑이 여 2.5 → 1.4 · 남 3.0 → 1.6cm, 무릎 여 1.3 → 1.1cm(남자는 비슷).
 */
const LINE_TO_TAPE: Partial<Record<LineKey, number>> = { hip: 1.041, crotch: 1.049 };
/** 허리를 찾는 범위 — 바닥에서 키의 몇 배. 이 안에서 정면 너비가 가장 좁은 줄 (줄자 허리높이와 평균 차이 여 2.7 → 2.2 · 남 4.0 → 2.4cm) */
export const WAIST_BAND = [0.58, 0.64] as const;

/**
 * 어깨 점은 관절 자리라 줄자로 재는 어깨 끝과 다르다 → 어깨사이너비 = 관절 사이 × joint + 키 × height + base (cm). (2026-12-27)
 * AI Hub 정면 A자 사진 338명으로 맞추고, 맞출 때 쓰지 않은 145명으로 채점했다(전에는 관절 사이에 여 0.7 · 남 3cm 를 더했다):
 *   평균 차이 여자 58명 1.24 → 0.85cm, 남자 87명 1.37 → 1.23cm.
 * 몸 윤곽 끝까지 재면 팔이 섞여 11~15cm 크게 나와 쓰지 않는다.
 */
const SHOULDER_FIT: Record<Sex, { joint: number; height: number; base: number }> = {
  F: { joint: 0.475, height: 0.0952, base: 2.7 },
  M: { joint: 0.646, height: 0.1205, base: -4.9 },
};

// MediaPipe 포즈 점 번호
export const LM = {
  nose: 0,
  lEar: 7, rEar: 8,
  lShoulder: 11, rShoulder: 12,
  lElbow: 13, rElbow: 14,
  lWrist: 15, rWrist: 16,
  lHip: 23, rHip: 24,
  lKnee: 25, rKnee: 26,
  lAnkle: 27, rAnkle: 28,
  lHeel: 29, rHeel: 30,
  lFoot: 31, rFoot: 32,
} as const;

/** 뼈대 그림용 연결선 */
export const POSE_LINKS: [number, number][] = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [24, 26], [26, 28],
  [27, 29], [29, 31], [27, 31], [28, 30], [30, 32], [28, 32],
];

export type Sex = 'F' | 'M';

/** 기준표와 비교하는 항목 (koreanBodyStats.json 의 키) */
export type CompareKey = 'shoulderWidth' | 'waistHeight' | 'hipHeight' | 'crotchHeight' | 'kneeHeight';

export interface Pt { x: number; y: number }

export interface BodyMeasure {
  /** 분석에 쓴 (줄인) 사진 크기 — 아래 좌표는 모두 이 크기 기준 픽셀 */
  width: number;
  height: number;
  points: (Pt & { v: number })[];
  /** 어깨너비를 잰 양 끝 — 관절에서 어깨 끝으로 옮기고 어깨 맨 위로 올린 자리. 순서는 points 의 왼·오른 어깨와 같다 */
  shoulderTips: [Pt, Pt];
  /** 어깨 관절 사이와 앱이 처음 잡은 어깨 끝 사이(px) — 관절 값에 맞춘 실루엣 계산(shape2d)에 쓴다 */
  shoulderPx: { joint: number; auto: number };
  /**
   * 눈에 보이는 머리 끝이 lines.headTop 보다 얼마나 위인지(px). 머리는 둥글어 headTop(어깨 관절 너비의 35% 폭인 줄)은 늘 머리 끝보다 조금 낮다.
   * headTop 은 키를 맞추는 기준이고 모든 보정이 그 줄에 맞춰져 있어 옮기지 않는다. 그림과 얼굴 길이에만 이 값을 더한다.
   */
  crownUp: number;
  /** 0~1 사람일 확률. width*height */
  mask: Float32Array;
  lines: {
    headTop: number;
    floor: number;
    shoulder: number;
    waist: number | null;
    hip: number | null;
    crotch: number;
    knee: number;
  };
  /** 너비 선분 [왼쪽 x, 오른쪽 x] */
  spans: {
    shoulderOuter: [number, number] | null;
    waist: [number, number] | null;
    hip: [number, number] | null;
  };
  /** 어깨 바깥·엉덩이 너비를 잰 줄의 y (허리는 lines.waist 와 같다) */
  spanY: { shoulderOuter: number; hip: number | null };
  /** cm */
  cm: {
    shoulderWidth: number;
    shoulderOuter: number | null;
    waistWidth: number | null;
    hipWidth: number | null;
    waistHeight: number | null;
    hipHeight: number;
    crotchHeight: number;
    kneeHeight: number;
  };
  warnings: string[];
}

let pose: PoseLandmarker | null = null;
let loading: Promise<void> | null = null;

async function loadPose() {
  if (loading) return loading;
  silenceMediapipeInfoLog();
  loading = (async () => {
    const { FilesetResolver, PoseLandmarker: Cls } = await import('@mediapipe/tasks-vision');
    const vision = await FilesetResolver.forVisionTasks(WASM_URL);
    pose = await Cls.createFromOptions(vision, {
      // 얼굴 분석과 같은 이유로 CPU — GPU 는 환경에 따라 결과가 비어 돌아온다
      baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' },
      runningMode: 'IMAGE',
      numPoses: 1,
      outputSegmentationMasks: true,
    });
  })();
  loading.catch(() => { loading = null; });
  return loading;
}

/** 사진을 분석 크기로 줄인 캔버스 */
export function toCanvas(img: HTMLImageElement): HTMLCanvasElement {
  const s = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  // 가로·세로를 4의 배수로 — 홀수 폭(예: 853px)이면 MediaPipe 가 마스크를 꺼내다 멈춘다
  // ("Check failed: 1 == ChannelSize()"). AI Hub 검증 사진에서 실제로 났다.
  c.width = Math.max(4, Math.floor((img.naturalWidth * s) / 4) * 4);
  c.height = Math.max(4, Math.floor((img.naturalHeight * s) / 4) * 4);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/** 몸의 점(0~1 좌표)과 몸 윤곽 마스크. 사람을 못 찾으면 null — 옆모습 측정(sideMeasure)도 같이 쓴다 */
export async function detectPose(canvas: HTMLCanvasElement) {
  await loadPose();
  if (!pose) return null;
  const res = pose.detect(canvas);
  try {
    const lm = res.landmarks[0];
    const m = res.segmentationMasks?.[0];
    if (!lm || !m) return null;
    return { lm, mask: m.getAsFloat32Array().slice(), w: m.width, h: m.height };
  } finally {
    res.close();
  }
}

export async function measureBody(canvas: HTMLCanvasElement, heightCm: number, sex: Sex): Promise<BodyMeasure | null> {
  const d = await detectPose(canvas);
  return d && analyze(d.lm, d.mask, d.w, d.h, heightCm, sex);
}

/** y 줄에서 cx 를 품은(없으면 가장 가까운) 사람 구간 [왼, 오] */
export function runNear(mask: Float32Array, w: number, y: number, cx: number): [number, number] | null {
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

/**
 * 머리끝 — from 부터 내려가며 머리 폭이 need 를 넘는 첫 줄.
 * 사람이 처음 나오는 줄을 쓰면 삐친 머리카락이나 머리 뒤 물건에 걸려 2~3cm 위로 잡혔다(AI Hub 482명 가운데 값 2.5cm).
 */
export function headTopFrom(mask: Float32Array, w: number, x: number, from: number, to: number, need: number) {
  for (let y = Math.round(from); y < to; y++) {
    const r = runNear(mask, w, y, x);
    if (r && r[1] - r[0] + 1 >= need) return y;
  }
  return from;
}

/**
 * 머리 끝을 보는 폭 — 어깨 관절 너비의 몇 배. 묶은 머리나 삐친 머리보다는 넓고 정수리에는 가까운 폭이다. (2026-12-27)
 * AI Hub 30명 사진에서 눈으로 읽은 머리 끝에 맞추고 다른 30명으로 채점: 차이 평균 약 1.3 → 0.5cm.
 */
const CROWN_WIDTH = 0.2;

export const tipWidth = ([a, b]: [Pt, Pt]) => Math.hypot(a.x - b.x, a.y - b.y);

function analyze(
  lm: { x: number; y: number; visibility?: number }[],
  mask: Float32Array,
  w: number,
  h: number,
  heightCm: number,
  sex: Sex,
): BodyMeasure {
  const warnings: string[] = [];
  const P = (i: number) => ({ x: lm[i].x * w, y: lm[i].y * h, v: lm[i].visibility ?? 1 });
  const on = (x: number, y: number) => {
    const xi = Math.round(x), yi = Math.round(y);
    return xi >= 0 && yi >= 0 && xi < w && yi < h && mask[yi * w + xi] > 0.5;
  };
  /** y 줄에서 x 를 포함하는 사람 구간 [왼, 오] */
  const runAt = (y: number, x: number): [number, number] | null => {
    if (!on(x, y)) return null;
    let l = Math.round(x), r = Math.round(x);
    while (l > 0 && on(l - 1, y)) l--;
    while (r < w - 1 && on(r + 1, y)) r++;
    return [l, r];
  };

  const points = lm.map((_, i) => P(i));
  const ls = P(LM.lShoulder), rs = P(LM.rShoulder);
  const lh = P(LM.lHip), rh = P(LM.rHip);
  const lk = P(LM.lKnee), rk = P(LM.rKnee);
  const cx = (lh.x + rh.x) / 2;
  const shoulderY = (ls.y + rs.y) / 2;
  const hipLmY = (lh.y + rh.y) / 2;
  const kneeY = (lk.y + rk.y) / 2;
  const shoulderPx = Math.hypot(ls.x - rs.x, ls.y - rs.y);

  const key = [LM.lShoulder, LM.rShoulder, LM.lHip, LM.rHip, LM.lKnee, LM.rKnee, LM.lAnkle, LM.rAnkle];
  if (key.some((i) => points[i].v < 0.5)) warnings.push('몸 일부가 잘 안 보여요. 머리부터 발끝까지 다 나오게 찍어 주세요');

  // 머리 꼭대기: 코 위쪽 띠에서 사람이 처음 나오는 줄
  const nose = P(LM.nose);
  const band = Math.max(4, shoulderPx * 0.3);
  let headTop = nose.y;
  for (let y = 0; y < nose.y; y++) {
    let hit = false;
    for (let x = nose.x - band; x <= nose.x + band; x += 2) if (on(x, y)) { hit = true; break; }
    if (hit) { headTop = y; break; }
  }
  const firstRow = headTop;
  headTop = headTopFrom(mask, w, nose.x, firstRow, nose.y, shoulderPx * 0.35);
  const crownUp = headTop - headTopFrom(mask, w, nose.x, firstRow, headTop, shoulderPx * CROWN_WIDTH);
  if (firstRow <= 1) warnings.push('머리가 사진 위쪽에 붙어 있어요. 머리 위로 여백을 두고 찍어 주세요');

  // 발바닥: 발목 아래에서 사람이 마지막으로 나오는 줄 (양발 중 더 아래)
  let floor = Math.max(P(LM.lHeel).y, P(LM.rHeel).y, P(LM.lFoot).y, P(LM.rFoot).y);
  for (const a of [P(LM.lAnkle), P(LM.rAnkle)]) {
    for (let y = Math.round(a.y); y < h; y++) {
      let hit = false;
      for (let x = a.x - band; x <= a.x + band; x += 2) if (on(x, y)) { hit = true; break; }
      if (hit) floor = Math.max(floor, y); else if (y > a.y + band) break;
    }
  }
  if (floor >= h - 2) warnings.push('발이 사진 아래쪽에 붙어 있어요. 발 아래로 여백을 두고 찍어 주세요');

  const cmPerPx = heightCm / (floor - headTop);
  const toCm = (px: number) => Math.round(px * cmPerPx * 10) / 10;

  // 어깨 끝: 관절을 잇는 선을 줄자 어깨너비에 맞게 늘이거나 줄이고, 그 위 몸 윤곽(어깨 맨 위)까지 똑같이 올린다.
  // 풀어 내린 머리가 어깨를 덮으면 윤곽이 머리까지 이어지므로 너무 높으면 버리고, 양쪽 중 낮은 쪽에 맞춘다
  const fit = SHOULDER_FIT[sex];
  const tipPx = shoulderPx * fit.joint + (heightCm * fit.height + fit.base) / cmPerPx;
  const out = (tipPx / shoulderPx - 1) / 2;
  const tips = [[ls, rs], [rs, ls]].map(([a, b]) => ({ x: a.x + (a.x - b.x) * out, y: a.y + (a.y - b.y) * out }));
  const rises = tips.flatMap((t) => {
    let up = 0;
    while (up < shoulderPx * 0.25 && on(t.x, t.y - up)) up++;
    return up > 0 && up < shoulderPx * 0.25 ? [up] : [];
  });
  const rise = rises.length ? Math.min(...rises) : shoulderPx * 0.12;
  const shoulderTips: [Pt, Pt] = [{ x: tips[0].x, y: tips[0].y - rise }, { x: tips[1].x, y: tips[1].y - rise }];

  // 어깨 바깥 너비(눈에 보이는 어깨, 팔 윗부분 포함) — 실루엣 판단용
  const torso = hipLmY - shoulderY;
  const shoulderOuterY = shoulderY + torso * 0.08;
  const shoulderOuter = runAt(shoulderOuterY, cx);

  // 허리: 정해 둔 높이 안에서 몸통이 가장 좁은 줄
  let waist: [number, number] | null = null;
  let waistY: number | null = null;
  // 둘레(sideMeasure)와 같은 자리가 되게 아래에서부터 키의 0.5% 씩, 위아래 한 줄씩 평균한 너비로 찾는다
  let narrowest = Infinity;
  for (let f = WAIST_BAND[0]; f <= WAIST_BAND[1] + 1e-9; f += 0.005) {
    const y = Math.round(floor - (floor - headTop) * f);
    const rows = [y - 1, y, y + 1].map((row) => runNear(mask, w, row, cx));
    const sum = rows.reduce((t, r) => t + (r ? r[1] - r[0] + 1 : Infinity), 0);
    if (sum < narrowest) { narrowest = sum; waist = rows[1]; waistY = y; }
  }

  // 샅(가랑이)·엉덩이 높이: 골반 점 높이 × 실측 비율 (위 상수 설명)
  const hipJointPx = floor - hipLmY;
  const crotchY = floor - hipJointPx * LINE_AT.crotch;
  const kneeLineY = floor - (floor - kneeY) * LINE_AT.knee;
  const hipLineY = floor - hipJointPx * LINE_AT.hip;

  // 엉덩이 너비: 골반 점 조금 위 ~ 허벅지 위쪽 사이에서 가장 넓은 줄
  let hip: [number, number] | null = null;
  let hipY: number | null = null;
  const hipEnd = hipLmY + (kneeY - hipLmY) * 0.3;
  for (let y = hipLmY - torso * 0.1; y < hipEnd; y++) {
    const r = runAt(y, cx);
    if (r && (!hip || r[1] - r[0] > hip[1] - hip[0])) { hip = r; hipY = y; }
  }

  // 팔이 몸통에 붙으면 허리·엉덩이 너비에 팔이 섞인다
  const elbows = [P(LM.lElbow), P(LM.rElbow), P(LM.lWrist), P(LM.rWrist)];
  const touches = (span: [number, number] | null, y: number | null) =>
    span && y !== null && elbows.some((e) => Math.abs(e.y - y) < torso * 0.25 && e.x > span[0] && e.x < span[1]);
  if (touches(waist, waistY) || touches(hip, hipY)) {
    warnings.push('팔이 몸에 붙어 허리·엉덩이 너비가 넓게 나왔을 수 있어요. 팔을 몸에서 살짝 떼고 찍어 주세요');
  }

  if (Math.abs(ls.y - rs.y) > shoulderPx * 0.12) warnings.push('어깨가 기울어 있어요. 정면으로 똑바로 서서 찍어 주세요');

  const width = (s: [number, number] | null) => (s ? toCm(s[1] - s[0]) : null);
  const above = (y: number | null) => (y === null ? null : toCm(floor - y));

  return {
    width: w,
    height: h,
    points,
    shoulderTips,
    shoulderPx: { joint: shoulderPx, auto: tipPx },
    crownUp,
    mask,
    lines: { headTop, floor, shoulder: shoulderY, waist: waistY, hip: hipLineY, crotch: crotchY, knee: kneeLineY },
    spans: { shoulderOuter, waist, hip },
    spanY: { shoulderOuter: shoulderOuterY, hip: hipY },
    cm: {
      shoulderWidth: toCm(tipWidth(shoulderTips)),
      shoulderOuter: width(shoulderOuter),
      waistWidth: width(waist),
      hipWidth: width(hip),
      waistHeight: above(waistY),
      hipHeight: lineCm('hip', (floor - hipLineY) * cmPerPx),
      crotchHeight: lineCm('crotch', (floor - crotchY) * cmPerPx),
      kneeHeight: toCm(floor - kneeLineY),
    },
    warnings,
  };
}

/** 사람이 옮길 수 있는 높이 선 */
export type LineKey = 'headTop' | 'floor' | 'waist' | 'hip' | 'crotch' | 'knee';

/** 바닥부터 선까지의 사진 높이(cm) → 화면에 보여 주는 값 */
export const lineCm = (key: LineKey, cm: number) => Math.round(cm * (LINE_TO_TAPE[key] ?? 1) * 10) / 10;

/** 사람이 고친 선으로 길이·너비를 다시 계산한다. 몸의 점과 윤곽은 그대로 쓴다 */
export function withLines(m: BodyMeasure, moved: Partial<Record<LineKey, number>>, heightCm: number, shoulderTips: [Pt, Pt] = m.shoulderTips): BodyMeasure {
  if (!Object.keys(moved).length && shoulderTips === m.shoulderTips) return m;
  const lines = { ...m.lines, ...moved };
  const cmPerPx = heightCm / (lines.floor - lines.headTop);
  const toCm = (px: number) => Math.round(px * cmPerPx * 10) / 10;
  const width = (s: [number, number] | null) => (s ? toCm(s[1] - s[0]) : null);
  return {
    ...m,
    lines,
    shoulderTips,
    cm: {
      shoulderWidth: toCm(tipWidth(shoulderTips)),
      shoulderOuter: width(m.spans.shoulderOuter),
      waistWidth: width(m.spans.waist),
      hipWidth: width(m.spans.hip),
      waistHeight: lines.waist === null ? null : toCm(lines.floor - lines.waist),
      hipHeight: lineCm('hip', (lines.floor - (lines.hip ?? m.lines.hip ?? lines.crotch)) * cmPerPx),
      crotchHeight: lineCm('crotch', (lines.floor - lines.crotch) * cmPerPx),
      kneeHeight: toCm(lines.floor - lines.knee),
    },
  };
}

/** 같은 성별 평균(키 대비 비율 × 입력한 키) — "같은 키라면 평균은 몇 cm" */
export function averageFor(sex: Sex, key: CompareKey, heightCm: number): number {
  return Math.round(stats.sexes[sex].ratio[key].mean * heightCm * 10) / 10;
}

export const STATS_COUNT = (sex: Sex) => stats.sexes[sex].count;

/**
 * 화면에 보여 줄 항목과 사진 오차. (2026-12-23, AI Hub 실측 남녀 각 4명 × 사진 64장, 정면 가슴~배꼽 높이 카메라)
 *
 * '1,000명 중 몇 번째' 같은 순위는 보여 주지 않는다. 사진 오차(±3~4cm)가 사람끼리 차이만큼 커서
 * 순위가 50~80 까지 틀렸다(실제로 보통인 남자도 '높은 편'으로 나옴). cm 와 같은 키 평균만 참고로 보여 준다.
 */
export const MEASURE_ROWS: { key: CompareKey; label: string; hint: string; error: (sex: Sex) => string }[] = [
  { key: 'crotchHeight', label: '다리 길이', hint: '바닥 ~ 가랑이', error: () => '±3.5cm' },
  { key: 'hipHeight', label: '엉덩이 위치', hint: '바닥 ~ 엉덩이가 가장 나온 곳', error: () => '±3.5cm' },
  { key: 'kneeHeight', label: '무릎 높이', hint: '바닥 ~ 무릎', error: () => '±2.5cm' },
  { key: 'shoulderWidth', label: '어깨너비', hint: '양쪽 어깨 끝 사이', error: () => '±2cm' },
  { key: 'waistHeight', label: '허리 위치', hint: '바닥 ~ 가장 잘록한 곳', error: (sex) => (sex === 'M' ? '±10cm 안팎이라 참고만 해 주세요' : '±5cm · 팔이 몸에 붙으면 ±10cm 넘게 틀려요') },
];

export const measureValue = (m: BodyMeasure, key: CompareKey): number | null => m.cm[key];

export interface ShapeHint {
  id: 'T' | 'A' | 'S' | 'H' | 'O';
  label: string;
  near: string;
  shoulderToHip: number;
  waistToHip: number;
}

/**
 * 어깨(바깥) · 허리 · 엉덩이 너비로 본 겉모양. 임시 기준이다 — 실측과 맞춰 본 뒤 고친다.
 * 실루엣 9유형은 골격 타입(뼈·살의 느낌)까지 봐야 정해지므로 여기서는 '가까운 후보'만 보여 준다.
 */
export function shapeHint(m: BodyMeasure): ShapeHint | null {
  const { shoulderOuter, waistWidth, hipWidth } = m.cm;
  if (!shoulderOuter || !waistWidth || !hipWidth) return null;
  const sh = Math.round((shoulderOuter / hipWidth) * 100) / 100;
  const wh = Math.round((waistWidth / hipWidth) * 100) / 100;
  const base = { shoulderToHip: sh, waistToHip: wh };
  if (sh >= 1.3) return { ...base, id: 'T', label: '역삼각형 — 어깨가 넓은 편', near: 'T형' };
  if (sh < 1.08) return { ...base, id: 'A', label: '삼각형 — 하체가 발달한 편', near: 'A형 · Q형' };
  if (wh <= 0.75) return { ...base, id: 'S', label: '모래시계 — 허리가 잘록한 편', near: 'S형 · Y형' };
  if (wh >= 0.92) return { ...base, id: 'O', label: '둥근형 — 허리와 엉덩이 너비가 비슷', near: 'O형' };
  return { ...base, id: 'H', label: '직선형 — 굴곡이 적은 편', near: 'I형 · M형 · W형' };
}
