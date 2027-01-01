'use client';

/**
 * 정면 전신 사진에서 얼굴 길이(머리 꼭대기 ~ 턱 끝)를 잰다. 두신지수(몇 등신) = 키 ÷ 얼굴 길이.
 *
 * 전신 사진 속 얼굴은 작아서 그대로는 얼굴 점을 못 찾는다 → 머리 부분만 잘라 키운 뒤 턱 끝 점을 찾는다.
 * 사진 속 머리는 머리카락과 카메라 거리 때문에 줄자 값보다 길게 나온다 → 줄자 값에 맞춰 고친다(TO_TAPE).
 */

import { detectLandmarks } from '@/components/new/useFaceLandmarks';
import { LM, type BodyMeasure, type Sex } from './poseMeasure';

/** 얼굴 점 중 턱 끝 */
const CHIN = 152;

export interface HeadLength {
  cm: number;
  /** 턱 끝 y — BodyMeasure 와 같은 좌표 */
  chinY: number;
}

/**
 * 줄자 머리수직길이 = 사진 길이 × photo + 키 × height + base (cm). (2026-12-27)
 * AI Hub 정면 사진 317명으로 맞추고, 맞출 때 쓰지 않은 133명으로 채점했다(전에는 사진 길이를 그대로 썼다):
 *   얼굴 길이 차이 평균 여 58명 3.2 → 0.7cm · 남 75명 2.3 → 0.8cm, 등신 차이 여 1.0 → 0.3 · 남 0.7 → 0.2.
 * 사진 길이의 몫이 작은 것은 사진만으로는 사람마다의 차이가 잘 드러나지 않기 때문이다. 키로 어림한 평균과 정확도가 비슷하니 줄자 값이 있으면 그것을 쓴다.
 * 이 사진들은 모두 마스크를 써서 턱 자리가 조금 낮게 잡혔을 수 있다.
 */
const TO_TAPE: Record<Sex, { photo: number; height: number; base: number }> = {
  F: { photo: 0.103, height: 0.055, base: 9.821 },
  M: { photo: 0.227, height: 0.053, base: 7.876 },
};

/** 턱 끝 자리로 구한 얼굴 길이. 사진 길이가 키의 1/9 ~ 1/5 을 벗어나면 잘못 찾은 것으로 보고 값을 주지 않는다 */
export function headFrom(chinY: number, m: Pick<BodyMeasure, 'lines' | 'crownUp'>, heightCm: number, sex: Sex): HeadLength | null {
  const { headTop, floor } = m.lines;
  const photo = ((chinY - headTop + m.crownUp) / (floor - headTop)) * heightCm;
  if (photo < heightCm / 9 || photo > heightCm / 5) return null;
  const fit = TO_TAPE[sex];
  return { cm: Math.round((photo * fit.photo + heightCm * fit.height + fit.base) * 10) / 10, chinY };
}

/** 얼굴을 못 찾으면 null */
export async function measureHead(photo: HTMLCanvasElement, m: BodyMeasure, heightCm: number, sex: Sex): Promise<HeadLength | null> {
  const { headTop, shoulder } = m.lines;
  const span = shoulder - headTop;
  const top = Math.max(0, headTop - span * 0.3);
  const size = shoulder + span * 0.1 - top;
  const left = m.points[LM.nose].x - size / 2;
  const c = document.createElement('canvas');
  c.width = c.height = 640;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(photo, left, top, size, size, 0, 0, 640, 640);
  const points = await detectLandmarks(c.toDataURL('image/jpeg', 0.95));
  if (!points) return null;
  return headFrom(top + points[CHIN].y * size, m, heightCm, sex);
}
