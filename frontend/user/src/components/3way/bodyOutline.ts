/**
 * 체형 분석 모션에 쓰는 그림 재료 — 모두 고객 사진에서 찾은 몸 윤곽(마스크)으로 만든다.
 *
 *   cutout  배경을 지운 몸 사진
 *   outline 머리 꼭대기에서 양쪽으로 내려와 가랑이에서 만나는 두 줄의 윤곽선
 *   slices  몸을 가로로 얇게 썬 줄
 *   dots    몸을 채우는 점 (어두운 곳일수록 크다)
 */

import type { BodyMeasure } from '@/lib/body-measure/poseMeasure';

export interface Dot { x: number; y: number; r: number }
export interface BodyArt {
  cutout: string;
  outline: [string, string];
  slices: { y: number; runs: [number, number][] }[];
  dots: Dot[];
}

const SLICES = 72;
const DOT_ROWS = 120;

/** 배경을 지운 몸 사진 — 가장자리는 조금 안쪽으로 부드럽게 깎아 배경색 테두리가 남지 않게 */
function cutBackground(photo: HTMLCanvasElement, { width: w, height: h, mask, lines }: BodyMeasure) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.drawImage(photo, 0, 0, w, h);
  const img = g.getImageData(0, 0, w, h);
  const soft = blur(mask, w, h, Math.max(1, Math.round((lines.floor - lines.headTop) / 260)));
  for (let i = 0; i < soft.length; i++) {
    const t = Math.min(1, Math.max(0, (soft[i] - 0.55) / 0.4));
    img.data[i * 4 + 3] = 255 * t * t * (3 - 2 * t);
  }
  g.putImageData(img, 0, 0);
  return { url: c.toDataURL('image/png'), img };
}

export const makeCutout = (photo: HTMLCanvasElement, m: BodyMeasure) => cutBackground(photo, m).url;

/** 몸 윤곽선 두 줄 — 머리 위로 솟은 가는 돌기(묶은 머리 끝, 머리 뒤 장비)는 잘라 선이 뾰족해지지 않게 */
export function makeOutline(m: BodyMeasure): [string, string] {
  const { width: w, height: h, mask, lines } = m;
  const bodyH = lines.floor - lines.headTop;
  const r = Math.max(1, Math.round(bodyH / 90));
  const body = mask.map((v) => (v > 0.5 ? 1 : 0));
  // 머리는 깎았다가 같은 폭만큼 되돌린다 — 폭보다 가는 것은 되돌아오지 않는다
  const inner = blur(body, w, h, r * 2).map((v) => (v > 0.999 ? 1 : 0));
  const opened = blur(inner, w, h, r * 2);
  const headEnd = Math.min(h, Math.round(m.points[0].y)) * w;
  for (let i = 0; i < headEnd; i++) if (opened[i] < 1e-4) body[i] = 0;
  const soft = blur(body, w, h, r);
  return traceOutline(m, (x, y) => {
    const xi = Math.round(x), yi = Math.round(y);
    return xi >= 0 && yi >= 0 && xi < w && yi < h && soft[yi * w + xi] > 0.5;
  });
}

export function makeBodyArt(photo: HTMLCanvasElement, m: BodyMeasure): BodyArt {
  const { width: w, height: h, mask } = m;
  const { headTop, floor } = m.lines;
  const bodyH = floor - headTop;
  const on = (x: number, y: number) => {
    const xi = Math.round(x), yi = Math.round(y);
    return xi >= 0 && yi >= 0 && xi < w && yi < h && mask[yi * w + xi] > 0.5;
  };

  const { url, img } = cutBackground(photo, m);

  const slices: BodyArt['slices'] = [];
  for (let i = 0; i <= SLICES; i++) {
    const y = headTop + (bodyH * i) / SLICES;
    const runs: [number, number][] = [];
    let from = -1;
    for (let x = 0; x <= w; x++) {
      if (on(x, y)) { if (from < 0) from = x; }
      else if (from >= 0) { if (x - from > bodyH * 0.008) runs.push([from, x]); from = -1; }
    }
    slices.push({ y, runs });
  }

  const dots: Dot[] = [];
  const gap = bodyH / DOT_ROWS;
  for (let row = 0; row <= DOT_ROWS; row++) {
    const y = headTop + row * gap;
    for (let x = row % 2 ? gap / 2 : 0; x < w; x += gap) {
      if (!on(x, y)) continue;
      const p = (Math.round(y) * w + Math.round(x)) * 4;
      const light = (img.data[p] * 0.3 + img.data[p + 1] * 0.59 + img.data[p + 2] * 0.11) / 255;
      dots.push({ x, y, r: gap * (0.13 + 0.36 * (1 - light)) });
    }
  }

  return { cutout: url, outline: makeOutline(m), slices, dots };
}

/** 마스크의 계단을 고르게 — 가로·세로로 한 번씩 평균 */
function blur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const pass = (from: Float32Array, step: number, lines: number, lineStep: number, len: number) => {
    const out = new Float32Array(from.length);
    for (let a = 0; a < lines; a++) {
      const base = a * lineStep;
      const v = (i: number) => from[base + Math.min(len - 1, Math.max(0, i)) * step];
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += v(k);
      for (let i = 0; i < len; i++) {
        out[base + i * step] = sum / (2 * r + 1);
        sum += v(i + r + 1) - v(i - r);
      }
    }
    return out;
  };
  return pass(pass(src, 1, h, w, w), w, w, 1, h);
}

/** 몸 가장자리를 한 바퀴 따라가 두 줄로 나눈다 */
function traceOutline(m: BodyMeasure, on: (x: number, y: number) => boolean): [string, string] {
  const { headTop, floor, crotch } = m.lines;
  const s = Math.max(1, (floor - headTop) / 420);
  const at = (x: number, y: number) => on(x * s, y * s);
  // 시작점: 코 위에서 처음 만나는 몸
  let sx = Math.round(m.points[0].x / s), sy = Math.floor(headTop / s) - 2;
  const end = Math.ceil(m.points[0].y / s);
  while (sy < end && !at(sx, sy)) sy++;
  if (!at(sx, sy)) return ['', ''];

  // 시계 방향 8방향 (위에서 시작)
  const D = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
  const pts: [number, number][] = [[sx, sy]];
  const [x0, y0] = [sx, sy];
  let back = 0;
  for (let n = 0; n < 8000; n++) {
    let moved = false;
    for (let k = 1; k <= 8; k++) {
      const d = (back + k) % 8;
      if (!at(sx + D[d][0], sy + D[d][1])) continue;
      sx += D[d][0];
      sy += D[d][1];
      // 방금 온 쪽 바로 옆 빈칸부터 다시 돈다
      back = (d + (d % 2 ? 5 : 6)) % 8;
      moved = true;
      break;
    }
    if (!moved || (sx === x0 && sy === y0)) break;
    pts.push([sx, sy]);
  }

  // 계단 모양을 고르게
  const n = pts.length, R = 4;
  const smooth = pts.map((_, i) => {
    let x = 0, y = 0;
    for (let k = -R; k <= R; k++) { const p = pts[(i + k + n * R) % n]; x += p[0]; y += p[1]; }
    return [(x / (2 * R + 1)) * s, (y / (2 * R + 1)) * s] as const;
  });
  // 두 줄이 만나는 곳: 한 바퀴의 가운데쯤에서 가랑이에 가장 가까운 점
  const cx = (m.points[23].x + m.points[24].x) / 2;
  let mid = Math.floor(n / 2), best = Infinity;
  for (let i = Math.floor(n * 0.3); i < n * 0.7; i++) {
    const d = Math.hypot(smooth[i][0] - cx, smooth[i][1] - crotch);
    if (d < best) { best = d; mid = i; }
  }
  const path = (list: (readonly [number, number])[]) =>
    list.filter((_, i) => i % 3 === 0 || i === list.length - 1).map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  return [path(smooth.slice(0, mid + 1)), path([smooth[0], ...smooth.slice(mid).reverse()])];
}
