/**
 * 사진으로 잰 몸 비율 → 밸런스 체크 추천. (2026-12-23)
 *
 * 사진으로 알 수 있는 건 '위치·길이·너비'뿐이다. 살·뼈의 느낌(탄탄함, 뼈 돌출, 쇄골, 목 굵기)은
 * 사진으로 못 보므로 추천하지 않고 디자이너가 직접 고른다.
 *
 *   골반/엉덩이  엉덩이 위치가 아주 높으면 스트레이트(위) · 아주 낮으면 웨이브(아래)
 *   다리         다리가 아주 긴 편이면 내추럴(길고 단단). 나머지는 살의 느낌이라 추천 안 함
 *   몸 중심      어깨(바깥)가 엉덩이보다 넓으면 스트레이트(상체) · 좁으면 웨이브(골반~허리) · 비슷하면 내추럴(전신)
 *                — 너비 기준은 임시다(1,000명 데이터에 정면 너비가 없어 맞춰 보지 못함)
 *
 * 위치는 같은 성별 1,000명 중 키 대비 몇 % 인지로 본다. AI Hub 검증 사진(실측 여성 4명)으로 확인해 보니
 *   - 사진 오차 ±3~4cm 가 1,000명 사이 차이와 비슷해서, 보통 근처 값은 % 가 50 까지 틀렸다 → 85% 이상 / 15% 이하만 추천.
 *     정면 카메라(가슴 높이) 사진에서는 이 범위의 추천이 실측과 모두 맞았다.
 *   - 허리 위치는 사진 % 가 0~100 으로 튀어 실측과 맞지 않았다 → 추천하지 않는다.
 *     그래서 남자(허리·엉덩이 = 허리 위치)는 추천할 부위가 없다.
 */

import { percentile, type BodyMeasure, type Sex } from './poseMeasure';
import type { BalanceKey, BodyType } from '@/components/new/bodyTypeData';

export interface BalanceHint {
  key: BalanceKey;
  type: BodyType;
  /** 화면에 보여 줄 근거 — "엉덩이 위치가 높은 편 (100명 중 위에서 10번째쯤)" */
  reason: string;
}

/** 100명 중 몇 번째쯤인지 */
const rank = (pct: number) =>
  pct >= 50 ? `100명 중 위에서 ${Math.max(1, 100 - pct)}번째쯤` : `100명 중 아래에서 ${Math.max(1, pct)}번째쯤`;

/** 이 % 이상이면 '아주 높은/긴 편', 이 % 이하면 '아주 낮은 편' (위 설명) */
const HIGH = 85;
const LOW = 15;

/** 사진으로 추천할 부위가 있는지 — 남자는 없다 */
export const canSuggestFromPhoto = (sex: Sex) => sex === 'F';

export function balanceFromMeasure(m: BodyMeasure, sex: Sex, heightCm: number): BalanceHint[] {
  const out: BalanceHint[] = [];
  if (!canSuggestFromPhoto(sex)) return out;
  const armsTouch = m.warnings.some((w) => w.startsWith('팔이 몸에'));

  const hp = percentile(sex, 'hipHeight', m.cm.hipHeight, heightCm);
  if (hp >= HIGH) out.push({ key: 'pelvis', type: 'straight', reason: `엉덩이 위치가 높은 편 (${rank(hp)})` });
  else if (hp <= LOW) out.push({ key: 'pelvis', type: 'wave', reason: `엉덩이 위치가 낮은 편 (${rank(hp)})` });

  const lp = percentile(sex, 'crotchHeight', m.cm.crotchHeight, heightCm);
  if (lp >= HIGH) out.push({ key: 'leg', type: 'natural', reason: `다리가 긴 편 (${rank(lp)})` });

  // 몸 중심 — 정면 어깨(바깥) : 엉덩이 너비. 손이 엉덩이에 붙으면 엉덩이가 넓게 나와 쓰지 않는다
  const { shoulderOuter, hipWidth } = m.cm;
  if (shoulderOuter && hipWidth && !armsTouch) {
    const r = shoulderOuter / hipWidth;
    const t = `어깨:엉덩이 너비 ${r.toFixed(2)}`;
    if (r >= 1.35) out.push({ key: 'center', type: 'straight', reason: `어깨가 엉덩이보다 넓음 (${t})` });
    else if (r < 1.15) out.push({ key: 'center', type: 'wave', reason: `엉덩이가 어깨만큼 넓음 (${t})` });
    else out.push({ key: 'center', type: 'natural', reason: `어깨와 엉덩이가 고른 편 (${t})` });
  }
  return out;
}
