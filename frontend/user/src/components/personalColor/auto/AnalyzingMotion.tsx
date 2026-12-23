'use client';

/**
 * 퍼스널컬러 분석 중 모션 — 앱 '얼굴 정밀 분석' 화면(FaceAnalysisProcessing)과 같은 결.
 * 사진 위에 4단계가 차례로 그려진다.
 *  01 얼굴 찾기   — 스캔선 + 얼굴 윤곽·점
 *  02 피부색 읽기 — 볼·이마에 측정 원, 읽은 색 꼬리표
 *  03 조명 보정   — 눈 흰자(흰 기준) 맥박 + 보정값
 *  04 12톤 매칭   — 흰 화면에 얼굴 원 + 12톤 컬러휠이 돌다가 결과 톤에서 멈춤 (시안 A 스캔 + C 컬러휠)
 * 실제 분석은 금방 끝나도 최소 시간(MIN_MS)은 보여 주고, 늦으면 마지막 단계에서 기다린다.
 */

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check } from 'lucide-react';
import { TONES, TONE_BY_KEY } from '@/components/personalColor/tones';
import type { LandmarkPoint } from '@/components/new/useFaceLandmarks';
import type { Analysis, Samples } from '@/lib/personal-color/analyze';
import { toneColors } from './pccs';

const STEP_MS = 1300;
const STEPS = ['얼굴 찾기', '피부색 읽기', '조명 보정', '12톤 매칭'];
const MIN_MS = STEP_MS * STEPS.length;
const HOLD_MS = 700;

/** MediaPipe 얼굴 윤곽(silhouette) 점 번호 */
const FACE_OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109, 10];
/** 얼굴 안쪽에 흩뿌릴 점 — 눈·코·입·광대 위주 */
const MESH = [33, 133, 159, 145, 362, 263, 386, 374, 1, 4, 98, 327, 61, 291, 0, 17, 13, 14, 50, 280, 205, 425, 105, 334, 70, 300, 9, 151, 168, 6, 197, 195, 5, 234, 454, 152];

export function AnalyzingMotion({ photoUrl, size, points, samples, result, onFinish }: {
  photoUrl: string;
  /** 분석에 쓴 사진 크기(px) — 점·원 좌표가 이 크기 기준 */
  size: { w: number; h: number };
  points: LandmarkPoint[] | null;
  samples: Samples | null;
  result: Analysis | null;
  onFinish: () => void;
}) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const id = setInterval(() => setElapsed(performance.now() - start), 60);
    return () => clearInterval(id);
  }, []);

  const ready = !!result;
  const done = elapsed >= MIN_MS && ready;
  const finished = useRef(false);
  useEffect(() => {
    if (!done || finished.current) return;
    finished.current = true;
    const t = setTimeout(onFinish, HOLD_MS);
    return () => clearTimeout(t);
  }, [done, onFinish]);

  // 준비가 늦으면 96%·마지막 단계에서 기다린다
  const shown = ready ? Math.min(elapsed, MIN_MS) : Math.min(elapsed, MIN_MS * 0.96);
  const percent = Math.round((shown / MIN_MS) * 100);
  const step = Math.min(STEPS.length - 1, Math.floor(shown / STEP_MS));

  const { w, h } = size;
  const u = Math.max(w, h) / 100; // 사진 크기와 상관없이 같은 굵기로 보이게
  const at = (i: number) => ({ x: points![i].x * w, y: points![i].y * h });

  // 12톤 매칭 — 컬러휠이 빠르게 돌다 천천히 멈춰 결과 톤이 바늘(위)에 온다
  const topIdx = result ? Math.max(0, TONES.findIndex((t) => t.key === result.tones[0].key)) : 0;
  const matchT = Math.max(0, elapsed - STEP_MS * 3);
  const SPIN_MS = STEP_MS * 0.9;
  const finalAngle = 360 * 3 - (topIdx * 30 + 15);
  const angle = ready
    ? finalAngle * (1 - (1 - Math.min(1, matchT / SPIN_MS)) ** 3)
    : matchT * 0.9; // 결과가 늦으면 계속 돈다
  const locked = ready && matchT >= SPIN_MS;
  const pointing = ((Math.floor(((((360 - (angle % 360)) % 360) + 360) % 360) / 30)) % 12 + 12) % 12;
  const hot = step < 3 ? -1 : locked ? topIdx : pointing;
  const faceCrop = points ? faceCircle(points, w, h) : null;

  const skinTags = samples && result
    ? samples.markers.filter((m, i, all) => ['cheekL', 'cheekR', 'forehead'].includes(m.key) && all.findIndex((x) => x.key === m.key) === i)
    : [];
  const whiteMarks = samples ? samples.markers.filter((m) => m.key === 'sclera' || m.key === 'cape') : [];

  return (
    <div className="w-full">
      <div className="relative w-full aspect-[4/5] overflow-hidden bg-[#F5F5F5]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photoUrl} alt="분석 중인 얼굴 사진" className="absolute inset-0 w-full h-full object-cover" />
        <motion.div className="absolute inset-0 bg-black pointer-events-none" initial={{ opacity: 0 }} animate={{ opacity: 0.28 }} transition={{ duration: 0.8 }} />

        {/* 스캔선 — 얼굴 찾기·피부색 읽기 동안 */}
        {step <= 1 && (
          <motion.div
            className="absolute left-[8%] right-[8%] h-px pointer-events-none"
            style={{ background: 'linear-gradient(90deg,transparent,rgba(255,255,255,.95),transparent)', boxShadow: '0 0 14px rgba(255,255,255,.9)' }}
            initial={{ top: '12%' }}
            animate={{ top: ['12%', '84%', '12%'] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
          />
        )}

        <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice">
          {/* 01 얼굴 윤곽·점 */}
          {points && (
            <>
              <motion.polyline
                points={FACE_OVAL.map((i) => { const p = at(i); return `${p.x},${p.y}`; }).join(' ')}
                fill="none" stroke="rgba(255,255,255,.75)" strokeWidth={1.2} vectorEffect="non-scaling-stroke"
                initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.4, ease: 'easeInOut' }}
              />
              {MESH.map((i, k) => {
                const p = at(i);
                return (
                  <motion.circle key={i} cx={p.x} cy={p.y} r={u * 0.35} fill="#FFFFFF"
                    initial={{ opacity: 0, scale: 0 }} animate={{ opacity: step >= 1 ? 0.45 : 0.95, scale: 1 }}
                    style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                    transition={{ type: 'spring', stiffness: 420, damping: 18, delay: 0.25 + k * 0.025 }} />
                );
              })}
            </>
          )}

          {/* 02 피부색 측정 원 */}
          {step >= 1 && skinTags.map((m, k) => {
            const r = m.r ?? Math.max(m.w ?? 0, m.h ?? 0) / 2;
            const cx = m.r !== undefined ? m.x : m.x + (m.w ?? 0) / 2;
            const cy = m.r !== undefined ? m.y : m.y + (m.h ?? 0) / 2;
            return (
              <g key={m.key}>
                <motion.circle cx={cx} cy={cy} r={r * 1.15} fill="none" stroke="#FFFFFF" strokeWidth={1.6} vectorEffect="non-scaling-stroke"
                  initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ duration: 0.6, delay: k * 0.18 }} />
                <motion.circle cx={cx} cy={cy} r={r * 1.15} fill="none" stroke="#FFFFFF" strokeWidth={1} vectorEffect="non-scaling-stroke"
                  style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                  initial={{ scale: 1, opacity: 0.6 }} animate={{ scale: 1.6, opacity: 0 }} transition={{ duration: 1.4, repeat: Infinity, delay: 0.4 + k * 0.18 }} />
              </g>
            );
          })}

          {/* 03 조명 보정 — 흰 기준 맥박 */}
          {step >= 2 && whiteMarks.map((m, k) => {
            const cx = m.r !== undefined ? m.x : m.x + (m.w ?? 0) / 2;
            const cy = m.r !== undefined ? m.y : m.y + (m.h ?? 0) / 2;
            return (
              <motion.circle key={k} cx={cx} cy={cy} r={u * 1.6} fill="none" stroke="#FFFFFF" strokeWidth={1.4} vectorEffect="non-scaling-stroke"
                style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
                initial={{ scale: 0.4, opacity: 1 }} animate={{ scale: 1.8, opacity: 0 }} transition={{ duration: 1.1, repeat: Infinity, delay: k * 0.15 }} />
            );
          })}
        </svg>

        {/* 02 읽은 피부색 꼬리표 */}
        {step >= 1 && result && skinTags.map((m, k) => {
          const c = result.regions[m.key];
          if (!c) return null;
          const cx = m.r !== undefined ? m.x : m.x + (m.w ?? 0) / 2;
          const cy = m.r !== undefined ? m.y : m.y + (m.h ?? 0) / 2;
          // object-cover(4:5) 로 잘린 사진 위 위치(%)
          const pos = coverPos(cx, cy, w, h);
          return (
            <motion.div key={m.key}
              className="absolute flex items-center gap-1.5 bg-white pl-1 pr-2 py-1 shadow-[0_2px_10px_rgba(0,0,0,.12)] pointer-events-none"
              style={{ left: `${pos.x}%`, top: `${pos.y}%`, transform: 'translate(-50%, calc(-100% - 18px))' }}
              initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.3 + k * 0.18 }}>
              <span className="w-3.5 h-3.5" style={{ background: c.hex }} />
              <span className="text-[10px] tracking-[0.06em] text-[#111111] font-medium">{c.hex.toUpperCase()}</span>
            </motion.div>
          );
        })}

        {/* 03 보정값 */}
        {step >= 2 && result && result.whiteUsed !== 'none' && (
          <motion.div className="absolute top-4 right-4 bg-white px-2.5 py-1.5 pointer-events-none"
            initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.35 }}>
            <p className="text-[9px] tracking-[0.18em] text-[#999999]">WHITE BALANCE</p>
            <p className="text-[11px] text-[#111111] font-medium mt-0.5 tabular-nums">
              R {result.gains[0].toFixed(2)} · G {result.gains[1].toFixed(2)} · B {result.gains[2].toFixed(2)}
            </p>
          </motion.div>
        )}

        <span className="absolute left-3 top-3 w-5 h-5 border-l-2 border-t-2 border-white pointer-events-none" />

        {/* 진행 — 사진 아래쪽 (01~03) */}
        <div className="absolute left-0 right-0 bottom-0 px-6 pt-16 pb-5 text-white pointer-events-none" style={{ background: 'linear-gradient(transparent, rgba(10,10,10,.65))' }}>
          <div className="flex items-end justify-between gap-4">
            <p className="text-[44px] leading-none tracking-[-0.04em] tabular-nums" style={{ fontWeight: 200 }}>
              {percent}<span className="text-[16px] ml-1">%</span>
            </p>
            <p className="text-[13px] tracking-[0.02em] pb-1 text-right">{STEPS[step]}</p>
          </div>
          <div className="relative h-px bg-white/30 mt-3">
            <div className="absolute left-0 top-0 h-px bg-white" style={{ width: `${percent}%` }} />
          </div>
        </div>

        {/* 04 12톤 매칭 — 컬러휠 (시안 C) */}
        <AnimatePresence>
          {step === 3 && (
            <motion.div key="wheel" className="absolute inset-0 bg-white flex flex-col items-center pointer-events-none"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.45 }}>
              <p className="mt-[9%] text-[10px] tracking-[0.24em] text-[#999999]">MATCHING 12 TONES</p>
              <span className="w-8 h-px bg-[#111111] mt-2.5" />
              <motion.div className="relative w-[74%] aspect-square mt-[6%]"
                initial={{ scale: 0.86 }} animate={{ scale: 1 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
                {/* 돌아가는 색 고리 — 12톤 × 3칸 */}
                <div className="absolute inset-0" style={{ transform: `rotate(${angle}deg)` }}>
                  {TONES.flatMap((t, i) => toneColors(t.key).slice(0, 3).map((c, k) => (
                    <span key={`${t.key}-${k}`} className="absolute left-1/2 top-1/2 block"
                      style={{
                        width: '9%', height: '3.6%', margin: '-1.8% 0 0 -4.5%', background: c,
                        transform: `rotate(${(i * 3 + k) * 10 + 5}deg) translateY(-1220%) rotate(90deg)`,
                        opacity: !locked || i === topIdx ? 1 : 0.15, transition: 'opacity .4s',
                      }} />
                  )))}
                </div>
                {/* 바늘 */}
                <span className="absolute left-1/2 -top-[3%] w-px h-[11%] bg-[#111111] z-10" />
                {/* 얼굴 원 */}
                <div className="absolute inset-[17%] rounded-full overflow-hidden bg-[#F5F5F5]"
                  style={{ boxShadow: locked ? '0 0 0 6px #fff, 0 0 0 7px #111' : 'none', transition: 'box-shadow .4s' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photoUrl} alt="" className="absolute max-w-none"
                    style={faceCrop ?? { inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
                </div>
              </motion.div>
              <p className="mt-[6%] text-[30px] tracking-[-0.01em] h-[38px]" style={{ fontWeight: 300, color: locked ? '#111111' : '#AAAAAA' }}>
                {hot >= 0 ? TONE_BY_KEY[TONES[hot].key].name : ''}
              </p>
              <p className="text-[12px] text-[#777777] mt-1 h-4">
                {locked && result ? `${TONE_BY_KEY[TONES[topIdx].key].subtitle} · ${Math.round(result.tones[0].pct)}%` : hot >= 0 ? TONE_BY_KEY[TONES[hot].key].subtitle.split(' · ')[0] : ''}
              </p>
              <div className="absolute left-6 right-6 bottom-5">
                <div className="flex items-end justify-between">
                  <p className="text-[32px] leading-none tracking-[-0.04em] tabular-nums text-[#111111]" style={{ fontWeight: 200 }}>
                    {percent}<span className="text-[13px] ml-1">%</span>
                  </p>
                  <p className="text-[12px] text-[#999999] pb-0.5">{locked ? '가장 가까운 톤을 찾았어요' : '12톤과 비교하는 중'}</p>
                </div>
                <div className="relative h-px bg-[#E5E5E5] mt-3">
                  <div className="absolute left-0 top-0 h-px bg-[#111111]" style={{ width: `${percent}%` }} />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 단계 줄 */}
      <ul className="grid grid-cols-4 border-t-2 border-[#111111] mt-5">
        {STEPS.map((label, i) => {
          const ok = i < step || done;
          const now = i === step && !ok;
          return (
            <li key={label} className="px-1 pt-3 pb-1 text-center border-r last:border-r-0 border-[#E5E5E5]">
              <p className="text-[11px] tracking-[0.14em] text-[#999999]">{String(i + 1).padStart(2, '0')}</p>
              <p className={`mt-1 text-[13px] inline-flex items-center gap-1 ${ok || now ? 'text-[#111111]' : 'text-[#BBBBBB]'}`} style={{ fontWeight: now ? 700 : 600 }}>
                {ok && (
                  <motion.span initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }} className="inline-flex">
                    <Check className="w-3.5 h-3.5" strokeWidth={2.4} />
                  </motion.span>
                )}
                {label}
                {now && <span className="animate-pulse">…</span>}
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** 얼굴 원 안에 얼굴이 가운데 꽉 차게 — 사진을 얼마나 키우고 어디로 옮길지 (원 크기 기준 %) */
function faceCircle(points: LandmarkPoint[], w: number, h: number): CSSProperties {
  const xs = FACE_OVAL.map((i) => points[i].x), ys = FACE_OVAL.map((i) => points[i].y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2 + (maxY - minY) * 0.02;
  // 얼굴 세로가 원 지름의 88% 가 되게
  const facePx = Math.max((maxX - minX) * w, (maxY - minY) * h);
  const imgW = (w / facePx) * 88; // 원 지름 대비 사진 가로(%)
  const imgH = imgW * (h / w);
  return { width: `${imgW}%`, height: `${imgH}%`, left: `${50 - cx * imgW}%`, top: `${50 - cy * imgH}%` };
}

/** 사진 좌표 → 4:5 object-cover 상자 위 위치(%) */
function coverPos(x: number, y: number, w: number, h: number) {
  const boxR = 4 / 5;
  if (w / h > boxR) {
    const vw = h * boxR, off = (w - vw) / 2;
    return { x: ((x - off) / vw) * 100, y: (y / h) * 100 };
  }
  const vh = w / boxR, off = (h - vh) / 2;
  return { x: (x / w) * 100, y: ((y - off) / vh) * 100 };
}
