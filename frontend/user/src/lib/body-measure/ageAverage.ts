/**
 * 표준체형 — 같은 성별 · 같은 나이대 한국인 평균. (2026-12-23)
 *
 * 출처: 국가기술표준원 사이즈코리아 제8차 한국인 인체치수조사, 측정 항목 검색 화면에서 나이 구간을 넣어 조회한 평균
 *   https://sizekorea.kr/human-meas-search/human-data-search/meas-item  (여 5,285명 · 남 4,295명, 머리는 3,217명 · 2,766명)
 *   20–30대 여 2,777 · 남 2,409 / 40대 1,046 · 757 / 50대 764 · 440 / 60대 이상 698 · 689
 *   - 얼굴 길이 = 머리수직길이, 가슴 = 젖가슴둘레.
 *   - 허리: 사진에서는 가장 가는 곳을 재므로 여자는 가는허리둘레(여). 남자는 그 항목이 없어 허리둘레를 쓴다.
 *   - 여자 20–30대 엉덩이둘레에는 9999mm(빈 값 표시)가 2명 섞여 있어 그 둘을 빼고 다시 계산했다(95.2 → 94.6).
 *   - 남자 가슴은 AI Hub 실측자료보다 3cm쯤 더 크게 나온다(엉덩이 차이를 감안한 뒤). 이유는 확인하지 못했다.
 */

import type { Sex } from './poseMeasure';
import type { GirthKey } from './sideMeasure';

/** all = 나이대를 모를 때 쓰는 20세 이상 전체 */
export type AgeBand = '20-30' | '40' | '50' | '60' | 'all';
type Average = Record<GirthKey | 'height' | 'head', number> & { waistSd: number };

const row = (height: number, head: number, chestGirth: number, waistGirth: number, waistSd: number, hipGirth: number): Average =>
  ({ height, head, chestGirth, waistGirth, waistSd, hipGirth });

const AVERAGE: Record<Sex, Record<AgeBand, Average>> = {
  F: {
    '20-30': row(162.1, 22.7, 87.0, 71.6, 7.8, 94.6),
    '40': row(160.9, 22.3, 89.3, 75.9, 8.9, 95.5),
    '50': row(157.8, 22.1, 90.6, 78.1, 8.6, 94.0),
    '60': row(155.5, 22.0, 92.2, 80.6, 7.5, 92.9),
    all: row(160.4, 22.4, 88.7, 74.6, 8.8, 94.5),
  },
  M: {
    '20-30': row(175.0, 23.9, 98.7, 85.0, 9.2, 98.1),
    '40': row(173.4, 23.5, 99.6, 90.0, 8.7, 98.2),
    '50': row(170.5, 23.4, 97.9, 89.8, 7.6, 96.1),
    '60': row(168.2, 23.3, 97.0, 90.2, 8.5, 94.6),
    all: row(173.2, 23.7, 98.5, 87.2, 9.2, 97.3),
  },
};

export const averageBody = (sex: Sex, band: AgeBand): Average => AVERAGE[sex][band];

/** 고객 정보의 연령대('20–30대' · '20-30대' · '40대' · '50대' · '60대 이상') */
export function ageBandOf(ageGroup: string | undefined): AgeBand {
  const n = parseInt(ageGroup ?? '', 10);
  return n === 20 || n === 30 ? '20-30' : n === 40 ? '40' : n === 50 ? '50' : n >= 60 ? '60' : 'all';
}

export const ageBandLabel: Record<AgeBand, string> = { '20-30': '20–30대', '40': '40대', '50': '50대', '60': '60대 이상', all: '전체 나이대' };
