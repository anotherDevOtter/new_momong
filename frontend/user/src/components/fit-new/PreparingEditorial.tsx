'use client';

import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { NavigationButtons } from '@/components/new/NavigationButtons';

// ─────────────────────────────────────────────────────────────────────────
// FIT-NEW 3단계 '준비 중' — 시안 C(원형 링)로 다시 그림 (2026-12-12).
//
//   기존 LoadingStep 은 /fit 이 그대로 쓰므로 건드리지 않고 /fit-new 만 이 화면을 쓴다.
//   라벨 · 제목 → 원형 링(3구간이 차례로 차오름) + 가운데 큰 가는 퍼센트
//   → 가는 진행선 + 3단계 글자(시안 A 모양, 지나간 단계가 진해짐)
//   → 고객 안내 '상담 시작 버튼은 담당 디자이너가 눌러드려요' → 이전 / 상담 시작.
//   (고객이 버튼을 자꾸 눌러서, 디자이너가 누르는 버튼이라고 고객에게 알려준다)
//   자동으로 넘어가지 않고, 디자이너가 버튼을 눌러 상담을 시작한다.
// ─────────────────────────────────────────────────────────────────────────

const STEPS = ['키워드 정리', '스타일 확인', '상담 준비'];
const STEP_MS = 1400;
const TOTAL_MS = STEP_MS * STEPS.length;

// 원형 링 — 반지름 70 의 원을 3구간으로 나눠, 구간 사이에 작은 틈을 둔다
const R = 70;
const CIRC = 2 * Math.PI * R;
const SEG = CIRC / STEPS.length;
const GAP = 4;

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

  const progress = elapsed / TOTAL_MS; // 0 → 1
  const percent = Math.round(progress * 100);
  const step = Math.min(Math.floor(progress * STEPS.length), STEPS.length - 1);
  const ready = percent >= 100;

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-3xl mx-auto px-6 pt-20 pb-24">
        {/* 라벨 · 제목 — 1WAY 머리 */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center"
        >
          <p className="text-xs tracking-[0.2em] text-[#777777] uppercase mb-3">FIT Hair Consulting</p>
          <h1
            className="font-semibold text-[#111111] tracking-[-0.02em]"
            style={{ fontSize: 28, lineHeight: 1.4 }}
          >
            {clientName ? `${clientName} 님을 위한` : '오늘을 위한'}
            <br />
            FIT을 준비하고 있어요
          </h1>
        </motion.div>

        <div className="max-w-lg mx-auto">
          {/* 원형 링 + 가운데 큰 가는 퍼센트 */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.15, duration: 0.6 }}
            className="relative mx-auto mt-12"
            style={{ width: 200, height: 200 }}
          >
            <svg viewBox="0 0 200 200" className="absolute inset-0 -rotate-90" aria-hidden>
              <circle cx="100" cy="100" r={R} fill="none" stroke="#F0F0F0" strokeWidth={2} />
              {STEPS.map((label, i) => {
                const k = Math.max(0, Math.min(1, progress * STEPS.length - i));
                return (
                  <circle
                    key={label}
                    cx="100"
                    cy="100"
                    r={R}
                    fill="none"
                    stroke="#111111"
                    strokeWidth={2}
                    strokeDasharray={`${(SEG - GAP) * k} ${CIRC}`}
                    strokeDashoffset={-SEG * i}
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <p className="text-[#111111] font-extralight tracking-[-0.04em] leading-none" style={{ fontSize: 52 }}>
                {percent}
                <span className="text-[16px] ml-0.5 font-light">%</span>
              </p>
              <p className="mt-2 text-[12px] text-[#777777]">{ready ? '준비 완료' : `${STEPS[step]} 중`}</p>
            </div>
          </motion.div>

          {/* 가는 진행선 + 3단계 글자 (시안 A) — 지나간 단계가 진해진다 */}
          <div className="relative h-px bg-[#E5E5E5] mt-12">
            <div className="absolute left-0 top-0 h-px bg-[#111111]" style={{ width: `${percent}%` }} />
          </div>
          <ul className="flex justify-between mt-3">
            {STEPS.map((label, i) => {
              const on = ready || progress >= (i + 1) / STEPS.length - 0.01;
              return (
                <li
                  key={label}
                  className={`text-[13px] transition-colors duration-300 ${on ? 'text-[#111111] font-semibold' : 'text-[#BBBBBB]'}`}
                >
                  {label}
                </li>
              );
            })}
          </ul>

          <p className="mt-20 text-center text-[13px] text-[#555555] leading-[170%]">
            잠시만 기다려주세요.
            <br />
            &apos;상담 시작&apos; 버튼은 담당 디자이너가 눌러드려요.
          </p>
        </div>

        {/* 안내 문구를 버튼 바로 위로 — 버튼 줄 기본 간격(mt-20)을 조금 당긴다 */}
        <div className="-mt-14">
          <NavigationButtons onBack={onBack} onNext={onNext} nextLabel={ready ? '상담 시작' : '다음'} />
        </div>
      </div>
    </div>
  );
}
