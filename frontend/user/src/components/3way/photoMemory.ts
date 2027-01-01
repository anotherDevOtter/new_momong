import { useState, type SetStateAction } from 'react';
import type { BodyMeasure, LineKey, Pt } from '@/lib/body-measure/poseMeasure';
import type { Facing, GirthKey, Girths, SideEnds, SideScan } from '@/lib/body-measure/sideMeasure';
import type { RatioEdits } from '@/lib/body-measure/bodyRatios';
import { EMPTY_TYPE_CHECK, type TypeCheck } from '@/lib/body-measure/typeLines';
import type { HeadLength } from '@/lib/body-measure/headLength';

/** 줄자로 잰 값을 적는 칸 */
export type TapeKey = 'head' | GirthKey;
export type TapeText = Partial<Record<TapeKey, string>>;

/** 분석하기 전에 사진을 넣어 두는 칸 */
export type PickKey = 'front' | 'side';

/** 사람이 옮긴 측정선 — 길이 선은 사진 픽셀 y, 둘레 선은 바닥에서 키의 몇 배 높이, 어깨는 양 끝 자리, ends 는 옆모습 둘레 선의 양 끝 x, ratio 는 비율 선(사진 픽셀) */
export interface LineEdits { lines: Partial<Record<LineKey, number>>; girths: Partial<Record<GirthKey, number>>; shoulder?: [Pt, Pt]; ends?: Partial<Record<Facing, SideEnds>>; ratio?: RatioEdits }

type Status = 'idle' | 'loading' | 'done' | 'fail';

/** '사진으로 몸 길이 보기' 에 넣은 사진과 결과 */
export interface PhotoValues {
  open: boolean;
  heightText: string;
  status: Status;
  photo: HTMLCanvasElement | null;
  result: BodyMeasure | null;
  usedHeight: number;
  /** 얼굴 길이 — 얼굴을 못 찾으면 null */
  head: HeadLength | null;
  /** 직접 고쳐 적은 치수. 사진 값보다 먼저 쓴다 */
  tape: TapeText;
  sideStatus: Status;
  /** 왼쪽·오른쪽 옆모습 — 같은 쪽을 다시 고르면 바뀐다 */
  sides: Partial<Record<Facing, { photo: HTMLCanvasElement; scan: SideScan; girths: Girths; top: number; bottom: number }>>;
  edits: LineEdits;
  /** 골격 타입 추천 — 사람이 맞춘 목·허리·엉덩이 선과 눈으로 고른 것 */
  typeCheck: TypeCheck;
  /** 넣어 두고 아직 분석하지 않은 사진 */
  picks: Partial<Record<PickKey, HTMLCanvasElement>>;
}

const EMPTY: PhotoValues = {
  open: false, heightText: '', status: 'idle', photo: null, result: null, usedHeight: 0, head: null, tape: {},
  sideStatus: 'idle', sides: {}, edits: { lines: {}, girths: {} }, typeCheck: EMPTY_TYPE_CHECK, picks: {},
};

export interface PhotoMemory {
  values: PhotoValues;
  setter: <K extends keyof PhotoValues>(key: K) => (next: SetStateAction<PhotoValues[K]>) => void;
}

/**
 * 상담 화면(page)이 들고 있어 다음·이전으로 단계를 옮겨도 사진과 결과가 남는다.
 * 메모리에만 두고 저장·전송하지 않는다 — 새로고침하거나 상담을 나가면 사라진다.
 * 고객별로 나눠 두어 다른 고객 화면에 앞 고객 사진이 나오지 않는다(분석이 늦게 끝나도 원래 고객 칸에 들어간다).
 */
export function usePhotoMemory(customerId: string | null): PhotoMemory {
  const owner = customerId ?? '';
  const [all, setAll] = useState<Record<string, PhotoValues>>({});
  return {
    values: all[owner] ?? EMPTY,
    setter: (key) => (next) => setAll((prev) => {
      const cur = prev[owner] ?? EMPTY;
      const value = typeof next === 'function' ? next(cur[key]) : next;
      return { ...prev, [owner]: { ...cur, [key]: value } };
    }),
  };
}
