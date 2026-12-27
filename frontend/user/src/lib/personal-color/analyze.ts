/**
 * 얼굴 사진 한 장으로 퍼스널컬러를 자동 분석한다 — 색 계산·부위 잡기·조명 보정과 예전 판정(v1). (2026-12-23)
 * 화면에 쓰는 판정은 skinIris.ts 의 analyze(v2)다. 아래 판정(analyzeV1)은 비교용으로 함께 계산해 저장한다.
 *
 * 순서
 *  1. 얼굴 점(MediaPipe FaceLandmarker 478점)으로 볼·이마·눈썹·눈동자·흰자·입술·머리카락 위치를 잡는다.
 *  2. 각 부위의 픽셀을 모은다 (빛 반사·그림자·잔머리는 걸러 낸다).
 *  3. 조명 색을 보정한다 — 흰 케이프(기본) · 눈 흰자 · 사진 속 흰 물체(직접 찍기)를 '흰색'으로 맞춘다.
 *  4. 피부색을 CIE L*a*b* 로 바꾸고 색온도·명도·채도·대비감 4가지 축을 0~1 로 낸다.
 *  5. 12톤 기준(tones.ts 의 axes + 여기서 정한 대비감)과 거리를 재서 가까운 순서로 확률을 낸다.
 *  6. 4가지 축으로 헤어컬러 명도·색상·채도별 적합도를 낸다.
 *
 * 기준 숫자는 보정 방식마다 따로 있다 (BASELINES 참고). 눈 흰자용은 AI-Hub 실측 사진 316장, 케이프용은 GPT 얼굴 45장(임시).
 * 상담실 촬영 조건은 docs/personal-color-shooting-guide.md 참고. 상담사 확정 결과로 계속 맞춰 갈 예정이다.
 */

import { TONES, type ToneKey } from '@/components/personalColor/tones';

// ─────────────────────────── 색 계산 ───────────────────────────

/** 선형 RGB (0~1) */
export type RGB = [number, number, number];
export interface Lab { L: number; a: number; b: number }

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toSrgb = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

/** 선형 RGB → L*a*b* (D65) */
export function linearToLab([r, g, b]: RGB): Lab {
  const X = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047;
  const Y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
  const Z = (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883;
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  const fx = f(X), fy = f(Y), fz = f(Z);
  return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}

/** L*a*b* → 화면에 칠할 #hex */
export function labToHex({ L, a, b }: Lab): string {
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
  const inv = (t: number) => (t ** 3 > 216 / 24389 ? t ** 3 : (116 * t - 16) / (24389 / 27));
  const X = inv(fx) * 0.95047, Y = inv(fy), Z = inv(fz) * 1.08883;
  const r = 3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z;
  const g = -0.969266 * X + 1.8760108 * Y + 0.041556 * Z;
  const bl = 0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z;
  const hex = (c: number) => Math.round(Math.min(1, Math.max(0, toSrgb(c))) * 255).toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(bl)}`;
}

export const chroma = (c: Lab) => Math.hypot(c.a, c.b);
/** 색상각(도). 0=빨강, 90=노랑. 피부는 보통 45~65 */
export const hueAngle = (c: Lab) => (Math.atan2(c.b, c.a) * 180) / Math.PI;
/** ITA(개인 피부 유형각) — AI-Hub 피부색 데이터의 분류 기준 */
export const ita = (c: Lab) => (Math.atan2(c.L - 50, c.b) * 180) / Math.PI;

export function itaClass(v: number): string {
  if (v > 55) return '매우 밝음';
  if (v > 41) return '밝음';
  if (v > 28) return '중간';
  if (v > 10) return '황갈색';
  if (v > -30) return '갈색';
  return '어두움';
}

export const median = (xs: number[]) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((p, q) => p - q);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lum = (p: RGB) => 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2];

// ─────────────────────────── 부위 잡기 ───────────────────────────

export interface Pt { x: number; y: number }
export type RegionKey = 'cheekL' | 'cheekR' | 'forehead' | 'brow' | 'iris' | 'sclera' | 'lip' | 'hair' | 'cape';

export const REGION_LABEL: Record<RegionKey, string> = {
  cheekL: '왼쪽 볼', cheekR: '오른쪽 볼', forehead: '이마', brow: '눈썹',
  iris: '눈동자', sclera: '눈 흰자', lip: '입술', hair: '머리카락', cape: '케이프',
};

/** 사진 위에 그릴 표시. 원(r) 또는 사각형(w·h) */
export interface Marker { key: RegionKey; x: number; y: number; r?: number; w?: number; h?: number }

/** 부위별로 모은 원본 픽셀(선형 RGB) */
export interface Samples {
  width: number;
  height: number;
  /** 얼굴 너비(px) — 광대 양 끝 */
  faceWidth: number;
  pixels: Partial<Record<RegionKey, RGB[]>>;
  markers: Marker[];
  /** 가상 드레이핑용 얼굴 상자 */
  faceBox: { x: number; y: number; w: number; h: number };
  /** v2 판정용 — 얼굴 전체 피부 점과 위치, 눈동자, 좌우 케이프. 478점 모델이 아니면 눈동자는 비어 있다 */
  detail: FaceDetail;
}

/** u = 얼굴 왼끝 0 ~ 오른끝 1, v = 위 0 ~ 아래 1 */
export interface FaceDetail {
  face: { px: RGB[]; u: number[]; v: number[] };
  eyes: { px: RGB[]; u: number[] }[];
  capeL: RGB[];
  capeR: RGB[];
  /** 피부를 읽은 얼굴 테두리와 뺀 자리(눈·눈썹, 입, 코끝) — 화면에 그릴 때 쓴다 */
  outline: Pt[];
  holes: Pt[][];
}

export interface Img { width: number; height: number; data: Uint8ClampedArray }

function readPx(img: Img, x: number, y: number): RGB {
  const i = (y * img.width + x) * 4;
  return [toLinear(img.data[i] / 255), toLinear(img.data[i + 1] / 255), toLinear(img.data[i + 2] / 255)];
}

/** 원(안쪽 반지름 r0 ~ 바깥 r1) 안의 픽셀 */
function pixelsInRing(img: Img, cx: number, cy: number, r0: number, r1: number): RGB[] {
  const out: RGB[] = [];
  const step = r1 > 40 ? 2 : 1; // 큰 원은 한 칸씩 건너 읽는다
  const x0 = Math.max(0, Math.floor(cx - r1)), x1 = Math.min(img.width - 1, Math.ceil(cx + r1));
  const y0 = Math.max(0, Math.floor(cy - r1)), y1 = Math.min(img.height - 1, Math.ceil(cy + r1));
  for (let y = y0; y <= y1; y += step) {
    for (let x = x0; x <= x1; x += step) {
      const d2 = (x - cx) ** 2 + (y - cy) ** 2;
      if (d2 > r1 * r1 || d2 < r0 * r0) continue;
      out.push(readPx(img, x, y));
    }
  }
  return out;
}

const pixelsInCircle = (img: Img, cx: number, cy: number, r: number) => pixelsInRing(img, cx, cy, 0, r);

function pixelsInRect(img: Img, x0: number, y0: number, x1: number, y1: number): RGB[] {
  const out: RGB[] = [];
  const ax = Math.max(0, Math.floor(x0)), bx = Math.min(img.width - 1, Math.ceil(x1));
  const ay = Math.max(0, Math.floor(y0)), by = Math.min(img.height - 1, Math.ceil(y1));
  for (let y = ay; y <= by; y += 2) for (let x = ax; x <= bx; x += 2) out.push(readPx(img, x, y));
  return out;
}

const OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
/** 피부가 아닌 자리 — 눈·눈썹(좌우), 입, 코끝 */
const HOLES = [
  [70, 63, 105, 66, 107, 243, 112, 26, 22, 23, 24, 110, 25, 130, 46],
  [300, 293, 334, 296, 336, 463, 341, 256, 252, 253, 254, 339, 255, 359, 276],
  [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185],
  [48, 64, 98, 97, 2, 326, 327, 294, 278, 4],
];
const EYES = [
  { center: 468, ring: [469, 470, 471, 472], up: [33, 246, 161, 160, 159, 158, 157, 173, 133], low: [33, 7, 163, 144, 145, 153, 154, 155, 133] },
  { center: 473, ring: [474, 475, 476, 477], up: [362, 398, 384, 385, 386, 387, 388, 466, 263], low: [362, 382, 381, 380, 374, 373, 390, 249, 263] },
];

function inside(poly: Pt[], x: number, y: number): boolean {
  let r = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) r = !r;
  }
  return r;
}

/** 점에서 꺾은선까지의 거리 */
function distToLine(x: number, y: number, line: Pt[]): number {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], dx = line[i].x - a.x, dy = line[i].y - a.y;
    const t = clamp01(((x - a.x) * dx + (y - a.y) * dy) / Math.max(dx * dx + dy * dy, 1e-9));
    best = Math.min(best, Math.hypot(x - a.x - t * dx, y - a.y - t * dy));
  }
  return best;
}

/** 가운데를 기준으로 k 배 */
function scaled(poly: Pt[], k: number): Pt[] {
  const cx = poly.reduce((s, p) => s + p.x, 0) / poly.length, cy = poly.reduce((s, p) => s + p.y, 0) / poly.length;
  return poly.map((p) => ({ x: cx + (p.x - cx) * k, y: cy + (p.y - cy) * k }));
}

/** 얼굴 전체 피부 점과 눈동자 점 */
function collectDetail(img: Img, P: (i: number) => Pt, count: number, faceWidth: number): Pick<FaceDetail, 'face' | 'eyes' | 'outline' | 'holes'> {
  const x0 = P(234).x, span = P(454).x - x0;
  const uOf = (x: number) => clamp01((x - x0) / span);
  const outline = scaled(OVAL.map(P), 0.93), holes = HOLES.map((h) => scaled(h.map(P), 1.15));
  const step = Math.max(2, Math.floor(faceWidth / 110 + 0.5));
  const xs = outline.map((p) => p.x), ys = outline.map((p) => p.y);
  const at: Pt[] = [];
  for (let y = Math.max(0, Math.ceil(Math.min(...ys))); y < Math.min(img.height, Math.max(...ys)); y += step) {
    for (let x = Math.max(0, Math.ceil(Math.min(...xs))); x < Math.min(img.width, Math.max(...xs)); x += step) {
      if (inside(outline, x, y) && !holes.some((h) => inside(h, x, y))) at.push({ x, y });
    }
  }
  const top = at.length ? at[0].y : 0, tall = at.length ? at[at.length - 1].y - top || 1 : 1;
  const face = { px: at.map((p) => readPx(img, p.x, p.y)), u: at.map((p) => uOf(p.x)), v: at.map((p) => (p.y - top) / tall) };

  // 눈동자 — 동공과 테두리를 뺀 고리에서, 눈꺼풀에 가리거나 그늘진 곳을 뺀다
  const eyes: FaceDetail['eyes'] = [];
  if (count >= 478) {
    for (const e of EYES) {
      const c = P(e.center);
      const R = e.ring.reduce((s, i) => s + Math.hypot(P(i).x - c.x, P(i).y - c.y), 0) / e.ring.length;
      const up = e.up.map(P), low = e.low.map(P), lids = [...up, ...[...low].reverse()];
      const px: RGB[] = [], u: number[] = [];
      for (let y = Math.max(0, Math.floor(c.y - R)); y <= Math.min(img.height - 1, Math.floor(c.y + R)); y++) {
        for (let x = Math.max(0, Math.floor(c.x - R)); x <= Math.min(img.width - 1, Math.floor(c.x + R)); x++) {
          const q = Math.hypot(x - c.x, y - c.y) / R;
          if (q < 0.5 || q > 0.85 || !inside(lids, x, y) || distToLine(x, y, up) < 0.3 * R || distToLine(x, y, low) < 0.12 * R) continue;
          px.push(readPx(img, x, y));
          u.push(uOf(x));
        }
      }
      eyes.push({ px, u });
    }
  }
  return { face, eyes, outline, holes };
}

/**
 * 얼굴 점(0~1 좌표)과 사진 픽셀로 부위별 픽셀을 모은다.
 * 점 번호는 MediaPipe FaceMesh 기준. 478점이면 눈동자(468~477)까지 쓴다.
 */
export function collectSamples(img: Img, landmarks: { x: number; y: number }[]): Samples {
  const P = (i: number): Pt => ({ x: landmarks[i].x * img.width, y: landmarks[i].y * img.height });
  const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
  const mid = (a: Pt, b: Pt, t = 0.5): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

  const fw = dist(P(234), P(454));
  const fh = dist(P(10), P(152));
  const markers: Marker[] = [];
  const pixels: Samples['pixels'] = {};
  const push = (key: RegionKey, px: RGB[]) => { pixels[key] = [...(pixels[key] ?? []), ...px]; };
  const circle = (key: RegionKey, c: Pt, r: number) => {
    markers.push({ key, x: c.x, y: c.y, r });
    push(key, pixelsInCircle(img, c.x, c.y, r));
  };
  const rect = (key: RegionKey, x0: number, y0: number, x1: number, y1: number) => {
    markers.push({ key, x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
    push(key, pixelsInRect(img, x0, y0, x1, y1));
  };

  // 볼 — 50/280 은 눈 바로 아래라 볼 가운데(205/425) 쪽으로 내린다
  circle('cheekL', mid(P(50), P(205), 0.35), fw * 0.065);
  circle('cheekR', mid(P(280), P(425), 0.35), fw * 0.065);
  // 이마 — 미간 위(9)와 이마 가운데(151) 사이. 앞머리는 색 계산에서 걸러 낸다
  circle('forehead', mid(P(9), P(151), 0.6), fw * 0.07);
  // 눈썹 — 눈썹 윗선 점과 아랫선 점의 가운데 (윗선 점만 쓰면 이마 피부가 잡힌다)
  const BROW_PAIRS: [number, number][] = [
    [70, 46], [63, 53], [105, 52], [66, 65], [107, 55],
    [300, 276], [293, 283], [334, 282], [296, 295], [336, 285],
  ];
  for (const [up, lo] of BROW_PAIRS) circle('brow', mid(P(up), P(lo)), Math.max(2, dist(P(up), P(lo)) * 0.4));
  // 입술 — 아랫입술 가운데
  circle('lip', mid(P(14), P(17), 0.45), Math.max(2, fw * 0.018));

  // 눈동자·흰자 — 478점 모델일 때만
  if (landmarks.length >= 478) {
    for (const e of [{ center: 468, ring: [469, 470, 471, 472] }, { center: 473, ring: [474, 475, 476, 477] }]) {
      const c = P(e.center);
      // 눈동자 번호와 눈꼬리 번호의 좌우가 모델 판마다 달라 가까운 쪽 눈꼬리를 고른다
      const corners = dist(c, mid(P(33), P(133))) < dist(c, mid(P(263), P(362))) ? [33, 133] : [263, 362];
      const R = e.ring.reduce((s, i) => s + dist(c, P(i)), 0) / e.ring.length;
      if (R < 2) continue;
      markers.push({ key: 'iris', x: c.x, y: c.y, r: R * 0.85 });
      push('iris', pixelsInRing(img, c.x, c.y, R * 0.35, R * 0.85));
      for (const k of corners) {
        const corner = P(k);
        const d = dist(c, corner);
        if (d < R * 1.4) continue; // 눈을 거의 감았거나 옆을 봄
        circle('sclera', mid(c, corner, Math.min(0.7, (R * 1.5) / d)), Math.max(1.5, R * 0.3));
      }
    }
  }

  // 머리카락 — 이마 꼭대기(10) 위 띠 + 양 관자놀이 바깥
  const top = P(10), tL = P(127), tR = P(356);
  rect('hair', top.x - fw * 0.28, top.y - fh * 0.28, top.x + fw * 0.28, top.y - fh * 0.06);
  rect('hair', tL.x - fw * 0.16, tL.y - fh * 0.15, tL.x - fw * 0.04, tL.y + fh * 0.05);
  rect('hair', tR.x + fw * 0.04, tR.y - fh * 0.15, tR.x + fw * 0.16, tR.y + fh * 0.05);

  const cx = (P(234).x + P(454).x) / 2;

  // 케이프 — 목 양옆 어깨·가슴 쪽 (목 피부·늘어진 머리는 색 계산에서 걸러 낸다)
  const chin = P(152);
  rect('cape', cx - fw * 0.95, chin.y + fh * 0.4, cx - fw * 0.4, chin.y + fh * 0.7);
  const nL = pixels.cape?.length ?? 0;
  rect('cape', cx + fw * 0.4, chin.y + fh * 0.4, cx + fw * 0.95, chin.y + fh * 0.7);
  const cape = pixels.cape ?? [];
  const detail: FaceDetail = { ...collectDetail(img, P, landmarks.length, fw), capeL: cape.slice(0, nL), capeR: cape.slice(nL) };
  rect('cape', cx - fw * 0.22, chin.y + fh * 0.62, cx + fw * 0.22, chin.y + fh * 0.82);

  // 위로 얼굴 길이의 40%, 아래로 턱까지 → 턱이 상자 높이의 80%(1.4/1.75) 지점에 온다
  const faceBox = { x: cx - fw * 0.8, y: top.y - fh * 0.4, w: fw * 1.6, h: fh * 1.75 };
  return { width: img.width, height: img.height, faceWidth: fw, pixels, markers, faceBox, detail };
}

/** 사진의 한 점 주변 픽셀 (직접 찍은 흰 물체용) */
export const pixelsAround = (img: Img, x: number, y: number, r: number) => pixelsInCircle(img, x, y, r);

// ─────────────────────────── 조명 보정 ───────────────────────────

export type WhiteMode = 'none' | 'sclera' | 'cape' | 'manual';
/** 기본 보정 — 눈 흰자는 피부색까지 빼 버려 웜·쿨을 잘 못 가른다. 케이프가 안 보이면 analyze 가 알아서 눈 흰자로 바꾼다 */
export const DEFAULT_WHITE_MODE: WhiteMode = 'cape';

/** 채널별 곱셈값. [1,1,1] 이면 보정 없음 */
export type Gains = RGB;

/** 사진 속 흰 종이를 맞출 밝기 (선형 Y 0.8 ≈ L* 92) */
export const PAPER_WHITE_Y = 0.8;
/**
 * 눈 흰자를 맞출 밝기. 흰자는 눈꺼풀 그늘이 져서 종이보다 훨씬 어둡게 찍힌다.
 * AI-Hub 동북아시아 흰피부 76장(조명 4가지)에서 피부 실측값과 오차가 가장 작은 값으로 골랐고,
 * 처음 보는 중간색 240장에서 확인했다 (ΔE2000 23.5 → 10.7). (2026-12-23)
 */
export const SCLERA_WHITE_Y = 0.2;
/** 흰 케이프를 맞출 밝기 — 흰 천은 종이와 비슷하게 빛을 돌려준다. 아직 실제 상담실 사진으로 검증 전(임시) */
export const CAPE_WHITE_Y = 0.8;

/**
 * 흰색이어야 할 픽셀들 → 회색(무채색)이 되게 하는 곱셈값.
 * targetY 를 주면 밝기도 그 값에 맞춘다(사진마다 다른 노출을 맞춘다). 없으면 밝기는 그대로 둔다
 */
export function gainsFromWhite(px: RGB[], targetY?: number): Gains | null {
  // 가장 밝은 절반만 쓴다 (속눈썹·그림자 제외). 빛이 넘쳐 꽉 찬 픽셀은 뺀다
  const sorted = px.filter((p) => Math.max(...p) < 0.98).sort((p, q) => lum(q) - lum(p));
  const top = sorted.slice(0, Math.max(3, Math.floor(sorted.length / 2)));
  if (top.length < 3) return null;
  const m: RGB = [median(top.map((p) => p[0])), median(top.map((p) => p[1])), median(top.map((p) => p[2]))];
  if (Math.min(...m) <= 0.01) return null;
  // 세 채널을 모두 target 으로 → 무채색이 되고 휘도(Y)도 target 이 된다
  const target = targetY ?? (m[0] + m[1] + m[2]) / 3;
  return [target / m[0], target / m[1], target / m[2]];
}

export const applyGains = (p: RGB, g: Gains): RGB => [p[0] * g[0], p[1] * g[1], p[2] * g[2]];

// ─────────────────────────── 부위 색 ───────────────────────────

export interface RegionColor { lab: Lab; hex: string; n: number }

const summarize = (labs: Lab[]): RegionColor => {
  const lab = { L: median(labs.map((c) => c.L)), a: median(labs.map((c) => c.a)), b: median(labs.map((c) => c.b)) };
  return { lab, hex: labToHex(lab), n: labs.length };
};

/** 피부: 빛 반사·그림자·앞머리를 걸러 낸 중앙값 */
function skinColor(px: RGB[], g: Gains): RegionColor | null {
  const labs = px.map((p) => linearToLab(applyGains(p, g)));
  if (labs.length < 10) return null;
  const mL = median(labs.map((c) => c.L)), ma = median(labs.map((c) => c.a)), mb = median(labs.map((c) => c.b));
  let keep = labs.filter((c) => Math.abs(c.L - mL) < 14 && Math.hypot(c.a - ma, c.b - mb) < 10);
  const Ls = keep.map((c) => c.L).sort((p, q) => p - q);
  const lo = Ls[Math.floor(Ls.length * 0.1)], hi = Ls[Math.floor(Ls.length * 0.9)];
  keep = keep.filter((c) => c.L >= lo && c.L <= hi);
  return keep.length < 5 ? null : summarize(keep);
}

/** 어두운 쪽 frac 비율만 (눈썹) */
function darkColor(px: RGB[], g: Gains, frac: number): RegionColor | null {
  if (px.length < 4) return null;
  const labs = px.map((p) => linearToLab(applyGains(p, g))).sort((p, q) => p.L - q.L);
  return summarize(labs.slice(0, Math.max(3, Math.floor(labs.length * frac))));
}

/** 빛 반사(가장 밝은 15%)만 뺀 중앙값 */
function midColor(px: RGB[], g: Gains): RegionColor | null {
  if (px.length < 4) return null;
  const labs = px.map((p) => linearToLab(applyGains(p, g))).sort((p, q) => p.L - q.L);
  return summarize(labs.slice(0, Math.max(3, Math.floor(labs.length * 0.85))));
}

/** 머리카락: 배경(벽)과 섞여 있어 피부보다 확실히 어두운 픽셀만 본다 */
function hairColor(px: RGB[], g: Gains, skinL: number): RegionColor | null {
  const dark = px.map((p) => linearToLab(applyGains(p, g))).filter((c) => c.L < skinL - 12);
  if (dark.length < Math.max(20, px.length * 0.12)) return null;
  dark.sort((p, q) => p.L - q.L);
  return summarize(dark.slice(0, Math.floor(dark.length * 0.7)));
}

// ─────────────────────────── 4가지 축 ───────────────────────────

interface Baseline {
  hue: { warm: number; cool: number };
  skinL: { light: number; deep: number };
  hairL: { light: number; deep: number };
  chroma: { clear: number; soft: number };
  contrast: { low: number; high: number };
}

/**
 * 눈 흰자 보정용 기준값 — AI-Hub 글로벌 다인종 피부색 데이터, 동북아시아 79명 316장(흰피부+중간색, 조명 4가지)을
 * 이 분석기로 잰 값의 하위 15% ~ 상위 15% 지점 (흰자 보정 후 기준, 2026-12-23).
 * 피부 색상각 52~86°, 피부 L* 57~75, 피부 채도 C* 9~19, 머리 L* 8~25, 피부-이목구비 밝기 차 37~47.
 * 주의: 실측 대비 색상각이 평균 +11° 정도 높게 나온다(흰자 보정의 한계). 기준도 같은 분석기로 잡아 서로 상쇄된다.
 */
const SCLERA_BASELINE: Baseline = {
  hue: { warm: 86, cool: 52 },
  skinL: { light: 75, deep: 57 },
  hairL: { light: 25, deep: 8 },
  chroma: { clear: 19, soft: 9 },
  contrast: { low: 37, high: 47 },
};

/**
 * 흰 케이프 보정용 기준값 — 임시. GPT 시험 얼굴 50장 중 케이프 보정이 된 45장의 하위 15% ~ 상위 15% 지점 (2026-12-24).
 * 눈 흰자용 기준을 같이 쓰면 색상각이 47~60°라 거의 모두 쿨(겨울)로 나온다.
 * 실제 사람 사진이 아니므로 전문가 판정·매장 사진이 모이면 다시 맞춘다.
 */
const CAPE_BASELINE: Baseline = {
  hue: { warm: 60, cool: 47 },
  skinL: { light: 76, deep: 67 },
  hairL: { light: 27, deep: 10 },
  chroma: { clear: 24, soft: 17 },
  contrast: { low: 41, high: 52 },
};

/** 보정 방식마다 색이 다르게 나와 기준도 따로 쓴다. 직접 찍은 흰 물체와 보정 안 함은 케이프 쪽에 가깝다 */
export const BASELINES: Record<WhiteMode, Baseline> = {
  sclera: SCLERA_BASELINE,
  cape: CAPE_BASELINE,
  manual: CAPE_BASELINE,
  none: CAPE_BASELINE,
};

export type Temp = 'Warm' | 'Neutral' | 'Cool';
export type Value = 'Light' | 'Medium' | 'Dark';
export type ChromaLabel = 'Soft' | 'Medium' | 'Clear';
export type Contrast = 'Low' | 'Medium' | 'High';

/** 모두 0~1. tones.ts 의 axes 와 같은 방향 */
export interface Axes {
  /** 0 = 웜 … 1 = 쿨 */
  cool: number;
  /** 0 = 선명 … 1 = 부드러움(탁함) */
  soft: number;
  /** 0 = 밝음 … 1 = 어두움 */
  deep: number;
  /** 0 = 낮음 … 1 = 높음 */
  contrast: number;
}

export function band3<T>(x: number, lo: T, mid: T, hi: T): T {
  return x < 0.38 ? lo : x > 0.62 ? hi : mid;
}

export interface ToneScore { key: ToneKey; name: string; pct: number; dist: number }

/** 톤별 대비감 기준 (tones.ts 의 axes 에는 대비감이 없어 여기서 정한다) */
const TONE_CONTRAST: Record<ToneKey, number> = {
  'spring-light': 0.25, 'spring-true': 0.45, 'spring-bright': 0.7,
  'summer-light': 0.2, 'summer-true': 0.35, 'summer-mute': 0.3,
  'autumn-true': 0.5, 'autumn-mute': 0.35, 'autumn-dark': 0.7,
  'winter-bright': 0.9, 'winter-true': 0.75, 'winter-dark': 0.85,
};

/** 축마다 무게 — 웜/쿨이 계절을 가장 크게 가른다 */
const WEIGHT = { cool: 1.6, soft: 1, deep: 1, contrast: 0.7 };
/** 거리 → 확률로 바꿀 때 퍼짐 정도 (작을수록 1등에 몰린다) */
const SPREAD = 0.08;
/** 1등과 2등 확률 차이가 이보다 작으면 '상담사 확인 필요' */
export const CONFIDENT_GAP = 12;

/** useContrast=false 면 대비감을 빼고 잰다 (v2 판정) */
export function scoreTones(ax: Axes, useContrast = true): ToneScore[] {
  const rows = TONES.map((t) => {
    const [cool, soft, deep] = t.axes;
    const d =
      WEIGHT.cool * (ax.cool - cool) ** 2 +
      WEIGHT.soft * (ax.soft - soft) ** 2 +
      WEIGHT.deep * (ax.deep - deep) ** 2 +
      (useContrast ? WEIGHT.contrast * (ax.contrast - TONE_CONTRAST[t.key]) ** 2 : 0);
    return { key: t.key, name: t.subtitle.split(' · ')[0], dist: d, w: Math.exp(-d / SPREAD) };
  });
  const sum = rows.reduce((s, r) => s + r.w, 0) || 1;
  return rows
    .map((r) => ({ key: r.key, name: r.name, dist: r.dist, pct: (r.w / sum) * 100 }))
    .sort((p, q) => q.pct - p.pct);
}

// ─────────────────────────── 헤어컬러 ───────────────────────────

export interface FitRow { label: string; detail: string; pct: number }
export interface HairFit { value: FitRow[]; hue: FitRow[]; chroma: FitRow[] }

function fit(target: number, items: { label: string; detail: string; pos: number }[]): FitRow[] {
  return items.map((it) => ({
    label: it.label, detail: it.detail,
    pct: Math.round(100 * clamp01(1 - Math.abs(target - it.pos) / 0.6)),
  }));
}

export function hairFit(ax: Axes): HairFit {
  return {
    // 어둡고 대비가 강한 사람은 어두운 머리가, 밝고 대비가 약한 사람은 밝은 머리가 어울린다
    value: fit(ax.deep * 0.5 + ax.contrast * 0.5, [
      { label: '밝은 컬러', detail: '8레벨 이상', pos: 0.12 },
      { label: '중간 밝기', detail: '5~7레벨', pos: 0.5 },
      { label: '어두운 컬러', detail: '1~4레벨', pos: 0.88 },
    ]),
    hue: fit(ax.cool, [
      { label: '골드·카라멜', detail: '노란 기운', pos: 0.05 },
      { label: '코퍼·오렌지', detail: '주황 기운', pos: 0.25 },
      { label: '내추럴 브라운', detail: '중간', pos: 0.5 },
      { label: '버건디·플럼', detail: '푸른 붉은 기운', pos: 0.75 },
      { label: '애쉬·블루블랙', detail: '회색·푸른 기운', pos: 0.95 },
    ]),
    chroma: fit(ax.soft, [
      { label: '선명한 컬러', detail: '맑고 쨍한', pos: 0.12 },
      { label: '중간', detail: '자연스러운', pos: 0.5 },
      { label: '차분한 컬러', detail: '그레이시·뮤트', pos: 0.88 },
    ]),
  };
}

// ─────────────────────────── 케이프 확인 ───────────────────────────

/** 밝은 절반 (흰 천에서 주름 그늘·늘어진 머리·목 피부를 뺀다) */
function brightHalf(px: RGB[]): RGB[] {
  const ok = px.filter((p) => Math.max(...p) < 0.98).sort((p, q) => lum(q) - lum(p));
  return ok.slice(0, Math.floor(ok.length / 2));
}

function brightColor(px: RGB[], g: Gains): RegionColor | null {
  const top = brightHalf(px);
  return top.length < 20 ? null : summarize(top.map((p) => linearToLab(applyGains(p, g))));
}

/**
 * 케이프가 정말 흰 천으로 보이는지 확인한다 (보정 전 색으로).
 * 흰 천이면 피부보다 밝고, 피부보다 색이 옅어야 한다. 검은·색 있는 옷이면 쓰지 않는다
 */
export function checkCape(s: Samples): { ok: boolean; px: RGB[]; clipped: number; reason?: string } {
  const all = s.pixels.cape ?? [];
  const clipped = all.length ? all.filter((p) => Math.max(...p) >= 0.98).length / all.length : 0;
  const px = brightHalf(all);
  if (px.length < 50) {
    return { ok: false, px, clipped, reason: clipped > 0.5 ? '케이프가 하얗게 날아가 기준으로 쓸 수 없어요. 조명을 낮춰 주세요.' : '사진에 케이프가 잘 안 보여요. 어깨까지 나오게 찍어 주세요.' };
  }
  const rawCape = summarize(px.map(linearToLab));
  const rawSkin = skinColor([...(s.pixels.cheekL ?? []), ...(s.pixels.cheekR ?? []), ...(s.pixels.forehead ?? [])], [1, 1, 1]);
  if (rawSkin && (rawCape.lab.L < rawSkin.lab.L + 3 || chroma(rawCape.lab) > chroma(rawSkin.lab) * 0.8)) {
    return { ok: false, px, clipped, reason: '케이프가 흰색으로 보이지 않아요(어두운 옷이거나 그늘). 흰 케이프를 평평하게 펴 주세요.' };
  }
  return { ok: true, px, clipped };
}

// ─────────────────────────── 합치기 ───────────────────────────

export interface Analysis {
  regions: Partial<Record<RegionKey, RegionColor>>;
  /** 양 볼 + 이마를 합친 대표 피부색 */
  skin: RegionColor;
  ita: number;
  axes: Axes;
  labels: { temp: Temp; value: Value; chroma: ChromaLabel; contrast: Contrast };
  /** 대비감에 쓴 '어두운 이목구비' 밝기 */
  featureL: number;
  tones: ToneScore[];
  confident: boolean;
  hair: HairFit;
  gains: Gains;
  whiteUsed: WhiteMode;
  warnings: string[];
}

/** 머리를 재는 v1 에만 필요한 안내 */
const NO_HAIR = '머리카락을 찾지 못해 명도·대비감을 피부·눈썹·눈동자로만 쟀어요.';
const DYED = '머리가 밝게 염색된 것 같아요. 대비감이 낮게 나올 수 있어요.';
export const HAIR_WARNINGS = [NO_HAIR, DYED];

/** 예전 판정 — 볼·이마 피부에 머리·눈썹·눈동자·입술까지 쓴다. 비교용 */
export function analyzeV1(s: Samples, mode: WhiteMode, manualWhite: RGB[] | null): Analysis | null {
  const warnings: string[] = [];
  let gains: Gains = [1, 1, 1];
  let whiteUsed: WhiteMode = 'none';

  if (mode === 'cape') {
    const c = checkCape(s);
    if (c.ok) {
      const g = gainsFromWhite(s.pixels.cape ?? [], CAPE_WHITE_Y);
      if (g) { gains = g; whiteUsed = 'cape'; }
      if (c.clipped > 0.25) warnings.push('케이프가 하얗게 날아갔어요. 조명을 조금 낮추거나 카메라 밝기를 내려 주세요.');
    }
    if (whiteUsed !== 'cape') {
      warnings.push(c.reason ?? '케이프를 기준으로 쓰지 못했어요.');
      const g = s.pixels.sclera ? gainsFromWhite(s.pixels.sclera, SCLERA_WHITE_Y) : null;
      if (g) { gains = g; whiteUsed = 'sclera'; warnings.push('대신 눈 흰자로 보정했어요.'); }
    }
  } else if (mode === 'manual') {
    const g = manualWhite ? gainsFromWhite(manualWhite, PAPER_WHITE_Y) : null;
    if (g) { gains = g; whiteUsed = 'manual'; }
    else warnings.push('흰 물체를 아직 안 찍었어요. 사진에서 흰 종이·흰 옷·흰 벽을 눌러 주세요.');
  } else if (mode === 'sclera') {
    const g = s.pixels.sclera ? gainsFromWhite(s.pixels.sclera, SCLERA_WHITE_Y) : null;
    if (g) { gains = g; whiteUsed = 'sclera'; }
    else warnings.push('눈 흰자를 찾지 못해 조명 보정을 못 했어요. 눈을 뜨고 정면을 본 사진이 좋아요.');
  }

  const regions: Analysis['regions'] = {};
  for (const k of ['cheekL', 'cheekR', 'forehead'] as const) {
    const c = s.pixels[k] ? skinColor(s.pixels[k]!, gains) : null;
    if (c) regions[k] = c;
  }
  const skin = skinColor([...(s.pixels.cheekL ?? []), ...(s.pixels.cheekR ?? []), ...(s.pixels.forehead ?? [])], gains);
  if (!skin) return null;

  const brow = s.pixels.brow ? darkColor(s.pixels.brow, gains, 0.4) : null;
  const iris = s.pixels.iris ? midColor(s.pixels.iris, gains) : null;
  const lip = s.pixels.lip ? midColor(s.pixels.lip, gains) : null;
  const sclera = s.pixels.sclera ? midColor(s.pixels.sclera, gains) : null;
  const hair = s.pixels.hair ? hairColor(s.pixels.hair, gains, skin.lab.L) : null;
  if (brow) regions.brow = brow;
  if (iris) regions.iris = iris;
  if (lip) regions.lip = lip;
  if (sclera) regions.sclera = sclera;
  if (hair) regions.hair = hair;
  if (s.pixels.cape) {
    const cape = brightColor(s.pixels.cape, gains);
    if (cape) regions.cape = cape;
  }

  const L = skin.lab.L;
  const B = BASELINES[whiteUsed]; // 고른 방식이 아니라 실제로 쓴 방식

  // 색온도 — 피부 색상각이 클수록(노랑 쪽) 웜. 입술이 푸른 붉은 쪽이면 쿨 쪽으로 조금 민다
  let cool = clamp01((B.hue.warm - hueAngle(skin.lab)) / (B.hue.warm - B.hue.cool));
  if (lip) cool = clamp01(cool * 0.85 + clamp01((25 - hueAngle(lip.lab)) / 24) * 0.15);

  // 명도 — 피부 밝기 60% + 머리카락 밝기 40% (머리를 못 찾으면 피부만)
  const skinDeep = clamp01((B.skinL.light - L) / (B.skinL.light - B.skinL.deep));
  const deep = hair
    ? skinDeep * 0.6 + clamp01((B.hairL.light - hair.lab.L) / (B.hairL.light - B.hairL.deep)) * 0.4
    : skinDeep;

  // 채도 — 피부 채도가 낮을수록 부드러움(뮤트)
  const soft = clamp01((B.chroma.clear - chroma(skin.lab)) / (B.chroma.clear - B.chroma.soft));

  // 대비감 — 피부와 어두운 이목구비(머리 40 · 눈썹 30 · 눈동자 30)의 밝기 차
  const feats: [number, number][] = [];
  if (hair) feats.push([hair.lab.L, 0.4]);
  if (brow) feats.push([brow.lab.L, 0.3]);
  if (iris) feats.push([iris.lab.L, 0.3]);
  const wsum = feats.reduce((t, [, w]) => t + w, 0);
  const featureL = wsum ? feats.reduce((t, [l, w]) => t + l * w, 0) / wsum : L - 30;
  const contrast = clamp01((L - featureL - B.contrast.low) / (B.contrast.high - B.contrast.low));

  const axes: Axes = { cool, soft, deep, contrast };
  const tones = scoreTones(axes);

  // 사진 상태 경고
  if (s.faceWidth < 220) warnings.push('얼굴이 작게 찍혔어요. 얼굴이 사진을 꽉 채우게 가까이 찍으면 더 정확해요.');
  if (L < 40) warnings.push('사진이 어두워요. 밝은 곳에서 다시 찍어 주세요.');
  if (L > 85) warnings.push('사진이 너무 밝아 피부색이 날아갔어요.');
  if (!hair) warnings.push(NO_HAIR);
  if (!iris) warnings.push('눈동자를 찾지 못했어요.');
  // 조명 색은 기준으로 쓴 것의 보정 전 색으로 본다 (눈 흰자는 원래 색이 있어 케이프가 있으면 케이프로)
  const rawWhite = whiteUsed === 'cape'
    ? brightColor(s.pixels.cape ?? [], [1, 1, 1])
    : s.pixels.sclera ? midColor(s.pixels.sclera, [1, 1, 1]) : null;
  if (rawWhite && chroma(rawWhite.lab) > 10) {
    warnings.push('조명 색이 강해요(노란 전구·노을 등). 자연광이나 흰 조명에서 찍으면 더 정확해요.');
  }
  if (hair && hair.lab.L > L - 15) warnings.push(DYED);

  return {
    regions, skin, ita: ita(skin.lab), axes,
    labels: {
      temp: band3<Temp>(cool, 'Warm', 'Neutral', 'Cool'),
      value: band3<Value>(deep, 'Light', 'Medium', 'Dark'),
      chroma: band3<ChromaLabel>(soft, 'Clear', 'Medium', 'Soft'),
      contrast: band3<Contrast>(contrast, 'Low', 'Medium', 'High'),
    },
    featureL, tones, confident: tones[0].pct - tones[1].pct >= CONFIDENT_GAP,
    hair: hairFit(axes), gains, whiteUsed, warnings,
  };
}
