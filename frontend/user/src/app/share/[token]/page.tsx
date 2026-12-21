'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { verifyShare } from '@/utils/api';
import { ConsultationData } from '@/types';
import { PremiumReport as NewPremiumReport } from '@/components/new/PremiumReport';
// 시안3 구조. 오늘 이후에 만든 기록만 이걸로 그린다 — 아래 주석 참고.
import { PremiumReport as NewPremiumReportV2 } from '@/components/new/PremiumReportV2';
import { Lock, Eye, EyeOff } from 'lucide-react';
import { FitNewReport, isFitNewRecord } from '@/components/fit-new/FitNewReport';
import { FitColorReport } from '@/components/fit-color/FitColorReport';
import { isFitColorRecord } from '@/components/fit-color/fitColorData';
import { TONE_BY_KEY } from '@/components/personalColor/tones';
import { PersonalColorTonePage } from '@/components/personalColor/PersonalColorTonePage';

export default function SharePage() {
  const params = useParams();
  const shareToken = params.token as string;

  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [consultation, setConsultation] = useState<ConsultationData | null>(null);

  const handleVerify = async () => {
    if (!password.trim()) {
      setError('비밀번호를 입력해주세요');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await verifyShare(shareToken, password);
      setConsultation(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : '오류가 발생했습니다');
    } finally {
      setLoading(false);
    }
  };

  if (consultation) {
    // 개편 코스(new/1WAY)로 저장된 상담은 리포트 그대로 보여준다.
    // 판별 기준은 이목구비 위치값 — 그 코스에서만 저장된다.
    const three = (consultation.clientInfo as unknown as { threeWay?: SharedThreeWay })?.threeWay;
    if (three?.faceItemPositions && Object.keys(three.faceItemPositions).length > 0) {
      return <SharedReportView data={consultation} three={three} />;
    }
    // FIT-NEW 로 저장된 기록은 1WAY 톤 새 리포트 (예전 /fit 기록은 아래 AFTER NOTE 그대로) (2026-12-12)
    if (isFitNewRecord(consultation)) return <FitNewReport data={consultation} />;
    // FIT 컬러컨설팅 기록은 자동 컬러 리포트 (2026-12-12)
    if (isFitColorRecord(consultation)) return <FitColorReport data={consultation} />;
    return <AfterNoteView data={consultation} />;
  }

  return (
    <div className="min-h-screen bg-white flex items-center justify-center px-6">
      <div className="w-full max-w-sm space-y-8">
        <div className="text-center space-y-3">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-[#F5F5F5] border border-[#EAEAEA] mx-auto">
            <Lock size={24} className="text-[#111111]" />
          </div>
          <h1 className="text-lg font-semibold text-[#111111]">AFTER NOTE</h1>
          <p className="text-sm text-[#777777]">비밀번호를 입력하면 결과를 확인할 수 있습니다</p>
        </div>

        <div className="space-y-4">
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(''); }}
              onKeyDown={(e) => e.key === 'Enter' && handleVerify()}
              placeholder="비밀번호 입력"
              className="w-full h-12 px-4 pr-12 border border-[#E5E5E5] text-sm focus:outline-none focus:border-[#111111] transition-colors"
              autoFocus
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#999999] hover:text-[#111111]"
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          {error && <p className="text-xs text-red-500">{error}</p>}

          <button
            onClick={handleVerify}
            disabled={loading}
            className="w-full h-12 bg-[#111111] text-white text-sm font-medium hover:bg-[#222222] transition-colors disabled:opacity-40"
          >
            {loading ? '확인 중...' : '확인'}
          </button>
        </div>

        <p className="text-center text-[11px] tracking-[0.2em] text-[#BBBBBB] uppercase">MERCI MOMONG</p>
      </div>
    </div>
  );
}

/** 개편 코스가 저장하는 값 (client_info.threeWay) 중 리포트를 그리는 데 쓰는 것들 */
type SharedThreeWay = {
  faceItemPositions?: Record<string, number>;
  faceValues?: Record<string, string>;
  faceNumbers?: Record<string, number>;
  finalImageType?: { en?: string; ko?: string } | null;
  hairConsulting?: {
    style?: Record<string, string | null>;
    // 모질 4축(손상도·굵기·숱·곱슬). 리포트의 모질 페이지가 이 값을 쓴다 (2026-09-10)
    condition?: Record<string, string | null>;
    targetType?: { en: string; ko: string } | null;
  } | null;
  /** 예전 '헤어질감' 화면이 저장하던 값. 화면을 뺀 뒤로는 새로 안 쌓인다 */
  hairTexture?: Record<string, string | null> | null;
  /** 퍼스널 컬러 결과 — tones: 고른 12톤 키(톤 페이지), 나머지: 2WAY(신규) 리포트의 '어울리는 헤어 컬러' */
  personalColor?: { tones?: string[]; season?: string; seasonName?: string; metal?: 'gold' | 'silver' | null; baseTone?: 'warm' | 'neutral' | 'cool' | null; seasonTones?: string[]; metals?: string[]; baseTones?: string[]; seasons?: string[]; toneMap?: Record<string, string[]> } | null;
  /** 골격 진단 (타입 · 밸런스 체크) — 리포트 BODY TYPE 장 */
  skeleton?: unknown;
  cycleData?: { selectedMonths?: unknown[]; directions?: string[]; changeLevel?: number; todayServices?: string[]; subSelections?: Record<string, string> } | null;
  /** 얼굴 분석 결과 — faceImageUrl: 손님 얼굴 사진 (서버가 읽을 때 새로 서명해 준다) */
  faceAnalysis?: { faceImageUrl?: string | null } | null;
  /** 오늘의 시술 전·후 사진 */
  treatmentPhotos?: { before?: string | null; after?: string | null } | null;
};

/**
 * 리포트 표지에 찍을 코스. 저장된 코스 이름('2WAY (Personal Color) (신규 이식 · 개발)' 등)으로
 * 2WAY(신규) 를 가려낸다. 그 외(예전 기록 포함)는 지금처럼 1WAY(신규) 로 그린다.
 */
function courseIdOf(data: ConsultationData): string {
  const course = ((data.clientInfo as unknown as { course?: string })?.course || '').toUpperCase();
  if (course.startsWith('3WAY') && course.includes('신규')) return 'new3';
  if (course.startsWith('2WAY')) return course.includes('SKELETON') ? 'new2-skeleton' : 'new2-personal';
  return 'new';
}

/**
 * 공유 링크로 열리는 리포트.
 * 로그인 없이 열리므로 분석을 다시 조회할 수 없다 → 저장해 둔 값만으로 그린다.
 */
/** 상담에서 고른 퍼스널 컬러 톤 페이지들. 고른 톤이 없으면 아무것도 그리지 않는다 */
function SharedToneSection({ three, gender }: { three: SharedThreeWay; gender?: string | null }) {
  const tones = (three.personalColor?.tones ?? []).map(k => TONE_BY_KEY[k]).filter(Boolean);
  if (!tones.length) return null;
  return (
    <div className="max-w-3xl mx-auto mt-8 space-y-8">
      {tones.map(t => (
        <div key={t.key} className="bg-white p-6 md:p-12">
          <PersonalColorTonePage tone={t} gender={gender} />
        </div>
      ))}
    </div>
  );
}

/** 새 리포트(PremiumReportV2)가 나온 날. 이날부터 만든 기록은 링크도 새 리포트로 그린다 */
const V2_REPORT_SINCE = new Date('2026-09-12T00:00:00+09:00').getTime();

function SharedReportView({ data, three }: { data: ConsultationData; three: SharedThreeWay }) {
  // 리포트를 시안3 구조(표지+4장)로 바꿨지만, 그 전에 만든 기록에는 '오늘의 시술'
  // 같은 값이 아예 없다. 그런 기록을 새 리포트로 그리면 절반이 빈 채로 나가므로,
  // 값이 있는 기록만 새 리포트로 그리고 나머지는 예전 리포트를 그대로 쓴다.
  // (고객이 이미 받아 간 링크가 바뀌면 안 된다) (2026-09-11)
  // 그런데 새 리포트가 나온 뒤의 상담이라도 '오늘의 시술'을 안 고르면 예전 리포트로
  // 빠져서, 같은 손님의 PDF(늘 새 리포트)와 링크 모양이 달라졌다. → 새 리포트가 나온
  // 날(2026-09-12) 이후에 만든 기록은 시술을 안 골랐어도 새 리포트로 그린다 (2026-12-15)
  const createdAt = data.createdAt ? new Date(data.createdAt).getTime() : NaN;
  const isV2Record = (three.cycleData?.todayServices?.length ?? 0) > 0
    || (!Number.isNaN(createdAt) && createdAt >= V2_REPORT_SINCE);

  const common = {
    embedded: true as const,
    customerName: data.clientInfo?.name || '',
    consultDate: data.visitDate || (data.createdAt ? new Date(data.createdAt).toLocaleDateString('ko-KR') : ''),
    designerName: data.designerName || '디자이너',
    selectedCourse: courseIdOf(data),
  };

  if (isV2Record) {
    return (
      <div className="min-h-screen bg-[#F5F5F7] py-8">
        <NewPremiumReportV2
          {...common}
          onBack={() => undefined}
          cycleData={(three.cycleData ?? null) as never}
          hairStyle={(three.hairConsulting?.style ?? null) as never}
          hairCondition={(three.hairConsulting?.condition ?? null) as never}
          hairTargetType={three.hairConsulting?.targetType?.en ?? null}
          // 성별이 기록에 없으면, 남자 표에만 있는 타입을 골랐는지로 가린다
          gender={data.clientInfo?.gender
            || (['SPORTY', 'GENTLE', 'MASCULINE'].includes(three.hairConsulting?.targetType?.en ?? '') ? 'male' : null)}
          facePosMap={three.faceItemPositions ?? {}}
          // 손님 사진을 넘기지 않으면 리포트가 예시 사진(성별 추정)을 대신 그려서,
          // 여자 손님 링크에 남자 예시 얼굴이 나왔다 (2026-12-16)
          facePhotoUrl={three.faceAnalysis?.faceImageUrl ?? null}
          beforePhoto={three.treatmentPhotos?.before ?? null}
          afterPhoto={three.treatmentPhotos?.after ?? null}
          initialSubSel={three.cycleData?.subSelections ?? {}}
          personalColor={three.personalColor ?? null}
          skeleton={three.skeleton ?? null}
        />
        <SharedToneSection three={three} gender={data.clientInfo?.gender} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F5F7] py-8">
      <NewPremiumReport
        embedded
        onClose={() => undefined}
        customerName={data.clientInfo?.name || ''}
        consultDate={data.visitDate || (data.createdAt ? new Date(data.createdAt).toLocaleDateString('ko-KR') : '')}
        designerName={data.designerName || '디자이너'}
        selectedCourse={courseIdOf(data)}
        cycleData={(three.cycleData ?? null) as never}
        hairStyle={(three.hairConsulting?.style ?? null) as never}
        hairCondition={(three.hairConsulting?.condition ?? null) as never}
        legacyHairTexture={three.hairTexture ?? null}
        hairTargetType={three.hairConsulting?.targetType ?? null}
        faceValues={three.faceValues ?? {}}
        faceNumbers={three.faceNumbers ?? {}}
        facePosMap={three.faceItemPositions ?? {}}
      />
      <SharedToneSection three={three} gender={data.clientInfo?.gender} />
    </div>
  );
}

function AfterNoteView({ data }: { data: ConsultationData }) {
  return (
    <div className="min-h-screen bg-white font-sans">
      {/* PAGE 1 */}
      <div className="max-w-2xl mx-auto px-12 py-16 space-y-10">
        {/* 헤더 */}
        <div className="text-center mb-10">
          <div className="text-2xl font-semibold tracking-[0.08em] text-[#1C1C1C] mb-2">AFTER NOTE</div>
          <div className="text-xs text-[#999999] tracking-[0.02em]">Today&apos;s Design Record</div>
        </div>

        {/* 고객 기본 정보 */}
        <div className="grid grid-cols-3 gap-5 pb-4 border-b border-[#EAEAEA]">
          <div>
            <div className="text-[11px] text-[#999999] mb-1">고객명</div>
            <div className="text-sm text-[#1C1C1C]">{data.clientInfo.name}</div>
          </div>
          <div>
            <div className="text-[11px] text-[#999999] mb-1">방문일</div>
            <div className="text-sm text-[#1C1C1C]">{data.visitDate}</div>
          </div>
          <div>
            <div className="text-[11px] text-[#999999] mb-1">담당 디자이너</div>
            <div className="text-[15px] font-semibold text-[#1C1C1C] tracking-wide">{data.designerName}</div>
          </div>
        </div>

        {/* IMAGE TYPE & HAIR CONDITION */}
        <div>
          <div className="text-sm font-semibold tracking-[0.05em] text-[#1C1C1C] mb-4">IMAGE TYPE &amp; HAIR CONDITION</div>
          <div className="grid grid-cols-2 gap-4">
            {/* IMAGE TYPE */}
            <div className="border border-[#EAEAEA] p-4">
              <div className="text-[11px] font-semibold text-[#6E1F2A] tracking-[0.03em] mb-3">IMAGE TYPE</div>
              {['WARM', 'NEUTRAL', 'COOL'].map((type) => {
                const selected = data.faceImageType?.type?.toUpperCase() === type;
                return (
                  <div key={type} className="flex items-center mb-2.5">
                    <div className={`w-3.5 h-3.5 mr-2.5 flex items-center justify-center flex-shrink-0 ${selected ? 'bg-[#6E1F2A] border-2 border-[#6E1F2A]' : 'border border-[#CCCCCC]'}`}>
                      {selected && <div className="w-1.5 h-1.5 bg-white" />}
                    </div>
                    <span className={`text-sm ${selected ? 'text-[#6E1F2A] font-semibold' : 'text-[#AAAAAA]'}`}>{type}</span>
                  </div>
                );
              })}
              <div className="text-[10px] text-[#999999] leading-relaxed pt-2.5 border-t border-[#F5F5F5] mt-1">현재 인상 기준 최적 이미지 타입</div>
            </div>

            {/* HAIR CONDITION */}
            <div className="border border-[#EAEAEA] p-4">
              <div className="text-[11px] font-semibold text-[#6E1F2A] tracking-[0.03em] mb-3">HAIR CONDITION</div>
              {data.hairCondition?.damageLevel && (
                <div className="mb-2.5">
                  <div className="text-[10px] text-[#999999] mb-0.5">손상도</div>
                  <div className="text-sm text-[#1C1C1C]">{data.hairCondition.damageLevel}</div>
                </div>
              )}
              {data.hairCondition?.hairType?.length > 0 && (
                <div className="mb-2.5">
                  <div className="text-[10px] text-[#999999] mb-0.5">모질</div>
                  <div className="text-sm text-[#1C1C1C]">{data.hairCondition.hairType.join(', ')}</div>
                </div>
              )}
              {data.hairCondition?.density && (
                <div className="mb-2.5">
                  <div className="text-[10px] text-[#999999] mb-0.5">숱</div>
                  <div className="text-sm text-[#1C1C1C]">{data.hairCondition.density}</div>
                </div>
              )}
              <div className="text-[10px] text-[#999999] leading-relaxed pt-2.5 border-t border-[#F5F5F5] mt-1">모발 컨디션 기준 조율</div>
            </div>
          </div>
        </div>

        {/* TODAY DESIGN */}
        {[data.todayDesign?.length, data.todayDesign?.bangs, data.todayDesign?.curlTexture, data.todayDesign?.color].some((v) => v?.length > 0) && (
          <div>
            <div className="text-sm font-semibold tracking-[0.05em] text-[#1C1C1C] mb-4">TODAY DESIGN</div>
            <div className="border border-[#EAEAEA]">
              <div className="grid grid-cols-[20%_30%_50%] border-b border-[#EAEAEA] bg-[#FAFAFA]">
                {['항목', '결과', '메모'].map((h) => (
                  <div key={h} className="px-3 py-2.5 text-xs text-[#555555] border-r last:border-r-0 border-[#EAEAEA]">{h}</div>
                ))}
              </div>
              {[
                { label: '길이', values: data.todayDesign.length, memo: data.todayDesign.lengthMemo },
                { label: '앞머리', values: data.todayDesign.bangs, memo: data.todayDesign.bangsMemo },
                { label: '컬 / 질감', values: data.todayDesign.curlTexture, memo: data.todayDesign.curlTextureMemo },
                { label: '컬러', values: data.todayDesign.color, memo: data.todayDesign.colorMemo },
              ].filter(r => r.values?.length > 0).map((row, idx, arr) => (
                <div key={row.label} className={`grid grid-cols-[20%_30%_50%] min-h-[42px] ${idx < arr.length - 1 ? 'border-b border-[#EAEAEA]' : ''}`}>
                  <div className="px-3 py-3 text-xs text-[#555555] border-r border-[#EAEAEA] flex items-center">{row.label}</div>
                  <div className="px-3 py-3 text-xs font-semibold text-[#111111] border-r border-[#EAEAEA] flex items-center">{row.values.join(', ')}</div>
                  <div className="px-3 py-3 text-xs text-[#555555] flex items-center">{row.memo || '-'}</div>
                </div>
              ))}
            </div>
            <div className="mt-3 p-4 border border-[#EAEAEA]">
              <p className="text-xs text-[#555555] leading-relaxed">
                현재 얼굴 밸런스와 모질 컨디션을 기준으로 안정적인 방향으로 진행된 디자인입니다.<br />
                손상도와 이미지 변화에 따라 다음 방문 시 디자인이 조정될 수 있습니다.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* PAGE 2 */}
      {(data.nextDirection?.lengthChange?.length > 0 || data.nextDirection?.colorChange?.length > 0 || data.nextDirection?.others?.length > 0 || data.designCycleGuide?.selectedMonths?.filter(m => m.services.length > 0).length > 0 || data.afterNote) && (
        <div className="max-w-2xl mx-auto px-12 py-16 space-y-10 border-t-4 border-[#F5F5F5]">
          <div className="text-center mb-10">
            <div className="text-2xl font-semibold tracking-[0.08em] text-[#1C1C1C] mb-2">FUTURE DIRECTION</div>
            <div className="text-xs text-[#999999] tracking-[0.02em]">Next Design Strategy</div>
          </div>

          {/* NEXT DIRECTION */}
          {(data.nextDirection?.lengthChange?.length > 0 || data.nextDirection?.colorChange?.length > 0 || data.nextDirection?.others?.length > 0) && (
            <div>
              <div className="text-sm font-semibold tracking-[0.05em] text-[#1C1C1C] mb-4">NEXT DIRECTION</div>
              <div className="flex flex-wrap gap-3 mb-3">
                {data.nextDirection.lengthChange?.map((v) => (
                  <span key={v} className="px-4 py-2 border border-[#6E1F2A] text-xs text-[#6E1F2A] font-semibold">길이 변화 ({v})</span>
                ))}
                {data.nextDirection.colorChange?.map((v) => (
                  <span key={v} className="px-4 py-2 border border-[#6E1F2A] text-xs text-[#6E1F2A] font-semibold">컬러 변화 ({v})</span>
                ))}
                {data.nextDirection.others?.map((v, i) => (
                  <span key={i} className="px-4 py-2 border border-[#6E1F2A] text-xs text-[#6E1F2A] font-semibold">{v}</span>
                ))}
              </div>
            </div>
          )}

          {/* DESIGN ROADMAP */}
          {data.designCycleGuide?.selectedMonths?.filter(m => m.services.length > 0).length > 0 && (
            <div>
              <div className="text-sm font-semibold tracking-[0.05em] text-[#1C1C1C] mb-4">DESIGN ROADMAP</div>
              <div className="max-w-sm">
                {data.designCycleGuide.selectedMonths
                  .filter(m => m.services.length > 0)
                  .sort((a, b) => {
                    // FIT-NEW 는 방문일부터 시간순으로 저장돼 있다 — 해를 넘기면(10월→12월→2월) 월 번호순 정렬이 틀린다
                    if (data.designCycleGuide.cycle) return 0;
                    const order = ['1월','2월','3월','4월','5월','6월','7월','8월','9월','10월','11월','12월'];
                    return order.indexOf(a.month) - order.indexOf(b.month);
                  })
                  .map((monthData) => (
                    <div key={monthData.month} className="flex items-center py-3 border-b border-[#EAEAEA]">
                      <div className="text-sm text-[#1C1C1C] w-14">{monthData.month}</div>
                      <div className="text-sm text-[#999999] mx-4">—</div>
                      <div className="text-sm text-[#6E1F2A] font-semibold">
                        {monthData.services.join(', ')}
                        {monthData.memo && <span className="text-xs text-[#999999] font-normal ml-2">({monthData.memo})</span>}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* PROFESSIONAL NOTE */}
          {data.afterNote && (
            <div>
              <div className="text-sm font-semibold tracking-[0.05em] text-[#1C1C1C] mb-4">PROFESSIONAL NOTE</div>
              <div className="p-4 border border-[#EAEAEA]">
                <p className="text-xs text-[#666666] leading-relaxed whitespace-pre-line">{data.afterNote}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 퍼스널 컬러 톤 — 예전 흐름(2WAY 퍼스널 컬러 등)으로 저장한 상담도 고른 톤을 보여 준다.
          고른 톤이 없는 기록은 아무것도 그리지 않으므로 이미 나간 링크는 그대로다. */}
      <SharedToneSection three={(data.clientInfo as unknown as { threeWay?: SharedThreeWay })?.threeWay ?? {}} gender={data.clientInfo?.gender} />

      {/* 푸터 */}
      <div className="max-w-2xl mx-auto px-12 py-8 text-center border-t border-[#EAEAEA]">
        <p className="text-[10px] text-[#CCCCCC] leading-relaxed mb-2">
          디자인은 고정되지 않습니다.<br />
          얼굴, 이미지, 컨디션에 따라 매 방문마다 FIT는 달라질 수 있습니다.
        </p>
        <p className="text-xs text-[#999999] tracking-[0.05em] font-medium">MERCI MOMONG</p>
      </div>
    </div>
  );
}
