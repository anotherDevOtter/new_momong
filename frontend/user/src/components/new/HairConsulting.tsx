import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { BrandHeader } from './BrandHeader';
import { FORM, PROP, MONO, imapFor, imapPos, dominantOf, dominantIdx } from './faceAnalysisData';
import { recommendedOptions } from './hairPrescription';
// 스타일 제안 사진은 옵션 id 로 찾는다 — /new/style/<축>-<옵션id>.png
// (시안이 준 A4 시트 4장에서 옵션별로 잘라낸 것. 시트 통짜를 쓰면 카드마다 같은 그림이 나온다.)
//
// 남자 고객은 /new/style/male/<축>-<옵션id>.jpg 를 쓴다. 남자 사진이 아직 없는 칸은
// 여자 사진을 그대로 보여준다 — 받은 사진부터 채워 넣는 중이다. (2026-12-02)
const MALE_STYLE_PHOTOS: Record<string, string[]> = {
  bangs: ['part', 'down', 'pomade'],
  weight: ['heavy', 'medium', 'light'],
  curl: ['straight', 'ccurl', 'wave'],
  parting: ['55', '64', '73'],
  length: ['short', 'medium', 'long'],
};
const stylePhoto = (axis: string, id: string, male = false) =>
  male && MALE_STYLE_PHOTOS[axis]?.includes(id)
    ? `/new/style/male/${axis}-${id}.jpg`
    : `/new/style/${axis}-${id}.png`;
/** 남자 사진이 들어온 축은 남자 시안에 있는 옵션만 보여준다 (예: 컬은 스트레이트·C컬·웨이브 3개) */
function optionsFor<T extends { id: string; male?: boolean }>(axis: string, opts: readonly T[], male: boolean): T[] {
  const ids = male ? MALE_STYLE_PHOTOS[axis] : undefined;
  // 남자 전용 선택지(male: true)는 여자 고객에게 보이지 않는다
  return ids ? opts.filter(o => ids.includes(o.id)) : opts.filter(o => !o.male);
}

const imgHairMap = '/new/hair-map.png';

// 마커 색 — 고유미는 브랜드 금색, 추구미는 확실히 구분되는 딥틸.
// 예전엔 둘 다 금색이라 '강조 활용' 일 때 두 마커가 같은 색으로 보였다 (2026-09-06).
// 3×3 이미지맵 표식 색 — 원래대로 금색(고유미) · 청록(추구미)
const OWN_COLOR = '#B8963C';
const TARGET_COLOR = '#1F6F63';
const TARGET_COLOR_DARK = '#155048';

// 헤어이미지맵(사진 시트) 표식 색. 사진 위에 얹히는 표식이라 사진과 부딪히지
// 않는 버건디 한 계열로 간다 — 고유미/추구미는 실선·점선으로 구분된다. (2026-09-12)
const HAIR_MAP_COLOR = '#7B2E3B';
const HAIR_MAP_COLOR_DARK = '#5E2230';
const imgHairMap37 = '/new/hair-map-37.png';
// 남자 맵은 tools/compose-male-hair-map.py 로 만든다 (여자 맵과 칸·축 위치가 같다).
// 사분면 4개(WS·CS·WH·CH) 사진이 모두 들어와 켰다 (2026-12-03).
const MALE_HAIR_MAP_READY = true;
const imgHairMap37Male = '/new/male/hair-map-37.png';

/**
 * 헤어스타일 가이드 — 이미지타입별 스타일 사진 모음.
 * 시안3(figma/1way (Copy) 3) 의 n·ws·wh·cs·ch 를 옮겨왔다.
 * 원본 아래에 붙어 있던 CONSULTING NOTE 문구는 임시로 만든 것이라 잘라냈다. (2026-09-11)
 */
const STYLE_GUIDES = [
  { key: 'nutral',   en: 'NUTRAL',   img: '/new/style-guide-nutral.png' },
  { key: 'cute',     en: 'CUTE',     img: '/new/style-guide-cute.png' },
  { key: 'feminine', en: 'FEMININE', img: '/new/style-guide-feminine.png' },
  { key: 'fresh',    en: 'FRESH',    img: '/new/style-guide-fresh.png' },
  { key: 'modern',   en: 'MODERN',   img: '/new/style-guide-modern.png' },
] as const;
// 남자 고객 탭 — 남자 3×3 표(MALE_IMAP)에 맞춰 FEMININE→GENTLE, MODERN→MASCULINE.
// 남자 시트는 tools/compose-male-style-guide.py 로 만든다 (/new/male/style-guide-<key>.png).
// 사진 8칸이 다 채워진 타입만 READY 에 넣어 켠다 — 그 전엔 같은 자리 여자 시트를 보여준다.
// 완료: 5종 모두 (2026-12-03)
const MALE_STYLE_GUIDES = [
  { key: 'nutral',    en: 'NUTRAL',    img: '/new/style-guide-nutral.png' },
  { key: 'cute',      en: 'CUTE',      img: '/new/style-guide-cute.png' },
  { key: 'gentle',    en: 'GENTLE',    img: '/new/style-guide-feminine.png' },
  { key: 'fresh',     en: 'FRESH',     img: '/new/style-guide-fresh.png' },
  { key: 'masculine', en: 'MASCULINE', img: '/new/style-guide-modern.png' },
] as const;
const MALE_STYLE_GUIDES_READY: string[] = ['fresh', 'gentle', 'masculine', 'nutral', 'cute'];
const styleGuideImg = (key: string, img: string, male: boolean) =>
  male && MALE_STYLE_GUIDES_READY.includes(key) ? `/new/male/style-guide-${key}.png` : img;
const imgDamage1 = '/new/damage-1.png';
const imgDamage2 = '/new/damage-2.png';
const imgDamage3 = '/new/damage-3.png';
const imgDamage4 = '/new/damage-4.png';
const imgDamage5 = '/new/damage-5.png';
const imgDamage6 = '/new/damage-6.png';
/** 이 화면에서 디자이너가 고른 값 — 저장용으로 상위에 올린다. */
export interface HairConsultingData {
  /** 현재 이미지타입 (자동 판정) */
  currentType: { en: string; ko: string } | null;
  /** 목표로 고른 이미지타입 (3×3 맵에서 클릭) */
  targetType: { en: string; ko: string } | null;
  /** 스타일 제안 5개 축 — 축마다 여러 개를 고를 수 있다 (2026-09-12).
   *  예전 기록은 축마다 id 하나(문자열)라 두 꼴을 모두 받는다 — styleIds() 로 편다. */
  style: {
    bangs: StyleSel;
    parting: StyleSel;
    length: StyleSel;
    curl: StyleSel;
    color: StyleSel;
    /** 무게감 — 남자 고객만 고른다 (2026-12-06). 여자 · 예전 기록에는 없다 */
    weight?: StyleSel;
  };
  /** 모질 4개 축 (damage · thickness · density · curl) */
  condition: Record<string, string | null>;
}

interface Props {
  posMap: Record<string, number>;
  onNext: () => void;
  onBack?: () => void;
  /** 선택이 바뀔 때마다 상위로 보고 — 저장은 page.tsx 가 한다 */
  onChange?: (data: HairConsultingData) => void;
  /** 저장된 상담을 다시 열 때 복원할 값 (같은 날 기록만) */
  initial?: HairConsultingData | null;
  /** 고객 성별 — 남자면 스타일 제안 사진을 남자 사진으로 바꾼다 */
  gender?: 'female' | 'male';
  /**
   * 'fit' — FIT-NEW 의 'FIT 헤어스타일 제안' 화면 (2026-10-28).
   * 얼굴 분석이 없는 흐름이라 이미지맵·헤어스타일 가이드를 빼고 모질 + 스타일 제안만 보인다.
   * posMap 은 {} 로 넘긴다 — 판정이 없으면 얼굴 기반 추천 뱃지도 뜨지 않는다.
   */
  variant?: 'full' | 'fit';
}

// ── Option data ───────────────────────────────────────────────────────

export const BANGS_OPTIONS = [
  { id: 'full',       label: '풀뱅',    tags: ['시크한', '귀여운'] },
  { id: 'choppy',     label: '처피뱅',  tags: ['유니크한', '귀여운'] },
  { id: 'seethrough', label: '시스루뱅', tags: ['여성스러운', '내추럴한'] },
  { id: 'side',       label: '사이드뱅', tags: ['여성스러운', '화려한'] },
  { id: 'wispy',      label: '잔머리',  tags: ['발랄한', '세련된'] },
  { id: 'stick',      label: '스틱뱅',  tags: ['시크한', '유니크한'] },
  // 남자 전용 — 남자 고객 화면에만 나온다 (2026-12-06)
  { id: 'part',       label: '가르마',   tags: ['깔끔한', '지적인'], male: true },
  { id: 'down',       label: '내린머리', tags: ['부드러운', '귀여운'], male: true },
  { id: 'pomade',     label: '포마드',   tags: ['세련된', '남성스러운'], male: true },
] as { id: string; label: string; tags: string[]; male?: boolean }[];

/** 남자 고객 화면·리포트에서 쓰는 태그 — 여자 문구(여성스러운 · 섹시한 …) 대신 (2026-12-06) */
const MALE_TAGS: Record<string, string[]> = {
  'parting:55': ['내추럴한', '깔끔한'],
  'parting:64': ['단정한', '지적인'],
  'parting:73': ['세련된', '남성스러운'],
  'length:short': ['깔끔한', '시원한', '스포티한'],
  'length:medium': ['내추럴한', '부드러운', '트렌디한'],
  'length:long': ['자유로운', '개성있는', '분위기있는'],
  'curl:straight': ['깔끔한', '단정한', '시크한'],
  'curl:ccurl': ['자연스러운', '부드러운'],
  'curl:wave': ['볼륨감있는', '트렌디한', '멋스러운'],
};
/** 성별에 맞는 태그 */
export function tagsFor(axis: string, opt: { id: string; tags: readonly string[] }, male: boolean): string[] {
  return [...((male && MALE_TAGS[`${axis}:${opt.id}`]) || opt.tags)];
}

export const PARTING_OPTIONS = [
  { id: '55', label: '5:5 가르마', tags: ['내추럴한', '깔끔한'] },
  { id: '64', label: '6:4 가르마', tags: ['여성스러운', '깔끔한'] },
  { id: '73', label: '7:3 가르마', tags: ['화려한', '섹시한'] },
];

export const LENGTH_OPTIONS = [
  { id: 'short',  label: '숏',    tags: ['귀여운', '세련된', '보이쉬'] },
  { id: 'bob',    label: '단발',  tags: ['귀여운', '깔끔한', '우아한'] },
  { id: 'medium', label: '미디움', tags: ['내추럴한', '지적인', '차분한'] },
  { id: 'long',   label: '롱',    tags: ['여성스러운', '화려한'] },
];

export const CURL_OPTIONS = [
  { id: 'straight', label: '스트레이트', tags: ['깔끔한', '세련된', '청순한'] },
  { id: 'wave',     label: '웨이브',    tags: ['여성스러운', '화려한', '러블리한'] },
  { id: 'ccurl',    label: 'C컬',       tags: ['차분한', '깔끔한'] },
  { id: 'scurl',    label: 'S컬',       tags: ['여성스러운', '내추럴한'] },
  { id: 'cscurl',   label: 'CS컬',      tags: ['여성스러운', '세련된'] },
];

// 무게감 — 남자 고객 전용 축 (2026-12-06)
export const WEIGHT_OPTIONS = [
  { id: 'heavy',  label: '무거운', tags: ['차분한', '묵직한'] },
  { id: 'medium', label: '중간',   tags: ['자연스러운', '깔끔한'] },
  { id: 'light',  label: '가벼운', tags: ['산뜻한', '경쾌한'] },
];

export const COLOR_OPTIONS = [
  {
    id: 'tonedown',
    code: '#6B5B4E',
    label: '톤다운',
    tags: ['차분한', '고급스러운', '안정감'],
    desc: '차분하고 고급스러운 분위기로 피부 톤을 안정감 있게 연출',
  },
  {
    id: 'toneup',
    code: '#A1866C',
    label: '톤업',
    tags: ['화사한', '생기있는', '밝은인상'],
    desc: '얼굴빛을 화사하게 밝혀주는 컬러로 생기 있고 밝은 인상 연출',
  },
  {
    id: 'roots',
    code: '#5A4A40',
    label: '뿌리',
    tags: ['자연스러운', '연결감', '밸런스'],
    desc: '자연스러운 뿌리 연결로 전체적인 컬러 밸런스 유지',
  },
  {
    id: 'bleach',
    code: '#D0B896',
    label: '탈색',
    tags: ['밝고 투명한', '세련된', '탈색 베이스'],
    desc: '밝고 투명한 컬러 표현을 위한 탈색 베이스',
  },
  {
    id: 'keep',
    code: '#2E2420',
    label: '현재 상태 유지',
    tags: ['자연스러운', '건강한', '유지 관리'],
    desc: '지금의 컬러를 건강하게 유지하며 윤기와 톤 케어',
  },
];

// 리포트가 저장된 옵션 id(full · 55 · short …)를 사람이 읽는 이름으로 되돌릴 때 쓴다.
// 화면과 리포트가 같은 표를 보게 해서 문구가 갈라지지 않도록 한다.
export const STYLE_AXES = {
  bangs:   { title: '앞머리', options: BANGS_OPTIONS },
  parting: { title: '가르마', options: PARTING_OPTIONS },
  length:  { title: '길이',   options: LENGTH_OPTIONS },
  curl:    { title: '컬',     options: CURL_OPTIONS },
  weight:  { title: '무게감', options: WEIGHT_OPTIONS },
  color:   { title: '컬러',   options: COLOR_OPTIONS },
} as const;

export type StyleAxis = keyof typeof STYLE_AXES;

/** 한 축의 선택. 예전 기록은 문자열 하나, 지금은 배열 */
export type StyleSel = string | string[] | null;

/** 어느 꼴로 저장돼 있든 id 배열로 편다 */
export function styleIds(v: StyleSel | undefined): string[] {
  if (!v) return [];
  return (Array.isArray(v) ? v : [v]).filter(Boolean);
}

/** 한 축에서 고른 것 전부를 { 이름, 태그 } 로 */
export function styleOptionsOf(axis: StyleAxis, v: StyleSel | undefined) {
  return styleIds(v)
    .map(id => STYLE_AXES[axis].options.find(o => o.id === id))
    .filter((o): o is NonNullable<typeof o> => !!o)
    .map(o => ({ label: o.label, tags: [...o.tags] }));
}

/** 옵션 id → { 이름, 태그 }. 없는 id 면 null. */
export function styleOptionOf(axis: StyleAxis, id: string | null | undefined) {
  if (!id) return null;
  const found = STYLE_AXES[axis].options.find((o) => o.id === id);
  return found ? { label: found.label, tags: [...found.tags] } : null;
}

// ── Hair Condition Data ───────────────────────────────────────────────

export const DAMAGE_LEVELS = [
  { id: '1', label: '건강모',   pct: '0 ~ 20%',   desc: '큐티클이 촘촘하고\n탄력이 있는 건강한 모발',         cuticleFill: 0.1 },
  { id: '2', label: '약손상',   pct: '20 ~ 40%',  desc: '약간의 큐티클 손상이 있으며\n컬러/열 시술 이력이 있는 모발', cuticleFill: 0.3 },
  { id: '3', label: '중손상',   pct: '40 ~ 60%',  desc: '큐티클 일부 손상과\n거칠어짐이 느껴지는 모발',        cuticleFill: 0.5 },
  { id: '4', label: '강손상',   pct: '60 ~ 80%',  desc: '큐티클 손상이 심하고\n푸석함과 끊어짐이 있는 모발',    cuticleFill: 0.68 },
  { id: '5', label: '극손상',   pct: '80 ~ 100%', desc: '큐티클이 대부분 손실되고\n탄력 저하가 심한 모발',       cuticleFill: 0.85 },
  { id: '6', label: '초극손상', pct: '100% 이상', desc: '심한 손상으로 끊어짐이 잦고\n매우 건조한 모발',         cuticleFill: 1.0 },
];

export const DAMAGE_DETAIL: Record<string, {
  cuticle: number; elastic: number; moisture: number; shine: number; breakage: number;
  cuticleLabel: string; elasticLabel: string; moistureLabel: string; shineLabel: string; breakageLabel: string;
  guide: string;
}> = {
  '1': { cuticle:1, elastic:5, moisture:5, shine:5, breakage:1, cuticleLabel:'닫힘',    elasticLabel:'우수',      moistureLabel:'풍부',   shineLabel:'우수',   breakageLabel:'없음',    guide:'모발 상태가 매우 건강합니다. 어떤 화학 시술도 부담 없이 진행 가능하며, 현재 관리 루틴을 유지하세요.' },
  '2': { cuticle:2, elastic:3, moisture:3, shine:3, breakage:2, cuticleLabel:'약간 열림', elasticLabel:'보통',     moistureLabel:'보통',   shineLabel:'보통',   breakageLabel:'약간 있음', guide:'열·화학 시술 시 손상 가능성이 있으므로, 보습 및 단백질 케어를 병행하고 시술 간격을 조절하는 것이 좋습니다.' },
  '3': { cuticle:3, elastic:2, moisture:2, shine:2, breakage:3, cuticleLabel:'부분 열림', elasticLabel:'저하',     moistureLabel:'건조',   shineLabel:'저하',   breakageLabel:'보통',    guide:'추가 화학 시술 전 집중 트리트먼트가 필요합니다. 열 시술 온도를 낮추고 단백질 앰플 처치를 권장합니다.' },
  '4': { cuticle:4, elastic:2, moisture:2, shine:1, breakage:4, cuticleLabel:'많이 열림', elasticLabel:'많이 저하', moistureLabel:'많이 건조', shineLabel:'거의 없음', breakageLabel:'많음', guide:'화학 시술은 최소화하고 집중 복구 케어에 집중하세요. 스팀 트리트먼트와 케라틴 처치를 우선 권장합니다.' },
  '5': { cuticle:5, elastic:1, moisture:1, shine:1, breakage:4, cuticleLabel:'심각',    elasticLabel:'없음',      moistureLabel:'극건조', shineLabel:'없음',   breakageLabel:'심함',    guide:'화학 시술은 피하고 단계적인 복구 프로그램이 필요합니다. 전문 트리트먼트 집중 시술을 권장합니다.' },
  '6': { cuticle:5, elastic:1, moisture:1, shine:1, breakage:5, cuticleLabel:'완전 손상', elasticLabel:'없음',     moistureLabel:'없음',   shineLabel:'없음',   breakageLabel:'극심',    guide:'즉각적인 복구 처치가 필요합니다. 화학 시술은 절대 금지이며 커트를 통한 손상 제거가 가장 효과적입니다.' },
};

export const CONDITION_SECTIONS = [
  {
    key: 'thickness',
    axisLabel: '굵기',
    levels: [
      { id: 'fine',   label: '가는 모발', tag: '얇음',   photo: '/new/cond-thickness-1.png', desc: '모발이 얇고 힘이 부족해\n볼륨이 쉽게 가라앉는 타입' },
      { id: 'medium', label: '보통 모발', tag: '보통',   photo: '/new/cond-thickness-2.png', desc: '일반적인 모발 두께로\n밸런스가 좋은 타입' },
      { id: 'coarse', label: '굵은 모발', tag: '두꺼움', photo: '/new/cond-thickness-3.png', desc: '모발이 두껍고 탄탄해\n무게감이 느껴지는 타입' },
    ],
    note: '모발 굵기는 볼륨감과 질감 표현에 영향을 줍니다. 가는 모발은 볼륨 펌이나 레이어드 컷, 굵은 모발은 질감 정리나 슬라이싱이 도움이 됩니다.',
  },
  {
    key: 'density',
    axisLabel: '숱 밀도',
    levels: [
      { id: 'thin',   label: '적은 숱', tag: '낮음', photo: '/new/cond-density-1.png', desc: '두피가 비어 보이고\n모발 사이 간격이 넓은 상태' },
      { id: 'normal', label: '보통',    tag: '보통', photo: '/new/cond-density-2.png', desc: '일반적인 숱 밀도' },
      { id: 'thick',  label: '많은 숱', tag: '높음', photo: '/new/cond-density-3.png', desc: '두피가 거의 보이지 않고\n모발이 촘촘한 상태' },
    ],
    note: '숱이 적은 경우에는 실루엣과 무게감을 조절합니다. 숱이 많은 경우에는 숱이 적어 보일 수 있는 층내기나 레이어드를 권장합니다.',
  },
  {
    key: 'curl',
    axisLabel: '곱슬',
    // 2026-09-10 시안2 기준으로 4단계(직모·부시시·형태·저항성) → 3단계로 정리했다.
    levels: [
      { id: 'straight', label: '직모',      tag: '낮음', photo: '/new/cond-curl-1.png', desc: '곧고 매끈한 모발로\n차분하고 정돈된 타입' },
      { id: 'semi',     label: '반곱슬',    tag: '보통', photo: '/new/cond-curl-2.png', desc: '자연스러운 굴곡이 있어\n볼륨과 결이 함께 느껴지는 타입' },
      { id: 'strong',   label: '강한 곱슬', tag: '높음', photo: '/new/cond-curl-3.png', desc: '굽이침이 뚜렷하고\n부스스함과 볼륨감이 큰 타입' },
    ],
    note: '곱슬 정도는 실루엣과 질감 표현에 큰 영향을 줍니다. 직모는 C컬이나 볼륨펌, 반곱슬은 결 정리, 강한 곱슬은 매직이나 질감 조절이 도움됩니다.',
  },
];

/**
 * 모질 4축(damage · thickness · density · curl) 에서 고른 값을 찾는다.
 * 리포트 5페이지와 이 화면이 같은 표를 보게 하려고 여기 둔다 — styleOptionOf 과 짝이다.
 */
export function conditionOptionOf(axis: string, id: string | null | undefined) {
  if (!id) return null;
  if (axis === 'damage') {
    const level = DAMAGE_LEVELS.find((l) => l.id === id);
    return level ? { label: level.label, note: level.pct } : null;
  }
  const section = CONDITION_SECTIONS.find((sec) => sec.key === axis);
  const level = section?.levels.find((l) => l.id === id);
  return level ? { label: level.label, note: level.desc } : null;
}

// 리포트에 쓰는 축 이름. 화면의 탭 이름과 같다.
export const CONDITION_AXES: { key: string; title: string }[] = [
  { key: 'damage',    title: '손상도' },
  { key: 'thickness', title: '굵기'   },
  { key: 'density',   title: '숱'     },
  { key: 'curl',      title: '곱슬'   },
];

// ── Main component ────────────────────────────────────────────────────

/**
 * 헤어이미지맵(사진 시트) 위에 찍는 위치 표식.
 * 3×3 이미지맵의 마커와 같은 의미 — 실선은 고유미, 점선 이중링은 추구미.
 */
function MapPin({
  left,
  top,
  tone,
}: {
  left: string;
  top: string;
  tone: 'own' | 'target';
}) {
  // 사진 위에는 표식만 얹는다. 이름표를 사진 위에 두면 얼굴을 가려서
  // 맵 아래 범례로 뺐다 (2026-09-11).
  // 흰 링 안에 채워진 점 — 고유미·추구미 모양을 같게 두고 구분은 범례가 한다 (2026-09-12)
  const color = tone === 'own' ? HAIR_MAP_COLOR : HAIR_MAP_COLOR_DARK;
  return (
    <div
      className="absolute pointer-events-none"
      style={{ left, top, transform: 'translate(-50%, -50%)', zIndex: 2 }}
    >
      <div
        className="rounded-full flex items-center justify-center"
        style={{
          width: 34,
          height: 34,
          border: '2px solid rgba(255,255,255,0.95)',
          background: 'rgba(255,255,255,0.10)',
        }}
      >
        <div className="rounded-full" style={{ width: 13, height: 13, background: color }} />
      </div>
    </div>
  );
}

/** 범례 한 줄 — 링 모양 · 이름 · 고른 타입 */
function MapLegendItem({ tone, label, type }: { tone: 'own' | 'target'; label: string; type: { en: string; ko: string } | null }) {
  const color = tone === 'own' ? HAIR_MAP_COLOR : HAIR_MAP_COLOR_DARK;
  return (
    <div className="flex items-center gap-2">
      <span
        className="rounded-full inline-block"
        style={{ width: 13, height: 13, border: `2px ${tone === 'own' ? 'solid' : 'dashed'} ${color}` }}
      />
      <span style={{ fontFamily: MONO, fontSize: 8, letterSpacing: '0.18em', color: '#AAAAAA' }}>{label}</span>
      <span style={{ fontSize: 11, color: type ? '#111111' : '#CCCCCC', fontWeight: 500 }}>
        {type ? `${type.en} · ${type.ko}` : '미선택'}
      </span>
    </div>
  );
}

/** 헤어이미지맵 아래 범례 — 어느 링이 무엇인지 여기서 읽는다 */
function MapLegend({
  own,
  target,
}: {
  own: { en: string; ko: string } | null;
  target: { en: string; ko: string } | null;
}) {
  return (
    <div className="flex items-center justify-center gap-7 mt-3">
      <MapLegendItem tone="own" label="고유미" type={own} />
      <MapLegendItem tone="target" label="추구미" type={target} />
    </div>
  );
}

export function HairConsulting({ posMap, onNext, onBack, onChange, initial, gender, variant = 'full' }: Props) {
  const fit = variant === 'fit';
  const isMale = gender === 'male';
  // 3×3 이미지타입 — 남자 고객은 남자용 이름·키워드 (칸 위치는 같다)
  const IMAP = imapFor(gender);
  const GUIDES = isMale ? MALE_STYLE_GUIDES : STYLE_GUIDES;
  const formDominant = dominantOf(FORM, posMap);
  const propDominant = dominantOf(PROP, posMap);

  // 칸도 라벨과 같은 다수결에서 나온다 (7.14 Layer 1). 조준점은 (row+0.5)·(col+0.5) 로 칸 중앙에 찍히므로
  // 점·칸·라벨 셋이 항상 같은 판정을 가리킨다.
  const colIdx = dominantIdx(FORM, posMap);   // null = 형태축을 판정할 근거가 없다
  const rowIdx = dominantIdx(PROP, posMap);
  const measured = colIdx != null && rowIdx != null;
  // 미측정일 때는 아무것도 그리지 않는다. 아래 숫자는 계산이 터지지 않게 두는 자리표시일 뿐이다.
  const col = colIdx ?? 1;
  const row = rowIdx ?? 1;
  const imageType = measured ? IMAP[row][col] : null;

  // 8.10 Layer 5 헤어 처방에서 나온 추천 옵션. 얼굴 판정이 없으면 추천도 없다.
  const rec = recommendedOptions(colIdx, rowIdx);
  // 헤어 시트 사진으로 확정된 칸(코너 4칸)만 추천을 띄운다.
  // 문서가 "규칙 생성 · 사진 미검증" 이라고 표시한 5칸은 아무 표시도 하지 않는다.
  const isRecommended = (axis: 'bangs' | 'length' | 'curl', id: string) =>
    !!rec && rec.verified && rec[axis].includes(id);

  // 추구미 칸도 복원한다 — 저장에는 타입 이름만 있어 맵에서 위치를 되찾는다
  const [selectedCell, setSelectedCell] = useState<[number, number] | null>(() => {
    const en = initial?.targetType?.en;
    if (!en) return null;
    // 남녀 표 둘 다에서 찾는다 — 예전 남자 기록에 여자 표 이름이 남아 있어도 같은 칸으로 (2026-12-07)
    const pos = imapPos(en);
    return pos ? [pos.row, pos.col] : null;
  });
  // 헤어이미지맵 확대 — 사진이 작아 잘 안 보인다는 요청 (2026-09-11)
  const [mapZoomOpen, setMapZoomOpen] = useState(false);
  const [activeGuide, setActiveGuide] = useState<string>('nutral');

  // Esc 로 닫는다 — 얼굴 사진 확대와 같은 조작
  useEffect(() => {
    if (!mapZoomOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMapZoomOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mapZoomOpen]);
  const targetRow = selectedCell?.[0];
  const targetCol = selectedCell?.[1];
  const targetType = (targetRow != null && targetCol != null) ? IMAP[targetRow][targetCol] : null;

  const getApproach = (tRow: number, tCol: number): 'accentuate' | 'cover' => {
    const dr = Math.abs(tRow - row);
    const dc = Math.abs(tCol - col);
    if (dr === 0 && dc === 0) return 'accentuate';
    if ((dr === 1 && dc === 0) || (dr === 0 && dc === 1)) return 'accentuate';
    return 'cover';
  };

  // 강조 활용 · 커버 중화는 고유미에서 얼마나 떨어진 칸인지로 나온다.
  // 고유미가 미측정이면 기준점이 없으므로 판단하지 않는다.
  const approach = (measured && targetRow != null && targetCol != null) ? getApproach(targetRow, targetCol) : null;

  const [showHairMap, setShowHairMap] = useState(false);
  const [activeStyle, setActiveStyle] = useState<'bangs' | 'parting' | 'length' | 'curl' | 'weight' | 'color'>('bangs');
  // 스타일 제안은 축마다 중복선택 (2026-09-12) — 같은 걸 다시 누르면 빠진다
  const [selectedBangs, setSelectedBangs] = useState<string[]>(styleIds(initial?.style?.bangs));
  const [selectedParting, setSelectedParting] = useState<string[]>(styleIds(initial?.style?.parting));
  const [selectedLength, setSelectedLength] = useState<string[]>(styleIds(initial?.style?.length));
  const [selectedCurl, setSelectedCurl] = useState<string[]>(styleIds(initial?.style?.curl));
  const [selectedColor, setSelectedColor] = useState<string[]>(styleIds(initial?.style?.color));
  const [selectedWeight, setSelectedWeight] = useState<string[]>(styleIds(initial?.style?.weight));
  const toggleIn = (set: React.Dispatch<React.SetStateAction<string[]>>) => (id: string) =>
    set(prev => (prev.includes(id) ? prev.filter(v => v !== id) : [...prev, id]));
  const [activeCondition, setActiveCondition] = useState<'damage' | 'thickness' | 'density' | 'curl'>('damage');
  const [selectedConditions, setSelectedConditions] = useState<Record<string, string | null>>(initial?.condition ?? {});

  /**
   * 컬러 추천(RECOMMENDED 뱃지).
   * 지금 근거로 쓸 수 있는 것은 모발 손상도뿐이다 — 4단계(강손상) 부터는 이 화면의 진단 문구가
   * "화학 시술은 최소화" · "화학 시술 절대 금지" 라고 이미 못박고 있어서, 그때는 '현재 상태 유지'
   * 를 권한다. 그 밖의 경우는 아직 추천 근거가 없으므로 뱃지를 띄우지 않는다.
   * (8.10 문서의 헤어 처방 엔진이 들어오면 그 결과로 바꾼다.)
   */
  const damageLevel = Number(selectedConditions['damage'] ?? 0);
  const recommendedColor = damageLevel >= 4 ? 'keep' : null;

  // 선택이 바뀔 때마다 상위로 보고한다. 이 화면은 시안에서 그대로 가져와
  // 값을 자기 안에만 들고 있었고, 그래서 컨설팅을 끝내도 DB 에 아무것도 남지 않았다.
  useEffect(() => {
    onChange?.({
      currentType: imageType ? { en: imageType.en, ko: imageType.ko } : null,
      targetType: targetType ? { en: targetType.en, ko: targetType.ko } : null,
      style: {
        bangs: selectedBangs,
        parting: selectedParting,
        length: selectedLength,
        curl: selectedCurl,
        color: selectedColor,
        ...(isMale ? { weight: selectedWeight } : {}),
      },
      condition: selectedConditions,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBangs, selectedParting, selectedLength, selectedCurl, selectedColor, selectedWeight,
      selectedConditions, selectedCell, imageType?.en]);

  // 골라야 하는 항목 — 남자 고객은 무게감까지. 진행 조건과 하단 카운터가 같은 목록을 쓴다.
  const requiredStyles = [selectedBangs, selectedParting, selectedLength, selectedCurl, selectedColor,
    ...(isMale ? [selectedWeight] : [])];
  const selectedCount = requiredStyles.filter(a => a.length > 0).length;
  const allSelected = selectedCount === requiredStyles.length;

  return (
    <div className="min-h-screen bg-white" style={{ fontFamily: "'Pretendard Variable','Inter',-apple-system,sans-serif" }}>
      <BrandHeader />

      <div className="pt-20 pb-40 max-w-3xl mx-auto px-5">

        {/* ── Header ─────────────────────────────────────────────── */}
        <div className="mb-6">
          <p className="text-[10px] tracking-[0.22em] text-[#AAAAAA] mb-1.5" style={{ fontFamily: MONO }}>{fit ? 'FIT HAIR STYLE' : 'HAIR CONSULTING'}</p>
          <div className="flex items-end justify-between">
            <h1 className="text-[1.5rem] font-light text-[#111111] tracking-tight">{fit ? 'FIT 헤어스타일 제안' : '헤어컨설팅'}</h1>
            <div className="flex items-center gap-2 mb-0.5">
              {onBack && (
                <button onClick={onBack}
                  className="px-3 py-2 text-[11px] tracking-[0.04em] rounded-sm border border-[#E8E8E4] text-[#888888]"
                  style={{ background: 'transparent', cursor: 'pointer' }}>
                  ← 돌아가기
                </button>
              )}
              <button onClick={onNext}
                className="px-4 py-2.5 text-[11.5px] tracking-[0.06em] rounded-sm"
                style={{ background: '#1A1A1A', color: '#FFFFFF', border: 'none', cursor: 'pointer', fontWeight: 500 }}>
                다음 단계 →
              </button>
            </div>
          </div>
          <div className="mt-4 h-px bg-[#E8E8E4]" />
        </div>

        {/* FIT 은 얼굴 분석이 없어 이미지맵·가이드를 쓰지 않는다 */}
        {!fit && (<>
        {/* ── Image Map / Hair Map ─────────────────────────────────── */}
        <div className="mb-12">

          {/* Toggle header */}
          <div className="pb-5 mb-8" style={{ borderBottom: '1px solid #E8E8E4' }}>
            <p className="text-[9px] tracking-[0.22em] text-[#AAAAAA] mb-5" style={{ fontFamily: MONO }}>IMAGE MAP</p>
            <div className="text-center mb-6">
              <h2 className="text-[27px] text-[#111111] tracking-tight" style={{ fontWeight: 300, letterSpacing: '-0.01em' }}>
                컨설팅 방향
              </h2>
            </div>
            <div className="flex items-center justify-center gap-0">
              {([
                { key: false, label: '이미지맵' },
                { key: true,  label: '헤어이미지맵' },
              ] as const).map(({ key, label }, idx) => {
                const isActive = showHairMap === key;
                return (
                  <button
                    key={label}
                    onClick={() => setShowHairMap(key)}
                    style={{
                      position: 'relative', background: 'none', border: 'none', cursor: 'pointer',
                      padding: '4px 22px 10px', display: 'flex', flexDirection: 'column', alignItems: 'center',
                    }}
                  >
                    {idx > 0 && (
                      <span style={{
                        position: 'absolute', left: 0, top: '50%', transform: 'translateY(-60%)',
                        color: '#DDDDD8', fontSize: 14, pointerEvents: 'none',
                      }}>|</span>
                    )}
                    <span style={{ fontSize: 17, fontWeight: isActive ? 500 : 300, color: isActive ? '#111111' : '#C4C4C0', letterSpacing: '-0.01em', transition: 'all 0.2s' }}>
                      {label}
                    </span>
                    <div style={{
                      position: 'absolute', bottom: 0, left: 22, right: 22, height: 1.5,
                      background: '#111111', opacity: isActive ? 1 : 0, transition: 'opacity 0.2s',
                    }} />
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatePresence mode="wait">
          {!showHairMap ? (
          <motion.div key="imap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}>
          <div className="flex gap-6 items-start">

            {/* Coordinate grid */}
            <div className="flex-1 min-w-0">

              {/* Top axis */}
              <div className="flex items-center justify-center gap-2 mb-2">
                <div className="h-px flex-1" style={{ background: 'linear-gradient(to right, transparent, #C8C8C4)' }} />
                <p className="text-[9px] tracking-[0.28em] text-[#999997]" style={{ fontFamily: MONO }}>SOFT</p>
                <div className="h-px flex-1" style={{ background: 'linear-gradient(to left, transparent, #C8C8C4)' }} />
              </div>

              <div className="flex items-stretch gap-2">

                {/* Left axis label */}
                <div className="flex flex-col items-center justify-center shrink-0 gap-1" style={{ width: 14 }}>
                  <div className="flex-1 w-px" style={{ background: 'linear-gradient(to bottom, transparent, #C8C8C4)' }} />
                  <p className="text-[8px] tracking-[0.22em] text-[#AAAAAA]"
                    style={{ fontFamily: MONO, writingMode: 'vertical-rl', transform: 'rotate(180deg)', letterSpacing: '0.28em' }}>WARM</p>
                  <div className="flex-1 w-px" style={{ background: 'linear-gradient(to top, transparent, #C8C8C4)' }} />
                </div>

                {/* Grid container — square aspect ratio */}
                <div className="relative flex-1" style={{ aspectRatio: '1', border: '1px solid #CCCCC8' }}>

                  {/* Clickable cells */}
                  {[0, 1, 2].flatMap(r => [0, 1, 2].map(c => {
                    const cell = IMAP[r][c];
                    const isCurrent = measured && r === row && c === col;
                    const isTarget = r === targetRow && c === targetCol && !(measured && targetRow === row && targetCol === col);
                    const isAcc = approach === 'accentuate';
                    return (
                      <button key={`${r}-${c}`}
                        onClick={() => setSelectedCell(prev =>
                          prev?.[0] === r && prev?.[1] === c ? null : [r, c]
                        )}
                        style={{
                          position: 'absolute',
                          left: `${c * 33.333}%`, top: `${r * 33.333}%`,
                          width: '33.334%', height: '33.334%',
                          display: 'flex', flexDirection: 'column',
                          alignItems: 'flex-start', justifyContent: 'center',
                          padding: '10px 12px',
                          border: '1px solid #E4E4E0',
                          background: isCurrent ? '#F5F3EE'
                            : isTarget && isAcc ? '#FBF7F0'
                            : isTarget ? '#F3F3F1'
                            : '#FFFFFF',
                          cursor: 'pointer', textAlign: 'left',
                        }}>
                        <span style={{
                          display: 'block',
                          fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', marginBottom: 2,
                          color: isCurrent ? '#111111'
                            : isTarget && isAcc ? '#8B6F3E'
                            : isTarget ? '#4A4A4A'
                            : '#AAAAAA',
                        }}>{cell.en}</span>
                        <span style={{
                          display: 'block',
                          fontSize: 11, fontWeight: 300,
                          color: isCurrent ? '#333333'
                            : isTarget && isAcc ? '#7A5C28'
                            : isTarget ? '#555555'
                            : '#CCCCCA',
                        }}>{cell.ko}</span>
                      </button>
                    );
                  }))}

                  {/* SVG overlay — rendered AFTER cells so it's on top */}
                  <svg className="absolute inset-0 w-full h-full pointer-events-none"
                    viewBox="0 0 300 300" preserveAspectRatio="xMidYMid meet"
                    xmlns="http://www.w3.org/2000/svg">
                    <defs>
                      <marker id="hc-arr-acc" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto">
                        <path d="M0 1 L9 5 L0 9" fill="none" stroke={OWN_COLOR} strokeWidth="1.4" strokeLinecap="square" />
                      </marker>
                      <marker id="hc-arr-cov" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto">
                        <path d="M0 1 L9 5 L0 9" fill="none" stroke="#3A3A38" strokeWidth="1.4" strokeLinecap="square" />
                      </marker>
                    </defs>

                    {/* 고유미 axis hairlines — solid gold. 미측정이면 그리지 않는다 */}
                    {measured && <line x1="0" y1={(row + 0.5) * 100} x2="300" y2={(row + 0.5) * 100}
                      stroke={OWN_COLOR} strokeWidth="0.7" opacity="0.6" />}
                    {measured && <line x1={(col + 0.5) * 100} y1="0" x2={(col + 0.5) * 100} y2="300"
                      stroke={OWN_COLOR} strokeWidth="0.7" opacity="0.6" />}

                    {/* 추구미 axis hairlines — dashed */}
                    {targetRow != null && targetCol != null && !(measured && targetRow === row && targetCol === col) && (() => {
                      // 접근법(강조/커버)은 화살표가 말해 준다. 추구미 선은 항상 같은 색이다.
                      const c = TARGET_COLOR;
                      return (
                        <g strokeDasharray="4 7" opacity="0.35">
                          <line x1="0" y1={(targetRow + 0.5) * 100} x2="300" y2={(targetRow + 0.5) * 100} stroke={c} strokeWidth="0.7" />
                          <line x1={(targetCol + 0.5) * 100} y1="0" x2={(targetCol + 0.5) * 100} y2="300" stroke={c} strokeWidth="0.7" />
                        </g>
                      );
                    })()}

                    {/* Arrow: 고유미 → 추구미 */}
                    {measured && targetRow != null && targetCol != null && !(targetRow === row && targetCol === col) && (() => {
                      const x1 = (col + 0.5) * 100, y1 = (row + 0.5) * 100;
                      const x2 = (targetCol + 0.5) * 100, y2 = (targetRow + 0.5) * 100;
                      const dx = x2 - x1, dy = y2 - y1;
                      const len = Math.sqrt(dx * dx + dy * dy);
                      const pad = 18;
                      const isAcc = approach === 'accentuate';
                      return (
                        <line
                          x1={x1 + (dx / len) * pad} y1={y1 + (dy / len) * pad}
                          x2={x2 - (dx / len) * pad} y2={y2 - (dy / len) * pad}
                          stroke={isAcc ? OWN_COLOR : '#2A2A28'}
                          strokeWidth="1.2"
                          markerEnd={isAcc ? 'url(#hc-arr-acc)' : 'url(#hc-arr-cov)'} />
                      );
                    })()}

                    {/* 고유미 marker — precision scope: ring + ticks + filled dot + label */}
                    {measured && (() => {
                      const cx = (col + 0.5) * 100, cy = (row + 0.5) * 100;
                      return (
                        <g>
                          <circle cx={cx} cy={cy} r="15" fill="none" stroke={OWN_COLOR} strokeWidth="0.8" opacity="0.5" />
                          <line x1={cx - 20} y1={cy} x2={cx - 11} y2={cy} stroke={OWN_COLOR} strokeWidth="1" />
                          <line x1={cx + 11} y1={cy} x2={cx + 20} y2={cy} stroke={OWN_COLOR} strokeWidth="1" />
                          <line x1={cx} y1={cy - 20} x2={cx} y2={cy - 11} stroke={OWN_COLOR} strokeWidth="1" />
                          <line x1={cx} y1={cy + 11} x2={cx} y2={cy + 20} stroke={OWN_COLOR} strokeWidth="1" />
                          <circle cx={cx} cy={cy} r="5.5" fill={OWN_COLOR} />
                          <circle cx={cx} cy={cy} r="2" fill="white" />
                          {/* 라벨은 자기 칸 위쪽에 둔다 (칸 이름은 가운데 왼쪽이라 안 겹친다).
                              단 상대 마커가 왼쪽 위에 있으면 화살표가 이 모서리를 지나므로 오른쪽 위로 보낸다. */}
                          {(() => {
                            const awayLeft = targetRow != null && targetCol != null && targetCol < col && targetRow < row;
                            return (
                              <text
                                x={awayLeft ? col * 100 + 94 : col * 100 + 6}
                                y={row * 100 + 11}
                                textAnchor={awayLeft ? 'end' : 'start'}
                                fontSize="7" letterSpacing="0.14em"
                                fill="#8A6C28" fontFamily="sans-serif" fontWeight="600">고유미</text>
                            );
                          })()}
                        </g>
                      );
                    })()}

                    {/* 추구미 marker — double ring + center dot + label */}
                    {targetRow != null && targetCol != null && !(measured && targetRow === row && targetCol === col) && (() => {
                      const color = TARGET_COLOR;
                      const labelColor = TARGET_COLOR_DARK;
                      const cx = (targetCol + 0.5) * 100, cy = (targetRow + 0.5) * 100;
                      return (
                        <g>
                          <circle cx={cx} cy={cy} r="15" fill="none" stroke={color} strokeWidth="1" opacity="0.55" />
                          <circle cx={cx} cy={cy} r="9" fill="none" stroke={color} strokeWidth="0.8" opacity="0.75" />
                          <circle cx={cx} cy={cy} r="3.5" fill={color} />
                          {(() => {
                            const awayLeft = measured && col < targetCol && row < targetRow;
                            return (
                              <text
                                x={awayLeft ? targetCol * 100 + 94 : targetCol * 100 + 6}
                                y={targetRow * 100 + 11}
                                textAnchor={awayLeft ? 'end' : 'start'}
                                fontSize="7" letterSpacing="0.14em"
                                fill={labelColor} fontFamily="sans-serif" fontWeight="600">추구미</text>
                            );
                          })()}
                        </g>
                      );
                    })()}
                  </svg>
                </div>

                {/* Right axis label */}
                <div className="flex flex-col items-center justify-center shrink-0 gap-1" style={{ width: 14 }}>
                  <div className="flex-1 w-px" style={{ background: 'linear-gradient(to bottom, transparent, #C8C8C4)' }} />
                  <p className="text-[8px] text-[#AAAAAA]"
                    style={{ fontFamily: MONO, writingMode: 'vertical-rl', letterSpacing: '0.28em' }}>COOL</p>
                  <div className="flex-1 w-px" style={{ background: 'linear-gradient(to top, transparent, #C8C8C4)' }} />
                </div>
              </div>

              {/* Bottom axis */}
              <div className="flex items-center justify-center gap-2 mt-2">
                <div className="h-px flex-1" style={{ background: 'linear-gradient(to right, transparent, #C8C8C4)' }} />
                <p className="text-[9px] tracking-[0.28em] text-[#999997]" style={{ fontFamily: MONO }}>HARD</p>
                <div className="h-px flex-1" style={{ background: 'linear-gradient(to left, transparent, #C8C8C4)' }} />
              </div>

              {/* Keywords strip — below the map */}
              <div className="mt-4 pt-3" style={{ borderTop: '1px solid #EEEEE9' }}>
                <div className="flex items-center gap-3 mb-2">
                  <span style={{ fontFamily: MONO, fontSize: 7.5, letterSpacing: '0.18em', color: OWN_COLOR, flexShrink: 0 }}>고유미</span>
                  <div style={{ width: 1, height: 10, background: '#E0E0DC' }} />
                  <div className="flex gap-2 flex-wrap">
                    {(imageType?.kw ?? []).map(k => (
                      <span key={k} style={{ fontSize: 10, color: '#888882', letterSpacing: '0.04em' }}>{k}</span>
                    ))}
                  </div>
                </div>
                {targetRow != null && targetCol != null && !(measured && targetRow === row && targetCol === col) && (
                  <div className="flex items-center gap-3">
                    <span style={{ fontFamily: MONO, fontSize: 7.5, letterSpacing: '0.18em', color: TARGET_COLOR_DARK, flexShrink: 0 }}>추구미</span>
                    <div style={{ width: 1, height: 10, background: '#E0E0DC' }} />
                    <div className="flex gap-2 flex-wrap">
                      {IMAP[targetRow][targetCol].kw.map(k => (
                        <span key={k} style={{ fontSize: 10, color: approach === 'accentuate' ? '#A08050' : '#666660', letterSpacing: '0.04em' }}>{k}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right panel — editorial readout */}
            <div className="shrink-0 flex flex-col" style={{ width: 132, paddingTop: 28 }}>

              {/* 고유 */}
              <div className="mb-1">
                <div className="flex items-center gap-2 mb-2.5">
                  <svg width="14" height="14" viewBox="0 0 14 14">
                    <circle cx="7" cy="7" r="3.5" fill="rgba(196,178,148,0.95)" />
                    <line x1="0" y1="7" x2="14" y2="7" stroke="rgba(196,178,148,0.6)" strokeWidth="0.6" />
                    <line x1="7" y1="0" x2="7" y2="14" stroke="rgba(196,178,148,0.6)" strokeWidth="0.6" />
                  </svg>
                  <span className="text-[8px] tracking-[0.22em] text-[#AAAAAA]" style={{ fontFamily: MONO }}>고유</span>
                </div>
                {imageType ? (
                  <>
                    <p className="text-[24px] font-bold text-[#1A1A1A] tracking-tight leading-none mb-0.5">{imageType.en}</p>
                    <p className="text-[13px] font-light text-[#555550] mb-1.5">{imageType.ko}</p>
                    <p className="text-[9px] text-[#BBBBBA] tracking-[0.06em]" style={{ fontFamily: MONO }}>
                      {formDominant} × {propDominant}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-[15px] font-light text-[#999995] leading-snug mb-1">미측정</p>
                    <p className="text-[9px] text-[#BBBBBA] leading-relaxed">
                      얼굴 분석 결과가 없어 고유 이미지타입을 판정하지 않았습니다.
                    </p>
                  </>
                )}
              </div>

              {targetType && !(measured && targetRow === row && targetCol === col) && (
                <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>

                  {/* Approach connector — 고유미가 있어야 방향을 말할 수 있다 */}
                  {approach && <div className="flex flex-col gap-1 my-5" style={{ paddingLeft: 6 }}>
                    <div style={{ width: 1, height: 16, background: approach === 'accentuate' ? 'rgba(139,111,62,0.3)' : 'rgba(0,0,0,0.12)' }} />
                    <span style={{
                      alignSelf: 'flex-start',
                      fontFamily: MONO, fontSize: 8, letterSpacing: '0.14em',
                      padding: '2px 8px',
                      color: approach === 'accentuate' ? '#8B6F3E' : '#666660',
                      border: `0.5px solid ${approach === 'accentuate' ? 'rgba(139,111,62,0.4)' : 'rgba(0,0,0,0.15)'}`,
                      background: approach === 'accentuate' ? 'rgba(139,111,62,0.06)' : 'rgba(0,0,0,0.03)',
                    }}>
                      {approach === 'accentuate' ? '강조 활용' : '커버 · 중화'}
                    </span>
                    <div style={{ width: 1, height: 16, background: approach === 'accentuate' ? 'rgba(139,111,62,0.3)' : 'rgba(0,0,0,0.12)' }} />
                  </div>}

                  {/* 미측정이면 목표만 있고 이동 방향은 없다 — 그 사실을 적어 준다 */}
                  {!approach && <div className="my-5">
                    <p className="text-[9px] text-[#BBBBBA] leading-relaxed">
                      고유 이미지타입이 없어 이동 방향(강조 · 커버)은 표시하지 않습니다.
                    </p>
                  </div>}

                  {/* 추구 */}
                  <div>
                    <div className="flex items-center gap-2 mb-2.5">
                      <svg width="14" height="14" viewBox="0 0 14 14">
                        <circle cx="7" cy="7" r="3.5" fill={approach === 'accentuate' ? '#8B6F3E' : '#5A5A5A'} />
                        <line x1="0" y1="7" x2="14" y2="7" stroke={approach === 'accentuate' ? 'rgba(139,111,62,0.5)' : 'rgba(90,90,90,0.4)'} strokeWidth="0.6" />
                        <line x1="7" y1="0" x2="7" y2="14" stroke={approach === 'accentuate' ? 'rgba(139,111,62,0.5)' : 'rgba(90,90,90,0.4)'} strokeWidth="0.6" />
                      </svg>
                      <span className="text-[8px] tracking-[0.22em]" style={{
                        fontFamily: MONO,
                        color: approach === 'accentuate' ? '#8B6F3E' : '#888882',
                      }}>추구</span>
                    </div>
                    <p className="text-[24px] font-bold tracking-tight leading-none mb-0.5"
                      style={{ color: approach === 'accentuate' ? '#7A5C28' : '#3A3A38' }}>
                      {targetType.en}
                    </p>
                    <p className="text-[13px] font-light mb-1.5"
                      style={{ color: approach === 'accentuate' ? '#A87844' : '#666660' }}>
                      {targetType.ko}
                    </p>
                    <p className="text-[9px] tracking-[0.06em] text-[#BBBBBA] mb-2" style={{ fontFamily: MONO }}>
                      {(['Warm', 'Neutral', 'Cool'] as const)[targetCol!]} × {(['Soft', 'Neutral', 'Hard'] as const)[targetRow!]}
                    </p>
                    {approach && (
                      <p className="text-[9px] leading-[1.7]"
                        style={{ color: approach === 'accentuate' ? '#8B6F3E' : '#888882' }}>
                        {approach === 'accentuate' ? '자연 이미지를\n강조하는 방향' : '자연 이미지를\n중화·커버하는 방향'}
                      </p>
                    )}
                  </div>
                </motion.div>
              )}
            </div>
          </div>
          </motion.div>
          ) : (
          <motion.div key="hairmap" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}>

            {/* Top: SOFT */}
            <div className="flex items-center mb-2" style={{ paddingLeft: 20 }}>
              <div className="h-px flex-1" style={{ background: 'linear-gradient(to right, transparent, #C4C0BA)' }} />
              <span className="mx-3" style={{ fontFamily: MONO, fontSize: 8, letterSpacing: '0.28em', color: '#AAAAAA' }}>SOFT</span>
              <div className="h-px flex-1" style={{ background: 'linear-gradient(to left, transparent, #C4C0BA)' }} />
              <div style={{ width: 20 }} />
            </div>

            <div className="flex items-stretch gap-2">
              {/* WARM axis */}
              <div className="flex flex-col items-center justify-center shrink-0" style={{ width: 16 }}>
                <div className="flex-1 w-px" style={{ background: 'linear-gradient(to bottom, #C4C0BA, transparent)' }} />
                <span style={{ fontFamily: MONO, fontSize: 7, letterSpacing: '0.22em', color: '#AAAAAA', writingMode: 'vertical-rl', transform: 'rotate(180deg)', margin: '8px 0' }}>WARM</span>
                <div className="flex-1 w-px" style={{ background: 'linear-gradient(to top, #C4C0BA, transparent)' }} />
              </div>

              {/* Hair photo — editorial floating collage.
                  3×3 이미지맵과 축(W–C / S–H)이 같아서, 같은 칸 위치에 고유미·추구미를 겹쳐 찍는다.
                  사진 시트의 축 교차점이 이미지 정중앙(50%, 47.5%)이고 한 칸이 가로 30% · 세로 24% 다. */}
              <div
                className="flex-1 relative overflow-hidden bg-white group"
                style={{ cursor: 'zoom-in' }}
                onClick={() => setMapZoomOpen(true)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setMapZoomOpen(true); }}
              >
                <img src={isMale && MALE_HAIR_MAP_READY ? imgHairMap37Male : imgHairMap37} alt="헤어이미지맵" className="w-full h-auto block" />

                {/* 클릭하면 커진다는 안내 */}
                <div
                  className="absolute opacity-0 group-hover:opacity-100 transition-opacity"
                  style={{
                    right: 8, bottom: 8, zIndex: 3,
                    background: 'rgba(26,26,26,0.72)', color: '#FFFFFF',
                    fontSize: 9, letterSpacing: '0.08em', padding: '3px 8px', borderRadius: 2,
                  }}
                >
                  크게 보기 ⤢
                </div>

                {(() => {
                  // 3×3 이미지맵과 같은 규칙 — 좌표, 화살표, 같은 칸이면 추구미를 숨기는 것까지 맞춘다.
                  const x = (c: number) => 50 + (c - 1) * 30;
                  const y = (r: number) => 47.5 + (r - 1) * 24;
                  const hasTarget = targetRow != null && targetCol != null;
                  const sameCell = measured && hasTarget && targetRow === row && targetCol === col;
                  return (
                    <>
                      {/* 고유미 ↔ 추구미 연결 점선. 둘 다 있고 칸이 다를 때만 */}
                      {measured && hasTarget && !sameCell && (
                        <svg
                          className="absolute inset-0 w-full h-full pointer-events-none"
                          viewBox="0 0 100 100"
                          preserveAspectRatio="none"
                          style={{ zIndex: 1 }}
                        >
                          <line
                            x1={x(col)} y1={y(row)} x2={x(targetCol!)} y2={y(targetRow!)}
                            stroke={HAIR_MAP_COLOR} strokeWidth="3" strokeDasharray="9 7" strokeLinecap="butt"
                            vectorEffect="non-scaling-stroke"
                          />
                        </svg>
                      )}

                      {/* 고유미 — 실선 링. 미측정이면 안 그린다 */}
                      {measured && (
                        <MapPin left={`${x(col)}%`} top={`${y(row)}%`} tone="own" />
                      )}

                      {/* 추구미 — 칸을 골랐을 때만. 고유미와 같은 칸이면 겹치므로 안 그린다 */}
                      {hasTarget && !sameCell && (
                        <MapPin left={`${x(targetCol!)}%`} top={`${y(targetRow!)}%`} tone="target" />
                      )}
                    </>
                  );
                })()}
              </div>

              {/* COOL axis */}
              <div className="flex flex-col items-center justify-center shrink-0" style={{ width: 16 }}>
                <div className="flex-1 w-px" style={{ background: 'linear-gradient(to bottom, #C4C0BA, transparent)' }} />
                <span style={{ fontFamily: MONO, fontSize: 7, letterSpacing: '0.22em', color: '#AAAAAA', writingMode: 'vertical-rl', margin: '8px 0' }}>COOL</span>
                <div className="flex-1 w-px" style={{ background: 'linear-gradient(to top, #C4C0BA, transparent)' }} />
              </div>
            </div>

            {/* Bottom: HARD */}
            <div className="flex items-center mt-2" style={{ paddingLeft: 20 }}>
              <div className="h-px flex-1" style={{ background: 'linear-gradient(to right, transparent, #C4C0BA)' }} />
              <span className="mx-3" style={{ fontFamily: MONO, fontSize: 8, letterSpacing: '0.28em', color: '#AAAAAA' }}>HARD</span>
              <div className="h-px flex-1" style={{ background: 'linear-gradient(to left, transparent, #C4C0BA)' }} />
              <div style={{ width: 20 }} />
            </div>

            {/* 링이 무엇인지 알려주는 범례 — 사진 위 이름표를 여기로 옮겼다 */}
            <MapLegend
              own={measured ? imageType : null}
              target={targetType}
            />

            {/* 확대 보기 — 얼굴 사진 확대(AIFaceFeature)와 같은 방식 */}
            {mapZoomOpen && (
              <div
                className="fixed inset-0 z-[9998] flex items-center justify-center p-6"
                style={{ background: 'rgba(20,20,20,0.82)' }}
                onClick={() => setMapZoomOpen(false)}
              >
                <div
                  className="bg-white rounded-sm overflow-hidden max-h-[94vh] flex flex-col"
                  style={{ width: 'min(96vw, 1400px)' }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between px-5 py-3 border-b border-[#E8E8E4]">
                    <p style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.22em', color: '#AAAAAA' }}>
                      HAIR IMAGE MAP
                    </p>
                    <button
                      onClick={() => setMapZoomOpen(false)}
                      className="text-[11px] text-[#888888] hover:text-[#111111] transition-colors"
                    >
                      닫기 ✕
                    </button>
                  </div>

                  <div className="relative overflow-auto">
                    <img src={isMale && MALE_HAIR_MAP_READY ? imgHairMap37Male : imgHairMap37} alt="헤어이미지맵 확대" className="w-full h-auto block" />
                    {/* 작은 맵과 같은 위치에 표식을 얹는다 */}
                    {measured && (
                      <MapPin left={`${50 + (col - 1) * 30}%`} top={`${47.5 + (row - 1) * 24}%`} tone="own" />
                    )}
                    {targetRow != null && targetCol != null && !(measured && targetRow === row && targetCol === col) && (
                      <MapPin left={`${50 + (targetCol - 1) * 30}%`} top={`${47.5 + (targetRow - 1) * 24}%`} tone="target" />
                    )}
                  </div>

                  <div className="px-5 py-3 border-t border-[#E8E8E4]">
                    <MapLegend own={measured ? imageType : null} target={targetType} />
                  </div>
                </div>
              </div>
            )}

          </motion.div>
          )}
          </AnimatePresence>
        </div>

        {/* ── Hair Style Guide ─────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05, duration: 0.4 }}
          className="mb-14"
        >
          <div className="pb-5 mb-8" style={{ borderBottom: '1px solid #E8E8E4' }}>
            <p className="text-[9px] tracking-[0.22em] text-[#AAAAAA] mb-5" style={{ fontFamily: MONO }}>HAIR STYLE GUIDE</p>
            <div className="text-center mb-6">
              <h2 className="text-[27px] text-[#111111] tracking-tight" style={{ fontWeight: 300, letterSpacing: '-0.01em' }}>
                헤어스타일 가이드
              </h2>
            </div>
            <div className="flex items-center justify-center gap-0">
              {GUIDES.map((g, i) => (
                <span key={g.key} className="flex items-center">
                  {i > 0 && <span className="mx-3" style={{ color: '#DDDDDA', fontSize: 10 }}>|</span>}
                  <button
                    onClick={() => setActiveGuide(g.key)}
                    className="pb-1.5 transition-colors"
                    style={{
                      fontFamily: MONO, fontSize: 10.5, letterSpacing: '0.12em',
                      color: activeGuide === g.key ? '#111111' : '#BBBBB8',
                      borderBottom: activeGuide === g.key ? '1px solid #111111' : '1px solid transparent',
                    }}
                  >
                    {g.en}
                  </button>
                </span>
              ))}
            </div>
          </div>

          {/* 타입별 사진 — 문구 없이 이미지만 */}
          <AnimatePresence mode="wait">
            {GUIDES.filter(g => g.key === activeGuide).map(g => (
              <motion.div key={g.key}
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}
                style={{ border: '1px solid #E8E8E4' }}
              >
                <img src={styleGuideImg(g.key, g.img, isMale)} alt={`${g.en} 헤어스타일 가이드`} className="w-full h-auto block" />
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
        </>)}

        {/* ── Hair Condition (toggled) ─────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05, duration: 0.4 }}
          className="mb-14"
        >
          <div className="pb-5 mb-8" style={{ borderBottom: '1px solid #E8E8E4' }}>
            <p className="text-[9px] tracking-[0.22em] text-[#AAAAAA] mb-5" style={{ fontFamily: MONO }}>HAIR CONDITION</p>
            <div className="text-center mb-6">
              <h2 className="text-[27px] text-[#111111] tracking-tight" style={{ fontWeight: 300, letterSpacing: '-0.01em' }}>
                모질 분석 및 컨디션
              </h2>
            </div>
            <div className="flex items-center justify-center gap-0">
              {([
                { key: 'damage',    label: '손상도' },
                { key: 'thickness', label: '굵기' },
                { key: 'density',   label: '숱' },
                { key: 'curl',      label: '곱슬정도' },
              ] as const).map(({ key, label }, idx) => {
                const isActive = activeCondition === key;
                return (
                  <button key={key} onClick={() => setActiveCondition(key)} style={{
                    position: 'relative', background: 'none', border: 'none', cursor: 'pointer',
                    padding: '4px 18px 10px', display: 'flex', flexDirection: 'column', alignItems: 'center',
                  }}>
                    {idx > 0 && (
                      <span style={{ position: 'absolute', left: 0, top: '50%', transform: 'translateY(-60%)', color: '#DDDDD8', fontSize: 14, pointerEvents: 'none' }}>|</span>
                    )}
                    <span style={{ fontSize: 16, fontWeight: isActive ? 500 : 300, color: isActive ? '#111111' : '#C4C4C0', letterSpacing: '-0.01em', transition: 'all 0.2s' }}>{label}</span>
                    <div style={{ position: 'absolute', bottom: 0, left: 18, right: 18, height: 1.5, background: '#111111', opacity: isActive ? 1 : 0, transition: 'opacity 0.2s' }} />
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatePresence mode="wait">

            {/* ── 손상도 — rich layout ── */}
            {activeCondition === 'damage' && (() => {
              const selId = selectedConditions['damage'] ?? null;
              const detail = selId ? DAMAGE_DETAIL[selId] : null;
              const selLevel = DAMAGE_LEVELS.find(l => l.id === selId);

              // SVG cuticle icon per level (abstract hair fiber cross-section)
              const CuticleIcon = ({ fill, size = 68 }: { fill: number; size?: number }) => {
                const spikes = Math.round(fill * 10);
                const paths = Array.from({ length: 7 }, (_, i) => {
                  const y = 8 + i * 10;
                  const jag = fill * 6;
                  return `M4,${y} Q${4 + jag * (i % 2 === 0 ? 1 : -0.5)},${y - 4} ${12},${y - 2} L${12},${y + 2} Q${4 + jag * (i % 2 === 0 ? 0.5 : -1)},${y + 4} 4,${y}`;
                });
                return (
                  <svg width={size} height={size} viewBox="0 0 80 80" style={{ display: 'block' }}>
                    <rect width="80" height="80" fill="#F0EDE8" />
                    {/* hair shaft */}
                    <rect x="24" y="4" width="32" height="72" rx="2" fill="#2A1E14" opacity="0.85" />
                    {/* cuticle layers */}
                    {Array.from({ length: 8 }, (_, i) => {
                      const y = 6 + i * 9;
                      const lift = fill * 18;
                      const pts = `24,${y} ${24 + lift * 0.6},${y - lift * 0.7} ${56 + lift * 0.4},${y - lift * 0.5} 56,${y + 3}`;
                      return <polygon key={i} points={pts} fill={`rgba(80,55,35,${0.6 - fill * 0.2})`} stroke="rgba(60,40,20,0.3)" strokeWidth="0.5" />;
                    })}
                  </svg>
                );
              };

              // Dot bar metric
              const DotBar = ({ val, max = 5, filled = '#1A1A1A', empty = '#E0E0DC' }: { val: number; max?: number; filled?: string; empty?: string }) => (
                <div style={{ display: 'flex', gap: 3, justifyContent: 'center', margin: '8px 0 4px' }}>
                  {Array.from({ length: max }, (_, i) => (
                    <div key={i} style={{ width: 14, height: 10, background: i < val ? filled : empty }} />
                  ))}
                </div>
              );

              // Arc gauge
              const ArcGauge = ({ pct, label }: { pct: string; label: string }) => {
                const midPct = selId === '6' ? 1.0 : (parseFloat(pct.split('~')[0] ?? '0') + parseFloat((pct.split('~')[1] ?? pct).replace('%','').replace('이상','100'))) / 2 / 100;
                const r = 52, cx = 70, cy = 70;
                const startAngle = -210, endAngle = 30;
                const totalArc = endAngle - startAngle;
                const fillArc = totalArc * Math.min(midPct, 1);
                const toRad = (d: number) => (d * Math.PI) / 180;
                const sx = cx + r * Math.cos(toRad(startAngle));
                const sy = cy + r * Math.sin(toRad(startAngle));
                const ex = cx + r * Math.cos(toRad(startAngle + fillArc));
                const ey = cy + r * Math.sin(toRad(startAngle + fillArc));
                const exFull = cx + r * Math.cos(toRad(endAngle));
                const eyFull = cy + r * Math.sin(toRad(endAngle));
                const la = totalArc > 180 ? 1 : 0;
                const laFill = fillArc > 180 ? 1 : 0;
                return (
                  <svg width="140" height="140" viewBox="0 0 140 140">
                    <path d={`M${sx},${sy} A${r},${r} 0 ${la},1 ${exFull},${eyFull}`} fill="none" stroke="#EAEAE6" strokeWidth="10" strokeLinecap="round" />
                    {midPct > 0 && <path d={`M${sx},${sy} A${r},${r} 0 ${laFill},1 ${ex},${ey}`} fill="none" stroke="#1A1A1A" strokeWidth="10" strokeLinecap="round" />}
                    <text x="70" y="62" textAnchor="middle" fontSize="9" fill="#AAAAAA" letterSpacing="0.1em">손상도</text>
                    <text x="70" y="82" textAnchor="middle" fontSize="17" fontWeight="700" fill="#1A1A1A">{pct}</text>
                    <text x="70" y="99" textAnchor="middle" fontSize="11" fill="#555550">{label}</text>
                  </svg>
                );
              };

              return (
                <motion.div key="damage" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
                  {/* 3×2 card grid */}
                  <div className="mb-5" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                    {DAMAGE_LEVELS.map(level => {
                      const isSel = selId === level.id;
                      return (
                        <button key={level.id}
                          onClick={() => setSelectedConditions(prev => ({ ...prev, damage: isSel ? null : level.id }))}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, textAlign: 'left' }}>
                          <div style={{
                            display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px',
                            background: isSel ? '#F5F3EE' : '#FAFAF8',
                            border: isSel ? '2px solid #1A1A1A' : '1px solid #EAEAE6',
                            position: 'relative', height: '100%',
                          }}>
                            {/* Cuticle photo */}
                            <div style={{ flexShrink: 0, width: 68, height: 68, overflow: 'hidden' }}>
                              <img
                                src={level.id === '1' ? imgDamage1 : level.id === '2' ? imgDamage2 : level.id === '3' ? imgDamage3 : level.id === '4' ? imgDamage4 : level.id === '5' ? imgDamage5 : imgDamage6}
                                alt={level.label}
                                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                              />
                            </div>
                            {/* Text */}
                            <div style={{ flex: 1 }}>
                              <p style={{ fontSize: 14, fontWeight: isSel ? 700 : 500, color: '#111111', marginBottom: 5, letterSpacing: '-0.01em' }}>{level.label}</p>
                              <p style={{ fontSize: 10, color: '#888882', lineHeight: 1.65, fontWeight: 300, whiteSpace: 'pre-line', marginBottom: 8 }}>{level.desc}</p>
                              <div style={{ width: 24, height: 1, background: '#D8D4CE', marginBottom: 5 }} />
                              <p style={{ fontSize: 10, color: isSel ? '#555550' : '#AAAAAA', fontFamily: MONO, letterSpacing: '0.04em' }}>손상도 {level.pct}</p>
                            </div>
                            {/* Check / warning badge */}
                            {isSel ? (
                              <div style={{ position: 'absolute', top: 8, right: 8, width: 22, height: 22, borderRadius: '50%', background: '#1A1A1A', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <span style={{ color: '#FFF', fontSize: 10, fontWeight: 700 }}>✓</span>
                              </div>
                            ) : parseInt(level.id) >= 4 ? (
                              <div style={{ position: 'absolute', top: 8, right: 8, width: 20, height: 20, borderRadius: '50%', border: '1px solid #CCCCCA', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <span style={{ fontSize: 9, color: '#AAAAAA' }}>!</span>
                              </div>
                            ) : null}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Detail panel — shown when selected */}
                  {selLevel && detail && (
                    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}
                      style={{ border: '1px solid #E8E8E4', background: '#FAFAF8', marginBottom: 8 }}>
                      <div style={{ display: 'flex', borderBottom: '1px solid #EEEEE9' }}>
                        {/* Left: gauge */}
                        <div style={{ width: 180, flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '20px 12px', borderRight: '1px solid #EEEEE9' }}>
                          <p style={{ fontSize: 9, color: '#AAAAAA', letterSpacing: '0.12em', marginBottom: 8, fontFamily: MONO }}>선택된 상태</p>
                          <p style={{ fontSize: 17, fontWeight: 700, color: '#1A1A1A', marginBottom: 4 }}>{selLevel.label}</p>
                          <ArcGauge pct={selLevel.pct} label={selLevel.label} />
                        </div>
                        {/* Right: 5 metrics */}
                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '16px 20px' }}>
                          <p style={{ fontSize: 9, color: '#AAAAAA', letterSpacing: '0.12em', marginBottom: 14, fontFamily: MONO }}>모발 상태 지표</p>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 4, flex: 1 }}>
                            {[
                              { label: '큐티클 상태', val: detail.cuticle,  subLabel: detail.cuticleLabel,  icon: '≡' },
                              { label: '탄력도',      val: detail.elastic,  subLabel: detail.elasticLabel,  icon: '≈' },
                              { label: '수분도',      val: detail.moisture, subLabel: detail.moistureLabel, icon: '◇' },
                              { label: '광택도',      val: detail.shine,    subLabel: detail.shineLabel,    icon: '✦' },
                              { label: '끊어짐',      val: detail.breakage, subLabel: detail.breakageLabel, icon: '✂' },
                            ].map(m => (
                              <div key={m.label} style={{ textAlign: 'center', padding: '8px 4px', borderRight: '1px solid #F0F0EC' }}>
                                <p style={{ fontSize: 10, color: '#555550', marginBottom: 6, letterSpacing: '-0.01em' }}>{m.label}</p>
                                <div style={{ fontSize: 22, color: '#2A2A28', marginBottom: 2, lineHeight: 1 }}>{m.icon}</div>
                                <DotBar val={m.val} filled="#1A1A1A" empty="#E8E8E4" />
                                <p style={{ fontSize: 10, color: '#888882', marginTop: 2 }}>{m.subLabel}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                      {/* Guide footer */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '11px 18px' }}>
                        <span style={{ fontFamily: MONO, fontSize: 8, letterSpacing: '0.2em', color: '#AAAAAA', flexShrink: 0 }}>해석 가이드</span>
                        <div style={{ width: 1, height: 14, background: '#E0E0DC' }} />
                        <p style={{ fontSize: 11, color: '#555550', lineHeight: 1.65, fontWeight: 300 }}>{detail.guide}</p>
                      </div>
                    </motion.div>
                  )}
                </motion.div>
              );
            })()}

            {/* ── 기타 컨디션 — 손상도와 같은 카드 형태 (2026-09-10) ── */}
            {activeCondition !== 'damage' && CONDITION_SECTIONS.filter(s => s.key === activeCondition).map(section => (
              <motion.div key={section.key} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
                <div className="mb-5" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  {section.levels.map((level, li) => {
                    const isSel = selectedConditions[section.key] === level.id;
                    return (
                      <button key={level.id}
                        onClick={() => setSelectedConditions(prev => ({ ...prev, [section.key]: isSel ? null : level.id }))}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, textAlign: 'left' }}>
                        <div style={{
                          display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px',
                          background: isSel ? '#F5F3EE' : '#FAFAF8',
                          border: isSel ? '2px solid #1A1A1A' : '1px solid #EAEAE6',
                          position: 'relative', height: '100%',
                        }}>
                          {/* 사진이 세로로 길어 정사각에 넣으면 위아래가 잘린다 —
                              원본 비율(약 3:4)에 맞춰 칸을 잡는다 (2026-09-11) */}
                          <div style={{ flexShrink: 0, width: 62, height: 78, overflow: 'hidden' }}>
                            <img src={level.photo} alt={level.label}
                              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                          </div>
                          <div style={{ flex: 1 }}>
                            <p style={{ fontSize: 14, fontWeight: isSel ? 700 : 500, color: '#111111', marginBottom: 5, letterSpacing: '-0.01em' }}>{level.label}</p>
                            <p style={{ fontSize: 10, color: '#888882', lineHeight: 1.65, fontWeight: 300, whiteSpace: 'pre-line', marginBottom: 8 }}>{level.desc}</p>
                            <div style={{ width: 24, height: 1, background: '#D8D4CE', marginBottom: 5 }} />
                            {/* 손상도의 '손상도 0~20%' 자리 */}
                            <p style={{ fontSize: 10, color: isSel ? '#555550' : '#AAAAAA', fontFamily: MONO, letterSpacing: '0.04em' }}>
                              {section.axisLabel} {level.tag}
                            </p>
                          </div>
                          {isSel && (
                            <div style={{ position: 'absolute', top: 8, right: 8, width: 22, height: 22, borderRadius: '50%', background: '#1A1A1A', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              <span style={{ color: '#FFF', fontSize: 10, fontWeight: 700 }}>✓</span>
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 20, padding: '14px 18px', background: '#F7F7F5', border: '1px solid #EFEFED' }}>
                  <span style={{ fontFamily: MONO, fontSize: 8, letterSpacing: '0.22em', color: '#AAAAAA', flexShrink: 0, paddingTop: 2 }}>CONSULTING NOTE</span>
                  <div style={{ width: 1, alignSelf: 'stretch', background: '#E0E0DC' }} />
                  <p style={{ fontSize: 11, color: '#666666', lineHeight: 1.75, fontWeight: 300 }}>{section.note}</p>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>

        {/* ── Condition Summary ───────────────────────────────────
            스타일 쪽과 달리 모질은 고른 값이 탭 안에만 있어서, 탭을 옮기면
            앞서 무엇을 골랐는지 확인할 길이 없었다. 아래에 모아 보여준다. (2026-09-11) */}
        {CONDITION_AXES.some(a => selectedConditions[a.key]) && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="mb-14 p-4"
            style={{ background: '#F7F7F5', border: '1px solid #EBEBEB', borderRadius: 2 }}
          >
            <p className="text-[9px] tracking-[0.18em] text-[#AAAAAA] mb-3" style={{ fontFamily: MONO }}>
              CONDITION SUMMARY
            </p>
            <div className="flex flex-wrap gap-3">
              {CONDITION_AXES.map(({ key, title }) => {
                const opt = conditionOptionOf(key, selectedConditions[key]);
                return opt ? (
                  <div key={key} className="flex items-center gap-1.5">
                    <span className="text-[9px] text-[#BBBBBB]">{title}</span>
                    <span className="text-[11px] font-medium text-[#1A1A1A] px-2 py-0.5"
                      style={{ background: '#E8E8E4', borderRadius: 2 }}>
                      {opt.label}
                    </span>
                  </div>
                ) : null;
              })}
            </div>
          </motion.div>
        )}

        {/* ── Style Sections (toggled) ─────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05, duration: 0.4 }}
          className="mb-14"
        >
          {/* Toggle header */}
          <div className="pb-5 mb-8" style={{ borderBottom: '1px solid #E8E8E4' }}>
            <p className="text-[9px] tracking-[0.22em] text-[#AAAAAA] mb-5" style={{ fontFamily: MONO }}>STYLE CONSULTING</p>
            <div className="text-center mb-6">
              <h2 className="text-[27px] text-[#111111] tracking-tight" style={{ fontWeight: 300, letterSpacing: '-0.01em' }}>
                스타일 제안
              </h2>
            </div>
            {/* Tab buttons */}
            <div className="flex items-center justify-center gap-0">
              {([
                { key: 'bangs',   label: '앞머리' },
                { key: 'parting', label: '가르마' },
                { key: 'length',  label: '길이' },
                { key: 'curl',    label: '컬감' },
                // 무게감은 남자 고객만 (2026-12-06)
                ...(isMale ? [{ key: 'weight', label: '무게감' }] as const : []),
                { key: 'color',   label: '컬러' },
              ] as const).map(({ key, label }, idx) => {
                const isActive = activeStyle === key;
                return (
                  <button
                    key={key}
                    onClick={() => setActiveStyle(key)}
                    style={{
                      position: 'relative', background: 'none', border: 'none', cursor: 'pointer',
                      padding: '4px 22px 10px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0,
                    }}
                  >
                    {idx > 0 && (
                      <span style={{
                        position: 'absolute', left: 0, top: '50%', transform: 'translateY(-60%)',
                        color: '#DDDDD8', fontSize: 14, pointerEvents: 'none',
                      }}>|</span>
                    )}
                    <span style={{ fontSize: 17, fontWeight: isActive ? 500 : 300, color: isActive ? '#111111' : '#C4C4C0', letterSpacing: '-0.01em', transition: 'all 0.2s' }}>
                      {label}
                    </span>
                    <div style={{
                      position: 'absolute', bottom: 0, left: 22, right: 22, height: 1.5,
                      background: '#111111', opacity: isActive ? 1 : 0, transition: 'opacity 0.2s',
                    }} />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section content — AnimatePresence crossfade */}
          <AnimatePresence mode="wait">

        {/* ── SECTION 01: 앞머리 ───────────────────────────────────── */}
        {activeStyle === 'bangs' && <motion.div key="bangs" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          {/* 6-card grid */}
          <div className="mb-8" style={{ display: 'grid', gridTemplateColumns: `repeat(${isMale ? 3 : 6}, 1fr)`, gap: 10 }}>
            {optionsFor('bangs', BANGS_OPTIONS, isMale).map(opt => {
              const isSel = selectedBangs.includes(opt.id);
              const photo = stylePhoto('bangs', opt.id, isMale);
              return (
                <button
                  key={opt.id}
                  onClick={() => toggleIn(setSelectedBangs)(opt.id)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, textAlign: 'center', alignSelf: 'start' }}
                >
                  {/* Photo */}
                  <div style={{
                    position: 'relative', overflow: 'hidden', aspectRatio: '2/3', marginBottom: 10,
                    outline: isSel ? '2px solid #1A1A1A' : '2px solid transparent',
                    outlineOffset: -2,
                  }}>
                    <img
                      src={photo}
                      alt={opt.label}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', filter: isSel ? 'none' : 'brightness(0.93)' }}
                    />
                    {isSel && (
                      <>
                        <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.06)' }} />
                        <div style={{
                          position: 'absolute', top: 6, right: 6, width: 18, height: 18,
                          background: '#1A1A1A', display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>
                          <span style={{ color: '#FFF', fontSize: 8, fontWeight: 700 }}>✓</span>
                        </div>
                      </>
                    )}
                    {isRecommended('bangs', opt.id) && (
                      <div style={{
                        position: 'absolute', top: 6, left: 6,
                        background: '#1A1A1A', color: '#FFFFFF',
                        fontSize: 8, letterSpacing: '0.08em', padding: '3px 7px', fontFamily: MONO,
                      }}>
                        RECOMMENDED
                      </div>
                    )}
                  </div>
                  {/* Name */}
                  <p style={{ fontSize: 13, fontWeight: isSel ? 600 : 400, color: '#111111', marginBottom: 6, letterSpacing: '-0.01em' }}>
                    {opt.label}
                  </p>
                  {/* Hairline */}
                  <div style={{ width: 18, height: 1, background: '#D8D4CE', margin: '0 auto 6px' }} />
                  {/* Tags */}
                  {opt.tags.map(t => (
                    <p key={t} style={{ fontSize: 10, lineHeight: 1.75, color: isSel ? '#555555' : '#AAAAAA', fontWeight: 300 }}>{t}</p>
                  ))}
                </button>
              );
            })}
          </div>

          {/* Consulting note bar */}
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 20, padding: '14px 18px', background: '#F7F7F5', border: '1px solid #EFEFED' }}>
            <span style={{ fontFamily: MONO, fontSize: 8, letterSpacing: '0.22em', color: '#AAAAAA', flexShrink: 0, paddingTop: 2 }}>
              CONSULTING NOTE
            </span>
            <div style={{ width: 1, alignSelf: 'stretch', background: '#E0E0DC' }} />
            <div>
              <p style={{ fontSize: 11, color: '#666666', lineHeight: 1.75, fontWeight: 300 }}>
                앞머리는 전체 인상의 균형을 좌우하는 중요한 요소입니다.
              </p>
              <p style={{ fontSize: 11, color: '#666666', lineHeight: 1.75, fontWeight: 300 }}>
                얼굴 비율, 이목구비의 특성, 라이프스타일을 반영하여 가장 잘 어울리는 스타일을 제안해드립니다.
              </p>
            </div>
          </div>
        </motion.div>}

        {/* ── SECTION 02: 가르마 ──────────────────────────────────── */}
        {activeStyle === 'parting' && <motion.div key="parting" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          <div className="mb-8" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
            {PARTING_OPTIONS.map(opt => {
              const isSel = selectedParting.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  onClick={() => toggleIn(setSelectedParting)(opt.id)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, textAlign: 'center', alignSelf: 'start' }}
                >
                  <div style={{
                    position: 'relative', overflow: 'hidden', aspectRatio: '8/9', marginBottom: 10,
                    outline: isSel ? '2px solid #1A1A1A' : '2px solid transparent', outlineOffset: -2,
                  }}>
                    <img src={stylePhoto('parting', opt.id, isMale)} alt={opt.label} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', filter: isSel ? 'none' : 'brightness(0.93)' }} />
                    {isSel && (
                      <>
                        <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.06)' }} />
                        <div style={{ position: 'absolute', top: 6, right: 6, width: 18, height: 18, background: '#1A1A1A', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <span style={{ color: '#FFF', fontSize: 8, fontWeight: 700 }}>✓</span>
                        </div>
                      </>
                    )}
                  </div>
                  <p style={{ fontSize: 13, fontWeight: isSel ? 600 : 400, color: '#111111', marginBottom: 6, letterSpacing: '-0.01em' }}>{opt.label}</p>
                  <div style={{ width: 18, height: 1, background: '#D8D4CE', margin: '0 auto 6px' }} />
                  {tagsFor('parting', opt, isMale).map(t => (
                    <p key={t} style={{ fontSize: 10, lineHeight: 1.75, color: isSel ? '#555555' : '#AAAAAA', fontWeight: 300 }}>{t}</p>
                  ))}
                </button>
              );
            })}
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 20, padding: '14px 18px', background: '#F7F7F5', border: '1px solid #EFEFED' }}>
            <span style={{ fontFamily: MONO, fontSize: 8, letterSpacing: '0.22em', color: '#AAAAAA', flexShrink: 0, paddingTop: 2 }}>CONSULTING NOTE</span>
            <div style={{ width: 1, alignSelf: 'stretch', background: '#E0E0DC' }} />
            <div>
              <p style={{ fontSize: 11, color: '#666666', lineHeight: 1.75, fontWeight: 300 }}>가르마는 얼굴형 비율과 이마 형태에 따라 최적의 위치가 달라집니다.</p>
              <p style={{ fontSize: 11, color: '#666666', lineHeight: 1.75, fontWeight: 300 }}>얼굴 비율과 이목구비의 위치를 고려하여 가장 조화로운 가르마를 제안해드립니다.</p>
            </div>
          </div>
        </motion.div>}

        {/* ── SECTION 03: 길이 ────────────────────────────────────── */}
        {activeStyle === 'length' && <motion.div key="length" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          <div className="mb-8" style={{ display: 'grid', gridTemplateColumns: `repeat(${isMale ? 3 : 4}, 1fr)`, gap: 10 }}>
            {optionsFor('length', LENGTH_OPTIONS, isMale).map(opt => {
              const isSel = selectedLength.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  onClick={() => toggleIn(setSelectedLength)(opt.id)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, textAlign: 'center', alignSelf: 'start' }}
                >
                  <div style={{
                    position: 'relative', overflow: 'hidden', aspectRatio: '2/3', marginBottom: 10,
                    outline: isSel ? '2px solid #1A1A1A' : '2px solid transparent', outlineOffset: -2,
                  }}>
                    <img src={stylePhoto('length', opt.id, isMale)} alt={opt.label} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', filter: isSel ? 'none' : 'brightness(0.93)' }} />
                    {isSel && (
                      <>
                        <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.06)' }} />
                        <div style={{ position: 'absolute', top: 6, right: 6, width: 18, height: 18, background: '#1A1A1A', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <span style={{ color: '#FFF', fontSize: 8, fontWeight: 700 }}>✓</span>
                        </div>
                      </>
                    )}
                    {isRecommended('length', opt.id) && (
                      <div style={{
                        position: 'absolute', top: 6, left: 6,
                        background: '#1A1A1A', color: '#FFFFFF',
                        fontSize: 8, letterSpacing: '0.08em', padding: '3px 7px', fontFamily: MONO,
                      }}>
                        RECOMMENDED
                      </div>
                    )}
                  </div>
                  <p style={{ fontSize: 13, fontWeight: isSel ? 600 : 400, color: '#111111', marginBottom: 6, letterSpacing: '-0.01em' }}>{opt.label}</p>
                  <div style={{ width: 18, height: 1, background: '#D8D4CE', margin: '0 auto 6px' }} />
                  {tagsFor('length', opt, isMale).map(t => (
                    <p key={t} style={{ fontSize: 10, lineHeight: 1.75, color: isSel ? '#555555' : '#AAAAAA', fontWeight: 300 }}>{t}</p>
                  ))}
                </button>
              );
            })}
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 20, padding: '14px 18px', background: '#F7F7F5', border: '1px solid #EFEFED' }}>
            <span style={{ fontFamily: MONO, fontSize: 8, letterSpacing: '0.22em', color: '#AAAAAA', flexShrink: 0, paddingTop: 2 }}>CONSULTING NOTE</span>
            <div style={{ width: 1, alignSelf: 'stretch', background: '#E0E0DC' }} />
            <div>
              <p style={{ fontSize: 11, color: '#666666', lineHeight: 1.75, fontWeight: 300 }}>헤어 길이는 전체 실루엣과 라이프스타일을 좌우하는 핵심 요소입니다.</p>
              <p style={{ fontSize: 11, color: '#666666', lineHeight: 1.75, fontWeight: 300 }}>얼굴형의 세로·가로 비율과 개인의 취향을 반영하여 가장 어울리는 길이를 제안해드립니다.</p>
            </div>
          </div>
        </motion.div>}

        {/* ── SECTION 04: 컬 ──────────────────────────────────────── */}
        {activeStyle === 'curl' && <motion.div key="curl" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          <div className="mb-8" style={{ display: 'grid', gridTemplateColumns: `repeat(${isMale ? 3 : 5}, 1fr)`, gap: 10 }}>
            {optionsFor('curl', CURL_OPTIONS, isMale).map(opt => {
              const isSel = selectedCurl.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  onClick={() => toggleIn(setSelectedCurl)(opt.id)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, textAlign: 'center', alignSelf: 'start' }}
                >
                  <div style={{
                    position: 'relative', overflow: 'hidden', aspectRatio: '2/3', marginBottom: 10,
                    outline: isSel ? '2px solid #1A1A1A' : '2px solid transparent', outlineOffset: -2,
                  }}>
                    <img src={stylePhoto('curl', opt.id, isMale)} alt={opt.label} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', filter: isSel ? 'none' : 'brightness(0.93)' }} />
                    {isSel && (
                      <>
                        <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.06)' }} />
                        <div style={{ position: 'absolute', top: 6, right: 6, width: 18, height: 18, background: '#1A1A1A', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <span style={{ color: '#FFF', fontSize: 8, fontWeight: 700 }}>✓</span>
                        </div>
                      </>
                    )}
                    {isRecommended('curl', opt.id) && (
                      <div style={{
                        position: 'absolute', top: 6, left: 6,
                        background: '#1A1A1A', color: '#FFFFFF',
                        fontSize: 8, letterSpacing: '0.08em', padding: '3px 7px', fontFamily: MONO,
                      }}>
                        RECOMMENDED
                      </div>
                    )}
                  </div>
                  <p style={{ fontSize: 13, fontWeight: isSel ? 600 : 400, color: '#111111', marginBottom: 6, letterSpacing: '-0.01em' }}>{opt.label}</p>
                  <div style={{ width: 18, height: 1, background: '#D8D4CE', margin: '0 auto 6px' }} />
                  {tagsFor('curl', opt, isMale).map(t => (
                    <p key={t} style={{ fontSize: 10, lineHeight: 1.75, color: isSel ? '#555555' : '#AAAAAA', fontWeight: 300 }}>{t}</p>
                  ))}
                </button>
              );
            })}
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 20, padding: '14px 18px', background: '#F7F7F5', border: '1px solid #EFEFED' }}>
            <span style={{ fontFamily: MONO, fontSize: 8, letterSpacing: '0.22em', color: '#AAAAAA', flexShrink: 0, paddingTop: 2 }}>CONSULTING NOTE</span>
            <div style={{ width: 1, alignSelf: 'stretch', background: '#E0E0DC' }} />
            <div>
              <p style={{ fontSize: 11, color: '#666666', lineHeight: 1.75, fontWeight: 300 }}>컬감은 전체적인 분위기와 텍스처를 결정짓는 중요한 요소입니다.</p>
              <p style={{ fontSize: 11, color: '#666666', lineHeight: 1.75, fontWeight: 300 }}>이미지타입과 개인의 라이프스타일에 맞는 최적의 컬감을 제안해드립니다.</p>
            </div>
          </div>
        </motion.div>}

        {/* ── 무게감 (남자 전용) ──────────────────────────────────── */}
        {activeStyle === 'weight' && isMale && <motion.div key="weight" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          <div className="mb-8" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
            {WEIGHT_OPTIONS.map(opt => {
              const isSel = selectedWeight.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  onClick={() => toggleIn(setSelectedWeight)(opt.id)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, textAlign: 'center', alignSelf: 'start' }}
                >
                  <div style={{
                    position: 'relative', overflow: 'hidden', aspectRatio: '8/9', marginBottom: 10,
                    outline: isSel ? '2px solid #1A1A1A' : '2px solid transparent', outlineOffset: -2,
                  }}>
                    <img src={`/new/style/male/weight-${opt.id}.jpg`} alt={opt.label} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center top', display: 'block', filter: isSel ? 'none' : 'brightness(0.93)' }} />
                    {isSel && (
                      <>
                        <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.06)' }} />
                        <div style={{ position: 'absolute', top: 6, right: 6, width: 18, height: 18, background: '#1A1A1A', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <span style={{ color: '#FFF', fontSize: 8, fontWeight: 700 }}>✓</span>
                        </div>
                      </>
                    )}
                  </div>
                  <p style={{ fontSize: 13, fontWeight: isSel ? 600 : 400, color: '#111111', marginBottom: 6, letterSpacing: '-0.01em' }}>{opt.label}</p>
                  <div style={{ width: 18, height: 1, background: '#D8D4CE', margin: '0 auto 6px' }} />
                  {opt.tags.map(t => (
                    <p key={t} style={{ fontSize: 10, lineHeight: 1.75, color: isSel ? '#555555' : '#AAAAAA', fontWeight: 300 }}>{t}</p>
                  ))}
                </button>
              );
            })}
          </div>
        </motion.div>}

        {/* ── SECTION 05: 컬러 ────────────────────────────────────── */}
        {activeStyle === 'color' && <motion.div key="color" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          <div className="mb-8" style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 10, alignItems: 'stretch' }}>
            {COLOR_OPTIONS.map(opt => {
              const isSel = selectedColor.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  onClick={() => toggleIn(setSelectedColor)(opt.id)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, textAlign: 'left', height: '100%' }}
                >
                  <div style={{
                    border: isSel ? '2px solid #1A1A1A' : '2px solid transparent',
                    background: '#FAFAF8',
                    padding: '14px 12px 12px',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                  }}>
                    {/* 컬러 사진 — 단색 그라디언트가 아니라 실제 모발 사진 (문서 02) */}
                    <div style={{
                      width: '100%', aspectRatio: '4/3',
                      marginBottom: 12,
                      position: 'relative', overflow: 'hidden',
                    }}>
                      <img
                        src={`/new/style/color-${opt.id}.png`}
                        alt={opt.label}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', filter: isSel ? 'none' : 'brightness(0.93)' }}
                      />
                      {isSel && (
                        <>
                          <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.06)' }} />
                          <div style={{ position: 'absolute', top: 6, right: 6, width: 18, height: 18, background: '#1A1A1A', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <span style={{ color: '#FFF', fontSize: 8, fontWeight: 700 }}>✓</span>
                          </div>
                        </>
                      )}
                      {recommendedColor === opt.id && (
                        <div style={{ position: 'absolute', top: 6, left: 6, background: '#1A1A1A', color: '#FFF', fontSize: 8, letterSpacing: '0.08em', padding: '3px 7px', fontFamily: MONO }}>
                          RECOMMENDED
                        </div>
                      )}
                    </div>
                    {/* Label */}
                    <p style={{ fontSize: 13, fontWeight: isSel ? 600 : 400, color: '#111111', marginBottom: 8, letterSpacing: '-0.01em', lineHeight: 1.3 }}>{opt.label}</p>
                    <div style={{ width: 18, height: 1, background: '#D8D4CE', marginBottom: 8 }} />
                    {/* Tags — 문서 02 처럼 낱개 뱃지 */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 8 }}>
                      {opt.tags.map(t => (
                        <span key={t} style={{ fontSize: 9, color: isSel ? '#555555' : '#AAAAAA', fontFamily: MONO, letterSpacing: '0.04em', background: '#F2F2F0', border: '1px solid #E6E6E2', padding: '2px 6px' }}>#{t}</span>
                      ))}
                    </div>
                    {/* Desc */}
                    <p style={{ fontSize: 10, color: isSel ? '#444444' : '#AAAAAA', lineHeight: 1.65, fontWeight: 300, marginBottom: 10 }}>{opt.desc}</p>
                    {/* COLOR CODE */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, paddingTop: 8, borderTop: '1px solid #EAEAE6', marginTop: 'auto' }}>
                      <span style={{ fontSize: 8, letterSpacing: '0.14em', color: '#AAAAAA', fontFamily: MONO }}>COLOR CODE</span>
                      <span style={{ width: 10, height: 10, borderRadius: '50%', background: opt.code, border: '1px solid rgba(0,0,0,0.12)', flexShrink: 0 }} />
                      <span style={{ fontSize: 9, color: '#666666', fontFamily: MONO }}>{opt.code}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 20, padding: '14px 18px', background: '#F7F7F5', border: '1px solid #EFEFED' }}>
            <span style={{ fontFamily: MONO, fontSize: 8, letterSpacing: '0.22em', color: '#AAAAAA', flexShrink: 0, paddingTop: 2 }}>CONSULTING NOTE</span>
            <div style={{ width: 1, alignSelf: 'stretch', background: '#E0E0DC' }} />
            <div>
              <p style={{ fontSize: 11, color: '#666666', lineHeight: 1.75, fontWeight: 300 }}>헤어 컬러는 이미지타입과 피부 톤을 고려하여 선택해야 가장 자연스럽고 완성도 있는 연출이 가능합니다.</p>
              <p style={{ fontSize: 11, color: '#666666', lineHeight: 1.75, fontWeight: 300 }}>고유미를 살리거나 추구미 방향으로 보완하는 컬러 전략을 제안해드립니다.</p>
            </div>
          </div>
        </motion.div>}

          </AnimatePresence>
        </motion.div>

        {/* ── Selection Summary ───────────────────────────────────── */}
        {[selectedBangs, selectedParting, selectedLength, selectedCurl, selectedColor].some(a => a.length > 0) && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="mb-8 p-4"
            style={{ background: '#F7F7F5', border: '1px solid #EBEBEB', borderRadius: 2 }}
          >
            <p className="text-[9px] tracking-[0.18em] text-[#AAAAAA] mb-3" style={{ fontFamily: MONO }}>
              CONSULTING SUMMARY
            </p>
            <div className="flex flex-wrap gap-3">
              {[
                { key: 'bangs',   label: '앞머리', ids: selectedBangs,   opts: BANGS_OPTIONS },
                { key: 'parting', label: '가르마', ids: selectedParting, opts: PARTING_OPTIONS },
                { key: 'length',  label: '길이',   ids: selectedLength,  opts: LENGTH_OPTIONS },
                { key: 'curl',    label: '컬',     ids: selectedCurl,    opts: CURL_OPTIONS },
                { key: 'weight',  label: '무게감', ids: isMale ? selectedWeight : [], opts: WEIGHT_OPTIONS },
                { key: 'color',   label: '컬러',   ids: selectedColor,   opts: COLOR_OPTIONS },
              ].map(({ key, label, ids, opts }) => ids.length ? (
                <div key={key} className="flex items-center gap-1.5">
                  <span className="text-[9px] text-[#BBBBBB]">{label}</span>
                  {ids.map(id => (
                    <span key={id} className="text-[11px] font-medium text-[#1A1A1A] px-2 py-0.5"
                      style={{ background: '#E8E8E4', borderRadius: 2 }}>
                      {opts.find(o => o.id === id)?.label}
                    </span>
                  ))}
                </div>
              ) : null)}
            </div>
          </motion.div>
        )}

        {/* ── CTA ────────────────────────────────────────────────── */}
        <div className="border-t border-[#E8E8E4] pt-5">
          <p className="text-[9px] tracking-[0.18em] text-[#AAAAAA] mb-3" style={{ fontFamily: MONO }}>HAIR CONSULTING</p>
          <button onClick={onNext}
            className="w-full py-5 text-[12px] tracking-[0.08em] text-white flex items-center justify-center gap-3 transition-colors"
            style={{
              background: allSelected ? '#111111' : '#CCCCCC',
              border: 'none',
              cursor: allSelected ? 'pointer' : 'default',
              fontWeight: 500,
              borderRadius: 0,
            }}>
            {allSelected
              ? '다음 단계로 진행 →'
              : `선택 완료 후 다음 단계 가능 (${selectedCount}/${requiredStyles.length})`}
          </button>
        </div>
      </div>
    </div>
  );
}
