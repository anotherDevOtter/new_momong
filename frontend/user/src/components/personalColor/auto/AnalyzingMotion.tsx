'use client';

/**
 * 퍼스널컬러 분석 중 모션 — 앱 '얼굴 정밀 분석' 화면(FaceAnalysisProcessing)과 같은 결.
 * 사진 위에 4단계가 차례로 그려진다.
 *  01 얼굴 찾기   — 스캔선 + 얼굴 윤곽·점
 *  02 피부색 읽기 — 볼·이마에 측정 원, 읽은 색 꼬리표
 *  03 조명 보정   — 눈 흰자(흰 기준) 맥박 + 보정값
 *  04 12톤 매칭   — 12톤 색칸이 돌다가 결과 톤에 멈춤
 * 실제 분석은 금방 끝나도 최소 시간(MIN_MS)은 보여 주고, 늦으면 마지막 단계에서 기다린다.
 */

import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Check } from 'lucide-react';
import { TONES, TONE_BY_KEY } from '@/components/personalColor/tones';
import type { LandmarkPoint } from '@/components/new/useFaceLandmarks';
import { REGION_LABEL, type Samples } from '@/lib/personal-color/analyze';
import type { Analysis } from '@/lib/personal-color/skinIris';
import { toneColors } from './pccs';

const STEP_MS = 1300;
const STEPS = ['얼굴 찾기', '피부색 읽기', '조명 보정', '12톤 매칭'];
const MIN_MS = STEP_MS * STEPS.length;
const HOLD_MS = 700;

/** MediaPipe 얼굴 윤곽(silhouette) 점 번호 */
const FACE_OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109, 10];
/** 얼굴 안쪽에 흩뿌릴 점 — 눈·코·입·광대 위주 */
const MESH = [33, 133, 159, 145, 362, 263, 386, 374, 1, 4, 98, 327, 61, 291, 0, 17, 13, 14, 50, 280, 205, 425, 105, 334, 70, 300, 9, 151, 168, 6, 197, 195, 5, 234, 454, 152];

export function AnalyzingMotion({ photoUrl, size, points, samples, result, onFinish, simple = false }: {
  photoUrl: string;
  /** 분석에 쓴 사진 크기(px) — 점·원 좌표가 이 크기 기준 */
  size: { w: number; h: number };
  points: LandmarkPoint[] | null;
  samples: Samples | null;
  result: Analysis | null;
  onFinish: () => void;
  /** 고객이 보는 화면 — 색 코드·보정 숫자 대신 쉬운 말 */
  simple?: boolean;
}) {
  const steps = simple ? STEPS.map((t) => (t === '조명 보정' ? '조명 맞추기' : t)) : STEPS;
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

  // 12톤 매칭 — 마지막 단계 동안 색칸이 돌다가 결과 톤에 멈춘다
  const topIdx = result ? TONES.findIndex((t) => t.key === result.tones[0].key) : 0;
  const matchT = shown - STEP_MS * 3;
  const spinning = step === 3 && !(done || (ready && matchT > STEP_MS * 0.7));
  const hot = step < 3 ? -1 : spinning ? Math.floor(matchT / 85) % TONES.length : topIdx;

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
              <motion.path
                d={faceOutlinePath(points, w, h)}
                fill="none" stroke="rgba(255,255,255,.4)" strokeWidth={1.2} vectorEffect="non-scaling-stroke"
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
              className="absolute flex items-center gap-1.5 bg-white/70 backdrop-blur-sm pl-1 pr-2 py-1 pointer-events-none"
              style={{ left: `${pos.x}%`, top: `${pos.y}%`, transform: 'translate(-50%, calc(-100% - 18px))' }}
              initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.3 + k * 0.18 }}>
              <span className="w-3.5 h-3.5" style={{ background: c.hex }} />
              <span className="text-[10px] tracking-[0.06em] text-[#111111] font-medium">{simple ? REGION_LABEL[m.key] : c.hex.toUpperCase()}</span>
            </motion.div>
          );
        })}

        {/* 03 보정값 */}
        {step >= 2 && result && result.whiteUsed !== 'none' && (
          <motion.div className="absolute top-4 right-4 bg-white/70 backdrop-blur-sm px-2.5 py-1.5 pointer-events-none"
            initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.35 }}>
            <p className="text-[9px] tracking-[0.18em] text-[#555555]">{simple ? 'LIGHT' : 'WHITE BALANCE'}</p>
            <p className="text-[11px] text-[#111111] font-medium mt-0.5 tabular-nums">
              {simple ? '조명 색을 맞추고 있어요' : `R ${result.gains[0].toFixed(2)} · G ${result.gains[1].toFixed(2)} · B ${result.gains[2].toFixed(2)}`}
            </p>
          </motion.div>
        )}

        <span className="absolute left-3 top-3 w-5 h-5 border-l-2 border-t-2 border-white pointer-events-none" />

        {/* 진행 — 사진 아래쪽 */}
        <div className="absolute left-0 right-0 bottom-0 px-6 pt-16 pb-5 text-white pointer-events-none" style={{ background: 'linear-gradient(transparent, rgba(10,10,10,.65))' }}>
          {/* 04 12톤 색칸 */}
          <div className="grid grid-cols-12 gap-[3px] mb-4" style={{ opacity: step >= 3 ? 1 : 0.25, transition: 'opacity .4s' }}>
            {TONES.map((t, i) => (
              <motion.span key={t.key} className="h-5 block"
                style={{ background: toneColors(t.key)[0] }}
                animate={{ scaleY: i === hot ? 1.5 : 1, opacity: hot < 0 || i === hot ? 1 : 0.35 }}
                transition={{ duration: 0.12 }} />
            ))}
          </div>
          <div className="flex items-end justify-between gap-4">
            <p className="text-[44px] leading-none tracking-[-0.04em] tabular-nums" style={{ fontWeight: 200 }}>
              {percent}<span className="text-[16px] ml-1">%</span>
            </p>
            <p className="text-[13px] tracking-[0.02em] pb-1 text-right">
              {step === 3 && hot >= 0 ? TONE_BY_KEY[TONES[hot].key].subtitle.split(' · ')[0] : steps[step]}
            </p>
          </div>
          <div className="relative h-px bg-white/30 mt-3">
            <div className="absolute left-0 top-0 h-px bg-white" style={{ width: `${percent}%` }} />
          </div>
        </div>
      </div>

      {/* 단계 줄 */}
      <ul className="grid grid-cols-4 border-t-2 border-[#111111] mt-5">
        {steps.map((label, i) => {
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

/**
 * 얼굴선 — MediaPipe 윤곽은 이마 위쪽이 낮고 각지게 잘려서(머리선까지 안 감), 눈썹 위 점들을
 * 높이에 비례해 조금 끌어올리고 부드러운 곡선으로 잇는다.
 */
function faceOutlinePath(points: LandmarkPoint[], w: number, h: number) {
  const pts = FACE_OVAL.slice(0, -1).map((i) => ({ x: points[i].x * w, y: points[i].y * h }));
  const browY = ((points[105].y + points[334].y) / 2) * h;
  const topY = points[10].y * h, chinY = points[152].y * h;
  const lift = (chinY - topY) * 0.07;
  const lifted = pts.map((p) => {
    if (p.y >= browY) return p;
    const k = (browY - p.y) / Math.max(1, browY - topY); // 0(눈썹) ~ 1(이마 꼭대기)
    return { x: p.x, y: p.y - lift * Math.sqrt(k) };
  });
  // 닫힌 Catmull-Rom → 베지어
  const n = lifted.length, P = (i: number) => lifted[(i + n) % n];
  let d = `M${P(0).x.toFixed(1)},${P(0).y.toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += `C${c1.x.toFixed(1)},${c1.y.toFixed(1)} ${c2.x.toFixed(1)},${c2.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d + 'Z';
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
