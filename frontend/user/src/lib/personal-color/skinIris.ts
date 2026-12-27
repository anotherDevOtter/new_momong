/**
 * 퍼스널컬러 자동 판정 v2 — 얼굴 전체 피부 70% + 눈동자 30%. (2026-12-26)
 *
 * 시험 얼굴 50장을 전문가 5명이 두 번 판정한 답 385개와 비교해, 시험한 방법 중 웜·쿨이 가장 많이 맞은 방법이다.
 *   웜·쿨 67.3% (v1 은 60.3%) · 4계절 31.9% (v1 은 32.2%, 전문가끼리도 여름·겨울은 50%만 일치)
 * 그래서 화면은 웜·쿨을 먼저 보여 주고, 계절은 그쪽 두 계절을 후보로만 보여 준다.
 *
 * 순서
 *  1. 피부 — 볼·이마 원 대신 얼굴 전체에서 눈·눈썹·코끝·입을 뺀 점을 쓰고, 튀는 점을 뺀 중앙값.
 *  2. 조명 — 케이프(없으면 눈 흰자)로 전체를 맞춘 뒤, 얼굴·케이프의 좌우 차이가 평소보다 클 때만 한 번 더 보정.
 *  3. 판정 — 피부 b*·C*·L* 와 눈동자 b*·C*·L* 를 7:3 으로 섞어 12톤 표와 거리를 잰다.
 * 염색·문신·메이크업으로 바뀌는 머리·눈썹·입술은 쓰지 않는다. 대비감은 재서 보여 주지만 판정에는 넣지 않는다.
 *
 * 숫자를 고치면 RULE_VERSION 을 올린다.
 */

import { TONES, type ToneKey } from '@/components/personalColor/tones';
import {
  HAIR_WARNINGS, analyzeV1, applyGains, band3, checkCape, chroma, clamp01, gainsFromWhite, hairFit, ita, labToHex, linearToLab, median, scoreTones,
  type Analysis as AnalysisV1, type Axes, type ChromaLabel, type Contrast, type FaceDetail, type Gains, type Lab, type RGB, type RegionColor, type RegionKey,
  type Samples, type Temp, type ToneScore, type Value, type WhiteMode,
} from './analyze';

/** 계산 기준의 판 번호. 저장된 자동 결과가 어느 기준으로 나왔는지 구분한다 */
export const RULE_VERSION = 'v2';

// ─────────────────────────── 기준 숫자 (시험 얼굴 50장 중 케이프 보정이 된 45장) ───────────────────────────

/** 눈동자 몫 */
const IRIS_SHARE = 0.3;
/** 하위 15% ~ 상위 15% 지점 */
const SKIN = { L: [64.03792, 73.651468], b: [13.379485, 21.528941], C: [16.699464, 24.795035] } as const;
const IRIS = { L: [14.931, 29.3854], b: [4.6736, 12.6328], C: [6.505345, 15.402401] } as const;
const SKIN_IRIS_GAP = [41.883288, 51.878027] as const;
/** 눈 흰자로 보정하면 피부가 이만큼 다르게 나온다 (v1 의 두 기준 차이) */
const SCLERA_SHIFT = { L: -5.5, b: -3.40894, C: -6.5, gap: -4.5 };
/** 평소 좌우 차이의 상위 5% 지점 [L, a, b]. 이보다 크면 조명·케이프 문제로 본다 */
const FACE_LIMIT = [4.64408, 0.53536, 1.01933];
const CAPE_LIMIT = [2.467959, 0.840591, 1.248471];
/** 색온도가 이 안이면 웜·쿨이 애매하다 — 시험에서 밖은 73%, 안은 56% 가 전문가 답과 같았다 */
const UNCLEAR: [number, number] = [0.3, 0.7];

// ─────────────────────────── 색 모으기 ───────────────────────────

type Vec = [number, number, number];
const vec = (c: Lab): Vec => [c.L, c.a, c.b];
const toLab = ([L, a, b]: Vec): Lab => ({ L, a, b });
const medianOf = (vs: Vec[]): Vec => [0, 1, 2].map((j) => median(vs.map((v) => v[j]))) as Vec;
const norm = (v: Vec) => Math.hypot(...v);

/** 가운데에서 많이 벗어난 점을 두 번 걸러 낸다. 남은 점의 번호를 돌려준다 */
function inliers(vs: Vec[], floor: number): number[] {
  let keep = vs.map((_, i) => i);
  for (let n = 0; n < 2; n++) {
    const m = medianOf(keep.map((i) => vs[i]));
    const s = [0, 1, 2].map((j) => Math.max(floor, 1.4826 * median(keep.map((i) => Math.abs(vs[i][j] - m[j])))));
    keep = keep.filter((i) => [0, 1, 2].every((j) => Math.abs(vs[i][j] - m[j]) <= 2.5 * s[j]));
  }
  return keep;
}
const robustMedian = (vs: Vec[]): Vec => medianOf(inliers(vs, 0.5).map((i) => vs[i]));

const lum = (p: RGB) => 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2];
const brightHalf = (px: RGB[]) => {
  const ok = px.filter((p) => Math.max(...p) < 0.98).sort((p, q) => lum(q) - lum(p));
  return ok.slice(0, Math.floor(ok.length / 2));
};

/** 얼굴 가로 위치 u(0~1)마다 곱할 값 */
type Light = (u: number) => Gains;
const flat = (g: Gains): Light => () => g;
/** 양 어깨 케이프 사이를 얼굴 위치에 맞게 이어 준다 (케이프는 얼굴보다 넓다) */
const between = (l: Gains, r: Gains): Light => (u) => {
  const t = clamp01((u + 0.175) / 1.35);
  return [0, 1, 2].map((j) => Math.exp(Math.log(l[j]) * (1 - t) + Math.log(r[j]) * t)) as Gains;
};

/** 얼굴 좌우 같은 자리끼리 비교 — 색 차이(오른쪽-왼쪽)와 밝기 기울기 */
function sideDiff(face: FaceDetail['face'], light: Light): { diff: Vec; slope: number } {
  const rgb = face.px.map((p, i) => applyGains(p, light(face.u[i])));
  const labs = rgb.map((p) => vec(linearToLab(p)));
  const cells = new Map<number, [number[], number[]]>();
  for (const i of inliers(labs, 0.5)) {
    const d = face.u[i] - 0.5;
    const row = Math.min(11, Math.floor(face.v[i] * 12)), col = Math.min(5, Math.floor(Math.abs(d) * 12));
    if (!col || !d) continue; // 얼굴 한가운데는 좌우가 없다
    const key = row * 6 + col;
    if (!cells.has(key)) cells.set(key, [[], []]);
    cells.get(key)![d < 0 ? 0 : 1].push(i);
  }
  const diffs: Vec[] = [], slopes: Vec[] = [];
  const logOf = (i: number) => rgb[i].map((c) => Math.log(Math.max(c, 1e-4))) as Vec;
  const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
  for (const [l, r] of cells.values()) {
    if (Math.min(l.length, r.length) < 8) continue;
    const a = medianOf(l.map((i) => labs[i])), b = medianOf(r.map((i) => labs[i]));
    diffs.push([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const p = medianOf(l.map(logOf)), q = medianOf(r.map(logOf));
    const gap = mean(r.map((i) => face.u[i])) - mean(l.map((i) => face.u[i]));
    slopes.push([(q[0] - p[0]) / gap, (q[1] - p[1]) / gap, (q[2] - p[2]) / gap]);
  }
  if (diffs.length < 5) return { diff: [0, 0, 0], slope: 0 };
  const s = medianOf(slopes);
  return { diff: medianOf(diffs), slope: lum(s) };
}

/** 어두운 쪽 얼굴을 밝은 쪽에 맞춰 편다 */
const evenOut = (light: Light, slope: number): Light => (u) => {
  const k = Math.exp(-(u - (slope < 0 ? 0 : 1)) * slope);
  const g = light(u);
  return [g[0] * k, g[1] * k, g[2] * k];
};

export type LightFix = 'none' | 'face' | 'cape' | 'cleanSide';
export const LIGHT_FIX_LABEL: Record<LightFix, string> = {
  none: '좌우 차이 없음', face: '얼굴 좌우 밝기를 맞춤', cape: '케이프 좌우로 빛을 맞춤', cleanSide: '깨끗한 쪽 케이프만 사용',
};

/** 좌우 차이를 보고 어떤 보정을 더 할지 고른다 */
function chooseLight(d: FaceDetail, g: Gains, useCape: boolean): { light: Light; fix: LightFix; warnings: string[] } {
  const base = flat(g);
  const { diff: f, slope } = sideDiff(d.face, base);
  const faceOff = Math.abs(f[0]) > FACE_LIMIT[0];
  const byFace = { light: faceOff ? evenOut(base, slope) : base, fix: (faceOff ? 'face' : 'none') as LightFix };
  const bigShade = '얼굴 양쪽 밝기가 많이 달라요. 빛이 양쪽에서 고르게 오게 하고 다시 찍어 주세요.';

  const side = (px: RGB[]) => (px.length >= 100 ? gainsFromWhite(px, 0.8) : null);
  const l = useCape ? side(d.capeL) : null, r = useCape ? side(d.capeR) : null;
  if (!l || !r) return { ...byFace, warnings: Math.abs(f[0]) > 9 ? [bigShade] : [] };

  const colorOf = (px: RGB[], k: Gains) => medianOf(brightHalf(px).map((p) => vec(linearToLab(applyGains(p, k)))));
  const cl = colorOf(d.capeL, g), cr = colorOf(d.capeR, g);
  const c: Vec = [cr[0] - cl[0], cr[1] - cl[1], cr[2] - cl[2]];
  const off = c.map((x, j) => Math.abs(x) > CAPE_LIMIT[j]);

  // 얼룩 — 그쪽 케이프 색과 많이 다른, 그늘이 아닌 점의 비율
  const spot = (px: RGB[], m: Vec) => {
    const q = px.map((p) => linearToLab(applyGains(p, g))).filter((x) => x.L > m[0] - 22);
    return q.length ? q.filter((x) => Math.hypot(x.a - m[1], x.b - m[2]) > 6).length / q.length : 1;
  };
  const warnings: string[] = [];
  if (Math.max(spot(d.capeL, cl), spot(d.capeR, cr)) > 0.05) warnings.push('케이프에 얼룩이나 머리카락이 보여요. 치우고 다시 찍으면 더 정확해요.');

  let out: { light: Light; fix: LightFix } = byFace;
  if (off.some(Boolean)) {
    const same = f[0] * c[0] + f[1] * c[1] + f[2] * c[2] > 0; // 얼굴과 케이프가 같은 쪽으로 다르면 빛 때문
    const capeLight = between(l, r);
    if (same && norm(sideDiff(d.face, capeLight).diff) < norm(f)) out = { light: capeLight, fix: 'cape' };
    else if (off[1] || off[2]) {
      const raw = (px: RGB[]) => Math.hypot(...(colorOf(px, [1, 1, 1]).slice(1) as [number, number]));
      const clean = flat(raw(d.capeL) > raw(d.capeR) ? r : l);
      out = { light: faceOff ? evenOut(clean, sideDiff(d.face, clean).slope) : clean, fix: 'cleanSide' };
      if (!warnings.length) warnings.push('케이프 한쪽 색이 달라 보여요. 깨끗한 흰 케이프를 펴고 다시 찍어 주세요.');
    }
  }
  if (!warnings.length && (Math.abs(c[0]) > 22.5 || Math.abs(f[0]) > 9)) warnings.push(bigShade);
  return { ...out, warnings };
}

// ─────────────────────────── 판정 ───────────────────────────

type Season = 'spring' | 'summer' | 'autumn' | 'winter';
const seasonOf = (k: ToneKey) => k.split('-')[0] as Season;
const isWarm = (s: Season) => s === 'spring' || s === 'autumn';

export interface Verdict {
  warm: boolean;
  /** 웜·쿨이 뚜렷한지. 아니면 드레이핑으로 꼭 확인 */
  clear: boolean;
  /** 웜(또는 쿨) 쪽 두 계절 — 가까운 순서. tone 은 그 계절에서 가장 가까운 톤 */
  seasons: { season: Season; tone: ToneKey }[];
}

export function verdictOf(axes: Axes, tones: ToneScore[]): Verdict {
  const warm = isWarm(seasonOf(tones[0].key));
  const seasons = [...new Set(tones.map((t) => seasonOf(t.key)).filter((s) => isWarm(s) === warm))]
    .map((season) => ({ season, tone: tones.find((t) => seasonOf(t.key) === season)!.key }));
  return { warm, clear: axes.cool < UNCLEAR[0] || axes.cool > UNCLEAR[1], seasons };
}

export interface Analysis extends AnalysisV1 {
  verdict: Verdict;
  lightFix: LightFix;
  /** 눈동자를 못 찾아 피부만으로 판정했는지 */
  skinOnly: boolean;
  /** 예전 방식(v1) 결과 — 비교용 */
  old: Pick<AnalysisV1, 'axes' | 'tones' | 'confident' | 'skin'>;
}

const region = (v: Vec, n: number): RegionColor => ({ lab: toLab(v), hex: labToHex(toLab(v)), n });

function irisColor(d: FaceDetail, light: Light): RegionColor | null {
  const eyes = d.eyes
    .filter((e) => e.px.length >= 20)
    .map((e) => { const q = e.px.map((p, i) => vec(linearToLab(applyGains(p, light(e.u[i]))))); return inliers(q, 1).map((i) => q[i]); })
    .filter((q) => q.length >= 20);
  const all = eyes.flat();
  return all.length ? region(medianOf(all), all.length) : null;
}

export function analyze(s: Samples, mode: WhiteMode, manualWhite: RGB[] | null): Analysis | null {
  const old = analyzeV1(s, mode, manualWhite);
  const d = s.detail;
  if (!old || !d || d.face.px.length < 200) return null;

  const { light, fix, warnings } = chooseLight(d, old.gains, old.whiteUsed === 'cape' && checkCape(s).ok);
  const skinLabs = d.face.px.map((p, i) => vec(linearToLab(applyGains(p, light(d.face.u[i])))));
  const skin = region(robustMedian(skinLabs), skinLabs.length);
  const iris = irisColor(d, light);

  const shift = old.whiteUsed === 'sclera' ? SCLERA_SHIFT : { L: 0, b: 0, C: 0, gap: 0 };
  const at = (x: number, [lo, hi]: readonly [number, number]) => clamp01((x - lo) / (hi - lo));
  const mix = (key: 'L' | 'b' | 'C', of: (c: Lab) => number) => {
    const a = 1 - at(of(skin.lab) - shift[key], SKIN[key]);
    return iris ? a * (1 - IRIS_SHARE) + (1 - at(of(iris.lab), IRIS[key])) * IRIS_SHARE : a;
  };
  const gap = iris ? skin.lab.L - iris.lab.L : null;
  const axes: Axes = {
    cool: mix('b', (c) => c.b),
    soft: mix('C', chroma),
    deep: mix('L', (c) => c.L),
    contrast: gap === null ? 0.5 : at(gap - shift.gap, SKIN_IRIS_GAP),
  };
  const tones = scoreTones(axes, false);
  const verdict = verdictOf(axes, tones);

  return {
    regions: { ...old.regions, iris: iris ?? undefined },
    skin, ita: ita(skin.lab), axes, tones, verdict,
    labels: {
      temp: verdict.clear ? (verdict.warm ? 'Warm' : 'Cool') : ('Neutral' as Temp),
      value: band3<Value>(axes.deep, 'Light', 'Medium', 'Dark'),
      chroma: band3<ChromaLabel>(axes.soft, 'Clear', 'Medium', 'Soft'),
      contrast: band3<Contrast>(axes.contrast, 'Low', 'Medium', 'High'),
    },
    featureL: iris?.lab.L ?? old.featureL,
    confident: verdict.clear,
    hair: hairFit(axes), gains: old.gains, whiteUsed: old.whiteUsed,
    warnings: [
      ...old.warnings.filter((w) => !HAIR_WARNINGS.includes(w)),
      ...warnings,
      ...(iris || old.warnings.some((w) => w.startsWith('눈동자')) ? [] : ['눈동자 색을 읽지 못해 피부만으로 판정했어요. 눈을 크게 뜨고 찍어 주세요.']),
    ],
    lightFix: fix, skinOnly: !iris,
    old: { axes: old.axes, tones: old.tones, confident: old.confident, skin: old.skin },
  };
}

// ─────────────────────────── 저장 ───────────────────────────

type SavedTones = { key: ToneKey; pct: number }[];

/**
 * 상담에 저장하는 자동 분석 기록. 디자이너가 고른 답과 섞지 않고 따로 둔다.
 * 나중에 자동 분석이 얼마나 맞았는지 세고, 기준을 다시 맞추는 자료로 쓴다.
 */
export interface AutoRecord {
  rule: string;
  /** 분석한 시각 (ISO) */
  at: string;
  whiteUsed: WhiteMode;
  /** v2: 웜·쿨이 뚜렷한지 / v1: 1등과 2등 톤의 차이가 큰지 */
  confident: boolean;
  /** 1~3등 */
  tones: SavedTones;
  axes: Axes;
  /** 부위별로 읽은 색 [L, a, b] — 기준을 바꿔 다시 계산할 때 쓴다 */
  colors: Partial<Record<'skin' | RegionKey, [number, number, number]>>;
  /** v2 부터 — 웜·쿨 판정 */
  temp?: 'warm' | 'cool';
  lightFix?: LightFix;
  /** v2 부터 — 같은 사진을 예전 방식(v1)으로 잰 결과 */
  old?: { rule: 'v1'; tones: SavedTones; axes: Axes; skin: [number, number, number] };
  /** v1 기록에만 있다 */
  skinEyeTone?: ToneKey | null;
}

export function toAutoRecord(r: Analysis): AutoRecord {
  const round = (n: number) => Math.round(n * 100) / 100;
  const lab = (c: RegionColor): [number, number, number] => [round(c.lab.L), round(c.lab.a), round(c.lab.b)];
  const axes = (a: Axes): Axes => ({ cool: round(a.cool), soft: round(a.soft), deep: round(a.deep), contrast: round(a.contrast) });
  const tones = (t: ToneScore[]): SavedTones => t.slice(0, 3).map((x) => ({ key: x.key, pct: round(x.pct) }));
  const colors: AutoRecord['colors'] = { skin: lab(r.skin) };
  for (const [key, c] of Object.entries(r.regions) as [RegionKey, RegionColor | undefined][]) if (c) colors[key] = lab(c);
  return {
    rule: RULE_VERSION, at: new Date().toISOString(), whiteUsed: r.whiteUsed, confident: r.confident,
    tones: tones(r.tones), axes: axes(r.axes), colors,
    temp: r.verdict.warm ? 'warm' : 'cool', lightFix: r.lightFix,
    old: { rule: 'v1', tones: tones(r.old.tones), axes: axes(r.old.axes), skin: lab(r.old.skin) },
  };
}

export const SEASON_KO: Record<Season, string> = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' };
export const toneNameKo = (k: ToneKey) => TONES.find((t) => t.key === k)!.subtitle.split(' · ')[0];
