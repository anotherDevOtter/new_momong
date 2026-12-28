/**
 * 체형 분석 중 사진 위에 그리는 선 — 몸 윤곽선(OutlineMarks)과 도면 같은 치수선(DimensionMarks).
 * 선의 자리는 모두 고객 사진에서 잰 값이다. 좌표는 분석한 사진의 픽셀.
 */

import { motion } from 'motion/react';
import type { BodyMeasure } from '@/lib/body-measure/poseMeasure';
import type { Box } from './BodyFigure';

export interface ScanLevel { key: 'shoulder' | 'hip' | 'leg' | 'knee'; label: string; cm: number; y: number }

/** 재는 순서 — 위에서 아래로 */
export function scanLevels({ lines: L, cm }: BodyMeasure): ScanLevel[] {
  return [
    { key: 'shoulder', label: '어깨너비', cm: cm.shoulderWidth, y: L.shoulder },
    { key: 'hip', label: '엉덩이 위치', cm: cm.hipHeight, y: L.hip ?? L.crotch },
    { key: 'leg', label: '다리 길이', cm: cm.crotchHeight, y: L.crotch },
    { key: 'knee', label: '무릎 높이', cm: cm.kneeHeight, y: L.knee },
  ];
}

/** 실제 분석 화면에서 재는 곳 — 어깨 가로선은 얼굴·목을 가려 뺐다 (값은 결과 화면에 나온다) */
export const heightLevels = (m: BodyMeasure) => scanLevels(m).filter((l) => l.key !== 'shoulder');

const LINE = { fill: 'none', stroke: '#FFFFFF' };
const EASE = [0.22, 1, 0.36, 1] as const;

/** 가는 선이 몸 가장자리를 따라 그려지고, 짧은 빛이 머리에서 아래로 계속 흐른다 */
export function OutlineMarks({ outline, box, dim }: { outline: [string, string]; box: Box; /** 재는 동안 한 단계 옅게 */ dim: boolean }) {
  return (
    <g>
      <style>{'@keyframes body-flow{from{stroke-dashoffset:.12}to{stroke-dashoffset:-1}}'}</style>
      {outline.map((d, i) => (
        <g key={i} {...LINE} strokeLinejoin="round">
          <motion.path d={d} strokeWidth={box.w * 0.0045} initial={{ pathLength: 0, opacity: 0.9 }} animate={{ pathLength: 1, opacity: dim ? 0.55 : 0.9 }} transition={{ duration: 1.4, ease: [0.65, 0, 0.35, 1] }} />
          <path d={d} pathLength={1} strokeWidth={box.w * 0.007} strokeDasharray="0.12 2" strokeDashoffset={0.12} style={{ animation: 'body-flow 1.7s cubic-bezier(.45,0,.55,1) 1.3s infinite' }} />
        </g>
      ))}
    </g>
  );
}

/** 어깨는(재는 곳에 있을 때만) 가로 자, 나머지는 바닥에서 재는 높이까지 자라는 세로 자 */
export function DimensionMarks({ m, box, levels, at }: { m: BodyMeasure; box: Box; levels: ScanLevel[]; /** 지금 재는 순서. 아직이면 -1 */ at: number }) {
  const x = box.x + box.w * 0.9;
  const cx = box.x + box.w / 2;
  const { floor } = m.lines;
  const t = box.w * 0.022;
  const [a, b] = [m.points[12], m.points[11]];
  const now = levels[Math.min(at, levels.length - 1)];
  const isShoulder = now?.key === 'shoulder';
  const top = now && !isShoulder ? now.y : floor;
  const move = { duration: 0.65, ease: EASE };
  // 어깨 치수선은 어깨 위로 띄워 몸과 겹치지 않게
  const up = Math.min(a.y, b.y) - box.h * 0.035;
  return (
    <g {...LINE} strokeWidth={box.w * 0.0045}>
      {/* 바닥 기준선 — 왼쪽 아래 숫자와 겹치지 않게 오른쪽만 */}
      <motion.path d={`M${box.x + box.w * 0.58} ${floor}H${x + t}`} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, ease: EASE }} />
      {levels.some((l) => l.key === 'shoulder') && <motion.g initial={{ opacity: 0 }} animate={{ opacity: isShoulder ? 1 : 0 }} transition={{ duration: 0.35 }}>
        <path d={`M${a.x} ${a.y}V${up - t}M${b.x} ${b.y}V${up - t}`} strokeOpacity={0.6} />
        <motion.path d={`M${a.x} ${up}H${b.x}`} strokeWidth={box.w * 0.007} initial={{ pathLength: 0 }} animate={{ pathLength: isShoulder ? 1 : 0 }} transition={move} />
      </motion.g>}
      <motion.g initial={{ opacity: 0 }} animate={{ opacity: now && !isShoulder ? 1 : 0 }} transition={{ duration: 0.3 }}>
        <motion.line x1={x} x2={x} y2={floor} strokeWidth={box.w * 0.007} initial={{ y1: floor }} animate={{ y1: top }} transition={move} />
        <motion.g initial={{ y: floor }} animate={{ y: top }} transition={move}>
          <path d={`M${x - t} 0H${x + t}`} strokeWidth={box.w * 0.007} />
          <path d={`M${cx - box.w * 0.16} 0H${x - t * 1.8}`} strokeOpacity={0.75} strokeDasharray={`${box.w * 0.012} ${box.w * 0.012}`} />
        </motion.g>
      </motion.g>
    </g>
  );
}
