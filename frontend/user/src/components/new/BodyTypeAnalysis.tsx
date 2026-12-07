'use client';

// 체형 진단 — 2WAY·3WAY 상담 화면.
//
// 흐름: ① 부위 6곳 체크 → ② 표가 가장 많은 타입을 추천 → ③ 확정한 타입의 결과 미리보기.
// 디자이너가 타입을 직접 누르면 그 뒤로는 추천이 덮어쓰지 않는다.

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MONO } from './faceAnalysisData';
import { NavigationButtons } from './NavigationButtons';
import {
  BALANCE_ITEMS, BODY_TYPES, BODY_TYPE_INFO,
  suggestType, tally, typeNameOf,
  type BalanceSel, type BodyType, type BodyTypeData,
} from './bodyTypeData';
import { BodyTypeHeadline, BodyTypeResult } from './BodyTypeReport';

interface Props {
  initial?: BodyTypeData | null;
  onChange?: (data: BodyTypeData | null) => void;
  onBack: () => void;
  onNext: () => void;
}

function StepTitle({ num, title, aside }: { num: string; title: string; aside?: string }) {
  return (
    <div className="flex items-baseline justify-between mb-6">
      <div className="flex items-baseline gap-3">
        <span style={{ fontFamily: MONO, fontSize: 10, color: '#AAAAAA', letterSpacing: '0.1em' }}>{num}</span>
        <h3 className="text-[17px] font-semibold text-[#111111] tracking-[-0.01em]">{title}</h3>
      </div>
      {aside && <span style={{ fontFamily: MONO, fontSize: 11, color: '#888882' }}>{aside}</span>}
    </div>
  );
}

export function BodyTypeAnalysis({ initial = null, onChange, onBack, onNext }: Props) {
  const [balance, setBalance] = useState<BalanceSel>(initial?.balance ?? {});
  const [picked, setPicked] = useState<BodyType | null>(initial?.type ?? null);
  // 디자이너가 직접 고른 뒤에는 추천이 바꾸지 않는다.
  // 다시 들어왔을 때는 저장된 타입이 추천과 다를 때만 '직접 선택' 으로 본다.
  const [manual, setManual] = useState<boolean>(
    !!initial?.type && initial.type !== suggestType(initial.balance),
  );

  const votes = tally(balance);
  const suggested = suggestType(balance);
  const checked = Object.keys(balance).length;
  const type: BodyType | null = manual ? picked : suggested;

  useEffect(() => {
    onChange?.(type ? { type, typeName: typeNameOf(type), balance } : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, balance]);

  const choose = (key: keyof BalanceSel, t: BodyType) =>
    setBalance((b) => {
      const next = { ...b };
      if (next[key] === t) delete next[key];   // 한 번 더 누르면 해제
      else next[key] = t;
      return next;
    });

  return (
    <div className="min-h-screen bg-white px-5 sm:px-8 pt-24 pb-40">
      <div className="max-w-3xl mx-auto">
        {/* 머리 */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }} className="mb-14">
          <p style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.28em', color: '#888882', marginBottom: 12 }}>BODY TYPE</p>
          <h2 className="text-[26px] font-light text-[#111111] tracking-[-0.01em] mb-3">체형 진단</h2>
          <p className="text-sm text-[#777777] leading-relaxed">부위별로 가장 가까운 것을 고르면 체형 타입이 정해집니다.</p>
        </motion.div>

        {/* ① 밸런스 체크 */}
        <section className="mb-16">
          <StepTitle num="01" title="밸런스 체크" aside={`${checked} / ${BALANCE_ITEMS.length}`} />
          <div className="border-t border-[#111111]">
            {BALANCE_ITEMS.map((item) => (
              <div key={item.key} className="grid grid-cols-[56px_1fr] sm:grid-cols-[80px_1fr] items-center gap-3 py-3 border-b border-[#EEEEEE]">
                <span className="text-[14px] font-medium text-[#111111]">{item.label}</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {BODY_TYPES.map((t) => {
                    const on = balance[item.key] === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => choose(item.key, t)}
                        className={`min-h-[48px] px-2 py-2 text-[13px] leading-snug border transition-colors ${
                          on
                            ? 'bg-[#111111] border-[#111111] text-white'
                            : 'bg-white border-[#E5E5E5] text-[#555555] hover:border-[#111111]'
                        }`}
                      >
                        {item.options[t]}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ② 체형 타입 */}
        <section className="mb-16">
          <StepTitle num="02" title="체형 타입" aside={manual ? '직접 선택' : suggested ? '자동 추천' : undefined} />
          <div className="grid grid-cols-3 gap-2">
            {BODY_TYPES.map((t) => {
              const info = BODY_TYPE_INFO[t];
              const on = type === t;
              const isSuggested = suggested === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => { setPicked(t); setManual(true); }}
                  className={`text-left p-3.5 sm:p-5 border transition-colors ${
                    on ? 'border-[#111111] bg-[#111111] text-white' : 'border-[#E5E5E5] bg-white text-[#111111] hover:border-[#111111]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <p style={{ fontFamily: MONO, fontSize: 11, letterSpacing: '0.12em' }}>{info.en}</p>
                    {isSuggested && (
                      <span
                        className={`shrink-0 text-[10px] px-1.5 py-0.5 ${on ? 'bg-white text-[#111111]' : 'bg-[#111111] text-white'}`}
                        style={{ letterSpacing: '0.02em' }}
                      >
                        추천
                      </span>
                    )}
                  </div>
                  <p className={`text-[13px] mb-4 ${on ? 'text-white/70' : 'text-[#888888]'}`}>{info.ko}</p>
                  {/* 표 — 6칸 중 몇 칸이 이 타입인지 */}
                  <div className="flex gap-1">
                    {BALANCE_ITEMS.map((_, i) => (
                      <span
                        key={i}
                        className="h-1 flex-1"
                        style={{ background: i < votes[t] ? (on ? '#FFFFFF' : '#111111') : (on ? 'rgba(255,255,255,0.2)' : '#EEEEEE') }}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
          {manual && suggested && suggested !== picked && (
            <button
              type="button"
              onClick={() => setManual(false)}
              className="mt-3 text-[12px] text-[#888888] underline underline-offset-2"
            >
              추천 타입({BODY_TYPE_INFO[suggested].ko})으로 되돌리기
            </button>
          )}
          {!type && checked > 0 && (
            <p className="mt-3 text-[12px] text-[#888888]">동점입니다 — 타입을 직접 골라주세요.</p>
          )}
        </section>

        {/* ③ 결과 미리보기 */}
        <AnimatePresence mode="wait">
          {type && (
            <motion.section
              key={type}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
            >
              <StepTitle num="03" title="결과" />
              <div className="border border-[#E5E5E5] p-6 sm:p-8">
                <div className="pb-8 mb-8 border-b border-[#EEEEEE]">
                  <BodyTypeHeadline type={type} compact />
                </div>
                <BodyTypeResult type={type} />
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        <NavigationButtons onBack={onBack} onNext={onNext} nextDisabled={!type} />
      </div>
    </div>
  );
}
