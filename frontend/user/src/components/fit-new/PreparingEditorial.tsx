'use client';

import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Check } from 'lucide-react';
import { NavigationButtons } from '@/components/new/NavigationButtons';

// ─────────────────────────────────────────────────────────────────────────
// FIT-NEW 3단계 '준비 중' — 1WAY 신규 '분석 중' 화면(FaceAnalysisProcessing)과 같은 결 (2026-12-12).
//
//   기존 LoadingStep 은 /fit 이 그대로 쓰므로 건드리지 않고 /fit-new 만 이 화면을 쓴다.
//   라벨 · 제목 · 선 · 안내 → 큰 가는 퍼센트 + 가는 진행선 → 3단계 줄(하나씩 ✓) → 이전 / 다음.
//   기존처럼 자동으로 넘어가지 않고, 디자이너가 '다음' 을 눌러 상담을 시작한다.
// ─────────────────────────────────────────────────────────────────────────

const STEPS = ['키워드 정리', '스타일 확인', '상담 준비'];
const STEP_MS = 1200;
const TOTAL_MS = STEP_MS * STEPS.length;

interface Props {
  clientName: string;
  onNext: () => void;
  onBack: () => void;
}

export function PreparingEditorial({ clientName, onNext, onBack }: Props) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(now - start, TOTAL_MS);
      setElapsed(t);
      if (t < TOTAL_MS) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const percent = Math.round((elapsed / TOTAL_MS) * 100);
  const step = Math.min(Math.floor(elapsed / STEP_MS), STEPS.length - 1);
  const ready = percent >= 100;

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-3xl mx-auto px-6 pt-20 pb-24">
        {/* 라벨 · 제목 · 설명 — 1WAY 머리 */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center mb-16"
        >
          <p className="text-xs tracking-[0.2em] text-[#777777] uppercase mb-3">FIT Hair Consulting</p>
          <h1
            className="font-semibold text-[#111111] tracking-[-0.02em] mb-4"
            style={{ fontSize: 28, lineHeight: 1.4 }}
          >
            {clientName ? `${clientName} 님을 위한` : '오늘을 위한'}
            <br />
            FIT을 준비하고 있어요
          </h1>
          <div className="w-10 h-px bg-[#111111] mx-auto mb-4" />
          <p className="text-[13px] text-[#555555] leading-[170%]">
            잠시만 기다려주세요. 담당 디자이너가 곧 이어 상담을 도와드립니다.
          </p>
        </motion.div>

        <div className="max-w-lg mx-auto">
          {/* 큰 가는 퍼센트 + 가는 진행선 */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.15, duration: 0.6 }}
            className="text-center"
          >
            <p className="text-[#111111] font-extralight tracking-[-0.03em] leading-none" style={{ fontSize: 64 }}>
              {percent}
              <span className="text-[18px] ml-1 font-light">%</span>
            </p>
          </motion.div>

          {/* 진행선 = 3단계 줄의 윗선 (회색 바탕에 검정이 차오름) */}
          <div className="relative h-px bg-[#E5E5E5] mt-10">
            <div className="absolute left-0 top-0 h-px bg-[#111111]" style={{ width: `${percent}%` }} />
          </div>

          {/* 3단계 줄 — 1WAY 분석 중 화면과 같은 모양 */}
          <ul className="grid grid-cols-3">
            {STEPS.map((label, i) => {
              const done = i < step || ready;
              const now = i === step && !done;
              return (
                <li key={label} className="px-1 pt-3 pb-1 text-center border-r last:border-r-0 border-[#E6E3DE]">
                  <p className="text-[11px] tracking-[0.14em] text-[#777777]">{String(i + 1).padStart(2, '0')}</p>
                  <p
                    className={`mt-1 text-[14px] inline-flex items-center gap-1 ${done || now ? 'text-[#111111]' : 'text-[#B3AEA8]'}`}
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

        <NavigationButtons onBack={onBack} onNext={onNext} nextLabel={ready ? '상담 시작' : '다음'} />
      </div>
    </div>
  );
}
