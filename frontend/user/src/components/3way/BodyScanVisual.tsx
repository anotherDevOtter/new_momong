'use client';

/**
 * 체형 분석 중 모션그래픽 시안 5종 — 하이엔드 미니멀. (2026-12-28, /dev/body-motion 에서 비교)
 *
 *   1 윤곽  가는 선 하나가 몸을 따라 그려진다
 *   2 빛    어둠 속에서 빛이 재는 곳을 차례로 비춘다
 *   3 결    몸을 이루는 가로 결이 쌓이고, 재는 자리의 결만 길게 뻗는다
 *   4 숫자  큰 숫자가 몸 뒤에 서서 재는 높이를 따라 내려온다
 *   5 점    흩어진 점이 모여 몸이 된다
 *
 * 윤곽·높이·숫자는 모두 고객 사진에서 실제로 잰 값이다(꾸며 낸 퍼센트는 쓰지 않는다).
 * 사진을 분석하는 동안(result 없음)은 화면 계산이 멈칫하므로 CSS transform 만으로 움직인다.
 */

import { memo, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { BodyMeasure } from '@/lib/body-measure/poseMeasure';
import { makeBodyArt, type BodyArt } from './bodyOutline';

export const BODY_SCAN_VARIANTS = [
  { id: 1, name: '윤곽', desc: '가는 선 하나가 몸을 따라 그려져요' },
  { id: 2, name: '빛', desc: '어둠 속에서 빛이 재는 곳을 비춰요' },
  { id: 3, name: '결', desc: '가로 결이 쌓여 몸의 입체가 돼요' },
  { id: 4, name: '숫자', desc: '큰 숫자가 몸 뒤를 따라 내려와요' },
  { id: 5, name: '점', desc: '흩어진 점이 모여 몸이 돼요' },
] as const;
export type BodyScanVariant = (typeof BODY_SCAN_VARIANTS)[number]['id'];

/** 첫 값이 나오는 때, 값 하나를 보여 주는 시간, 끝나고 머무는 시간 (ms) */
const START_MS = 1900;
const EACH_MS = 850;
const HOLD_MS = 1500;
/** 칸의 가로:세로 */
const RATIO = 0.56;
const EASE = [0.22, 1, 0.36, 1] as const;
const INK = '#111111';

interface Level { label: string; cm: number; y: number; right: boolean }
interface Frame { x: number; y: number; w: number; h: number }
interface SceneProps { m: BodyMeasure; art: BodyArt; box: Frame; levels: Level[]; at: number; done: boolean }

const sec = (i: number) => (START_MS + i * EACH_MS) / 1000;
const pct = (box: Frame, y: number) => `${((y - box.y) / box.h) * 100}%`;

export function BodyScanVisual({ variant, photo, result, onDone }: {
  variant: BodyScanVariant;
  photo: HTMLCanvasElement;
  /** 아직 분석 중이면 null */
  result: BodyMeasure | null;
  onDone?: () => void;
}) {
  const dark = variant === 2;
  const url = useMemo(() => photo.toDataURL('image/jpeg', 0.85), [photo]);
  const scene = useMemo(() => {
    if (!result) return null;
    const { headTop, floor, shoulder, hip, crotch, knee } = result.lines;
    const bodyH = floor - headTop;
    const h = bodyH / 0.72;
    const w = h * RATIO;
    const box = { x: (result.points[23].x + result.points[24].x) / 2 - w / 2, y: headTop - h * 0.08, w, h };
    // 위에서 아래로. 가까이 붙는 엉덩이·가랑이는 좌우로 나눈다
    const levels: Level[] = [
      { label: '어깨너비', cm: result.cm.shoulderWidth, y: shoulder, right: true },
      { label: '엉덩이 위치', cm: result.cm.hipHeight, y: hip ?? crotch, right: false },
      { label: '다리 길이', cm: result.cm.crotchHeight, y: crotch, right: true },
      { label: '무릎 높이', cm: result.cm.kneeHeight, y: knee, right: false },
    ];
    return { m: result, art: makeBodyArt(photo, result), box, levels };
  }, [photo, result]);

  // at: 지금 보여 주는 값 (-1 이면 아직), levels.length 면 끝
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

  const Scene = { 1: Contour, 2: Light, 3: Strata, 4: Numeral, 5: Particles }[variant];
  return (
    <div
      className="relative w-full overflow-hidden"
      style={{ aspectRatio: RATIO, background: dark ? '#0A0A0A' : '#FFFFFF', color: dark ? '#FFFFFF' : INK, containerType: 'inline-size' }}
    >
      <p role="status" className="sr-only">체형을 분석하고 있어요</p>
      <AnimatePresence>
        {!scene && (
          <motion.div key="search" aria-hidden="true" className="absolute inset-0" exit={{ opacity: 0 }} transition={{ duration: 0.6 }}>
            <style>{'@keyframes body-search{0%{transform:translateY(8%)}100%{transform:translateY(80%)}}'}</style>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt="" className="absolute left-0 top-[8%] h-[72%] w-full object-contain" style={{ opacity: dark ? 0.2 : 0.16, filter: 'grayscale(1)', maskImage: dark ? 'radial-gradient(ellipse 42% 50% at center, #000 20%, transparent 100%)' : undefined }} />
            <div className="absolute inset-0" style={{ animation: 'body-search 1.7s cubic-bezier(.45,0,.55,1) infinite alternate', willChange: 'transform' }}>
              <div className="mx-auto h-px w-[64%]" style={{ background: 'linear-gradient(90deg, transparent, currentColor 30%, currentColor 70%, transparent)' }} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {scene && <Scene {...scene} at={at} done={at >= scene.levels.length} />}
    </div>
  );
}

/* ── 함께 쓰는 조각 ───────────────────────────── */

const Stage = ({ box, children }: { box: Frame; children: ReactNode }) => (
  <svg aria-hidden="true" className="absolute inset-0 h-full w-full" viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}>{children}</svg>
);

function Cutout({ m, art, ...rest }: { m: BodyMeasure; art: BodyArt; mask?: string; opacity?: number }) {
  return <image href={art.cutout} x={0} y={0} width={m.width} height={m.height} {...rest} />;
}

/** 0에서 올라가는 숫자 */
export function CountUp({ to }: { to: number }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const start = performance.now();
    let id = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / (EACH_MS * 0.6));
      setV(to * (1 - (1 - t) ** 4));
      if (t < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [to]);
  return <>{v.toFixed(1)}</>;
}

/** 아래쪽 이름 + 큰 값. 끝나면 비운다 */
function Readout({ levels, at }: { levels: Level[]; at: number }) {
  const now = levels[at];
  return (
    <div className="absolute inset-x-0 top-[84%] text-center">
      <AnimatePresence mode="popLayout" initial={false}>
        {now && (
          <motion.div key={now.label} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.35, ease: EASE }}>
            <p style={{ fontSize: '4cqw', opacity: 0.6 }}>{now.label}</p>
            <p className="tabular-nums" style={{ fontSize: '14cqw', lineHeight: 1.15, fontWeight: 200, letterSpacing: '-0.04em' }}>
              <CountUp to={now.cm} /><span style={{ fontSize: '4.2cqw', letterSpacing: 0, marginLeft: '1cqw' }}>cm</span>
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ── 1 윤곽 ───────────────────────────────── */

function Contour({ m, art, box, levels, at, done }: SceneProps) {
  const cx = box.x + box.w / 2;
  return (
    <>
      <Stage box={box}>
        <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.6, delay: 1.5, ease: 'easeInOut' }}>
          <Cutout m={m} art={art} />
        </motion.g>
        <motion.g animate={{ opacity: done ? 0 : 1 }} transition={{ duration: 0.8 }}>
          {art.outline.map((d, i) => (
            <motion.path
              key={i} d={d} fill="none" stroke={INK} strokeWidth={box.w * 0.0026} strokeLinejoin="round" strokeLinecap="round"
              initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 2, ease: [0.65, 0, 0.35, 1] }}
            />
          ))}
        </motion.g>
        {levels.map((l, i) => {
          const edge = l.right ? box.x + box.w * 0.95 : box.x + box.w * 0.05;
          return (
            <motion.path
              key={l.label} d={`M${cx + (edge - cx) * 0.44} ${l.y}H${edge}`} stroke={INK} strokeWidth={box.w * 0.0026} fill="none"
              initial={{ pathLength: 0, opacity: 0 }} animate={at >= i ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }} transition={{ duration: 0.6, ease: EASE }}
            />
          );
        })}
      </Stage>
      {levels.map((l, i) => at >= i && (
        <motion.div
          key={l.label} className={`absolute ${l.right ? 'right-[5%] text-right' : 'left-[5%]'}`} style={{ top: pct(box, l.y) }}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5, delay: 0.15 }}
        >
          <div className="absolute bottom-0 whitespace-nowrap pb-[1.4cqw]" style={{ [l.right ? 'right' : 'left']: 0 }}>
            <p style={{ fontSize: '3.7cqw', color: '#777777' }}>{l.label}</p>
            <p className="tabular-nums" style={{ fontSize: '7.4cqw', lineHeight: 1.05, fontWeight: 300, letterSpacing: '-0.03em' }}><CountUp to={l.cm} /></p>
          </div>
        </motion.div>
      ))}
    </>
  );
}

/* ── 2 빛 ─────────────────────────────────── */

function Light({ m, art, box, levels, at, done }: SceneProps) {
  const id = useId().replace(/\W/g, '');
  const band = box.h * 0.3;
  // 발끝에서 어깨로 한 번 올라간 뒤, 재는 곳마다 멈추며 내려온다
  const aim = levels[Math.min(Math.max(at, 0), levels.length - 1)].y - band / 2;
  return (
    <>
      <Stage box={box}>
        <defs>
          <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.38" stopColor="#fff" stopOpacity="0.75" />
            <stop offset="0.5" stopColor="#fff" />
            <stop offset="0.62" stopColor="#fff" stopOpacity="0.75" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <mask id={`${id}m`} maskUnits="userSpaceOnUse" x={box.x} y={box.y} width={box.w} height={box.h}>
            <motion.rect
              x={box.x} width={box.w} height={band} fill={`url(#${id}g)`}
              initial={{ y: m.lines.floor - band / 2 }} animate={{ y: aim }} transition={at < 0 ? { duration: START_MS / 1000, ease: 'easeInOut' } : { duration: 0.6, ease: EASE }}
            />
            <motion.rect x={box.x} y={box.y} width={box.w} height={box.h} fill="#fff" initial={{ opacity: 0.07 }} animate={{ opacity: done ? 1 : 0.07 }} transition={{ duration: 1.1, ease: 'easeOut' }} />
          </mask>
          <linearGradient id={`${id}l`} gradientUnits="userSpaceOnUse" x1={box.x} x2={box.x + box.w} y1="0" y2="0">
            <stop offset="0.04" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.3" stopColor="#fff" />
            <stop offset="0.7" stopColor="#fff" />
            <stop offset="0.96" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <Cutout m={m} art={art} mask={`url(#${id}m)`} />
        {levels.map((l, i) => (
          <motion.rect
            key={l.label} x={box.x} width={box.w} y={l.y} height={box.w * 0.003} fill={`url(#${id}l)`}
            style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
            initial={{ opacity: 0, scaleX: 0.2 }} animate={at === i ? { opacity: 0.9, scaleX: 1 } : { opacity: 0, scaleX: at > i ? 1 : 0.2 }} transition={{ duration: 0.45, ease: EASE }}
          />
        ))}
      </Stage>
      <Readout levels={levels} at={at} />
    </>
  );
}

/* ── 3 결 ─────────────────────────────────── */

/** 앞으로 살짝 부푼 줄 — 폭이 넓을수록 더 휘어 몸통이 둥글게 보인다 */
const bow = (y: number, l: number, r: number) => `M${l} ${y}Q${(l + r) / 2} ${y + (r - l) * 0.16} ${r} ${y}`;

const StrataLines = memo(function StrataLines({ art, width }: { art: BodyArt; width: number }) {
  const n = art.slices.length;
  return (
    <g fill="none" stroke={INK} strokeWidth={width} strokeLinecap="round">
      <style>{'@keyframes body-strata{from{transform:scaleX(0);opacity:0}to{transform:scaleX(1);opacity:1}}'}</style>
      {art.slices.map((s, i) => s.runs.map(([l, r]) => (
        <path
          key={`${i}-${l}`} d={bow(s.y, l, r)}
          style={{ transformBox: 'fill-box', transformOrigin: 'center', animation: `body-strata .8s cubic-bezier(.22,1,.36,1) ${((n - i) / n) * 1.1}s both` }}
        />
      )))}
    </g>
  );
});

function Strata({ m, art, box, levels, at, done }: SceneProps) {
  return (
    <>
      <Stage box={box}>
        <motion.g initial={{ opacity: 0 }} animate={{ opacity: done ? 1 : 0 }} transition={{ duration: 1, ease: 'easeInOut' }}>
          <Cutout m={m} art={art} />
        </motion.g>
        <motion.g animate={{ opacity: done ? 0 : at >= 0 ? 0.32 : 1 }} transition={{ duration: 0.7 }}>
          <StrataLines art={art} width={box.w * 0.0032} />
        </motion.g>
        {levels.map((l, i) => (
          <motion.path
            key={l.label} d={`M${box.x + box.w * 0.08} ${l.y}H${box.x + box.w * 0.92}`} fill="none" stroke={INK} strokeWidth={box.w * 0.005}
            style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
            initial={{ scaleX: 0, opacity: 0 }} animate={at === i ? { scaleX: 1, opacity: 1 } : { scaleX: at > i ? 1 : 0, opacity: 0 }} transition={{ duration: 0.55, ease: EASE }}
          />
        ))}
      </Stage>
      <Readout levels={levels} at={at} />
    </>
  );
}

/* ── 4 숫자 ───────────────────────────────── */

function Digit({ text, side }: { text: string; side: 'left' | 'right' }) {
  return (
    <div className="absolute bottom-0 overflow-hidden" style={{ [side]: '3%', height: '0.76em' }}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={text} className="block tabular-nums" style={{ lineHeight: '0.76em' }}
          initial={{ y: '105%' }} animate={{ y: 0 }} exit={{ y: '-105%' }} transition={{ duration: 0.6, ease: EASE }}
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}

function Numeral({ m, art, box, levels, at, done }: SceneProps) {
  const now = levels[Math.min(at, levels.length - 1)];
  const whole = now ? String(Math.floor(now.cm)) : '';
  return (
    <>
      {now && (
        <motion.div
          className="absolute inset-x-0" style={{ fontWeight: 200, fontSize: whole.length > 2 ? '32cqw' : '48cqw' }}
          initial={{ top: pct(box, now.y), opacity: 0 }} animate={{ top: pct(box, now.y), opacity: done ? 0 : 1 }}
          transition={{ duration: 0.7, ease: EASE }}
        >
          <Digit text={whole.slice(0, -1) || '0'} side="left" />
          <Digit text={whole.slice(-1)} side="right" />
          <motion.div className="absolute inset-x-[3%] top-[2cqw] h-px bg-[#111111]" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.8, ease: EASE }} />
        </motion.div>
      )}
      <Stage box={box}>
        <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.4, delay: 0.2, ease: 'easeOut' }}>
          <Cutout m={m} art={art} />
        </motion.g>
      </Stage>
      <div className="absolute inset-x-[5%] top-[88%]">
        <AnimatePresence mode="popLayout" initial={false}>
          {at >= 0 && !done && (
            <motion.div key={now.label} className="flex items-baseline justify-between" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
              <span style={{ fontSize: '5cqw', fontWeight: 600 }}>{now.label}</span>
              <span className="tabular-nums" style={{ fontSize: '5cqw' }}>{now.cm.toFixed(1)} cm</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}

/* ── 5 점 ─────────────────────────────────── */

/** 자리마다 늘 같은 난수 (0~1) */
const noise = (i: number, k: number) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };

function Particles({ m, art, box, levels, at, done }: SceneProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const cv = ref.current, g = cv?.getContext('2d');
    if (!cv || !g) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = cv.clientWidth * dpr;
    cv.height = cv.clientHeight * dpr;
    const k = cv.width / box.w;
    const seeds = art.dots.map((d, i) => {
      const angle = noise(i, 1) * Math.PI * 2, far = box.w * (0.12 + noise(i, 2) * 0.5);
      return { ...d, dx: Math.cos(angle) * far, dy: Math.sin(angle) * far, delay: noise(i, 3) * 0.55 };
    });
    const start = performance.now();
    let id = 0;
    const draw = (now: number) => {
      const t = (now - start) / 1000;
      g.clearRect(0, 0, cv.width, cv.height);
      g.fillStyle = INK;
      for (const s of seeds) {
        const p = Math.min(1, Math.max(0, (t - s.delay) / 1.4));
        if (p <= 0) continue;
        const e = 1 - (1 - p) ** 4;
        // 재는 높이 가까이의 점은 잠깐 커진다
        let near = 0;
        for (let i = 0; i < levels.length; i++) {
          const u = (t - sec(i)) / (EACH_MS / 1000);
          if (u > 0 && u < 1.2) near = Math.max(near, Math.sin((u / 1.2) * Math.PI) * Math.exp(-(((s.y - levels[i].y) / (box.h * 0.022)) ** 2)));
        }
        g.globalAlpha = e;
        g.beginPath();
        g.arc((s.x + s.dx * (1 - e) - box.x) * k, (s.y + s.dy * (1 - e) - box.y) * k, s.r * k * (1 + near * 1.3), 0, 6.283);
        g.fill();
      }
      if (t < sec(levels.length) + 1) id = requestAnimationFrame(draw);
    };
    id = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(id);
  }, [art, box, levels]);

  return (
    <>
      <Stage box={box}>
        <motion.g initial={{ opacity: 0 }} animate={{ opacity: done ? 1 : 0 }} transition={{ duration: 1.1, ease: 'easeInOut' }}>
          <Cutout m={m} art={art} />
        </motion.g>
      </Stage>
      <motion.canvas ref={ref} aria-hidden="true" className="absolute inset-0 h-full w-full" animate={{ opacity: done ? 0 : 1 }} transition={{ duration: 0.9 }} />
      <Readout levels={levels} at={at} />
    </>
  );
}
