/**
 * 가상 드레이핑 색 — PCCS 톤 규칙(톤마다 정해진 밝기·선명도)으로 계절·12톤 천 색을 만든다.
 * 자동 분석 화면(PersonalColorAutoAnalysis)과 앱 상담 화면이 같이 쓸 수 있게 따로 뺐다.
 */
import type { ToneKey } from '@/components/personalColor/tones';

export type DrapeFill = { kind: 'solid'; hex: string } | { kind: 'stripes'; colors: string[] };

export const GOLD = '#D4AF4F';
export const SILVER = '#C4C8CD';

/** 4계절 대표 드레이프 — 모두 그 계절의 트루 톤으로 4색을 만든다 */
export const SEASON_DRAPES: { season: 'spring' | 'summer' | 'autumn' | 'winter'; name: string; pccs: string; desc: string }[] = [
  { season: 'spring', name: '봄', pccs: 'b', desc: '코랄 · 옐로 · 연두 · 아쿠아' },
  { season: 'summer', name: '여름', pccs: 'lt', desc: '로즈 · 라벤더 · 스카이블루 · 민트' },
  { season: 'autumn', name: '가을', pccs: 's', desc: '오렌지 · 머스터드 · 올리브 · 틸' },
  { season: 'winter', name: '겨울', pccs: 'dp', desc: '마젠타 · 로열블루 · 에메랄드 · 레드' },
];

/**
 * 12톤 — 각 톤이 해당하는 PCCS 톤(명도·채도 묶음) 표시. 천 색은 pccsColors 가 PCCS 톤 밝기·선명도로 만든 4색.
 */
export const TONE_DRAPES: { key: ToneKey; pccs: string }[] = [
  { key: 'spring-light', pccs: 'lt' },
  { key: 'spring-true', pccs: 'b' },
  { key: 'spring-bright', pccs: 'v' },
  { key: 'summer-light', pccs: 'p' },
  { key: 'summer-true', pccs: 'lt' },
  { key: 'summer-mute', pccs: 'ltg' },
  { key: 'autumn-mute', pccs: 'sf' },
  { key: 'autumn-true', pccs: 's' },
  { key: 'autumn-dark', pccs: 'dk' },
  { key: 'winter-bright', pccs: 'v' },
  { key: 'winter-true', pccs: 'dp' },
  { key: 'winter-dark', pccs: 'dkg' },
];

/**
 * PCCS 톤 색 만들기 — 같은 색상(빨강·노랑…)이라도 톤마다 밝기·선명도가 정해져 있다.
 * 비비드(v)·브라이트(b)·스트롱(s)처럼 선명한 톤은 색상마다 자연스러운 밝기가 달라서(노랑은 밝고 보라는 어둡다)
 * 그 밝기를 따라가고, 흐린 톤(p·ltg·sf·dk·dkg…)은 거의 같은 밝기로 맞춘다.
 */
const PEAK_L: [number, number][] = [[0, 48], [30, 50], [55, 66], [95, 90], [120, 82], [150, 62], [200, 68], [260, 45], [300, 36], [340, 50], [360, 48]];
function peakL(h: number) {
  for (let i = 1; i < PEAK_L.length; i++) {
    const [a, la] = PEAK_L[i - 1], [b, lb] = PEAK_L[i];
    if (h <= b) return la + ((lb - la) * (h - a)) / (b - a);
  }
  return 48;
}
/** PCCS 톤별 밝기(L) 규칙과 선명도(C) */
const PCCS_TONE: Record<string, { L: (p: number) => number; C: number }> = {
  v: { L: (p) => p, C: 85 },
  b: { L: (p) => p + (90 - p) * 0.3, C: 62 },
  s: { L: (p) => p * 0.78, C: 58 }, // 스트롱은 비비드보다 한 단계 짙다 (노랑·연두가 너무 밝으면 봄처럼 보임)
  dp: { L: (p) => p * 0.74, C: 60 }, // 너무 어두우면 다크처럼 보여서 한 단계 밝게
  lt: { L: (p) => 84 + (p - 60) * 0.12, C: 36 }, // 라이트는 브라이트보다 확실히 밝게
  sf: { L: (p) => 68 + (p - 60) * 0.1, C: 32 },
  d: { L: (p) => 52 + (p - 60) * 0.1, C: 24 },
  dk: { L: (p) => 31 + (p - 60) * 0.18, C: 36 }, // 다크도 색끼리 구분되게
  p: { L: (p) => 89 + (p - 60) * 0.05, C: 14 },
  ltg: { L: (p) => 72 + (p - 60) * 0.05, C: 17 }, // 뮤트도 색끼리 구분은 되게
  g: { L: () => 50, C: 9 },
  dkg: { L: (p) => 26 + (p - 60) * 0.08, C: 17 },
};
/** 계절별 4가지 색상 (Lab 색상각) — 봄·가을은 따뜻한 쪽, 여름·겨울은 차가운 쪽 */
const SEASON_HUES: Record<string, number[]> = {
  spring: [40, 90, 125, 195], // 코랄 · 옐로 · 연두 · 아쿠아
  summer: [355, 305, 250, 185], // 로즈 · 라벤더 · 스카이블루 · 민트
  autumn: [55, 85, 110, 200], // 오렌지 · 머스터드 · 올리브 · 틸
  winter: [345, 280, 160, 25], // 마젠타 · 로열블루 · 에메랄드 · 레드
};
/** 밝기·선명도·색상각 → #hex */
export function lchHex(L: number, C: number, h: number) {
  const toRgb = (c: number) => {
    const a = c * Math.cos((h * Math.PI) / 180), b = c * Math.sin((h * Math.PI) / 180);
    const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
    const inv = (t: number) => (t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787);
    const X = inv(fx) * 0.95047, Y = inv(fy), Z = inv(fz) * 1.08883;
    const lin = [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z];
    return lin.map((v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
  };
  // 화면에 못 내는 색이면 선명도만 조금씩 낮춘다
  let lo = 0, hi = C, best = toRgb(0);
  for (let k = 0; k < 20; k++) {
    const m = (lo + hi) / 2, c = toRgb(m);
    if (c.every((v) => v >= -0.001 && v <= 1.001)) { lo = m; best = c; } else hi = m;
  }
  return '#' + best.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
}
/** 전문가 판정 화면이 쓰는 색 — 판정 조건이 바뀌지 않게 그대로 둔다.
 * key 는 'spring' 같은 계절이나 'spring-light' 같은 12톤 모두 된다 */
export function pccsColors(pccs: string, key: string): string[] {
  const t = PCCS_TONE[pccs];
  return SEASON_HUES[key.split('-')[0]].map((h) => lchHex(Math.min(95, t.L(peakL(h))), t.C, h));
}

/** 고객 화면의 드레이프 색. 여름 트루(lt)·라이트(p)는 너무 밝아 보여 같은 톤 안에서 조금 낮춘다. 뮤트는 그대로 (대표님, 2026-12-27) */
const SUMMER_ADJUST: Record<string, { L: number; C: number }> = { lt: { L: -2.5, C: -1 }, p: { L: -2.5, C: 2 } };
/** 가을 트루(s)만 PCCS 색표 5:O · 7:rY · 10:YG · 15:BG 의 스트롱 대표색 (대표님, 2026-12-27). 사계절의 가을도 트루라 같은 색 */
const AUTUMN_TRUE = ['#CD6D1C', '#CC9900', '#99AA00', '#006972'];
export function drapeColors(pccs: string, key: string): string[] {
  if (key === 'autumn' || key === 'autumn-true') return AUTUMN_TRUE;
  const adj = key.startsWith('summer') ? SUMMER_ADJUST[pccs] : undefined;
  if (!adj) return pccsColors(pccs, key);
  const t = PCCS_TONE[pccs];
  return SEASON_HUES.summer.map((h) => lchHex(t.L(peakL(h)) + adj.L, t.C + adj.C, h));
}

/** 12톤 대표 4색 (PCCS) — 결과 띠·톤 점·분석 모션 색칸에 쓴다 */
export function toneColors(key: ToneKey): string[] {
  const d = TONE_DRAPES.find((t) => t.key === key);
  return d ? drapeColors(d.pccs, key) : ['#CCCCCC'];
}
