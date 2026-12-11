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
  /** 남자 고객 — 같은 남자 3D 모델의 앞·옆·뒤(900×1200)와 실루엣 6가지(600×1200, M·O·I·A·T·H) */
  male: {
    type: (t: BodyType) => `${BASE}/male/type-${t}.webp`,
    typeSide: (t: BodyType) => `${BASE}/male/type-${t}-side.webp`,
    typeBack: (t: BodyType) => `${BASE}/male/type-${t}-back.webp`,
    silhouette: (id: SilhouetteId) => `${BASE}/male/sil-${id.toLowerCase()}.webp`,
    /** 밸런스 체크 보기 사진 — 같은 남자 모델에서 그 부위만 자른 것 (300×240). 가슴·허리엉덩이는 옆모습 */
    balance: (part: BalanceKey, t: BodyType) => `${BASE}/male/balance-${part}-${t}.webp`,
    /** 남자 실루엣 대표 연예인 — celebs 목록 순서대로 (600×800) */
    celeb: (id: SilhouetteId, n: number) => `${BASE}/male/celeb-${id.toLowerCase()}-${n}.webp`,
  },
  type: (t: BodyType) => `${BASE}/type-${t}.webp`,
  /** 밸런스 체크 보기 사진 — 3D 모델에서 그 부위만 잘라낸 정사각형 (240×240) */
  balance: (part: BalanceKey, t: BodyType) => `${BASE}/balance-${part}-${t}.webp`,
  /** 밸런스 체크 옆모습 사진 — 골반·다리만 앞모습 아래에 같이 보여준다 (240×240) */
  balanceSide: (part: BalanceKey, t: BodyType) => `${BASE}/balance-${part}-side-${t}.webp`,
  /** 밸런스 체크 몸 중심 — 코~정강이로 자른 세로 사진 (360×600). 리포트 작은 아이콘은 기존 정사각형 그대로 */
  balanceCenterCrop: (t: BodyType) => `${BASE}/balance-center-crop-${t}.webp`,
  /** 밸런스 체크 다리 — 뒷모습(type-*-back)에서 엉덩이~발목을 자른 정사각형 (240×240) */
  balanceLegBack: (t: BodyType) => `${BASE}/balance-leg-back-${t}.webp`,
  /** 실루엣 대표 연예인 사진 — celebs 목록 순서대로 1, 2, 3 … (600×800) */
  celeb: (id: SilhouetteId, n: number) => `${BASE}/celeb-${id.toLowerCase()}-${n}.webp`,
  /** 같은 사람 옆모습 — 앞모습과 같은 크기·위치 (900×1200) */
  typeSide: (t: BodyType) => `${BASE}/type-${t}-side.webp`,
  /** 같은 사람 뒷모습 — 앞모습과 같은 크기·위치 (900×1200) */
  typeBack: (t: BodyType) => `${BASE}/type-${t}-back.webp`,
  silhouette: (id: SilhouetteId) => `${BASE}/sil-${id.toLowerCase()}.webp`,
  fabric: (name: string) => (FABRIC_SLUG[name] ? `${BASE}/fabric-${FABRIC_SLUG[name]}.webp` : null),
  /** 핏 가이드 옷 사진 — 선 그림 대신 배경 없는 제품컷 (240×240, 투명). 남자는 male/ 아래. 없으면 선 그림 */
  garment: (kind: string, t: BodyType, male = false) => `${BASE}/${male ? 'male/' : ''}fit-${kind}-${t}.webp`,
  /** 핏 가이드 넥라인 사진 — 목 부분만 보이게 자른 배경 없는 제품컷 (240×240, 투명). 없으면 선 그림 */
  neck: (name: string, male = false) => (NECK_SLUG[name] ? `${BASE}/${male ? 'male/' : ''}neck-${NECK_SLUG[name]}.webp` : null),
};

/** 넥라인 이름 → 사진 파일 이름 (neck-*.webp) */
const NECK_SLUG: Record<string, string> = {
  '브이': 'v', '유': 'u', '라운드': 'round', '오프숄더': 'off-shoulder', '스퀘어': 'square', '보트': 'boat', '오픈칼라': 'open-collar', '터틀넥': 'turtleneck',
};

/** 연예인 사진을 넣어 둔 실루엣과 장 수. 여기 없는 실루엣은 이름만 글자로 보인다. */
export const CELEB_PHOTOS: Partial<Record<SilhouetteId, number>> = { S: 4, M: 3, O: 4, I: 3, A: 3, Q: 3, T: 3, Y: 3, W: 3 };
/** 남자 실루엣 연예인 사진 장 수 (public/new/body/male/celeb-*.webp, 핀터레스트 참고 사진 — 사용 권리 확인 필요) */
export const MALE_CELEB_PHOTOS: Partial<Record<SilhouetteId, number>> = { M: 3, O: 1, I: 3, A: 2, T: 3, H: 3 };

/**
 * 실루엣별 BEST/WORST 아이템 사진 (public/new/body/items/, 세로 사진).
 * 아이템 이름 → 파일 이름(여러 장이면 크게 볼 때 나란히). 여기 없는 아이템은 선 그림이 나온다.
 * 핀터레스트에서 고른 참고 사진 — 고객에게 내보내기 전 사용 권리 확인 필요.
 */
export const ITEM_PHOTOS: Partial<Record<SilhouetteId, Record<string, string[]>>> = {
  S: {
    '슬림핏 원피스': ['s-slim-dress'],
    '크롭티': ['s-crop-tee'],
    '짧은 숏팬츠': ['s-short-pants'],
    '라인감 들어간 자켓': ['s-line-jacket'],
    '면 티셔츠': ['s-cotton-tee'],
    '펜슬 스커트': ['s-pencil-skirt'],
    '오버핏 자켓': ['s-oversize-jacket-1', 's-oversize-jacket-2'],
    '와이드 하이웨스트': ['s-wide-highwaist'],
    '더블브레스트': ['s-double-breasted'],
    '목선이 답답한 디자인': ['s-high-neck'],
    '너무 파인 넥': ['s-deep-neck'],
    '요철이 많은 디자인': ['s-ruffle'],
    '박시핏 셔츠': ['s-boxy-shirt'],
  },
  M: {
    '노멀웨이스트 길이 상의': ['m-normal-waist-top'],
    '너무 붙지 않는 H라인': ['m-h-line'],
    '세미 A라인 스커트': ['m-semi-a-skirt'],
    '슬림 부츠컷': ['m-slim-bootcut'],
    '원피스보다는 투피스': ['m-two-piece'],
    '플리츠 스커트': ['m-pleats'],
    '하이웨스트': ['m-high-waist'],
    // S형과 같은 아이템은 같은 사진을 같이 씀
    '목선이 답답한 디자인': ['s-high-neck'],
    '크롭티': ['s-crop-tee'],
    '요철이 많은 디자인': ['s-ruffle'],
    '박시핏 셔츠': ['s-boxy-shirt'],
  },
  O: {
    '정핏 자켓': ['o-fit-jacket'],
    '노멀웨이스트 기장감': ['o-normal-length'],
    'H라인 스커트': ['o-h-skirt'],
    '캐주얼 셔츠': ['o-casual-shirt'],
    '넥라인이 파인 면 티셔츠': ['o-open-neck-tee'],
    '여유 있는 소매': ['o-loose-sleeve'],
    '너무 많은 노출': ['o-exposure'],
    '어깨를 강조하는 홀터넥': ['o-halter'],
    '얇은 티(텐셀·리오셀)': ['o-thin-tee'],
    '과한 레이어드': ['o-layered'],
    '어중간한 7부 소매': ['o-three-quarter-sleeve'],
    '크롭티': ['s-crop-tee'],
    '두꺼운 벨트': ['o-thick-belt'],
    '두꺼운 기모 후드티': ['o-fleece-hoodie'],
  },
  I: {
    '부피감을 채워주는 디자인': ['i-volume'],
    '페플럼 라인': ['i-peplum'],
    '핀턱 와이드 팬츠': ['i-pintuck-wide'],
    '투피스': ['m-two-piece'],
    '반터틀넥 티': ['i-half-turtle'],
    '플리츠 스커트': ['m-pleats'],
    '너무 핏한 스타일': ['i-too-tight'],
    '오버 스타일': ['i-oversize'],
    '스키니진': ['i-skinny'],
    '박시핏 셔츠': ['s-boxy-shirt'],
    '긴 상의': ['i-long-top'],
    '래글런 디자인': ['i-raglan'],
  },
  A: {
    '허리라인을 잡아주는 디자인': ['a-waist-belt'],
    '크롭 A라인 원피스': ['a-crop-a-dress'],
    '맥시스커트': ['a-maxi-skirt'],
    '텐트 원피스': ['a-tent-dress'],
    '로우라이즈': ['a-low-rise'],
    // I형과 같은 아이템은 같은 사진을 같이 씀
    '페플럼': ['i-peplum'],
    '핀턱 와이드 팬츠': ['i-pintuck-wide'],
    '반터틀넥 티': ['i-half-turtle'],
    '플리츠 스커트': ['m-pleats'],
    '너무 핏한 스타일': ['i-too-tight'],
    '오버 스타일': ['i-oversize'],
    '긴 상의': ['i-long-top'],
    '래글런 디자인': ['i-raglan'],
  },
  Q: {
    '허리 강조 + 승마살 커버': ['q-waist-cover'],
    'H팬츠': ['q-h-pants'],
    '하트넥': ['q-heart-neck'],
    '샤 스커트': ['q-sheer-skirt'],
    '하체 강조': ['q-lower-fit'],
    // 다른 체형과 같은 아이템은 같은 사진을 같이 씀
    'H스커트': ['o-h-skirt'],
    '크롭티': ['s-crop-tee'],
    '페플럼 블라우스': ['i-peplum'],
    '오버 스타일': ['i-oversize'],
    '플리츠 스커트': ['m-pleats'],
    '와이드 팬츠': ['s-wide-highwaist'],
    '래글런 디자인': ['i-raglan'],
  },
  T: {
    '카고 디자인': ['t-cargo'],
    '오프숄더': ['t-off-shoulder'],
    '맥시 코트': ['t-maxi-coat'],
    '퍼프 소매': ['t-puff-sleeve'],
    // 다른 체형과 같은 아이템은 같은 사진을 같이 씀
    '(세미)와이드 핀턱 팬츠': ['i-pintuck-wide'],
    'A라인 · 플리츠 · 게더 · 티어드 스커트': ['m-pleats'],
    '너무 슬림한 핏': ['i-skinny'],
    '너무 딱 맞는 옷': ['i-too-tight'],
  },
  Y: {
    '로우게이지': ['y-low-gauge'],
    '과한 어깨 볼륨': ['y-power-shoulder'],
    // 다른 체형과 같은 아이템은 같은 사진을 같이 씀
    '레이어드': ['o-layered'],
    '오버핏': ['i-oversize'],
    '와이드 팬츠': ['s-wide-highwaist'],
    '박시핏': ['s-boxy-shirt'],
    '오프숄더': ['t-off-shoulder'],
    '홀터넥': ['o-halter'],
    '너무 핏한 옷': ['i-too-tight'],
    '퍼프 소매': ['t-puff-sleeve'],
    '너무 딱 맞는 옷': ['q-lower-fit'],
  },
  W: {
    '세로로 파인 네크라인': ['w-v-neck'],
    '부드러운 소재감': ['w-soft-knit'],
    '베이직 · 심플': ['w-basic'],
    '과한 허리 강조': ['w-waist-over'],
    // 다른 체형과 같은 아이템은 같은 사진을 같이 씀
    '허리라인을 살릴 수 있는 디자인': ['a-waist-belt'],
    '너무 핏한 옷': ['i-too-tight'],
    '과한 어깨 볼륨': ['y-power-shoulder'],
    '퍼프 소매': ['t-puff-sleeve'],
  },
};

/**
 * 남자 실루엣별 BEST·WORST 아이템 사진 (WORST 파일은 이름에 -w-) (public/new/body/male/items/, 600×800).
 * 핀터레스트에서 원장님이 고른 참고 사진 — 고객에게 내보내기 전 사용 권리 확인 필요.
 */
export const MALE_ITEM_PHOTOS: Partial<Record<SilhouetteId, Record<string, string[]>>> = {
  M: {
    '정핏 셔츠': ['m-regular-shirt', 'm-regular-shirt-2'],
    '테일러드 자켓': ['m-tailored-jacket'],
    '브이넥 하이게이지 니트': ['m-vneck-knit'],
    '센터프레스 슬랙스': ['m-pressed-slacks'],
    '화이트 티셔츠': ['m-white-tee'],
    '레더 자켓': ['m-leather-jacket'],
    '너무 넓은 와이드 팬츠': ['m-w-too-wide-pants'],  // Worst
    '과한 오버핏': ['m-w-oversize'],  // Worst
    '두꺼운 로우게이지 니트': ['m-w-chunky-knit'],  // Worst
    '터틀넥': ['m-w-turtleneck'],  // Worst
    '요철이 많은 디자인': ['m-w-busy-detail'],  // Worst
    '박시핏 셔츠': ['m-w-boxy-shirt'],  // Worst
  },
  O: {
    '정핏 자켓': ['o-regular-jacket'],
    '오픈칼라 셔츠': ['o-open-collar-shirt'],
    '노멀 기장 상의': ['o-normal-length-top'],
    '다크톤 셔츠': ['o-dark-shirt'],
    '센터프레스 슬랙스': ['o-pressed-slacks'],
    '앞을 여는 아우터': ['o-open-outer'],
    '몸에 붙는 티셔츠': ['o-w-tight-tee'],  // Worst
    '얇은 티셔츠': ['o-w-thin-tee'],  // Worst
    '두꺼운 기모 후드티': ['o-w-thick-hoodie'],  // Worst
    '과한 레이어드': ['o-w-over-layered'],  // Worst
    '크롭 기장 상의': ['o-w-crop-top'],  // Worst
    '두꺼운 벨트': ['o-w-thick-belt'],  // Worst
  },
  I: {
    '셔츠 위 얇은 니트 레이어드': ['i-shirt-knit-layer'],
    '하이게이지 니트': ['i-highgauge-knit'],
    '짧은 블루종': ['i-short-blouson'],
    '핀턱 슬랙스': ['i-pintuck-slacks'],
    '터틀넥': ['i-turtleneck'],
    '노카라 자켓': ['i-collarless-jacket'],
    '롱코트': ['i-w-long-coat'],  // Worst
    '두꺼운 가죽 자켓': ['i-w-heavy-leather'],  // Worst
    '과한 오버핏': ['i-w-oversize'],  // Worst
    '깊게 파인 브이넥': ['i-w-deep-vneck'],  // Worst
    '박시핏 셔츠': ['i-w-boxy-shirt'],  // Worst
    '드롭숄더': ['i-w-drop-shoulder'],  // Worst
  },
  A: {
    '어깨 패드가 살짝 있는 가디건': ['a-cardigan'],
    '짧은 블루종': ['a-short-blouson'],
    '상체 포인트 셔츠': ['a-point-shirt'],
    '하이웨이스트 턱 팬츠': ['a-tuck-pants'],
    '다크톤 하의': ['a-dark-bottom'],
    '셔츠 넣어 입기': ['a-tucked-shirt'],
    '긴 기장 상의': ['a-w-long-top'],  // Worst
    '로우라이즈': ['a-w-low-rise'],  // Worst
    '스키니진': ['a-w-skinny-jeans'],  // Worst
    '밝은 색 하의': ['a-w-light-bottom'],  // Worst
    '카고 팬츠': ['a-w-cargo-pants'],  // Worst
    '트렌치 코트': ['a-w-trench-coat'],  // Worst
  },
  T: {
    '(세미)와이드 핀턱 팬츠': ['t-wide-pintuck'],
    '카고 팬츠': ['t-cargo-pants'],
    '드롭숄더 셔츠': ['t-dropshoulder-shirt'],
    '로우게이지 니트': ['t-lowgauge-knit'],
    '워크 자켓': ['t-work-jacket'],
    '롱코트': ['t-long-coat'],
    '너무 슬림한 핏': ['t-w-too-slim'],  // Worst
    '어깨 패드 자켓': ['t-w-shoulder-pad'],  // Worst
    '스키니진': ['t-w-skinny-jeans'],  // Worst
    '짧고 컴팩트한 기장': ['t-w-short-compact'],  // Worst
  },
  H: {
    '레이어드': ['h-layered'],
    '오픈칼라 셔츠': ['h-open-collar-shirt'],
    '린넨 셔츠': ['h-linen-shirt'],
    '셔츠 자켓': ['h-shirt-jacket'],
    '스트레이트 데님': ['h-straight-denim'],
    '허리 위치를 잡아주는 기장': ['h-waist-length'],
    '과한 허리 강조': ['h-w-waist-emphasis'],  // Worst
    '너무 핏한 옷': ['h-w-too-fitted'],  // Worst
    '깊게 파인 셔츠': ['h-w-deep-shirt'],  // Worst
    '광택 있는 매끈한 소재': ['h-w-glossy'],  // Worst
  },
};

export function itemPhotos(id: SilhouetteId | undefined, name: string): string[] {
  const files = id ? ITEM_PHOTOS[id]?.[name] : undefined;
  return (files ?? []).map((f) => `${BASE}/items/${f}.webp`);
}

export function maleItemPhotos(id: SilhouetteId | undefined, name: string): string[] {
  const files = id ? MALE_ITEM_PHOTOS[id]?.[name] : undefined;
  return (files ?? []).map((f) => `${BASE}/male/items/${f}.webp`);
}

export function AssetImage({
  src, alt, width, height, dim = false, fluid = false, children,
}: {
  src: string | null;
  alt: string;
  width: number;
  height: number;
  /** 고르지 않은 항목처럼 흐리게 */
  dim?: boolean;
  /** 칸보다 크면 비율 그대로 줄이기 (이미지 비율 = width:height 일 때만) */
  fluid?: boolean;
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
      // fluid: 칸이 좁으면(휴대폰) 비율을 지킨 채 칸 너비에 맞춰 줄어든다.
      style={{ display: 'block', width, height: fluid ? 'auto' : height, maxWidth: fluid ? '100%' : undefined, objectFit: 'cover', opacity: dim ? 0.4 : 1 }}
    />
  );
}
