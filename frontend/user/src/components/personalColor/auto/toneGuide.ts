/**
 * 12톤마다 어울리는 색의 속성 — 온도 · 명도 · 채도 · 청탁, 그리고 무엇부터 맞춰야 하는지.
 *
 *  · 온도 · 명도 · 채도: tones.ts 의 톤 설명(subtitle)과 같은 기준
 *  · 청탁: 드레이프 색에 쓰는 PCCS 톤의 갈래 — 명청(p·lt·b)·순색(v) / 중간색=탁(ltg·sf·s) / 암청(dp·dk·dkg)
 *  · 중요한 순서: 톤 이름이 가리키는 속성이 먼저 — 트루는 온도, 라이트·다크는 명도, 브라이트는 채도, 뮤트는 청탁
 *
 * 얼굴에서 잰 값이 아니라 "그 톤에 어울리는 색"의 속성이다. 자동 분석은 얼굴의 청탁을 따로 재지 않는다.
 */
import type { ToneKey } from '@/components/personalColor/tones';
import { TONE_DRAPES, lchHex } from './pccs';

export type AttrKey = 'temp' | 'value' | 'chroma' | 'clarity';
type Value = 'light' | 'mid' | 'deep' | 'contrast';
type Chroma = 'high' | 'mid' | 'low';
type Clarity = 'clear' | 'deepClear' | 'muted';

const LEVELS: Record<ToneKey, { value: Value; chroma: Chroma }> = {
  'spring-light': { value: 'light', chroma: 'low' },
  'spring-true': { value: 'mid', chroma: 'mid' },
  'spring-bright': { value: 'light', chroma: 'high' },
  'summer-light': { value: 'light', chroma: 'low' },
  'summer-true': { value: 'mid', chroma: 'mid' },
  'summer-mute': { value: 'mid', chroma: 'low' },
  'autumn-mute': { value: 'mid', chroma: 'low' },
  'autumn-true': { value: 'deep', chroma: 'mid' },
  'autumn-dark': { value: 'deep', chroma: 'mid' },
  'winter-bright': { value: 'contrast', chroma: 'high' },
  'winter-true': { value: 'deep', chroma: 'mid' },
  'winter-dark': { value: 'deep', chroma: 'mid' },
};

const PCCS_CLARITY: Record<string, Clarity> = {
  v: 'clear', b: 'clear', lt: 'clear', p: 'clear',
  ltg: 'muted', sf: 'muted', s: 'muted',
  dp: 'deepClear', dk: 'deepClear', dkg: 'deepClear',
};

const ORDER: Record<string, AttrKey[]> = {
  true: ['temp', 'clarity', 'value', 'chroma'],
  light: ['value', 'temp', 'clarity', 'chroma'],
  dark: ['value', 'temp', 'clarity', 'chroma'],
  bright: ['chroma', 'clarity', 'temp', 'value'],
  mute: ['clarity', 'chroma', 'temp', 'value'],
};
export const RANK_LABEL = ['가장 중요', '중요', '함께 보기', '참고'];

export interface ToneAttr {
  key: AttrKey;
  name: string;
  /** 어울리는 쪽 */
  fit: string;
  /** 줄이면 좋은 쪽 */
  avoid: string;
  /** 옷 · 메이크업에 쓰는 법 */
  use: string;
  /** 그래프 — 왼쪽부터 단계 순서. on 이 어울리는 단계 */
  levels: { name: string; on: boolean; colors: string[] }[];
}

type Text = Pick<ToneAttr, 'fit' | 'avoid' | 'use'>;
const WARM = { fit: '따뜻한 색', avoid: '푸른 기운이 강한 색' }, COOL = { fit: '시원한 색', avoid: '노란 기운이 강한 색' };
const TEMP: Record<string, Text> = {
  spring: { ...WARM, use: '골드 액세서리, 코랄이나 피치 립' },
  autumn: { ...WARM, use: '골드 액세서리, 벽돌색이나 따뜻한 브라운 립' },
  summer: { ...COOL, use: '실버 액세서리, 푸른 기운이 도는 핑크 립' },
  winter: { ...COOL, use: '실버 액세서리, 푸른 기운이 도는 레드나 버건디 립' },
};
const VALUE: Record<Value, Text> = {
  light: { fit: '밝은 색', avoid: '검정처럼 무거운 색', use: '얼굴 가까운 상의는 밝게, 어두운 색은 하의로' },
  mid: { fit: '중간 밝기의 색', avoid: '아주 어두운 색', use: '상의는 너무 밝지도 어둡지도 않게' },
  deep: { fit: '깊은 색', avoid: '연한 파스텔', use: '상의나 겉옷을 깊은 색으로' },
  contrast: { fit: '밝고 어두움이 또렷한 배색', avoid: '비슷한 밝기끼리 입기', use: '흰색과 검정처럼 차이가 큰 색을 함께' },
};
const CHROMA: Record<Chroma, Text> = {
  high: { fit: '선명한 색', avoid: '옅고 흐린 색', use: '립이나 상의 하나를 선명한 색으로' },
  mid: { fit: '적당히 진한 색', avoid: '형광처럼 쨍한 색', use: '한 가지 색을 넓게 써도 부담 없어요' },
  low: { fit: '옅은 색', avoid: '쨍한 원색', use: '립과 블러셔는 옅게 여러 번' },
};
const CLARITY: Record<Clarity, Text> = {
  clear: { fit: '맑은 색', avoid: '회색이 섞인 탁한 색', use: '윤기 있는 소재, 투명한 느낌의 메이크업' },
  deepClear: { fit: '회색 없이 진한 색', avoid: '회색이 섞여 뿌연 색', use: '색이 또렷한 소재, 진하고 깨끗한 립' },
  muted: { fit: '회색이 살짝 섞인 차분한 색', avoid: '맑고 쨍한 색', use: '무광 소재, 톤 다운된 메이크업' },
};

const BASE_L: Record<Value, number> = { light: 82, mid: 66, deep: 42, contrast: 56 };
const BASE_C: Record<Chroma, number> = { high: 70, mid: 42, low: 26 };
/** 온도 그래프의 색상 — 노랑·주황·빨강 / 분홍·보라·파랑 */
const WARM_HUES = [88, 74, 60, 46, 32], COOL_HUES = [350, 325, 300, 275, 250];
/** 청탁 그래프의 색상 — 같은 색에 회색을 섞기 전과 후를 나란히 */
const MIX_HUES = { warm: [30, 55, 85, 130, 200], cool: [0, 325, 290, 255, 190] };

const ramp = (from: number, to: number, n = 4) => Array.from({ length: n }, (_, i) => from + ((to - from) * i) / (n - 1));

/** 중요한 순서대로 네 가지 속성과 그래프 */
export function toneAttributes(tone: ToneKey): ToneAttr[] {
  const [season, kind] = tone.split('-');
  const temp = season === 'spring' || season === 'autumn' ? 'warm' : 'cool';
  const { value, chroma } = LEVELS[tone];
  const clarity = PCCS_CLARITY[TONE_DRAPES.find((t) => t.key === tone)!.pccs];
  const h = temp === 'warm' ? 48 : 352;
  // 아주 밝으면 선명한 색을 화면에 못 내므로 선명한 톤은 조금 낮춘 밝기로 보여 준다
  const L = chroma === 'high' ? Math.min(BASE_L[value], 66) : BASE_L[value], C = BASE_C[chroma];
  const chromaL = value === 'light' && chroma === 'low' ? 66 : 60;
  const mixL = clarity === 'deepClear' ? 40 : Math.min(L, 74);

  const all: Record<AttrKey, ToneAttr> = {
    temp: {
      key: 'temp', name: '온도', ...TEMP[season],
      levels: [
        { name: '웜', on: temp === 'warm', colors: WARM_HUES.map((x) => lchHex(L, C, x)) },
        { name: '쿨', on: temp === 'cool', colors: COOL_HUES.map((x) => lchHex(L, C, x)) },
      ],
    },
    value: {
      key: 'value', name: '명도', ...VALUE[value],
      levels: [
        { name: '고명도', on: value === 'light' || value === 'contrast', colors: ramp(94, 79).map((x) => lchHex(x, 24, h)) },
        { name: '중명도', on: value === 'mid', colors: ramp(73, 55).map((x) => lchHex(x, 32, h)) },
        { name: '저명도', on: value === 'deep' || value === 'contrast', colors: ramp(48, 22).map((x) => lchHex(x, 28, h)) },
      ],
    },
    chroma: {
      key: 'chroma', name: '채도', ...CHROMA[chroma],
      levels: [
        { name: '고채도', on: chroma === 'high', colors: ramp(80, 62).map((x) => lchHex(chromaL, x, h)) },
        { name: '중채도', on: chroma === 'mid', colors: ramp(52, 36).map((x) => lchHex(chromaL, x, h)) },
        { name: '저채도', on: chroma === 'low', colors: ramp(27, 8).map((x) => lchHex(chromaL, x, h)) },
      ],
    },
    clarity: {
      key: 'clarity', name: '청탁', ...CLARITY[clarity],
      levels: [
        { name: '맑은 색', on: clarity !== 'muted', colors: MIX_HUES[temp].map((x) => lchHex(mixL, 48, x)) },
        { name: '탁한 색', on: clarity === 'muted', colors: MIX_HUES[temp].map((x) => lchHex(mixL - 4, 15, x)) },
      ],
    },
  };
  return ORDER[kind].map((k) => all[k]);
}
