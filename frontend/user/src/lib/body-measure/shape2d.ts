/**
 * 2D 실루엣 — 앱에 있는 실루엣 타입(bodyTypeGuide · bodyTypeGuideMale) 중에서 고른다. (2026-12-23)
 * 실루엣은 골격 타입에 딸려 있어(여자 3개씩 · 남자 2개씩) 골격 타입마다 하나씩 정한다.
 *
 * 가슴·허리·엉덩이 둘레와 어깨너비가 같은 성별 평균(교재의 표준체형)에서 어느 쪽으로 벗어났는지 본다.
 *   curve  (가슴 + 엉덩이) / 2 - 허리    클수록 허리가 잘록
 *   lower  엉덩이 - 가슴                클수록 하체가 발달
 *   waist  허리둘레                     클수록 몸통이 굵음
 *   shoulderHip 어깨너비 ÷ 엉덩이둘레 · shoulderWaist 어깨너비 ÷ 허리둘레 (×100)
 * 평균과 퍼짐은 AI Hub 실측 여 499명 · 남 495명에서 계산했다.
 * 경계(평균, 또는 평균에서 표준편차 0.75배)는 공인된 숫자가 아니라 앱 설명 문구에 맞춰 우리가 정한 값이다.
 *
 * 실측자료에 사진 오차 8가지를 더해 다시 골라 보니 첫째가 같은 경우는 여자 61~66%, 남자 75~85% 였다.
 * 사진 값이면 오차 때문에 바뀔 수 있는 둘째 후보도 같이 알려 준다.
 */

import type { BodyType } from '@/components/new/bodyTypeData';
import type { SilhouetteId } from '@/components/new/bodyTypeGuide';
import type { Sex } from './poseMeasure';
import type { GirthKey } from './sideMeasure';

export type ShapeInput = Record<GirthKey, number> & { shoulder: number };

const FAR = 0.75;

/** [평균, 표준편차] */
const AVERAGE: Record<Sex, Record<'curve' | 'lower' | 'waist' | 'shoulderHip' | 'shoulderWaist', [number, number]>> = {
  F: { curve: [15.13, 4.89], lower: [4.2, 5.41], waist: [75.33, 8.56], shoulderHip: [37.09, 2.35], shoulderWaist: [46.02, 5.42] },
  M: { curve: [9.35, 5.48], lower: [1.35, 4.9], waist: [84.49, 8.29], shoulderHip: [41.7, 2.76], shoulderWaist: [46.96, 5.0] },
};

/** 사진 치수 - 줄자 치수 (AI Hub 8명) [가슴, 허리, 엉덩이, 어깨] cm */
const PHOTO_ERRORS = [
  [-0.4, -2.2, -5.0, -1.3], [-3.1, 5.8, -0.6, -2.9], [1.7, -3.0, 6.8, -0.3], [1.9, 4.5, 2.4, -2.4],
  [-3.2, -1.0, 3.5, -1.3], [0.7, 2.0, 1.9, -1.7], [-0.6, 5.9, 0.4, -1.9], [-0.1, 7.0, 0.5, -2.4],
];

function pick(g: ShapeInput, sex: Sex, type: BodyType): SilhouetteId {
  const a = AVERAGE[sex];
  const z = (v: number, [mean, sd]: [number, number]) => (v - mean) / sd;
  const curve = z((g.chestGirth + g.hipGirth) / 2 - g.waistGirth, a.curve);
  const lower = z(g.hipGirth - g.chestGirth, a.lower);
  const waist = z(g.waistGirth, a.waist);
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
export function silhouetteFrom(g: ShapeInput, sex: Sex, type: BodyType, fromPhoto: boolean): { id: SilhouetteId; maybe: SilhouetteId | null } {
  const id = pick(g, sex, type);
  if (!fromPhoto) return { id, maybe: null };
  const votes = new Map<SilhouetteId, number>();
  for (const [c, w, h, s] of PHOTO_ERRORS) {
    for (const m of [1, -1]) {
      const other = pick({ chestGirth: g.chestGirth + m * c, waistGirth: g.waistGirth + m * w, hipGirth: g.hipGirth + m * h, shoulder: g.shoulder + m * s }, sex, type);
      if (other !== id) votes.set(other, (votes.get(other) ?? 0) + 1);
    }
  }
  const [top] = [...votes].sort((x, y) => y[1] - x[1]);
  return { id, maybe: top && top[1] >= 4 ? top[0] : null };
}

/** 사진 어깨너비는 남자가 3~4cm 작게 나온다(poseMeasure MEASURE_ROWS) */
export const shoulderFromPhoto = (cm: number, sex: Sex) => cm + (sex === 'M' ? 3.5 : 0);

/** 얼굴 길이(머리 꼭대기 ~ 턱 끝) 평균 cm — 같은 자료의 머리수직길이, 여 500명 · 남 498명 */
export const AVERAGE_HEAD: Record<Sex, number> = { F: 21.2, M: 23.1 };
/** 두신지수 평균 — 같은 자료 */
export const AVERAGE_HEADS: Record<Sex, number> = { F: 7.5, M: 7.5 };
