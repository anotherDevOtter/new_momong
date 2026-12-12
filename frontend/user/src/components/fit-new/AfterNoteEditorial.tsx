'use client';

import { useState } from 'react';
import { motion } from 'motion/react';
import { NavigationButtons } from '@/components/new/NavigationButtons';
import { Block, SixMonthPlanInput, toCycleMonths } from '@/components/fit-new/SixMonthPlan';
import { imageTypeLabel } from '@/components/fit-new/fitNewData';
import type { ConsultationData, SixMonthCycle } from '@/types';

// ─────────────────────────────────────────────────────────────────────────
// FIT-NEW 08단계 'AFTER NOTE' — 1WAY 신규 코스 톤으로 다시 그린 화면 (2026-12-12).
//
//   기존 AfterNoteStep 은 원장님이 쓰는 /fit 이 그대로 쓰므로 건드리지 않고,
//   /fit-new 만 이 화면을 쓴다. 담는 값(디자이너 이름 · 애프터 메모 · 6개월 관리 주기)과
//   '완료' 를 누를 수 있는 조건(디자이너 이름 + 메모)은 기존 fit-new 모드와 같다.
//
//   1WAY 톤: 작은 영문 라벨 → 큰 한글 제목 → 짧은 선 → 회색 안내문,
//            섹션은 제목이 내용 위(작은 영문 라벨 → 굵은 한글 제목, 2026-12-12 1WAY 최신 모양),
//            첫 섹션 위 검정 선, 섹션 사이 회색 선,
//            기본 정보 · 오늘의 디자인 · 오늘의 시술 · 6개월 관리 플랜 · 애프터 메모
//            (오늘의 시술 · 6개월 관리 플랜은 SixMonthPlanInput 이 같은 Block 으로 그린다),
//            아래 '이전 / 완료 →' 버튼(NavigationButtons).
// ─────────────────────────────────────────────────────────────────────────

interface Props {
  data: ConsultationData;
  onChange: (data: ConsultationData) => void;
  onBack: () => void;
  onComplete: () => void;
}

export function AfterNoteEditorial({ data, onChange, onBack, onComplete }: Props) {
  const [designerName, setDesignerName] = useState(data.designerName || '');
  const [afterNote, setAfterNote] = useState(data.afterNote || '');

  // 기존 화면(공유 링크·고객 상세)이 읽는 월별 로드맵도 자동 주기에서 같이 채운다
  const handleSixMonthChange = (cycle: SixMonthCycle) => {
    onChange({ ...data, designCycleGuide: { selectedMonths: toCycleMonths(cycle.cycleEvents), cycle } });
  };

  const handleComplete = () => {
    onChange({ ...data, designerName, afterNote });
    onComplete();
  };

  const designRows = [
    { label: '길이', values: data.todayDesign.length, memo: data.todayDesign.lengthMemo },
    { label: '앞머리', values: data.todayDesign.bangs, memo: data.todayDesign.bangsMemo },
    { label: '컬 / 질감', values: data.todayDesign.curlTexture, memo: data.todayDesign.curlTextureMemo },
    { label: '컬러', values: data.todayDesign.color, memo: data.todayDesign.colorMemo },
  ];

  const next = data.nextDirection;
  const nextItems = [
    ...(next.lengthChange.length > 0 ? [`길이 변화 (${next.lengthChange.join(', ')})`] : []),
    ...(next.colorChange.length > 0 ? [`컬러 변화 (${next.colorChange.join(', ')})`] : []),
    ...next.others,
  ];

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
          <p className="text-xs tracking-[0.2em] text-[#777777] uppercase mb-3">After Note</p>
          <h1
            className="font-semibold text-[#111111] tracking-[-0.02em] mb-4"
            style={{ fontSize: 28, lineHeight: 1.3 }}
          >
            오늘의 기록
          </h1>
          <div className="w-10 h-px bg-[#111111] mx-auto mb-4" />
          <p className="text-[13px] text-[#555555] leading-[170%]">최종 정보를 입력하고 완료하세요</p>
        </motion.div>

        <div style={{ borderTop: '1px solid #111111' }}>
          {/* 기본 정보 */}
          <Block
            title="기본 정보"
            en="BASIC INFO"
            aside={<span className="text-xs text-[#999999]">디자이너 이름을 입력해주세요</span>}
          >
            <Row label="고객명" value={data.clientInfo.name} />
            <Row label="방문일" value={data.visitDate} />
            <label className="block pt-5">
              <span className="block text-[13px] text-[#999999] mb-2">디자이너</span>
              <input
                type="text"
                value={designerName}
                onChange={(e) => setDesignerName(e.target.value)}
                placeholder="이름 입력"
                className="w-full h-11 px-4 rounded-lg border border-[#E5E5E5] text-sm text-[#111111] placeholder:text-[#BBBBBB] focus:outline-none focus:border-[#111111] transition-colors"
              />
            </label>
          </Block>

          {/* 오늘의 디자인 — 앞 단계에서 정한 내용 (읽기 전용) */}
          <Block
            title="오늘의 디자인"
            en="TODAY DESIGN"
            aside={<span className="text-xs text-[#999999]">앞 단계에서 정한 내용</span>}
          >
            <Row center label="이미지 타입" value={imageTypeLabel(data.faceImageType.type)} />
            <Row center label="모발 손상도" value={data.hairCondition.damageLevel} />
            {designRows.map((row) => (
              <Row center key={row.label} label={row.label} value={row.values.join(', ')} memo={row.memo} />
            ))}
            {nextItems.length > 0 && (
              <div className="pt-5">
                <p className="text-[11px] tracking-[0.15em] text-[#999999] uppercase mb-2">Next Direction</p>
                <ul className="space-y-1.5">
                  {nextItems.map((item, i) => (
                    <li key={i} className="text-[14px] text-[#555555] leading-[160%]">· {item}</li>
                  ))}
                </ul>
              </div>
            )}
          </Block>

          {/* 오늘의 시술 · 6개월 관리 플랜 */}
          <SixMonthPlanInput
            initial={data.designCycleGuide.cycle}
            gender={data.clientInfo.gender}
            onChange={handleSixMonthChange}
          />

          {/* 애프터 메모 */}
          <Block title="애프터 메모" en="AFTER DESIGN MEMO" last>
            <textarea
              value={afterNote}
              onChange={(e) => setAfterNote(e.target.value)}
              placeholder="• 오늘 디자인의 핵심 포인트&#10;• 고객 반응&#10;• 다음 방문 시 참고 사항"
              rows={6}
              className="w-full px-4 py-3 rounded-lg border border-[#E5E5E5] text-sm text-[#111111] placeholder:text-[#BBBBBB] focus:outline-none focus:border-[#111111] transition-colors resize-none leading-[170%]"
            />
          </Block>
        </div>

        <p className="mt-12 text-[12px] text-center text-[#999999] leading-[170%]">
          &apos;BE YOURSELF&apos;<br />
          사람들이 자신의 아름다움을 발견하고 스스로를 사랑할 수 있도록 돕습니다.
        </p>

        <NavigationButtons
          onBack={onBack}
          onNext={handleComplete}
          nextLabel="완료"
          nextDisabled={!designerName || !afterNote}
        />
      </div>
    </div>
  );
}

/** 읽기 전용 한 줄 — 비어 있으면 '—' */
function Row({ label, value, memo, center }: { label: string; value?: string; memo?: string; center?: boolean }) {
  return (
    <div
      className={
        center
          ? 'grid grid-cols-2 items-baseline gap-6 py-2.5 border-b border-[#F0F0EE]'
          : 'flex items-baseline justify-between gap-4 min-h-[48px] py-3 border-b border-[#F0F0EE]'
      }
    >
      <span className={center ? 'text-right text-[13px] text-[#999999]' : 'flex-none text-[13px] text-[#999999]'}>{label}</span>
      <span className={center ? 'text-left' : 'text-right'}>
        {value ? (
          <span className="text-[15px] text-[#111111]">{value}</span>
        ) : (
          <span className="text-[15px] text-[#BBBBBB]">—</span>
        )}
        {memo && <span className="block mt-1 text-xs text-[#999999] break-keep">{memo}</span>}
      </span>
    </div>
  );
}
