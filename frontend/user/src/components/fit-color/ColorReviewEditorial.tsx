'use client';

import { useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { Eye, Send, X } from 'lucide-react';
import { toast } from 'sonner';
import type { ConsultationData } from '@/types';
import { saveConsultation, updateConsultation } from '@/utils/api';
import { describeApiError } from '@/utils/api-error';
import { useAuth } from '@/contexts/AuthContext';
import { ShareLinkModal } from '@/components/ShareLinkModal';
import { SixMonthPlanReport } from '@/components/fit-new/SixMonthPlan';
import { FitColorReport } from '@/components/fit-color/FitColorReport';
import { METAL_LABEL, UNDERTONE_LABEL, toneNames } from '@/components/fit-color/fitColorData';
import { btnPrimary, btnSecondary } from '@/components/ui/buttonTone';
import { MONO } from '@/components/new/faceAnalysisData';

// ─────────────────────────────────────────────────────────────────────────
// FIT 컬러컨설팅 03단계 — 리포트 확인 · 고객에게 보내기 (2026-12-12)
//
//   1. 오늘의 기록 — 지점명(필수, designerName 칸에 저장) · 디자이너 노트
//   2026-12-12 — 진단 칸 이름 TYPE · TONE · METAL, 톤이 둘이면 한 줄에 하나씩, 이전 · 새로운 컨설팅은 한 줄에 반씩
//   2. 앞 단계 내용 확인 (항목마다 '수정' → 그 단계로)
//   3. '고객 리포트 미리보기' — 지금 입력한 내용으로 자동 생성된 컬러 리포트(FitColorReport)
//   4. '완료' 로 저장 → '고객에게 리포트 보내기' (FIT 과 같은 공유 링크 · 비밀번호 · QR · 링크 복사)
//   1WAY 신규 톤 — FIT-NEW ReviewEditorial 과 같은 모양.
// ─────────────────────────────────────────────────────────────────────────

type SaveStatus = 'idle' | 'saving' | 'saved' | 'failed';

interface Props {
  data: ConsultationData;
  onChange: (data: ConsultationData) => void;
  saveStatus: SaveStatus;
  onSaveStatusChange: (status: SaveStatus) => void;
  onGoToStep: (step: number) => void;
  onBack: () => void;
  onRestart: () => void;
}

export function ColorReviewEditorial({ data, onChange, saveStatus, onSaveStatusChange, onGoToStep, onBack, onRestart }: Props) {
  const { token } = useAuth();
  const [consultationId, setConsultationId] = useState<string | null>(data.id || null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const completed = saveStatus === 'saved';
  const pc = data.hairStyleProposal.personalColor;
  const picks = data.hairStyleProposal.hairColors ?? [];
  const cycle = data.designCycleGuide.cycle;
  const nd = data.nextDirection;

  const handleComplete = async () => {
    if (!data.clientInfo?.name || !token || !data.designerName) return;
    onSaveStatusChange('saving');
    try {
      const record = consultationId
        ? await updateConsultation(token, consultationId, data)
        : await saveConsultation(token, data);
      setConsultationId(record.id);
      onChange({ ...data, id: record.id });
      onSaveStatusChange('saved');
      toast.success(consultationId ? '컬러 컨설팅이 수정되었습니다' : '컬러 컨설팅이 저장되었습니다');
    } catch (err) {
      onSaveStatusChange('failed');
      toast.error(describeApiError(err));
    }
  };

  const editLink = (step: number) =>
    !completed && (
      <button
        type="button"
        onClick={() => onGoToStep(step)}
        className="text-xs text-[#999999] underline underline-offset-4 hover:text-[#111111] transition-colors"
      >
        수정
      </button>
    );

  return (
    <>
      <div className="min-h-screen bg-white">
        <div className="max-w-3xl mx-auto px-6 pt-20 pb-24">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-center mb-16"
          >
            <p className="text-xs tracking-[0.2em] text-[#777777] uppercase mb-3">Color Report</p>
            <h1 className="font-semibold text-[#111111] tracking-[-0.02em] mb-4" style={{ fontSize: 28, lineHeight: 1.3 }}>
              FIT COLOR 리포트 확인
            </h1>
            <div className="w-10 h-px bg-[#111111] mx-auto mb-4" />
            <p className="text-[13px] text-[#555555] leading-[170%]">
              {completed
                ? '저장이 완료되었어요. 고객에게 리포트를 보내주세요.'
                : '상담 내용으로 리포트가 자동으로 만들어져요. 확인하고 완료를 눌러주세요.'}
            </p>
          </motion.div>

          <div style={{ borderTop: '1px solid #111111' }}>
            {/* 오늘의 기록 — 디자이너 · 노트 (저장 전까지 고칠 수 있다) */}
            <Block
              title="오늘의 기록"
              en="AFTER NOTE"
              aside={<span className="text-xs text-[#999999]">지점명은 필수예요</span>}
            >
              <RowGrid>
                <Row label="고객명" value={data.clientInfo.name} />
                <Row label="방문일" value={data.visitDate} />
              </RowGrid>
              <label className="block pt-5">
                <span className="block text-[13px] text-[#999999] mb-2">지점명</span>
                <input
                  type="text"
                  value={data.designerName}
                  disabled={completed}
                  onChange={(e) => onChange({ ...data, designerName: e.target.value })}
                  placeholder="예: 메르시모몽 사당"
                  className="w-full h-11 px-4 rounded-lg border border-[#E5E5E5] text-sm text-[#111111] placeholder:text-[#BBBBBB] focus:outline-none focus:border-[#111111] transition-colors disabled:bg-[#FAFAFA]"
                />
              </label>
              <label className="block pt-5">
                <span className="block text-[13px] text-[#999999] mb-2">디자이너 노트 (리포트에 들어가요)</span>
                <textarea
                  value={data.afterNote}
                  disabled={completed}
                  onChange={(e) => onChange({ ...data, afterNote: e.target.value })}
                  placeholder="• 오늘 컬러의 포인트&#10;• 홈케어 (컬러 샴푸 · 드라이 온도 등)&#10;• 다음 방문 때 참고할 점"
                  rows={5}
                  className="w-full px-4 py-3 rounded-lg border border-[#E5E5E5] text-sm text-[#111111] placeholder:text-[#BBBBBB] focus:outline-none focus:border-[#111111] transition-colors resize-none leading-[170%] disabled:bg-[#FAFAFA]"
                />
              </label>
            </Block>

            <Block title="퍼스널 컬러 진단" en="PERSONAL COLOR" aside={editLink(1)}>
              <RowGrid>
                <Row label="TYPE" value={toneNames(pc).split(' · ').filter(Boolean)} stacked />
                <Row label="TONE" value={pc ? UNDERTONE_LABEL[pc.undertone] : ''} />
                <Row label="METAL" value={pc?.metal ? METAL_LABEL[pc.metal] : ''} />
              </RowGrid>
            </Block>

            <Block title="오늘의 컬러 디자인" en="TODAY COLOR" aside={editLink(2)}>
              <RowGrid>
                <Row label="헤어 컬러" value={picks.map((p) => p.label)} />
                <Row label="시술" value={data.todayDesign.color} />
              </RowGrid>
              {data.todayDesign.colorMemo && (
                <p className="mt-4 text-[14px] text-[#555555] leading-[170%]">{data.todayDesign.colorMemo}</p>
              )}
            </Block>

            {(nd.colorChange.length > 0 || nd.others.length > 0) && (
              <Block title="다음 컬러 방향" en="NEXT DIRECTION" aside={editLink(2)}>
                <ul>
                  {nd.colorChange.length > 0 && <ListLine>컬러 변화 ({nd.colorChange.join(', ')})</ListLine>}
                  {nd.others.map((item) => <ListLine key={item}>{item}</ListLine>)}
                </ul>
              </Block>
            )}

            {cycle && cycle.todayServices.length > 0 && (
              <Block title="방문 후 6개월 관리 플랜" en="CARE CYCLE" aside={editLink(2)} last>
                <SixMonthPlanReport cycle={cycle} hideTitle />
              </Block>
            )}
          </div>

          <div className="mt-12 flex flex-col gap-3">
            <button type="button" onClick={() => setShowPreview(true)} className={`${btnSecondary} w-full`}>
              <Eye size={16} />
              고객 리포트 미리보기
            </button>
            {!completed ? (
              <button
                type="button"
                onClick={handleComplete}
                disabled={saveStatus === 'saving' || !data.designerName}
                className={`${btnPrimary} w-full`}
              >
                {saveStatus === 'saving' ? '저장 중...' : '완료'}
              </button>
            ) : (
              <button type="button" onClick={() => setShowShareModal(true)} className={`${btnPrimary} w-full`}>
                <Send size={16} />
                고객에게 리포트 보내기
              </button>
            )}
            {saveStatus === 'failed' && (
              <p className="text-xs text-center text-[#555555]">저장에 실패했습니다. 다시 시도해주세요.</p>
            )}
            <div className="grid grid-cols-2 gap-3">
              {completed ? (
                <button type="button" onClick={() => onSaveStatusChange('idle')} className={`${btnSecondary} w-full`}>
                  수정하기
                </button>
              ) : (
                <button type="button" onClick={onBack} className={`${btnSecondary} w-full`}>
                  이전
                </button>
              )}
              <button type="button" onClick={onRestart} className={`${btnSecondary} w-full`}>
                새로운 컨설팅
              </button>
            </div>
          </div>
        </div>
      </div>

      {showPreview && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-white" role="dialog" aria-modal="true" aria-label="고객 리포트 미리보기">
          <div className="sticky top-0 z-10 flex items-center justify-between px-6 h-14 bg-white/95 backdrop-blur border-b border-[#E5E5E5]">
            <div className="flex items-baseline gap-3">
              <span style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.22em', color: '#999999' }}>PREVIEW</span>
              <span className="text-sm font-semibold text-[#111111]">고객 리포트 미리보기</span>
              <span className="hidden sm:inline text-xs text-[#999999]">고객이 링크로 받는 화면이에요</span>
            </div>
            <button
              type="button"
              onClick={() => setShowPreview(false)}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded border border-[#111111] text-sm font-medium text-[#111111] hover:bg-[#F7F7F7]"
            >
              <X size={15} />
              닫기
            </button>
          </div>
          <FitColorReport data={data} />
        </div>
      )}

      {showShareModal && consultationId && (
        <ShareLinkModal
          consultationId={consultationId}
          clientName={data.clientInfo.name}
          visitDate={data.visitDate}
          designerName={data.designerName}
          onClose={() => setShowShareModal(false)}
        />
      )}
    </>
  );
}

function Block({ title, en, aside, last, children }: {
  title: string; en: string; aside?: ReactNode; last?: boolean; children: ReactNode;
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

function RowGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6">{children}</div>;
}

/** stacked — 값이 여러 개면 한 줄에 하나씩 (예: 톤 두 개) */
function Row({ label, value, stacked }: { label: string; value?: string | string[]; stacked?: boolean }) {
  const list = Array.isArray(value) ? value.filter(Boolean) : value ? [value] : [];
  const val = list.join(', ');
  return (
    <div className="flex items-baseline justify-between gap-3 min-h-[44px] border-b border-[#F0F0EE] pt-3 pb-2">
      <span className="flex-none text-[13px] text-[#999999]">{label}</span>
      {stacked && list.length > 1 ? (
        <span className="flex flex-col items-end gap-1 text-right text-[15px] text-[#111111]">
          {list.map((v) => <span key={v}>{v}</span>)}
        </span>
      ) : (
        <span className={'text-right text-[15px] ' + (val ? 'text-[#111111]' : 'text-[#BBBBBB]')}>{val || '—'}</span>
      )}
    </div>
  );
}

function ListLine({ children }: { children: ReactNode }) {
  return <li className="flex items-center h-[44px] border-b border-[#F0F0EE] text-[15px] text-[#111111]">{children}</li>;
}
