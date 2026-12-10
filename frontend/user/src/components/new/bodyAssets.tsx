'use client';

// 체형 리포트 실사/일러스트 이미지 슬롯.
// public/new/body/ 에 파일을 넣으면 그 이미지를, 없으면 기존 SVG(children)를 그린다.
// → 이미지를 하나씩 채워 넣어도 화면이 깨지지 않는다. 파일 목록과 생성 프롬프트는
//   public/new/body/README.md 참고.

import React, { useCallback, useState } from 'react';
import type { BalanceKey, BodyType } from './bodyTypeData';
import type { SilhouetteId } from './bodyTypeGuide';

const BASE = '/new/body';

/** 한 번 404 난 경로는 다시 요청하지 않는다. */
const missing = new Set<string>();

const FABRIC_SLUG: Record<string, string> = {
  '캐시미어': 'cashmere', '실크': 'silk', '면': 'cotton', '울': 'wool', '데님': 'denim',
  '가죽': 'leather', '하드한 가죽': 'hard-leather', '스웨이드': 'suede', '무스탕': 'shearling',
  '레이스': 'lace', '퍼': 'fur', '트위드': 'tweed', '쉬폰': 'chiffon', '오간자': 'organza',
  '앙고라': 'angora', '폴리': 'polyester', '폴리에스테르': 'polyester',
  '로우게이지': 'lowgauge-knit', '로우게이지 니트': 'lowgauge-knit',
  '마': 'hemp', '린넨': 'linen', '코듀로이': 'corduroy', '골덴': 'corduroy',
};

export const bodyAsset = {
  type: (t: BodyType) => `${BASE}/type-${t}.webp`,
  /** 밸런스 체크 보기 사진 — 3D 모델에서 그 부위만 잘라낸 정사각형 (240×240) */
  balance: (part: BalanceKey, t: BodyType) => `${BASE}/balance-${part}-${t}.webp`,
  /** 밸런스 체크 옆모습 사진 — 골반·다리만 앞모습 아래에 같이 보여준다 (240×240) */
  balanceSide: (part: BalanceKey, t: BodyType) => `${BASE}/balance-${part}-side-${t}.webp`,
  /** 밸런스 체크 몸 중심 — 코~정강이로 자른 세로 사진 (360×600). 리포트 작은 아이콘은 기존 정사각형 그대로 */
  balanceCenterCrop: (t: BodyType) => `${BASE}/balance-center-crop-${t}.webp`,
  silhouette: (id: SilhouetteId) => `${BASE}/sil-${id.toLowerCase()}.webp`,
  fabric: (name: string) => (FABRIC_SLUG[name] ? `${BASE}/fabric-${FABRIC_SLUG[name]}.webp` : null),
};

export function AssetImage({
  src, alt, width, height, dim = false, children,
}: {
  src: string | null;
  alt: string;
  width: number;
  height: number;
  /** 고르지 않은 항목처럼 흐리게 */
  dim?: boolean;
  /** 이미지가 없을 때 그릴 것 (기존 SVG) */
  children: React.ReactNode;
}) {
  const [failed, setFailed] = useState(() => !src || missing.has(src));
  // 하이드레이션 전에 이미 404 가 났으면 onError 가 안 불린다 — 붙는 순간 한 번 확인.
  const ref = useCallback((el: HTMLImageElement | null) => {
    if (src && el && el.complete && el.naturalWidth === 0) { missing.add(src); setFailed(true); }
  }, [src]);
  if (failed || !src) return <>{children}</>;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- PDF(html2canvas) 캡처에 그대로 찍히도록 일반 img
    <img
      ref={ref}
      src={src}
      alt={alt}
      width={width}
      height={height}
      onError={() => { missing.add(src); setFailed(true); }}
      style={{ display: 'block', width, height, objectFit: 'cover', opacity: dim ? 0.4 : 1 }}
    />
  );
}
