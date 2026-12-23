/**
 * 2D 실루엣 타입 — 가슴·허리·엉덩이 둘레가 표준체형(같은 성별 평균)에서 어느 쪽으로 벗어났는지 본다. (2026-12-23)
 *
 * 교재: 표준체형 = '신체부위별 수치의 평균값으로 이루어진 실루엣', 다른 체형을 판단하는 기준.
 * 연구: 윤지원·서미아(2012, 복식문화연구 20-4)도 여성 2,445명을 둘레 차이(드롭)로 나눴고,
 *   평균에 가장 가까운 무리가 37% 였다. 미국식 기준(FFIT)은 실측 여자의 73%·남자의 96%가 직사각형 한 곳에 몰려 쓰지 않았다.
 *
 * 두 가지만 본다. 평균과 퍼짐은 AI Hub 실측 여 499명 · 남 496명에서 계산했다.
 *   굴곡   (가슴 + 엉덩이) / 2 - 허리   → 크면 모래시계형, 작으면 직사각형
 *   위아래 엉덩이 - 가슴               → 크면 삼각형, 작으면 역삼각형
 * 둘 다 평균에서 NEAR(표준편차의 0.75배) 안이면 표준체형. NEAR 는 공인된 숫자가 아니라
 * 표준체형이 위 연구와 비슷한 비율(여 36%)이 되도록 우리가 정한 값이다.
 *
 * 사진 둘레는 오차가 커서 자주 틀린다. 실측자료에 사진 오차를 섞어 보니(여자) 첫째 타입이 맞은 것은 46%,
 * 둘째 후보까지 넣으면 74% 였다 → 사진 값이면 둘째 후보도 같이 보여 주고, 줄자 값을 넣을 수 있게 한다.
 */

import type { Sex } from './poseMeasure';
import type { GirthKey } from './sideMeasure';

export type Shape2D = 'standard' | 'H' | 'X' | 'A' | 'Y';

/** code: 체형코드에 쓰는 글자. 교재에서 확인한 것은 X(모래시계)와 H(직사각형)뿐이다 */
export const SHAPE_INFO: Record<Shape2D, { ko: string; code: string; desc: string }> = {
  standard: { ko: '표준체형', code: '표준', desc: '가슴·허리·엉덩이의 균형이 평균과 비슷해요' },
  H: { ko: '직사각형', code: 'H', desc: '가슴·허리·엉덩이가 일직선에 가까워요' },
  X: { ko: '모래시계형', code: 'X', desc: '가슴과 엉덩이에 비해 허리가 잘록해요' },
  A: { ko: '삼각형', code: 'A', desc: '가슴보다 엉덩이가 큰 편이에요' },
  Y: { ko: '역삼각형', code: 'Y', desc: '엉덩이보다 가슴이 큰 편이에요' },
};

/** [평균, 표준편차] cm */
const AXES: Record<Sex, { curve: [number, number]; lower: [number, number] }> = {
  F: { curve: [15.13, 4.89], lower: [4.2, 5.41] },
  M: { curve: [9.33, 5.48], lower: [1.33, 4.9] },
};

const NEAR = 0.75;
/** 사진 둘레로 구한 두 값의 오차(cm) — AI Hub 8명, 양쪽 옆모습 평균 */
const PHOTO_ERROR = { curve: 5, lower: 3.6 };

type GirthCm = Record<GirthKey, number>;

function classify(curve: number, lower: number, sex: Sex): Shape2D {
  const a = AXES[sex];
  const c = (curve - a.curve[0]) / a.curve[1];
  const l = (lower - a.lower[0]) / a.lower[1];
  if (Math.max(Math.abs(c), Math.abs(l)) < NEAR) return 'standard';
  if (Math.abs(c) >= Math.abs(l)) return c > 0 ? 'X' : 'H';
  return l > 0 ? 'A' : 'Y';
}

/** 타입과, 사진으로 잰 값일 때 오차 때문에 실제로는 그럴 수도 있는 둘째 후보 */
export function shape2d(g: GirthCm, sex: Sex, fromPhoto: boolean): { shape: Shape2D; maybe: Shape2D | null } {
  const curve = (g.chestGirth + g.hipGirth) / 2 - g.waistGirth;
  const lower = g.hipGirth - g.chestGirth;
  const shape = classify(curve, lower, sex);
  if (!fromPhoto) return { shape, maybe: null };
  const weight = new Map<Shape2D, number>();
  for (let i = -6; i <= 6; i++) {
    for (let j = -6; j <= 6; j++) {
      const a = i * 0.4, b = j * 0.4;
      const s = classify(curve + a * PHOTO_ERROR.curve, lower + b * PHOTO_ERROR.lower, sex);
      weight.set(s, (weight.get(s) ?? 0) + Math.exp(-(a * a + b * b) / 2));
    }
  }
  weight.delete(shape);
  let maybe: Shape2D | null = null;
  for (const [s, w] of weight) if (!maybe || w > weight.get(maybe)!) maybe = s;
  return { shape, maybe };
}

/** 얼굴 길이(머리 꼭대기 ~ 턱 끝) 평균 cm — 같은 자료의 머리수직길이, 여 500명 · 남 498명 */
export const AVERAGE_HEAD: Record<Sex, number> = { F: 21.2, M: 23.1 };
/** 두신지수 평균 — 같은 자료 */
export const AVERAGE_HEADS: Record<Sex, number> = { F: 7.5, M: 7.5 };
