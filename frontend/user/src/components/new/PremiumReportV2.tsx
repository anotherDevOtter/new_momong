'use client';

import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowRight, ArrowLeft, ChevronDown, Download, Share2, Home } from 'lucide-react';
import { CycleData, ServiceKey, SERVICE_KO, AFTER_CARE, HOME_CARE_TIPS, directionItemsFor } from './NextDirection';
import { TreatmentPhotoCamera } from './TreatmentPhotoCamera';
import { MONO, IMAP as IMAP_DEFAULT, MALE_IMAP, FORM, PROP, dominantIdx, dominantOf, imapFor, imapPos, sideText, samplePhotoFor } from './faceAnalysisData';
import { AREA_ITEMS, areaScores } from './AIFaceResultDerived';
import type { MItem } from './faceAnalysisData';
import {
  CONDITION_AXES, CONDITION_SECTIONS, conditionOptionOf, styleIds, type HairConsultingData,
  BANGS_OPTIONS, PARTING_OPTIONS, LENGTH_OPTIONS, CURL_OPTIONS, COLOR_OPTIONS, WEIGHT_OPTIONS, tagsFor,
} from './HairConsulting';
import { BodyTypeReportPage } from './BodyTypeReport';
import { bodyTypeOf } from './bodyTypeData';
import HAIR_COLOR_PIECES from './hairColorPieces.json';
import { TONE_BY_KEY } from '@/components/personalColor/tones';
import { PersonalColorTonePage } from '@/components/personalColor/PersonalColorTonePage';

const COVER_IMAGE = '/new/report-cover.png';
/** 남자 고객 리포트 표지 (2026-12-06) */
const MALE_COVER_IMAGE = '/new/male/report-cover.jpg';

/** 코스 코드 → 리포트에 인쇄할 이름 */
const COURSE_TITLE: Record<string, string> = { '1way': '1WAY', '3way': '3WAY', fit: 'FIT', new: '1WAY', 'new2-personal': '2WAY', 'new2-skeleton': '2WAY', new3: '3WAY' };

/** 시안이 쓰던 HairStyleKey. 우리 HairConsulting 은 같은 id 를 문자열로 쓴다. */
type HairStyleKey = 'nutral' | 'cute' | 'feminine' | 'fresh' | 'modern';

export interface InfluenceFactor {
  key: string; label: string; score: number;
  result: string; interpretation: string; keywords: string[];
}
export interface ImageProfile {
  type: string; label: string; tone: string; mood: string; keywords: string[];
  /** 이미지맵 칸마다 달린 설명. 시안은 CHIC 문구가 고정이었다. (2026-09-11) */
  desc?: string;
}
export interface HairConditionEntry {
  value: number; level: string; leftLabel: string; rightLabel: string; impact: string;
  /** 고른 단계의 상태 사진 (헤어컨설팅 화면과 같은 사진). 미진단이면 null */
  photo?: string | null;
  /** 3단계 막대에서 몇 번째인지 0~2 (낮음·보통·높음). 미진단이면 null */
  step?: number | null;
}
export interface CyclePlanEntry {
  offsetWeeks: number; label: string; services: string[]; note: string;
  /** 9월 · 10월 … — 시점('약 3주 후')보다 이게 먼저 눈에 들어와야 한다 */
  monthHint?: string;
}
export interface CustomerSession {
  customer: { name: string; visitDate: string; designerName: string };
  /** 촬영본. 없으면 예시 사진 */
  facePhotoUrl?: string | null;
  /** 1WAY / 3WAY 등 실제 코스 이름 */
  courseLabel: string;
  report?: { reportNumber?: string; analysisVersion?: string };
  imageAnalysis: {
    finalType: string; finalTypeKo: string; tonePosition: string; moodPosition: string;
    keywords: string[]; warmCoolPct: number; softHardPct: number;
    influenceFactors: InfluenceFactor[];
    coreInterpretation: { headline: string; body: string; keywords: string[]; hairNote: string };
  };
  imageDirection: {
    currentImage: ImageProfile; desiredImage: ImageProfile;
    gapSummary: string; keep: string[]; add: string[]; avoid: string[];
  };
  hairCondition: {
    damage: HairConditionEntry; thickness: HairConditionEntry;
    density: HairConditionEntry; texture: HairConditionEntry;
    possibleDesigns: string[]; cautionDesigns: string[];
  };
  todayDesign: { services: string[]; summary: string };
  cyclePlan: CyclePlanEntry[];
  nextVisit: { minWeeks: number; maxWeeks: number; services: string[]; note: string };
  result: { beforeImage: string | null; afterImage: string | null };
}

// ── Design tokens ──────────────────────────────────────────────────

const G1 = '#111111';
const G3 = '#555550';
const G4 = '#888882';
const G5 = '#AAAAAA';
const G6 = '#CCCCCA';
const G7 = '#E2E2DE';
const G9 = '#F8F8F5';
const FF: React.CSSProperties = { fontFamily: "'Pretendard Variable','Inter',-apple-system,sans-serif" };

// ── Static data ────────────────────────────────────────────────────

// Map image type string to IMAP grid [row, col]
const TYPE_POS: Record<string, { row: number; col: number }> = {
  CUTE: { row: 0, col: 0 }, PURE: { row: 0, col: 1 }, FRESH: { row: 0, col: 2 },
  CASUAL: { row: 1, col: 0 }, NATURAL: { row: 1, col: 1 }, CHIC: { row: 1, col: 2 },
  FEMININE: { row: 2, col: 0 }, CLASSIC: { row: 2, col: 1 }, MODERN: { row: 2, col: 2 },
  // 남자 표에서만 이름이 다른 칸 (MALE_IMAP)
  SPORTY: { row: 1, col: 2 }, GENTLE: { row: 2, col: 0 }, MASCULINE: { row: 2, col: 2 },
};

// Next visit weeks by service keyword (min, max)
const SERVICE_WEEKS: { keys: string[]; min: number; max: number }[] = [
  { keys: ['CUT', 'BANG', 'CLINIC', 'LAYER'], min: 3, max: 4 },
  { keys: ['ROOT VOLUME', 'ROOT PERM'], min: 4, max: 8 },
  { keys: ['COLOR ROOT'], min: 8, max: 10 },
  { keys: ['FULL COLOR', 'COLOR'], min: 12, max: 16 },
  { keys: ["MEN'S PERM"], min: 12, max: 14 },
  { keys: ["WOMEN'S PERM", 'MAGIC', 'STRAIGHT', 'PERM'], min: 24, max: 26 },
];

const MONTH_NAMES = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

const TL_DEFAULT = [
  { label: 'TODAY',   offsetWeeks: 0,  services: ['CUT', 'BANG', 'LAYER', 'COLOR'],         note: '현재 디자인 방향에 맞게 전체 정돈' },
  { label: 'MONTH 1', offsetWeeks: 5,  services: ['CUT', 'BANG CHECK'],                      note: '앞머리와 얼굴 주변 레이어 정돈' },
  { label: 'MONTH 2', offsetWeeks: 9,  services: ['CLINIC', 'CONDITION CHECK'],              note: '손상도와 모발 건조 상태 점검' },
  { label: 'MONTH 3', offsetWeeks: 13, services: ['CUT', 'COLOR CHECK'],                     note: '퇴색 상태와 전체 실루엣 재정돈' },
  { label: 'MONTH 4', offsetWeeks: 17, services: ['PERM / VOLUME CHECK'],                    note: '모발 상태에 따라 컬 또는 볼륨 추가 여부 결정' },
  { label: 'MONTH 5', offsetWeeks: 21, services: ['CUT', 'CLINIC'],                          note: '전체 상태 점검 및 필요 시 보정' },
  { label: 'MONTH 6', offsetWeeks: 26, services: ['IMAGE CHECK', 'NEW DESIGN CONSULTING'],   note: '현재 이미지 변화 + 다음 헤어 방향 재분석' },
];

// Hair style guide options (CURRENT vs DESIRED per category)

export const CHAPTERS = [
  { num: '01', title: 'YOUR IMAGE',      ko: '이미지 분석',    items: ['최종 이미지 타입', '이미지를 결정짓는 요소', '핵심 해석'] },
  { num: '02', title: 'HAIR DIRECTION',  ko: '헤어 방향',      items: ['현재 이미지 & 원하는 이미지', '이미지 GAP', '모질 분석'] },
  { num: '03', title: 'PERSONAL DESIGN', ko: '퍼스널 디자인',  items: ['앞머리 · 가르마 · 길이', '컬감 · 컬러', '오늘의 시술 · 홈케어'] },
  { num: '04', title: 'NEXT & RESULT',   ko: '다음 방향 & 결과', items: ['Next Direction 선택', '6개월 방문 주기 플랜', 'Before / After 기록'] },
];

/** 골격 진단이 있는 코스(2WAY 골격·3WAY)의 표지 목차 — 체형 장이 다음 방향 앞에 들어간다 */
const BODY_CHAPTER = { title: 'BODY TYPE', ko: '체형 & 핏', items: ['체형 타입 · 밸런스', '핏 가이드', '스타일링 · 소재'] };
/** 퍼스널 컬러 진단이 있는 코스(2WAY 퍼스널 컬러·3WAY)의 표지 목차 — 체형 장 앞에 들어간다 */
const COLOR_CHAPTER = { title: 'PERSONAL COLOR', ko: '퍼스널 컬러', items: ['어울리는 톤 · 팔레트', '스타일링 무드', '추천 헤어 컬러'] };
function chaptersFor(hasBody: boolean, hasColor = false) {
  if (!hasBody && !hasColor) return CHAPTERS;
  const list = [...CHAPTERS.slice(0, 3), ...(hasColor ? [COLOR_CHAPTER] : []), ...(hasBody ? [BODY_CHAPTER] : []), CHAPTERS[3]];
  return list.map((c, i) => ({ ...c, num: String(i + 1).padStart(2, '0') }));
}

/** 퍼스널 컬러 장 — 상담에서 고른 12톤마다 팔레트 · 스타일링 무드 · 추천 헤어 컬러 페이지 (예전 3WAY 리포트와 같은 톤 페이지) */
function PersonalColorReportPage({ toneKeys, gender }: { toneKeys: string[]; gender?: string | null }) {
  return (
    <motion.div key="color" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}>
      <div className="max-w-3xl mx-auto px-5 lg:px-10" style={{ paddingTop: 64, paddingBottom: 80 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 96 }}>
          {toneKeys.map(k => <PersonalColorTonePage key={k} tone={TONE_BY_KEY[k]} gender={gender} />)}
        </div>
      </div>
    </motion.div>
  );
}

// ── Session helpers ────────────────────────────────────────────────

function parseVisitDate(dateStr: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return new Date(dateStr + 'T00:00:00');
  const m = dateStr.match(/(\d{4})[.\s]+(\d{1,2})[.\s]+(\d{1,2})/);
  if (m) return new Date(parseInt(m[1]), parseInt(m[2]) - 1, parseInt(m[3]));
  return new Date();
}

function addWeeks(base: Date, weeks: number): Date {
  const d = new Date(base);
  d.setDate(d.getDate() + weeks * 7);
  return d;
}

function monthLabel(d: Date): string {
  return MONTH_NAMES[d.getMonth()];
}

function imapDataFor(type: string, IMAP: typeof IMAP_DEFAULT): ImageProfile {
  const tones = ['Warm', 'Neutral', 'Cool'];
  const moods = ['Soft', 'Natural', 'Hard'];
  // 칸 위치는 남녀 표 둘 다에서 찾는다 — 예전 남자 기록에 여자 표 이름(CHIC 등)이 남아 있어도
  // 같은 칸의 고객 성별 표 이름으로 보인다 (2026-12-07)
  const pos = imapPos(type);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      if (pos ? (pos.row === r && pos.col === c) : IMAP[r][c].en.toUpperCase() === type.toUpperCase()) {
        return {
          type: IMAP[r][c].en.toUpperCase(),
          label: IMAP[r][c].ko,
          tone: tones[c],
          mood: moods[r],
          keywords: (IMAP[r][c].kw as string[]).map((k: string) => `#${k}`),
          desc: IMAP[r][c].desc,
        };
      }
    }
  }
  return { type, label: type, tone: 'Neutral', mood: 'Natural', keywords: [], desc: '' };
}

function calcNextVisit(services: string[]): { minWeeks: number; maxWeeks: number } {
  let minW = 999, maxW = 999;
  for (const svc of services) {
    const upper = svc.toUpperCase();
    for (const entry of SERVICE_WEEKS) {
      if (entry.keys.some(k => upper.includes(k))) {
        if (entry.min < minW) { minW = entry.min; maxW = entry.max; }
        break;
      }
    }
  }
  return minW === 999 ? { minWeeks: 3, maxWeeks: 4 } : { minWeeks: minW, maxWeeks: maxW };
}

function buildCyclePlan(cycleData: CycleData | null): CyclePlanEntry[] {
  if (cycleData?.cycleEvents && cycleData.cycleEvents.length > 0) {
    const svcLabel: Record<string, string> = {
      CUT: 'CUT', BANG: 'BANG', PERM: 'PERM', DOWN_PERM: 'DOWN PERM', ROOT_PERM: 'ROOT PERM',
      STRAIGHT: 'STRAIGHT', COLOR: 'COLOR', ROOT_COLOR: 'ROOT COLOR',
      BLEACH: 'BLEACH', CLINIC: 'CLINIC', SCALP: 'SCALP',
    };
    const todayEntry: CyclePlanEntry = {
      offsetWeeks: 0,
      label: '오늘',
      monthHint: `${new Date().getMonth() + 1}월`,
      services: cycleData.todayServices.map(s => svcLabel[s] ?? s),
      note: '오늘 진행한 시술',
    };
    const entries: CyclePlanEntry[] = cycleData.cycleEvents.map(e => ({
      offsetWeeks: e.offsetWeeks,
      label: e.label,
      monthHint: e.monthHint,
      services: e.services,
      note: e.purpose || e.note,
    }));
    return [todayEntry, ...entries];
  }
  return TL_DEFAULT.map(t => ({ offsetWeeks: t.offsetWeeks, label: t.label, services: t.services, note: t.note }));
}

interface BuildArgs {
  customerName: string;
  consultDate: string;
  designerName: string;
  cycleData: CycleData | null;
  /** 이목구비 화면에서 확정한 축 위치 0~1. 여기서 고유 이미지타입이 나온다 */
  facePosMap: Record<string, number>;
  /** 헤어컨설팅 이미지맵에서 디자이너가 고른 추구미 */
  hairTargetType: string | null;
  hairCondition: HairConsultingData['condition'] | null;
  facePhotoUrl: string | null;
  courseLabel: string;
  beforePhoto: string | null;
  afterPhoto: string | null;
}

function buildSession({
  customerName, consultDate, designerName, cycleData,
  facePosMap, hairTargetType, hairCondition, facePhotoUrl, courseLabel, beforePhoto, afterPhoto,
}: BuildArgs, IMAP: typeof IMAP_DEFAULT): CustomerSession {
  // 고유미 — 이목구비 20항목 다수결. 측정이 하나도 없으면 판정하지 않는다.
  const colIdx = dominantIdx(FORM, facePosMap);  // 0=Warm 1=Neutral 2=Cool
  const rowIdx = dominantIdx(PROP, facePosMap);  // 0=Soft 1=Neutral 2=Hard
  const cell = colIdx != null && rowIdx != null ? IMAP[rowIdx][colIdx] : null;
  const currentType = cell?.en ?? 'NATURAL';
  const desiredType = hairTargetType ?? currentType;
  const curImg = imapDataFor(currentType, IMAP);
  const desImg = imapDataFor(desiredType, IMAP);

  // 부위별 영향도 — 이목구비 화면의 '이미지를 결정짓는 요소' 와 같은 계산.
  // 측정이 없으면 0 이 되므로 그 부위는 빼고 보여준다. (2026-09-11)
  const FACTOR_KEY: Record<string, string> = {
    '눈': 'eyes', '코': 'nose', '입술': 'lips', '페이스라인': 'face_line', '눈썹': 'brow',
  };
  const measured = areaScores(facePosMap)
    .filter(a => a.value > 0)
    .sort((a, b) => b.value - a.value);

  const factors: InfluenceFactor[] = measured.map(({ area, value }) => {
    // 그 부위에서 가장 많이 치우친 항목을 대표로 뽑아 결과 문구를 만든다
    const ids = AREA_ITEMS.find(a => a.area === area)?.ids ?? [];
    const lead = ids
      .map(id => ({ id, pos: facePosMap[id] }))
      .filter((x): x is { id: string; pos: number } => x.pos != null)
      .sort((a, b) => Math.abs(b.pos - 0.5) - Math.abs(a.pos - 0.5))[0];
    const item: MItem | null = lead ? ([...FORM, ...PROP].find(it => it.id === lead.id) ?? null) : null;
    const side = lead && item ? (lead.pos >= 0.5 ? item.r : item.l) : '';
    return {
      key: FACTOR_KEY[area] ?? area,
      label: area,
      score: value,
      result: item ? `${item.title} ${side}` : '측정값 없음',
      interpretation: item && lead ? sideText(item, lead.pos).desc : '',
      keywords: item && lead ? sideText(item, lead.pos).tags : [],
    };
  });

  // 판정이 아예 없을 때 리포트가 텅 비지 않게 — 문구로 상태를 알린다
  const topFactor = factors[0] ?? {
    key: 'none', label: '이목구비', score: 0, result: '미측정',
    interpretation: '', keywords: [],
  };

  const gapSummary = currentType === desiredType
    ? `현재의 ${curImg.label} 이미지를 더욱 완성도 있게 발전시킵니다.`
    : `${curImg.label}의 특성은 유지하면서, ${desImg.label} 이미지로의 자연스러운 전환을 헤어로 표현합니다.`;

  // 오늘의 시술 — 퍼스널 리포트 화면에서 고른 값. 시안은 CUT/LAYER/COLOR 고정이었다.
  const todayServices = (cycleData?.todayServices ?? []).map(k => k.replace('_', ' '));
  const { minWeeks, maxWeeks } = calcNextVisit(todayServices);

  // Auto-generate report number from visit date
  const vd = parseVisitDate(consultDate);
  const reportNumber = `PH-${vd.getFullYear()}-${String(vd.getMonth() + 1).padStart(2, '0')}${String(vd.getDate()).padStart(2, '0')}-001`;

  // 모질 — 헤어컨설팅에서 고른 4축. 안 고른 축은 '미진단' 으로 남긴다. (2026-09-11)
  const CONDITION_META: Record<string, { left: string; right: string }> = {
    damage:    { left: '건강모', right: '초극손상' },
    thickness: { left: '얇음',   right: '굵음' },
    density:   { left: '적음',   right: '많음' },
    curl:      { left: '직모',   right: '강곱슬' },
  };
  const conditionEntries = Object.fromEntries(
    CONDITION_AXES.map(({ key }) => {
      const opt = conditionOptionOf(key, hairCondition?.[key]);
      const meta = CONDITION_META[key];
      // 슬라이더 위치는 고른 단계가 몇 번째인지로 잡는다 (id 가 '1','2','3'…)
      const step = Number(hairCondition?.[key]);
      const value = Number.isFinite(step) ? Math.min(1, Math.max(0, (step - 0.5) / 4)) : 0.5;
      // 리포트 모질 카드의 사진 · 3단계 막대. 손상도는 6단계라 둘씩 묶는다 (1·2 낮음, 3·4 보통, 5·6 높음)
      const sel = hairCondition?.[key];
      let photo: string | null = null;
      let barStep: number | null = null;
      if (opt && sel) {
        if (key === 'damage') {
          photo = `/new/damage-${sel}.png`;
          barStep = Number.isFinite(step) ? Math.min(2, Math.floor((step - 1) / 2)) : null;
        } else {
          const levels = CONDITION_SECTIONS.find(sec => sec.key === key)?.levels ?? [];
          const idx = levels.findIndex(l => l.id === sel);
          photo = levels[idx]?.photo ?? null;
          barStep = idx >= 0 ? idx : null;
        }
      }
      return [key === 'curl' ? 'texture' : key, {
        photo,
        step: barStep,
        value,
        level: opt?.label ?? '미진단',
        leftLabel: meta.left,
        rightLabel: meta.right,
        impact: opt?.note ?? '이번 컨설팅에서 진단하지 않았습니다.',
      }];
    }),
  ) as Pick<CustomerSession['hairCondition'], 'damage' | 'thickness' | 'density' | 'texture'>;

  return {
    customer: { name: customerName || '', visitDate: consultDate, designerName: designerName || '' },
    facePhotoUrl,
    courseLabel,
    report: { reportNumber },
    imageAnalysis: {
      finalType: curImg.type,
      finalTypeKo: curImg.label,
      tonePosition: curImg.tone,
      moodPosition: curImg.mood,
      keywords: curImg.keywords,
      warmCoolPct: curImg.tone === 'Cool' ? 72 : curImg.tone === 'Warm' ? 28 : 50,
      softHardPct: curImg.mood === 'Hard' ? 75 : curImg.mood === 'Soft' ? 15 : 40,
      influenceFactors: factors,
      coreInterpretation: {
        headline: factors.length
          ? `${topFactor.label}이(가) 인상을 결정한다`
          : '아직 얼굴 분석 결과가 없습니다',
        body: factors.length
          ? `${topFactor.score}%의 영향도를 가진 ${topFactor.label}의 ${topFactor.result}이(가) 전체 인상의 핵심입니다. ${curImg.label} 분위기는 이 요소에서 출발합니다.`
          : '이목구비 분석을 진행하면 어떤 부위가 인상을 끌고 가는지 여기에 정리됩니다.',
        keywords: (cell?.kw ?? []).map(k => `#${k}`),
        hairNote: '선명한 이목구비를 가리지 않는 헤어 디자인이 효과적입니다. 얼굴 선이 보이는 스타일링이 이미지를 강화합니다.',
      },
    },
    imageDirection: {
      currentImage: curImg,
      desiredImage: desImg,
      gapSummary,
      keep: curImg.keywords.slice(0, 3).map(k => k.replace('#', '')),
      add: desImg.keywords.slice(0, 3).map(k => k.replace('#', '')),
      avoid: ['과도한 무게감', '강한 직선', '플랫함'],
    },
    hairCondition: {
      ...conditionEntries,
      possibleDesigns: ['CUT', 'BANG', 'LAYER', 'COLOR'],
      cautionDesigns: ['STRONG PERM', 'BLEACH'],
    },
    todayDesign: {
      services: todayServices,
      summary: todayServices.length
        ? `현재의 ${curImg.label} 인상은 유지하면서 얼굴 주변에 자연스러운 움직임을 더합니다.`
        : '오늘 진행한 시술을 선택하지 않았습니다.',
    },
    cyclePlan: buildCyclePlan(cycleData),
    nextVisit: {
      minWeeks,
      maxWeeks,
      services: minWeeks <= 4 ? ['CUT', 'BANG CHECK'] : ['COLOR TOUCH'],
      note: `현재 디자인 유지 기준, 약 ${minWeeks}–${maxWeeks}주 후 첫 디자인 점검을 권장합니다.`,
    },
    result: { beforeImage: null, afterImage: null },
  };
}

// ── Shared primitives ──────────────────────────────────────────────

function Wrap({ children }: { children: React.ReactNode }) {
  return (
    <div className="max-w-3xl mx-auto px-5 lg:px-10" style={{ paddingTop: 40, paddingBottom: 40 }}>
      {children}
    </div>
  );
}

// ── 리포트 1·2·3장 공통 틀 (2026-12-10 시안) ─────────────────────────
// 검정·흰색 한 톤. 선택된 칸은 검정 테두리 + 옅은 회색 바탕 + 굵은 글씨 (상담 화면 선택 상자와 같다)
const INK = '#111111';
const BODY = '#555555';
const SUB = '#777777';
const MUTE = '#999999';
const LINE = '#E5E5E5';
const SOFTLINE = '#F0F0F0';
const PAPER = '#F7F7F7';
const RADIUS = 4;

/** 장 머리말 — CHAPTER 01 · YOUR IMAGE / 제목 / 한 줄 설명 */
function ChapterHead({ no, en, title, desc, children }: { no: string; en: string; title: string; desc: string; children?: React.ReactNode }) {
  return (
    <div style={{ paddingBottom: 22, borderBottom: `1px solid ${INK}` }}>
      <p style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.22em', color: MUTE, marginBottom: 8 }}>CHAPTER {no} · {en}</p>
      <h1 style={{ fontSize: 28, fontWeight: 700, color: INK, letterSpacing: '-0.02em', lineHeight: 1.25, marginBottom: 8 }}>{title}</h1>
      <p style={{ fontSize: 13, color: SUB, lineHeight: 1.6, wordBreak: 'keep-all' }}>{desc}</p>
      {children}
    </div>
  );
}

/** 장 안의 칸 — 번호 · 제목 · 영문을 내용 위 한 줄에 */
function Block({ no, title, en, last = false, children }: { no: string; title: string; en: string; last?: boolean; children: React.ReactNode }) {
  return (
    <section style={{ padding: '28px 0 30px', borderBottom: last ? 'none' : `1px solid ${LINE}` }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, paddingBottom: 10, marginBottom: 18, borderBottom: `1px solid ${LINE}` }}>
        <span style={{ fontSize: 22, fontWeight: 300, color: INK, lineHeight: 1 }}>{no}</span>
        <span style={{ fontSize: 15, fontWeight: 700, color: INK }}>{title}</span>
        <span style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.18em', color: MUTE }}>{en}</span>
      </div>
      {children}
    </section>
  );
}

/** 작은 태그 — #산뜻한 */
function Tag({ label }: { label: string }) {
  return <span style={{ fontSize: 11, padding: '2px 8px', border: `1px solid ${LINE}`, borderRadius: RADIUS, color: BODY, whiteSpace: 'nowrap' }}>{label}</span>;
}

/** 3단계 막대 — 낮음 · 보통 · 높음. step 이 없으면(미진단) 모두 회색 */
function StepBar({ step }: { step: number | null | undefined }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 3, margin: '6px 0' }}>
      {[0, 1, 2].map(i => <div key={i} style={{ height: 2, background: step === i ? INK : LINE }} />)}
    </div>
  );
}

/** 이목구비 5부위 영향도 — 레이더 차트. 측정 안 한 부위는 0 */
const RADAR_AREAS = ['눈', '페이스라인', '입술', '코', '눈썹'];
function FactorRadar({ factors }: { factors: InfluenceFactor[] }) {
  const cx = 110, cy = 105, R = 72;
  const score = (label: string) => factors.find(f => f.label === label)?.score ?? 0;
  const top = factors[0]?.label;
  const pt = (i: number, r: number) => {
    const a = (-90 + i * 72) * Math.PI / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  };
  const ring = (k: number) => RADAR_AREAS.map((_, i) => pt(i, R * k).join(',')).join(' ');
  const data = RADAR_AREAS.map((a, i) => pt(i, R * Math.max(0.04, score(a) / 100)));
  return (
    <svg viewBox="-55 0 330 210" style={{ width: '100%', maxWidth: 300, display: 'block', margin: '0 auto' }}>
      {[1, 0.66, 0.33].map(k => <polygon key={k} points={ring(k)} fill={k === 1 ? '#FAFAFA' : 'none'} stroke={LINE} strokeWidth={1} />)}
      {RADAR_AREAS.map((_, i) => { const [x, y] = pt(i, R); return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke={LINE} strokeWidth={1} />; })}
      <polygon points={data.map(p => p.join(',')).join(' ')} fill="rgba(17,17,17,0.06)" stroke={INK} strokeWidth={1.4} />
      {data.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={2.6} fill={INK} />)}
      {RADAR_AREAS.map((a, i) => {
        const [x, y] = pt(i, R + 20);
        const anchor = Math.abs(x - cx) < 4 ? 'middle' : x > cx ? 'start' : 'end';
        return (
          <text key={a} x={x} y={y + 4} textAnchor={anchor} fontSize={10} fill={a === top ? INK : BODY} fontWeight={a === top ? 700 : 400}>
            {a} <tspan fontSize={8.5} fill={MUTE}>{score(a)}</tspan>
          </text>
        );
      })}
    </svg>
  );
}

// ── Sticky report header ───────────────────────────────────────────

function ReportHeader({ page, total, onBack }: { page: number; total: number; onBack: () => void }) {
  return (
    <div style={{ position: 'sticky', top: 0, zIndex: 20, background: 'rgba(255,255,255,0.97)', backdropFilter: 'blur(8px)' }}>
      <div className="max-w-3xl mx-auto px-5 lg:px-10">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 56, gap: 12 }}>
          <p style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.24em', color: INK, fontWeight: 600 }}>MERCI MOMONG · PERSONAL HAIR REPORT</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            {page > 0 && <span style={{ fontFamily: MONO, fontSize: 10, color: MUTE, letterSpacing: '0.1em' }}>{String(page).padStart(2, '0')} / {String(total).padStart(2, '0')}</span>}
            <button onClick={onBack} style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', cursor: 'pointer', padding: '8px 0', minHeight: 44 }}>
              <ArrowLeft size={13} color={SUB} strokeWidth={1.5} />
              <span style={{ fontSize: 12, color: SUB }}>돌아가기</span>
            </button>
          </div>
        </div>
        {/* 장 진행 — 지나온 장과 지금 장은 검정 */}
        {page > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${total}, 1fr)`, gap: 6, paddingBottom: 10 }}>
            {Array.from({ length: total }, (_, k) => <div key={k} style={{ height: 2, background: k < page ? INK : LINE }} />)}
          </div>
        )}
      </div>
    </div>
  );
}

// ── COVER ──────────────────────────────────────────────────────────

function Cover({ onStart, session, male = false, chapters = CHAPTERS }: { onStart: () => void; session: CustomerSession; male?: boolean; chapters?: typeof CHAPTERS }) {
  return (
    <motion.div key="cover" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
      {/* 매거진 커버 (2026-12-10) — 컬러 사진 위에 잡지 제목처럼 PERSONAL HAIR REPORT.
          글씨가 잘 보이도록 사진 전체에 검정 반투명 막(위·아래는 더 진하게)을 깐다.
          목차는 사진 밖 흰 띠로 빼서 한 줄 칸으로 읽히게 한다. */}
      <div className="max-w-3xl mx-auto">
        <div style={{ position: 'relative', height: 'min(calc(100vh - 260px), 720px)', minHeight: 460, overflow: 'hidden' }}>
          <img src={male ? MALE_COVER_IMAGE : COVER_IMAGE} alt="MERCI MOMONG Personal Hair Report" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center top', display: 'block' }} />
          {/* 글자가 있는 위·아래만 어둡게 — 얼굴이 있는 가운데는 막 없이 사진 그대로 (2026-12-10, 전체 막은 뿌옇게 보였다) */}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0.12) 22%, rgba(0,0,0,0) 34%, rgba(0,0,0,0) 62%, rgba(0,0,0,0.18) 76%, rgba(0,0,0,0.58) 100%)' }} />

          {/* 위: 잡지 제목 */}
          <div className="px-5 lg:px-10" style={{ position: 'absolute', top: 24, left: 0, right: 0, color: '#FFFFFF' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: MONO, fontSize: 10, letterSpacing: '0.3em', color: 'rgba(255,255,255,0.75)' }}>
              <span>YOUR PERSONAL REPORT</span>
              {session.customer.visitDate && <span>{session.customer.visitDate}</span>}
            </div>
            <h1 className="text-[44px] sm:text-[64px]" style={{ fontWeight: 200, letterSpacing: '-0.03em', lineHeight: 0.95, marginTop: 14 }}>
              PERSONAL<br /><span style={{ fontWeight: 700 }}>HAIR REPORT</span>
            </h1>
          </div>

          {/* 아래: 이름 · Be yourself */}
          <div className="px-5 lg:px-10" style={{ position: 'absolute', bottom: 28, left: 0, right: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, color: '#FFFFFF' }}>
            <div>
              {session.customer.name && (
                <>
                  <p style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.3em', color: 'rgba(255,255,255,0.65)', marginBottom: 8 }}>FOR</p>
                  <p style={{ fontSize: 26, fontWeight: 300, letterSpacing: '0.02em', lineHeight: 1.2 }}>{session.customer.name} 님</p>
                </>
              )}
            </div>
            <div style={{ textAlign: 'right' }}>
              <p className="text-[18px] sm:text-[20px]" style={{ fontWeight: 300, lineHeight: 1.3 }}>&apos;Be yourself&apos;</p>
              <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.80)', lineHeight: 1.7, marginTop: 6 }}>모든 사람이 자신의 아름다움을 발견하고<br />스스로를 사랑할 수 있도록.</p>
            </div>
          </div>
        </div>

        {/* 흰 띠: 목차 한 줄 + 날짜·디자이너 + 시작 버튼 */}
        <div className="px-5 lg:px-10" style={{ paddingTop: 22, paddingBottom: 28, borderBottom: `1px solid ${G7}` }}>
          <div className="grid grid-cols-2 sm:grid-flow-col sm:auto-cols-fr" style={{ borderTop: `1px solid ${G1}`, columnGap: 12 }}>
            {chapters.map(ch => (
              <div key={ch.num} style={{ paddingTop: 12, paddingBottom: 6 }}>
                <p style={{ fontFamily: MONO, fontSize: 10, color: G5 }}>{ch.num}</p>
                <p style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.12em', fontWeight: 600, color: G1, marginTop: 4 }}>{ch.title}</p>
                <p style={{ fontSize: 12, color: G3, marginTop: 3 }}>{ch.ko}</p>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, marginTop: 28, flexWrap: 'wrap' }}>
            <p style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.18em', color: G5, lineHeight: 1.9 }}>
              {session.customer.visitDate && <>DATE <span style={{ color: G1 }}>{session.customer.visitDate}</span></>}
              {session.customer.designerName && <>{session.customer.visitDate && <>&nbsp;·&nbsp;</>}DESIGNER <span style={{ color: G1 }}>{session.customer.designerName}</span></>}
            </p>
            <button onClick={onStart} style={{ display: 'inline-flex', alignItems: 'center', gap: 10, height: 48, padding: '0 28px', background: '#FFFFFF', border: `1px solid ${G1}`, borderRadius: 8, cursor: 'pointer' }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: G1 }}>리포트 시작하기</span>
              <ArrowRight size={14} color={G1} strokeWidth={1.8} />
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// ── PAGE 01: YOUR IMAGE ────────────────────────────────────────────

function Page01({ session, IMAP }: { session: CustomerSession; IMAP: typeof IMAP_DEFAULT }) {
  const { imageAnalysis, customer } = session;
  const factors = [...imageAnalysis.influenceFactors].sort((a, b) => b.score - a.score);
  const ci = imageAnalysis.coreInterpretation;
  const me = TYPE_POS[imageAnalysis.finalType];
  const hasName = !!customer.name;
  const hasDesigner = !!customer.designerName;
  const reportNo = session.report?.reportNumber;

  return (
    <motion.div key="p1" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}>
      <Wrap>
        {/* 1장 맨 위 — 예전 리포트의 고객 머리(큰 이름 왼쪽 · 날짜·디자이너 오른쪽)로 되돌림 (2026-12-10).
            장 제목('이미지 분석') 대신 고객 이름이 첫 화면의 주인공이 되게 */}
        <div className="grid grid-cols-1 sm:grid-cols-[3fr_2fr] gap-8 sm:gap-12" style={{ paddingBottom: 40, borderBottom: `1px solid ${INK}` }}>
          <div>
            <p style={{ fontFamily: MONO, fontSize: 8, letterSpacing: '0.28em', color: G5, marginBottom: 16 }}>CLIENT</p>
            <p style={{ fontSize: hasName ? 34 : 18, fontWeight: hasName ? 500 : 300, color: hasName ? G1 : G5, letterSpacing: '-0.01em', lineHeight: 1.2, marginBottom: 12 }}>
              {hasName ? customer.name : '고객 이름 미입력'}
            </p>
            <p style={{ fontFamily: MONO, fontSize: 8, letterSpacing: '0.22em', color: G6 }}>{session.courseLabel} PERSONAL HAIR CONSULTING</p>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20, alignItems: 'flex-end', textAlign: 'right' }}>
            <div>
              <p style={{ fontFamily: MONO, fontSize: 7, letterSpacing: '0.24em', color: G5, marginBottom: 6 }}>ANALYSIS DATE</p>
              <p style={{ fontSize: 13, color: '#333333', fontWeight: 300 }}>{customer.visitDate || '—'}</p>
            </div>
            {reportNo && (
              <div>
                <p style={{ fontFamily: MONO, fontSize: 7, letterSpacing: '0.24em', color: G5, marginBottom: 6 }}>REPORT NO.</p>
                <p style={{ fontFamily: MONO, fontSize: 10, color: G3, letterSpacing: '0.04em' }}>{reportNo}</p>
              </div>
            )}
            {hasDesigner && (
              <div>
                <p style={{ fontFamily: MONO, fontSize: 7, letterSpacing: '0.24em', color: G5, marginBottom: 6 }}>DESIGNER</p>
                <p style={{ fontSize: 13, color: '#333333', fontWeight: 300 }}>{customer.designerName}</p>
              </div>
            )}
          </div>
        </div>

        <Block no="01" title="최종 이미지 타입" en="FINAL TYPE">
          {/* 사진 왼쪽 · 타입 오른쪽. 3×3 칸은 늘어나서 사진 아래 끝과 맞는다 */}
          <div className="grid grid-cols-1 sm:grid-cols-[240px_1fr] gap-6 sm:gap-8" style={{ alignItems: 'stretch' }}>
            <div className="relative w-full max-w-[320px] sm:max-w-none aspect-[4/5] sm:aspect-auto sm:h-full sm:min-h-[300px]" style={{ background: PAPER, borderRadius: RADIUS, overflow: 'hidden' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={session.facePhotoUrl || samplePhotoFor(IMAP === MALE_IMAP ? 'male' : null)} alt="얼굴 분석" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center top', display: 'block' }} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
              <p style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.22em', color: MUTE, marginBottom: 6 }}>{imageAnalysis.finalType} TYPE · 고유미</p>
              <p style={{ fontSize: 40, fontWeight: 800, color: INK, letterSpacing: '-0.02em', lineHeight: 1 }}>{imageAnalysis.finalType}</p>
              <p style={{ fontSize: 15, fontWeight: 600, color: INK, margin: '6px 0 12px' }}>{imageAnalysis.finalTypeKo}</p>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                {imageAnalysis.keywords.map(k => <Tag key={k} label={k} />)}
              </div>
              <p style={{ fontSize: 13, color: BODY, lineHeight: 1.7, marginBottom: 14, wordBreak: 'keep-all' }}>
                {imapDataFor(imageAnalysis.finalType, IMAP).desc}
              </p>
              {/* 내 위치만 표시한 3×3 — 축 이름 없이, 내 칸만 선택 상자 모양 */}
              <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gridAutoRows: '1fr', gap: 6, minHeight: 150 }}>
                {IMAP.flat().map((cell, i) => {
                  const isMe = !!me && me.row === Math.floor(i / 3) && me.col === i % 3;
                  return (
                    <div key={cell.en} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', border: `1px solid ${isMe ? INK : LINE}`, background: isMe ? PAPER : '#FFFFFF', borderRadius: RADIUS, fontSize: 10, letterSpacing: '0.08em', fontWeight: isMe ? 700 : 400, color: isMe ? INK : '#BBBBBB' }}>
                      {cell.en.toUpperCase()}
                    </div>
                  );
                })}
              </div>
              <p style={{ fontSize: 11, color: MUTE, marginTop: 10 }}>
                이미지 위치 · <b style={{ color: INK, fontWeight: 600 }}>{imageAnalysis.tonePosition} × {imageAnalysis.moodPosition}</b>
              </p>
            </div>
          </div>
        </Block>

        <Block no="02" title="결정짓는 요소" en="DECISION FACTORS" last>
          <div className="grid grid-cols-1 sm:grid-cols-[240px_1fr] gap-6 sm:gap-8" style={{ alignItems: 'center' }}>
            <FactorRadar factors={factors} />
            <div>
              <p style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.2em', color: MUTE, marginBottom: 8 }}>CORE INTERPRETATION</p>
              <p style={{ fontSize: 17, fontWeight: 700, color: INK, marginBottom: 8, wordBreak: 'keep-all' }}>{ci.headline}</p>
              <p style={{ fontSize: 13, color: BODY, lineHeight: 1.75, marginBottom: 12, wordBreak: 'keep-all' }}>{ci.body}</p>
              {ci.keywords.length > 0 && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
                  {ci.keywords.map(k => <Tag key={k} label={k} />)}
                </div>
              )}
              <div style={{ padding: '12px 14px', background: PAPER, borderRadius: RADIUS }}>
                <p style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.18em', color: MUTE, marginBottom: 6 }}>HAIR DIRECTION NOTE</p>
                <p style={{ fontSize: 12.5, color: BODY, lineHeight: 1.7, wordBreak: 'keep-all' }}>{ci.hairNote}</p>
              </div>
            </div>
          </div>
        </Block>
      </Wrap>
    </motion.div>
  );
}

// ── PAGE 02: YOUR HAIR DIRECTION ───────────────────────────────────


// ── 퍼스널 컬러 · 어울리는 헤어 컬러 ─────────────────────────────────────
// 2WAY(신규) 퍼스널 컬러 분석에서 고른 계절의 추천 헤어 컬러를 염색약 차트 피스 5개로 보여준다. (2026-12-06)
export type ReportPersonalColor = {
  season?: string; seasonName?: string;
  metal?: 'gold' | 'silver' | null; baseTone?: 'warm' | 'neutral' | 'cool' | null; seasonTones?: string[];
  /** 중복 선택 (2026-12-07) — 있으면 이쪽을 쓴다. 없으면(예전 기록) 위 단일 값으로 그린다 */
  metals?: string[]; baseTones?: string[]; seasons?: string[]; toneMap?: Record<string, string[]>;
  /** 퍼스널 컬러 화면에서 고른 12톤 키 — 있으면 리포트에 퍼스널 컬러 장이 붙는다 */
  tones?: string[];
} | null;

const HAIR_COLOR: Record<string, { en: string; ko: string }> = {
  spring: { en: 'SPRING', ko: '봄 웜톤' },
  summer: { en: 'SUMMER', ko: '여름 쿨톤' },
  autumn: { en: 'AUTUMN', ko: '가을 웜톤' },
  winter: { en: 'WINTER', ko: '겨울 쿨톤' },
};

/** 계절 → 톤 3개(봄 라이트·웜·브라이트 / 여름 라이트·뮤트·쿨 / 가을 뮤트·웜·다크 / 겨울 브라이트·쿨·딥) → 추천 컬러 4개 [이름, 색] */
type HairTone = { key: string; en: string; ko: string; colors: [string, string][] };
const HAIR_TONES = HAIR_COLOR_PIECES as unknown as Record<string, HairTone[]>;

/** 퍼스널 컬러에서 고른 계절 중 추천 헤어 컬러 표가 있는 것 (고른 순서) */
function hairColorSeasons(pc: ReportPersonalColor): string[] {
  if (!pc) return [];
  return (pc.seasons?.length ? pc.seasons : pc.season ? [pc.season] : [])
    .filter(id => HAIR_COLOR[id] && HAIR_TONES[id]);
}

function HairColorSection({ pc }: { pc: ReportPersonalColor }) {
  const seasonIds = hairColorSeasons(pc);
  if (!pc || !seasonIds.length) return null;
  const type = [
    ...(pc.metals ?? (pc.metal ? [pc.metal] : [])),
    ...(pc.baseTones ?? (pc.baseTone ? [pc.baseTone] : [])),
  ].map(t => t.toUpperCase());
  const tonesOf = (id: string) => pc.toneMap?.[id] ?? (id === pc.season ? pc.seasonTones ?? [] : []);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <p style={{ fontSize: 12.5, color: SUB }}>퍼스널 컬러 분석 결과에 맞춘 추천 헤어 컬러예요.</p>
      {seasonIds.map(id => { const hc = HAIR_COLOR[id]; const tones = HAIR_TONES[id]; return (
        <div key={id} style={{ border: `1px solid ${LINE}`, borderRadius: RADIUS }}>
          <div style={{ padding: '12px 14px', display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, borderBottom: `1px solid ${LINE}` }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
              <span style={{ fontSize: 16, fontWeight: 700, color: INK, letterSpacing: '0.02em' }}>{hc.en}</span>
              <span style={{ fontSize: 12.5, color: BODY }}>{hc.ko}</span>
            </div>
            {(() => { const meta = [...type, ...tonesOf(id).map(t => t.toUpperCase())].join(' · '); return meta && <span style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.14em', color: MUTE }}>{meta}</span>; })()}
          </div>
          {/* 톤 하나에 한 줄 — 실사 모발 피스 4개와 컬러 이름 (scripts/gen-haircolor-pieces.py) */}
          {tones.map((tone, ti) => (
            <div key={tone.key} style={{ padding: '12px 14px', borderTop: ti ? `1px solid ${SOFTLINE}` : undefined }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 8 }}>
                <span style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.16em', color: INK }}>{tone.en}</span>
                <span style={{ fontSize: 11, color: SUB }}>{tone.ko}</span>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {tone.colors.map(([name], i) => (
                  <div key={name} style={{ width: 66, textAlign: 'center' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/new/haircolor/${id}-${tone.key}-${i + 1}.png`} alt={name} style={{ width: 66, height: 66, objectFit: 'contain', display: 'block' }} />
                    <div style={{ fontSize: 10.5, color: BODY, marginTop: 4, wordBreak: 'keep-all' }}>{name}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ); })}
    </div>
  );
}

/** 퍼스널 디자인 사진 — 안내 시트에서 한 칸씩 잘라 둔 것 (public/new/design/<축>-<id>.jpg).
 *  남자 고객은 헤어컨설팅 화면과 같은 남자 사진(public/new/style/male/<축>-<id>.jpg)을 쓴다.
 *  남자 사진이 없는 칸은 여자 사진을 보이면 안 되므로 글자만 둔다. */
const DESIGN_PHOTO_AXES = ['bangs', 'parting', 'length', 'curl'];
const MALE_DESIGN_PHOTOS: Record<string, string[]> = {
  bangs: ['part', 'down', 'pomade'],
  weight: ['heavy', 'medium', 'light'],
  curl: ['straight', 'ccurl', 'wave'],
  parting: ['55', '64', '73'],
  length: ['short', 'medium', 'long'],
};
function designPhoto(axis: string, opt: { id: string; male?: boolean }, male: boolean): string | null {
  if (male) return MALE_DESIGN_PHOTOS[axis]?.includes(opt.id) ? `/new/style/male/${axis}-${opt.id}.jpg` : null;
  if (opt.male || !DESIGN_PHOTO_AXES.includes(axis)) return null;
  return `/new/design/${axis}-${opt.id}.jpg`;
}

/** 이미지맵 사진 시트 위 칸 위치 — 축 교차점이 (50%, 47.5%), 한 칸이 가로 30% · 세로 24% (헤어컨설팅 화면과 같다) */
const mapX = (col: number) => 50 + (col - 1) * 30;
const mapY = (row: number) => 47.5 + (row - 1) * 24;

function Page02({ session, IMAP, hairStyle, male = false, personalColor = null }: {
  /** 남자 고객 — 스타일 태그를 남자 문구로, 디자인 사진은 남자 사진으로 */
  male?: boolean;
  session: CustomerSession;
  /** 고객 성별에 맞는 3×3 표 (imapFor) */
  IMAP: typeof IMAP_DEFAULT;
  /** 헤어컨설팅에서 고른 스타일 축 */
  hairStyle: HairConsultingData['style'] | null;
  personalColor?: ReportPersonalColor;
}) {
  const [clickedCell, setClickedCell] = useState<{ row: number; col: number } | null>(null);

  const { imageDirection, hairCondition } = session;
  const CURRENT = TYPE_POS[imageDirection.currentImage.type] ?? { row: 1, col: 2 };
  const DESIRED = TYPE_POS[imageDirection.desiredImage.type] ?? { row: 1, col: 1 };
  const sameCell = CURRENT.row === DESIRED.row && CURRENT.col === DESIRED.col;
  const hasDesired = imageDirection.desiredImage.type !== imageDirection.currentImage.type;

  const conditions = [
    { id: 'damage',    en: 'DAMAGE',    ko: '손상도', ...hairCondition.damage },
    { id: 'thickness', en: 'THICKNESS', ko: '굵기',   ...hairCondition.thickness },
    { id: 'density',   en: 'DENSITY',   ko: '숱',     ...hairCondition.density },
    { id: 'texture',   en: 'TEXTURE',   ko: '곱슬',   ...hairCondition.texture },
  ];
  const hasColor = hairColorSeasons(personalColor).length > 0;
  const tagChip = (label: string, solid: boolean) => (
    <span style={{ position: 'absolute', top: -8, right: 6, fontSize: 9, fontWeight: 700, padding: '1px 5px', borderRadius: 3, background: solid ? INK : '#FFFFFF', color: solid ? '#FFFFFF' : INK, border: `1px solid ${INK}`, lineHeight: 1.3 }}>{label}</span>
  );
  const COLS = '56px repeat(3, 1fr)';

  return (
    <motion.div key="p2" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}>
      <Wrap>
        <ChapterHead no="02" en="HAIR DIRECTION" title="헤어 방향 & 디자인" desc="지금 이미지와 원하는 이미지의 차이, 그 차이를 메울 모질 상태와 세부 디자인" />

        <Block no="01" title="이미지 지도" en="IMAGE MAP">
          {/* 글로 된 3×3 — 지금(실선) · 원하는(점선) */}
          <div style={{ display: 'grid', gridTemplateColumns: COLS, gap: 6, alignItems: 'stretch' }}>
            <div />
            {['WARM', 'NEUTRAL', 'COOL'].map(c => <div key={c} style={{ textAlign: 'center', fontFamily: MONO, fontSize: 9, letterSpacing: '0.12em', color: MUTE }}>{c}</div>)}
            {[0, 1, 2].map(row => (
              <React.Fragment key={row}>
                <div style={{ display: 'flex', alignItems: 'center', fontFamily: MONO, fontSize: 9, letterSpacing: '0.1em', color: MUTE }}>{['SOFT', 'NATURAL', 'HARD'][row]}</div>
                {[0, 1, 2].map(col => {
                  const cell = IMAP[row][col];
                  const isCur = row === CURRENT.row && col === CURRENT.col;
                  const isDes = hasDesired && !sameCell && row === DESIRED.row && col === DESIRED.col;
                  const isCl = clickedCell?.row === row && clickedCell?.col === col;
                  return (
                    <button key={col} onClick={() => setClickedCell(isCl ? null : { row, col })}
                      style={{ position: 'relative', padding: '10px 4px', minHeight: 50, cursor: 'pointer', borderRadius: RADIUS, background: isCur ? PAPER : '#FFFFFF', border: isCur ? `1px solid ${INK}` : isDes ? `1px dashed ${INK}` : `1px solid ${LINE}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2 }}>
                      {isCur && tagChip('지금', true)}
                      {isDes && tagChip('원하는', false)}
                      <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.06em', color: isCur || isDes ? INK : '#444444' }}>{cell.en.toUpperCase()}</span>
                      <span style={{ fontSize: 10, color: SUB }}>{cell.ko}</span>
                    </button>
                  );
                })}
              </React.Fragment>
            ))}
          </div>
          <AnimatePresence>
            {clickedCell && (
              <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
                <div style={{ padding: '10px 12px', background: PAPER, borderRadius: RADIUS, marginTop: 10, marginLeft: 62 }}>
                  <p style={{ fontFamily: MONO, fontSize: 9, color: MUTE, marginBottom: 4 }}>{IMAP[clickedCell.row][clickedCell.col].en} · {IMAP[clickedCell.row][clickedCell.col].ko}</p>
                  <p style={{ fontSize: 12.5, color: BODY, lineHeight: 1.7 }}>{IMAP[clickedCell.row][clickedCell.col].desc}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* 지금 → 원하는 — 맵 칸에 맞춰 첫째 · 셋째 칸 */}
          <div style={{ display: 'grid', gridTemplateColumns: COLS, gap: 6, marginTop: 14 }}>
            <div />
            <div style={{ border: `1px solid ${LINE}`, borderRadius: RADIUS, padding: '10px 12px' }}>
              <p style={{ fontSize: 10, color: MUTE }}>지금</p>
              <p style={{ fontSize: 14, fontWeight: 700, color: INK, margin: '2px 0' }}>{imageDirection.currentImage.type}</p>
              <p style={{ fontSize: 11, color: SUB }}>{imageDirection.currentImage.label}</p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: MUTE, fontSize: 16 }}>→</div>
            <div style={{ border: `1px solid ${hasDesired ? INK : LINE}`, borderRadius: RADIUS, padding: '10px 12px' }}>
              <p style={{ fontSize: 10, color: MUTE }}>원하는</p>
              {hasDesired ? (
                <>
                  <p style={{ fontSize: 14, fontWeight: 700, color: INK, margin: '2px 0' }}>{imageDirection.desiredImage.type}</p>
                  <p style={{ fontSize: 11, color: SUB }}>{imageDirection.desiredImage.label}</p>
                </>
              ) : (
                <p style={{ fontSize: 12, color: MUTE, marginTop: 4 }}>지금 이미지 유지</p>
              )}
            </div>
          </div>
          <p style={{ fontSize: 12.5, color: BODY, lineHeight: 1.7, margin: '12px 0 0 62px', wordBreak: 'keep-all' }}>
            <b style={{ color: INK }}>GAP</b> · {imageDirection.gapSummary}
          </p>

          {/* 헤어 이미지맵 — 사진 시트 위에 지금(실선) · 원하는(점선) */}
          <div style={{ position: 'relative', marginTop: 18, border: `1px solid ${LINE}`, borderRadius: RADIUS, overflow: 'hidden' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={male ? '/new/male/hair-map-37.png' : '/new/hair-map-37.png'} alt="헤어 이미지맵" style={{ width: '100%', display: 'block' }} />
            {hasDesired && !sameCell && (
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
                <line x1={mapX(CURRENT.col)} y1={mapY(CURRENT.row)} x2={mapX(DESIRED.col)} y2={mapY(DESIRED.row)} stroke={INK} strokeWidth={1.5} strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />
              </svg>
            )}
            {[
              { pos: CURRENT, label: '지금', solid: true, show: true },
              { pos: DESIRED, label: '원하는', solid: false, show: hasDesired && !sameCell },
            ].filter(m => m.show).map(m => (
              <div key={m.label} style={{ position: 'absolute', left: `${mapX(m.pos.col)}%`, top: `${mapY(m.pos.row)}%`, transform: 'translate(-50%, -50%)', pointerEvents: 'none' }}>
                <div style={{ width: 34, height: 34, borderRadius: '50%', border: `2px ${m.solid ? 'solid' : 'dashed'} ${INK}`, boxShadow: '0 0 0 2px rgba(255,255,255,0.9)' }} />
                <span style={{ position: 'absolute', top: 30, left: '50%', transform: 'translateX(-50%)', whiteSpace: 'nowrap', fontSize: 9, fontWeight: 700, padding: '1px 5px', borderRadius: 3, background: m.solid ? INK : '#FFFFFF', color: m.solid ? '#FFFFFF' : INK, border: `1px solid ${INK}` }}>{m.label}</span>
              </div>
            ))}
          </div>
          <p style={{ fontSize: 10.5, color: MUTE, marginTop: 8 }}>HAIR IMAGE MAP · 지금 이미지(실선)에서 원하는 이미지(점선)로 가는 헤어 스타일</p>
        </Block>

        <Block no="02" title="모질 분석" en="HAIR CONDITION">
          <div className="grid grid-cols-1 sm:grid-cols-2" style={{ columnGap: 18, rowGap: 12 }}>
            {conditions.map(c => (
              <div key={c.id} style={{ display: 'grid', gridTemplateColumns: '66px 1fr', columnGap: 12, alignItems: 'start' }}>
                <div style={{ width: 66, height: 66, borderRadius: RADIUS, overflow: 'hidden', background: PAPER }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {c.photo && <img src={c.photo} alt={c.level} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
                </div>
                <div style={{ minWidth: 0 }}>
                  <p style={{ fontSize: 10, color: MUTE, letterSpacing: '0.04em' }}>{c.ko} · {c.en}</p>
                  <p style={{ fontSize: 14, fontWeight: 700, color: c.photo ? INK : '#BBBBBB', marginTop: 2 }}>{c.level}</p>
                  <StepBar step={c.step} />
                  <p style={{ fontSize: 11, color: SUB, lineHeight: 1.5, whiteSpace: 'pre-line', wordBreak: 'keep-all' }}>{c.impact.replace(/\n/g, ' ')}</p>
                </div>
              </div>
            ))}
          </div>
        </Block>

        {hasColor && (
          <Block no="03" title="어울리는 헤어 컬러" en="PERSONAL COLOR">
            <HairColorSection pc={personalColor} />
          </Block>
        )}

        <Block no={hasColor ? '04' : '03'} title="퍼스널 디자인" en="PERSONAL DESIGN" last>
          {/* 항목마다 한 줄 — 고른 스타일 사진을 나란히. 한 항목에 여러 개 골라도 된다 */}
          <div className="grid grid-cols-1 sm:grid-cols-2" style={{ columnGap: 18 }}>
            {DESIGN_AXES.map(({ key, en, label, opts }) => {
              const picked = styleIds(hairStyle?.[key])
                .map(id => (opts as { id: string; label: string; tags: string[]; male?: boolean; code?: string }[]).find(o => o.id === id))
                .filter((o): o is NonNullable<typeof o> => !!o);
              if (key === 'weight' && !picked.length) return null;
              const tags = [...new Set(picked.flatMap(o => tagsFor(key, o, male)))];
              return (
                <div key={key} style={{ padding: '10px 0', borderBottom: `1px solid ${SOFTLINE}` }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: INK, flexShrink: 0 }}>{label}</span>
                    <span style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.12em', color: MUTE }}>{en}</span>
                    {tags.length > 0 && <span style={{ flex: 1, minWidth: 0, fontSize: 10.5, color: SUB, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{tags.map(t => `#${t}`).join(' ')}</span>}
                    {picked.length > 0 && <span style={{ marginLeft: 'auto', flexShrink: 0, fontSize: 9.5, color: MUTE, border: `1px solid ${LINE}`, borderRadius: 3, padding: '1px 5px' }}>{picked.length}개 선택</span>}
                  </div>
                  {picked.length ? (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {picked.map(o => {
                        const photo = designPhoto(key, o, male);
                        const swatch = key === 'color' ? o.code : undefined;
                        if (!photo && !swatch) {
                          return <span key={o.id} style={{ fontSize: 12, fontWeight: 600, color: INK, padding: '5px 10px', border: `1px solid ${INK}`, background: PAPER, borderRadius: RADIUS }}>{o.label}</span>;
                        }
                        return (
                          <div key={o.id} style={{ width: 66 }}>
                            {/* 같은 틀(2:3) · 위쪽 기준 — 어떤 사진이 와도 머리 위치가 맞는다 */}
                            <div style={{ aspectRatio: '2 / 3', borderRadius: RADIUS, overflow: 'hidden', background: swatch ?? PAPER }}>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              {photo && <img src={photo} alt={o.label} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 0%', display: 'block' }} />}
                            </div>
                            <p style={{ fontSize: 10.5, fontWeight: 600, color: INK, marginTop: 4, wordBreak: 'keep-all' }}>{o.label}</p>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p style={{ fontSize: 12, color: '#BBBBBB' }}>이번 컨설팅에서 선택하지 않았어요</p>
                  )}
                </div>
              );
            })}
          </div>
        </Block>
      </Wrap>
    </motion.div>
  );
}

/**
 * 퍼스널 디자인 축 — 헤어컨설팅 화면에서 디자이너가 고른 값을 그대로 싣는다.
 * 축마다 여러 개를 고를 수 있다 (2026-09-12)
 */
const DESIGN_AXES = [
  { key: 'bangs'   as const, en: 'BANGS',  label: '앞머리', opts: BANGS_OPTIONS },
  { key: 'parting' as const, en: 'PART',   label: '가르마', opts: PARTING_OPTIONS },
  { key: 'length'  as const, en: 'LENGTH', label: '길이',   opts: LENGTH_OPTIONS },
  { key: 'curl'    as const, en: 'CURL',   label: '컬감',   opts: CURL_OPTIONS },
  // 무게감은 남자 고객만 고른다 — 고른 기록이 있을 때만 줄이 나온다
  { key: 'weight'  as const, en: 'WEIGHT', label: '무게감', opts: WEIGHT_OPTIONS },
  { key: 'color'   as const, en: 'COLOR',  label: '컬러',   opts: COLOR_OPTIONS },
];

// ── Photo upload slot ─────────────────────────────────────────────

function PhotoSlot({ label, sub, photo, setPhoto, inputRef }: {
  label: 'BEFORE' | 'AFTER';
  sub: string;
  photo: string | null;
  setPhoto: (url: string) => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
}) {
  const [cameraOpen, setCameraOpen] = useState(false);
  return (
    <div>
      {cameraOpen && (
        <TreatmentPhotoCamera
          title={`${sub} 사진`}
          onCapture={(url) => { setPhoto(url); setCameraOpen(false); }}
          onPickFile={() => { inputRef.current?.click(); setCameraOpen(false); }}
          onClose={() => setCameraOpen(false)}
        />
      )}
      <input type="file" accept="image/*" ref={inputRef} style={{ display: 'none' }}
        onChange={e => {
          const f = e.target.files?.[0];
          if (f) setPhoto(URL.createObjectURL(f));
          e.target.value = '';
        }}
      />
      <button onClick={() => setCameraOpen(true)}
        style={{ display: 'block', width: '100%', border: `1px solid ${G7}`, borderRadius: 4, background: photo ? 'none' : G9, cursor: 'pointer', position: 'relative', aspectRatio: '3/4', overflow: 'hidden', padding: 0 }}>
        {photo ? (
          <>
            <img src={photo} alt={label} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center top', display: 'block' }} />
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(10,8,6,0.55) 0%, transparent 45%)' }} />
            <div style={{ position: 'absolute', top: 16, left: 16 }}>
              <span style={{ fontFamily: MONO, fontSize: 9, padding: '5px 12px', background: 'rgba(17,17,17,0.75)', color: '#FFFFFF', letterSpacing: '0.14em' }}>{label}</span>
            </div>
            <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '16px 20px' }}>
              <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.55)', marginBottom: 4 }}>{sub}</p>
              <p style={{ fontFamily: MONO, fontSize: 8, color: 'rgba(255,255,255,0.4)', letterSpacing: '0.12em' }}>TAP TO CHANGE</p>
            </div>
          </>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 16, padding: 32 }}>
            <div style={{ width: 48, height: 48, borderRadius: '50%', border: `1.5px solid ${G6}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ArrowRight size={16} color={G6} style={{ transform: 'rotate(-45deg)' }} strokeWidth={1.5} />
            </div>
            <div style={{ textAlign: 'center' }}>
              <p style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.16em', color: G3, marginBottom: 6 }}>{label}</p>
              <p style={{ fontSize: 13, color: G5, fontWeight: 300 }}>{sub} 사진 추가</p>
            </div>
          </div>
        )}
      </button>
    </div>
  );
}

// ── NEXT DIRECTION items — 화면(NextDirection)과 같은 표. 남자 고객은 남자 머리 이름 (2026-12-09)
const nextItemsFor = (gender?: string | null) =>
  directionItemsFor(gender).map(d => ({ id: d.id as string, en: d.en, ko: d.label, options: d.options }));

// ── PAGE 03: NEXT DIRECTION ────────────────────────────────────────

function Page03({ session, chapterNo = '03', cycleData = null, subSel, setSubSel, memos = {}, beforePhoto = null, afterPhoto = null, onBeforePhotoChange, onAfterPhotoChange, forPrint = false }: {
  session: CustomerSession;
  /** 장 번호 — 퍼스널 컬러 · 체형 장이 끼면 뒤로 밀린다 */
  chapterNo?: string;
  cycleData?: CycleData | null;
  subSel: Record<string, string>;
  setSubSel: (s: Record<string, string>) => void;
  /** 방향별 메모 — 퍼스널 리포트 화면에서 적은 것 (2026-09-12) */
  memos?: Record<string, string>;
  beforePhoto?: string | null;
  afterPhoto?: string | null;
  onBeforePhotoChange?: (url: string | null) => void;
  onAfterPhotoChange?: (url: string | null) => void;
  /** PDF 캡쳐본. 고르는 목록은 인쇄물에 들어갈 이유가 없다 (2026-09-12) */
  forPrint?: boolean;
}) {
  const [openItem, setOpenItem] = useState<string | null>(null);
  const NEXT_ITEMS = nextItemsFor(cycleData?.gender);
  // 시술별 관리방법 토글 — 화면(NextDirection)과 같은 방식 (2026-09-12)
  const [openCare, setOpenCare] = useState<string | null>(null);
  const beforeInputRef = React.useRef<HTMLInputElement>(null);
  const afterInputRef = React.useRef<HTMLInputElement>(null);

  const isPicked = (id: string) => !!subSel[id] && subSel[id] !== '유지';
  const { cyclePlan } = session;
  const memoLines = NEXT_ITEMS.filter(i => memos[i.id]).map(i => ({ id: i.id, ko: i.ko, memo: memos[i.id] }));
  const openDef = NEXT_ITEMS.find(i => i.id === openItem);

  const reportServices = (cycleData?.todayServices ?? []) as ServiceKey[];
  const homeCare: string[] = (() => {
    const seen = new Set<string>();
    const tips: string[] = [];
    for (const s of reportServices) {
      for (const t of HOME_CARE_TIPS[s] ?? []) {
        if (!seen.has(t)) { seen.add(t); tips.push(t); }
      }
    }
    return tips.slice(0, 5);
  })();

  const nc = cycleData?.nextCare;
  const nd = cycleData?.nextDesign;
  const fmtWeeks = (min: number, max: number) => (min === max ? `약 ${min}주 후` : `${min}–${max}주 후`);
  const mono9: React.CSSProperties = { fontFamily: MONO, fontSize: 9, letterSpacing: '0.18em', color: MUTE };

  return (
    <motion.div key="p3" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}>
      <Wrap>
        <ChapterHead no={chapterNo} en="NEXT & RESULT" title="다음 방향 & 결과" desc="오늘의 시술 기록, 다음 방문 때 바꿔볼 방향, 6개월 동안의 방문 계획" />

        <Block no="01" title="오늘의 시술" en="TODAY & PHOTOS">
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
            {reportServices.length > 0
              ? reportServices.map(key => <span key={key} style={{ fontSize: 12, fontWeight: 600, color: INK, padding: '5px 10px', border: `1px solid ${INK}`, borderRadius: RADIUS }}>{SERVICE_KO[key]}</span>)
              : <span style={{ fontSize: 12.5, color: MUTE }}>선택한 시술이 없어요</span>}
          </div>
          {reportServices.some(key => cycleData?.todayDetails?.[key]?.length) && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 12 }}>
              {reportServices.map(key => {
                const details = cycleData?.todayDetails?.[key];
                if (!details?.length) return null;
                return <p key={key} style={{ fontSize: 12, color: SUB }}><b style={{ color: INK, fontWeight: 600 }}>{SERVICE_KO[key]}</b> · {details.join(' / ')}</p>;
              })}
            </div>
          )}
          <div className="grid grid-cols-2" style={{ gap: 10, marginTop: 6 }}>
            <PhotoSlot label="BEFORE" sub="시술 전" photo={beforePhoto} setPhoto={url => onBeforePhotoChange?.(url)} inputRef={beforeInputRef} />
            <PhotoSlot label="AFTER"  sub="시술 후" photo={afterPhoto}  setPhoto={url => onAfterPhotoChange?.(url)}  inputRef={afterInputRef} />
          </div>

          {homeCare.length > 0 && (
            <div style={{ marginTop: 22 }}>
              <p style={{ ...mono9, marginBottom: 6 }}>HOME CARE · 오늘 이후 관리</p>
              {homeCare.map((tip, i) => (
                <div key={i} style={{ display: 'flex', gap: 14, padding: '9px 0', borderBottom: `1px solid ${SOFTLINE}` }}>
                  <span style={{ fontFamily: MONO, fontSize: 9, color: MUTE, paddingTop: 2 }}>{String(i + 1).padStart(2, '0')}</span>
                  <span style={{ fontSize: 12.5, color: BODY, lineHeight: 1.6 }}>{tip}</span>
                </div>
              ))}
              {/* 시술별 관리방법 — 아래로 펼치는 토글. 고른 시술만 나온다 (2026-09-12) */}
              {reportServices.map(key => {
                const care = AFTER_CARE[key];
                if (!care) return null;
                const isOpen = openCare === key;
                return (
                  <div key={key} style={{ borderBottom: `1px solid ${SOFTLINE}` }}>
                    <button onClick={() => setOpenCare(isOpen ? null : key)}
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', padding: '11px 0', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left' }}>
                      <span style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                        <span style={{ ...mono9, letterSpacing: '0.14em' }}>{care.title}</span>
                        <span style={{ fontSize: 13, color: INK }}>{SERVICE_KO[key]} 관리방법</span>
                      </span>
                      <ChevronDown size={14} color={MUTE} style={{ transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', flexShrink: 0 }} />
                    </button>
                    <AnimatePresence>
                      {isOpen && (
                        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} style={{ overflow: 'hidden' }}>
                          <div style={{ padding: '0 0 12px' }}>
                            {care.tips.map(tip => (
                              <div key={tip.label} style={{ display: 'flex', gap: 14, padding: '5px 0' }}>
                                <span style={{ ...mono9, fontSize: 8.5, width: 88, flexShrink: 0, paddingTop: 3 }}>{tip.label}</span>
                                <span style={{ fontSize: 12.5, color: BODY, lineHeight: 1.65 }}>{tip.text}</span>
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
          )}
        </Block>

        <Block no="02" title="다음 방향" en="NEXT DIRECTION">
          {/* 퍼스널 리포트 화면에서 고른 것 — 바꾸는 항목만 선택 상자 모양. 누르면 고쳐 고를 수 있다 */}
          <div className="grid grid-cols-2 sm:grid-cols-3" style={{ gap: 8 }}>
            {NEXT_ITEMS.map(item => {
              const on = isPicked(item.id);
              const open = openItem === item.id;
              return (
                <button key={item.id} onClick={() => !forPrint && setOpenItem(open ? null : item.id)}
                  style={{ textAlign: 'left', padding: '9px 12px', borderRadius: RADIUS, cursor: forPrint ? 'default' : 'pointer', border: `1px solid ${on || open ? INK : LINE}`, background: on ? PAPER : '#FFFFFF', minHeight: 50 }}>
                  <span style={{ display: 'block', ...mono9, fontSize: 8.5 }}>{item.en}</span>
                  <span style={{ display: 'block', fontSize: 12.5, marginTop: 3, color: on ? INK : SUB, fontWeight: on ? 600 : 400 }}>
                    {item.ko} · {subSel[item.id] || '유지'}
                  </span>
                </button>
              );
            })}
          </div>
          <AnimatePresence>
            {openDef && !forPrint && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} style={{ overflow: 'hidden' }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', paddingTop: 10 }}>
                  {openDef.options.map(opt => {
                    const sel = subSel[openDef.id] === opt;
                    return (
                      <button key={opt} onClick={() => { setSubSel({ ...subSel, [openDef.id]: opt }); setOpenItem(null); }}
                        style={{ fontSize: 12.5, padding: '6px 12px', minHeight: 36, borderRadius: RADIUS, cursor: 'pointer', border: `1px solid ${sel ? INK : LINE}`, background: sel ? PAPER : '#FFFFFF', color: sel ? INK : BODY, fontWeight: sel ? 600 : 400 }}>
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          {memoLines.length > 0 && (
            <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {memoLines.map(m => (
                <p key={m.id} style={{ fontSize: 12, color: SUB, lineHeight: 1.6 }}>메모 · <b style={{ color: INK, fontWeight: 600 }}>{m.ko}</b> {m.memo}</p>
              ))}
            </div>
          )}
        </Block>

        {/* PDF 에서 여기부터 새 장. 앞 섹션에 붙어 나오지 않게 (2026-09-12) */}
        <div data-pdf-break="1" />
        <Block no="03" title="6개월 플랜" en="DESIGN CYCLE" last>
          {/* 타임라인 — 좁은 화면에서는 옆으로 밀어서 본다 */}
          <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
            <div style={{ display: 'flex', minWidth: `${cyclePlan.length * 110}px`, position: 'relative', paddingBottom: 4 }}>
              <div style={{ position: 'absolute', top: 4, left: 5, right: '8%', height: 1, background: LINE }} />
              {cyclePlan.map((item, i) => {
                const isToday = i === 0;
                return (
                  <div key={i} style={{ flex: 1, position: 'relative', paddingRight: 8 }}>
                    <div style={{ width: 9, height: 9, borderRadius: '50%', background: isToday ? INK : '#FFFFFF', border: `1.5px solid ${isToday ? INK : '#BBBBBB'}`, marginBottom: 10 }} />
                    <p style={{ fontSize: 13, fontWeight: 700, color: INK, whiteSpace: 'nowrap' }}>{item.label}</p>
                    {item.monthHint && <p style={{ fontSize: 11, color: MUTE }}>{item.monthHint}</p>}
                    <p style={{ fontSize: 11.5, color: BODY, marginTop: 4, lineHeight: 1.45, wordBreak: 'keep-all' }}>{item.services.join(' · ')}</p>
                    {item.note && <p style={{ fontSize: 10.5, color: MUTE, marginTop: 2, lineHeight: 1.45, wordBreak: 'keep-all' }}>{item.note}</p>}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2" style={{ gap: 10, marginTop: 20 }}>
            {[
              { en: 'NEXT CARE', weeks: nc ? fmtWeeks(nc.minWeeks, nc.maxWeeks) : '3–4주 후', svc: nc?.services?.join(' · ') || '클리닉 · 모발 상태 점검', strong: false },
              { en: 'NEXT DESIGN', weeks: nd ? fmtWeeks(nd.minWeeks, nd.maxWeeks) : '약 8주 후', svc: nd?.services?.join(' · ') || '커트 · 컬러 균형 다시 맞추기', strong: true },
            ].map(card => (
              <div key={card.en} style={{ border: `1px solid ${card.strong ? INK : LINE}`, borderRadius: RADIUS, padding: '14px 16px' }}>
                <p style={{ fontSize: 10.5, color: SUB, letterSpacing: '0.04em' }}>{card.en}</p>
                <p style={{ fontSize: 20, fontWeight: 700, color: INK, margin: '4px 0' }}>{card.weeks}</p>
                <p style={{ fontSize: 12, color: BODY }}>{card.svc}</p>
              </div>
            ))}
          </div>
          <p style={{ fontSize: 11, color: MUTE, textAlign: 'center', marginTop: 22, wordBreak: 'keep-all' }}>
            디자인은 고정되지 않으며 얼굴 · 이미지 · 컨디션에 따라 방문마다 FIT은 달라질 수 있어요.
          </p>
        </Block>
      </Wrap>
    </motion.div>
  );
}

interface PremiumReportProps {
  /** 끝까지 보고 '완료' — 상담을 마무리한다 */
  onBack: () => void;
  /** 고객 성별 — 남자면 남자용 3×3 이미지타입 이름·키워드로 그린다 */
  gender?: string | null;
  /** 표지의 '돌아가기' — 완료하지 않고 리포트만 닫는다. 없으면 onBack 과 같다.
   *  시술 후 사진처럼 리포트를 본 뒤에 고칠 것이 있어 따로 둔다. */
  onExit?: () => void;
  /** 완료 화면의 'PDF 다운로드' 로 열린 경우. 바로 내보내고 스스로 닫는다 */
  autoPdf?: boolean;
  customerName: string;
  consultDate: string;
  designerName: string;
  cycleData: CycleData | null;
  selectedCourse?: string;
  customerPhone?: string;
  guideStyles?: HairStyleKey[];
  /** 이목구비 화면에서 확정한 축 위치 — 고유 이미지타입이 여기서 나온다 */
  facePosMap?: Record<string, number>;
  /** 헤어컨설팅 이미지맵에서 고른 추구미 */
  hairTargetType?: string | null;
  hairCondition?: HairConsultingData['condition'] | null;
  /** 헤어컨설팅에서 고른 스타일 5축 — 퍼스널 디자인 표가 이걸 그린다 */
  hairStyle?: HairConsultingData['style'] | null;
  facePhotoUrl?: string | null;
  /** 페이지 안에 그대로 얹을 때 (공유 페이지) */
  embedded?: boolean;
  initialDesigns?: Record<string, string>;
  initialSubSel?: Record<string, string>;
  beforePhoto?: string | null;
  afterPhoto?: string | null;
  onBeforePhotoChange?: (url: string | null) => void;
  onAfterPhotoChange?: (url: string | null) => void;
  /** 2WAY(신규) 퍼스널 컬러 결과 — 어울리는 헤어 컬러 섹션 */
  personalColor?: ReportPersonalColor;
  /** 골격 진단 저장값(SkeletonData). 타입이 있으면 '다음 방향' 앞에 BODY TYPE 장이 들어간다 */
  skeleton?: unknown;
}

/**
 * PDF 캡쳐 전에, 다른 주소(S3)에서 온 사진을 내려받은 사본(blob:)으로 바꿔 끼운다.
 * 캡쳐 도구는 다른 주소의 사진을 그리지 못해 그 칸이 빈 채로 PDF 에 나갔다.
 * 캐시를 거치지 않고 CORS 로 받는 이유는 useFaceLandmarks 와 같다 — 화면의 <img> 가
 * CORS 없이 먼저 받아 둔 응답이 캐시에 남아 있으면 그걸 쓰다 막힌다.
 * 못 받은 사진은 그대로 둔다. 돌려 놓는 함수를 돌려준다 (2026-12-15)
 */
async function swapInLocalPhotoCopies(root: HTMLElement): Promise<() => void> {
  const swapped: { img: HTMLImageElement; src: string; copy: string }[] = [];
  const imgs = [...root.querySelectorAll('img')].filter(img => {
    const src = img.currentSrc || img.src;
    return /^https?:/.test(src) && new URL(src).origin !== window.location.origin;
  });
  await Promise.all(imgs.map(async img => {
    const src = img.getAttribute('src') ?? '';
    try {
      const res = await fetch(img.currentSrc || img.src, { mode: 'cors', cache: 'no-store' });
      if (!res.ok) return;
      const copy = URL.createObjectURL(await res.blob());
      await new Promise<void>(resolve => {
        img.onload = () => resolve();
        img.onerror = () => resolve();
        img.src = copy;
      });
      img.onload = null;
      img.onerror = null;
      swapped.push({ img, src, copy });
    } catch {
      // 받지 못하면 원래 주소 그대로 — 그 칸만 비고 PDF 는 만들어진다
    }
  }));
  return () => {
    for (const s of swapped) {
      s.img.src = s.src;
      URL.revokeObjectURL(s.copy);
    }
  };
}

export function PremiumReport({
  onBack, onExit, customerName, consultDate, designerName, cycleData,
  initialDesigns = {},
  initialSubSel = {},
  beforePhoto = null, afterPhoto = null,
  onBeforePhotoChange, onAfterPhotoChange,
  facePosMap = {}, hairTargetType = null, hairCondition = null, facePhotoUrl = null,
  hairStyle = null, embedded = false, selectedCourse, autoPdf = false, gender = null, personalColor = null,
  skeleton = null,
}: PremiumReportProps) {
  const IMAP = imapFor(gender);
  const [page, setPage] = useState(0);
  // 체형 장이 있으면 4장, 없으면 3장. 다음 방향은 언제나 마지막 장이다.
  const bodyBase = bodyTypeOf(skeleton);
  // 남자 고객이면 체형 장도 남자용 문구·아이템으로
  const body = bodyBase && { ...bodyBase, male: gender === 'male' || gender === '남자' };
  // 퍼스널 컬러 장 — 고른 톤이 있을 때만. 체형 장 앞에 들어간다.
  const toneKeys = (personalColor?.tones ?? []).filter(k => TONE_BY_KEY[k]);
  const hasColor = toneKeys.length > 0;
  const COLOR_PAGE = hasColor ? 3 : -1;
  const BODY_PAGE = body ? (hasColor ? 4 : 3) : -1;
  const total = 3 + (hasColor ? 1 : 0) + (body ? 1 : 0);
  const NEXT_PAGE = total;
  const [subSel, setSubSel] = useState<Record<string, string>>(initialSubSel);

  const session = buildSession({
    customerName, consultDate, designerName, cycleData,
    facePosMap, hairTargetType, hairCondition, facePhotoUrl, beforePhoto, afterPhoto,
    courseLabel: COURSE_TITLE[selectedCourse ?? ''] ?? '1WAY',
  }, IMAP);

  // PDF — 한 장씩 넘기며 캡쳐하면 전환 애니메이션 때문에 반쯤 그려진 화면이 찍힌다.
  // 숨은 영역에 4장을 한꺼번에 그려 놓고 장마다 캡쳐한다. (V1 과 같은 방식) (2026-09-11)
  const printRef = useRef<HTMLDivElement>(null);
  // 리포트는 전체화면 오버레이가 스크롤을 갖는다. window 를 올려도 소용없다. (2026-09-12)
  const scrollRef = useRef<HTMLDivElement>(null);
  const toTop = () => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: 0, behavior: 'smooth' });
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const [printing, setPrinting] = useState(false);

  const handleDownloadPdf = async () => {
    if (printing) return;
    setPrinting(true);
    let restorePhotos = () => {};
    try {
      await new Promise(r => setTimeout(r, 600));
      const root = printRef.current;
      if (!root) return;
      const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
        import('jspdf'),
        import('html2canvas-pro'),
      ]);
      const pdf = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'portrait' });
      const pw = pdf.internal.pageSize.getWidth();
      const ph = pdf.internal.pageSize.getHeight();
      // 얼굴·시술 사진은 S3(다른 주소)에서 온다. 캡쳐 도구는 다른 주소의 사진을
      // 건너뛰어서 PDF 에 사진 칸이 비어 나갔다 → 캡쳐 전에 내려받은 사본으로 바꿔 끼운다 (2026-12-15)
      restorePhotos = await swapInLocalPhotoCopies(root);
      const nodes = Array.from(root.children) as HTMLElement[];
      const SCALE = 2;
      // 한 장이 A4 보다 길면 여러 장으로 잘라 낸다.
      // 아무 데서나 자르면 표·카드 한가운데가 끊긴다 — 자를 수 있는 자리를 먼저 모은다.
      // 규칙: 한 장에 들어가는 요소는 '덩어리'로 보고 그 안은 건드리지 않는다.
      //      한 장보다 큰 요소만 안으로 들어가 자식들 사이를 후보로 삼는다.
      //      가로로 나란히 놓인 자식(2단 레이아웃·그리드)은 쪼갤 수 없으니 통째로 둔다. (2026-09-12)
      const collect = (node: HTMLElement, limitPx: number) => {
        const rootTop = node.getBoundingClientRect().top;
        const cuts: { y: number; prevH: number }[] = [];
        const walk = (el: HTMLElement) => {
          const kids = ([...el.children] as HTMLElement[])
            .map(k => ({ el: k, r: k.getBoundingClientRect() }))
            .filter(k => k.r.height > 0 && k.r.width > 0);
          if (kids.length < 1) return;
          const stacked = kids.every((k, i) => i === 0 || k.r.top >= kids[i - 1].r.bottom - 2);
          if (!stacked) return;           // 가로 배치 — 여기서는 자르지 않는다
          for (let i = 0; i < kids.length; i++) {
            if (i > 0) cuts.push({ y: kids[i].r.top - rootTop, prevH: kids[i - 1].r.height });
            if (kids[i].r.height > limitPx) walk(kids[i].el);
          }
        };
        walk(node);
        const hard = [...node.querySelectorAll<HTMLElement>('[data-pdf-break]')]
          .map(el => el.getBoundingClientRect().top - rootTop)
          .filter(v => v > 0)
          .sort((a, b) => a - b);
        cuts.sort((a, b) => a.y - b.y);
        return { cuts, hard };
      };

      // 내용이 종이 끝에 닿지 않게 위아래를 띄운다 (2026-09-12)
      const PAD_TOP = 34;
      const PAD_BOTTOM = 28;
      const usableH = ph - PAD_TOP - PAD_BOTTOM;

      let first = true;
      for (const node of nodes) {
        const limitPx = (node.getBoundingClientRect().width * usableH) / pw;   // 한 장 높이(화면 px)
        const { cuts, hard } = collect(node, limitPx);
        const canvas = await html2canvas(node, { scale: SCALE, backgroundColor: '#FFFFFF', logging: false });
        const px = canvas.width / node.getBoundingClientRect().width;          // 화면 px → 캔버스 px
        const sliceH = Math.floor(limitPx * px);
        let y = 0;
        while (y < canvas.height - 2) {
          let end = Math.min(y + sliceH, canvas.height);
          const forced = hard.map(v => v * px).find(hp => hp > y + 2 && hp <= end);
          if (forced != null) {
            end = Math.round(forced);
          } else if (end < canvas.height) {
            const fits = cuts.filter(c => c.y * px > y + 2 && c.y * px <= end);
            // 제목만 앞 장에 남지 않게, 앞 블록이 짧은 자리는 뒤로 미룬다
            const safe = fits.filter(c => c.prevH >= 110);
            const pick = safe.length ? safe : fits;
            if (pick.length) end = Math.round(pick[pick.length - 1].y * px);
          }
          const h = Math.max(1, Math.round(end - y));
          const part = document.createElement('canvas');
          part.width = canvas.width;
          part.height = h;
          const ctx = part.getContext('2d');
          if (!ctx) break;
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, part.width, part.height);
          ctx.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
          if (!first) pdf.addPage();
          first = false;
          // 짧은 장은 위에 붙지 않게 세로 가운데로 (2026-09-12)
          const drawH = (h * pw) / canvas.width;
          const top = PAD_TOP + Math.max(0, (usableH - drawH) / 2);
          pdf.addImage(part.toDataURL('image/jpeg', 0.92), 'JPEG', 0, top, pw, drawH);
          y = end;
        }
      }
      pdf.save(`${customerName || '고객'}_이미지설계리포트_${new Date().toISOString().slice(0, 10)}.pdf`);
    } catch (e) {
      console.error(e);
      alert('PDF 를 만들지 못했습니다. 잠시 후 다시 시도해주세요.');
    } finally {
      restorePhotos();
      setPrinting(false);
    }
  };

  // 완료 화면의 'PDF 다운로드' 는 리포트를 열어 여기서 내보낸다.
  // 리포트 안에는 버튼을 두지 않으므로(완료 화면과 중복) 자동으로 처리한다. (2026-09-12)
  React.useEffect(() => {
    if (!autoPdf) return;
    let done = false;
    (async () => {
      await handleDownloadPdf();
      if (!done) onBack();
    })();
    return () => { done = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPdf]);

  const goTo = (p: number) => {
    setPage(p);
    toTop();
  };

  return (
    // 리포트는 상담 화면 '위에' 덮인다. 시안은 한 화면씩 갈아끼우는 구조라
    // 그냥 두면 상담 화면 아래에 이어 붙는다. 공유 페이지(embedded)에서는
    // 페이지 안에 그대로 얹으므로 덮지 않는다. (2026-09-11)
    <div
      ref={scrollRef}
      style={embedded
        ? { background: '#FFFFFF', ...FF }
        : { position: 'fixed', inset: 0, zIndex: 60, overflowY: 'auto', background: '#FFFFFF', ...FF }}
    >
    <div style={{ minHeight: '100vh', background: '#FFFFFF', ...FF }}>
      <ReportHeader
        page={page}
        total={total}
        onBack={page === 0 ? (onExit ?? onBack) : () => { if (page === 1) { setPage(0); toTop(); } else goTo(page - 1); }}
      />
      <AnimatePresence mode="wait">
        {page === 0 && <Cover key="cover" onStart={() => goTo(1)} session={session} male={IMAP === MALE_IMAP} chapters={chaptersFor(!!body, hasColor)} />}
        {page === 1 && <Page01 key="p1" session={session} IMAP={IMAP} />}
        {page === 2 && <Page02 key="p2" session={session} IMAP={IMAP} hairStyle={hairStyle} male={IMAP === MALE_IMAP} personalColor={personalColor} />}
        {hasColor && page === COLOR_PAGE && <PersonalColorReportPage key="color" toneKeys={toneKeys} gender={gender} />}
        {body && page === BODY_PAGE && <BodyTypeReportPage key="body" data={body} />}
        {page === NEXT_PAGE && <Page03 key="p3" session={session} chapterNo={String(NEXT_PAGE).padStart(2, '0')} cycleData={cycleData} subSel={subSel} setSubSel={setSubSel} memos={cycleData?.memos ?? {}} beforePhoto={beforePhoto} afterPhoto={afterPhoto} onBeforePhotoChange={onBeforePhotoChange} onAfterPhotoChange={onAfterPhotoChange} />}
      </AnimatePresence>
      {/* PDF 캡쳐용 — 화면에는 안 보이지만 레이아웃은 잡혀 있어야 한다 */}
      <div aria-hidden style={{ position: 'fixed', left: -99999, top: 0, width: 900 }}>
        <div ref={printRef}>
          <div style={{ background: '#FFFFFF' }}><Page01 session={session} IMAP={IMAP} /></div>
          <div style={{ background: '#FFFFFF' }}><Page02 session={session} IMAP={IMAP} hairStyle={hairStyle} male={IMAP === MALE_IMAP} personalColor={personalColor} /></div>
          {hasColor && <div style={{ background: '#FFFFFF' }}><PersonalColorReportPage toneKeys={toneKeys} gender={gender} /></div>}
          {body && <div style={{ background: '#FFFFFF' }}><BodyTypeReportPage data={body} /></div>}
          <div style={{ background: '#FFFFFF' }}><Page03 session={session} chapterNo={String(NEXT_PAGE).padStart(2, '0')} cycleData={cycleData} subSel={subSel} setSubSel={() => {}} memos={cycleData?.memos ?? {}} beforePhoto={beforePhoto} afterPhoto={afterPhoto} forPrint /></div>
        </div>
      </div>
      {page > 0 && (
        <div className="max-w-3xl mx-auto px-5 lg:px-10">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '18px 0 40px', borderTop: `1px solid ${LINE}` }}>
          {/* 이전은 회색 상자, 다음은 검정 테두리 투명 상자 */}
          <button onClick={() => { if (page > 1) goTo(page - 1); else { setPage(0); toTop(); } }}
            style={{ fontSize: 13, color: MUTE, background: 'transparent', border: '1px solid #C9C9C9', borderRadius: RADIUS, padding: '9px 14px', minHeight: 44, cursor: 'pointer' }}>
            ← 이전
          </button>
          <button onClick={() => { if (page < total) goTo(page + 1); else onBack(); }}
            style={{ fontSize: 13, fontWeight: 600, color: INK, background: 'transparent', border: `1px solid ${INK}`, borderRadius: RADIUS, padding: '9px 16px', minHeight: 44, cursor: 'pointer' }}>
            {page === total ? '완료' : '다음 →'}
          </button>
        </div>
        </div>
      )}
    </div>
    </div>
  );
}
