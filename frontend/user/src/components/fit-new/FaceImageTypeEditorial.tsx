'use client';

import Image from 'next/image';
import { motion } from 'motion/react';
import { NavigationButtons } from '@/components/new/NavigationButtons';
import { MONO } from '@/components/new/faceAnalysisData';
import type { FaceImageType } from '@/types';
import femaleWarmImg from '@/assets/329284aaf7eef2dfe18e02a05fa4e3e1dc8091ef.png';
import femaleCoolImg from '@/assets/ed209c39c246311dabdb6ca823daf3217eb1a486.png';
import maleWarmImg from '@/assets/a70500818236e88ff485c4e2f79f44d028e26565.png';
import maleCoolImg from '@/assets/a687d012677038a8898c766546fda97c71da3b3c.png';

// ─────────────────────────────────────────────────────────────────────────
// FIT-NEW 5단계 '얼굴 & 이미지 타입 분석' — 1WAY 신규 톤으로 다시 그린 화면 (2026-12-12).
//
//   기존 FaceImageTypeStep 은 /fit 이 그대로 쓰므로 건드리지 않고,
//   /fit-new 만 이 화면을 쓴다. 담는 값(faceImageType.type · features.*)과
//   선택지 글자, 예시 사진, '다음' 막는 조건은 기존과 똑같다.
//
//   1WAY 톤: 작은 영문 라벨 → 큰 한글 제목 → 짧은 선 → 회색 안내문,
//            섹션은 제목이 위(작은 영문 라벨 + 큰 한글 제목), 그 아래 내용 — 1WAY 최신 모양.
//            첫 섹션 위 검정 선, 테두리만 있는 버튼(고르면 검정 테두리),
//            검정 띠였던 요약은 옅은 회색 상자로. 아래 '이전 / 다음 →' 버튼(NavigationButtons).
// ─────────────────────────────────────────────────────────────────────────

interface Props {
  data: FaceImageType;
  gender: 'female' | 'male';
  onChange: (data: FaceImageType) => void;
  onNext: () => void;
  onBack: () => void;
}

type FeatureKey = keyof FaceImageType['features'];

// 기존 화면과 같은 선택지 — 왼쪽부터 WARM / NEUTRAL / COOL 순서
const FEATURES: { key: FeatureKey; label: string; options: [string, string, string] }[] = [
  { key: 'face', label: '윤곽', options: ['둥근', '중간', '각진'] },
  { key: 'eyebrows', label: '눈썹', options: ['둥근 내려간', '중간', '각진 올라간'] },
  { key: 'eyes', label: '눈', options: ['둥근 내려간 눈', '중간', '직선 올라간 눈'] },
  { key: 'nose', label: '코', options: ['둥근 코', '중간', '뾰족한 코'] },
  { key: 'lips', label: '입술', options: ['도톰', '중간', '얇은'] },
];

const TYPES = ['WARM', 'NEUTRAL', 'COOL'] as const;

const interpretationType = (type: string, gender: 'female' | 'male') => {
  const map: Record<string, string> = {
    warm: gender === 'female' ? '귀여운, 사랑스러운, 부드러운' : '귀여운, 부드러운, 친근한',
    neutral: '자연스러운, 균형잡힌',
    cool: gender === 'female' ? '세련된, 시크한, 우아한' : '세련된, 시크한, 지적인',
  };
  return map[type] || '';
};

const btn = (on: boolean) =>
  'h-11 rounded-lg border text-[14px] transition-colors ' +
  (on
    ? 'border-[#111111] text-[#111111] font-semibold'
    : 'border-[#E5E5E5] text-[#888888] hover:border-[#111111] hover:text-[#111111]');

// 섹션 — 제목이 위(1WAY NextDirection 의 Block 과 같은 모양)
function Block({ title, en, aside, last, children }: {
  title: string; en: string; aside?: React.ReactNode; last?: boolean; children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-5" style={{ padding: '30px 0', borderBottom: last ? 'none' : '1px solid #E5E5E5' }}>
      <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
        <div>
          <p style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.22em', color: '#AAAAAA', marginBottom: 12 }}>{en}</p>
          <h2 style={{ fontSize: 24, fontWeight: 600, color: '#111111', letterSpacing: '-0.02em', lineHeight: 1.25 }}>{title}</h2>
        </div>
        {aside && <div className="ml-auto">{aside}</div>}
      </div>
      <div style={{ minWidth: 0 }}>{children}</div>
    </section>
  );
}

export function FaceImageTypeEditorial({ data, gender, onChange, onNext, onBack }: Props) {
  // 기존과 같은 조건 — 전체 타입 + 이목구비 5개를 모두 골라야 '다음'
  const isValid =
    data.type &&
    data.features.face &&
    data.features.eyebrows &&
    data.features.eyes &&
    data.features.nose &&
    data.features.lips;

  const examples = [
    {
      label: 'WARM',
      sub: gender === 'female' ? '귀여운·부드러움' : '부드러운·친근함',
      img: gender === 'female' ? femaleWarmImg : maleWarmImg,
    },
    {
      label: 'COOL',
      sub: gender === 'female' ? '세련·시크함' : '세련·지적임',
      img: gender === 'female' ? femaleCoolImg : maleCoolImg,
    },
  ];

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
          <p className="text-xs tracking-[0.2em] text-[#777777] uppercase mb-3">Image Type</p>
          <h1
            className="font-semibold text-[#111111] tracking-[-0.02em] mb-4"
            style={{ fontSize: 28, lineHeight: 1.3 }}
          >
            얼굴 & 이미지 타입 분석
          </h1>
          <div className="w-10 h-px bg-[#111111] mx-auto mb-4" />
          <p className="text-[13px] text-[#555555] leading-[170%]">
            현재 얼굴이 주는 이미지를 분석합니다.
          </p>
        </motion.div>

        {/* 예시 사진 — 상자 없이 사진 + 작은 설명 */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.5 }}
          className="mb-16"
        >
          <p className="text-center text-xs tracking-[0.15em] text-[#999999] mb-5">
            {gender === 'female' ? '여성' : '남성'} 이미지 타입 예시
          </p>
          {/* 예시 사진 — 웹에서 작아 보여서 본문 폭 가득(최대 672px)으로 키움 (2026-12-13) */}
          <div className="grid grid-cols-2 gap-5 sm:gap-8 max-w-2xl mx-auto">
            {examples.map(({ label, sub, img }) => (
              <div key={label}>
                <div className="aspect-[3/4] overflow-hidden rounded-lg bg-[#F0F0EE] relative">
                  <Image src={img} alt={`${label} 타입 예시`} fill sizes="(min-width: 768px) 336px, 50vw" className="object-cover" />
                </div>
                <div className="mt-3 text-center">
                  <div className="text-xs sm:text-sm tracking-[0.2em] text-[#111111]">{label}</div>
                  <div className="mt-1 text-xs sm:text-[13px] text-[#777777]">{sub}</div>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* 섹션들 — 맨 위 검정 선 (1WAY) */}
        <div style={{ borderTop: '1px solid #111111' }}>
          {/* 이목구비 */}
          <Block title="이목구비" en="FACE FEATURES">
            <div className="space-y-3">
              {/* 열 이름 */}
              <div className="flex items-center gap-3">
                <span className="w-14 shrink-0" />
                <div className="grid grid-cols-3 gap-2 flex-1">
                  {TYPES.map((t) => (
                    <span key={t} className="text-center text-[11px] tracking-[0.15em] text-[#999999]">
                      {t}
                    </span>
                  ))}
                </div>
              </div>
              {FEATURES.map(({ key, label, options }) => (
                <div key={key} className="flex items-center gap-3">
                  <span className="w-14 shrink-0 text-[13px] text-[#999999]">{label}</span>
                  <div className="grid grid-cols-3 gap-2 flex-1">
                    {options.map((option) => {
                      const on = data.features[key] === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          aria-pressed={on}
                          onClick={() =>
                            onChange({ ...data, features: { ...data.features, [key]: option } })
                          }
                          className={btn(on)}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </Block>

          {/* 전체 이미지 타입 */}
          <Block title="전체 이미지 타입" en="IMAGE TYPE" last>
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                {TYPES.map((t) => {
                  const on = data.type.toUpperCase() === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={on}
                      onClick={() =>
                        onChange({ ...data, type: t.toLowerCase() as 'warm' | 'neutral' | 'cool' })
                      }
                      className={btn(on) + ' tracking-[0.1em]'}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>

              {/* 요약 — 검정 띠 대신 옅은 회색 상자 */}
              {data.type && (
                <div className="rounded-lg bg-[#FAFAFA] px-5 py-4 text-[13px] text-[#555555] leading-[170%]">
                  <strong className="font-semibold text-[#111111]">{data.type.toUpperCase()}</strong> 타입은{' '}
                  <strong className="font-semibold text-[#111111]">{interpretationType(data.type, gender)}</strong>{' '}
                  인상을 주며, 이를 기준으로 헤어 디자인을 제안합니다.
                </div>
              )}
            </div>
          </Block>
        </div>

        <NavigationButtons onBack={onBack} onNext={onNext} nextDisabled={!isValid} />
      </div>
    </div>
  );
}
