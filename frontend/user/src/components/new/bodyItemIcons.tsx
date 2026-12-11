// 리포트 ITEM 칸 — 아이템 이름을 보고 고른 단순한 옷 선 그림.
// 이름에 든 낱말(자켓·크롭·와이드 …)로 모양을 고르고, 못 고르면 옷걸이를 그린다.
// 선 굵기·색은 GarmentIcon(bodyTypeVisuals)과 맞춘다.
import React from 'react';

type Shape = { d: string; extra?: React.ReactNode };

const TEE = 'M16 8 L10 11 L6 18 L11 21 L14 18 L14 40 L34 40 L34 18 L37 21 L42 18 L38 11 L32 8 Q24 13 16 8 Z';
const LONG = 'M17 8 L11 10 L5 34 L10 35 L14 20 L14 41 L34 41 L34 20 L38 35 L43 34 L37 10 L31 8 Q24 12 17 8 Z';
const JACKET = 'M17 7 L10 10 L6 38 L11 39 L14 20 L14 42 L34 42 L34 20 L37 39 L42 38 L38 10 L31 7 L24 26 Z';
const SKIRT_A = 'M16 8 L32 8 L40 40 L8 40 Z';

const SHAPES: Record<string, Shape> = {
  tee: { d: TEE },
  vneck: { d: 'M16 8 L10 11 L6 18 L11 21 L14 18 L14 40 L34 40 L34 18 L37 21 L42 18 L38 11 L32 8 L24 19 Z' },
  turtle: { d: TEE, extra: <path d="M19 9 L19 4 L29 4 L29 9" /> },
  crop: { d: 'M16 10 L10 13 L6 20 L11 23 L14 20 L14 29 L34 29 L34 20 L37 23 L42 20 L38 13 L32 10 Q24 15 16 10 Z', extra: <path d="M14 36 L34 36" strokeDasharray="2 3" /> },
  tunic: { d: 'M16 6 L10 9 L6 16 L11 19 L14 16 L14 45 L34 45 L34 16 L37 19 L42 16 L38 9 L32 6 Q24 11 16 6 Z' },
  oversize: { d: 'M14 9 L5 13 L2 25 L9 27 L11 22 L10 41 L38 41 L37 22 L39 27 L46 25 L43 13 L34 9 Q24 14 14 9 Z' },
  longsleeve: { d: LONG },
  raglan: { d: LONG, extra: <path d="M19 9 L14 21 M29 9 L34 21" /> },
  shirt: { d: 'M17 8 L11 10 L5 34 L10 35 L14 20 L14 42 L34 42 L34 20 L38 35 L43 34 L37 10 L31 8 Z', extra: <path d="M17 8 L21 14 L24 10 L27 14 L31 8 M24 10 L24 42" /> },
  knit: { d: LONG, extra: <path d="M14 37 L34 37 M24 13 Q21 17 24 21 Q27 25 24 29 Q21 33 24 37" /> },
  hoodie: { d: LONG, extra: <path d="M18 9 Q18 2 24 2 Q30 2 30 9 M18 31 L30 31 L32 37 L16 37 Z" /> },
  layered: { d: TEE, extra: <path d="M15 40 L15 44 L33 44 L33 40" /> },
  puff: { d: 'M16 10 Q5 7 6 17 Q7 23 14 20 L14 40 L34 40 L34 20 Q41 23 42 17 Q43 7 32 10 Q24 14 16 10 Z' },
  offshoulder: { d: 'M7 15 Q24 20 41 15 L39 24 L34 22 L34 40 L14 40 L14 22 L9 24 Z' },
  halter: { d: 'M21 6 L15 19 L14 40 L34 40 L33 19 L27 6 Z', extra: <path d="M21 6 Q24 3 27 6" /> },
  peplum: { d: 'M17 8 L14 10 L15 25 L9 34 L39 34 L33 25 L34 10 L31 8 Q24 12 17 8 Z', extra: <path d="M15 25 L33 25" /> },
  jacket: { d: JACKET, extra: <><path d="M17 7 L20 18 L24 26 M31 7 L28 18 L24 26" /><circle cx="24" cy="31" r="0.9" /><circle cx="24" cy="36" r="0.9" /></> },
  double: { d: JACKET, extra: <><path d="M17 7 L20 18 L24 26 M31 7 L28 18 L24 26" /><circle cx="21" cy="30" r="0.9" /><circle cx="27" cy="30" r="0.9" /><circle cx="21" cy="36" r="0.9" /><circle cx="27" cy="36" r="0.9" /></> },
  coat: { d: 'M17 4 L10 7 L6 34 L11 35 L14 18 L13 46 L35 46 L34 18 L37 35 L42 34 L38 7 L31 4 L24 22 Z', extra: <path d="M17 4 L20 14 L24 22 M31 4 L28 14 L24 22 M24 22 L24 46" /> },
  dress: { d: 'M18 6 Q24 12 30 6 L30 10 L33 14 L32 24 L34 44 L14 44 L16 24 L15 14 L18 10 Z' },
  adress: { d: 'M18 6 Q24 12 30 6 L30 10 L33 14 L32 22 L40 42 L8 42 L16 22 L15 14 L18 10 Z', extra: <path d="M16 22 L32 22" /> },
  tent: { d: 'M18 6 Q24 11 30 6 L32 10 L42 42 L6 42 L16 10 Z' },
  belt: { d: 'M18 6 Q24 12 30 6 L30 10 L33 14 L32 22 L38 42 L10 42 L16 22 L15 14 L18 10 Z', extra: <><path d="M15 21 L33 21 L33 25 L15 25 Z" /><path d="M22 21 L22 25 L26 25 L26 21" /></> },
  twopiece: { d: 'M17 6 Q24 10 31 6 L35 9 L33 13 L32 21 L16 21 L15 13 L13 9 Z', extra: <path d="M16 25 L32 25 L35 44 L13 44 Z" /> },
  pencil: { d: 'M14 8 L34 8 L35 40 L13 40 Z', extra: <path d="M14 12 L34 12 M24 40 L24 34" /> },
  askirt: { d: SKIRT_A, extra: <path d="M15 12 L33 12" /> },
  pleats: { d: SKIRT_A, extra: <path d="M15 12 L33 12 M20 12 L14 40 M24 12 L24 40 M28 12 L34 40" /> },
  maxi: { d: 'M17 4 L31 4 L38 46 L10 46 Z', extra: <path d="M16 8 L32 8" /> },
  shorts: { d: 'M12 10 L36 10 L38 30 L27 30 L24 20 L21 30 L10 30 Z', extra: <path d="M12 14 L36 14" /> },
  wide: { d: 'M14 6 L34 6 L40 44 L27 44 L24 18 L21 44 L8 44 Z', extra: <path d="M14 10 L34 10 M19 10 L18 20 M29 10 L30 20" /> },
  straight: { d: 'M15 6 L33 6 L33 44 L26 44 L24 18 L22 44 L15 44 Z', extra: <path d="M15 10 L33 10" /> },
  slim: { d: 'M16 6 L32 6 L31 44 L26 44 L24 18 L22 44 L17 44 Z', extra: <path d="M16 10 L32 10" /> },
  bootcut: { d: 'M16 6 L32 6 L31 32 L33 44 L26 44 L25 32 L24 18 L23 32 L22 44 L15 44 L17 32 Z', extra: <path d="M16 10 L32 10" /> },
  cargo: { d: 'M15 6 L33 6 L33 44 L26 44 L24 18 L22 44 L15 44 Z', extra: <path d="M15 10 L33 10 M16 24 L21 24 L21 31 L16 31 Z M27 24 L32 24 L32 31 L27 31 Z" /> },
  highwaist: { d: 'M15 4 L33 4 L38 44 L27 44 L24 20 L21 44 L10 44 Z', extra: <path d="M15 12 L33 12" /> },
  lowrise: { d: 'M15 12 L33 12 L38 44 L27 44 L24 24 L21 44 L10 44 Z', extra: <path d="M15 6 L33 6" strokeDasharray="2 3" /> },
  hanger: { d: 'M24 16 L6 30 L42 30 Z', extra: <path d="M21 11 Q21 7 24 7 Q27 7 27 10 Q27 13 24 14 L24 16" /> },
};

// 앞에서부터 처음 맞는 낱말로 모양을 고른다 (순서가 중요: '티셔츠' ≠ '셔츠').
const RULES: [RegExp, string][] = [
  [/투피스/, 'twopiece'],
  [/코트/, 'coat'],
  [/후드/, 'hoodie'],
  [/더블/, 'double'],
  [/자켓|블루종|블레이저/, 'jacket'],
  [/오프숄더|노출/, 'offshoulder'],
  [/홀터/, 'halter'],
  [/퍼프|어깨 볼륨/, 'puff'],
  [/래글런/, 'raglan'],
  [/페플럼/, 'peplum'],
  [/텐트/, 'tent'],
  [/A라인 원피스/, 'adress'],
  [/원피스/, 'dress'],
  [/크롭/, 'crop'],
  [/박시|오버/, 'oversize'],
  [/(^|[^티])셔츠/, 'shirt'],
  [/레이어드/, 'layered'],
  [/로우게이지/, 'knit'],
  [/터틀|목선/, 'turtle'],
  [/파인|하트넥/, 'vneck'],
  [/숏팬츠/, 'shorts'],
  [/카고/, 'cargo'],
  [/부츠컷/, 'bootcut'],
  [/스키니|슬림|하체/, 'slim'],
  [/와이드/, 'wide'],
  [/H팬츠/, 'straight'],
  [/맥시/, 'maxi'],
  [/플리츠|게더|티어드/, 'pleats'],
  [/펜슬|H라인|H스커트/, 'pencil'],
  [/스커트/, 'askirt'],
  [/하이웨스트|하이웨이스트/, 'highwaist'],
  [/로우라이즈/, 'lowrise'],
  [/잡아주는 기장/, 'tee'],
  [/허리|벨트/, 'belt'],
  [/소매/, 'longsleeve'],
  [/긴 상의/, 'tunic'],
  // 남자 아이템 — 바지·니트·가디건
  [/슬랙스|팬츠|데님|하의/, 'straight'],
  [/니트|가디건/, 'knit'],
  [/티|웨이스트|상의|기장/, 'tee'],
  [/핏한 옷|딱 맞는 옷/, 'slim'],
  [/핏한|딱 맞는/, 'dress'],
];

export function itemShape(name: string): string {
  return RULES.find(([re]) => re.test(name))?.[1] ?? 'hanger';
}

export function ItemIcon({ name, size = 44, color = '#111111' }: { name: string; size?: number; color?: string }) {
  const s = SHAPES[itemShape(name)];
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="#FFFFFF" stroke={color} strokeWidth={1.4} strokeLinejoin="round" strokeLinecap="round" aria-hidden style={{ display: 'block' }}>
      <path d={s.d} />
      <g fill="none">{s.extra}</g>
    </svg>
  );
}
