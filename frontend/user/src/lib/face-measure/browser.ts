'use client';

// 브라우저에서 사진 URL 하나로 얼굴 자동 측정을 돌린다.
// 랜드마크는 이목구비 화면 가이드선과 같은 FaceLandmarker(0.10.35 · CPU)를 쓴다.

import { detectLandmarks, detectLandmarksInCanvas } from '@/components/new/useFaceLandmarks';
import { analyzeFace, type FaceMeasureResult } from './index';
import { headUpDeg, yawDeg } from './form';
import { facelen, isForeheadCovered, thirds } from './prop';
import type { LandmarkPoint, MeasureInput, Measurement, RgbImage } from './types';

/** 사진 픽셀을 읽는다. 촬영본이 S3 presigned URL 이라 CORS 를 켜야 캔버스로 읽힌다 */
async function loadPixels(url: string): Promise<RgbImage> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('이미지를 불러오지 못했습니다'));
    el.src = url;
  });
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('canvas context');
  ctx.drawImage(img, 0, 0);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { width: canvas.width, height: canvas.height, channels: 4, data };
}

export interface BrowserMeasure {
  result: FaceMeasureResult;
  landmarks: LandmarkPoint[];
  /** 랜드마크 추출 시간 (첫 호출은 모델 다운로드 포함) */
  landmarkMs: number;
  /** 17개 항목 판정 시간 */
  measureMs: number;
}

export type SideShot = NonNullable<MeasureInput['side']> & {
  /** 얼굴이 돌아간 각도(도). 깊이를 못 읽으면 null */
  yaw: number | null;
};

/** 45도 옆모습 사진의 랜드마크와 각도. 얼굴을 못 찾으면 null */
export async function measureSideFromFile(file: Blob): Promise<SideShot | null> {
  const url = URL.createObjectURL(file);
  try {
    const [landmarks, image] = await Promise.all([detectLandmarks(url), loadPixels(url)]);
    if (!landmarks) return null;
    return { landmarks, width: image.width, height: image.height, yaw: yawDeg(landmarks, image.width, image.height) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** 촬영 안내에 쓰는 정면 사진 상태 */
export interface FrontCheck {
  /** 고개를 든 각도(도, 양수 = 들림). 못 재면 null */
  headUp: number | null;
  /** 고개를 옆으로 돌린 각도(도). 못 재면 null */
  turned: number | null;
  /** 앞머리 · 모자가 이마를 가렸는지 */
  foreheadCovered: boolean;
}

/** 정면 사진의 고개 각도와 이마 가림. 얼굴을 못 찾으면 null */
export async function checkFrontFromUrl(url: string): Promise<FrontCheck | null> {
  const [landmarks, image] = await Promise.all([detectLandmarks(url), loadPixels(url)]);
  return landmarks ? frontCheck(landmarks, image) : null;
}

/** 촬영 중인 화면의 고개 각도와 이마 가림. 얼굴을 못 찾으면 null */
export async function checkFrontFromCanvas(canvas: HTMLCanvasElement): Promise<FrontCheck | null> {
  const landmarks = await detectLandmarksInCanvas(canvas);
  const ctx = canvas.getContext('2d');
  if (!landmarks || !ctx) return null;
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return frontCheck(landmarks, { width: canvas.width, height: canvas.height, channels: 4, data });
}

function frontCheck(landmarks: LandmarkPoint[], image: RgbImage): FrontCheck {
  return {
    headUp: headUpDeg(landmarks, image.width, image.height),
    turned: yawDeg(landmarks, image.width, image.height),
    foreheadCovered: isForeheadCovered({ landmarks, image }),
  };
}

/** 촬영 중인 45도 화면의 얼굴 자리(칸에 대한 비율)와 돌아간 각도. 얼굴을 못 찾으면 null */
export async function checkSideFromCanvas(canvas: HTMLCanvasElement): Promise<{ cx: number; cy: number; w: number; yaw: number | null } | null> {
  const landmarks = await detectLandmarksInCanvas(canvas);
  if (!landmarks) return null;
  const xs = landmarks.map((p) => p.x), ys = landmarks.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, yaw: yawDeg(landmarks, canvas.width, canvas.height) };
}

/** 업로드 전 파일(촬영본)을 그대로 측정한다. 얼굴을 못 찾으면 null. side 가 있으면 코 높이를 45도 사진으로 잰다 */
export async function measureFaceFromFile(file: Blob, sex?: 'male' | 'female', side?: MeasureInput['side']): Promise<BrowserMeasure | null> {
  const url = URL.createObjectURL(file);
  try {
    return await measureFaceFromUrl(url, sex, side);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** 저장된 측정값이 없는 사진(샘플 사진 등)의 얼굴 길이 · 상중하안부만 잰다. 랜드마크는 이미 뽑은 것을 쓴다 */
export async function measureFaceRatios(url: string, landmarks: LandmarkPoint[]): Promise<Record<string, Measurement | null>> {
  const input = { landmarks, image: await loadPixels(url) };
  return { facelen: facelen(input)?.measurement ?? null, thirds: thirds(input)?.measurement ?? null };
}

/** 얼굴을 못 찾으면 null */
export async function measureFaceFromUrl(url: string, sex?: 'male' | 'female', side?: MeasureInput['side']): Promise<BrowserMeasure | null> {
  const t0 = performance.now();
  const [landmarks, image] = await Promise.all([detectLandmarks(url), loadPixels(url)]);
  const t1 = performance.now();
  if (!landmarks) return null;
  const result = analyzeFace({ landmarks, image, sex, side });
  const t2 = performance.now();
  return { result, landmarks, landmarkMs: t1 - t0, measureMs: t2 - t1 };
}
