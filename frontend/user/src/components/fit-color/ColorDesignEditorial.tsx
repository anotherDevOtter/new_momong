'use client';

import { useState, type CSSProperties } from 'react';
import { motion } from 'motion/react';
import { NavigationButtons } from '@/components/new/NavigationButtons';
import { MONO } from '@/components/new/faceAnalysisData';
import { Block, SixMonthPlanInput, toCycleMonths } from '@/components/fit-new/SixMonthPlan';
import { tonesOf, toneNames } from '@/components/fit-color/fitColorData';
import type { DesignCycleGuide, FitColorPick, FitColorResult, NextDirection, SixMonthCycle, TodayDesign } from '@/types';

// ─────────────────────────────────────────────────────────────────────────
// FIT 컬러컨설팅 02단계 — 오늘의 컬러 디자인 · 다음 컬러 방향 · 관리 주기 (2026-12-12)
//
//   앞 단계(2WAY 와 같은 퍼스널 컬러 분석)에서 고른 톤을 받아서
//     1. 추천 헤어 컬러 — 진단 톤마다 추천 컬러 사진(tones.ts 의 hair) 중 오늘 컬러를 고른다
//     2. 오늘의 컬러 시술 — 톤다운 · 톤업 · 뿌리 · 탈색 · 현재 상태 유지 (FIT 오늘의 디자인 '컬러' 와 같은 사진·값)
//     3. 다음 컬러 방향 — 컬러 변화 + 그 밖의 방향 (FIT NEXT DIRECTION 과 같은 칸)
//     4. 오늘의 시술 → 6개월 관리 주기 자동 생성 (FIT-NEW SixMonthPlanInput 그대로)
//   1WAY 신규 톤: 작은 영문 라벨 → 큰 한글 제목 → 짧은 선 → 회색 안내문, 섹션은 Block.
//   다음으로: 추천 헤어 컬러 1개 이상 + 오늘의 컬러 시술 1개 이상.
// ─────────────────────────────────────────────────────────────────────────

const COLOR_WORK = ['톤다운', '톤업', '뿌리', '탈색', '현재 상태 유지'];
const COLOR_WORK_PHOTO: Record<string, string> = {
  톤다운: 'tonedown', 톤업: 'toneup', 뿌리: 'roots', 탈색: 'bleach', '현재 상태 유지': 'keep',
};
const NEXT_COLOR_OPTIONS = ['톤업', '톤다운', '탈색', '특수컬러'];
const NEXT_OTHER_OPTIONS = ['뿌리 리터치', '컬러 유지 관리', '손상도 회복 후 컬러 확장', '퍼스널 컬러 안에서 톤 변화'];

const INK = '#111111';
const SUB = '#777777';
const MUTE = '#999999';
const LINE = '#E5E5E5';
const SOFT = '#F0F0F0';
const PAPER = '#F7F7F7';

interface Props {
  personalColor: FitColorResult | null;
  hairColors: FitColorPick[];
  todayDesign: TodayDesign;
  nextDirection: NextDirection;
  cycle?: SixMonthCycle;
  clientName: string;
  gender: 'female' | 'male' | '';
  onHairColorsChange: (picks: FitColorPick[]) => void;
  onTodayDesignChange: (data: TodayDesign) => void;
  onNextDirectionChange: (data: NextDirection) => void;
  onCycleChange: (guide: DesignCycleGuide) => void;
  onNext: () => void;
  onBack: () => void;
}

export function ColorDesignEditorial({
  personalColor, hairColors, todayDesign, nextDirection, cycle, clientName, gender,
  onHairColorsChange, onTodayDesignChange, onNextDirectionChange, onCycleChange, onNext, onBack,
}: Props) {
  const tones = tonesOf(personalColor);
  const [memoOpen, setMemoOpen] = useState(false);
  const isValid = hairColors.length > 0 && todayDesign.color.length > 0;

  const isPicked = (tone: string, label: string) => hairColors.some((p) => p.tone === tone && p.label === label);
  const togglePick = (tone: string, label: string) =>
    onHairColorsChange(
      isPicked(tone, label)
        ? hairColors.filter((p) => !(p.tone === tone && p.label === label))
        : [...hairColors, { tone, label }],
    );

  const toggleWork = (v: string) =>
    onTodayDesignChange({
      ...todayDesign,
      color: todayDesign.color.includes(v) ? todayDesign.color.filter((c) => c !== v) : [...todayDesign.color, v],
    });

  // 처음 들어오면 '전체 염색' 을 오늘의 시술로 미리 골라 둔다 — 컬러 코스라서. 디자이너가 바꿀 수 있다
  const planInitial: SixMonthCycle = cycle ?? {
    todayServices: ['COLOR'],
    todayDetails: {},
    gender: gender || 'female',
    nextCare: null,
    nextDesign: null,
    cycleEvents: [],
  };

  const firstPick = hairColors[0]?.label;

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-3xl mx-auto px-6 pt-20 pb-24">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center mb-16"
        >
          <p className="text-xs tracking-[0.2em] text-[#777777] uppercase mb-3">Today Color Design</p>
          <h1 className="font-semibold text-[#111111] tracking-[-0.02em] mb-4" style={{ fontSize: 28, lineHeight: 1.3 }}>
            오늘의 컬러 디자인
          </h1>
          <div className="w-10 h-px bg-[#111111] mx-auto mb-4" />
          <p className="text-[13px] text-[#555555] leading-[170%]">
            진단한 퍼스널 컬러에 맞춰 오늘의 컬러와 다음 방향, 관리 주기를 정리해주세요.
          </p>
        </motion.div>

        <div style={{ borderTop: `1px solid ${INK}` }}>
          {/* 1. 추천 헤어 컬러 — 진단 톤마다 */}
          <Block
            title="추천 헤어 컬러"
            en="RECOMMENDED HAIR COLOR"
            aside={<span className="text-xs text-[#999999]">{hairColors.length > 0 ? `${hairColors.length}개 선택` : '필수'}</span>}
          >
            {tones.length === 0 ? (
              <p className="text-[13px] text-[#BBBBBB]">앞 단계에서 퍼스널 컬러 톤을 먼저 골라주세요.</p>
            ) : (
              <div className="space-y-8">
                {tones.map((t) => (
                  <div key={t.key}>
                    <div className="flex items-baseline gap-3 mb-3">
                      <p style={{ fontSize: 15, fontWeight: 600, color: INK }}>{t.name}</p>
                      <p style={{ fontSize: 12, color: MUTE }}>추천 · {t.pick}</p>
                    </div>
                    <div className="grid grid-cols-4 gap-2.5">
                      {t.hair.map((h) => {
                        const on = isPicked(t.key, h.label);
                        return (
                          <button
                            key={h.label}
                            type="button"
                            onClick={() => togglePick(t.key, h.label)}
                            aria-pressed={on}
                            style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'center' }}
                          >
                            <div style={{
                              position: 'relative', aspectRatio: '1', overflow: 'hidden', background: PAPER, marginBottom: 8,
                              outline: on ? `2px solid ${INK}` : '2px solid transparent', outlineOffset: -2,
                            }}>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={h.src} alt={h.label} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                              {h.label === t.pick && (
                                <span style={{ position: 'absolute', left: 6, top: 6, fontFamily: MONO, fontSize: 8.5, letterSpacing: '0.16em', background: '#FFFFFF', color: INK, padding: '2px 5px' }}>
                                  PICK
                                </span>
                              )}
                              {on && <Check />}
                            </div>
                            <p style={{ fontSize: 12.5, fontWeight: on ? 600 : 400, color: on ? INK : SUB }}>{h.label}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Block>

          {/* 2. 오늘의 컬러 시술 */}
          <Block
            title="오늘의 컬러 시술"
            en="COLOR WORK"
            aside={
              <div className="flex items-center gap-4 text-xs">
                <span className="text-[#999999]">{todayDesign.color.length > 0 ? `${todayDesign.color.length}개 선택` : '필수'}</span>
                <button
                  type="button"
                  onClick={() => setMemoOpen((o) => !o)}
                  style={{ color: todayDesign.colorMemo ? INK : MUTE, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                >
                  {todayDesign.colorMemo ? '메모 ✓' : '+ 메모'}
                </button>
              </div>
            }
          >
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${COLOR_WORK.length}, minmax(0, 120px))`, justifyContent: 'center', gap: 10 }}>
              {COLOR_WORK.map((opt) => {
                const on = todayDesign.color.includes(opt);
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => toggleWork(opt)}
                    aria-pressed={on}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, textAlign: 'center', alignSelf: 'start' }}
                  >
                    <div style={{
                      position: 'relative', overflow: 'hidden', aspectRatio: '2/3', marginBottom: 10, background: PAPER,
                      outline: on ? `2px solid ${INK}` : '2px solid transparent', outlineOffset: -2,
                    }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/new/style/color-${COLOR_WORK_PHOTO[opt]}.png`} alt={opt} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', filter: on ? 'none' : 'brightness(0.93)' }} />
                      {on && <Check />}
                    </div>
                    <p style={{ fontSize: 13, fontWeight: on ? 600 : 400, color: on ? INK : SUB }}>{opt}</p>
                  </button>
                );
              })}
            </div>
            {memoOpen ? (
              <input
                type="text"
                autoFocus
                value={todayDesign.colorMemo}
                onChange={(e) => onTodayDesignChange({ ...todayDesign, colorMemo: e.target.value })}
                placeholder="세부사항 메모 (약제 · 레벨 · 컬러 디테일)"
                aria-label="컬러 메모"
                style={{ marginTop: 14, width: '100%', padding: '8px 10px', fontSize: 13, fontFamily: 'inherit', color: INK, background: '#FFFFFF', border: `1px solid ${LINE}`, borderRadius: 4, outline: 'none' }}
              />
            ) : todayDesign.colorMemo ? (
              <p style={{ fontSize: 12, color: SUB, marginTop: 12 }}>{todayDesign.colorMemo}</p>
            ) : null}

            {/* 자동 문장 — 리포트에도 같은 뜻으로 들어간다 */}
            {tones.length > 0 && (
              <div className="mt-8 rounded-lg bg-[#FAFAFA] px-5 py-4 text-[13px] text-[#555555] leading-[170%]">
                <strong className="font-semibold text-[#111111]">{clientName || '고객'}</strong>님은{' '}
                <strong className="font-semibold text-[#111111]">{toneNames(personalColor)}</strong> 타입이에요.
                {firstPick ? (
                  <> 오늘은 <strong className="font-semibold text-[#111111]">{firstPick}</strong> 계열로 피부톤이 가장 맑아 보이는 컬러를 제안했어요.</>
                ) : (
                  <> 추천 헤어 컬러 중 오늘의 컬러를 골라주세요.</>
                )}
              </div>
            )}
          </Block>

          {/* 3. 다음 컬러 방향 (선택) */}
          <Block title="다음 컬러 방향" en="NEXT DIRECTION" aside={<span className="text-xs text-[#999999]">선택</span>}>
            <OptionRow
              label="컬러 변화" en="COLOR" options={NEXT_COLOR_OPTIONS} selected={nextDirection.colorChange}
              onChange={(v) => onNextDirectionChange({ ...nextDirection, colorChange: v })}
            />
            <OptionRow
              label="그 밖의 방향" en="OTHERS" options={NEXT_OTHER_OPTIONS} selected={nextDirection.others}
              onChange={(v) => onNextDirectionChange({ ...nextDirection, others: v })}
            />
          </Block>

          {/* 4. 오늘의 시술 → 6개월 관리 주기 (FIT-NEW 와 같은 계산) */}
          <SixMonthPlanInput
            initial={planInitial}
            gender={gender}
            onChange={(c) => onCycleChange({ selectedMonths: toCycleMonths(c.cycleEvents), cycle: c })}
          />
        </div>

        <NavigationButtons onBack={onBack} onNext={onNext} nextDisabled={!isValid} />
      </div>
    </div>
  );
}

function Check() {
  return (
    <div style={{ position: 'absolute', top: 6, right: 6, width: 18, height: 18, background: INK, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <span style={{ color: '#FFFFFF', fontSize: 12, fontWeight: 700 }}>✓</span>
    </div>
  );
}

function boxStyle(on: boolean): CSSProperties {
  return {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    height: 34, padding: '0 14px', borderRadius: 4, fontSize: 12.5, fontFamily: 'inherit',
    border: `1px solid ${on ? INK : LINE}`, background: on ? PAPER : '#FFFFFF',
    color: on ? INK : SUB, fontWeight: on ? 600 : 400, cursor: 'pointer', transition: 'all 0.15s',
  };
}

/** 표 한 줄 — 왼쪽 항목, 오른쪽 선택 박스 (여러 개 고르기). FIT TODAY DESIGN 의 NEXT DIRECTION 과 같은 모양 */
function OptionRow({ label, en, options, selected, onChange }: {
  label: string; en: string; options: string[]; selected: string[]; onChange: (v: string[]) => void;
}) {
  const toggle = (opt: string) => onChange(selected.includes(opt) ? selected.filter((s) => s !== opt) : [...selected, opt]);
  return (
    <div style={{ display: 'flex', gap: 12, padding: '10px 0', borderBottom: `1px solid ${SOFT}` }}>
      <div style={{ width: 84, flexShrink: 0, paddingTop: 4 }}>
        <p style={{ fontSize: 13, fontWeight: 600, color: INK }}>{label}</p>
        <p style={{ fontSize: 10, letterSpacing: '0.16em', color: MUTE, marginTop: 2 }}>{en}</p>
      </div>
      <div style={{ flex: 1, display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
        {options.map((opt) => {
          const on = selected.includes(opt);
          return (
            <button key={opt} type="button" onClick={() => toggle(opt)} aria-pressed={on} style={boxStyle(on)}>
              {opt}
            </button>
          );
        })}
      </div>
    </div>
  );
}
