'use client';

/**
 * 촬영본에서 얼굴 랜드마크 468점을 브라우저에서 뽑는다.
 *
 * 이목구비 화면의 가이드선이 예시 사진 기준 고정 SVG(AIFaceFeature 의 OVERLAYS)라
 * 고객 얼굴과 어긋났다. 파이썬은 모듈이 있는 항목에만 실측 도형을 주므로
 * 나머지 항목은 맞출 방법이 없었다.
 *
 * 파이썬이 쓰는 것과 같은 MediaPipe FaceMesh 를 브라우저에서 돌려 전 항목의
 * 가이드선을 같은 좌표계로 그린다. 서버는 건드리지 않는다. (2026-09-11)
 *
 * 판정값(WNC/SNH)은 계속 파이썬이 담당한다 — 여기서는 선만 그린다.
 */

import { useEffect, useRef, useState } from 'react';
import type { FaceLandmarker } from '@mediapipe/tasks-vision';
import { silenceMediapipeInfoLog } from '@/lib/mediapipeLog';

// useFaceDetector 와 같은 픽스 버전을 쓴다 — 운영에서 갑자기 깨지지 않게
const WASM_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

/** 0~1 로 정규화된 좌표. 이미지 크기와 무관하다 */
export interface LandmarkPoint {
  x: number;
  y: number;
  z: number;
}

let landmarker: FaceLandmarker | null = null;
let loadPromise: Promise<void> | null = null;

async function loadLandmarker() {
  if (loadPromise) return loadPromise;
  silenceMediapipeInfoLog();   // wasm 을 불러오기 전에 걸어야 한다
  loadPromise = (async () => {
    const { FilesetResolver, FaceLandmarker: FaceLandmarkerClass } = await import(
      '@mediapipe/tasks-vision'
    );
    const vision = await FilesetResolver.forVisionTasks(WASM_URL);
    landmarker = await FaceLandmarkerClass.createFromOptions(vision, {
      // GPU 델리게이트는 환경에 따라 결과가 비어 돌아온다. 가이드선 용도라
      // 속도보다 안정성이 중요해 CPU 를 쓴다. (2026-09-11)
      baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' },
      runningMode: 'IMAGE',
      numFaces: 1,
    });
  })();
  return loadPromise;
}

/** 이미지 한 장에서 468점을 뽑는다. 얼굴을 못 찾으면 null */
export async function detectLandmarks(imageUrl: string): Promise<LandmarkPoint[] | null> {
  await loadLandmarker();
  if (!landmarker) return null;

  // 원격 사진(S3 presigned URL)은 캐시를 거치지 않고 CORS 로 받아 온다.
  // 같은 화면의 <img> 가 먼저 CORS 없이 불러오면 S3 응답이 Access-Control 헤더 없이 캐시되고,
  // crossOrigin 으로 다시 읽을 때 그 캐시가 쓰여 막힌다 → 가이드선이 안 그려졌다. (2026-10-10)
  let src = imageUrl;
  let objectUrl: string | null = null;
  if (/^https?:/.test(imageUrl)) {
    const res = await fetch(imageUrl, { mode: 'cors', cache: 'no-store' });
    if (!res.ok) throw new Error('이미지를 불러오지 못했습니다');
    objectUrl = URL.createObjectURL(await res.blob());
    src = objectUrl;
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      // 촬영본이 S3 presigned URL 이라 CORS 를 켜 두지 않으면 캔버스로 못 읽는다
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('이미지를 불러오지 못했습니다'));
      el.src = src;
    });
    return detectFrom(img);
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

/** 촬영 중인 카메라 화면 한 장면에서 468점을 뽑는다. 얼굴을 못 찾으면 null */
export async function detectLandmarksInCanvas(canvas: HTMLCanvasElement): Promise<LandmarkPoint[] | null> {
  await loadLandmarker();
  return detectFrom(canvas);
}

function detectFrom(img: HTMLImageElement | HTMLCanvasElement): LandmarkPoint[] | null {
  if (!landmarker) return null;
  const result = landmarker.detect(img);
  const face = result.faceLandmarks?.[0];
  return face && face.length ? (face as LandmarkPoint[]) : null;
}

/**
 * 사진별 결과를 기억해 둔다. 같은 사진은 한 번만 뽑는다.
 * 처음엔 모델을 내려받느라 몇 초 걸려서, 이목구비 화면에 들어온 직후 가이드선 자리에
 * 예시 사진용 고정 선이 떴다. 분석 중 화면에서 prefetchLandmarks 로 미리 시작해 둔다. (2026-12-10)
 */
const cache = new Map<string, Promise<LandmarkPoint[] | null>>();
const settled = new Map<string, LandmarkPoint[] | null>();

function landmarksFor(imageUrl: string): Promise<LandmarkPoint[] | null> {
  let p = cache.get(imageUrl);
  if (!p) {
    p = detectLandmarks(imageUrl).then(
      (pts) => { settled.set(imageUrl, pts); return pts; },
      (e: unknown) => { cache.delete(imageUrl); throw e; },   // 실패는 기억하지 않는다 — 다음에 다시 시도
    );
    cache.set(imageUrl, p);
  }
  return p;
}

/** 화면에 그리기 전에 미리 뽑아 둔다. 실패해도 조용히 넘어간다 (화면에서 다시 시도한다) */
export function prefetchLandmarks(imageUrl: string | null | undefined) {
  if (!imageUrl || typeof window === 'undefined') return;
  landmarksFor(imageUrl).catch(() => {});
}

/**
 * 사진이 바뀔 때마다 랜드마크를 다시 뽑는다.
 * 아직 결과가 없으면 loading 이 true 다 (첫 렌더 포함). 첫 호출만 몇 초 걸린다.
 */
export function useFaceLandmarks(imageUrl: string | null | undefined) {
  const [points, setPoints] = useState<LandmarkPoint[] | null>(
    () => (imageUrl ? settled.get(imageUrl) ?? null : null),
  );
  // 결과가 오기 전 첫 렌더부터 "찾는 중" 이어야 예전 고정 선이 잠깐이라도 뜨지 않는다
  const [loading, setLoading] = useState(() => !!imageUrl && !settled.has(imageUrl));
  const [error, setError] = useState<string | null>(null);
  // 사진을 빠르게 바꿔도 늦게 끝난 결과가 새 결과를 덮지 않게 한다
  const reqRef = useRef(0);

  useEffect(() => {
    const seq = ++reqRef.current;
    if (!imageUrl) {
      setPoints(null);
      setLoading(false);
      setError(null);
      return;
    }
    if (settled.has(imageUrl)) {
      const pts = settled.get(imageUrl) ?? null;
      setPoints(pts);
      setLoading(false);
      setError(pts ? null : '얼굴을 찾지 못했습니다');
      return;
    }
    setLoading(true);
    setError(null);

    landmarksFor(imageUrl)
      .then((pts) => {
        if (seq !== reqRef.current) return;
        setPoints(pts);
        if (!pts) setError('얼굴을 찾지 못했습니다');
      })
      .catch((e: unknown) => {
        if (seq !== reqRef.current) return;
        console.warn('[landmarks] 추출 실패', e);
        setPoints(null);
        setError(e instanceof Error ? e.message : '랜드마크 추출 실패');
      })
      .finally(() => {
        if (seq === reqRef.current) setLoading(false);
      });
  }, [imageUrl]);

  return { points, loading, error };
}
