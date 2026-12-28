'use client';

/**
 * 체형 분석 중 화면의 '사진 위 모션' 시안 5종 — 틀(사진 칸·숫자·단계)은 BodyScanMotion 과 같고 점·선만 다르다.
 * (2026-12-28, /dev/body-motion 에서 비교)
 *
 *   1 윤곽선 빛나는 가는 선이 몸 가장자리를 따라 흐른다
 *   2 조명   배경이 어두워지고 빛이 재는 곳을 비춘다
 *   3 결     몸을 감싸는 가로 결이 차오른다
 *   4 치수선 도면처럼 바닥에서 재는 높이까지 자가 자란다
 *   5 관절   얇은 고리와 중심축, 재는 뼈대만 빛난다
 *
 * 선·숫자는 모두 고객 사진에서 실제로 잰 값이다. 사진 분석 중(result 없음)에는 CSS transform 만 움직인다.
 */

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Check } from 'lucide-react';
import type { BodyMeasure } from '@/lib/body-measure/poseMeasure';
import { BodyFigure, frontBox, type Box } from './BodyFigure';
import { DimensionMarks, OutlineMarks, scanLevels, type ScanLevel } from './BodyScanMarks';
import { CountUp } from './BodyScanVisual';
import { makeBodyArt, type BodyArt } from './bodyOutline';

export const BODY_OVERLAY_VARIANTS = [
  { id: 1, name: '윤곽선', desc: '빛나는 가는 선이 몸 가장자리를 따라 흘러요' },
  { id: 2, name: '조명', desc: '배경이 어두워지고 빛이 재는 곳을 비춰요' },
  { id: 3, name: '결', desc: '몸을 감싸는 가로 결이 발끝부터 차올라요' },
  { id: 4, name: '치수선', desc: '도면처럼 바닥에서 재는 높이까지 자가 자라요' },
  { id: 5, name: '관절', desc: '얇은 고리와 중심축, 재는 뼈대만 빛나요' },
] as const;
export type BodyOverlayVariant = (typeof BODY_OVERLAY_VARIANTS)[number]['id'];

const START_MS = 1500;
const EACH_MS = 800;
const HOLD_MS = 1000;
const EASE = [0.22, 1, 0.36, 1] as const;
const STEPS = ['위치 찾기', '길이 재기', '결과 정리'];

type Key = ScanLevel['key'];
interface MarkProps { m: BodyMeasure; art: BodyArt; box: Box; levels: ScanLevel[]; at: number; done: boolean }

/** 배경을 얼마나 어둡게, 몸은 그보다 얼마나 밝게 둘지 (흰 선이 살갗 위에 놓이는 시안은 몸도 어둡게) */
const TONE: Record<BodyOverlayVariant, { shade: number; body: number }> = {
  1: { shade: 0.68, body: 0.8 },
  2: { shade: 0.86, body: 0 },
  3: { shade: 0.74, body: 0.22 },
  4: { shade: 0.66, body: 0.85 },
  5: { shade: 0.7, body: 0.3 },
};

export function BodyScanOverlay({ variant, photo, result, onDone }: {
  variant: BodyOverlayVariant;
  photo: HTMLCanvasElement;
  /** 아직 분석 중이면 null */
  result: BodyMeasure | null;
  onDone?: () => void;
}) {
  const scene = useMemo(() => {
    if (!result) return null;
    return { m: result, art: makeBodyArt(photo, result), box: frontBox(result), levels: scanLevels(result) };
  }, [photo, result]);

  // at: 지금 보여 주는 값 (-1 이면 아직), 4 면 끝
  const [at, setAt] = useState(-1);
  const doneRef = useRef(onDone);
  useEffect(() => { doneRef.current = onDone; }, [onDone]);
  useEffect(() => {
    if (!scene) return;
    const n = scene.levels.length;
    const timers = Array.from({ length: n + 1 }, (_, i) => setTimeout(() => setAt(i), START_MS + i * EACH_MS));
    timers.push(setTimeout(() => doneRef.current?.(), START_MS + n * EACH_MS + HOLD_MS));
    return () => timers.forEach(clearTimeout);
  }, [scene]);

  const done = !!scene && at >= scene.levels.length;
  const now = scene?.levels[at];
  const step = !scene ? 0 : done ? 2 : 1;
  const tone = TONE[variant];
  const Marks = { 1: Outline, 2: Spot, 3: Wrap, 4: DimensionMarks, 5: Joints }[variant];

  return (
    <div className="w-full">
      <style>{'@keyframes body-scan{0%{transform:translateY(-20%)}100%{transform:translateY(100%)}}'}</style>
      <p role="status" className="sr-only">정면 사진을 분석하고 있어요</p>
      <BodyFigure
        photo={photo}
        box={scene?.box ?? null}
        alt="분석 중인 정면 사진"
        overlay={(
          <>
            {!scene && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ animation: 'body-scan 1.8s cubic-bezier(.45,0,.55,1) infinite alternate', willChange: 'transform' }}>
                <div className="h-[18%] border-b border-white/80" style={{ background: 'linear-gradient(transparent, rgba(255,255,255,.18))' }} />
              </div>
            )}
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 px-4 pb-4 pt-16 text-white" style={{ background: 'linear-gradient(transparent, rgba(10,10,10,.75))' }}>
              <p className="h-5 text-[13px]">{now ? now.label : done ? '' : '몸의 위치를 찾고 있어요'}</p>
              <p className="mt-1 h-[44px] text-[44px] leading-none tracking-[-0.04em] tabular-nums" style={{ fontWeight: 200 }}>
                {now && <><CountUp key={now.key} to={now.cm} /><span className="ml-1 text-[16px] tracking-normal">cm</span></>}
              </p>
            </div>
          </>
        )}
      >
        <motion.rect
          x={-photo.width} y={-photo.height} width={photo.width * 3} height={photo.height * 3}
          fill="#0A0A0A" initial={{ opacity: 0.35 }} animate={{ opacity: done ? 0.15 : scene ? tone.shade : 0.35 }} transition={{ duration: 0.9 }}
        />
        {scene && (
          <>
            <motion.image
              href={scene.art.cutout} x={0} y={0} width={scene.m.width} height={scene.m.height}
              initial={{ opacity: 0 }} animate={{ opacity: done ? 1 : tone.body }} transition={{ duration: 0.9 }}
            />
            <motion.g animate={{ opacity: done ? 0 : 1 }} transition={{ duration: 0.7 }}>
              <Marks {...scene} at={at} done={done} />
            </motion.g>
          </>
        )}
      </BodyFigure>

      <ol className="mt-4 grid grid-cols-3 border-t-2 border-[#111111]">
        {STEPS.map((label, i) => (
          <li key={label} aria-current={i === step ? 'step' : undefined} className="border-r border-[#E5E5E5] pt-3 text-center last:border-r-0">
            <p className="text-[11px] tracking-[0.14em] text-[#777777]">{String(i + 1).padStart(2, '0')}</p>
            <p className={`mt-1 inline-flex items-center gap-1 text-[13px] ${i <= step ? 'text-[#111111]' : 'text-[#999999]'}`} style={{ fontWeight: i === step ? 700 : 500 }}>
              {i < step && <Check className="h-3 w-3" strokeWidth={2.4} />}
              {label}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ── 함께 쓰는 조각 ───────────────────────────── */

const W = { fill: 'none', stroke: '#FFFFFF' };

/** 재는 자리의 선 — 어깨는 어깨 폭만, 나머지는 양 끝이 스러지는 긴 선 */
function LevelLines({ m, box, levels, at }: Pick<MarkProps, 'm' | 'box' | 'levels' | 'at'>) {
  const id = useId().replace(/\W/g, '');
  const [a, b] = [m.points[12], m.points[11]];
  const t = box.w * 0.02;
  return (
    <g>
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={box.x} x2={box.x + box.w} y1="0" y2="0">
          <stop offset="0.05" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.3" stopColor="#fff" />
          <stop offset="0.7" stopColor="#fff" />
          <stop offset="0.95" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {levels.map((l, i) => {
        const on = at === i;
        const anim = {
          style: { transformBox: 'fill-box' as const, transformOrigin: 'center' },
          initial: { scaleX: 0, opacity: 0 },
          animate: on ? { scaleX: 1, opacity: 1 } : { scaleX: at > i ? 1 : 0, opacity: 0 },
          transition: { duration: 0.5, ease: EASE },
        };
        return l.key === 'shoulder'
          ? <motion.path key={l.key} {...W} {...anim} strokeWidth={box.w * 0.006} d={`M${a.x} ${a.y}L${b.x} ${b.y}M${a.x} ${a.y - t}v${t * 2}M${b.x} ${b.y - t}v${t * 2}`} />
          : <motion.rect key={l.key} {...anim} x={box.x} width={box.w} y={l.y} height={box.w * 0.005} fill={`url(#${id})`} />;
      })}
    </g>
  );
}

/* ── 1 윤곽선 ──────────────────────────────── */

function Outline(p: MarkProps) {
  return (
    <g>
      <OutlineMarks outline={p.art.outline} box={p.box} dim={p.at >= 0} />
      <LevelLines {...p} />
    </g>
  );
}

/* ── 2 조명 ────────────────────────────────── */

function Spot({ m, art, box, levels, at }: MarkProps) {
  const id = useId().replace(/\W/g, '');
  const band = box.h * 0.32;
  const aim = levels[Math.min(Math.max(at, 0), levels.length - 1)].y - band / 2;
  return (
    <g>
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.36" stopColor="#fff" stopOpacity="0.8" />
          <stop offset="0.5" stopColor="#fff" />
          <stop offset="0.64" stopColor="#fff" stopOpacity="0.8" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id={`${id}m`} maskUnits="userSpaceOnUse" x={box.x} y={box.y} width={box.w} height={box.h}>
          <rect x={box.x} y={box.y} width={box.w} height={box.h} fill="#fff" opacity={0.1} />
          <motion.rect
            x={box.x} width={box.w} height={band} fill={`url(#${id}g)`}
            initial={{ y: m.lines.floor - band / 2 }} animate={{ y: aim }}
            transition={at < 0 ? { duration: START_MS / 1000, ease: 'easeInOut' } : { duration: 0.6, ease: EASE }}
          />
        </mask>
      </defs>
      <image href={art.cutout} x={0} y={0} width={m.width} height={m.height} mask={`url(#${id}m)`} />
      <LevelLines m={m} box={box} levels={levels} at={at} />
    </g>
  );
}

/* ── 3 결 ──────────────────────────────────── */

function Wrap(p: MarkProps) {
  const { art, box, levels, at } = p;
  // 두 줄에 하나만 — 사진이 비쳐 보이게
  const rows = useMemo(() => art.slices.filter((_, i) => i % 2 === 0), [art]);
  const y = levels[at]?.y;
  return (
    <g>
      <style>{'@keyframes body-wrap{from{transform:scaleX(0);opacity:0}to{transform:scaleX(1);opacity:1}}'}</style>
      <g {...W} strokeWidth={box.w * 0.0036} strokeLinecap="round">
        {rows.map((s, i) => {
          // 재는 자리에서 가까운 결일수록 밝다
          const near = y === undefined ? 0.7 : 0.22 + 0.78 * Math.exp(-(((s.y - y) / (box.h * 0.035)) ** 2));
          return (
            <g key={i} style={{ opacity: near, transition: 'opacity .5s' }}>
              {s.runs.map(([l, r]) => (
                <path
                  key={l} d={`M${l} ${s.y}Q${(l + r) / 2} ${s.y + (r - l) * 0.18} ${r} ${s.y}`}
                  style={{ transformBox: 'fill-box', transformOrigin: 'center', animation: `body-wrap .7s cubic-bezier(.22,1,.36,1) ${(1 - i / rows.length) * 0.9}s both` }}
                />
              ))}
            </g>
          );
        })}
      </g>
      <LevelLines {...p} />
    </g>
  );
}

/* ── 5 관절 ────────────────────────────────── */

const JOINTS = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
const BONES: { from: number; to: number; of: Key[] }[] = [
  { from: 12, to: 11, of: ['shoulder'] },
  { from: 11, to: 13, of: [] }, { from: 13, to: 15, of: [] },
  { from: 12, to: 14, of: [] }, { from: 14, to: 16, of: [] },
  { from: 24, to: 23, of: ['hip'] },
  { from: 23, to: 25, of: ['hip', 'leg'] }, { from: 25, to: 27, of: ['hip', 'leg', 'knee'] },
  { from: 24, to: 26, of: ['hip', 'leg'] }, { from: 26, to: 28, of: ['hip', 'leg', 'knee'] },
];

function Joints({ m, box, levels, at }: MarkProps) {
  const now = levels[at]?.key;
  const r = box.w * 0.014;
  const P = m.points;
  const mid = (i: number, j: number) => ({ x: (P[i].x + P[j].x) / 2, y: (P[i].y + P[j].y) / 2 });
  const [neck, hip] = [mid(11, 12), mid(23, 24)];
  const lit = (k: number) => !!now && BONES.some((b) => (b.from === k || b.to === k) && b.of.includes(now));
  return (
    <g {...W} strokeWidth={box.w * 0.0042}>
      {/* 중심축 */}
      <motion.path d={`M${neck.x} ${neck.y}L${hip.x} ${hip.y}`} strokeDasharray={`${box.w * 0.01} ${box.w * 0.014}`} initial={{ opacity: 0 }} animate={{ opacity: 0.55 }} transition={{ duration: 0.8, delay: 0.7 }} />
      {BONES.map((b, i) => {
        // 고리 안쪽은 비워 둔다
        const [p, q] = [P[b.from], P[b.to]];
        const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
        const [ux, uy] = [((q.x - p.x) / len) * r, ((q.y - p.y) / len) * r];
        const d = `M${p.x + ux} ${p.y + uy}L${q.x - ux} ${q.y - uy}`;
        const on = !!now && b.of.includes(now);
        return (
          <g key={i}>
            <motion.path d={d} initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: now ? 0.35 : 0.7 }} transition={{ duration: 0.6, delay: at < 0 ? 0.4 + i * 0.06 : 0, ease: EASE }} />
            <motion.path d={d} strokeWidth={box.w * 0.0095} initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: on ? 1 : 0, opacity: on ? 1 : 0 }} transition={{ duration: 0.55, ease: EASE }} />
          </g>
        );
      })}
      {JOINTS.map((k, i) => (
        <motion.circle
          key={k} cx={P[k].x} cy={P[k].y} r={r} fill="#FFFFFF"
          style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
          initial={{ opacity: 0, scale: 0, fillOpacity: 0 }} animate={{ opacity: now && !lit(k) ? 0.5 : 1, scale: 1, fillOpacity: lit(k) ? 1 : 0 }}
          transition={{ duration: 0.5, delay: at < 0 ? 0.1 + i * 0.05 : 0, ease: EASE }}
        />
      ))}
    </g>
  );
}
