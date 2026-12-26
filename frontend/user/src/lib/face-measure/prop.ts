// 비율 (Soft / Neutral / Hard) 10개 항목 + 1way 표 전용 코 폭.
// 각 함수 위에 원본 Python 모듈 이름을 적었다. 계산 · 기준값 · 설명 문구는 원본 그대로다.
// 예외: 얼굴 길이 · 턱 길이는 원본이 Haar 얼굴 검출 상자를 쓴다 → 랜드마크로 상자를 추정한다 (아래 HAAR_*).

import { canny, clahe, closeRow, absSobelYWrapped, bitwise, grayRoi, threshold } from './imageops';
import { dist, floorDiv, fmt, line, P, pt, round, text, toPt, xy } from './geometry';
import type { MeasureInput, MeasureResult, MeasurementShape, PropGrade } from './types';

const size = (i: MeasureInput) => ({ w: i.image.width, h: i.image.height });
const imageSize = (w: number, h: number) => ({ width: w, height: h });

/** 귀–귀(127–356) 거리 */
function faceWidth(input: MeasureInput): number {
  const { w, h } = size(input);
  return dist(pt(input.landmarks, 127, w, h), pt(input.landmarks, 356, w, h));
}

/** 이마(10)–턱끝(152) 세로 거리 */
function faceHeight(input: MeasureInput): number {
  const { w, h } = size(input);
  return Math.abs(pt(input.landmarks, 10, w, h)[1] - pt(input.landmarks, 152, w, h)[1]);
}

// ── Haar 얼굴 상자 추정 ──────────────────────────────────────────────────
// 원본(SNH_02 · SNH_14)은 OpenCV Haar 얼굴 검출 상자의 높이를 '얼굴 길이'로 쓴다.
// 브라우저에는 Haar 검출기가 없어서 랜드마크로 상자를 추정한다.
// 기준 사진 7장에서 잰 값 (2026-10-10, tools/face-baseline):
//   상자 높이 ≈ 1.095 × (152번 y − 10번 y)    (1.04 ~ 1.14)
//   상자 위   ≈ 10번 y − 0.106 × 위 길이
// 사진이 늘어나면 다시 잰다.
const HAAR_HEIGHT_RATIO = 1.095;
const HAAR_TOP_OFFSET = -0.106;

function estimatedHaarBox(input: MeasureInput): { top: number; height: number } {
  const { w, h } = size(input);
  const y10 = pt(input.landmarks, 10, w, h)[1];
  const lmh = pt(input.landmarks, 152, w, h)[1] - y10;
  return { top: Math.round(y10 + HAAR_TOP_OFFSET * lmh), height: Math.round(HAAR_HEIGHT_RATIO * lmh) };
}

// ── 사진 50장 체크로 맞춘 새 기준 (2026-12-12) ───────────────────────────
// 원장님이 GPT 얼굴 50장과 매장 실사진 15장을 직접 체크했고, 그 판단에 가장 가까운 계산법으로 바꿨다.
// 바꾼 항목: 얼굴 길이 · 상중하안부 · 턱 길이 · 입 폭 · 눈 사이 거리 (나머지는 실사진에서 나아지지 않아 그대로 둔다)
//   ※ 기준 숫자는 GPT 50장 체크로 정했다. 같은 숫자로 실사진 15장도 지금보다 많이 맞혔다.
// 얼굴 길이 · 상중하안부 · 턱 길이는 '머리선'(이마 위 머리카락이 시작하는 곳)을 사진 색으로 찾는다.
// 머리선을 못 찾으면(이마가 가려진 사진 등) 예전 계산으로 돌아간다.

/** 정규화 좌표 → 픽셀 좌표 (소수 그대로) */
function fp(input: MeasureInput, i: number): P {
  return [input.landmarks[i].x * input.image.width, input.landmarks[i].y * input.image.height];
}

/** 사진에서 (x0 ~ x1, y) 한 줄을 5px 조각으로 나눈 각 조각의 평균 색 */
function rowBlocks(input: MeasureInput, x0: number, x1: number, y: number): [number, number, number][] {
  const { width, channels, data } = input.image;
  const out: [number, number, number][] = [];
  for (let x = x0; x + 5 <= x1; x += 5) {
    let r = 0, g = 0, b = 0;
    for (let k = 0; k < 5; k++) {
      const i = (y * width + x + k) * channels;
      r += data[i]; g += data[i + 1]; b += data[i + 2];
    }
    out.push([r / 5, g / 5, b / 5]);
  }
  return out;
}

const median = (a: number[]): number => {
  const s = [...a].sort((p, q) => p - q);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * 머리선 y (픽셀). 못 찾으면 null.
 * 이마 가운데 한 줄이 아니라 이마 폭(얼굴 가로 234–454의 ±15%) 전체를 본다 — 가르마 틈 · 흘러내린 몇 가닥에 속지 않게.
 * 피부색 기준은 양 볼(50 · 280번)에서 잡는다 — 앞머리가 이마를 덮어도 기준이 머리카락이 되지 않게.
 * 눈썹 위에서부터 위로 올라가며 한 줄을 5px 조각으로 나눠 '밝기가 피부의 75% 아래' 또는
 * '붉은 기가 피부의 60% 아래'인 조각을 머리카락으로 센다. 한 줄의 80% 이상이 머리카락인 줄이 4줄 이어지면 거기가 머리선.
 * (앞머리가 있으면 앞머리 끝이 머리선 — 사진에서 이마가 끝나는 곳)
 */
export function hairlineY(input: MeasureInput): number | null {
  const { width, height } = input.image;
  const p10 = fp(input, 10);
  const fw = fp(input, 454)[0] - fp(input, 234)[0];
  const x0 = Math.max(0, Math.round(p10[0] - 0.15 * fw));
  const x1 = Math.min(width, Math.round(p10[0] + 0.15 * fw));
  if (x1 - x0 < 5) return null;

  const ref: [number, number, number][] = [];
  for (const i of [50, 280]) {
    const [cx, cy] = fp(input, i);
    const r = Math.max(3, Math.round(0.04 * fw));
    const bx0 = Math.max(0, Math.round(cx) - r), bx1 = Math.min(width, Math.round(cx) + r);
    for (let y = Math.max(0, Math.round(cy) - r); y < Math.min(height, Math.round(cy) + r); y++) ref.push(...rowBlocks(input, bx0, bx1, y));
  }
  if (!ref.length) return null;
  const skinL = median(ref.map((c) => (c[0] + c[1] + c[2]) / 3));
  const rc = [0, 1, 2].map((i) => median(ref.map((c) => c[i])));
  const skinRed = (rc[0] - rc[2]) / (rc[0] + rc[1] + rc[2]);

  const browTop = Math.min(...[70, 63, 105, 66, 107, 300, 293, 334, 296, 336].map((i) => fp(input, i)[1]));
  const start = Math.min(height - 1, Math.round(browTop - 0.03 * fw));
  let run = 0;
  for (let y = start; y > 2; y--) {
    const b = rowBlocks(input, x0, x1, y);
    const hair = b.filter((c) => (c[0] + c[1] + c[2]) / 3 < 0.75 * skinL || (c[0] - c[2]) / Math.max(1, c[0] + c[1] + c[2]) < 0.6 * skinRed).length;
    if (b.length && hair / b.length >= 0.8) {
      if (++run >= 4) return y + 3;
    } else run = 0;
  }
  return null;
}

/** 눈썹 아래선 y — 양쪽 눈썹 아래쪽 점 6개의 평균 */
function browBottomY(input: MeasureInput): number {
  return [53, 52, 65, 283, 282, 295].reduce((s, i) => s + fp(input, i)[1], 0) / 6;
}

/** 얼굴 가로 — 양쪽 광대 옆(234–454) */
function cheekWidth(input: MeasureInput): number {
  return dist(fp(input, 234), fp(input, 454));
}

/** 값이 낮으면 S, 높으면 H (두 기준 사이는 N) */
const lowS = (v: number, a: number, b: number): PropGrade => (v < a ? 'S' : v < b ? 'N' : 'H');

/** 얼굴 길이 ← SNH_TYPE_02_face_length */
function facelenLegacy(input: MeasureInput): MeasureResult | null {
  const { w, h } = size(input);
  const box = estimatedHaarBox(input);
  const side = [127, 356, 123, 352, 234, 454, 10, 338, 9, 337, 8, 336].map((i) => pt(input.landmarks, i, w, h)[0]);
  const leftX = Math.min(...side);
  const rightX = Math.max(...side);
  const top = box.top;
  const bottom = box.top + box.height;

  const ratio = box.height / (rightX - leftX);
  const grade: PropGrade = ratio <= 1.3 ? 'S' : ratio <= 1.5 ? 'N' : 'H';

  return {
    name: '얼굴 길이',
    grade,
    value: round(ratio, 3),
    description: `세로:가로 비율 ${fmt(ratio, 2)} (${grade})`,
    measurement: {
      image_size: imageSize(w, h),
      shapes: [
        { type: 'rectangle', points: [xy(leftX, top), xy(rightX, bottom)], stroke: '#FFFFFF', stroke_width: 2, dashed: true, label: '얼굴 영역' },
        text(xy(Math.max(leftX - 80, 0), floorDiv(top + bottom, 2)), fmt(ratio, 2), 18),
      ],
    },
  };
}

/** 상중하안부 비율 ← SNH_TYPE_11_midface_ratio (근사 연결) */
function thirdsLegacy(input: MeasureInput): MeasureResult | null {
  const { w, h } = size(input);
  const lm = input.landmarks;
  const p145 = pt(lm, 145, w, h);
  const p48 = pt(lm, 48, w, h);
  const p177 = pt(lm, 177, w, h);
  const p150 = pt(lm, 150, w, h);
  const p374 = pt(lm, 374, w, h);
  const p379 = pt(lm, 379, w, h);
  const p278 = pt(lm, 278, w, h);
  const p401 = pt(lm, 401, w, h);

  const vertical = (Math.abs(p145[1] - p150[1]) + Math.abs(p374[1] - p379[1])) / 2;
  const leftHorizontal = Math.abs(p177[0] - p48[0]);
  // 원본은 오른쪽도 계산하지만 판정에는 왼쪽만 쓴다
  const ratio = vertical / leftHorizontal;
  const grade: PropGrade = ratio > 2.3 ? 'S' : ratio >= 1.3 ? 'N' : 'H';

  return {
    name: '상중하안부 비율',
    grade,
    value: round(ratio, 3),
    description: `중안부 비율 ${fmt(ratio, 2)} (${grade})`,
    measurement: {
      image_size: imageSize(w, h),
      shapes: [
        line(toPt(p145), xy(p145[0], p150[1]), '왼쪽 세로', true),
        line(xy(p177[0], p48[1]), toPt(p48), '왼쪽 가로', true),
        line(toPt(p374), xy(p374[0], p379[1]), '오른쪽 세로', true),
        line(toPt(p278), xy(p401[0], p278[1]), '오른쪽 가로', true),
        text(xy(50, 50), fmt(ratio, 2), 18),
      ],
    },
  };
}

// ── 눈썹~눈 거리 ← SNH_TYPE_04_eyebrow_eye_distance ───────────────────────

/**
 * 눈썹~눈 거리 — 얼굴기준표(2026-12-23): 눈동자 가운데 세로선에서 눈썹 아래(52·65 / 282·295)~눈 위(159 / 386) 간격을
 * 눈 높이(159–145 / 386–374)와 비교. 기준표의 이상 비율 눈 높이 1 : 간격 1 부터 1.5 까지를 보통으로 둔다(원장님 12/25).
 * 1.5 보다 넓으면 S(멀어짐), 1 보다 좁으면 H(가까움). (예전에는 사진 밝기로 찾은 눈썹 끝과 얼굴 길이 비율을 썼다)
 */
export function broweye(input: MeasureInput): MeasureResult | null {
  const { w, h } = size(input);
  const side = (bA: number, bB: number, top: number, bottom: number, pupil: number) => {
    const browY = (fp(input, bA)[1] + fp(input, bB)[1]) / 2;
    const eyeTop = fp(input, top)[1];
    const eyeH = Math.abs(eyeTop - fp(input, bottom)[1]);
    const x = input.landmarks.length > pupil ? fp(input, pupil)[0] : fp(input, top)[0];
    return { gap: eyeTop - browY, eyeH, x, browY, eyeTop };
  };
  const l = side(52, 65, 159, 145, 468);
  const r = side(282, 295, 386, 374, 473);
  const eyeH = (l.eyeH + r.eyeH) / 2;
  if (eyeH <= 0) return null;
  const ratio = (l.gap + r.gap) / 2 / eyeH;
  const grade: PropGrade = ratio > 1.5 ? 'S' : ratio >= 1 ? 'N' : 'H';
  return {
    name: '눈썹~눈 거리',
    grade,
    value: round(ratio, 3),
    description: `눈 높이 1 : 눈썹 간격 ${fmt(ratio, 2)} (${grade})`,
    measurement: {
      image_size: imageSize(w, h),
      shapes: [l, r].flatMap((s) => [
        line(xy(s.x, s.browY), xy(s.x, s.eyeTop), '눈썹~눈 간격', true),
        text(xy(s.x + 8, (s.browY + s.eyeTop) / 2), fmt(s.gap / s.eyeH, 2), 14),
      ]),
    },
  };
}

// ── 쌍꺼풀 ← SNH_TYPE_07_eyelid ──────────────────────────────────────────

/** 눈 위쪽 띠에서 가로 방향 주름 엣지가 가장 강한 줄과 그 세기를 찾는다 */
function eyelidCrease(input: MeasureInput, eye: P[]): { score: number; creaseY: number | null } {
  const { w, h } = size(input);
  const top = Math.min(...eye.map((p) => p[1]));
  const y0 = Math.max(0, top - 5);
  const y1 = Math.min(h, top + 25);
  const x0 = Math.max(0, Math.min(...eye.map((p) => p[0])) - 5);
  const x1 = Math.min(w, Math.max(...eye.map((p) => p[0])) + 5);
  const roi = grayRoi(input.image, x0, y0, x1, y1);
  if (roi.width === 0 || roi.height === 0) return { score: 0, creaseY: null };

  const enhanced = clahe(roi, 2.0, 4, 4);
  const edges = canny(enhanced, 30, 100);
  const horizontal = threshold(absSobelYWrapped(enhanced, 5), 40);
  const morphed = closeRow(bitwise(edges, horizontal, 'and'), 5);

  const rows: number[] = [];
  for (let y = 0; y < morphed.height; y++) {
    let s = 0;
    for (let x = 0; x < morphed.width; x++) s += morphed.data[y * morphed.width + x];
    rows.push(s);
  }
  const max = Math.max(...rows);
  const cut = max * 0.3;
  const candidates = rows.map((v, i) => [i, v]).filter(([, v]) => v > cut);
  if (!candidates.length) return { score: 0, creaseY: null };

  // 눈 위쪽 5~20px 줄 중 가장 강한 줄. 없으면 전체에서 가장 강한 줄
  const valid = candidates.filter(([row]) => row >= 5 && row <= 20);
  let bestRow: number;
  let bestVal: number;
  if (valid.length) {
    [bestRow, bestVal] = valid.reduce((a, b) => (b[1] > a[1] ? b : a));
  } else {
    bestRow = rows.indexOf(max);
    bestVal = max;
  }
  return { score: (bestVal / (roi.width * 255)) * 100, creaseY: y0 + bestRow };
}

export function eyelid(input: MeasureInput): MeasureResult | null {
  const { w, h } = size(input);
  const eyeL = [33, 160, 159, 158, 133, 153, 144].map((i) => pt(input.landmarks, i, w, h));
  const eyeR = [263, 387, 386, 385, 362, 398, 384].map((i) => pt(input.landmarks, i, w, h));
  const l = eyelidCrease(input, eyeL);
  const r = eyelidCrease(input, eyeR);
  const avg = (l.score + r.score) / 2;
  const grade: PropGrade = avg <= 10 ? 'S' : avg <= 25 ? 'N' : 'H';
  const label = grade === 'S' ? '무쌍' : grade === 'N' ? '속쌍' : '겉쌍';

  const shapes: MeasurementShape[] = [];
  const crease = (eye: P[], y: number | null, name: string) => {
    if (y === null) return;
    const xs = eye.map((p) => p[0]);
    shapes.push({ type: 'line', points: [xy(Math.min(...xs), y), xy(Math.max(...xs), y)], stroke: '#FFFFFF', stroke_width: 2, label: name });
  };
  crease(eyeL, l.creaseY, '왼쪽 쌍꺼풀 주름선');
  crease(eyeR, r.creaseY, '오른쪽 쌍꺼풀 주름선');
  shapes.push(text(xy(50, 50), `EYELID: ${grade}`, 18), text(xy(50, 80), `SCORE: ${fmt(avg, 1)}`, 18));

  return {
    name: '쌍꺼풀',
    grade,
    value: round(avg, 2),
    description: `쌍꺼풀 주름 강도 ${fmt(avg, 1)} (${label})`,
    measurement: { image_size: imageSize(w, h), shapes },
  };
}

/** 눈 사이 거리 ← SNH_TYPE_05_eye_distance */
function intereyeLegacy(input: MeasureInput): MeasureResult | null {
  const { w, h } = size(input);
  const a = pt(input.landmarks, 133, w, h);
  const b = pt(input.landmarks, 362, w, h);
  const d = dist(b, a);
  const ratio = d / faceWidth(input);
  const grade: PropGrade = ratio > 0.222 ? 'S' : ratio > 0.167 ? 'N' : 'H';

  return {
    name: '눈 사이 거리',
    grade,
    value: round(ratio, 3),
    description: `눈 사이 거리 비율 ${fmt(ratio, 3)} (${grade})`,
    measurement: {
      image_size: imageSize(w, h),
      shapes: [
        line(toPt(a), toPt(b), `눈 사이 거리 ${fmt(d, 0)}px`, true),
        text(xy(floorDiv(a[0] + b[0], 2), floorDiv(a[1] + b[1], 2) - 8), `${fmt(d, 0)}px`, 14),
      ],
    },
  };
}

/** 눈 바깥 여백 ← SNH_TYPE_06_eye_margin */
export function eyeouter(input: MeasureInput): MeasureResult | null {
  const { w, h } = size(input);
  const lm = input.landmarks;
  const fh = faceHeight(input);
  // 얼굴기준표(2026-12-23): 눈꼬리(33 / 263)부터 얼굴 바깥선(127 / 356)까지 수평 거리를 눈 폭과 비교.
  // 표준 눈 폭 1 : 여백 1. ±5% 안은 N, 넓으면 S, 좁으면 H. (예전에는 226·446 점과 얼굴 폭 비율을 썼다)
  const le = pt(lm, 33, w, h);
  const lf = pt(lm, 127, w, h);
  const re = pt(lm, 263, w, h);
  const rf = pt(lm, 356, w, h);
  const eyeW = (dist(le, pt(lm, 133, w, h)) + dist(re, pt(lm, 362, w, h))) / 2;
  if (eyeW <= 0) return null;

  const lm_ = Math.abs(lf[0] - le[0]);
  const rm = Math.abs(rf[0] - re[0]);
  const avg = (lm_ + rm) / 2 / eyeW;
  const grade: PropGrade = avg > 1.05 ? 'S' : avg >= 0.95 ? 'N' : 'H';

  const vl = Math.trunc(fh * 0.4);
  return {
    name: '눈 바깥 여백',
    grade,
    value: round(avg, 3),
    description: `눈 폭 1 : 바깥 여백 ${fmt(avg, 2)} (${grade})`,
    measurement: {
      image_size: imageSize(w, h),
      shapes: [
        line(toPt(le), xy(lf[0], le[1]), `왼쪽 여백 ${fmt(lm_, 0)}px`, true),
        line(xy(lf[0], lf[1] - vl), xy(lf[0], lf[1] + vl), '왼쪽 얼굴 끝', true),
        line(toPt(re), xy(rf[0], re[1]), `오른쪽 여백 ${fmt(rm, 0)}px`, true),
        line(xy(rf[0], rf[1] - vl), xy(rf[0], rf[1] + vl), '오른쪽 얼굴 끝', true),
        text(xy(floorDiv(le[0] + lf[0], 2), le[1] - 8), `${fmt(lm_, 0)}px`, 14),
        text(xy(floorDiv(re[0] + rf[0], 2), re[1] - 8), `${fmt(rm, 0)}px`, 14),
      ],
    },
  };
}

/**
 * 코 길이 — 얼굴기준표(2026-12-23): 눈썹 아래 선(상중하안부와 같은 선)~코밑점(2)을 얼굴 길이(머리선~턱끝)와 비교.
 * 기준표의 이상 비율 얼굴의 1/3 을 보통으로 둔다(±5%). 짧으면 S, 길면 H.
 * 머리선을 못 찾으면 예전 계산(코 뿌리 8 ~ 코끝, 0.27 · 0.303)으로 돌아간다.
 */
export function noselen(input: MeasureInput): MeasureResult | null {
  const yh = hairlineY(input);
  if (yh === null) return noselenLegacy(input);
  const { w, h } = size(input);
  const yb = browBottomY(input), ys = fp(input, 2)[1], yc = fp(input, 152)[1];
  const face = yc - yh;
  if (face <= 0 || ys <= yb) return noselenLegacy(input);
  const ratio = (ys - yb) / face;
  // 기준표 이상 비율 1/3을 보통으로 둔다. 실제 얼굴은 코가 1/3보다 긴 쪽으로 몰려서,
  // 아래는 1/3 −5%(0.317)까지, 위는 0.37까지 보통 (원장님 결정 2026-12-26).
  const std = 1 / 3;
  const grade: PropGrade = ratio < std * 0.95 ? 'S' : ratio <= 0.37 ? 'N' : 'H';
  const x0 = fp(input, 234)[0], x1 = fp(input, 454)[0];
  return {
    name: '코 길이',
    grade,
    value: round(ratio, 3),
    description: `얼굴 길이 1 : 코 길이 ${fmt(ratio, 2)} (보통 0.32~0.37) (${grade})`,
    measurement: {
      image_size: imageSize(w, h),
      shapes: [
        line(xy(x0, yb), xy(x1, yb), '눈썹 아래', true),
        line(xy(x0, ys), xy(x1, ys), '코밑', true),
        text(xy(x1 + 8, (yb + ys) / 2), fmt(ratio, 2), 16),
      ],
    },
  };
}

/** 코 길이 예전 계산 ← SNH_TYPE_09_nose_length (머리선을 못 찾을 때) */
function noselenLegacy(input: MeasureInput): MeasureResult | null {
  const { w, h } = size(input);
  const tip = pt(input.landmarks, 2, w, h);
  const root = pt(input.landmarks, 8, w, h);
  const len = Math.abs(tip[1] - root[1]);
  const ratio = len / faceHeight(input);
  const grade: PropGrade = ratio <= 0.27 ? 'S' : ratio < 0.303 ? 'N' : 'H';
  return {
    name: '코 길이',
    grade,
    value: round(ratio, 3),
    description: `코 길이 비율 ${fmt(ratio, 3)} (${grade})`,
    measurement: { image_size: imageSize(w, h), shapes: [line(toPt(root), toPt(tip), '코 길이', true)] },
  };
}

/** 눈동자 지름(약 1.17cm)으로 구한 1cm 당 픽셀 수. 눈동자 점(468~477)이 없으면 원본처럼 35px 로 둔다. */
const IRIS_CM = 1.17;
function pxPerCm(input: MeasureInput, w: number, h: number): number {
  if (input.landmarks.length < 478) return 35;
  const d = (a: number, b: number) => dist(pt(input.landmarks, a, w, h), pt(input.landmarks, b, w, h));
  const iris = (d(469, 471) + d(474, 476)) / 2;
  return iris > 0 ? iris / IRIS_CM : 35;
}

/** 인중 길이 ← SNH_TYPE_12_philtrum_length */
export function philtrum(input: MeasureInput): MeasureResult | null {
  const { w, h } = size(input);
  const tip = pt(input.landmarks, 2, w, h);
  const lip = pt(input.landmarks, 0, w, h);
  const chin = pt(input.landmarks, 152, w, h);
  // 얼굴기준표(2026-12-23): 코밑점(2)~윗입술 붉은 부분 위 경계(0)를 하안부(코밑점~턱끝 152)와 비교.
  // 표준 인중 1 : 하안부 4.5. ±5% 안은 N, 짧으면 S, 길면 H.
  // (예전에는 눈동자 지름으로 cm 를 구해 1.4 · 1.8cm 로 나눴다. cm 값은 설명에만 남긴다)
  const lower = chin[1] - tip[1];
  if (lower <= 0) return null;
  const ratio = (lip[1] - tip[1]) / lower;
  const std = 1 / 4.5;
  const grade: PropGrade = ratio < std * 0.95 ? 'S' : ratio <= std * 1.05 ? 'N' : 'H';
  const cm = dist(lip, tip) / pxPerCm(input, w, h);

  return {
    name: '인중 길이',
    grade,
    value: round(ratio, 3),
    description: `인중 1 : 하안부 ${fmt(1 / ratio, 2)} (약 ${fmt(cm, 1)}cm) (${grade})`,
    measurement: {
      image_size: imageSize(w, h),
      shapes: [
        line(toPt(tip), toPt(lip), '인중', true),
        line(xy(tip[0] + 40, tip[1]), xy(tip[0] + 40, chin[1]), '하안부', true),
        text(xy(tip[0] + 48, (tip[1] + lip[1]) / 2), `1 : ${fmt(1 / ratio, 1)}`, 16),
      ],
    },
  };
}

/** 입 폭 ← SNH_TYPE_13_mouth_width */
function mouthwidthLegacy(input: MeasureInput): MeasureResult | null {
  const { w, h } = size(input);
  const l = pt(input.landmarks, 61, w, h);
  const r = pt(input.landmarks, 291, w, h);
  const fw = faceWidth(input);
  const ratio = fw > 0 ? dist(r, l) / fw : 0;
  const grade: PropGrade = ratio < 0.35 ? 'S' : ratio <= 0.45 ? 'N' : 'H';

  return {
    name: '입 폭',
    grade,
    value: round(ratio, 3),
    description: `입 너비 비율 ${fmt(ratio, 2)} (${grade})`,
    measurement: {
      image_size: imageSize(w, h),
      shapes: [
        line(toPt(l), toPt(r), '입 너비', true, '#0000FF'),
        { type: 'circle', point: toPt(l), radius: 5, fill: '#FF0000', stroke: '#FF0000', stroke_width: 1, label: '왼쪽 입꼬리' },
        { type: 'circle', point: toPt(r), radius: 5, fill: '#FF0000', stroke: '#FF0000', stroke_width: 1, label: '오른쪽 입꼬리' },
        text(xy(50, 50), `MOUTH: ${grade}`, 18),
        text(xy(50, 80), `RATIO: ${fmt(ratio, 2)}`, 18),
      ],
    },
  };
}

/** 턱 길이 ← SNH_TYPE_14_chin_length */
function chinlenLegacy(input: MeasureInput): MeasureResult | null {
  const { w, h } = size(input);
  const below = pt(input.landmarks, 17, w, h);
  const chin = pt(input.landmarks, 152, w, h);
  const ratio = dist(chin, below) / estimatedHaarBox(input).height;
  const grade: PropGrade = ratio <= 1 / 4.5 ? 'S' : ratio >= 1 / 4 ? 'H' : 'N';

  return {
    name: '턱 길이',
    grade,
    value: round(ratio, 3),
    description: `턱길이 비율 ${fmt(ratio, 3)} (${grade})`,
    measurement: {
      image_size: imageSize(w, h),
      shapes: [
        line(toPt(below), toPt(chin), '턱 길이', true),
        text(xy(50, 50), `CHIN LENGTH: ${fmt(ratio, 3)} (${grade})`, 18),
      ],
    },
  };
}

// ── 새 계산 (위 '사진 50장 체크로 맞춘 새 기준' 참고) ─────────────────────

/** 얼굴 길이 — (턱끝 − 머리선) ÷ 얼굴 가로(234–454). 1.377 미만 짧음(S) · 1.417 이상 긺(H) */
export function facelen(input: MeasureInput): MeasureResult | null {
  const yh = hairlineY(input);
  if (yh === null) return facelenLegacy(input);
  const { w, h } = size(input);
  const l = fp(input, 234), r = fp(input, 454), yc = fp(input, 152)[1];
  const ratio = (yc - yh) / cheekWidth(input);
  const grade = lowS(ratio, 1.377, 1.417);
  return {
    name: '얼굴 길이',
    grade,
    value: round(ratio, 3),
    description: `가로 1 : 세로 ${fmt(ratio, 2)} (${grade})`,
    measurement: {
      image_size: imageSize(w, h),
      shapes: [
        { type: 'rectangle', points: [xy(l[0], yh), xy(r[0], yc)], stroke: '#FFFFFF', stroke_width: 2, dashed: true, label: '머리선~턱끝 × 얼굴 가로' },
        text(xy(Math.max(l[0] - 80, 0), (yh + yc) / 2), fmt(ratio, 2), 18),
      ],
    },
  };
}

/**
 * 상중하안부 — 상안부(머리선~눈썹 아래)를 1로 놓고, 중안부(~코밑)와 하안부(~턱끝) 중 큰 쪽의 배수.
 * 1.003 미만 상안부가 큼(S) · 1.014 이상 중·하안부가 큼(H)
 */
export function thirds(input: MeasureInput): MeasureResult | null {
  const yh = hairlineY(input);
  if (yh === null) return thirdsLegacy(input);
  const { w, h } = size(input);
  const yb = browBottomY(input), ys = fp(input, 2)[1], yc = fp(input, 152)[1];
  const up = yb - yh, mid = ys - yb, low = yc - ys;
  if (up <= 0) return thirdsLegacy(input);
  const ratio = Math.max(mid, low) / up;
  const grade = lowS(ratio, 1.003, 1.014);
  const x0 = fp(input, 234)[0], x1 = fp(input, 454)[0];
  return {
    name: '상중하안부 비율',
    grade,
    value: round(ratio, 3),
    description: `상 1 : 중 ${fmt(mid / up, 2)} : 하 ${fmt(low / up, 2)} (${grade})`,
    measurement: {
      image_size: imageSize(w, h),
      shapes: [
        line(xy(x0, yh), xy(x1, yh), '머리선', true),
        line(xy(x0, yb), xy(x1, yb), '눈썹 아래', true),
        line(xy(x0, ys), xy(x1, ys), '코밑', true),
        line(xy(x0, yc), xy(x1, yc), '턱끝', true),
        text(xy(x1 + 8, (yh + yb) / 2), '상 1', 16),
        text(xy(x1 + 8, (yb + ys) / 2), `중 ${fmt(mid / up, 2)}`, 16),
        text(xy(x1 + 8, (ys + yc) / 2), `하 ${fmt(low / up, 2)}`, 16),
      ],
    },
  };
}

/** 눈 사이 거리 — 눈 사이(133–362) ÷ 눈 가로 평균. 1:1~1:1.3 가 보통, 1.3 초과 넓음(S) · 1 미만 좁음(H) */
/** (x, y) 픽셀의 밝기 (사진 밖이면 255) */
function grayAt(input: MeasureInput, x: number, y: number): number {
  const { width, height, channels, data } = input.image;
  const xx = Math.round(x), yy = Math.round(y);
  if (xx < 0 || yy < 0 || xx >= width || yy >= height) return 255;
  const k = (yy * width + xx) * channels;
  return (data[k] + data[k + 1] + data[k + 2]) / 3;
}

/**
 * 눈으로 보이는 바깥 눈꼬리 끝. 얼굴 점의 눈꼬리(33 · 263)는 눈꺼풀이 만나는 곳이라,
 * 사람이 보는 눈 끝(속눈썹 · 눈꼬리 그늘이 끝나는 곳)보다 안쪽에 있다.
 * 눈 안쪽→바깥 방향으로 눈꼬리 점에서 더 나가며, 눈꼬리 선 둘레(위 18% · 아래 12%)에
 * 피부(눈 아래 띠)보다 20% 넘게 어두운 점이 있는 마지막 자리를 눈 끝으로 본다.
 * 옅은 눈꼬리 그늘은 사진에서 잘 안 잡혀서, 눈꼬리 점에서 최소 눈 가로의 25%(원장님 표시 기준)는 나간 곳으로 본다.
 * 흐린 사진에서 그늘이 길게 이어져 너무 멀리 가지 않도록 최대 32%까지 (원장님 R01 표시).
 */
function eyeTailEnd(input: MeasureInput, outer: number, inner: number): P {
  const o = fp(input, outer), i = fp(input, inner);
  const ew = dist(o, i);
  if (ew <= 0) return o;
  const ux = (o[0] - i[0]) / ew, uy = (o[1] - i[1]) / ew;
  const nx = -uy, ny = ux;
  const cx = (o[0] + i[0]) / 2, cy = (o[1] + i[1]) / 2;
  const below: number[] = [];
  for (let dy = -3; dy <= 3; dy++) for (let dx = -Math.round(ew / 3); dx <= Math.round(ew / 3); dx += 2) below.push(grayAt(input, cx + dx, cy + 0.45 * ew + dy));
  below.sort((a, b) => a - b);
  const skin = below[below.length >> 1];
  let last = 0;
  for (let t = 0; t < 0.32 * ew; t++) {
    const qx = o[0] + ux * t, qy = o[1] + uy * t;
    let dark = false;
    for (let sN = -0.18 * ew; sN < 0.12 * ew; sN++) {
      if (grayAt(input, qx + nx * sN, qy + ny * sN) < 0.8 * skin) { dark = true; break; }
    }
    if (dark) last = t;
    else if (t - last > 0.1 * ew) break;
  }
  last = Math.max(last, 0.25 * ew);
  return [o[0] + ux * last, o[1] + uy * last];
}

export function intereye(input: MeasureInput): MeasureResult | null {
  const { w, h } = size(input);
  const a = fp(input, 133), b = fp(input, 362);
  // 눈 가로 = 눈 앞머리 ~ 눈으로 보이는 눈꼬리 끝 (원장님 12/26: '눈꼬리 끝으로 가야 해')
  const tl = eyeTailEnd(input, 33, 133), tr = eyeTailEnd(input, 263, 362);
  const eyeW = (dist(tl, a) + dist(tr, b)) / 2;
  if (eyeW <= 0) return intereyeLegacy(input);
  const ratio = dist(a, b) / eyeW;
  // 얼굴기준표(2026-12-23)의 이상 비율 '눈 가로 1 : 눈 사이 1'을 보통으로 둔다 (원장님 12/26).
  // 눈 가로를 눈꼬리 끝까지 재면 원장님이 '보통'으로 본 사진이 1.04, '넓다'로 본 사진이 1.17 → 1:1 ±10% (0.9 ~ 1.1)를 보통.
  // 넓으면 S, 좁으면 H.
  const grade: PropGrade = ratio > 1.1 ? 'S' : ratio >= 0.9 ? 'N' : 'H';
  return {
    name: '눈 사이 거리',
    grade,
    value: round(ratio, 3),
    description: `눈 가로 1 : 눈 사이 ${fmt(ratio, 2)} (${grade})`,
    measurement: {
      image_size: imageSize(w, h),
      shapes: [
        line(xy(tl[0], tl[1]), xy(a[0], a[1]), '눈 가로'),
        line(xy(b[0], b[1]), xy(tr[0], tr[1]), '눈 가로'),
        line(xy(a[0], a[1]), xy(b[0], b[1]), '눈 사이 거리', true),
        text(xy((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 8), fmt(ratio, 2), 14),
      ],
    },
  };
}

/**
 * 입 폭 — 얼굴기준표(2026-12-23): 홍채 안쪽 경계에서 내린 수직선과 입꼬리 위치 비교.
 * 표준 = 양쪽 입꼬리가 수직선에 닿음 (입 폭 ÷ 두 홍채 안쪽 경계 사이 = 1). ±5% 안은 N, 좁으면 S, 넓으면 H.
 * 홍채 안쪽 경계 = 눈동자 가운데(468 / 473)에서 홍채 반지름(469–471 / 474–476 가로의 절반)만큼 안쪽.
 * (예전에는 눈동자 가운데 사이로 나눠 0.723 · 0.779 로 나눴다)
 */
export function mouthwidth(input: MeasureInput): MeasureResult | null {
  if (input.landmarks.length < 478) return mouthwidthLegacy(input);
  const { w, h } = size(input);
  const l = fp(input, 61), r = fp(input, 291);
  const rad = (a: number, b: number) => Math.abs(fp(input, a)[0] - fp(input, b)[0]) / 2;
  const inner = dist(fp(input, 468), fp(input, 473)) - rad(469, 471) - rad(474, 476);
  if (inner <= 0) return mouthwidthLegacy(input);
  const ratio = dist(l, r) / inner;
  const grade: PropGrade = ratio < 0.95 ? 'S' : ratio <= 1.05 ? 'N' : 'H';
  return {
    name: '입 폭',
    grade,
    value: round(ratio, 3),
    description: `홍채 안쪽 사이 1 : 입 폭 ${fmt(ratio, 2)} (${grade})`,
    measurement: {
      image_size: imageSize(w, h),
      shapes: [
        line(xy(l[0], l[1]), xy(r[0], r[1]), '입 너비', true, '#0000FF'),
        { type: 'circle', point: xy(l[0], l[1]), radius: 5, fill: '#FF0000', stroke: '#FF0000', stroke_width: 1, label: '왼쪽 입꼬리' },
        { type: 'circle', point: xy(r[0], r[1]), radius: 5, fill: '#FF0000', stroke: '#FF0000', stroke_width: 1, label: '오른쪽 입꼬리' },
        text(xy(r[0] + 10, r[1]), fmt(ratio, 2), 16),
      ],
    },
  };
}

/**
 * 턱 길이 — 얼굴기준표(2026-12-23): 아랫입술 붉은 부분 아래 경계(17)~턱끝(152)을 하안부(코밑점 2~턱끝)와 비교.
 * 표준 턱 1 : 하안부 2. ±5% 안은 N, 짧으면 S, 길면 H.
 * (예전에는 머리선~턱끝으로 나눠 0.135 · 0.159 로 나눴다. 이제 머리선이 필요 없다)
 */
export function chinlen(input: MeasureInput): MeasureResult | null {
  const { w, h } = size(input);
  const below = fp(input, 17), chin = fp(input, 152), sub = fp(input, 2);
  const lower = chin[1] - sub[1];
  if (lower <= 0) return chinlenLegacy(input);
  const ratio = (chin[1] - below[1]) / lower;
  const grade: PropGrade = ratio < 0.5 * 0.95 ? 'S' : ratio <= 0.5 * 1.05 ? 'N' : 'H';
  return {
    name: '턱 길이',
    grade,
    value: round(ratio, 3),
    description: `하안부 1 : 턱 ${fmt(ratio, 2)} (${grade})`,
    measurement: {
      image_size: imageSize(w, h),
      shapes: [
        line(xy(below[0], below[1]), xy(chin[0], chin[1]), '턱 길이', true),
        text(xy(chin[0] + 10, (below[1] + chin[1]) / 2), fmt(ratio, 3), 16),
      ],
    },
  };
}

/**
 * 코 폭 ← SNH_TYPE_10_nose_width (키는 예전 번호 '10' 그대로 — 1way 표 · module_configs 가 이 키를 쓴다)
 * new 코스 화면에는 없는 항목이다 (화면의 '코 너비'는 WNC 08 코 형태). 2026-10-11 1way 전환 점검 중 추가.
 */
export function nosebreadth(input: MeasureInput): MeasureResult | null {
  const { w, h } = size(input);
  const l = pt(input.landmarks, 48, w, h);
  const r = pt(input.landmarks, 278, w, h);
  const ratio = Math.abs(r[0] - l[0]) / faceWidth(input);
  const grade: PropGrade = ratio <= 0.182 ? 'S' : ratio < 0.222 ? 'N' : 'H';
  const vl = Math.trunc(faceHeight(input) * 0.3);
  return {
    name: '코 폭',
    grade,
    value: round(ratio, 3),
    description: `코폭 비율 ${fmt(ratio, 3)} (${grade})`,
    measurement: {
      image_size: imageSize(w, h),
      shapes: [
        line(toPt(l), xy(r[0], l[1]), '코폭', true),
        line(xy(l[0], l[1] - vl), xy(l[0], l[1] + vl), '왼쪽 콧망울 기준선', true),
        line(xy(r[0], r[1] - vl), xy(r[0], r[1] + vl), '오른쪽 콧망울 기준선', true),
        text(xy(50, 50), `NOSE_WIDTH: ${grade}`, 18),
        text(xy(50, 80), `RATIO: ${fmt(ratio, 3)}`, 18),
      ],
    },
  };
}
