/**
 * 얼굴 사진 한 장 → 퍼스널컬러 자동 분석 (화면 없이).
 * 2WAY·3WAY 상담에서 얼굴을 한 번 찍으면 퍼스널컬러 단계가 이 함수로 바로 결과를 받아 참고로 보여 준다.
 * 사진은 브라우저 안에서만 읽고 어디에도 보내지 않는다.
 */

import { detectLandmarks, type LandmarkPoint } from '@/components/new/useFaceLandmarks';
import { collectSamples, DEFAULT_WHITE_MODE, type Img, type Samples, type WhiteMode } from '@/lib/personal-color/analyze';
import { analyze, type Analysis } from '@/lib/personal-color/skinIris';

const MAX_SIDE = 1600;

export interface FacePhotoAnalysis {
  result: Analysis;
  samples: Samples;
  points: LandmarkPoint[];
  /** 분석에 쓴 사진 (긴 변 1600px 이하로 줄인 것) */
  photo: HTMLCanvasElement;
  img: Img;
}

/** 사진을 캔버스로 읽는다 (긴 변 MAX_SIDE 이하) */
export async function loadPhoto(url: string): Promise<{ photo: HTMLCanvasElement; img: Img }> {
  const el = await new Promise<HTMLImageElement>((resolve, reject) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error('사진을 열지 못했어요'));
    im.src = url;
  });
  const k = Math.min(1, MAX_SIDE / Math.max(el.naturalWidth, el.naturalHeight));
  const photo = document.createElement('canvas');
  photo.width = Math.round(el.naturalWidth * k);
  photo.height = Math.round(el.naturalHeight * k);
  const ctx = photo.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(el, 0, 0, photo.width, photo.height);
  return { photo, img: { width: photo.width, height: photo.height, data: ctx.getImageData(0, 0, photo.width, photo.height).data } };
}

/** 얼굴을 못 찾거나 피부색을 못 읽으면 null */
export async function analyzeFacePhoto(url: string, mode: WhiteMode = DEFAULT_WHITE_MODE): Promise<FacePhotoAnalysis | null> {
  const { photo, img } = await loadPhoto(url);
  const points = await detectLandmarks(url);
  if (!points) return null;
  const samples = collectSamples(img, points);
  const result = analyze(samples, mode, null);
  if (!result) return null;
  return { result, samples, points, photo, img };
}
