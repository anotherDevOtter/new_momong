'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { PersonalColorAnalysis } from '@/components/3way/PersonalColorAnalysis';
import { ColorDesignEditorial } from '@/components/fit-color/ColorDesignEditorial';
import { ColorReviewEditorial } from '@/components/fit-color/ColorReviewEditorial';
import { INITIAL_FIT_COLOR } from '@/components/fit-color/fitColorData';
import { getCustomerById, getConsultationById } from '@/utils/api';
import type { ConsultationData } from '@/types';

// ─────────────────────────────────────────────────────────────────────────
// FIT 컬러컨설팅 (2026-12-12) — 코스 선택 화면의 'FIT 컬러컨설팅 (신규)' 카드로 들어온다.
//
//   1. 퍼스널 컬러 분석   — 2WAY 와 같은 화면 (PersonalColorAnalysis)
//   2. 오늘의 컬러 디자인 — 추천 헤어 컬러 · 오늘의 컬러 시술 · 다음 컬러 방향 · 6개월 관리 주기
//   3. 컬러 리포트 확인   — 디자이너 · 노트 → 자동 리포트 미리보기 → 저장 → 고객에게 보내기(공유 링크)
//
//   저장은 FIT 상담과 같은 자리 (hairStyleProposal.flow = 'fit-color').
//   고객 상세에서 '수정' 을 누르면 ?editId= 로 3단계부터 다시 연다.
// ─────────────────────────────────────────────────────────────────────────

const STEP_COLOR = 1;
const STEP_DESIGN = 2;
const STEP_REVIEW = 3;
const STEP_COUNT = 3;

type SaveStatus = 'idle' | 'saving' | 'saved' | 'failed';

export default function FitColorPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <FitColorInner />
    </Suspense>
  );
}

function FitColorInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, token, loading } = useAuth();

  const customerId = searchParams.get('customerId');
  const editId = searchParams.get('editId');

  const [step, setStep] = useState(STEP_COLOR);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [data, setData] = useState<ConsultationData>({
    ...INITIAL_FIT_COLOR,
    visitDate: new Date().toLocaleDateString('ko-KR'),
  });
  const [hydrating, setHydrating] = useState(true);

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, user, router]);

  // 고객 / 저장된 상담 불러오기
  useEffect(() => {
    if (!token) return;
    setHydrating(true);
    (async () => {
      try {
        if (editId) {
          const r = await getConsultationById(token, editId);
          setData({
            ...INITIAL_FIT_COLOR,
            id: r.id,
            customerId: r.customerId,
            clientInfo: r.clientInfo,
            hairStyleProposal: { ...INITIAL_FIT_COLOR.hairStyleProposal, ...r.hairStyleProposal },
            todayDesign: { ...INITIAL_FIT_COLOR.todayDesign, ...r.todayDesign },
            nextDirection: { ...INITIAL_FIT_COLOR.nextDirection, ...r.nextDirection },
            designCycleGuide: r.designCycleGuide ?? INITIAL_FIT_COLOR.designCycleGuide,
            designerName: r.designerName || '',
            visitDate: r.visitDate || '',
            afterNote: r.afterNote || '',
          });
          setSaveStatus('saved');
          setStep(STEP_REVIEW);
        } else if (customerId) {
          const c = await getCustomerById(token, customerId);
          setData((prev) => ({
            ...prev,
            customerId,
            clientInfo: {
              name: c.name,
              phone: c.phone || '',
              gender: (c.gender as 'female' | 'male' | '') || '',
              ageGroup: c.age_group || '',
            },
            designerName: user?.storeName || user?.ownerName || '',
          }));
          setStep(STEP_COLOR);
        } else {
          router.replace('/consulting/start?type=fit-color');
        }
      } catch (e) {
        console.error('FIT 컬러 데이터 로드 실패', e);
        router.replace('/consulting/start?type=fit-color');
      } finally {
        setHydrating(false);
      }
    })();
  }, [token, customerId, editId, user, router]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step]);

  if (loading || hydrating) {
    return <div className="min-h-screen flex items-center justify-center bg-white"><p className="text-sm text-[#999999]">불러오는 중...</p></div>;
  }
  if (!user) return null;

  const gender = data.clientInfo.gender;
  const setProposal = (patch: Partial<ConsultationData['hairStyleProposal']>) =>
    setData((prev) => ({ ...prev, hairStyleProposal: { ...prev.hairStyleProposal, ...patch } }));

  const goHome = () => {
    if (saveStatus === 'saved' || window.confirm('처음으로 돌아가면 현재 컨설팅 내용이 모두 사라집니다. 계속하시겠습니까?')) {
      router.push('/');
    }
  };

  const renderStep = () => {
    switch (step) {
      case STEP_COLOR:
        return (
          <PersonalColorAnalysis
            initial={data.hairStyleProposal.personalColor ?? null}
            isMale={gender === 'male'}
            onChange={(pc) => {
              // 톤을 빼면 그 톤에서 고른 헤어 컬러도 같이 뺀다
              setData((prev) => ({
                ...prev,
                hairStyleProposal: {
                  ...prev.hairStyleProposal,
                  personalColor: pc,
                  hairColors: (prev.hairStyleProposal.hairColors ?? []).filter((p) => pc.tones.includes(p.tone)),
                },
              }));
            }}
            onBack={() => router.push(`/consulting/start?type=fit-color&customerId=${data.customerId || customerId || ''}`)}
            onNext={() => setStep(STEP_DESIGN)}
          />
        );
      case STEP_DESIGN:
        return (
          <ColorDesignEditorial
            personalColor={data.hairStyleProposal.personalColor ?? null}
            hairColors={data.hairStyleProposal.hairColors ?? []}
            todayDesign={data.todayDesign}
            nextDirection={data.nextDirection}
            cycle={data.designCycleGuide.cycle}
            clientName={data.clientInfo.name}
            gender={gender}
            onHairColorsChange={(hairColors) => setProposal({ hairColors })}
            onTodayDesignChange={(todayDesign) => setData((prev) => ({ ...prev, todayDesign }))}
            onNextDirectionChange={(nextDirection) => setData((prev) => ({ ...prev, nextDirection }))}
            onCycleChange={(designCycleGuide) => setData((prev) => ({ ...prev, designCycleGuide }))}
            onBack={() => setStep(STEP_COLOR)}
            onNext={() => setStep(STEP_REVIEW)}
          />
        );
      case STEP_REVIEW:
        return (
          <ColorReviewEditorial
            data={data}
            onChange={setData}
            saveStatus={saveStatus}
            onSaveStatusChange={setSaveStatus}
            onGoToStep={setStep}
            onBack={() => setStep(STEP_DESIGN)}
            onRestart={() => router.push('/')}
          />
        );
      default:
        return null;
    }
  };

  return (
    <>
      <ProgressBar
        currentStep={step}
        totalSteps={STEP_COUNT + 1}
        leftSlot={
          <button
            onClick={goHome}
            className="text-xs text-gray-400 hover:text-gray-700 px-2 py-1 border border-gray-200 rounded hover:border-gray-400 transition-colors whitespace-nowrap"
          >
            처음으로
          </button>
        }
      />
      {renderStep()}
    </>
  );
}
