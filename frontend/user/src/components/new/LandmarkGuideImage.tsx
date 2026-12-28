'use client';

/**
 * 촬영본 위에 랜드마크 기반 가이드선을 얹어 보여준다.
 *
 * 이미지의 실제 픽셀 크기로 viewBox 를 잡아 좌표가 그대로 맞는다.
 * (FaceOverlay 가 파이썬 실측 도형에 쓰는 방식과 같다) (2026-09-11)
 */

import { useEffect, useRef, useState } from 'react';
import { motion, MotionConfig } from 'motion/react';
import type { Measurement } from '@/utils/face-analysis-api';
import type { LandmarkPoint } from './useFaceLandmarks';
import { guideFor, cleanGuide, idealFrame, detectHairlineY, GuideScale } from './faceGuides';

/** 밝은 피부 위에서 골드 선이 묻히지 않게 깔아 주는 아주 옅은 그림자 */
const HALO_CSS = `
.mm-guide-halo line, .mm-guide-halo path {
  stroke: #000000;
  stroke-width: 1.8px;
  stroke-opacity: 0.08;
  fill: none;
  opacity: 1;
}
`;

/** 전체 구조층은 더 옅게 — 얼굴 특징을 가리지 않는다 */
const BASE_OPACITY = 0.95;
/** 분석 중인 부위는 또렷하되 반투명 */
const ACTIVE_OPACITY = 1;
/** 분석 중인 부위에만 은은한 골드 빛 */
const GLOW = 'drop-shadow(0 0 1.2px rgba(60,40,25,0.75))';

interface Props {
  imageUrl: string;
  points: LandmarkPoint[] | null;
  /** 그릴 항목 id. null 이면 선 없이 사진만 */
  itemId: string | null;
  /** 그 항목의 실측 도형 (있으면 사진에서 찾은 점에 맞춰 그린다) */
  measurement?: Measurement | null;
  maxWidth?: number;
  alt?: string;
  /** 주면 이상 비율 기준틀(폭 1 : 길이 ratio, 상중하 3등분)을 연한 점선으로 깐다 */
  idealRatio?: number | null;
  /** true 면 그물(점·선)·스캔선 움직임·항목 가이드를 모두 빼고 비율 기준선만 그린다 (크게보기용) */
  plain?: boolean;
}

export function LandmarkGuideImage({ imageUrl, points, itemId, measurement, maxWidth = 480, alt = '얼굴 분석', idealRatio, plain }: Props) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  // 표시 폭에 비례해 선·노드 크기를 줄인다 (640px = 1)
  const [scale, setScale] = useState(1);
  const [dispW, setDispW] = useState(640);
  useEffect(() => {
    const el = imgRef.current;
    if (!el) return;
    const update = () => {
      setScale(Math.min(Math.max(el.clientWidth / 640, 0.35), 1.4));
      setDispW(el.clientWidth || 640);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [imageUrl]);

  // 캐시된 이미지는 마운트 시점에 이미 로드가 끝나 onLoad 가 안 불린다.
  // 그 경우 크기를 못 받아 오버레이가 통째로 안 그려졌다. (2026-09-11)
  useEffect(() => {
    const el = imgRef.current;
    if (el?.complete && el.naturalWidth) {
      setSize({ w: el.naturalWidth, h: el.naturalHeight });
    }
  }, [imageUrl]);
  const guide = points && size && itemId && !plain ? guideFor(itemId, points, size.w, size.h, measurement) : null;
  // 기본 층: 분석 중 화면과 같은 깔끔한 12점·선 (촘촘한 그물 baseGuide 대신)
  const base = points && size && itemId && !plain ? cleanGuide(points, size.w, size.h) : null;
  // 이마 시작선 — 사진 밝기로 한 번 찾아 둔다 (기준선을 켤 때만)
  const [hairY, setHairY] = useState<number | null>(null);
  useEffect(() => {
    const el = imgRef.current;
    setHairY(el && points && size && idealRatio ? detectHairlineY(el, points) : null);
  }, [points, size, idealRatio, imageUrl]);
  const ideal = points && size && idealRatio ? idealFrame(points, size.w, size.h, idealRatio, hairY) : null;

  return (
    // alignSelf:flex-start — flex 부모 안에서 늘어나면 SVG 오버레이가 어긋난다
    <div className="relative inline-block" style={{ maxWidth, alignSelf: 'flex-start' }}>
      <img
        ref={imgRef}
        src={imageUrl}
        alt={alt}
        className="block w-full h-auto"
        onLoad={(e) => {
          const el = e.currentTarget;
          setSize({ w: el.naturalWidth, h: el.naturalHeight });
        }}
      />
      {/* 그물망이 처음 뜰 때 흰 스캔선이 한 번 훑고 사라진다 (분석 중 화면과 같은 빛줄기) */}
      {base && (
        <motion.div
          key={imageUrl}
          className="absolute left-[10%] right-[10%] h-px pointer-events-none"
          style={{ background: 'linear-gradient(90deg,transparent,rgba(255,255,255,.95),transparent)', boxShadow: '0 0 12px rgba(255,255,255,.8)' }}
          initial={{ top: '14%', opacity: 0 }}
          animate={{ top: ['14%', '82%', '14%'], opacity: [0, 1, 1, 0] }}
          transition={{ duration: 3, ease: 'easeInOut', opacity: { duration: 3, times: [0, 0.08, 0.85, 1] } }}
        />
      )}
      {(base || guide || ideal) && size && (
        <MotionConfig reducedMotion="user">
        <svg
          viewBox={`0 0 ${size.w} ${size.h}`}
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          <style>{HALO_CSS}</style>
          <GuideScale.Provider value={{ u: scale, k: size.w / dispW }}>
          {/* 0층: 이상 비율 기준틀 — 가장 아래, 가장 옅게 */}
          {ideal}
          {/* 1층: 얼굴 전체 구조 — 샴페인 골드 · 펄 아이보리 */}
          {base && <g opacity={BASE_OPACITY}>{base}</g>}
          {/* 2층: 지금 분석 중인 부위 — 진한 골드 + 은은한 골드 빛 */}
          {guide && (
            // 항목을 바꿀 때마다 그 부위 선이 살짝 떠오른다
            <motion.g
              key={itemId}
              style={{ filter: GLOW }}
              initial={{ opacity: 0 }}
              animate={{ opacity: ACTIVE_OPACITY }}
              transition={{ duration: 0.5 }}
            >
              {guide}
            </motion.g>
          )}
          </GuideScale.Provider>
        </svg>
        </MotionConfig>
      )}
    </div>
  );
}
