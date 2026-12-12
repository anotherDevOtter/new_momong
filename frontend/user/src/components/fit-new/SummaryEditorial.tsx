'use client';

import { motion } from 'motion/react';
import { NavigationButtons } from '@/components/new/NavigationButtons';
import type { ConsultationData } from '@/types';

// ─────────────────────────────────────────────────────────────────────────
// FIT-NEW 4단계 '정보 요약' — 1WAY 신규 코스 톤으로 다시 그린 화면 (2026-12-12).
//
//   기존 DesignSummaryStep 은 원장님이 쓰는 /fit 이 그대로 쓰므로 건드리지 않고,
//   /fit-new 만 이 화면을 쓴다. 보여주는 값(고객 정보 · 오늘의 키워드 · 패션 스타일)은 기존과 같다.
//
//   1WAY 톤: 작은 영문 라벨 → 큰 한글 제목 → 짧은 선 → 회색 안내문,
//            왼쪽 열에 큰 번호 + 제목(위 검정 선), 오른쪽에 가는 밑줄 한 줄 정보,
//            고른 키워드는 채우지 않은 테두리 칩, 빈 값은 회색 '—',
//            아래 '이전 / 다음 →' 버튼(NavigationButtons).
// ─────────────────────────────────────────────────────────────────────────

interface Props {
  data: ConsultationData;
  onNext: () => void;
  onBack: () => void;
}

const GENDER_LABEL: Record<string, string> = { female: '여성', male: '남성' };

export function SummaryEditorial({ data, onNext, onBack }: Props) {
  const { clientInfo, todayKeyword, fashionStyle } = data;

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-3xl mx-auto px-6 pt-20 pb-24">
        {/* 라벨 · 제목 · 설명 — 1WAY 화면과 같은 머리 */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center mb-16"
        >
          <p className="text-xs tracking-[0.2em] text-[#777777] uppercase mb-3">Info</p>
          <h1
            className="font-semibold text-[#111111] tracking-[-0.02em] mb-4"
            style={{ fontSize: 28, lineHeight: 1.3 }}
          >
            컨설팅 전 정보 요약
          </h1>
          <div className="w-10 h-px bg-[#111111] mx-auto mb-4" />
          <p className="text-[13px] text-[#555555] leading-[170%]">
            지금까지 고른 내용을 한눈에 확인해주세요.
          </p>
        </motion.div>

        <div>
          <Section no="01" title="고객 정보" delay={0.1}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6">
              <InfoRow label="이름" value={clientInfo.name} />
              <InfoRow label="연락처" value={clientInfo.phone} />
              <InfoRow label="연령대" value={clientInfo.ageGroup} />
              <InfoRow label="성별" value={GENDER_LABEL[clientInfo.gender] ?? ''} />
            </div>
          </Section>

          <Section no="02" title="오늘의 키워드" sub="Today Keyword" delay={0.18}>
            <ChipRow label="얼굴 고민" items={todayKeyword.faceConcerns} />
            <ChipRow label="헤어 고민" items={todayKeyword.hairConcerns} />
            <ChipRow label="이미지 키워드" items={todayKeyword.imageKeywords} />
          </Section>

          <Section no="03" title="패션 스타일" sub="Fashion Style" delay={0.26}>
            <ChipRow label="선택한 스타일" items={fashionStyle.selected} />
          </Section>
        </div>

        <p className="mt-6 text-xs text-[#999999]">*디자이너 내부 확인용입니다</p>

        <NavigationButtons onBack={onBack} onNext={onNext} />
      </div>
    </div>
  );
}

// 잡지 목차처럼 — 왼쪽 큰 가는 번호 · 제목, 오른쪽 내용 (위 검정 선)
function Section({
  no,
  title,
  sub,
  delay,
  children,
}: {
  no: string;
  title: string;
  sub?: string;
  delay: number;
  children: React.ReactNode;
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.5 }}
      className="grid grid-cols-1 sm:grid-cols-[160px_1fr] gap-x-8 gap-y-4 py-7 border-t border-[#111111] last:border-b"
    >
      <div>
        <span className="block text-[36px] font-extralight leading-none tracking-[-0.02em] text-[#111111]">{no}</span>
        <h2 className="mt-3 text-[16px] font-semibold text-[#111111] tracking-[-0.01em] leading-snug break-keep">{title}</h2>
        {sub && <p className="mt-1.5 text-xs text-[#999999]">{sub}</p>}
      </div>
      <div>{children}</div>
    </motion.section>
  );
}

// 이름 · 값 한 줄 (가는 밑줄). 값이 없으면 회색 '—'
function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between h-[48px] pt-[14px] border-b border-[#F0F0EE]">
      <span className="text-[13px] text-[#999999]">{label}</span>
      {value ? (
        <span className="text-[15px] text-[#111111]">{value}</span>
      ) : (
        <span className="text-[15px] text-[#BBBBBB]">—</span>
      )}
    </div>
  );
}

// 이름 + 고른 키워드 칩 (채우지 않은 테두리). 고른 게 없으면 회색 '—'
function ChipRow({ label, items }: { label: string; items: string[] }) {
  return (
    <div className="py-3 border-b border-[#F0F0EE]">
      <p className="text-[13px] text-[#999999] mb-2">{label}</p>
      {items.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {items.map((s) => (
            <span
              key={s}
              className="inline-flex items-center h-9 px-3.5 rounded-lg border border-[#E5E5E5] text-[14px] text-[#111111]"
            >
              {s}
            </span>
          ))}
        </div>
      ) : (
        <p className="text-[15px] text-[#BBBBBB]">—</p>
      )}
    </div>
  );
}
