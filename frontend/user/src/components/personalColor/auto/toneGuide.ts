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

export interface ToneAttr {
  key: AttrKey;
  name: string;
  /** 어울리는 쪽 */
  fit: string;
  /** 문장에서 색을 꾸미는 말 — "옅은" */
  mod: string;
  /** 문장에서 다음 말로 이어지는 말 — "옅고" */
  join: string;
  /** 그래프 — 왼쪽부터 단계 순서. on 이 어울리는 단계 */
  levels: { name: string; on: boolean; color: string }[];
}

type Text = Pick<ToneAttr, 'fit' | 'mod' | 'join'>;
const TEMP: Record<'warm' | 'cool', Text> = {
  warm: { fit: '따뜻한 색', mod: '따뜻한', join: '따뜻하고' },
  cool: { fit: '시원한 색', mod: '시원한', join: '시원하고' },
};
const VALUE: Record<Value, Text> = {
  light: { fit: '밝은 색', mod: '밝은', join: '밝고' },
  mid: { fit: '중간 밝기의 색', mod: '중간 밝기의', join: '중간 밝기이고' },
  deep: { fit: '깊은 색', mod: '깊은', join: '깊고' },
  contrast: { fit: '밝고 어두움이 또렷한 배색', mod: '명암이 또렷한', join: '명암이 또렷하고' },
};
const CHROMA: Record<Chroma, Text> = {
  high: { fit: '선명한 색', mod: '선명한', join: '선명하고' },
  mid: { fit: '적당히 진한 색', mod: '적당히 진한', join: '적당히 진하고' },
  low: { fit: '옅은 색', mod: '옅은', join: '옅고' },
};
const CLARITY: Record<Clarity, Text> = {
  clear: { fit: '맑은 색', mod: '맑은', join: '맑고' },
  deepClear: { fit: '회색 없이 진한 색', mod: '회색 없이 깨끗한', join: '회색 없이 깨끗하고' },
  muted: { fit: '회색이 살짝 섞인 차분한 색', mod: '회색이 살짝 섞인', join: '차분하고' },
};

/** 컬러바의 바탕 색상 — 계절마다 그 계절다운 색 (봄 코랄 · 여름 라벤더 · 가을 머스터드 · 겨울 마젠타) */
const SEASON_HUE: Record<string, number> = { spring: 42, summer: 300, autumn: 72, winter: 352 };
const BASE_L: Record<Value, number> = { light: 82, mid: 66, deep: 42, contrast: 56 };
const BASE_C: Record<Chroma, number> = { high: 70, mid: 42, low: 26 };
/** (문장용) 중요한 순서대로 네 가지 속성과 그래프 */
export function toneAttributes(tone: ToneKey): ToneAttr[] {
  const [season, kind] = tone.split('-');
  const temp = season === 'spring' || season === 'autumn' ? 'warm' : 'cool';
  const { value, chroma } = LEVELS[tone];
  const clarity = PCCS_CLARITY[TONE_DRAPES.find((t) => t.key === tone)!.pccs];
  const h = SEASON_HUE[season];
  // 아주 밝으면 선명한 색을 화면에 못 내므로 선명한 톤은 조금 낮춘 밝기로 보여 준다
  const L = chroma === 'high' ? Math.min(BASE_L[value], 66) : BASE_L[value], C = BASE_C[chroma];
  const chromaL = value === 'light' && chroma === 'low' ? 66 : 60;
  const mixL = clarity === 'deepClear' ? 40 : Math.min(L, 74);

  // 컬러바의 세 색은 그 속성 하나만 바꾼 같은 색이라 차이가 바로 보인다
  const all: Record<AttrKey, ToneAttr> = {
    temp: {
      key: 'temp', name: '온도', ...TEMP[temp],
      levels: [
        { name: '웜', on: temp === 'warm', color: lchHex(L, C, temp === 'warm' ? h : 62) },
        { name: '중간', on: false, color: lchHex(L, C * 0.6, 18) },
        { name: '쿨', on: temp === 'cool', color: lchHex(L, C, temp === 'cool' ? h : 290) },
      ],
    },
    value: {
      key: 'value', name: '명도', ...VALUE[value],
      levels: [
        { name: '고명도', on: value === 'light' || value === 'contrast', color: lchHex(87, 24, h) },
        { name: '중명도', on: value === 'mid', color: lchHex(63, 32, h) },
        { name: '저명도', on: value === 'deep' || value === 'contrast', color: lchHex(32, 28, h) },
      ],
    },
    chroma: {
      key: 'chroma', name: '채도', ...CHROMA[chroma],
      levels: [
        { name: '고채도', on: chroma === 'high', color: lchHex(chromaL, 76, h) },
        { name: '중채도', on: chroma === 'mid', color: lchHex(chromaL, 44, h) },
        { name: '저채도', on: chroma === 'low', color: lchHex(chromaL, 18, h) },
      ],
    },
    clarity: {
      key: 'clarity', name: '청탁', ...CLARITY[clarity],
      levels: [
        { name: '맑음', on: clarity !== 'muted', color: lchHex(mixL, 54, h) },
        { name: '중간', on: false, color: lchHex(mixL - 2, 32, h) },
        { name: '탁함', on: clarity === 'muted', color: lchHex(mixL - 4, 13, h) },
      ],
    },
  };
  return ORDER[kind].map((k) => all[k]);
}

/** 화면의 표는 톤이 바뀌어도 늘 같은 자리에 — 온도 · 명도 · 채도 · 청탁 */
export const ATTR_ROWS: AttrKey[] = ['temp', 'value', 'chroma', 'clarity'];

/** 네 속성을 중요한 순서로 이은 한 문장 — 첫 줄은 가장 중요한 속성 하나 */
export function toneSentence([a, b, c, d]: ToneAttr[]): [string, string] {
  return [a.mod, `${b.join} ${c.mod}, ${d.mod} 색`];
}
