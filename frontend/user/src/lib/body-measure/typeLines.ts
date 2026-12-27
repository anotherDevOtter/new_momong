/**
 * 여자 골격 타입 추천 — 사람이 사진에 맞춘 목·허리·엉덩이 선으로 가까운 타입을 센다. (2026-12-26)
 *
 * 선은 자동으로 찾지 않는다. AI Hub 여자 54명(원장님이 직접 타입을 고름)으로 해 보니 자동으로 찾은 자리는
 * 허리·엉덩이가 타입끼리 차이가 없었다. 그래서 대략의 자리에 놓아 주고, 사람이 맞춘 선만 추천에 쓴다.
 *
 * 경계 숫자는 원장님이 선을 그려 준 세 사람(타입마다 한 명)의 가운데 값이라 임시 기준이다. 키를 100으로 본 값:
 *   허리 길이      스트레이트 9.7 · 내추럴 10.1 · 웨이브 10.8
 *   엉덩이 가운데  스트레이트 50.5 · 내추럴 48.4 · 웨이브 45.8
 * 목은 턱 높이에서 목이 끝나는 높이까지다. 54명에서 코·입 점으로 어림한 턱으로 재면 평균 스트레이트 2.3 ·
 * 웨이브 3.4 · 내추럴 3.6 이고 3.3 에서 가장 잘 나뉘었다(머리카락 끝부터 재면 2.6 · 3.1 · 3.1 로 덜 나뉜다).
 */

import type { BodyType } from '@/components/new/bodyTypeData';

export type TypeLineKey = 'neck' | 'waist' | 'pelvis';
/** 위 선 · 아래 선 — 바닥에서 키의 몇 배 높이 */
export type LinePair = [number, number];

export interface TypeCheck {
  /** 사람이 옮긴 선. 없는 항목은 처음 자리 */
  lines: Partial<Record<TypeLineKey, LinePair>>;
  /** 옮겼거나 '이대로 맞아요'를 누른 선 — neck0(위) · neck1(아래). 위아래를 다 맞춘 항목만 추천에 쓴다 */
  moved: string[];
  /** 눈으로 보아 도드라진 뼈 */
  bones: string[];
  /** 승마살 */
  saddle: boolean;
}
export const EMPTY_TYPE_CHECK: TypeCheck = { lines: {}, moved: [], bones: [], saddle: false };

/** 처음 놓아 주는 자리 — 사람이 직접 맞춰 준 자리의 평균(목 4명 · 허리와 엉덩이 3명) */
export const LINE_START: Record<TypeLineKey, LinePair> = { neck: [0.861, 0.828], waist: [0.637, 0.535], pelvis: [0.546, 0.417] };

export const BONES = ['쇄골', '어깨뼈', '손목', '무릎', '발목'];
/** 뼈가 이만큼 도드라지면 내추럴로 센다 — 저희가 정한 값 */
export const MANY_BONES = 3;

/**
 * 가슴 선 높이의 앞뒤 두께가 키의 이만큼(%) 이상이면 도톰한 몸통.
 * 위 54명에서 스트레이트는 17명 중 14명, 나머지는 37명 중 12명이 넘었다.
 */
export const THICK_BODY = 14.7;

/** 위아래 선을 다 맞춘 항목의 자리. 아직이면 null */
export const settledLine = (check: TypeCheck, key: TypeLineKey): LinePair | null =>
  check.moved.includes(`${key}0`) && check.moved.includes(`${key}1`) ? check.lines[key] ?? LINE_START[key] : null;

export interface LineReading { types: BodyType[]; word: string }

/** 맞춘 선이 가리키는 타입. 긴 목은 웨이브와 내추럴이 비슷해(54명 평균 3.4 · 3.6) 둘 다로 본다 */
export function readLine(key: TypeLineKey, [top, bottom]: LinePair): LineReading {
  if (key === 'neck') {
    return (top - bottom) * 100 < 3.3 ? { types: ['straight'], word: '짧은 편' } : { types: ['wave', 'natural'], word: '긴 편' };
  }
  if (key === 'waist') {
    const len = (top - bottom) * 100;
    if (len < 9.9) return { types: ['straight'], word: '짧은 편' };
    return len >= 10.45 ? { types: ['wave'], word: '긴 편' } : { types: ['natural'], word: '보통' };
  }
  const mid = ((top + bottom) / 2) * 100;
  if (mid >= 49.45) return { types: ['straight'], word: '위쪽' };
  return mid < 47.1 ? { types: ['wave'], word: '아래쪽' } : { types: ['natural'], word: '중간' };
}

/** 세 선을 모두 맞춰야 추천한다. 점수가 같으면 여러 타입을 돌려준다. thickness — 키의 % */
export function recommendType(check: TypeCheck, thickness: number | null): { top: BodyType[]; score: Record<BodyType, number> } | null {
  const neck = settledLine(check, 'neck'), waist = settledLine(check, 'waist'), pelvis = settledLine(check, 'pelvis');
  if (!neck || !waist || !pelvis) return null;
  const score: Record<BodyType, number> = { straight: 0, wave: 0, natural: 0 };
  for (const r of [readLine('neck', neck), readLine('waist', waist), readLine('pelvis', pelvis)]) {
    for (const t of r.types) score[t] += 1 / r.types.length;
  }
  if (thickness !== null && thickness >= THICK_BODY) score.straight += 1;
  if (check.bones.length >= MANY_BONES) score.natural += 1;
  if (check.saddle) score.wave += 1;
  const max = Math.max(...Object.values(score));
  return { top: (Object.keys(score) as BodyType[]).filter((t) => score[t] === max), score };
}
