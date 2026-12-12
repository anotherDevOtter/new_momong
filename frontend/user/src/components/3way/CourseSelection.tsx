import { useState } from 'react';
import { motion } from 'motion/react';
import { Check } from 'lucide-react';
import { CourseCard } from './CourseCard';
import { NavigationButtons } from './NavigationButtons';
import { useFeatures } from '@/contexts/FeaturesContext';

interface CourseSelectionProps {
  onNext: (courseId: string) => void;
  onBack?: () => void;
}

export function CourseSelection({ onNext, onBack }: CourseSelectionProps) {
  const { features } = useFeatures();
  const [selectedCourse, setSelectedCourse] = useState<string | null>(null);
  const [selected2WayOption, setSelected2WayOption] = useState<'personal' | 'skeleton' | null>(null);

  const twoWayAvailable =
    features.courses['2way-personal'] || features.courses['2way-skeleton'];

  // 시안 이식본('new' 코스) 카드.
  // 스테이징에서 내부 테스트를 하기로 해서 운영 빌드에서도 보이게 열어뒀다 (2026-09-02).
  // 기존 1WAY 를 이 코스로 교체하는 시점에 이 카드와 'new' 코스를 함께 지운다.
  const devCourse = true;

  // 2WAY 카드의 옵션 A/B 설명 — 기능 설정에서 켜진 옵션만 적는다 (꺼진 골격 진단이 설명에 보이지 않게, 2026-12-08)
  const twoWayOptions = [
    ...(features.courses['2way-personal']
      ? [{ label: '옵션 A:', items: ['얼굴 정밀 분석', '퍼스널 컬러'] }]
      : []),
    ...(features.courses['2way-skeleton']
      ? [{ label: '옵션 B:', items: ['얼굴 정밀 분석', '골격 이미지 진단'] }]
      : []),
  ];

  // 숨겨 둔 기존 코스 카드 — 신규 카드가 같은 문구로 자리를 대신한다 (2026-12-12).
  // 다시 보이게 하려면 여기서 빼면 된다.
  const hiddenCourses = ['3way', '2way', '1way'];

  const courses = [
    {
      id: '3way',
      title: '3WAY 헤어컨설팅',
      recommended: true,
      description: '얼굴 정밀 분석 + 퍼스널 컬러 + 골격 이미지 진단',
      services: '헤어컨설팅 + CUT + 스타일 코칭 + 3WAY HAIR REPORT 제공',
      footer: '가장 정밀한 분석 시스템',
    },
    {
      id: '2way',
      title: '2WAY 헤어컨설팅',
      options: twoWayOptions,
      services: '헤어컨설팅 + CUT + 스타일 코칭 + 3WAY HAIR REPORT 제공',
    },
    {
      id: '1way',
      title: '1WAY 헤어컨설팅',
      description: '얼굴 정밀 분석 기반 헤어컨설팅',
      services: 'CUT + 스타일 코칭 + 3WAY HAIR REPORT 제공',
    },
    // 신규 코스 카드 — 기존 3WAY·2WAY·1WAY 카드 문구를 그대로 쓰고, 순서도 기존처럼 3→2→1 (2026-12-12).
    // 기존 카드 3개는 아래 hiddenCourses 로 숨긴다. devCourse 가 false 면 filter 에서 걸러진다.
    {
      id: 'new3',
      title: '3WAY 헤어컨설팅 (신규)',
      recommended: true,
      description: '얼굴 정밀 분석 + 퍼스널 컬러 + 골격 이미지 진단',
      services: '헤어컨설팅 + CUT + 스타일 코칭 + 3WAY HAIR REPORT 제공',
      footer: '가장 정밀한 분석 시스템',
    },
    // 2WAY 시안 이식본 — 'new' 흐름 + 진단 1축(퍼스널 컬러 또는 골격). 옵션 A/B 는 기존 2WAY 와 같다.
    {
      id: 'new2',
      title: '2WAY 헤어컨설팅 (신규)',
      options: twoWayOptions,
      services: '헤어컨설팅 + CUT + 스타일 코칭 + 3WAY HAIR REPORT 제공',
    },
    {
      id: 'new',
      title: '1WAY 헤어컨설팅 (신규)',
      description: '얼굴 정밀 분석 기반 헤어컨설팅',
      services: 'CUT + 스타일 코칭 + 3WAY HAIR REPORT 제공',
    },
    // 테스트 전용 — FIT 수정본 (2026-10-28). 3WAY 코스가 아니라 /fit-new 로 들어간다.
    // 기존 FIT 을 이것으로 교체하는 시점에 이 카드를 지운다.
    {
      id: 'fit-new',
      title: 'FIT 헤어컨설팅 (신규)',
      description: 'FIT 수정본 — 내부 테스트용',
      services: '헤어스타일 제안 통합 · 이미지 타입 표기 · 6개월 관리 플랜',
    },
    // FIT 컬러컨설팅 (2026-12-12) — FIT 헤어컨설팅(신규) 바로 아래. 흐름은 /fit-color
    //   2WAY 컬러 분석 화면 → 오늘의 컬러 디자인 · 다음 방향 · 관리 주기 → 자동 컬러 리포트 · 고객에게 보내기
    {
      id: 'fit-color',
      title: 'FIT 컬러컨설팅 (신규)',
      description: '퍼스널 컬러 진단 기반 컬러컨설팅',
      services: '오늘의 컬러 디자인 + 다음 컬러 방향 · 6개월 관리 주기 + COLOR REPORT 제공',
    },
  ];

  // 옵션 A/B(퍼스널 컬러·골격)를 고르는 코스. 선택 결과는 `${코스}-${옵션}` 으로 넘어간다
  //   2way → 2way-personal / 2way-skeleton,  new2 → new2-personal / new2-skeleton
  const hasOptions = (id: string | null) => id === '2way' || id === 'new2';

  const handleCourseSelect = (courseId: string) => {
    setSelectedCourse(courseId);
    if (courseId !== selectedCourse) {
      setSelected2WayOption(null);
    }
  };

  const handleNext = () => {
    if (selectedCourse) {
      if (hasOptions(selectedCourse) && selected2WayOption) {
        onNext(`${selectedCourse}-${selected2WayOption}`);
      } else if (!hasOptions(selectedCourse)) {
        onNext(selectedCourse);
      }
    }
  };

  const isNextEnabled = () => {
    if (hasOptions(selectedCourse)) {
      return selected2WayOption !== null;
    }
    return selectedCourse !== null;
  };

  return (
    <div className="min-h-screen bg-white px-8 pt-24 pb-40">
      <div className="max-w-2xl mx-auto">
        {/* 상단 타이틀 영역 */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8 }}
          className="text-center mb-12 space-y-3"
        >
          <h2 className="text-2xl font-semibold text-[#111111] tracking-[-0.01em]">
            컨설팅 코스 선택
          </h2>
          <p className="text-sm text-[#999999]">원하는 진단 범위를 선택해주세요</p>
        </motion.div>

        {/* 코스 카드 영역 */}
        <div className="space-y-8 mb-16">
          {courses
            .filter((course) => {
              if (hiddenCourses.includes(course.id)) return false;
              if (course.id === '3way') return features.courses['3way'];
              if (course.id === '2way') return twoWayAvailable;
              if (course.id === '1way') return features.courses['1way'];
              if (course.id === 'new') return devCourse;   // 개발 모드에서만
              if (course.id === 'new2') return devCourse && twoWayAvailable;
              if (course.id === 'new3') return devCourse && features.courses['3way'];
              if (course.id === 'fit-new') return devCourse;
              if (course.id === 'fit-color') return devCourse;
              return true;
            })
            .map((course, index) => (
            <motion.div
              key={course.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: index * 0.15 + 0.3, duration: 0.6 }}
            >
              <CourseCard
                {...course}
                selected={selectedCourse === course.id}
                onSelect={() => handleCourseSelect(course.id)}
              />
              
              {/* 2WAY 서브 옵션 선택 */}
              {hasOptions(course.id) && selectedCourse === course.id && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  transition={{ duration: 0.4 }}
                  className="mt-6 pl-8 space-y-3"
                >
                  <p className="text-[12px] tracking-[0.02em] text-[#777777] mb-4" style={{ fontWeight: 300 }}>
                    원하는 진단 조합을 선택해주세요
                  </p>
                  
                  {/* 옵션 A: 퍼스널 컬러 */}
                  {features.courses['2way-personal'] && (
                  <div
                    onClick={() => setSelected2WayOption('personal')}
                    className={`cursor-pointer py-4 px-6 bg-white text-[#111111] border transition-colors ${
                      selected2WayOption === 'personal'
                        ? 'border-[#111111]'
                        : 'border-[#E5E5E5] hover:border-[#111111]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`w-5 h-5 flex-shrink-0 flex items-center justify-center border-[1.5px] mt-0.5 ${
                        selected2WayOption === 'personal'
                          ? 'bg-[#111111] border-[#111111]'
                          : 'bg-white border-[#CCCCCC]'
                      }`}>
                        {selected2WayOption === 'personal' && (
                          <Check size={12} color="#FFFFFF" strokeWidth={3} />
                        )}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-[#111111] mb-1">옵션 A: 퍼스널 컬러</p>
                        <p className="text-xs text-[#777777]">
                          얼굴 정밀 분석 + 퍼스널 컬러 진단
                        </p>
                      </div>
                    </div>
                  </div>
                  )}

                  {/* 옵션 B: 골격이미지 */}
                  {features.courses['2way-skeleton'] && (
                  <div
                    onClick={() => setSelected2WayOption('skeleton')}
                    className={`cursor-pointer py-4 px-6 bg-white text-[#111111] border transition-colors ${
                      selected2WayOption === 'skeleton'
                        ? 'border-[#111111]'
                        : 'border-[#E5E5E5] hover:border-[#111111]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`w-5 h-5 flex-shrink-0 flex items-center justify-center border-[1.5px] mt-0.5 ${
                        selected2WayOption === 'skeleton'
                          ? 'bg-[#111111] border-[#111111]'
                          : 'bg-white border-[#CCCCCC]'
                      }`}>
                        {selected2WayOption === 'skeleton' && (
                          <Check size={12} color="#FFFFFF" strokeWidth={3} />
                        )}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-[#111111] mb-1">옵션 B: 골격 이미지 진단</p>
                        <p className="text-xs text-[#777777]">
                          얼굴 정밀 분석 + 골격 이미지 진단
                        </p>
                      </div>
                    </div>
                  </div>
                  )}
                </motion.div>
              )}
            </motion.div>
          ))}
        </div>

        {/* 하단 버튼 */}
        <NavigationButtons
          onNext={handleNext}
          nextDisabled={!isNextEnabled()}
          nextLabel="다음"
          showBack={!!onBack}
          onBack={onBack}
        />
      </div>
    </div>
  );
}