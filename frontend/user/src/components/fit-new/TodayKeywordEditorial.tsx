'use client';

import { motion } from 'motion/react';
import { NavigationButtons } from '@/components/new/NavigationButtons';
import type { TodayKeyword } from '@/types';

// ─────────────────────────────────────────────────────────────────────────
// FIT-NEW 1단계 '오늘의 키워드' — 1WAY 신규 코스 톤으로 다시 그린 화면 (2026-12-12).
//
//   기존 TodayKeywordStep 은 원장님이 쓰는 /fit 이 그대로 쓰므로 건드리지 않고,
//   /fit-new 만 이 화면을 쓴다. 담는 값(TodayKeyword)과 선택지는 기존과 같다.
//
//   1WAY 톤: 작은 영문 라벨 → 큰 한글 제목 → 짧은 선 → 회색 안내문,
//            번호 붙은 질문 머리줄(검정 선), 모서리 8px 선택 칸(고르면 '다음' 버튼과 같은 검정 테두리),
//            아래 '이전 / 다음 →' 버튼(NavigationButtons).
// ─────────────────────────────────────────────────────────────────────────

const FACE_CONCERNS = [
  '이마', '광대', '볼 옆 라인', '턱선', '얼굴 전체 비율',
  '얼굴이 길어 보이는 느낌', '얼굴이 커 보이는 느낌', '기타',
];

const HAIR_CONCERNS = [
  '앞머리', '정수리 볼륨', '옆 볼륨', '스타일 변화',
  '모발 손상', '모질', '두피', '기타',
];

const FEMALE_IMAGE_KEYWORDS = [
  '귀여운/사랑스러운', '어려보이는', '프레시한', '청초한',
  '부드러운/여성스러운', '단아한', '시크/세련된',
  '우아한/클래식한', '자연스러운', '지적인/현대적인',
];

const MALE_IMAGE_KEYWORDS = [
  '귀여운/어려보이는', '단정한',
  '부드러운/젠틀한', '강한/카리스마있는', '시크/세련된',
  '클래식한', '자연스러운', '지적인/현대적인',
];

interface Props {
  data: TodayKeyword;
  gender: 'female' | 'male';
  onChange: (data: TodayKeyword) => void;
  onNext: () => void;
  onBack: () => void;
}

export function TodayKeywordEditorial({ data, gender, onChange, onNext, onBack }: Props) {
  const imageKeywords = gender === 'male' ? MALE_IMAGE_KEYWORDS : FEMALE_IMAGE_KEYWORDS;

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-3xl mx-auto px-6 pt-20 pb-24">
        {/* 라벨 · 제목 · 설명 — 1WAY 얼굴 촬영 화면과 같은 머리 */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center mb-16"
        >
          <p className="text-xs tracking-[0.2em] text-[#777777] uppercase mb-3">Today Keyword</p>
          <h1
            className="font-semibold text-[#111111] tracking-[-0.02em] mb-4"
            style={{ fontSize: 28, lineHeight: 1.3 }}
          >
            오늘의 키워드
          </h1>
          <div className="w-10 h-px bg-[#111111] mx-auto mb-4" />
          <p className="text-[13px] text-[#555555] leading-[170%]">
            오늘의 상태를 체크해주세요. 여러 개 고를 수 있어요.
          </p>
        </motion.div>

        <div className="space-y-14">
          <Question
            no="01"
            title="얼굴 중 보완을 원하는 부위"
            options={FACE_CONCERNS}
            selected={data.faceConcerns}
            onChange={(v) => onChange({ ...data, faceConcerns: v })}
            memo={data.faceConcernsMemo}
            memoPlaceholder="기타 보완 희망 부위를 입력해주세요"
            onMemoChange={(v) => onChange({ ...data, faceConcernsMemo: v })}
            delay={0.1}
          />
          <Question
            no="02"
            title="요즘 헤어 고민"
            options={HAIR_CONCERNS}
            selected={data.hairConcerns}
            onChange={(v) => onChange({ ...data, hairConcerns: v })}
            memo={data.hairConcernsMemo}
            memoPlaceholder="기타 헤어 고민을 입력해주세요"
            onMemoChange={(v) => onChange({ ...data, hairConcernsMemo: v })}
            delay={0.18}
          />
          <Question
            no="03"
            title="선호 이미지 키워드"
            options={imageKeywords}
            selected={data.imageKeywords}
            onChange={(v) => onChange({ ...data, imageKeywords: v })}
            delay={0.26}
          />
        </div>

        <NavigationButtons onBack={onBack} onNext={onNext} />
      </div>
    </div>
  );
}

interface QuestionProps {
  no: string;
  title: string;
  options: string[];
  selected: string[];
  onChange: (selected: string[]) => void;
  memo?: string;
  memoPlaceholder?: string;
  onMemoChange?: (v: string) => void;
  delay: number;
}

function Question({ no, title, options, selected, onChange, memo, memoPlaceholder, onMemoChange, delay }: QuestionProps) {
  const toggle = (opt: string) =>
    onChange(selected.includes(opt) ? selected.filter((s) => s !== opt) : [...selected, opt]);
  const showMemo = onMemoChange && selected.includes('기타');

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.5 }}
    >
      {/* 질문 머리줄 — 번호 · 질문 · 고른 개수, 아래 검정 선 */}
      <div className="flex items-baseline gap-3 pb-3 border-b border-[#111111]">
        <span className="text-xs tracking-[0.15em] text-[#777777]">{no}</span>
        <h2 className="text-[17px] font-semibold text-[#111111] tracking-[-0.01em]">{title}</h2>
        <span className="ml-auto text-xs text-[#999999]">
          {selected.length > 0 ? `${selected.length}개 선택` : '복수 선택'}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-5">
        {options.map((opt) => {
          const on = selected.includes(opt);
          return (
            <button
              key={opt}
              type="button"
              onClick={() => toggle(opt)}
              aria-pressed={on}
              className={
                'min-h-[52px] px-3 py-2 rounded-lg border text-[14px] leading-snug tracking-[-0.01em] transition-colors duration-200 ' +
                (on
                  ? 'bg-transparent border-[#111111] text-[#111111] font-semibold'
                  : 'bg-white border-[#E5E5E5] text-[#555555] hover:border-[#111111] hover:text-[#111111]')
              }
            >
              {opt.replace(/\//g, ' · ')}
            </button>
          );
        })}
      </div>

      {showMemo && (
        <textarea
          className="mt-3 w-full px-4 py-3 rounded-lg border border-[#E5E5E5] text-sm text-[#111111] placeholder:text-[#999999] focus:outline-none focus:border-[#111111] resize-none"
          placeholder={memoPlaceholder}
          rows={3}
          value={memo ?? ''}
          onChange={(e) => onMemoChange(e.target.value)}
        />
      )}
    </motion.section>
  );
}
