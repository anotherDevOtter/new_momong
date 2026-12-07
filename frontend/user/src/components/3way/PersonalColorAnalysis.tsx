import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { NavigationButtons } from './NavigationButtons';
import { TONES, TONE_BY_KEY, type ToneData } from '@/components/personalColor/tones';

// 디자이너가 선택한 퍼스널컬러 결과 — 부모로 끌어올려 저장 (B1)
export interface PersonalColorData {
  season: string; // spring | summer | autumn | winter — 처음 고른 톤의 계절
  seasonName: string; // Spring | Summer | Autumn | Winter
  /** 고른 12톤 키 (중복 선택). 리포트는 이 순서대로 톤 페이지를 그린다 */
  tones: string[];
}

interface PersonalColorAnalysisProps {
  onBack: () => void;
  onNext: () => void;
  onChange?: (data: PersonalColorData) => void;
}

const SEASONS = [
  { id: 'spring', name: 'Spring', subtitle: '봄 웜톤' },
  { id: 'summer', name: 'Summer', subtitle: '여름 쿨톤' },
  { id: 'autumn', name: 'Autumn', subtitle: '가을 웜톤' },
  { id: 'winter', name: 'Winter', subtitle: '겨울 쿨톤' },
] as const;

/** 카드에 깔 팔레트 미리보기 — 줄마다 가운데 색 하나씩, 최대 7칸 */
function previewColors(t: ToneData): string[] {
  return t.palette.map(r => r.colors[Math.floor(r.colors.length / 2)]).slice(0, 7);
}

export function PersonalColorAnalysis({ onBack, onNext, onChange }: PersonalColorAnalysisProps) {
  const [selected, setSelected] = useState<string[]>([]);

  const toggle = (key: string) =>
    setSelected(prev => (prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]));

  // 선택값 변경 시 부모로 전달 (B1: 저장 누락 방지)
  useEffect(() => {
    if (!selected.length) return;
    const season = TONE_BY_KEY[selected[0]]?.season ?? '';
    const name = SEASONS.find(s => s.id === season)?.name ?? '';
    onChange?.({ season, seasonName: name, tones: selected });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  return (
    <div className="min-h-screen bg-white px-8 pt-24 pb-40">
      <div className="max-w-3xl mx-auto">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8 }}
          className="text-center mb-12 space-y-3"
        >
          <h2 className="text-2xl font-semibold text-[#111111] tracking-[-0.01em]">퍼스널컬러 분석</h2>
          <p className="text-sm text-[#999999]">진단된 톤을 선택하세요 · 여러 개 선택할 수 있습니다</p>
        </motion.div>

        <div className="space-y-12 mb-16">
          {SEASONS.map((season, index) => (
            <motion.div
              key={season.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 + index * 0.1, duration: 0.6 }}
            >
              <div className="flex items-baseline gap-3 mb-4">
                <h3 className="text-lg font-semibold text-[#111111] tracking-[-0.01em]">{season.name}</h3>
                <p className="text-sm text-[#777777]">{season.subtitle}</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {TONES.filter(t => t.season === season.id).map(tone => {
                  const on = selected.includes(tone.key);
                  const order = selected.indexOf(tone.key) + 1;
                  return (
                    <button
                      key={tone.key}
                      type="button"
                      onClick={() => toggle(tone.key)}
                      className={`text-left bg-white border p-5 transition-colors ${on ? 'border-[#111111]' : 'border-[#E5E5E5] hover:border-[#111111]'}`}
                    >
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <p className="text-base font-semibold text-[#111111]">{tone.name}</p>
                          <p className="text-xs text-[#777777] mt-1">{tone.subtitle.split(' · ')[1]}</p>
                        </div>
                        <div className={`w-5 h-5 flex-shrink-0 flex items-center justify-center border-[1.5px] text-[10px] font-semibold ${on ? 'bg-[#111111] border-[#111111] text-white' : 'bg-white border-[#CCCCCC]'}`}>
                          {on && (selected.length > 1 ? order : '✓')}
                        </div>
                      </div>
                      <div className="flex gap-1">
                        {previewColors(tone).map((c, i) => (
                          <div key={i} className="flex-1 h-8" style={{ backgroundColor: c }} />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          ))}
        </div>

        {selected.length > 0 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-20">
            <div className="border border-[#111111] p-8">
              <h3 className="text-lg font-semibold text-[#111111] tracking-[-0.01em] mb-3">리포트에 들어갈 톤</h3>
              <p className="text-sm text-[#777777] leading-[1.7]">
                {selected.map(k => TONE_BY_KEY[k]?.name).join(' · ')} — 톤마다 팔레트·스타일링 무드·추천 헤어 컬러 페이지가 리포트에 들어갑니다.
              </p>
            </div>
          </motion.div>
        )}

        <NavigationButtons
          onBack={onBack}
          onNext={onNext}
          nextDisabled={!selected.length}
          backLabel="이전"
          nextLabel="다음"
          showBack={true}
          showNext={true}
        />
      </div>
    </div>
  );
}
