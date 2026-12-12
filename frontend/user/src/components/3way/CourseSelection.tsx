import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Check } from 'lucide-react';
import { useFeatures } from '@/contexts/FeaturesContext';
import { btnPrimary } from '@/components/ui/buttonTone';

interface CourseSelectionProps {
  onNext: (courseId: string) => void;
}

type Tab = '3way' | 'fit';
type TwoWayOption = 'personal' | 'skeleton';

interface CourseItem {
  id: string;
  title: string;
  /** 버튼 글자 — '3WAY로 시작하기' 처럼 받침에 맞춰 조사를 붙인다 */
  cta: string;
  /** COMPOSITION — 무엇을 진단하는지 */
  description: string;
  /** SERVICES — 받는 서비스 (없으면 칸을 그리지 않는다) */
  services?: string;
  recommended?: boolean;
  /** 아직 흐름이 없는 코스 — 보이기만 하고 고를 수 없다 */
  comingSoon?: boolean;
}

// 컨설팅 코스 선택 — A안 (2026-12-12)
//  · 위 상담 탭 3WAY / FIT 두 칸, 글자는 각 칸 가운데
//  · 아래 코스는 박스형(숫자 없음), 고른 박스는 검정 테두리 + 체크
//  · 버튼은 1WAY 신규와 같은 톤(btnPrimary)
// 코스 id 는 예전 카드와 같다: new3 · new2-personal/new2-skeleton · new · fit-new
export function CourseSelection({ onNext }: CourseSelectionProps) {
  const { features } = useFeatures();

  // 2WAY 옵션 — 기능 설정에서 켜진 것만 (꺼진 골격 진단이 보이지 않게, 2026-12-08)
  const twoWayOptions: { id: TwoWayOption; label: string; items: string }[] = [
    ...(features.courses['2way-personal'] ? [{ id: 'personal' as const, label: '옵션 A', items: '얼굴 정밀 분석 + 퍼스널 컬러' }] : []),
    ...(features.courses['2way-skeleton'] ? [{ id: 'skeleton' as const, label: '옵션 B', items: '얼굴 정밀 분석 + 골격 이미지 진단' }] : []),
  ];

  const threeWayCourses: CourseItem[] = [
    ...(features.courses['3way']
      ? [{ id: 'new3', title: '3WAY 헤어컨설팅', cta: '3WAY로 시작하기', recommended: true, description: '얼굴 정밀 분석 + 퍼스널 컬러 + 골격 이미지 진단', services: '헤어컨설팅 + CUT + 스타일 코칭 + 3WAY HAIR REPORT 제공' }]
      : []),
    ...(twoWayOptions.length > 0
      ? [{ id: 'new2', title: '2WAY 헤어컨설팅', cta: '2WAY로 시작하기', description: '', services: '헤어컨설팅 + CUT + 스타일 코칭 + 2WAY HAIR REPORT 제공' }]
      : []),
    { id: 'new', title: '1WAY 헤어컨설팅', cta: '1WAY로 시작하기', description: '얼굴 정밀 분석 기반 헤어컨설팅', services: 'CUT + 스타일 코칭 + 1WAY HAIR REPORT 제공' },
  ];

  // FIT CUT 은 FIT 수정본(/fit-new), FIT COLOR 는 FIT 컬러컨설팅(/fit-color) 으로 들어간다.
  const fitCourses: CourseItem[] = [
    { id: 'fit-new', title: 'FIT CUT', cta: 'FIT CUT으로 시작하기', description: '오늘 어울리는 커트 디자인 제안', services: '오늘의 CUT 디자인 + 다음 디자인 방향 · 6개월 관리 주기 + AFTER NOTE 제공' },
    { id: 'fit-color', title: 'FIT COLOR', cta: 'FIT COLOR로 시작하기', description: '퍼스널 컬러 진단 기반 컬러컨설팅', services: '오늘의 컬러 디자인 + 다음 컬러 방향 · 6개월 관리 주기 + COLOR REPORT 제공' },
  ];

  const [tab, setTab] = useState<Tab>('3way');
  const [selectedCourse, setSelectedCourse] = useState<string | null>(null);
  const [twoWayOption, setTwoWayOption] = useState<TwoWayOption | null>(null);

  const courses = tab === '3way' ? threeWayCourses : fitCourses;
  const selected = courses.find((c) => c.id === selectedCourse) ?? null;

  const switchTab = (next: Tab) => {
    if (next === tab) return;
    setTab(next);
    setSelectedCourse(null);
    setTwoWayOption(null);
  };

  const selectCourse = (course: CourseItem) => {
    if (course.comingSoon) return;
    setSelectedCourse(course.id);
    if (course.id !== 'new2') {
      setTwoWayOption(null);
    } else if (twoWayOptions.length === 1) {
      // 켜진 옵션이 하나뿐이면 따로 고를 필요 없이 그것으로
      setTwoWayOption(twoWayOptions[0].id);
    }
  };

  const nextEnabled = !!selected && (selected.id !== 'new2' || twoWayOption !== null);

  const handleNext = () => {
    if (!selected || !nextEnabled) return;
    onNext(selected.id === 'new2' ? `new2-${twoWayOption}` : selected.id);
  };

  const labelCls = 'mt-4 text-[10px] tracking-[0.15em] font-medium text-[#AAAAAA]';

  const ctaLabel = !selected
    ? '코스를 선택해주세요'
    : selected.id === 'new2' && !twoWayOption
      ? '진단 조합을 선택해주세요'
      : selected.cta;

  return (
    <div className="min-h-[calc(100vh-53px)] bg-white px-6 pt-12 pb-10 flex flex-col">
      <div className="w-full max-w-xl mx-auto flex-1 flex flex-col">
        {/* 상담 탭 — 3WAY / FIT */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }}>
          <p className="text-center text-[10px] tracking-[0.3em] text-[#999999] mb-4">SELECT COURSE</p>
          <div role="tablist" className="grid grid-cols-2 border-b border-[#E5E5E5]">
            {(['3way', 'fit'] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => switchTab(t)}
                className={`pb-3 text-center text-[22px] font-bold tracking-[0.01em] transition-colors ${
                  tab === t
                    ? 'text-[#111111] shadow-[inset_0_-2px_0_#111111]'
                    : 'text-[#C8C8C8] hover:text-[#777777]'
                }`}
              >
                {t === '3way' ? '3WAY' : 'FIT'}
              </button>
            ))}
          </div>
        </motion.div>

        {/* 코스 박스 */}
        <div className="flex-1 flex flex-col justify-center gap-3 py-10">
          {courses.map((course, index) => {
            const isSelected = selectedCourse === course.id;
            return (
              <motion.div
                key={`${tab}-${course.id}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.08, duration: 0.4 }}
                role="button"
                tabIndex={course.comingSoon ? -1 : 0}
                aria-pressed={isSelected}
                aria-disabled={course.comingSoon}
                onClick={() => selectCourse(course)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectCourse(course); }
                }}
                className={`relative rounded-lg border bg-white p-5 pr-14 transition-colors ${
                  course.comingSoon
                    ? 'border-[#EEEEEE] cursor-not-allowed'
                    : isSelected
                      ? 'border-[#111111] cursor-pointer'
                      : 'border-[#E5E5E5] hover:border-[#111111] cursor-pointer'
                }`}
              >
                <div className="flex items-center gap-2">
                  <h3 className={`text-[17px] font-bold tracking-[-0.01em] ${course.comingSoon ? 'text-[#BBBBBB]' : 'text-[#111111]'}`}>
                    {course.title}
                  </h3>
                  {course.recommended && (
                    <span className="px-1.5 py-0.5 bg-[#111111] text-white text-[9px] tracking-[0.15em] font-medium">추천</span>
                  )}
                  {course.comingSoon && (
                    <span className="px-1.5 py-0.5 border border-[#E5E5E5] text-[#999999] text-[10px] tracking-[0.05em]">준비 중</span>
                  )}
                </div>
                {/* COMPOSITION — 2WAY 는 옵션 A/B 를 줄마다 고른다 */}
                <p className={labelCls}>COMPOSITION</p>
                {course.id === 'new2' ? (
                  <div className="mt-2 space-y-1.5">
                    {twoWayOptions.map((opt) => {
                      const on = isSelected && twoWayOption === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedCourse('new2');
                            setTwoWayOption(opt.id);
                          }}
                          className={`w-full flex items-center gap-3 rounded-md border px-3 py-2.5 text-left transition-colors ${
                            on ? 'border-[#111111]' : 'border-[#E5E5E5] hover:border-[#111111]'
                          }`}
                        >
                          <span className={`w-3.5 h-3.5 rounded-full flex-none border-[1.5px] ${on ? 'border-[4px] border-[#111111]' : 'border-[#CCCCCC]'}`} />
                          <span className="text-[12px] text-[#777777] w-11 flex-none">{opt.label}</span>
                          <span className="text-[13.5px] font-medium text-[#111111]">{opt.items}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className={`mt-1.5 text-[13.5px] font-medium leading-[1.6] ${course.comingSoon ? 'text-[#CCCCCC]' : 'text-[#111111]'}`}>
                    {course.description}
                  </p>
                )}

                {/* SERVICES */}
                {course.services && (
                  <>
                    <p className={`${labelCls} mt-4`}>SERVICES</p>
                    <p className="mt-1.5 text-[13px] leading-[1.6] text-[#777777]">{course.services}</p>
                  </>
                )}

                {/* 체크 표시 */}
                {!course.comingSoon && (
                  <span
                    className={`absolute right-5 top-5 w-5 h-5 flex items-center justify-center border-[1.5px] transition-colors ${
                      isSelected ? 'bg-[#111111] border-[#111111]' : 'bg-white border-[#CCCCCC]'
                    }`}
                  >
                    {isSelected && <Check size={12} color="#FFFFFF" strokeWidth={3} />}
                  </span>
                )}
              </motion.div>
            );
          })}
        </div>

        {/* 시작 버튼 — 1WAY 신규와 같은 톤 */}
        <button type="button" onClick={handleNext} disabled={!nextEnabled} className={`group w-full ${btnPrimary}`}>
          <span>{ctaLabel}</span>
          {nextEnabled && <ArrowRight className="w-4 h-4" strokeWidth={1.5} />}
        </button>
      </div>
    </div>
  );
}
