'use client';

import { useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { Eye, Link, X } from 'lucide-react';
import { toast } from 'sonner';
import type { ConsultationData } from '@/types';
import { saveConsultation, updateConsultation } from '@/utils/api';
import { describeApiError } from '@/utils/api-error';
import { useAuth } from '@/contexts/AuthContext';
import { ShareLinkModal } from '@/components/ShareLinkModal';
import { SixMonthPlanReport } from '@/components/fit-new/SixMonthPlan';
import { FitNewReport } from '@/components/fit-new/FitNewReport';
import { imageTypeLabel, styleRows } from '@/components/fit-new/fitNewData';
import { btnPrimary, btnSecondary } from '@/components/ui/buttonTone';
import { MONO } from '@/components/new/faceAnalysisData';

// ─────────────────────────────────────────────────────────────────────────
// FIT-NEW 9단계 '컨설팅 내용 확인' — 1WAY 신규 코스 톤으로 다시 그린 화면 (2026-12-12).
//
//   기존 ReviewStep 은 원장님이 쓰는 /fit 이 그대로 쓰므로 건드리지 않고,
//   /fit-new 만 이 화면을 쓴다. 보여주는 내용 · 저장(완료) · 수정 단계 번호 ·
//   링크 만들기는 ReviewStep 의 'fit-new' 모양과 똑같다.
//
//   1WAY 톤: 작은 영문 라벨 → 큰 한글 제목 → 짧은 선 → 회색 안내문,
//            항목마다 작은 영문 라벨 + 큰 한글 제목을 위에 두고 오른쪽 끝에 작은 '수정',
//            그 아래 테두리 없는 한 줄 목록 (1WAY 최신 Block 모양),
//            아래 '완료'(검정 테두리) · '새로운 컨설팅 시작'(연회색 테두리) 버튼.
// ─────────────────────────────────────────────────────────────────────────

type SaveStatus = 'idle' | 'saving' | 'saved' | 'failed';

interface Props {
  data: ConsultationData;
  saveStatus: SaveStatus;
  onSaveStatusChange: (status: SaveStatus) => void;
  onGoToStep: (step: number) => void;
  onRestart: () => void;
}

interface Section {
  key: string;
  title: string;
  en: string;
  step: number;
  body: ReactNode;
}

export function ReviewEditorial({ data, saveStatus, onSaveStatusChange, onGoToStep, onRestart }: Props) {
  const { token } = useAuth();
  const [consultationId, setConsultationId] = useState<string | null>(data.id || null);
  const [showShareModal, setShowShareModal] = useState(false);
  // 보내기 전에 고객이 받을 리포트를 그 자리에서 확인 (저장 · 링크 없이 지금 입력한 내용으로) (2026-12-12)
  const [showPreview, setShowPreview] = useState(false);

  const completed = saveStatus === 'saved';

  const handleComplete = async () => {
    if (!data.clientInfo?.name || !token) return;
    onSaveStatusChange('saving');
    try {
      const record = data.id
        ? await updateConsultation(token, data.id, data)
        : await saveConsultation(token, data);
      setConsultationId(record.id);
      onSaveStatusChange('saved');
      toast.success(data.id ? '컨설팅이 수정되었습니다' : '컨설팅 데이터가 저장되었습니다');
    } catch (err) {
      onSaveStatusChange('failed');
      toast.error(describeApiError(err));
    }
  };

  const { clientInfo, todayKeyword, fashionStyle, faceImageType, hairCondition, hairStyleProposal, todayDesign, nextDirection, designerName, visitDate, afterNote } = data;

  const toneLabel = imageTypeLabel(faceImageType.type);
  const sixMonth = data.designCycleGuide.cycle;

  const designRows = [
    { label: '길이', values: todayDesign.length, memo: todayDesign.lengthMemo },
    { label: '앞머리', values: todayDesign.bangs, memo: todayDesign.bangsMemo },
    { label: '컬 / 질감', values: todayDesign.curlTexture, memo: todayDesign.curlTextureMemo },
    { label: '컬러', values: todayDesign.color, memo: todayDesign.colorMemo },
  ].filter((r) => r.values.length > 0);

  const hasNextDirection =
    nextDirection.lengthChange.length > 0 ||
    nextDirection.colorChange.length > 0 ||
    nextDirection.others.length > 0;

  // 보여줄 항목만 차례로
  const sections: Section[] = [
    {
      key: 'client',
      title: '고객 기본 정보',
      en: 'CUSTOMER',
      step: 1,
      body: (
        <RowGrid>
          <Row label="이름" value={clientInfo.name} />
          <Row label="연락처" value={clientInfo.phone} />
          <Row label="연령대" value={clientInfo.ageGroup} />
          <Row label="성별" value={clientInfo.gender === 'female' ? '여자' : clientInfo.gender === 'male' ? '남자' : ''} />
        </RowGrid>
      ),
    },
    {
      key: 'keyword',
      title: '오늘의 키워드',
      en: 'TODAY KEYWORD',
      step: 2,
      body: (
        <div className="space-y-5">
          <ChipList label="얼굴 고민" values={[...todayKeyword.faceConcerns, todayKeyword.faceConcernsMemo]} />
          <ChipList label="모발 고민" values={[...todayKeyword.hairConcerns, todayKeyword.hairConcernsMemo]} />
          <ChipList label="이미지 키워드" values={todayKeyword.imageKeywords} />
        </div>
      ),
    },
    {
      key: 'fashion',
      title: '패션 스타일',
      en: 'FASHION STYLE',
      step: 3,
      body: <ChipList label="선택 스타일" values={fashionStyle.selected} />,
    },
    {
      key: 'face',
      title: '페이스 이미지 타입',
      en: 'FACE IMAGE TYPE',
      step: 6,
      body: (
        <RowGrid>
          <Row label="타입" value={toneLabel} />
          <Row label="얼굴형" value={faceImageType.features.face} />
          <Row label="눈썹" value={faceImageType.features.eyebrows} />
          <Row label="눈" value={faceImageType.features.eyes} />
          <Row label="코" value={faceImageType.features.nose} />
          <Row label="입술" value={faceImageType.features.lips} />
        </RowGrid>
      ),
    },
    {
      key: 'hair',
      title: '헤어 컨디션',
      en: 'HAIR CONDITION',
      step: 7,
      body: (
        <RowGrid>
          <Row label="손상도" value={hairCondition.damageLevel} />
          <Row label="모질" value={hairCondition.hairType} />
          <Row label="굵기" value={hairCondition.thickness} />
          <Row label="숱" value={hairCondition.density} />
          <Row label="컬" value={hairCondition.curl} />
        </RowGrid>
      ),
    },
    {
      key: 'style',
      title: '스타일 제안',
      en: 'STYLE CONSULTING',
      step: 7,
      body: (
        <RowGrid>
          {styleRows(hairStyleProposal).map((r) => <Row key={r.label} label={r.label} value={r.value} />)}
        </RowGrid>
      ),
    },
    {
      key: 'design',
      title: 'TODAY DESIGN',
      en: 'TODAY DESIGN',
      step: 9,
      body: (
        <div>
          <div className="grid grid-cols-[20%_30%_50%] pb-2 border-b border-[#111111] text-[11px] tracking-[0.15em] text-[#999999]">
            <span>항목</span>
            <span>결과</span>
            <span>메모</span>
          </div>
          {designRows.length === 0 ? (
            <p className="py-3 text-[15px] text-[#BBBBBB] border-b border-[#F0F0EE]">—</p>
          ) : (
            designRows.map((row) => (
              <div key={row.label} className="grid grid-cols-[20%_30%_50%] items-center min-h-[48px] py-2 border-b border-[#F0F0EE]">
                <span className="text-[13px] text-[#999999]">{row.label}</span>
                <span className="pr-3 text-[15px] text-[#111111]">{row.values.join(', ')}</span>
                <span className={'text-[14px] ' + (row.memo ? 'text-[#555555]' : 'text-[#BBBBBB]')}>{row.memo || '-'}</span>
              </div>
            ))
          )}
        </div>
      ),
    },
  ];

  if (hasNextDirection) {
    sections.push({
      key: 'next',
      title: 'NEXT DIRECTION',
      en: 'NEXT DIRECTION',
      step: 9,
      body: (
        <ul>
          {nextDirection.lengthChange.length > 0 && <ListLine>길이 변화 ({nextDirection.lengthChange.join(', ')})</ListLine>}
          {nextDirection.colorChange.length > 0 && <ListLine>컬러 변화 ({nextDirection.colorChange.join(', ')})</ListLine>}
          {nextDirection.others.map((item, i) => <ListLine key={i}>{item}</ListLine>)}
        </ul>
      ),
    });
  }

  // 방문 후 6개월 관리 플랜 — After Note 의 오늘의 시술에서 자동 생성
  if (sixMonth && sixMonth.todayServices.length > 0) {
    sections.push({
      key: 'six',
      title: '방문 후 6개월 관리 플랜',
      en: 'CARE CYCLE',
      step: 10,
      body: <SixMonthPlanReport cycle={sixMonth} hideTitle />,
    });
  }

  sections.push({
    key: 'after',
    title: '애프터 노트',
    en: 'AFTER NOTE',
    step: 10,
    body: (
      <div>
        <RowGrid>
          <Row label="디자이너" value={designerName} />
          <Row label="방문일" value={visitDate} />
        </RowGrid>
        {afterNote && (
          <p className="mt-4 text-[14px] text-[#555555] whitespace-pre-wrap leading-[170%]">{afterNote}</p>
        )}
      </div>
    ),
  });

  return (
    <>
      <div className="min-h-screen bg-white">
        <div className="max-w-3xl mx-auto px-6 pt-20 pb-24">
          {/* 라벨 · 제목 · 설명 — 1WAY 얼굴 촬영 화면과 같은 머리 */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-center mb-16"
          >
            <p className="text-xs tracking-[0.2em] text-[#777777] uppercase mb-3">Review</p>
            <h1
              className="font-semibold text-[#111111] tracking-[-0.02em] mb-4"
              style={{ fontSize: 28, lineHeight: 1.3 }}
            >
              컨설팅 내용 확인
            </h1>
            <div className="w-10 h-px bg-[#111111] mx-auto mb-4" />
            <p className="text-[13px] text-[#555555] leading-[170%]">
              {completed ? '저장이 완료되었습니다' : '내용을 확인하고 완료 버튼을 눌러주세요'}
            </p>
          </motion.div>

          {/* 머리 바로 아래 검정 선 — 1WAY 와 같은 모양 */}
          <div style={{ borderTop: '1px solid #111111' }}>
            {sections.map((s, i) => (
              <motion.div
                key={s.key}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + i * 0.05, duration: 0.5 }}
              >
                <Block
                  title={s.title}
                  en={s.en}
                  last={i === sections.length - 1}
                  aside={
                    !completed && (
                      <button
                        type="button"
                        onClick={() => onGoToStep(s.step)}
                        className="text-xs text-[#999999] underline underline-offset-4 hover:text-[#111111] transition-colors"
                      >
                        수정
                      </button>
                    )
                  }
                >
                  {s.body}
                </Block>
              </motion.div>
            ))}
          </div>

          <p className="mt-12 text-xs text-center text-[#999999] leading-relaxed">
            &apos;BE YOURSELF&apos;<br />
            사람들이 자신의 아름다움을 발견하고 스스로를 사랑할 수 있도록 돕습니다.
          </p>

          <div className="mt-12 flex flex-col gap-3">
            <button type="button" onClick={() => setShowPreview(true)} className={`${btnSecondary} w-full`}>
              <Eye size={16} />
              고객 리포트 미리보기
            </button>
            {!completed ? (
              <button
                type="button"
                onClick={handleComplete}
                disabled={saveStatus === 'saving'}
                className={`${btnPrimary} w-full`}
              >
                {saveStatus === 'saving' ? '저장 중...' : '완료'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowShareModal(true)}
                className={`${btnPrimary} w-full`}
              >
                <Link size={16} />
                링크 만들기
              </button>
            )}
            {saveStatus === 'failed' && (
              <p className="text-xs text-center text-[#555555]">저장에 실패했습니다. 다시 시도해주세요.</p>
            )}
            {completed && (
              <button type="button" onClick={() => onSaveStatusChange('idle')} className={`${btnSecondary} w-full`}>
                수정하기
              </button>
            )}
            <button type="button" onClick={onRestart} className={`${btnSecondary} w-full`}>
              새로운 컨설팅 시작
            </button>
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
          <FitNewReport data={data} />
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

// 항목 한 칸 — 작은 영문 라벨 · 큰 한글 제목을 위에, 오른쪽 끝에 '수정', 아래 내용 (1WAY Block 과 같은 모양)
function Block({ title, en, aside, last, children }: {
  title: string; en: string; aside?: ReactNode; last?: boolean; children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-5" style={{ padding: '30px 0', borderBottom: last ? 'none' : '1px solid #E5E5E5' }}>
      <div className="relative text-center">
        <div>
          <p style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.22em', color: '#AAAAAA', marginBottom: 12 }}>{en}</p>
          <h2 style={{ fontSize: 24, fontWeight: 600, color: '#111111', letterSpacing: '-0.02em', lineHeight: 1.25 }}>{title}</h2>
        </div>
        {aside && <div className="absolute right-0 bottom-0">{aside}</div>}
      </div>
      <div style={{ minWidth: 0 }}>{children}</div>
    </section>
  );
}

// 두 칸 한 줄 목록 — 왼쪽 회색 이름, 오른쪽 값
function RowGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6">{children}</div>;
}

function Row({ label, value }: { label: string; value?: string | string[] }) {
  const val = Array.isArray(value) ? value.filter(Boolean).join(', ') : value;
  return (
    <div className="flex items-baseline justify-between gap-3 h-[44px] border-b border-[#F0F0EE] pt-3">
      <span className="flex-none text-[13px] text-[#999999]">{label}</span>
      <span className={'truncate text-right text-[15px] ' + (val ? 'text-[#111111]' : 'text-[#BBBBBB]')}>{val || '—'}</span>
    </div>
  );
}

// 고른 키워드 — 조용한 테두리 칩
function ChipList({ label, values }: { label: string; values: (string | undefined)[] }) {
  const list = values.filter((v): v is string => Boolean(v));
  return (
    <div className="text-center">
      <p className="mb-2 text-[13px] text-[#999999]">{label}</p>
      {list.length === 0 ? (
        <p className="text-[15px] text-[#BBBBBB]">—</p>
      ) : (
        <div className="flex flex-wrap justify-center gap-2">
          {list.map((v, i) => (
            <span key={`${v}-${i}`} className="inline-flex items-center h-9 px-3.5 rounded-lg border border-[#E5E5E5] text-[14px] text-[#111111]">
              {v}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function ListLine({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-center justify-center h-[44px] border-b border-[#F0F0EE] text-[15px] text-[#111111]">{children}</li>
  );
}
