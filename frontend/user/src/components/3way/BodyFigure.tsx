'use client';

/**
 * 고객 전신 사진 + 잰 선 — 분석 중 모션과 결과 화면이 같이 쓴다.
 * 사진 여백이 제각각이라 머리~발에 맞춰 잘라 보여 준다(원본 사진은 그대로 둔다).
 */

import { useMemo, type ReactNode } from 'react';
import { motion } from 'motion/react';
import type { BodyMeasure } from '@/lib/body-measure/poseMeasure';
import type { GirthKey, Girths } from '@/lib/body-measure/sideMeasure';

/** 사진 칸의 가로:세로 */
export const FIGURE_RATIO = 0.6;

export interface Box { x: number; y: number; w: number; h: number }

/** 머리 위·발 아래로 조금씩 여백을 둔 칸 */
export function bodyBox(top: number, bottom: number, centerX: number): Box {
  const h = (bottom - top) * 1.12;
  const w = h * FIGURE_RATIO;
  return { x: centerX - w / 2, y: top - (bottom - top) * 0.06, w, h };
}

export const frontBox = (m: BodyMeasure) =>
  bodyBox(m.lines.headTop, m.lines.floor, (m.points[23].x + m.points[24].x) / 2);

export const sideBox = (g: Girths, top: number, bottom: number) => {
  const [, l, r] = g.sideSpans.hipGirth;
  return bodyBox(top, bottom, (l + r) / 2);
};

/** 높이 선과 이름표. 서로 가까운 엉덩이·가랑이가 겹치지 않게 좌우로 나눠 붙인다 */
export function frontLevels(m: BodyMeasure): { label: string; y: number; right: boolean }[] {
  const L = m.lines;
  return ([['허리', L.waist, true], ['엉덩이', L.hip, false], ['가랑이', L.crotch, true], ['무릎', L.knee, false]] as const)
    .flatMap(([label, y, right]) => (y === null ? [] : [{ label, y, right }]));
}

export const SIDE_LABEL: Record<GirthKey, string> = { chestGirth: '가슴', waistGirth: '허리', hipGirth: '엉덩이' };

export function BodyFigure({ photo, box, alt, children, overlay, bare }: {
  photo: HTMLCanvasElement;
  /** 없으면 사진 전체. 나중에 생기면 그 칸으로 천천히 다가간다 */
  box: Box | null;
  alt: string;
  /** 사진 위 그림 (사진 픽셀 좌표) */
  children?: ReactNode;
  /** 칸 위에 얹는 것 */
  overlay?: ReactNode;
  /** 테두리와 모서리 표시 없이 사진만 — 결과 화면 */
  bare?: boolean;
}) {
  const url = useMemo(() => photo.toDataURL('image/jpeg', 0.9), [photo]);
  const b = box ?? { x: 0, y: 0, w: photo.width, h: photo.height };
  return (
    <div className={`relative w-full overflow-hidden bg-white [container-type:inline-size] ${bare ? '' : 'border border-[#E5E5E5]'}`} style={{ aspectRatio: FIGURE_RATIO }}>
      <motion.svg
        role="img"
        aria-label={alt}
        className="absolute inset-0 h-full w-full"
        initial={false}
        animate={{ viewBox: `${b.x} ${b.y} ${b.w} ${b.h}` }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      >
        <image href={url} x={0} y={0} width={photo.width} height={photo.height} />
        {children}
      </motion.svg>
      {overlay}
      {!bare && <span aria-hidden="true" className="pointer-events-none absolute left-2.5 top-2.5 h-5 w-5 border-l-2 border-t-2 border-[#111111]" />}
    </div>
  );
}

/** 결과 화면 — 정면 사진에 잰 높이 */
export function FrontResult({ photo, result }: { photo: HTMLCanvasElement; result: BodyMeasure }) {
  const box = frontBox(result);
  return (
    <BodyFigure photo={photo} box={box} alt="잰 높이를 표시한 정면 사진">
      {frontLevels(result).map((l) => <Level key={l.label} box={box} {...l} />)}
    </BodyFigure>
  );
}

function Level({ box, label, y, right }: { box: Box; label: string; y: number; right: boolean }) {
  const fs = box.w * 0.044, tw = fs * (label.length + 1), th = fs * 1.7;
  const x = right ? box.x + box.w - tw : box.x;
  return (
    <g>
      <line x1={box.x} x2={box.x + box.w} y1={y} y2={y} stroke="#FFFFFF" strokeWidth={3} vectorEffect="non-scaling-stroke" opacity={0.7} />
      <line x1={box.x} x2={box.x + box.w} y1={y} y2={y} stroke="#111111" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      <rect x={x} y={y - th / 2} width={tw} height={th} fill="#111111" />
      <text x={x + tw / 2} y={y + fs * 0.36} fontSize={fs} fontWeight={600} fill="#FFFFFF" textAnchor="middle">{label}</text>
    </g>
  );
}

/** 결과 화면 — 옆모습 사진에 두께를 잰 줄 */
export function SideResult({ photo, girths, top, bottom, alt }: { photo: HTMLCanvasElement; girths: Girths; top: number; bottom: number; alt: string }) {
  const box = sideBox(girths, top, bottom);
  return (
    <BodyFigure photo={photo} box={box} alt={alt}>
      {(Object.keys(SIDE_LABEL) as GirthKey[]).map((k) => {
        const [y, l, r] = girths.sideSpans[k];
        const tick = box.w * 0.02;
        const d = `M${l} ${y}H${r}M${l} ${y - tick}V${y + tick}M${r} ${y - tick}V${y + tick}`;
        return (
          <g key={k} fill="none">
            <path d={d} stroke="#FFFFFF" strokeWidth={4.5} vectorEffect="non-scaling-stroke" opacity={0.8} />
            <path d={d} stroke="#111111" strokeWidth={1.8} vectorEffect="non-scaling-stroke" />
          </g>
        );
      })}
    </BodyFigure>
  );
}
