// 눈꼬리 각도 — 눈 앞머리에서 '눈으로 보이는 눈꼬리 끝'까지의 기울기.
//
// 얼굴 점의 눈꼬리(33 · 263)는 진짜 눈꼬리 끝보다 안쪽 위에 있어서, 내려간 눈도 올라간 것처럼 재졌다
// (원장님 12/27: '눈 앞머리와 끝이 이미 내려가 있음'). 그 점에서 바깥으로 속눈썹 선의 어두운 줄을
// 따라가 줄이 끝나는 곳을 눈꼬리 끝으로 쓴다. 길이는 모두 눈 폭(눈 앞머리 ~ 눈꼬리 점)에 대한 비율이다.

import { deg, dist, dot, fmt, line, P, round, text, toPt, xy } from './geometry';
import type { FormGrade, MeasureInput, MeasureResult, RgbImage } from './types';

const T_N = 17, T_STEP = 0.02;                   // 바깥쪽으로 0 ~ 0.32
const S_N = 26, S_FROM = -0.12, S_STEP = 0.015;  // 위 0.12 ~ 아래 0.255
const BLUR = 0.02;       // 이만큼 떨어진 다섯 점의 평균으로 밝기를 읽는다
const START_COST = 0.6;  // 눈꼬리 점에서 위아래로 벗어나 시작하면 깎는 점수
const UP_COST = 3;       // 눈 선보다 위로 간 만큼 칸마다 깎는 점수 — 앞머리 · 쌍꺼풀 선으로 새지 않게
const MOVE_MAX = 2;      // 한 칸 나갈 때 위아래로 움직일 수 있는 칸 수
const MOVE_COST = 0.01;
const DARK = 0.14;       // 옆 피부보다 14% 넘게 어두우면 눈꼬리 선으로 본다
const GAP_MAX = 3;       // 이 칸 수보다 길게 끊기면 거기서 멈춘다

/** (x, y) 의 밝기 — 이웃 네 픽셀을 섞는다. 사진 밖은 가장자리 값 */
export function brightAt(img: RgbImage, x: number, y: number): number {
  const { width: w, height: h, channels: c, data } = img;
  const cx = Math.min(Math.max(x, 0), w - 1.001), cy = Math.min(Math.max(y, 0), h - 1.001);
  const x0 = Math.floor(cx), y0 = Math.floor(cy), u = cx - x0, v = cy - y0;
  const g = (gx: number, gy: number) => {
    const k = (gy * w + gx) * c;
    return (data[k] + data[k + 1] + data[k + 2]) / 3;
  };
  return (g(x0, y0) * (1 - u) + g(x0 + 1, y0) * u) * (1 - v) + (g(x0, y0 + 1) * (1 - u) + g(x0 + 1, y0 + 1) * u) * v;
}

/** 눈으로 보이는 눈꼬리 끝 (o = 눈꼬리 점, i = 눈 앞머리) */
function visibleTailEnd(img: RgbImage, o: P, i: P): P {
  const ew = dist(o, i);
  const ux = (o[0] - i[0]) / ew, uy = (o[1] - i[1]) / ew;
  // 눈 선에 수직인 방향 — 늘 아래쪽을 본다
  const down = ux > 0 ? 1 : -1;
  const nx = -uy * down, ny = ux * down;
  const at = (t: number, s: number): P => {
    const a = ew * t * T_STEP, b = ew * (S_FROM + s * S_STEP);
    return [o[0] + ux * a + nx * b, o[1] + uy * a + ny * b];
  };

  // 칸마다 옆 피부(같은 줄의 가운데 값)보다 얼마나 어두운지
  const r = BLUR * ew;
  const dark: number[][] = [];
  for (let t = 0; t < T_N; t++) {
    const v: number[] = [];
    for (let s = 0; s < S_N; s++) {
      const [x, y] = at(t, s);
      v.push((brightAt(img, x, y) + brightAt(img, x + r, y) + brightAt(img, x - r, y) + brightAt(img, x, y + r) + brightAt(img, x, y - r)) / 5);
    }
    const sorted = [...v].sort((a, b) => a - b);
    const skin = Math.max((sorted[S_N / 2 - 1] + sorted[S_N / 2]) / 2, 1);
    dark.push(v.map(b => Math.max(1 - b / skin, 0)));
  }

  // 가장 어두운 매끈한 길 찾기 (위로 벗어난 칸은 덜 어두운 것으로 친다)
  const gain = dark.map(row => row.map((d, s) => d - Math.max(-(S_FROM + s * S_STEP), 0) * UP_COST));
  let score = gain[0].map((d, s) => d - Math.abs(S_FROM + s * S_STEP) * START_COST);
  const from: number[][] = [[]];
  for (let t = 1; t < T_N; t++) {
    const next: number[] = [], prev: number[] = [];
    for (let s = 0; s < S_N; s++) {
      let best = -Infinity, arg = s;
      for (let q = Math.max(0, s - MOVE_MAX); q <= Math.min(S_N - 1, s + MOVE_MAX); q++) {
        const z = score[q] - MOVE_COST * Math.abs(q - s);
        if (z > best) { best = z; arg = q; }
      }
      next.push(best + gain[t][s]);
      prev.push(arg);
    }
    score = next;
    from.push(prev);
  }
  const path = new Array<number>(T_N);
  path[T_N - 1] = score.indexOf(Math.max(...score));
  for (let t = T_N - 1; t > 0; t--) path[t - 1] = from[t][path[t]];

  let last = 0;
  for (let t = 0; t < T_N; t++) {
    if (dark[t][path[t]] >= DARK) last = t;
    else if (t - last > GAP_MAX) break;
  }
  return at(last, path[last]);
}

/** 눈꼬리 — 두 눈의 평균. 3° 미만 내려간 눈(W) · 3~10° 보통(N) · 10° 초과 올라간 눈(C) */
export function eyetail(input: MeasureInput): MeasureResult | null {
  const { landmarks: lm, image } = input;
  const { width: w, height: h } = image;
  const p = (i: number): P => [lm[i].x * w, lm[i].y * h];
  const li = p(133), ri = p(362), lo = p(33), ro = p(263);
  if (dist(li, lo) <= 0 || dist(ri, ro) <= 0) return null;

  const le = visibleTailEnd(image, lo, li), re = visibleTailEnd(image, ro, ri);
  const la = deg(Math.atan2(li[1] - le[1], li[0] - le[0]));
  const ra = deg(Math.atan2(ri[1] - re[1], re[0] - ri[0]));
  const slope = (la + ra) / 2; // 두 눈을 평균하면 고개가 옆으로 기운 만큼은 서로 지워진다

  // 원장님 판정(12/27~28)과 비교해 정한 범위. 10° 초과 = 올라감은 얼굴기준표 그대로이고,
  // 진짜 눈꼬리 끝은 예전 점보다 아래라 각도가 작게 나와 내려감 경계를 0° → 3° 로 옮겼다.
  const grade: FormGrade = slope < 3 ? 'W' : slope <= 10 ? 'N' : 'C';

  return {
    name: '눈꼬리',
    grade,
    value: round(slope, 2),
    description: `눈꼬리 기울기 ${fmt(slope, 1)}° (L:${fmt(la, 1)}°, R:${fmt(ra, 1)}°) (${grade})`,
    measurement: {
      image_size: { width: w, height: h },
      shapes: [
        line(xy(le[0], li[1]), toPt(li), '왼쪽 수평 기준선', true),
        line(xy(re[0], ri[1]), toPt(ri), '오른쪽 수평 기준선', true),
        line(toPt(le), toPt(li), '왼쪽 눈꼬리→눈 앞머리'),
        line(toPt(re), toPt(ri), '오른쪽 눈꼬리→눈 앞머리'),
        dot(toPt(le), '왼쪽 눈꼬리 끝'),
        dot(toPt(re), '오른쪽 눈꼬리 끝'),
        dot(toPt(li), '왼쪽 눈 앞머리'),
        dot(toPt(ri), '오른쪽 눈 앞머리'),
        text(xy(le[0], Math.min(le[1], li[1]) - 10), `L:${fmt(la, 1)}°`, 18),
        text(xy(re[0], Math.min(re[1], ri[1]) - 10), `R:${fmt(ra, 1)}°`, 18),
      ],
    },
  };
}
