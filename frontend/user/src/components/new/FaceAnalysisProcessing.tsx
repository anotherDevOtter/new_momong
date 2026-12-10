'use client';

import { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { Lock, Check } from 'lucide-react';
import { useFaceLandmarks, type LandmarkPoint } from './useFaceLandmarks';

interface FaceAnalysisProcessingProps {
  /** 방금 찍은 얼굴 사진. 없으면(개발용 건너뛰기 등) 빈 칸에 단계만 진행된다 */
  facePhotoUrl?: string | null;
  onComplete: () => void;
}

/** 단계 하나에 걸리는 시간 */
const STEP_MS = 1800;
const STEPS = ['위치 찾기', '비율 계산', '타입 정하기'];
/** 마지막 단계가 끝난 뒤 다음 화면으로 넘어가기 전 잠깐 멈춤 */
const HOLD_MS = 600;
const TOTAL_MS = STEP_MS * STEPS.length;

/**
 * 얼굴 위에 찍을 점 (MediaPipe 468점 번호). 시안 C′ 와 같은 12점:
 * 눈썹 2 · 눈 2 · 코끝 · 입꼬리 2 · 광대 2 · 턱 2 · 턱끝
 */
const DOTS = [105, 334, 159, 386, 1, 61, 291, 234, 454, 172, 397, 152];
/** 점을 잇는 선 */
const LINES: number[][] = [
  [105, 334],
  [159, 386],
  [159, 1, 386],
  [61, 0, 291],
  [234, 172, 152, 397, 454],
];

/**
 * 분석 중 화면 (1WAY 신규 코스).
 * 시안 C′(docs/face-capture-editorial-drafts.html) — 촬영 화면과 같은 자리에 같은 크기 사진,
 * 그 위에 얼굴 점·선이 하나씩 그려지고 아래쪽에 진행 퍼센트, 사진 밑에 3단계 줄.
 */
export function FaceAnalysisProcessing({ facePhotoUrl, onComplete }: FaceAnalysisProcessingProps) {
  const [elapsed, setElapsed] = useState(0);
  const { points } = useFaceLandmarks(facePhotoUrl);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);

  // 진행 시간 (퍼센트와 단계 둘 다 여기서 나온다)
  useEffect(() => {
    const start = performance.now();
    const id = setInterval(() => setElapsed(Math.min(TOTAL_MS, performance.now() - start)), 80);
    return () => clearInterval(id);
  }, []);

  const doneRef = useRef(false);
  useEffect(() => {
    if (elapsed < TOTAL_MS || doneRef.current) return;
    doneRef.current = true;
    const t = setTimeout(onComplete, HOLD_MS);
    return () => clearTimeout(t);
  }, [elapsed, onComplete]);

  const percent = Math.round((elapsed / TOTAL_MS) * 100);
  const step = Math.min(STEPS.length - 1, Math.floor(elapsed / STEP_MS));

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="min-h-screen bg-white flex flex-col"
    >
      <div className="flex-1 pt-20 px-6 pb-8">
        <div className="max-w-3xl mx-auto flex flex-col h-full">
          {/* 라벨 · 제목 · 설명 — 촬영 화면과 같은 높이 */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-center mb-8"
          >
            <p className="text-xs tracking-[0.2em] text-[#777777] uppercase mb-3">
              Analyzing
            </p>
            <h1 className="font-semibold text-[#292625] tracking-[-0.02em] mb-4" style={{ fontSize: 28, lineHeight: 1.3 }}>
              얼굴 정밀 분석 하고 있어요
            </h1>
            <div className="w-10 h-px bg-[#4B2928] mx-auto mb-4" />
            <p className="text-[13px] text-[#555555] leading-[170%]">
              보통 10초 안에 끝나요. 화면을 그대로 두세요.
            </p>
          </motion.div>

          <div className="w-full max-w-lg mx-auto">
            {/* 사진 칸 — 촬영 화면과 같은 크기 (4:5) */}
            <div className="relative w-full aspect-[4/5] overflow-hidden bg-[#FAFAF8]">
              {facePhotoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={facePhotoUrl}
                  alt="분석 중인 얼굴 사진"
                  className="absolute inset-0 w-full h-full object-cover"
                  onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
                />
              )}

              {/* 스캔선 */}
              <motion.div
                className="absolute left-[10%] right-[10%] h-px pointer-events-none"
                style={{ background: 'linear-gradient(90deg,transparent,rgba(255,255,255,.95),transparent)', boxShadow: '0 0 12px rgba(255,255,255,.8)' }}
                initial={{ top: '14%' }}
                animate={{ top: ['14%', '82%', '14%'] }}
                transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
              />

              {points && natural && <FaceMarks points={points} w={natural.w} h={natural.h} />}

              {/* 모서리 표시 */}
              <span className="absolute left-2.5 top-2.5 w-5 h-5 border-l-2 border-t-2 border-[#292625] pointer-events-none" />

              {/* 진행 퍼센트 — 사진 아래쪽에 겹쳐서 */}
              <div
                className="absolute left-0 right-0 bottom-0 px-6 pt-14 pb-5 text-white"
                style={{ background: 'linear-gradient(transparent, rgba(10,10,10,.6))' }}
              >
                <p className="text-[44px] leading-none tracking-[-0.04em]" style={{ fontWeight: 200 }}>
                  {percent}
                  <span className="text-[16px] ml-1">%</span>
                </p>
                <div className="relative h-px bg-white/30 mt-3">
                  <div className="absolute left-0 top-0 h-px bg-white" style={{ width: `${percent}%` }} />
                </div>
              </div>
            </div>

            {/* 단계 줄 — 촬영 화면 체크 줄과 같은 자리 */}
            <ul className="grid grid-cols-3 border-t-2 border-[#292625] mt-5">
              {STEPS.map((label, i) => {
                const done = i < step || percent >= 100;
                const now = i === step && !done;
                return (
                  <li key={label} className="px-1 pt-3 pb-1 text-center border-r last:border-r-0 border-[#E6E3DE]">
                    <p className="text-[11px] tracking-[0.14em] text-[#777777]">{String(i + 1).padStart(2, '0')}</p>
                    <p
                      className={`mt-1 text-[14px] inline-flex items-center gap-1 ${done || now ? 'text-[#292625]' : 'text-[#B3AEA8]'}`}
                      style={{ fontWeight: now ? 700 : 600 }}
                    >
                      {done && (
                        <motion.span
                          initial={{ scale: 0, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{ type: 'spring', stiffness: 500, damping: 18 }}
                          className="inline-flex"
                        >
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

          <p className="flex items-center justify-center gap-1.5 text-[12px] text-[#777777] mt-10">
            <Lock className="w-3 h-3" strokeWidth={1.5} />
            사진은 분석 외 용도로 저장되지 않습니다.
          </p>
        </div>
      </div>
    </motion.div>
  );
}

/** 얼굴 점·선. 사진과 같은 비율의 좌표계에 그려 object-cover 로 잘린 사진과 겹치게 한다 */
function FaceMarks({ points, w, h }: { points: LandmarkPoint[]; w: number; h: number }) {
  const at = (i: number) => ({ x: points[i].x * w, y: points[i].y * h });
  const r = Math.max(w, h) / 160;
  return (
    <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice">
      {LINES.map((ids, li) => (
        <motion.polyline
          key={li}
          points={ids.map((i) => { const p = at(i); return `${p.x},${p.y}`; }).join(' ')}
          fill="none"
          stroke="rgba(255,255,255,.8)"
          strokeWidth={1.2}
          vectorEffect="non-scaling-stroke"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.2, delay: 1 + li * 0.25, ease: 'easeOut' }}
        />
      ))}
      {DOTS.map((i, k) => {
        const p = at(i);
        return (
          <motion.circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={r}
            fill="#FFFFFF"
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
            transition={{ type: 'spring', stiffness: 500, damping: 16, delay: 0.2 + k * 0.08 }}
          />
        );
      })}
    </svg>
  );
}
