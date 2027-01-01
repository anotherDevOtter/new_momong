/**
 * 2D 실루엣 — 앱에 있는 실루엣 타입(bodyTypeGuide · bodyTypeGuideMale) 중에서 고른다. (2026-12-23)
 * 실루엣은 골격 타입에 딸려 있어(여자 3개씩 · 남자 2개씩) 골격 타입마다 하나씩 정한다.
 *
 * 가슴·허리·엉덩이 둘레와 어깨너비가 같은 성별·나이대 평균(교재의 표준체형)에서 어느 쪽으로 벗어났는지 본다.
 *   curve  (가슴 + 엉덩이) / 2 - 허리    클수록 허리가 잘록
 *   lower  엉덩이 - 가슴                클수록 하체가 발달
 *   waist  허리둘레                     클수록 몸통이 굵음
 *   shoulderHip 어깨너비 ÷ 엉덩이둘레 · shoulderWaist 어깨너비 ÷ 허리둘레 (×100)
 * 허리의 평균과 퍼짐은 사이즈코리아 8차(ageAverage), 나머지는 사람마다 계산해야 해서 원자료가 있는 AI Hub 실측
 * (나이대별 여 91~152명 · 남 103~168명)에서 나이대별로 계산했다.
 * 경계(평균, 또는 평균에서 표준편차 0.75배)는 공인된 숫자가 아니라 앱 설명 문구에 맞춰 우리가 정한 값이다.
 *
 * 실측자료에 사진 오차 8가지를 더해 다시 골라 보니 첫째가 같은 경우는 여자 61~62%, 남자 76~90% 였다.
 * 사진 값이면 오차 때문에 바뀔 수 있는 둘째 후보도 같이 알려 준다.
 */

import type { BodyType } from '@/components/new/bodyTypeData';
import type { SilhouetteId } from '@/components/new/bodyTypeGuide';
import { averageBody, type AgeBand } from './ageAverage';
import { tipWidth, type BodyMeasure, type Sex } from './poseMeasure';
import type { GirthKey } from './sideMeasure';

export type ShapeInput = Record<GirthKey, number> & { shoulder: number };

const FAR = 0.75;

/** [평균, 표준편차] */
type Stats = Record<'curve' | 'lower' | 'shoulderHip' | 'shoulderWaist', [number, number]>;
const AVERAGE: Record<Sex, Record<AgeBand, Stats>> = {
  F: {
    '20-30': { curve: [18.66, 2.91], lower: [7.3, 3.77], shoulderHip: [37.48, 2.18], shoulderWaist: [49.75, 3.93] },
    '40': { curve: [16.34, 3.72], lower: [5.12, 5.69], shoulderHip: [37.33, 3.2], shoulderWaist: [47.07, 5.92] },
    '50': { curve: [13.9, 5.05], lower: [3.59, 5.68], shoulderHip: [36.98, 2.02], shoulderWaist: [44.85, 4.8] },
    '60': { curve: [11.81, 4.32], lower: [1.04, 4.47], shoulderHip: [36.63, 2.03], shoulderWaist: [42.56, 4.11] },
    all: { curve: [15.13, 4.89], lower: [4.2, 5.41], shoulderHip: [37.09, 2.35], shoulderWaist: [46.02, 5.42] },
  },
  M: {
    '20-30': { curve: [12.8, 4.64], lower: [2.64, 5.23], shoulderHip: [42.28, 2.51], shoulderWaist: [49.95, 4.95] },
    '40': { curve: [10.16, 4.84], lower: [0.96, 5.5], shoulderHip: [42.17, 3.69], shoulderWaist: [47.65, 4.39] },
    '50': { curve: [7.71, 3.92], lower: [0.91, 3.3], shoulderHip: [41.52, 2.15], shoulderWaist: [45.63, 3.59] },
    '60': { curve: [5.28, 4.95], lower: [0.26, 4.68], shoulderHip: [40.66, 2.28], shoulderWaist: [43.36, 3.77] },
    all: { curve: [9.35, 5.48], lower: [1.35, 4.9], shoulderHip: [41.7, 2.76], shoulderWaist: [46.96, 5.0] },
  },
};

/** 사진 치수 - 줄자 치수 (AI Hub 8명) [가슴, 허리, 엉덩이, 어깨] cm */
const PHOTO_ERRORS = [
  [-0.4, -2.2, -5.0, -1.3], [-3.1, 5.8, -0.6, -2.9], [1.7, -3.0, 6.8, -0.3], [1.9, 4.5, 2.4, -2.4],
  [-3.2, -1.0, 3.5, -1.3], [0.7, 2.0, 1.9, -1.7], [-0.6, 5.9, 0.4, -1.9], [-0.1, 7.0, 0.5, -2.4],
];

function pick(g: ShapeInput, sex: Sex, band: AgeBand, type: BodyType): SilhouetteId {
  const a = AVERAGE[sex][band];
  const body = averageBody(sex, band);
  const z = (v: number, [mean, sd]: [number, number]) => (v - mean) / sd;
  const curve = z((g.chestGirth + g.hipGirth) / 2 - g.waistGirth, a.curve);
  const lower = z(g.hipGirth - g.chestGirth, a.lower);
  const waist = z(g.waistGirth, [body.waistGirth, body.waistSd]);
  if (sex === 'M') {
    if (type === 'straight') return waist >= FAR ? 'O' : 'M';
    if (type === 'wave') return lower >= 0 ? 'A' : 'I';
    return z((g.shoulder / g.waistGirth) * 100, a.shoulderWaist) >= 0 ? 'T' : 'H';
  }
  if (type === 'straight') return waist >= FAR && curve < FAR ? 'O' : curve >= 0 ? 'S' : 'M';
  if (type === 'wave') return lower >= FAR ? 'Q' : curve < 0 ? 'I' : 'A';
  return z((g.shoulder / g.hipGirth) * 100, a.shoulderHip) >= FAR ? 'T' : curve < 0 ? 'W' : 'Y';
}

/** maybe: 사진 오차 16가지(8명 × 더하기·빼기) 중 넷 이상에서 바뀌는 둘째 후보. 줄자 값이면 없다 */
export function silhouetteFrom(g: ShapeInput, sex: Sex, band: AgeBand, type: BodyType, fromPhoto: boolean): { id: SilhouetteId; maybe: SilhouetteId | null } {
  const id = pick(g, sex, band, type);
  if (!fromPhoto) return { id, maybe: null };
  const votes = new Map<SilhouetteId, number>();
  for (const [c, w, h, s] of PHOTO_ERRORS) {
    for (const m of [1, -1]) {
      const other = pick({ chestGirth: g.chestGirth + m * c, waistGirth: g.waistGirth + m * w, hipGirth: g.hipGirth + m * h, shoulder: g.shoulder + m * s }, sex, band, type);
      if (other !== id) votes.set(other, (votes.get(other) ?? 0) + 1);
    }
  }
  const [top] = [...votes].sort((x, y) => y[1] - x[1]);
  return { id, maybe: top && top[1] >= 4 ? top[0] : null };
}

/**
 * 실루엣에 넣는 어깨너비. 화면에 보여 주는 어깨너비(줄자에 맞춘 값)가 아니라 관절 사이 값을 쓴다 —
 * AI Hub 여자 194명에서 줄자 실루엣과 같은 내추럴이 관절 값 118명, 0.5cm 늘리면 116명, 1cm 늘리면 102명이었다. 남자는 관절 값에 3cm 를 더해 쓴다.
 * 사람이 어깨 끝을 옮겼으면 옮긴 만큼만 더하고 뺀다.
 */
export function shoulderFromPhoto(m: BodyMeasure, heightCm: number, sex: Sex): number {
  const px = m.shoulderPx.joint + tipWidth(m.shoulderTips) - m.shoulderPx.auto;
  return Math.round((px * heightCm * 10) / (m.lines.floor - m.lines.headTop)) / 10 + (sex === 'M' ? 3 : 0);
}
