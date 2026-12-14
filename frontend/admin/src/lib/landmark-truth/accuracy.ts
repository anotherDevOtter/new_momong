// 랜드마크 정확도 채점 — 관리자가 고친 '정답 점'과 MediaPipe 가 자동으로 찍은 점을 비교한다.
//
// 오차는 사진마다 '두 눈꼬리 사이 거리'(eye_out_l ~ eye_out_r)를 100 으로 놓은 비율(%)로 잰다.
// 사진 크기 · 얼굴 크기가 달라도 같은 잣대로 비교하려고.
//   예) 오차 3% = 두 눈꼬리 사이 거리의 3% 만큼 어긋남
//
// 치우침(bias) = 정답 − 자동 위치의 평균. 늘 같은 쪽으로 틀리면 치우침이 크고,
// 그 만큼 옮겨 주면(보정) 오차가 준다. 보정 효과는 '그 사진을 뺀 나머지로 구한 보정값'을
// 그 사진에 적용해 잰다 (자기 자신으로 맞추면 효과가 부풀려지므로).
//
// DOM · MediaPipe 를 모르는 순수 함수만 둔다.

import { STEPS, TRUTH_POINTS } from './points';

export type XY = [number, number];

export interface PhotoSample {
  name: string;
  width: number;
  height: number;
  /** 관리자가 정한 정답 (사진 크기 대비 0~1, null = 안 보이는 점) */
  truth: Record<string, XY | null>;
  /** MediaPipe 자동 위치 (같은 좌표계) */
  auto: Record<string, XY>;
}

/** 이 비율(%)보다 크게 어긋나면 '틀림'으로 센다 */
export const MISS_PCT = 5;
/** 보정을 추천하려면 사진이 이만큼은 있어야 한다 */
export const MIN_PHOTOS_FOR_FIX = 5;

export interface PointStat {
  id: string;
  /** 비교한 사진 수 */
  n: number;
  /** 평균 오차 (%) */
  meanErr: number;
  /** MISS_PCT 넘게 어긋난 사진 비율 (0~1) */
  missRate: number;
  /** 평균 치우침 (%) — x: + 오른쪽 / y: + 아래 (사진 기준) */
  bias: XY;
  /** 보정했을 때 예상 평균 오차 (%). 사진이 2장 미만이면 null */
  fixedErr: number | null;
  /** 보정 추천 여부 */
  recommend: boolean;
}

export interface StepStat {
  id: string;
  title: string;
  meanErr: number;
  n: number;
}

export interface PhotoStat {
  name: string;
  meanErr: number;
  worstPoint: string;
  worstErr: number;
}

export interface AccuracyReport {
  photos: number;
  /** 모든 점 · 모든 사진의 평균 오차 (%) */
  meanErr: number;
  /** 추천 보정을 모두 적용했을 때 예상 평균 오차 (%) */
  fixedMeanErr: number;
  missRate: number;
  points: PointStat[];
  steps: StepStat[];
  worstPhotos: PhotoStat[];
}

const sub = (a: XY, b: XY): XY => [a[0] - b[0], a[1] - b[1]];
const len = (v: XY) => Math.hypot(v[0], v[1]);
const mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);

/** 사진 한 장의 잣대 (픽셀) — 정답의 두 눈꼬리 거리, 없으면 자동 위치로 */
function scaleOf(s: PhotoSample): number | null {
  const px = (p: XY): XY => [p[0] * s.width, p[1] * s.height];
  const a = s.truth.eye_out_l ?? s.auto.eye_out_l;
  const b = s.truth.eye_out_r ?? s.auto.eye_out_r;
  if (!a || !b) return null;
  const d = len(sub(px(a), px(b)));
  return d > 1 ? d : null;
}

/** 점마다 (정답 − 자동) 을 잣대 대비 % 로. 정답이 없거나 안 보이는 점은 뺀다 */
export function offsetsOf(s: PhotoSample): Record<string, XY> {
  const scale = scaleOf(s);
  if (!scale) return {};
  const out: Record<string, XY> = {};
  for (const p of TRUTH_POINTS) {
    const t = s.truth[p.id];
    const a = s.auto[p.id];
    if (!t || !a) continue;
    out[p.id] = [((t[0] - a[0]) * s.width * 100) / scale, ((t[1] - a[1]) * s.height * 100) / scale];
  }
  return out;
}

export function buildAccuracyReport(samples: PhotoSample[]): AccuracyReport {
  const perPhoto = samples.map((s) => ({ name: s.name, off: offsetsOf(s) })).filter((p) => Object.keys(p.off).length);

  const points: PointStat[] = TRUTH_POINTS.map((p) => {
    const offs = perPhoto.map((ph) => ph.off[p.id]).filter((v): v is XY => !!v);
    const n = offs.length;
    const errs = offs.map(len);
    const sum: XY = offs.reduce<XY>((s, v) => [s[0] + v[0], s[1] + v[1]], [0, 0]);
    const bias: XY = n ? [sum[0] / n, sum[1] / n] : [0, 0];
    // 그 사진을 뺀 나머지 평균으로 보정했을 때의 오차
    const fixedErr =
      n >= 2 ? mean(offs.map((v) => len(sub(v, [(sum[0] - v[0]) / (n - 1), (sum[1] - v[1]) / (n - 1)])))) : null;
    const meanErr = mean(errs);
    const recommend =
      n >= MIN_PHOTOS_FOR_FIX && fixedErr !== null && fixedErr < meanErr * 0.8 && meanErr - fixedErr >= 0.5;
    return {
      id: p.id,
      n,
      meanErr,
      missRate: n ? errs.filter((e) => e > MISS_PCT).length / n : 0,
      bias,
      fixedErr,
      recommend,
    };
  });

  const byId = new Map(points.map((p) => [p.id, p]));
  const steps: StepStat[] = STEPS.map((st) => {
    const ps = st.points.map((id) => byId.get(id)).filter((p): p is PointStat => !!p && p.n > 0);
    const n = ps.reduce((s, p) => s + p.n, 0);
    return { id: st.id, title: st.title, n, meanErr: n ? ps.reduce((s, p) => s + p.meanErr * p.n, 0) / n : 0 };
  });

  const allErrs: number[] = [];
  const allFixed: number[] = [];
  const photoStats: PhotoStat[] = perPhoto.map((ph) => {
    let worstPoint = '';
    let worstErr = -1;
    const errs: number[] = [];
    for (const [id, v] of Object.entries(ph.off)) {
      const e = len(v);
      errs.push(e);
      allErrs.push(e);
      const st = byId.get(id);
      // 추천된 점만 (그 사진을 뺀) 보정값을 적용한다
      if (st?.recommend) {
        const n = st.n;
        const loo: XY = [(st.bias[0] * n - v[0]) / (n - 1), (st.bias[1] * n - v[1]) / (n - 1)];
        allFixed.push(len(sub(v, loo)));
      } else allFixed.push(e);
      if (e > worstErr) {
        worstErr = e;
        worstPoint = id;
      }
    }
    return { name: ph.name, meanErr: mean(errs), worstPoint, worstErr };
  });

  return {
    photos: perPhoto.length,
    meanErr: mean(allErrs),
    fixedMeanErr: mean(allFixed),
    missRate: allErrs.length ? allErrs.filter((e) => e > MISS_PCT).length / allErrs.length : 0,
    points,
    steps,
    worstPhotos: [...photoStats].sort((a, b) => b.meanErr - a.meanErr).slice(0, 5),
  };
}

/** 개발팀에 넘길 보정값 — 추천된 점만. 단위: 두 눈꼬리 거리 대비 % (x + 오른쪽, y + 아래) */
export function correctionJson(report: AccuracyReport, generatedAt = new Date()) {
  const mpById = new Map(TRUTH_POINTS.map((p) => [p.id, p.mp]));
  const round = (v: number) => Math.round(v * 100) / 100;
  return {
    generatedAt: generatedAt.toISOString(),
    photos: report.photos,
    unit: 'percent of outer eye-corner distance (x: +right, y: +down, image axes)',
    note: '정답 − MediaPipe 평균. 측정에 적용하려면 해당 MediaPipe 점에 (dx, dy) × 눈꼬리 거리 / 100 을 더한다.',
    points: Object.fromEntries(
      report.points
        .filter((p) => p.recommend)
        .map((p) => [
          p.id,
          {
            mediapipe: mpById.get(p.id) ?? null,
            dx: round(p.bias[0]),
            dy: round(p.bias[1]),
            photos: p.n,
            errorBefore: round(p.meanErr),
            errorAfter: round(p.fixedErr ?? p.meanErr),
          },
        ]),
    ),
  };
}
