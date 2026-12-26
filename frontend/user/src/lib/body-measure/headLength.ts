'use client';

/**
 * 정면 전신 사진에서 얼굴 길이(머리 꼭대기 ~ 턱 끝)를 잰다. 두신지수(몇 등신) = 키 ÷ 얼굴 길이.
 *
 * 전신 사진 속 얼굴은 작아서 그대로는 얼굴 점을 못 찾는다 → 머리 부분만 잘라 키운 뒤 턱 끝 점을 찾는다.
 * 머리 꼭대기는 몸 측정(poseMeasure)과 같은 줄을 쓴다. 머리카락이 부풀어 있으면 그만큼 길게 나온다.
 * 실측 치수가 있는 AI Hub 사진은 눈을 가리고 마스크를 써서 줄자 값과 맞춰 보지 못했다 → 화면에서 위치를 눈으로 확인하고 고칠 수 있게 한다.
 */

import { detectLandmarks } from '@/components/new/useFaceLandmarks';
import { LM, type BodyMeasure } from './poseMeasure';

/** 얼굴 점 중 턱 끝 */
const CHIN = 152;

export interface HeadLength {
  cm: number;
  /** 턱 끝 y — BodyMeasure 와 같은 좌표 */
  chinY: number;
}

/** 턱 끝 자리로 구한 얼굴 길이. 실측 1,000명은 6.2~8.9등신이었다 — 벗어나면 잘못 찾은 것으로 보고 값을 주지 않는다 */
export function headFrom(chinY: number, { headTop, floor }: BodyMeasure['lines'], heightCm: number): HeadLength | null {
  const cm = Math.round(((chinY - headTop) / (floor - headTop)) * heightCm * 10) / 10;
  const heads = heightCm / cm;
  return heads >= 6 && heads <= 9 ? { cm, chinY } : null;
}

/** 얼굴을 못 찾으면 null */
export async function measureHead(photo: HTMLCanvasElement, m: BodyMeasure, heightCm: number): Promise<HeadLength | null> {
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
  return headFrom(top + points[CHIN].y * size, m.lines, heightCm);
}
