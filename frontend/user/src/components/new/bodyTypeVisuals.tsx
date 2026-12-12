'use client';

// 체형 진단 시각자료 — 기본은 SVG 로 직접 그린다. 타입·실루엣·소재는
// public/new/body/ 에 이미지가 있으면 그걸 쓴다 (bodyAssets.tsx).
// 이미지 파일을 쓰지 않는 이유: 흑백 라인 톤을 화면·리포트·PDF 에서 똑같이 유지하고,
// html2canvas(PDF) 가 필터 없이도 그대로 찍을 수 있게. 그래서 feTurbulence 같은 필터는 쓰지 않는다.

import React, { useId } from 'react';
import type { BalanceKey, BodyType } from './bodyTypeData';
import type { SilhouetteId } from './bodyTypeGuide';
import { AssetImage, bodyAsset } from './bodyAssets';

const INK = '#111111';
const LINE = '#BBBBB6';
const SOFT = '#F2F2EE';

// ── 체형 실루엣 ─────────────────────────────────────────────────────

/** 오른쪽 반쪽 윤곽 [반폭, y] — 위(목)에서 아래(허벅지)로. 왼쪽은 좌우 대칭으로 만든다. */
const SHAPES: Record<BodyType, [number, number][]> = {
  // 넓고 곧은 어깨 · 입체적인 가슴 · 굴곡 적은 허리 · 매끈한 골반
  straight: [[7, 6], [7, 14], [30, 20], [35, 26], [31, 46], [28, 62], [25, 80], [28, 100], [29, 116], [26, 150]],
  // 좁고 경사진 어깨 · 잘록한 허리 · 둥근 골반
  wave: [[6, 6], [6, 15], [22, 22], [28, 30], [25, 46], [22, 62], [18, 78], [27, 100], [31, 114], [27, 150]],
  // 넓고 각진 어깨 · 굴곡 적은 박스형 · 긴 프레임
  natural: [[7.5, 6], [7.5, 13], [34, 17], [39, 22], [33, 44], [30, 62], [28, 80], [30, 100], [30, 116], [27, 150]],
};

/** 점들을 지나는 부드러운 곡선 (Catmull-Rom → 3차 베지어) */
function smooth(pts: [number, number][]): string {
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0]},${p2[1]}`;
  }
  return d;
}

const CX = 50;
function outline(type: BodyType): string {
  const half = SHAPES[type];
  const right = half.map(([w, y]) => [CX + w, y] as [number, number]);
  const left = [...half].reverse().map(([w, y]) => [CX - w, y] as [number, number]);
  // 오른쪽 위→아래, 밑단 가로질러, 왼쪽 아래→위
  return `${smooth(right)} L${left[0][0]},${left[0][1]} ${smooth(left).replace(/^M[^C]+/, '')} Z`;
}

/** 부위별 표시 위치 (실루엣 좌표계) */
const PART_Y: Record<BalanceKey, number> = {
  neck: 10, shoulder: 24, chest: 44, waist: 78, pelvis: 108, leg: 146, center: 0, hand: 100,
};

/** 몸 중심 — 체형마다 무게가 실리는 구간 */
const CENTER_BAND: Record<BodyType, [number, number]> = {
  straight: [22, 70], wave: [70, 120], natural: [16, 150],
};

function halfWidthAt(type: BodyType, y: number): number {
  const s = SHAPES[type];
  for (let i = 0; i < s.length - 1; i++) {
    const [w1, y1] = s[i];
    const [w2, y2] = s[i + 1];
    if (y >= y1 && y <= y2) return w1 + ((w2 - w1) * (y - y1)) / (y2 - y1);
  }
  return s[s.length - 1][0];
}

/**
 * 토르소 실루엣. highlight 를 주면 그 부위에 굵은 가로선을 긋는다.
 * center 는 해당 체형의 몸 중심 구간을 옅게 칠한다.
 */
export function BodySilhouette({
  type, highlight, size = 80, inverted = false, centerOf,
}: {
  type: BodyType;
  highlight?: BalanceKey;
  /** 세로 길이(px) */
  size?: number;
  /** 검정 배경 위에 그릴 때 */
  inverted?: boolean;
  /** highlight='center' 일 때 칠할 구간의 기준 체형 (없으면 type) */
  centerOf?: BodyType;
}) {
  const clip = useId();
  const stroke = inverted ? '#FFFFFF' : highlight ? LINE : INK;
  const accent = inverted ? '#FFFFFF' : INK;
  const d = outline(type);
  const w = (size * 100) / 156;
  return (
    <svg width={w} height={size} viewBox="0 0 100 156" aria-hidden style={{ display: 'block', flexShrink: 0 }}>
      <defs>
        <clipPath id={clip}><path d={d} /></clipPath>
      </defs>
      {highlight === 'center' && (() => {
        const [a, b] = CENTER_BAND[centerOf ?? type];
        return <rect x={0} y={a} width={100} height={b - a} fill={inverted ? 'rgba(255,255,255,0.25)' : '#DADAD5'} clipPath={`url(#${clip})`} />;
      })()}
      <path d={d} fill="none" stroke={stroke} strokeWidth={highlight ? 2.2 : 1.6} strokeLinejoin="round" />
      {highlight && highlight !== 'center' && (() => {
        const y = PART_Y[highlight];
        const hw = halfWidthAt(type, y) + 6;
        return <line x1={CX - hw} x2={CX + hw} y1={y} y2={y} stroke={accent} strokeWidth={5} strokeLinecap="round" />;
      })()}
    </svg>
  );
}

// ── 밸런스 체크 — 보기 글 그대로 그린 그림 ─────────────────────────────
// 몸 전체에 줄만 긋던 방식은 '입체적/평평함' 같은 글이 그림에 안 보였다.
// 그래서 부위마다 그 부위만 크게 잘라, 보기 글이 말하는 차이를 그대로 그린다.
// 왼쪽 반쪽만 그리고 좌우 대칭으로 뒤집는다. 검정 = 보는 곳, 회색 = 기준선.

const MIRROR = 'translate(100,0) scale(-1,1)';

function Sym({ d, stroke = INK, width = 2.4 }: { d: string; stroke?: string; width?: number }) {
  const p = { d, fill: 'none', stroke, strokeWidth: width, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return <><path {...p} /><path {...p} transform={MIRROR} /></>;
}

const GUIDE = (y: number) => <line x1={6} x2={94} y1={y} y2={y} stroke={LINE} strokeWidth={1} strokeDasharray="3 3" />;
const CROTCH = <path d="M42 92 L50 80 L58 92" fill="none" stroke={LINE} strokeWidth={1.4} />;

/** 목 — chin: 턱 아래 높이, base: 목이 어깨와 만나는 높이, half: 목 반폭 */
function Neck({ chin, base, half }: { chin: number; base: number; half: number }) {
  const x = 50 - half;
  return <>
    <ellipse cx={50} cy={chin - 15} rx={15} ry={18} fill="none" stroke={LINE} strokeWidth={1.6} />
    <Sym stroke={LINE} width={1.6} d={`M${x} ${base} Q${x} ${base + 6} ${x - 10} ${base + 8} L14 ${base + 12} Q8 ${base + 14} 8 ${base + 24}`} />
    <Sym d={`M${x} ${chin - 1} L${x} ${base}`} width={2.6} />
  </>;
}

/** 가슴 옆모습 — at: 가슴 높이, depth: 앞으로 나온 정도 */
function ChestSide({ at, depth }: { at: number; depth: number }) {
  const x = 56;
  return <>
    {GUIDE(at)}
    <path d="M36 6 Q33 50 37 94" fill="none" stroke={LINE} strokeWidth={1.8} strokeLinecap="round" />
    <path d={`M${x} 6 C${x} ${at - 18} ${x + depth} ${at - 14} ${x + depth} ${at} C${x + depth} ${at + 14} ${x} ${at + 18} ${x} 94`} fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
  </>;
}

/** 허리 길이 — 갈비뼈 아래(y=18)부터 골반 위(hip)까지 */
function WaistLength({ hip }: { hip: number }) {
  const top = 18;
  return <>
    {GUIDE(top)}{GUIDE(hip)}
    <path d={`M30 4 L30 ${top} Q36 ${(top + hip) / 2} 30 ${hip} Q26 ${hip + 8} 27 96`} fill="none" stroke={LINE} strokeWidth={1.6} transform={MIRROR} />
    <path d={`M30 4 L30 ${top} Q36 ${(top + hip) / 2} 30 ${hip} Q26 ${hip + 8} 27 96`} fill="none" stroke={LINE} strokeWidth={1.6} />
    <path d={`M84 ${top} L90 ${top} L90 ${hip} L84 ${hip}`} fill="none" stroke={INK} strokeWidth={2.6} strokeLinejoin="round" />
  </>;
}

/** 손(hand)은 남자 밸런스에만 있고 사진만 쓴다 — 선 그림 없음 */
const BALANCE_ART: Record<Exclude<BalanceKey, 'center' | 'hand'>, Record<BodyType, React.ReactNode>> = {
  // 목 — 정면. 회색 = 머리·어깨, 검정 = 목 (길이·굵기)
  neck: {
    straight: <Neck chin={40} base={58} half={10} />, // 다소 짧음
    wave: <Neck chin={22} base={64} half={6} />,      // 길고 가는 편
    natural: <Neck chin={20} base={64} half={9} />,   // 길다
  },
  // 어깨 — 정면. 회색 점선 = 수평 기준 (예전 상담 기록 표시용)
  shoulder: {
    straight: <>{GUIDE(40)}<Sym d="M44 16 L44 34 Q44 40 36 40 L22 40 Q13 40 13 50 L13 88" /></>, // 넓고 직선형
    wave: <>{GUIDE(40)}<Sym d="M45 16 L45 32 Q44 38 37 44 L31 50 Q27 55 27 62 L27 88" /></>,       // 좁거나 경사형
    natural: <>{GUIDE(40)}<Sym d="M44 16 L44 38 L9 40 L9 88" /></>,                                 // 넓고 각짐
  },
  // 가슴 — 옆모습. 점선 = 가슴 높이, 앞으로 나온 정도 = 입체감
  chest: {
    straight: <ChestSide at={30} depth={16} />, // 위, 입체적
    wave: <ChestSide at={62} depth={5} />,      // 아래, 평평함
    natural: <ChestSide at={46} depth={5} />,   // 중간, 평평함
  },
  // 허리 — 정면. 위 점선 = 갈비뼈 아래, 아래 점선 = 골반 위. 그 사이(허리 길이)를 오른쪽 괄호로
  waist: {
    straight: <WaistLength hip={50} />, // 짧음
    wave: <WaistLength hip={82} />,     // 긺
    natural: <WaistLength hip={66} />,  // 보통
  },
  // 골반 — 정면, 허리~허벅지
  pelvis: {
    straight: <>{CROTCH}<Sym d="M36 10 Q28 30 28 52 L28 92" /></>,          // 직선형, 매끈
    wave: <>{CROTCH}<Sym d="M37 10 C18 32 16 64 29 92" /></>,               // 둥근형
    natural: <>{CROTCH}<Sym d="M36 10 L31 34 L23 39 L28 46 L28 92" /></>,   // 직선형, 뼈 돌출
  },
  // 다리 — 정면. 회색 점선 = 다리 시작
  leg: {
    // 곧고 탄탄
    straight: <>{GUIDE(18)}<Sym width={2.2} d="M28 18 C27 34 30 48 31 56 C29 70 32 84 35 94 L43 94 C44 84 46 70 45 56 C46 46 48 32 48 18" /></>,
    // 가늘고 부드러움
    wave: <>{GUIDE(18)}<Sym width={2.2} d="M34 18 C32 34 36 50 37 58 C35 72 38 86 40 94 L44 94 C45 86 47 72 46 58 C47 48 48 32 48 18" /></>,
    // 길고 단단함: 더 길고, 무릎 마디가 각짐
    natural: <>{GUIDE(4)}<Sym width={2.2} d="M28 4 L31 50 L29 55 L32 60 L35 96 L43 96 L45 60 L47 55 L45 50 L48 4" /></>,
  },
};

/** 밸런스 체크 보기 그림 — 보기 글(BALANCE_ITEMS options)이 말하는 모양 그대로. */
export function BalanceIcon({ part, type, size = 64, male = false }: { part: BalanceKey; type: BodyType; size?: number; male?: boolean }) {
  // 사진(3D 모델에서 그 부위만 잘라낸 것)이 있으면 사진, 없으면 아래 선 그림.
  // 가슴은 옆모습, 나머지는 앞모습에서 잘랐다. 몸 중심은 전신 + 회색 박스.
  return (
    <AssetImage src={(male ? bodyAsset.male : bodyAsset).balance(part, type)} alt="" width={size} height={size}>
      {part === 'center' ? (
        // 몸 중심은 같은 몸에서 무게가 실리는 구간만 다르게 칠한다
        <BodySilhouette type="straight" highlight="center" centerOf={type} size={size} />
      ) : part === 'hand' ? null : (
        <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden style={{ display: 'block', flexShrink: 0 }}>
          {BALANCE_ART[part][type]}
        </svg>
      )}
    </AssetImage>
  );
}

// ── 핏 흐름 ─────────────────────────────────────────────────────────

/** 핏 흐름 — 직선 / 곡선 / 루즈 를 세 줄로 */
export function FlowIcon({ type, size = 40 }: { type: BodyType; size?: number }) {
  const paths: Record<BodyType, string[]> = {
    straight: ['M12 6 L12 34', 'M20 6 L20 34', 'M28 6 L28 34'],
    wave: ['M12 6 C4 16 20 24 12 34', 'M20 6 C12 16 28 24 20 34', 'M28 6 C20 16 36 24 28 34'],
    natural: ['M14 6 C10 18 8 26 6 34', 'M20 6 L20 34', 'M26 6 C30 18 32 26 34 34'],
  };
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden style={{ display: 'block', flexShrink: 0 }}>
      {paths[type].map((p) => <path key={p} d={p} fill="none" stroke={INK} strokeWidth={1.6} strokeLinecap="round" />)}
    </svg>
  );
}

// ── 넥라인 ─────────────────────────────────────────────────────────

const NECK: Record<string, string> = {
  '브이': 'M4 10 L15 10 L20 24 L25 10 L36 10',
  '유': 'M4 10 L14 10 L14 17 Q20 27 26 17 L26 10 L36 10',
  '라운드': 'M4 10 L13 10 Q20 21 27 10 L36 10',
  '스퀘어': 'M4 10 L13 10 L13 19 L27 19 L27 10 L36 10',
  '보트': 'M4 13 L7 10 Q20 15 33 10 L36 13',
  '오프숄더': 'M4 17 Q20 22 36 17',
  // 남자용 핏 가이드
  '헨리넥': 'M4 10 L13 10 Q20 19 27 10 L36 10 M20 15 L20 28',
  '터틀넥': 'M4 14 L13 14 L13 4 L27 4 L27 14 L36 14',
  '오픈칼라': 'M4 10 L14 10 L20 24 L26 10 L36 10 M14 10 L10 20 L18 18 M26 10 L30 20 L22 18',
};

export function NecklineIcon({ name, size = 40 }: { name: string; size?: number }) {
  const d = NECK[name];
  if (!d) return null;
  return (
    <svg width={size} height={size * 0.8} viewBox="0 0 40 32" aria-hidden style={{ display: 'block' }}>
      {/* 몸판 */}
      <path d="M4 10 L4 30 M36 10 L36 30" stroke={LINE} strokeWidth={1.2} fill="none" />
      {name === '오프숄더' && <path d="M4 10 Q8 6 12 8 M36 10 Q32 6 28 8" stroke={LINE} strokeWidth={1.2} fill="none" strokeDasharray="2 2" />}
      <path d={d} stroke={INK} strokeWidth={1.8} fill="none" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

// ── 옷 실루엣 ─────────────────────────────────────────────────────

export type GarmentKind = 'top' | 'bottom' | 'dress' | 'sleeve' | 'outer';

const GARMENT: Partial<Record<GarmentKind, Record<BodyType, string>>> = {
  top: {
    // 직각 어깨 베이직 핏
    straight: 'M15 10 L25 8 Q30 12 35 8 L45 10 L53 24 L46 27 L44 21 L44 52 L16 52 L16 21 L14 27 L7 24 Z',
    // 허리 강조 곡선 흐름
    wave: 'M19 11 L25 8 Q30 13 35 8 L41 11 L49 23 L43 26 L40 20 Q37 34 42 50 L18 50 Q23 34 20 20 L17 26 L11 23 Z',
    // 오버핏 드롭숄더
    natural: 'M9 13 L24 8 Q30 12 36 8 L51 13 L58 36 L49 38 L46 27 L48 54 L12 54 L14 27 L11 38 L2 36 Z',
  },
  bottom: {
    // 일자 슬랙스
    straight: 'M18 6 L42 6 L44 54 L33 54 L30 20 L27 54 L16 54 Z',
    // 하이웨스트 플레어 스커트
    wave: 'M22 6 L38 6 L39 12 L52 50 Q30 55 8 50 L21 12 Z',
    // 와이드 팬츠
    natural: 'M17 6 L43 6 L53 54 L34 54 L30 22 L26 54 L7 54 Z',
  },
  dress: {
    // 심플 스트레이트 미디
    straight: 'M22 6 L27 6 Q30 10 33 6 L38 6 L41 18 L38 22 L40 54 L20 54 L22 22 L19 18 Z',
    // 허리라인 강조 플레어
    wave: 'M23 6 L27 6 Q30 10 33 6 L37 6 L39 17 L35 25 L50 52 Q30 57 10 52 L25 25 L21 17 Z',
    // 루즈핏 셔츠원피스
    natural: 'M15 7 L25 5 L30 11 L35 5 L45 7 L49 22 L46 54 L14 54 L11 22 Z',
  },
};

/** 남자 핏 가이드 그림 — 여자용과 다른 것만 (웨이브 상의·하의, 소매, 아우터) */
const MALE_GARMENT: Partial<Record<GarmentKind, Partial<Record<BodyType, string>>>> = {
  top: {
    // 웨이브: 짧은 기장 · 컴팩트 핏
    wave: 'M16 12 L25 9 Q30 13 35 9 L44 12 L51 22 L45 25 L42 20 L42 44 L18 44 L18 20 L15 25 L9 22 Z',
  },
  bottom: {
    // 웨이브: 하이웨이스트 턱 테이퍼드 팬츠
    wave: 'M19 6 L41 6 L42 16 L38 54 L32 54 L30 22 L28 54 L22 54 L18 16 Z',
  },
  sleeve: {
    // 기본핏 긴 소매
    straight: 'M14 10 L24 8 Q30 12 36 8 L46 10 L56 40 L49 42 L43 22 L43 54 L17 54 L17 22 L11 42 L4 40 Z',
    // 슬림한 소매 · 짧은 롤업
    wave: 'M18 10 L25 8 Q30 12 35 8 L42 10 L50 34 L45 36 L40 20 L40 52 L20 52 L20 20 L15 36 L10 34 Z',
    // 박시한 소매 · 롤업
    natural: 'M8 12 L24 8 Q30 12 36 8 L52 12 L58 34 L47 36 L45 26 L46 54 L14 54 L15 26 L13 36 L2 34 Z',
  },
  outer: {
    // 테일러드 자켓
    straight: 'M14 10 L24 7 L30 26 L36 7 L46 10 L48 54 L12 54 Z',
    // 짧은 블루종
    wave: 'M14 12 L24 8 L30 12 L36 8 L46 12 L52 30 L46 32 L44 24 L44 42 L16 42 L16 24 L14 32 L8 30 Z',
    // 롱코트
    natural: 'M12 8 L24 5 L30 20 L36 5 L48 8 L52 58 L8 58 Z',
  },
};

export function GarmentIcon({ kind, type, size = 44, male = false }: { kind: GarmentKind; type: BodyType; size?: number; male?: boolean }) {
  const d = (male && MALE_GARMENT[kind]?.[type]) || GARMENT[kind]?.[type];
  if (!d) return null;
  const m = male && !!MALE_GARMENT[kind]?.[type];
  return (
    <svg width={size} height={size} viewBox="0 0 60 60" aria-hidden style={{ display: 'block', flexShrink: 0 }}>
      <path d={d} fill="#FFFFFF" stroke={INK} strokeWidth={1.5} strokeLinejoin="round" />
      {kind === 'bottom' && type === 'wave' && <line x1={21} x2={39} y1={12} y2={12} stroke={INK} strokeWidth={1.2} />}
      {m && kind === 'bottom' && type === 'wave' && <path d="M25 13 L26 22 M35 13 L34 22" stroke={INK} strokeWidth={1} fill="none" />}
      {m && kind === 'sleeve' && type === 'wave' && <path d="M45 32 L50 30 M10 30 L15 32" stroke={INK} strokeWidth={1.2} fill="none" />}
      {m && kind === 'sleeve' && type === 'natural' && <path d="M46 31 L57 29 M3 29 L14 31" stroke={INK} strokeWidth={1.2} fill="none" />}
      {m && kind === 'outer' && type === 'straight' && <path d="M24 7 L22 20 L28 24 M36 7 L38 20 L32 24 M30 26 L30 54" stroke={INK} strokeWidth={1.1} fill="none" />}
      {m && kind === 'outer' && type === 'wave' && <path d="M30 12 L30 42 M16 38 L44 38" stroke={INK} strokeWidth={1.1} fill="none" />}
      {m && kind === 'outer' && type === 'natural' && <path d="M30 20 L30 58 M24 5 L21 18 L27 22 M36 5 L39 18 L33 22" stroke={INK} strokeWidth={1.1} fill="none" />}
      {kind === 'dress' && type === 'wave' && <line x1={25} x2={35} y1={25} y2={25} stroke={INK} strokeWidth={1.2} />}
      {kind === 'dress' && type === 'natural' && <line x1={30} x2={30} y1={11} y2={54} stroke={LINE} strokeWidth={1} strokeDasharray="2 2.5" />}
    </svg>
  );
}

// ── 소재 스와치 ─────────────────────────────────────────────────────

type Swatch = { bg: string; draw: (id: string) => React.ReactNode; fill: (id: string) => string };

/** 각 소재의 질감을 단순한 반복 패턴으로 */
const FABRIC: Record<string, Swatch> = {
  '캐시미어': {
    bg: '#CDBBA1',
    draw: (id) => (
      <pattern id={id} width={8} height={8} patternUnits="userSpaceOnUse">
        <path d="M1 3 q2 -1 3 1 M5 7 q2 -1 3 1" stroke="#E2D5C2" strokeWidth={0.8} fill="none" />
      </pattern>
    ),
    fill: (id) => `url(#${id})`,
  },
  '울': {
    bg: '#2F2F2F',
    draw: (id) => (
      <pattern id={id} width={8} height={7} patternUnits="userSpaceOnUse">
        <path d="M0 1 L4 6 L8 1" stroke="#5A5A5A" strokeWidth={1.1} fill="none" />
      </pattern>
    ),
    fill: (id) => `url(#${id})`,
  },
  '면': {
    bg: '#F1ECE3',
    draw: (id) => (
      <pattern id={id} width={4} height={4} patternUnits="userSpaceOnUse">
        <path d="M0 0.5 H4 M0.5 0 V4" stroke="#DCD4C6" strokeWidth={0.6} />
      </pattern>
    ),
    fill: (id) => `url(#${id})`,
  },
  '트위드': {
    bg: '#B8B0A3',
    draw: (id) => (
      <pattern id={id} width={10} height={10} patternUnits="userSpaceOnUse">
        <path d="M0 2 H4 M6 2 H9" stroke="#6E655A" strokeWidth={1.2} />
        <path d="M2 5 V9 M7 4 V8" stroke="#EDE8DF" strokeWidth={1.2} />
        <path d="M3 7 H6" stroke="#9A4A3C" strokeWidth={1} />
      </pattern>
    ),
    fill: (id) => `url(#${id})`,
  },
  '폴리': {
    bg: '#E9DDD2',
    draw: (id) => (
      <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#E9DDD2" />
        <stop offset="0.45" stopColor="#F8F2EC" />
        <stop offset="0.6" stopColor="#E3D5C8" />
        <stop offset="1" stopColor="#EEE4DA" />
      </linearGradient>
    ),
    fill: (id) => `url(#${id})`,
  },
  '데님': {
    bg: '#3C4D6B',
    draw: (id) => (
      <pattern id={id} width={5} height={5} patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
        <path d="M0 0 V5" stroke="#6A7A98" strokeWidth={1.2} />
      </pattern>
    ),
    fill: (id) => `url(#${id})`,
  },
  '골덴': {
    bg: '#8A683F',
    draw: (id) => (
      <pattern id={id} width={5} height={10} patternUnits="userSpaceOnUse">
        <rect x={0} y={0} width={2.6} height={10} fill="#A27E52" />
      </pattern>
    ),
    fill: (id) => `url(#${id})`,
  },
  '린넨': {
    bg: '#DCD3C2',
    draw: (id) => (
      <pattern id={id} width={12} height={12} patternUnits="userSpaceOnUse">
        <path d="M0 2 H12 M0 7 H5 M7 7 H12 M0 10 H12" stroke="#C7BCA7" strokeWidth={0.7} />
        <path d="M3 0 V12 M9 0 V5 M9 7 V12" stroke="#E9E2D5" strokeWidth={0.7} />
      </pattern>
    ),
    fill: (id) => `url(#${id})`,
  },
};

function pat(w: number, h: number, body: React.ReactNode, rotate?: number) {
  return function drawPattern(id: string) {
    return <pattern id={id} width={w} height={h} patternUnits="userSpaceOnUse" patternTransform={rotate ? `rotate(${rotate})` : undefined}>{body}</pattern>;
  };
}
function grad(stops: [number, string][], x2 = 1, y2 = 1) {
  return function drawGradient(id: string) {
    return (
      <linearGradient id={id} x1="0" y1="0" x2={x2} y2={y2}>
        {stops.map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}
      </linearGradient>
    );
  };
}
const url = (id: string) => `url(#${id})`;

Object.assign(FABRIC, {
  '실크': { bg: '#EFE3D6', draw: grad([[0, '#E8D9C8'], [0.4, '#FBF5EE'], [0.55, '#E2D0BC'], [1, '#F1E6DA']], 1, 0.6), fill: url },
  '가죽': { bg: '#3A2A22', draw: pat(6, 6, <><circle cx={1.5} cy={1.5} r={0.7} fill="#4E3A2F" /><circle cx={4.5} cy={4} r={0.6} fill="#2E211B" /></>), fill: url },
  '하드한 가죽': { bg: '#1E1B1A', draw: pat(6, 6, <><circle cx={1.5} cy={1.5} r={0.7} fill="#33302E" /><circle cx={4.5} cy={4} r={0.6} fill="#111" /></>), fill: url },
  '레이스': { bg: '#F4F2EE', draw: pat(12, 12, <><circle cx={6} cy={6} r={3.2} stroke="#BDB8AF" strokeWidth={0.8} fill="none" /><circle cx={0} cy={0} r={2} stroke="#BDB8AF" strokeWidth={0.8} fill="none" /><circle cx={12} cy={12} r={2} stroke="#BDB8AF" strokeWidth={0.8} fill="none" /></>), fill: url },
  '퍼': { bg: '#D9CFC2', draw: pat(6, 6, <path d="M1 5 L2 1 M4 6 L5 2" stroke="#F0EAE2" strokeWidth={1} strokeLinecap="round" />, 15), fill: url },
  '쉬폰': { bg: '#DDEBE6', draw: grad([[0, '#D3E6DF'], [0.5, '#F1F8F5'], [1, '#CFE2DA']], 0.2, 1), fill: url },
  '오간자': { bg: '#F2ECEA', draw: pat(4, 4, <path d="M0 0 L4 4 M4 0 L0 4" stroke="#E0D4CF" strokeWidth={0.5} />), fill: url },
  '로우게이지': { bg: '#E6DDCB', draw: pat(12, 10, <path d="M0 1 L6 9 L12 1" stroke="#C9BCA3" strokeWidth={2.4} fill="none" />), fill: url },
  '로우게이지 니트': { bg: '#BFB6AA', draw: pat(12, 10, <path d="M0 1 L6 9 L12 1" stroke="#A39A8D" strokeWidth={2.4} fill="none" />), fill: url },
  '앙고라': { bg: '#EBD7D3', draw: pat(6, 6, <path d="M1 4 q1.5 -2 3 0" stroke="#F7ECEA" strokeWidth={0.9} fill="none" />), fill: url },
  '무스탕': { bg: '#8A6440', draw: pat(8, 8, <><circle cx={2} cy={2} r={1.6} fill="#E9DCC8" /><circle cx={6} cy={6} r={1.6} fill="#E9DCC8" /></>), fill: url },
  '마': { bg: '#CFC3A8', draw: pat(10, 10, <path d="M0 2 H10 M0 6 H4 M6 6 H10 M2 0 V10 M7 0 V4 M7 6 V10" stroke="#B9AB8D" strokeWidth={0.8} />), fill: url },
  '스웨이드': { bg: '#B07A44', draw: grad([[0, '#B98450'], [0.5, '#A66F3A'], [1, '#B88552']]), fill: url },
});
const ALIAS: Record<string, string> = { '폴리에스테르': '폴리', '코듀로이': '골덴' };

export function FabricSwatch({ name, size = 56 }: { name: string; size?: number }) {
  const raw = useId();
  const id = `fab${raw.replace(/[^a-zA-Z0-9]/g, '')}`;
  const f = FABRIC[ALIAS[name] ?? name];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6, minWidth: size }}>
      {/* 소재 사진은 배경이 투명해 테두리 없이 천만 보인다. 사진이 없을 때 그리는 무늬에만 테두리.
          사진 왼쪽에 투명한 여백(약 6%)이 있어 살짝 당겨서, 천과 이름이 BEST·WORST 글자와 같은 줄에서 시작하게 한다. */}
      <div style={{ marginLeft: -Math.round(size * 0.06) }}>
      <AssetImage src={bodyAsset.fabric(name)} alt={name} width={size} height={size}>
      <svg width={size} height={size} viewBox="0 0 56 56" aria-hidden style={{ display: 'block', outline: `1px solid ${SOFT}` }}>
        {f ? (
          <>
            <defs>{f.draw(id)}</defs>
            <rect width={56} height={56} fill={f.bg} />
            <rect width={56} height={56} fill={f.fill(id)} />
          </>
        ) : (
          <rect width={56} height={56} fill={SOFT} />
        )}
      </svg>
      </AssetImage>
      </div>
      <span style={{ fontSize: 11.5, color: '#555550', whiteSpace: 'nowrap' }}>{name}</span>
    </div>
  );
}

// ── 실루엣 9유형 ───────────────────────────────────────────────────────
// 골격 타입마다 3가지 실루엣(S·M·O / I·A·Q / T·Y·W). 자료의 2D 그림처럼
// 사람 형태 위에 도형을 얹는 대신, 몸통 자체를 그 도형으로 그려 한눈에 비교하게 한다.

const SHAPE_BODY: Record<SilhouetteId, React.ReactNode> = {
  S: <path d="M27 34 L73 34 C67 56 58 68 58 80 C58 92 70 108 75 130 L25 130 C30 108 42 92 42 80 C42 68 33 56 27 34 Z" />,
  M: <rect x={30} y={34} width={40} height={96} rx={3} />,
  O: <ellipse cx={50} cy={82} rx={29} ry={49} />,
  I: <rect x={37} y={34} width={26} height={96} rx={4} />,
  A: <path d="M40 34 L60 34 L76 130 L24 130 Z" />,
  Q: <path d="M40 34 L60 34 C62 70 82 98 76 130 L24 130 C18 98 38 70 40 34 Z" />,
  T: <path d="M21 34 L79 34 L62 130 L38 130 Z" />,
  Y: <path d="M23 34 L77 34 L59 84 L61 130 L39 130 L41 84 Z" />,
  W: <rect x={25} y={34} width={50} height={96} rx={1} />,
  H: <rect x={27} y={34} width={46} height={96} rx={1} />,
};

/** 남자 실루엣 그림 — 여자용과 모양이 다른 것만 (M 근육형: 어깨가 넓고 허리로 좁아지는 V) */
const MALE_SHAPE_BODY: Partial<Record<SilhouetteId, React.ReactNode>> = {
  M: <path d="M22 34 L78 34 L65 88 L67 130 L33 130 L35 88 Z" />,
  A: <path d="M38 34 L62 34 C64 70 76 96 74 130 L26 130 C24 96 36 70 38 34 Z" />,
};

export function SilhouetteShape({ id, active = true, size = 96, flat = false, male = false }: {
  id: SilhouetteId; active?: boolean; size?: number;
  /** 남자 고객 — 남자 3D 모델 실루엣 사진 (없으면 남자용 선 그림) */
  male?: boolean;
  /** true 면 3D 사진 없이 2D 선 그림만 */
  flat?: boolean;
}) {
  const stroke = active ? INK : '#C9C9C4';
  const svg = (
    <svg width={(size * 100) / 200} height={size} viewBox="0 0 100 200" aria-hidden style={{ display: 'block', maxWidth: '100%', height: 'auto' }}>
      <circle cx={50} cy={16} r={10} fill="none" stroke={stroke} strokeWidth={1.6} />
      <line x1={50} y1={26} x2={50} y2={34} stroke={stroke} strokeWidth={1.6} />
      <g fill={active ? 'rgba(17,17,17,0.10)' : 'none'} stroke={stroke} strokeWidth={1.8} strokeLinejoin="round">
        {(male && MALE_SHAPE_BODY[id]) || SHAPE_BODY[id]}
      </g>
      <path d="M42 130 L41 196 M58 130 L59 196" stroke={stroke} strokeWidth={1.6} strokeLinecap="round" />
    </svg>
  );
  if (flat) return svg;
  return (
    <AssetImage src={male ? bodyAsset.male.silhouette(id) : bodyAsset.silhouette(id)} alt={`${id}형 실루엣`} width={(size * 100) / 200} height={size} dim={!active} fluid>
      {svg}
    </AssetImage>
  );
}
