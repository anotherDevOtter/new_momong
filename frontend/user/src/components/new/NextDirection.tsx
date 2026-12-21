'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronDown } from 'lucide-react';
import { BrandHeader } from './BrandHeader';
import { TreatmentPhotoCamera } from './TreatmentPhotoCamera';
import { MONO } from './faceAnalysisData';

// ── Types ──────────────────────────────────────────────────────────────────

export type ServiceKey =
  | 'CUT' | 'BANG' | 'PERM' | 'DOWN_PERM' | 'ROOT_PERM' | 'STRAIGHT'
  | 'COLOR' | 'ROOT_COLOR' | 'BLEACH' | 'CLINIC' | 'SCALP';

export interface CycleEvent {
  offsetWeeks: number;
  label: string;       // 시점 텍스트: "약 7주 후"
  monthHint: string;   // 월 힌트: "10월"
  type: 'CARE' | 'DESIGN' | 'REVIEW';
  services: string[];  // 한글 시술명: ["뿌리펌"]
  purpose: string;     // 방문 목적: "뿌리 볼륨 확인"
  note: string;
}

/** 예전 리포트가 보던 월 단위 계획. 시안3 화면은 주 단위(cycleEvents)로 잡지만,
 *  리포트를 아직 안 바꿔서 여기서 월로 환산해 같이 실어 보낸다. (2026-09-11) */
export type ServiceType = 'cut' | 'perm' | 'color' | 'clinic';

export interface MonthCycleData {
  month: number;
  services: ServiceType[];
  memo: string;
}

export interface CycleData {
  todayServices: ServiceKey[];
  todayDetails: Partial<Record<string, string[]>>;
  gender: 'female' | 'male';
  nextCare: { minWeeks: number; maxWeeks: number; services: string[] } | null;
  nextDesign: { minWeeks: number; maxWeeks: number; services: string[] } | null;
  cycleEvents: CycleEvent[];
  /** 홈케어 요약 — 리포트 Page03 의 YOUR HOME CARE 가 쓴다 */
  homeCare?: string[];
  /** 방향별 세부 선택 (길이→미디움 등). 화면에만 있던 값이라 저장되지 않아
   *  공유 링크로 열면 리포트에서 사라졌다. (2026-09-11) */
  subSelections?: Record<string, string>;
  /** 방향별 메모 — 옵션으로 못 적는 얘기 (2026-09-12) */
  memos?: Record<string, string>;
  /** 디자이너가 직접 고친 시술별 주기(주). 없으면 다시 열 때 자동 계산값으로 되돌아간다 (2026-12-21) */
  cycleOverrides?: Partial<Record<string, number>>;
  /** ↓ 아래 셋은 지금 리포트가 보는 값. 시안3 리포트로 갈아탈 때 정리한다. */
  selectedMonths: MonthCycleData[];
  directions?: DirectionOption[];
  changeLevel?: number;
}

interface NextDirectionProps {
  onBack: () => void;
  onNext: () => void;
  onCycleDataChange?: (data: CycleData) => void;
  onSubSelectionsChange?: (sel: Record<string, string>) => void;
  beforePhoto?: string | null;
  afterPhoto?: string | null;
  onBeforePhotoChange?: (url: string | null) => void;
  onAfterPhotoChange?: (url: string | null) => void;
  /** 저장된 상담을 다시 열 때 복원할 값 (같은 날 기록만) */
  initial?: CycleData | null;
  /** 고객 성별 — '오늘의 시술' 성별 선택의 시작값 */
  customerGender?: string | null;
}

export type DirectionOption = 'length' | 'color' | 'bangs' | 'perm' | 'recovery' | 'image';

interface DirectionItem {
  id: DirectionOption;
  label: string;
  sublabel: string;
  impact: number;
  en: string;
  options: string[];
}

// ── Service metadata ───────────────────────────────────────────────────────

type ServiceMeta = {
  label: string;
  ko: string;
  type: 'CARE' | 'DESIGN';
  femaleWeeks?: [number, number];
  maleWeeks?: [number, number];
  weeks?: [number, number];
  nextLabel: string;
  noAutoRepeat?: boolean;
};

export const SERVICES: Record<ServiceKey, ServiceMeta> = {
  CUT:        { label: 'CUT',        ko: '커트',           type: 'DESIGN', femaleWeeks: [7, 9],   maleWeeks: [3, 4],   nextLabel: 'CUT CHECK' },
  BANG:       { label: 'BANG',       ko: '앞머리',          type: 'DESIGN', weeks: [3, 4],                               nextLabel: 'BANG CHECK' },
  PERM:       { label: 'PERM',       ko: '펌',              type: 'DESIGN', femaleWeeks: [18, 22], maleWeeks: [12, 14], nextLabel: 'PERM CHECK' },
  DOWN_PERM:  { label: 'DOWN PERM',  ko: '다운펌',          type: 'DESIGN', weeks: [4, 6],                               nextLabel: 'DOWN PERM CHECK' },
  ROOT_PERM:  { label: 'ROOT PERM',  ko: '뿌리펌',          type: 'DESIGN', weeks: [7, 9],                               nextLabel: 'ROOT VOLUME CHECK' },
  STRAIGHT:   { label: 'STRAIGHT',   ko: '매직/스트레이트', type: 'DESIGN', weeks: [20, 22],                             nextLabel: 'STRAIGHT CHECK' },
  COLOR:      { label: 'COLOR',      ko: '전체 염색',       type: 'DESIGN', weeks: [7, 9],                               nextLabel: 'COLOR CHECK' },
  ROOT_COLOR: { label: 'ROOT COLOR', ko: '뿌리 염색',       type: 'DESIGN', weeks: [5, 7],                               nextLabel: 'ROOT COLOR CHECK' },
  BLEACH:     { label: 'BLEACH',     ko: '탈색',            type: 'CARE',   weeks: [3, 4],                               nextLabel: 'CONDITION CHECK', noAutoRepeat: true },
  CLINIC:     { label: 'CLINIC',     ko: '클리닉',          type: 'CARE',   weeks: [3, 4],                               nextLabel: 'CLINIC' },
  SCALP:      { label: 'SCALP',      ko: '두피 관리',       type: 'CARE',   weeks: [0, 0],                               nextLabel: 'SCALP CHECK' },
};

export const SERVICE_ORDER: ServiceKey[] = [
  'CUT', 'BANG', 'PERM', 'DOWN_PERM', 'ROOT_PERM', 'STRAIGHT',
  'COLOR', 'ROOT_COLOR', 'BLEACH', 'CLINIC', 'SCALP',
];

/** 남자만 하는 시술 — 여성 선택일 땐 칸을 숨긴다 (2026-12-13) */
const MALE_ONLY_SERVICES: ServiceKey[] = ['DOWN_PERM'];

/** 성별에 맞는 '오늘의 시술' 칸 순서. 남자는 다운펌이 펌 옆에 붙는다. */
export function serviceOrderFor(gender: 'female' | 'male'): ServiceKey[] {
  return gender === 'male' ? SERVICE_ORDER : SERVICE_ORDER.filter(k => !MALE_ONLY_SERVICES.includes(k));
}

/** 성별을 바꿀 때 그 성별에 없는 시술은 선택에서 뺀다 */
export function keepServicesFor(services: ServiceKey[], gender: 'female' | 'male'): ServiceKey[] {
  const allowed = serviceOrderFor(gender);
  return services.filter(k => allowed.includes(k));
}

// ── Korean labels & visit-purpose copy ────────────────────────────────────

export const SERVICE_KO: Record<ServiceKey, string> = {
  CUT:        '커트',
  BANG:       '앞머리',
  PERM:       '펌',
  DOWN_PERM:  '다운펌',
  ROOT_PERM:  '뿌리펌',
  STRAIGHT:   '매직 / 스트레이트',
  COLOR:      '전체염색',
  ROOT_COLOR: '뿌리염색',
  BLEACH:     '탈색',
  CLINIC:     '클리닉',
  SCALP:      '두피관리',
};

// Per-service visit purposes — index = iteration (0-based)
const VISIT_PURPOSES: Record<ServiceKey, string[]> = {
  CUT:        ['커트 라인 확인',         '커트 형태 유지 확인',       '디자인 밸런스 확인'],
  BANG:       ['앞머리 형태 확인',        '앞머리 라인 정리',           '앞머리 밸런스 확인'],
  PERM:       ['컬 상태 확인',           '볼륨 및 컬 유지 확인',       '디자인 밸런스 확인'],
  DOWN_PERM:  ['옆·뒷머리 눌림 확인',     '다운 상태 유지 확인',        '디자인 밸런스 확인'],
  ROOT_PERM:  ['뿌리 볼륨 확인',         '볼륨 유지 상태 확인',        '디자인 밸런스 확인'],
  STRAIGHT:   ['스트레이트 형태 확인',   '손상 및 형태 점검'],
  COLOR:      ['컬러 퇴색 확인',         '컬러 상태 유지 확인',        '전체 컬러 확인'],
  ROOT_COLOR: ['뿌리 자람 확인',         '컬러 유지 상태 확인',        '컬러 밸런스 확인'],
  BLEACH:     ['모발 상태 확인',         '탈색 컨디션 확인'],
  CLINIC:     ['손상도 및 컨디션 확인',  '모발 회복 상태 확인',        '컨디션 유지 확인'],
  SCALP:      ['두피 상태 확인',         '두피 컨디션 유지'],
};

function getVisitPurpose(key: ServiceKey, iter: number): string {
  const list = VISIT_PURPOSES[key];
  return list[Math.min(iter - 1, list.length - 1)];
}

function weekToKoLabel(week: number): string {
  if (week === 0) return '오늘';
  if (week <= 9) return `약 ${week}주 후`;
  // 4.5 로 나눠 올림하면 서로 다른 주차가 같은 '약 4개월 후' 로 뭉쳤다.
  // 실제 날짜의 월 차이로 센다. (2026-09-11)
  const from = new Date();
  const to = new Date();
  to.setDate(to.getDate() + week * 7);
  const months = Math.max(1, (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth()));
  return `약 ${months}개월 후`;
}

export function weekToMonthHint(week: number): string {
  const d = new Date();
  d.setDate(d.getDate() + week * 7);
  return `${d.getMonth() + 1}월`;
}

// 매장에서 실제로 쓰는 말로 바꿨다. 원장님이 글자로 넘긴 목록 그대로다. (2026-09-12)
export const SERVICE_DETAILS: Partial<Record<ServiceKey, string[]>> = {
  CUT:       ['전체 커트', '앞머리 커트', '레이어', '길이 조정', '숱 조절'],
  PERM:      ['C컬', 'S컬', 'C + S', '웨이브', '스트레이트'],
  ROOT_PERM: ['윗볼륨', '옆볼륨', '뒷볼륨'],
  COLOR:     ['전체 염색', '톤업', '톤다운', '색감 변경', '새치커버'],
  ROOT_COLOR:['뿌리 염색', '섀도 루트', '새치커버'],
  BLEACH:    ['뿌리탈색', '전체탈색', '옴브레', '솜브레', '특수컬러'],
  CLINIC:    ['아윤채', '나노힐', '스페셜', '프리미엄', '포레스파', '릴렉싱스파', '스케일링'],
};

/** 남자 고객 — 펌 세부를 남자 펌 이름으로. NEXT DIRECTION 의 남자 컬 칸과 같은 이름 (2026-12-09) */
const MALE_SERVICE_DETAILS: Partial<Record<ServiceKey, string[]>> = {
  PERM: ['가르마펌', '애즈펌', '볼륨펌', '쉐도우펌'],
};

/** 성별에 맞는 시술 세부 선택지 */
export function serviceDetailsFor(key: ServiceKey, gender: 'female' | 'male'): string[] | undefined {
  return (gender === 'male' && MALE_SERVICE_DETAILS[key]) || SERVICE_DETAILS[key];
}

// ── After care content ─────────────────────────────────────────────────────

type CareTip = { label: string; text: string };
export type { CareTip };
export const AFTER_CARE: Record<ServiceKey, { title: string; tips: CareTip[] }> = {
  CUT: {
    title: 'CUT CARE',
    tips: [
      { label: 'DRYING',      text: '뿌리부터 먼저 말린 뒤 디자인된 방향에 맞춰 결을 정리합니다.' },
      { label: 'STYLING',     text: '무거운 제품보다 가벼운 크림이나 에센스를 소량 사용합니다.' },
      { label: 'VOLUME',      text: '볼륨이 필요한 부위는 완전히 마르기 전에 방향을 잡아주세요.' },
      { label: 'NEXT CHECK',  text: '남성: 3–4주 / 여성: 약 8주 후 점검' },
    ],
  },
  BANG: {
    title: 'BANG CARE',
    tips: [
      { label: 'DRYING',     text: '세안이나 샴푸 후 앞머리 뿌리를 바로 말립니다.' },
      { label: 'DIRECTION',  text: '원하는 방향 반대로 먼저 말린 뒤 최종 방향으로 정리합니다.' },
      { label: 'PRODUCT',    text: '뿌리에 무거운 제품 사용을 줄입니다.' },
      { label: 'NEXT CHECK', text: '3–4주 후 형태 점검 권장' },
    ],
  },
  PERM: {
    title: 'PERM CARE',
    tips: [
      { label: 'FIRST WASH', text: '첫 샴푸 시점은 담당 디자이너 안내에 따릅니다.' },
      { label: 'DRYING',     text: '젖은 머리를 강하게 비비지 않고 컬 방향대로 손으로 말립니다.' },
      { label: 'CURL',       text: '필요 시 디퓨저를 사용하고 컬을 손으로 감아 형태를 유지합니다.' },
      { label: 'HEAT',       text: '고열 아이론 사용을 줄이고 열 보호 제품을 사용합니다.' },
      { label: 'NEXT CHECK', text: '남성: 약 3개월 / 여성: 약 4–5개월' },
    ],
  },
  DOWN_PERM: {
    title: 'DOWN PERM CARE',
    tips: [
      { label: 'FIRST WASH', text: '시술 당일은 샴푸를 피하고, 다음 날부터 감습니다.' },
      { label: 'DRYING',     text: '옆·뒷머리는 위에서 아래로 눌러주듯 말려 뜨지 않게 합니다.' },
      { label: 'SLEEP',      text: '완전히 말린 뒤 잠자리에 들어 눌림 방향이 흐트러지지 않게 합니다.' },
      { label: 'NEXT CHECK', text: '약 4–6주 후 옆머리 뜸 상태 점검' },
    ],
  },
  ROOT_PERM: {
    title: 'ROOT PERM CARE',
    tips: [
      { label: 'DRYING',     text: '뿌리를 눌러 말리지 않습니다.' },
      { label: 'VOLUME',     text: '원하는 볼륨 방향 반대쪽으로 먼저 건조한 후 최종 방향으로 정리합니다.' },
      { label: 'PRODUCT',    text: '두피 가까이에 무거운 오일이나 크림을 많이 사용하지 않습니다.' },
      { label: 'NEXT CHECK', text: '약 2개월 후 볼륨 상태 점검' },
    ],
  },
  STRAIGHT: {
    title: 'STRAIGHT CARE',
    tips: [
      { label: 'SHAPE',      text: '시술 직후 모발이 심하게 접히거나 강하게 묶이는 행동을 주의합니다.' },
      { label: 'HEAT',       text: '고열 사용을 줄입니다.' },
      { label: 'MOISTURE',   text: '건조한 부위에 트리트먼트 또는 컨디셔닝 제품을 사용합니다.' },
      { label: 'NEXT CHECK', text: '약 5개월 전후 전체 상태 재점검' },
    ],
  },
  COLOR: {
    title: 'COLOR CARE',
    tips: [
      { label: 'WATER',      text: '지나치게 뜨거운 물보다 미지근한 물을 사용합니다.' },
      { label: 'SHAMPOO',    text: '컬러 모발용 샴푸 또는 세정력이 강하지 않은 제품을 사용합니다.' },
      { label: 'HEAT',       text: '열기구 사용 시 열 보호 제품을 사용합니다.' },
      { label: 'UV',         text: '강한 자외선과 고열 노출을 줄입니다.' },
      { label: 'NEXT CHECK', text: 'Full Color: 약 2개월 후 컬러 상태 점검' },
    ],
  },
  ROOT_COLOR: {
    title: 'ROOT COLOR CARE',
    tips: [
      { label: 'SCALP',       text: '염색 직후 두피를 강하게 긁거나 문지르지 않습니다.' },
      { label: 'IRRITATION',  text: '자극이나 불편감이 지속되면 전문가 상담을 권장합니다.' },
      { label: 'NEXT CHECK',  text: '약 6주 후 뿌리 자람 상태 점검' },
    ],
  },
  BLEACH: {
    title: 'BLEACH CARE',
    tips: [
      { label: 'MOISTURE / PROTEIN', text: '수분과 단백질 밸런스 관리를 병행합니다.' },
      { label: 'HEAT',               text: '고열 아이론 사용을 최소화합니다.' },
      { label: 'WET HAIR',           text: '젖은 상태에서 강한 빗질이나 당김을 피합니다.' },
      { label: 'TREATMENT',          text: '컨디셔너 또는 트리트먼트를 사용합니다.' },
      { label: 'NEXT CHECK',         text: '3–4주 내 손상 상태 점검 권장. 재탈색 일정은 상태 확인 후 결정합니다.' },
    ],
  },
  CLINIC: {
    title: 'CLINIC CARE',
    tips: [
      { label: 'HOME CARE',  text: '홈케어 트리트먼트를 병행합니다.' },
      { label: 'HEAT',       text: '고열 사용을 줄입니다.' },
      { label: 'DAMAGE',     text: '반복 손상 부위를 집중 관리합니다.' },
      { label: 'NEXT CHECK', text: '3–4주 후 모발 상태 점검' },
    ],
  },
  SCALP: {
    title: 'SCALP CARE',
    tips: [
      { label: 'CONDITION',  text: '두피 상태에 따라 전문적인 관리를 진행합니다.' },
      { label: 'SHAMPOO',    text: '두피 유형에 맞는 샴푸를 선택합니다.' },
      { label: 'RINSE',      text: '샴푸 후 충분히 헹궈줍니다.' },
      { label: 'NOTE',       text: '이상 반응이 지속되면 의료 전문가 상담을 권장합니다.' },
    ],
  },
};

export const HOME_CARE_TIPS: Partial<Record<ServiceKey, string[]>> = {
  CUT:        ['뿌리부터 먼저 말리기', '열기구 사용 전 열 보호제 사용'],
  BANG:       ['세안 후 앞머리 뿌리 바로 말리기', '뿌리에 무거운 제품 사용 줄이기'],
  PERM:       ['젖은 머리 강하게 비비지 않기', '컬 방향대로 손으로 말리기', '열 보호제 사용'],
  DOWN_PERM:  ['당일 샴푸 피하기', '옆·뒷머리는 위에서 아래로 눌러 말리기'],
  ROOT_PERM:  ['뿌리를 눌러 말리지 않기', '두피 가까이 무거운 오일 사용 줄이기'],
  STRAIGHT:   ['시술 직후 심하게 접히거나 강하게 묶는 행동 주의', '고열 사용 줄이기'],
  COLOR:      ['미지근한 물로 샴푸하기', '열 보호제 사용', '자외선과 고열 노출 줄이기'],
  ROOT_COLOR: ['염색 직후 두피 강하게 긁거나 문지르지 않기', '미지근한 물로 샴푸하기'],
  BLEACH:     ['수분과 단백질 밸런스 관리', '고열 아이론 사용 최소화', '젖은 상태 강한 빗질 피하기'],
  CLINIC:     ['손상 부위 트리트먼트 관리', '고열 사용 줄이기', '젖은 모발을 강하게 빗지 않기'],
  SCALP:      ['충분히 헹구기', '지나치게 강한 세정 피하기'],
};

// ── Helpers ────────────────────────────────────────────────────────────────

function getServiceWeeks(key: ServiceKey, gender: 'female' | 'male'): [number, number] {
  const meta = SERVICES[key];
  if (gender === 'male' && meta.maleWeeks) return meta.maleWeeks;
  if (gender === 'female' && meta.femaleWeeks) return meta.femaleWeeks;
  return meta.weeks ?? [0, 0];
}

/** 시술별로 직접 고친 주기(주). 없으면 자동 계산값을 쓴다 (2026-12-13) */
export type CycleOverrides = Partial<Record<ServiceKey, number>>;

export interface ServiceCycle {
  key: ServiceKey;
  ko: string;
  type: 'CARE' | 'DESIGN';
  minWeeks: number;
  maxWeeks: number;
  isCustom: boolean;
}

/**
 * 오늘 한 시술 하나하나의 다음 주기. '약 3주 후' 하나로 뭉뚱그리지 않고
 * 커트 3–4주, 뿌리펌 7–9주처럼 항목별로 보여준다 (2026-12-13)
 */
export function computeServiceCycles(services: ServiceKey[], gender: 'female' | 'male', overrides: CycleOverrides = {}): ServiceCycle[] {
  const out: ServiceCycle[] = [];
  for (const key of services) {
    const [mn, mx] = getServiceWeeks(key, gender);
    const custom = overrides[key];
    if (!custom && mn === 0) continue;
    out.push({
      key, ko: SERVICES[key].ko, type: SERVICES[key].type,
      minWeeks: custom ?? mn, maxWeeks: custom ?? mx, isCustom: !!custom,
    });
  }
  return out.sort((a, b) => a.minWeeks - b.minWeeks);
}

/** 가장 빠른 시술 기준 요약 — 리포트가 보는 nextCare / nextDesign 모양 그대로 */
function summarize(cycles: ServiceCycle[], type: 'CARE' | 'DESIGN') {
  const list = cycles.filter(c => c.type === type);
  if (!list.length) return null;
  const first = list[0];
  return { minWeeks: first.minWeeks, maxWeeks: first.maxWeeks, services: list.map(c => SERVICES[c.key].nextLabel) };
}

export function computeNextCare(services: ServiceKey[], gender: 'female' | 'male', overrides: CycleOverrides = {}) {
  return summarize(computeServiceCycles(services, gender, overrides), 'CARE');
}

export function computeNextDesign(services: ServiceKey[], gender: 'female' | 'male', overrides: CycleOverrides = {}) {
  return summarize(computeServiceCycles(services, gender, overrides), 'DESIGN');
}

/** 오늘부터 몇 번째 달인지 (같은 달 0, 다음 달 1 …) */
function monthIndex(from: Date, to: Date) {
  return (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
}

/**
 * 6개월 주기 — 달력의 달마다 한 칸.
 * 예전엔 2주 안쪽 방문을 한 덩어리로 묶고 평균 날짜를 찍어서, 4월이 빠지고 5월이 두 번 나왔다.
 * 이제 시술마다 날짜를 내 보고 그 날짜가 떨어지는 달에 넣는다. 한 달은 한 번만 나온다 (2026-12-13)
 * 시술이 없는 달은 빼고 넘긴다 — 화면에서 '홈케어' 칸으로 채운다.
 */
export function computeCycleEvents(services: ServiceKey[], gender: 'female' | 'male', overrides: CycleOverrides = {}): CycleEvent[] {
  const MONTHS = 6;
  const today = new Date();
  const buckets = new Map<number, { firstWeek: number; types: Set<'CARE' | 'DESIGN'>; items: { key: ServiceKey; iter: number }[] }>();

  for (const c of computeServiceCycles(services, gender, overrides)) {
    const meta = SERVICES[c.key];
    for (let iter = 1; ; iter++) {
      if (meta.noAutoRepeat && iter > 1) break;
      const week = c.minWeeks * iter;
      const d = new Date(today);
      d.setDate(d.getDate() + week * 7);
      const m = monthIndex(today, d);
      if (m > MONTHS) break;
      const b = buckets.get(m) ?? { firstWeek: week, types: new Set(), items: [] };
      b.firstWeek = Math.min(b.firstWeek, week);
      b.types.add(c.type);
      // 같은 달에 같은 시술이 두 번(남자 커트 3주 등) 잡혀도 한 번만 적는다
      if (!b.items.some(i => i.key === c.key)) b.items.push({ key: c.key, iter });
      buckets.set(m, b);
    }
  }

  const events: CycleEvent[] = [];
  for (const m of [...buckets.keys()].sort((a, b) => a - b)) {
    if (m === MONTHS) continue; // 마지막 달은 아래에서 재확인과 합친다
    const b = buckets.get(m)!;
    const purposes = [...new Set(b.items.map(i => getVisitPurpose(i.key, i.iter)))];
    events.push({
      offsetWeeks: b.firstWeek,
      label: weekToKoLabel(b.firstWeek),
      monthHint: weekToMonthHint(b.firstWeek),
      type: b.types.has('DESIGN') ? 'DESIGN' : 'CARE',
      services: b.items.map(i => SERVICE_KO[i.key]),
      purpose: purposes.slice(0, 2).join(' · '),
      note: '',
    });
  }

  // 6개월째 — 그달 시술이 있으면 같이 적고, 헤어 이미지 재확인으로 마무리
  const last = buckets.get(MONTHS);
  events.push({
    offsetWeeks: 26,
    label: weekToKoLabel(26),
    monthHint: weekToMonthHint(26),
    type: 'REVIEW',
    services: last ? last.items.map(i => SERVICE_KO[i.key]) : [],
    purpose: '헤어 이미지 재확인',
    note: '',
  });

  return events;
}

/** 화면용 — 다음 달부터 재확인 달까지 빠짐없이 한 칸씩. 시술 없는 달은 빈 칸(홈케어)으로 채운다 */
function fillMonths(events: CycleEvent[]): CycleEvent[] {
  const today = new Date();
  const at = (w: number) => { const d = new Date(today); d.setDate(d.getDate() + w * 7); return d; };
  const byMonth = new Map(events.map(ev => [monthIndex(today, at(ev.offsetWeeks)), ev]));
  const months = [...byMonth.keys()];
  const first = Math.min(1, ...months);
  const last = Math.max(...months);
  const out: CycleEvent[] = [];
  for (let m = first; m <= last; m++) {
    const ev = byMonth.get(m);
    if (ev) { out.push(ev); continue; }
    const d = new Date(today.getFullYear(), today.getMonth() + m, 1);
    out.push({ offsetWeeks: 0, label: '', monthHint: `${d.getMonth() + 1}월`, type: 'CARE', services: [], purpose: '', note: '' });
  }
  return out;
}

function getHomeCare(services: ServiceKey[]): string[] {
  const seen = new Set<string>();
  const tips: string[] = [];
  for (const s of services) {
    for (const t of HOME_CARE_TIPS[s] ?? []) {
      if (!seen.has(t)) { seen.add(t); tips.push(t); }
    }
  }
  return tips.slice(0, 5);
}

/** 이동 방향 6개. 화면과 리포트가 같은 표를 본다. */
export const DIRECTION_ITEMS: DirectionItem[] = [
  { id: 'length',   label: '길이 변화',   sublabel: '롱 / 미디움 / 단발 / 숏',             en: 'LENGTH',   impact: 3, options: ['유지', '롱', '미디움', '단발', '숏'] },
  { id: 'bangs',    label: '앞머리 변화', sublabel: '시스루 / 풀뱅 / 처피뱅 / 사이드뱅',  en: 'BANG',     impact: 2, options: ['유지', '시스루뱅', '풀뱅', '처피뱅', '사이드뱅', '스틱뱅'] },
  { id: 'color',    label: '컬러 변화',   sublabel: '톤업 / 톤다운 / 컬러변경 / 탈색',    en: 'COLOR',    impact: 2, options: ['유지', '톤업', '톤다운', '컬러변경', '탈색'] },
  { id: 'perm',     label: '컬 / 볼륨',   sublabel: '스트레이트 / 웨이브 / C컬 / S컬 / CS컬 / 뿌리펌', en: 'PERM', impact: 3, options: ['유지', '스트레이트', '웨이브', 'C컬', 'S컬', 'CS컬', '뿌리펌'] },
  { id: 'recovery', label: '손상 회복',   sublabel: '홈케어 / 클리닉 진행',               en: 'RECOVERY', impact: 1, options: ['홈케어', '클리닉 진행'] },
  { id: 'image',    label: '이미지 변화', sublabel: '새로운 디자인 / 이미지 재분석',       en: 'IMAGE',    impact: 4, options: ['새로운 디자인', '이미지 재분석'] },
  ];

/**
 * 남자 고객용 — 길이·앞머리·컬 칸을 남자 머리 이름으로 바꾼다. 나머지 칸은 같다 (2026-12-09)
 * 앞머리 이름은 헤어 컨설팅 화면의 남자 선택지(가르마·내린머리·포마드)와 맞췄다.
 */
const MALE_DIRECTION_OVERRIDES: Partial<Record<DirectionOption, Pick<DirectionItem, 'sublabel' | 'options'>>> = {
  length: { sublabel: '숏 / 투블럭 / 미디움 / 롱',          options: ['유지', '숏', '투블럭', '미디움', '롱'] },
  bangs:  { sublabel: '내린머리 / 가르마 / 포마드',          options: ['유지', '내린머리', '가르마', '포마드'] },
  perm:   { sublabel: '스트레이트 / C컬 / 웨이브 / 뿌리펌 / 다운펌', options: ['유지', '스트레이트', 'C컬', '웨이브', '뿌리펌', '다운펌'] },
};

/** 성별에 맞는 이동 방향 표. 화면과 리포트가 같이 쓴다. */
export function directionItemsFor(gender?: string | null): DirectionItem[] {
  const male = gender === 'male' || gender === '남자';
  return male ? DIRECTION_ITEMS.map(d => ({ ...d, ...MALE_DIRECTION_OVERRIDES[d.id] })) : DIRECTION_ITEMS;
}


/** 변화 강도 1~4. changeLevel 0 은 '아직 안 고름'. */
export const CHANGE_LEVELS = [
  { level: 1, label: '안정 유지', color: 'bg-blue-500' },
  { level: 2, label: '소폭 변화', color: 'bg-green-500' },
  { level: 3, label: '중간 변화', color: 'bg-yellow-500' },
  { level: 4, label: '이미지 전환', color: 'bg-red-500' },
];

/**
 * 시안3 화면은 주 단위로 잡는데 지금 리포트는 월 단위(selectedMonths)를 본다.
 * 리포트를 시안3 구조로 갈아탈 때까지 여기서 환산해 같이 실어 보낸다. (2026-09-11)
 */
const SERVICE_TYPE_OF: Record<string, ServiceType> = {
  '커트': 'cut', '앞머리': 'cut',
  '펌': 'perm', '다운펌': 'perm', '뿌리펌': 'perm', '매직 / 스트레이트': 'perm',
  '전체염색': 'color', '뿌리염색': 'color', '탈색': 'color',
  '클리닉': 'clinic', '두피관리': 'clinic',
};

function toMonthPlan(events: CycleEvent[]): MonthCycleData[] {
  const byMonth = new Map<number, MonthCycleData>();
  for (const ev of events) {
    const month = Math.max(1, Math.round(ev.offsetWeeks / 4.345));
    const entry = byMonth.get(month) ?? { month, services: [], memo: '' };
    for (const ko of ev.services) {
      const t = SERVICE_TYPE_OF[ko];
      if (t && !entry.services.includes(t)) entry.services.push(t);
    }
    entry.memo = entry.memo ? `${entry.memo} · ${ev.purpose}` : ev.purpose;
    byMonth.set(month, entry);
  }
  return [...byMonth.values()].sort((a, b) => a.month - b.month);
}

// ── Component ──────────────────────────────────────────────────────────────

// ── 시안 D 공통 모양 (2026-12-10) ──────────────────────────────────────────
// 메인(dev) 톤: 검정 · 회색만. 선택 버튼은 모서리만 살짝 둥근 사각 박스 —
// 고르면 검정 테두리 + 옅은 회색 바탕.
const INK = '#111111';
const BODY = '#555555';
const SUB = '#777777';
const MUTE = '#999999';
const FAINT = '#C9C9C9';
const LINE = '#E5E5E5';
const SOFT = '#F0F0F0';
const PAPER = '#F7F7F7';

function boxStyle(on: boolean): React.CSSProperties {
  return {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    height: 34, padding: '0 14px', borderRadius: 4, fontSize: 12.5, fontFamily: 'inherit',
    border: `1px solid ${on ? INK : LINE}`, background: on ? PAPER : '#FFFFFF',
    color: on ? INK : SUB, fontWeight: on ? 600 : 400, cursor: 'pointer', transition: 'all 0.15s',
  };
}

/** 섹션 제목(한글 + 영문) 한 줄, 그 아래 내용. */
function Block({ title, en, aside, last, children }: {
  title: string; en: string; aside?: React.ReactNode; last?: boolean; children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-5" style={{ padding: '30px 0', borderBottom: last ? 'none' : `1px solid ${LINE}` }}>
      {/* 제목은 내용 위에 한 줄로 (2026-12-10) · 앞의 큰 번호(01~04)는 뺐다 (2026-12-10)
          글씨는 앞 화면(헤어컨설팅)의 섹션 제목과 같게 — 작은 영문 위, 한글 아래. 한글은 굵게 (2026-12-10) */}
      <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
        <div>
          <p style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.22em', color: '#AAAAAA', marginBottom: 12 }}>{en}</p>
          <h2 style={{ fontSize: 24, fontWeight: 600, color: INK, letterSpacing: '-0.02em', lineHeight: 1.25 }}>{title}</h2>
        </div>
        {aside && <div className="ml-auto">{aside}</div>}
      </div>
      <div style={{ minWidth: 0 }}>{children}</div>
    </section>
  );
}

function weeksText(p: { minWeeks: number; maxWeeks: number }) {
  return p.minWeeks === p.maxWeeks ? `약 ${p.minWeeks}주 후` : `약 ${p.minWeeks}–${p.maxWeeks}주 후`;
}

/**
 * NEXT CARE / NEXT DESIGN 칸 — 시술 하나에 한 줄씩 주기를 적는다.
 * 주 수를 눌러 그 시술만 고칠 수 있고, 고친 값은 아래 6개월 주기에도 바로 반영된다 (2026-12-13)
 */
function PlanCard({ label, empty, cycles, onSave, onReset }: {
  label: string; empty: string;
  cycles: ServiceCycle[];
  onSave: (key: ServiceKey, weeks: number) => void;
  onReset: (key: ServiceKey) => void;
}) {
  const [editing, setEditing] = useState<ServiceKey | null>(null);
  const [input, setInput] = useState('');
  const link: React.CSSProperties = { fontSize: 12, color: SUB, background: 'none', border: 'none', cursor: 'pointer', padding: 0, textDecoration: 'underline', textUnderlineOffset: 3 };
  const save = (key: ServiceKey) => { const w = parseInt(input); if (w > 0) onSave(key, w); setEditing(null); };
  return (
    <div style={{ border: `1px solid ${LINE}`, borderRadius: 4, padding: 18 }}>
      <p style={{ fontSize: 11, letterSpacing: '0.2em', color: MUTE }}>{label}</p>
      {!cycles.length ? (
        <p style={{ fontSize: 13, color: MUTE, marginTop: 12 }}>{empty}</p>
      ) : (
        <div style={{ marginTop: 6 }}>
          {cycles.map((c, i) => (
            <div key={c.key} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minHeight: 40, borderTop: i ? `1px solid ${SOFT}` : 'none', padding: '6px 0' }}>
              <span style={{ fontSize: 13, color: INK, width: 96, flexShrink: 0, wordBreak: 'keep-all' }}>{c.ko}</span>
              {editing === c.key ? (
                <>
                  <span style={{ fontSize: 13, color: SUB }}>약</span>
                  <input type="number" value={input} onChange={e => setInput(e.target.value)} min={1} max={52} autoFocus
                    onKeyDown={e => { if (e.key === 'Enter') save(c.key); }}
                    style={{ width: 52, height: 30, fontSize: 14, border: `1px solid ${INK}`, borderRadius: 4, padding: '0 6px', outline: 'none', textAlign: 'center' }} />
                  <span style={{ fontSize: 13, color: SUB }}>주 후</span>
                  <button type="button" onClick={() => save(c.key)} style={{ ...boxStyle(true), height: 28, padding: '0 10px', fontSize: 12 }}>완료</button>
                  <button type="button" onClick={() => setEditing(null)} style={link}>취소</button>
                </>
              ) : (
                <>
                  <button type="button" title="눌러서 주기 고치기" onClick={() => { setEditing(c.key); setInput(String(c.minWeeks)); }}
                    style={{ fontSize: 17, fontWeight: 300, color: INK, background: 'none', border: 'none', cursor: 'pointer', padding: 0, letterSpacing: '-0.01em' }}>
                    {weeksText(c)}
                  </button>
                  {c.isCustom && (
                    <>
                      <span style={{ fontSize: 10.5, letterSpacing: '0.08em', color: INK }}>직접 고침</span>
                      <button type="button" onClick={() => onReset(c.key)} style={link}>되돌리기</button>
                    </>
                  )}
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function NextDirection({
  onBack, onNext, onCycleDataChange, onSubSelectionsChange,
  beforePhoto, afterPhoto, onBeforePhotoChange, onAfterPhotoChange,
  initial, customerGender,
}: NextDirectionProps) {

  // Direction select state
  const [selectedDirections, setSelectedDirections] = useState<DirectionOption[]>(initial?.directions ?? []);
  const [dirSubSel, setDirSubSel] = useState<Record<string, string>>(initial?.subSelections ?? {});
  // 방향별 메모 — 옵션만으로 못 적는 얘기를 디자이너가 남긴다. 리포트에도 실린다 (2026-09-12)
  const [dirMemo, setDirMemo] = useState<Record<string, string>>(initial?.memos ?? {});
  const [openSubItem, setOpenSubItem] = useState<DirectionOption | null>(null);

  // TODAY SERVICE state
  // 저장된 값이 있으면 그것, 없으면 고객 성별로 시작한다. 디자이너가 바꿀 수 있다.
  // (예전에는 늘 여성으로 시작해 남자 고객의 다음 방문 주기가 여성 기준으로 계산됐다)
  const [gender, setGender] = useState<'female' | 'male'>(
    initial?.gender ?? (customerGender === 'male' || customerGender === '남자' ? 'male' : 'female'),
  );
  const [todayServices, setTodayServices] = useState<ServiceKey[]>(initial?.todayServices ?? []);
  const [todayDetails, setTodayDetails] = useState<Partial<Record<ServiceKey, string[]>>>((initial?.todayDetails ?? {}) as Partial<Record<ServiceKey, string[]>>);

  // 시술별로 직접 고친 주기 — NEXT CARE / NEXT DESIGN 과 6개월 주기가 같이 본다 (2026-12-13)
  const [cycleOverrides, setCycleOverrides] = useState<CycleOverrides>((initial?.cycleOverrides ?? {}) as CycleOverrides);

  // 홈케어 가이드 — 접어 두고 필요할 때 연다
  const [showCare, setShowCare] = useState(false);

  // AFTER CARE accordion
  const [openAfterCare, setOpenAfterCare] = useState<ServiceKey | null>(null);

  // Photo input refs
  const beforeInputRef = useRef<HTMLInputElement>(null);
  const afterInputRef = useRef<HTMLInputElement>(null);
  const [cameraSlot, setCameraSlot] = useState<'before' | 'after' | null>(null);

  // Computed
  const serviceCycles = useMemo(() => computeServiceCycles(todayServices, gender, cycleOverrides), [todayServices, gender, cycleOverrides]);
  const cycleEvents = useMemo(() => computeCycleEvents(todayServices, gender, cycleOverrides), [todayServices, gender, cycleOverrides]);
  const homeCare = useMemo(() => getHomeCare(todayServices), [todayServices]);

  const nextCare = useMemo(() => computeNextCare(todayServices, gender, cycleOverrides), [todayServices, gender, cycleOverrides]);
  const nextDesign = useMemo(() => computeNextDesign(todayServices, gender, cycleOverrides), [todayServices, gender, cycleOverrides]);

  useEffect(() => {
    onCycleDataChange?.({
      todayServices, todayDetails, gender, nextCare, nextDesign, cycleEvents,
      homeCare: getHomeCare(todayServices),
      subSelections: dirSubSel,
      memos: dirMemo,
      cycleOverrides,
      // 아래 셋은 아직 시안3 리포트로 갈아타지 않은 페이지들이 본다
      selectedMonths: toMonthPlan(cycleEvents),
      directions: selectedDirections,
      changeLevel: selectedDirections.length === 0 ? 0 : Math.min(4, Math.round(
        selectedDirections.reduce((sum, id) => sum + (DIRECTION_ITEMS.find(d => d.id === id)?.impact ?? 0), 0) /
        selectedDirections.length,
      )),
    });
  }, [todayServices, todayDetails, gender, cycleOverrides, selectedDirections, dirSubSel, dirMemo]);

  const directions = useMemo(() => directionItemsFor(gender), [gender]);

  // 표에서 바로 고른다. 같은 걸 다시 누르면 선택이 풀린다 (2026-12-10 시안 D)
  const pickSubOption = (id: DirectionOption, opt: string) => {
    const clear = dirSubSel[id] === opt;
    const next = { ...dirSubSel };
    if (clear) delete next[id]; else next[id] = opt;
    setDirSubSel(next);
    setSelectedDirections(prev => {
      const active = !clear && opt !== '유지';
      if (active && !prev.includes(id)) return [...prev, id];
      if (!active) return prev.filter(i => i !== id);
      return prev;
    });
    onSubSelectionsChange?.(next);
  };

  const toggleService = (key: ServiceKey) => {
    setTodayServices(prev => {
      if (prev.includes(key)) {
        setTodayDetails(d => { const n = { ...d }; delete n[key]; return n; });
        return prev.filter(k => k !== key);
      }
      return [...prev, key];
    });
    setCycleOverrides(o => { const n = { ...o }; delete n[key]; return n; });
  };

  const toggleDetail = (key: ServiceKey, opt: string) => {
    setTodayDetails(prev => {
      const cur = prev[key] ?? [];
      return { ...prev, [key]: cur.includes(opt) ? cur.filter(o => o !== opt) : [...cur, opt] };
    });
  };

  return (
    <div className="min-h-screen bg-white" style={{ fontFamily: "'Pretendard Variable','Inter',-apple-system,sans-serif", color: INK }}>
      <BrandHeader />

      <div className="pt-20 pb-24 max-w-3xl mx-auto px-5">

        {/* Page header — 시안 D: 왼쪽 제목, 아래 검정 한 줄 */}
        <div style={{ paddingBottom: 26, borderBottom: `1px solid ${INK}` }}>
          {/* 영문은 앞 화면(헤어컨설팅)과 같게, 한글 제목은 굵게 (2026-12-10) */}
          <p style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.22em', color: '#AAAAAA', marginBottom: 6 }}>PERSONAL REPORT</p>
          <h1 style={{ fontSize: 28, fontWeight: 600, color: INK, letterSpacing: '-0.02em', lineHeight: 1.3 }}>퍼스널 리포트</h1>
        </div>

        {/* ── 01 다음 방향 — 표 한 장, 줄마다 선택지 ─────────────────── */}
        <Block title="다음 방향" en="NEXT DIRECTION">
          <div>
            {directions.map(dir => {
              const selectedOpt = dirSubSel[dir.id];
              const memoOpen = openSubItem === dir.id;
              return (
                <div key={dir.id} style={{ display: 'flex', gap: 12, padding: '10px 0', borderBottom: `1px solid ${SOFT}` }}>
                  <div style={{ width: 84, flexShrink: 0, paddingTop: 4 }}>
                    <p style={{ fontSize: 13, fontWeight: 600, color: INK }}>{dir.label.replace(' 변화', '')}</p>
                    <p style={{ fontSize: 10, letterSpacing: '0.16em', color: MUTE, marginTop: 2 }}>{dir.en}</p>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                      {dir.options.map(opt => (
                        <button key={opt} type="button" onClick={() => pickSubOption(dir.id, opt)} style={boxStyle(selectedOpt === opt)}>
                          {opt}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setOpenSubItem(memoOpen ? null : dir.id)}
                        style={{ marginLeft: 'auto', fontSize: 12, color: dirMemo[dir.id] ? INK : MUTE, background: 'none', border: 'none', cursor: 'pointer', padding: '0 2px' }}
                      >
                        {dirMemo[dir.id] ? '메모 ✓' : '+ 메모'}
                      </button>
                    </div>
                    {/* 메모 — 옵션만으로 못 적는 얘기를 남긴다 (2026-09-12) */}
                    {memoOpen ? (
                      <input
                        type="text"
                        autoFocus
                        value={dirMemo[dir.id] ?? ''}
                        onChange={e => setDirMemo({ ...dirMemo, [dir.id]: e.target.value })}
                        placeholder="메모 (선택)"
                        style={{ marginTop: 8, width: '100%', padding: '8px 10px', fontSize: 13, fontFamily: 'inherit', color: INK, background: '#FFFFFF', border: `1px solid ${LINE}`, borderRadius: 4, outline: 'none' }}
                      />
                    ) : dirMemo[dir.id] ? (
                      <p style={{ fontSize: 12, color: SUB, marginTop: 6 }}>{dirMemo[dir.id]}</p>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </Block>

        {/* ── 02 시술 전 · 후 사진 ─────────────────────────────────── */}
        <Block title="전 · 후 사진" en="BEFORE / AFTER">
          <input type="file" accept="image/*" ref={beforeInputRef} style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) onBeforePhotoChange?.(URL.createObjectURL(f)); e.target.value = ''; }} />
          <input type="file" accept="image/*" ref={afterInputRef} style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) onAfterPhotoChange?.(URL.createObjectURL(f)); e.target.value = ''; }} />

          {cameraSlot && (
            <TreatmentPhotoCamera
              title={cameraSlot === 'before' ? '시술 전 사진' : '시술 후 사진'}
              onCapture={(url) => {
                (cameraSlot === 'before' ? onBeforePhotoChange : onAfterPhotoChange)?.(url);
                setCameraSlot(null);
              }}
              onPickFile={() => {
                (cameraSlot === 'before' ? beforeInputRef : afterInputRef).current?.click();
                setCameraSlot(null);
              }}
              onClose={() => setCameraSlot(null)}
            />
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {([
              { label: 'BEFORE', sub: '시술 전', photo: beforePhoto ?? null, onClick: () => setCameraSlot('before'), onRemove: () => onBeforePhotoChange?.(null) },
              { label: 'AFTER',  sub: '시술 후', photo: afterPhoto ?? null,  onClick: () => setCameraSlot('after'),  onRemove: () => onAfterPhotoChange?.(null) },
            ] as const).map(({ label, sub, photo, onClick, onRemove }) => (
              <div key={label} style={{ position: 'relative' }}>
                <button
                  type="button"
                  onClick={onClick}
                  style={{
                    display: 'block', width: '100%', aspectRatio: '1/1', overflow: 'hidden', borderRadius: 4, padding: 0, position: 'relative', cursor: 'pointer',
                    border: photo ? 'none' : `1px dashed ${FAINT}`, background: photo ? PAPER : '#FFFFFF',
                  }}
                >
                  {photo ? (
                    <>
                      <img src={photo} alt={label} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 20%', display: 'block' }} />
                      <span style={{ position: 'absolute', top: 10, left: 10, fontSize: 10, letterSpacing: '0.16em', fontWeight: 600, color: INK, background: '#FFFFFF', padding: '3px 8px', borderRadius: 4 }}>{label}</span>
                    </>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 8 }}>
                      <span style={{ width: 28, height: 28, borderRadius: '50%', border: `1px solid ${FAINT}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, color: SUB, lineHeight: 1 }}>+</span>
                      <span style={{ fontSize: 12, color: MUTE }}>{sub} 사진 추가</span>
                    </div>
                  )}
                </button>
                {photo && (
                  <button type="button" onClick={e => { e.stopPropagation(); onRemove(); }} aria-label={`${sub} 사진 지우기`} style={{ position: 'absolute', top: 8, right: 8, width: 24, height: 24, borderRadius: '50%', background: 'rgba(255,255,255,0.9)', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, color: BODY }}>×</button>
                )}
              </div>
            ))}
          </div>
        </Block>

        {/* ── 03 오늘의 시술 — 다 끝난 뒤 마지막에 체크 ─────────────── */}
        <Block
          title="오늘의 시술" en="TODAY SERVICE"
          aside={(
            <div style={{ display: 'flex', gap: 6 }}>
              {(['female', 'male'] as const).map(g => (
                <button
                  key={g}
                  type="button"
                  onClick={() => { setGender(g); setTodayServices(prev => keepServicesFor(prev, g)); setCycleOverrides({}); }}
                  style={{ ...boxStyle(gender === g), height: 30, padding: '0 12px', fontSize: 12 }}
                >{g === 'female' ? '여성' : '남성'}</button>
              ))}
            </div>
          )}
        >
          <div className={`grid grid-cols-2 ${gender === 'male' ? 'sm:grid-cols-6' : 'sm:grid-cols-5'}`} style={{ gap: 8 }}>
            {serviceOrderFor(gender).map(key => {
              const meta = SERVICES[key];
              const isOn = todayServices.includes(key);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleService(key)}
                  style={{
                    height: 62, borderRadius: 4, cursor: 'pointer', transition: 'all 0.15s ease',
                    border: `1px solid ${isOn ? INK : LINE}`, background: isOn ? PAPER : '#FFFFFF',
                    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3,
                  }}
                >
                  <span style={{ fontSize: 9.5, letterSpacing: '0.16em', color: MUTE }}>{meta.label}</span>
                  <span style={{ fontSize: 13.5, fontWeight: isOn ? 600 : 400, color: isOn ? INK : SUB }}>{meta.ko}</span>
                </button>
              );
            })}
          </div>

          {/* 세부 선택 */}
          <AnimatePresence>
            {todayServices.filter(k => SERVICE_DETAILS[k]).map(key => {
              const opts = serviceDetailsFor(key, gender)!;
              const selected = todayDetails[key] ?? [];
              return (
                <motion.div key={key} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.18 }} style={{ overflow: 'hidden' }}>
                  <div style={{ marginTop: 12, paddingTop: 14, borderTop: `1px solid ${SOFT}`, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 10.5, letterSpacing: '0.16em', color: SUB, width: 62, flexShrink: 0 }}>{SERVICES[key].label}</span>
                    {opts.map(opt => (
                      <button key={opt} type="button" onClick={() => toggleDetail(key, opt)} style={boxStyle(selected.includes(opt))}>{opt}</button>
                    ))}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </Block>

        {/* ── 04 관리 · 다음 방문 — 오늘의 시술로 자동 계산 ───────────── */}
        <Block title="관리 · 다음 방문" en="CARE & CYCLE" last>
          {todayServices.length === 0 ? (
            <p style={{ fontSize: 13, color: MUTE, paddingTop: 6 }}>오늘의 시술을 고르면 다음 방문과 6개월 주기가 자동으로 계산돼요</p>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2" style={{ gap: 10 }}>
                {(['CARE', 'DESIGN'] as const).map(t => (
                  <PlanCard
                    key={t}
                    label={t === 'CARE' ? 'NEXT CARE' : 'NEXT DESIGN'}
                    empty={t === 'CARE' ? '케어 시술 없음' : '디자인 시술 없음'}
                    cycles={serviceCycles.filter(c => c.type === t)}
                    onSave={(key, w) => setCycleOverrides(o => ({ ...o, [key]: w }))}
                    onReset={key => setCycleOverrides(o => { const n = { ...o }; delete n[key]; return n; })}
                  />
                ))}
              </div>

              {/* 6개월 주기 — 점 타임라인. 방문이 많으면 옆으로 밀어 본다 */}
              <div style={{ marginTop: 22, overflowX: 'auto' }}>
                <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between' }}>
                  <div style={{ position: 'absolute', left: 32, right: 32, top: 6, height: 1, background: LINE }} />
                  {[
                    { key: 'today', month: '오늘', text: todayServices.map(k => SERVICE_KO[k]).join(' · '), now: true },
                    ...fillMonths(cycleEvents).map((ev, i) => ({
                      key: String(i), month: ev.monthHint,
                      text: ev.type === 'REVIEW'
                        ? [...ev.services, '이미지 재확인'].join(' · ')
                        : (ev.services.join(' · ') || '홈케어'),
                      now: false,
                    })),
                  ].map(p => (
                    <div key={p.key} style={{ position: 'relative', flex: '1 0 64px', maxWidth: 110, textAlign: 'center' }}>
                      <i style={{ display: 'block', width: 13, height: 13, borderRadius: '50%', margin: '0 auto 8px', border: `1px solid ${INK}`, background: p.now ? INK : '#FFFFFF' }} />
                      <p style={{ fontSize: 12, fontWeight: 600, color: INK }}>{p.month}</p>
                      <p style={{ fontSize: 11.5, color: SUB, marginTop: 2, lineHeight: 1.4, wordBreak: 'keep-all' }}>{p.text}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* 홈케어 가이드 — 접어 두고 필요할 때 연다 */}
              <button
                type="button"
                onClick={() => setShowCare(v => !v)}
                style={{ marginTop: 18, fontSize: 12, color: SUB, background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'inline-flex', alignItems: 'center', gap: 4 }}
              >
                홈케어 가이드 {showCare ? '접기' : '보기'}
                <ChevronDown size={13} style={{ transform: showCare ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
              </button>
              <AnimatePresence>
                {showCare && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} style={{ overflow: 'hidden' }}>
                    {homeCare.length > 0 && (
                      <div style={{ background: PAPER, borderRadius: 4, padding: 18, marginTop: 12 }}>
                        <p style={{ fontSize: 10.5, letterSpacing: '0.18em', color: MUTE, marginBottom: 12 }}>HOME CARE SUMMARY</p>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                          {homeCare.map((tip, i) => (
                            <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                              <span style={{ fontSize: 11, color: MUTE, flexShrink: 0, paddingTop: 2, fontVariantNumeric: 'tabular-nums' }}>{String(i + 1).padStart(2, '0')}</span>
                              <span style={{ fontSize: 13, color: BODY, lineHeight: 1.65 }}>{tip}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    <div style={{ marginTop: 6 }}>
                      {todayServices.map(key => {
                        const care = AFTER_CARE[key];
                        const isOpen = openAfterCare === key;
                        return (
                          <div key={key} style={{ borderBottom: `1px solid ${SOFT}` }}>
                            <button
                              type="button"
                              onClick={() => setOpenAfterCare(isOpen ? null : key)}
                              style={{ width: '100%', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 2px', textAlign: 'left' }}
                            >
                              <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                <span style={{ fontSize: 10.5, letterSpacing: '0.14em', color: MUTE, width: 70, flexShrink: 0 }}>{SERVICES[key].label}</span>
                                <span style={{ fontSize: 14, color: INK }}>{care.title}</span>
                              </span>
                              <ChevronDown size={14} color={MUTE} style={{ transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', flexShrink: 0 }} />
                            </button>
                            <AnimatePresence>
                              {isOpen && (
                                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} style={{ overflow: 'hidden' }}>
                                  <div style={{ padding: '2px 2px 18px 84px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                                    {care.tips.map((tip, ti) => (
                                      <div key={ti} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                                        <span style={{ fontSize: 10.5, letterSpacing: '0.12em', color: MUTE, flexShrink: 0, paddingTop: 3, minWidth: 90 }}>{tip.label}</span>
                                        <span style={{ fontSize: 13, color: BODY, lineHeight: 1.7 }}>{tip.text}</span>
                                      </div>
                                    ))}
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </>
          )}
        </Block>

        {/* 아래 버튼 — 위쪽에 있던 돌아가기 · 리포트 생성을 아래로 */}
        <p style={{ fontSize: 11.5, color: MUTE, textAlign: 'center', lineHeight: 1.8, marginTop: 36 }}>
          디자인은 고정되지 않으며 얼굴 · 이미지 · 컨디션에 따라 매 방문마다 FIT은 달라질 수 있습니다.
        </p>
        <div style={{ display: 'flex', gap: 12, marginTop: 18 }}>
          {/* 아래 두 버튼은 다른 상담 화면과 같은 크기 · 모양 (높이 52 · 모서리 8 · 15px) (2026-12-10) */}
          <button type="button" onClick={onBack}
            className="bg-white text-[#777777] border border-[#E5E5E5] hover:border-[#111111] hover:text-[#111111] transition-colors"
            style={{ flex: 1, height: 52, borderRadius: 8, fontSize: 15, fontWeight: 500, cursor: 'pointer' }}>
            ← 이전
          </button>
          {/* 다른 화면 '다음' 버튼과 같은 모양 — 검정 테두리 · 투명, 올리면 검정으로 채움 (2026-12-10) */}
          <button type="button" onClick={onNext}
            className="bg-transparent text-[#111111] hover:bg-[#111111] hover:text-white transition-colors"
            style={{ flex: 1, height: 52, borderRadius: 8, border: `1px solid ${INK}`, fontSize: 15, fontWeight: 600, cursor: 'pointer' }}>
            리포트 완성 →
          </button>
        </div>
      </div>
    </div>
  );
}
