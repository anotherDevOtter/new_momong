import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Check } from 'lucide-react';
import { NavigationButtons } from './NavigationButtons';

// 디자이너가 선택한 퍼스널컬러 결과 — 부모로 끌어올려 저장 (B1)
export interface PersonalColorData {
  season: string; // spring | summer | autumn | winter
  seasonName: string; // Spring | Summer | Autumn | Winter
  // ↓ 체크 표(showToneTable)에서 고른 값. 표를 안 쓰는 코스는 비어 있다.
  /** TYPE 표 — 어울리는 메탈 */
  metal?: 'gold' | 'silver' | null;
  /** TYPE 표 — 베이스 톤 */
  baseTone?: 'warm' | 'cool' | null;
  /** 계절 표 — 고른 계절 칸 안에서 체크한 톤 (bright · light · mute · deep · warm · cool) */
  seasonTones?: string[];
}

// 계절 표의 TONE 세 줄. 열 = 계절, 줄 순서는 시안 그대로.
const SEASON_TONES: Record<string, [string, string, string]> = {
  spring: ['bright', 'warm', 'light'],
  summer: ['light', 'cool', 'mute'],
  autumn: ['mute', 'warm', 'deep'],
  winter: ['deep', 'cool', 'bright'],
};
const SEASON_ORDER = ['spring', 'summer', 'autumn', 'winter'] as const;

interface PersonalColorAnalysisProps {
  onBack: () => void;
  onNext: () => void;
  onChange?: (data: PersonalColorData) => void;
  /**
   * TYPE(GOLD/SILVER · WARM/COOL) 표와 계절 × TONE 표를 체크할 수 있게 띄운다.
   * 2WAY(신규) 에서만 켠다 — 기존 3WAY·2WAY 화면은 그대로 둔다.
   */
  showToneTable?: boolean;
}

export function PersonalColorAnalysis({ onBack, onNext, onChange, showToneTable = false }: PersonalColorAnalysisProps) {
  const [selectedSeason, setSelectedSeason] = useState<string>('');
  const [metal, setMetal] = useState<'gold' | 'silver' | null>(null);
  const [baseTone, setBaseTone] = useState<'warm' | 'cool' | null>(null);
  // 계절 표에서 체크한 톤. 줄 번호로 들고 있다 (같은 열에 'light' 같은 값이 겹치지 않지만, 칸을 정확히 가리키려고)
  const [toneRows, setToneRows] = useState<number[]>([]);

  // 계절이 바뀌면 다른 계절 칸에 찍어 둔 톤은 지운다
  const pickSeason = (id: string) => {
    if (id !== selectedSeason) setToneRows([]);
    setSelectedSeason(id);
  };
  // 톤 칸을 누르면 그 계절이 선택되고, 칸은 켜고 끈다
  const toggleTone = (season: string, row: number) => {
    if (season !== selectedSeason) {
      setSelectedSeason(season);
      setToneRows([row]);
      return;
    }
    setToneRows((prev) => (prev.includes(row) ? prev.filter((r) => r !== row) : [...prev, row].sort()));
  };

  const seasons = [
    {
      id: 'spring',
      name: 'Spring',
      subtitle: '봄 웜톤',
      description: '따뜻하고 밝은 톤',
      colors: ['#FFD1A9', '#FFBE98', '#FFA07A', '#FF8C69'],
      characteristics: [
        '밝고 따뜻한 컬러가 잘 어울림',
        '골드 톤 액세서리 추천',
        '피치, 코랄, 아이보리 계열',
      ],
    },
    {
      id: 'summer',
      name: 'Summer',
      subtitle: '여름 쿨톤',
      description: '시원하고 부드러운 톤',
      colors: ['#B8C5D6', '#9FB4C7', '#8CA3B8', '#7992A9'],
      characteristics: [
        '부드럽고 시원한 컬러가 잘 어울림',
        '실버 톤 액세서리 추천',
        '라벤더, 로즈, 소프트 블루 계열',
      ],
    },
    {
      id: 'autumn',
      name: 'Autumn',
      subtitle: '가을 웜톤',
      description: '깊고 따뜻한 톤',
      colors: ['#D4A574', '#C68642', '#B86F3E', '#A65E2E'],
      characteristics: [
        '깊고 따뜻한 컬러가 잘 어울림',
        '골드, 브론즈 액세서리 추천',
        '테라코타, 올리브, 브라운 계열',
      ],
    },
    {
      id: 'winter',
      name: 'Winter',
      subtitle: '겨울 쿨톤',
      description: '선명하고 차가운 톤',
      colors: ['#2C3E50', '#34495E', '#5D6D7E', '#85929E'],
      characteristics: [
        '선명하고 강한 컬러가 잘 어울림',
        '실버, 화이트골드 액세서리 추천',
        '로열블루, 와인, 퓨어화이트 계열',
      ],
    },
  ];

  // 선택값 변경 시 부모로 전달 (B1: 저장 누락 방지)
  useEffect(() => {
    if (!selectedSeason && !metal && !baseTone) return;
    const name = seasons.find((s) => s.id === selectedSeason)?.name ?? '';
    onChange?.({
      season: selectedSeason,
      seasonName: name,
      ...(showToneTable
        ? {
            metal,
            baseTone,
            seasonTones: selectedSeason ? toneRows.map((r) => SEASON_TONES[selectedSeason][r]) : [],
          }
        : {}),
    });
    // seasons 는 컴포넌트 내 상수라 deps 불필요
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSeason, metal, baseTone, toneRows]);

  return (
    <div className="min-h-screen bg-white px-8 pt-24 pb-40">
      <div className="max-w-3xl mx-auto">
        {/* 상단 타이틀 영역 */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8 }}
          className="text-center mb-12 space-y-3"
        >
          <h2 className="text-2xl font-semibold text-[#111111] tracking-[-0.01em]">
            퍼스널컬러 분석
          </h2>
          <p className="text-sm text-[#999999]">당신에게 어울리는 퍼스널컬러를 분석합니다</p>
        </motion.div>

        {/* 체크 표 — TYPE · 계절 × TONE (2WAY 신규) */}
        {showToneTable && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1, duration: 0.6 }}
            className="space-y-6 mb-12"
          >
            <div className={ROW}>
            <table className={TABLE}>
              <tbody>
                <tr>
                  <th className={HEAD}>TYPE</th>
                  {(['gold', 'silver'] as const).map((m) => (
                    <ToneCell key={m} label={m.toUpperCase()} on={metal === m} onClick={() => setMetal(metal === m ? null : m)} />
                  ))}
                </tr>
                <tr>
                  <th className={HEAD}>TONE</th>
                  {(['warm', 'cool'] as const).map((t) => (
                    <ToneCell key={t} label={t.toUpperCase()} on={baseTone === t} onClick={() => setBaseTone(baseTone === t ? null : t)} />
                  ))}
                </tr>
              </tbody>
            </table>
            <TypeVisual metal={metal} baseTone={baseTone} />
            </div>

            <div className={ROW}>
            <table className={TABLE}>
              <tbody>
                <tr>
                  <th className={HEAD}>TYPE</th>
                  {SEASON_ORDER.map((id) => (
                    <ToneCell key={id} label={id.toUpperCase()} on={selectedSeason === id} onClick={() => pickSeason(id)} />
                  ))}
                </tr>
                {[0, 1, 2].map((row) => (
                  <tr key={row}>
                    {row === 0 && <th className={HEAD} rowSpan={3}>TONE</th>}
                    {SEASON_ORDER.map((id) => (
                      <ToneCell
                        key={id}
                        small
                        label={SEASON_TONES[id][row]}
                        on={selectedSeason === id && toneRows.includes(row)}
                        onClick={() => toggleTone(id, row)}
                      />
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <SeasonVisual season={selectedSeason} toneRows={toneRows} />
            </div>
            <p className="text-xs text-[#999999]">
              TYPE 은 한 칸씩 고릅니다. 계절 아래 TONE 칸은 여러 개 체크할 수 있고, 다른 계절 칸을 누르면 계절이 함께 바뀝니다.
            </p>
          </motion.div>
        )}

        {/* 계절별 컬러 차트 */}
        <div className="space-y-12 mb-20">
          {seasons.map((season, index) => (
            <motion.div
              key={season.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 + index * 0.1, duration: 0.6 }}
              onClick={() => pickSeason(season.id)}
              className={`cursor-pointer bg-white text-[#111111] border transition-colors ${
                selectedSeason === season.id ? 'border-[#111111]' : 'border-[#E5E5E5] hover:border-[#111111]'
              }`}
            >
              <div className="p-8">
                {/* 헤더 */}
                <div className="flex items-start justify-between mb-6">
                  <div>
                    <h3 className="text-lg font-semibold text-[#111111] tracking-[-0.01em] mb-1">
                      {season.name}
                    </h3>
                    <p className="text-sm text-[#777777]">{season.subtitle}</p>
                  </div>

                  {/* 선택 체크박스 */}
                  <div className={`w-5 h-5 flex-shrink-0 flex items-center justify-center border-[1.5px] ${
                    selectedSeason === season.id ? 'bg-[#111111] border-[#111111]' : 'bg-white border-[#CCCCCC]'
                  }`}>
                    {selectedSeason === season.id && (
                      <div className="w-2.5 h-2.5 bg-white" />
                    )}
                  </div>
                </div>

                {/* 컬러 팔레트 */}
                <div className="flex gap-2 mb-6">
                  {season.colors.map((color, idx) => (
                    <div
                      key={idx}
                      className="flex-1 h-16"
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>

                {/* 특징 */}
                <div className="space-y-2">
                  {season.characteristics.map((char, idx) => (
                    <div key={idx} className="flex items-start gap-3">
                      <div className="w-1 h-1 rounded-full mt-2 flex-shrink-0 bg-[#111111]" />
                      <p className="text-sm text-[#777777]">{char}</p>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* 추천 헤어 컬러 섹션 */}
        {selectedSeason && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            transition={{ duration: 0.4 }}
            className="mb-20"
          >
            <div className="border border-[#111111] p-8">
              <h3 className="text-lg font-semibold text-[#111111] tracking-[-0.01em] mb-3">
                추천 헤어 컬러
              </h3>
              <p className="text-sm text-[#777777] leading-[1.7]">
                선택하신 {seasons.find(s => s.id === selectedSeason)?.name} 타입에 어울리는 헤어 컬러를 제안합니다.
                자연스러운 그라데이션부터 포인트 컬러까지 다양한 옵션을 컨설팅 시 제공해드립니다.
              </p>
            </div>
          </motion.div>
        )}

        {/* 하단 버튼 */}
        <NavigationButtons
          onBack={onBack}
          onNext={onNext}
          nextDisabled={!selectedSeason}
          backLabel="이전"
          nextLabel="다음"
          showBack={true}
          showNext={true}
        />
      </div>
    </div>
  );
}

// ── 체크 표 ──────────────────────────────────────────────────────────────
const TABLE = 'w-full table-fixed border-collapse border border-[#EBEBEB] text-[#111111]';
const HEAD = 'w-[22%] bg-[#F2F0EC] border border-[#EBEBEB] text-[17px] font-normal tracking-[0.02em] py-6';

function ToneCell({ label, on, onClick, small = false }: { label: string; on: boolean; onClick: () => void; small?: boolean }) {
  return (
    <td className="border border-[#EBEBEB] p-0 h-px">
      <button
        type="button"
        onClick={onClick}
        aria-pressed={on}
        className={`relative w-full flex items-center justify-center transition-colors h-full ${small ? 'min-h-[72px] text-[16px]' : 'min-h-[88px] text-[17px] tracking-[0.02em]'} ${
          on ? 'bg-[rgba(26,26,26,0.06)] font-semibold' : 'bg-white font-light hover:bg-[#FAFAFA]'
        }`}
      >
        {label}
        {on && (
          <span className="absolute top-2 right-2 w-4 h-4 bg-[#111111] flex items-center justify-center">
            <Check size={10} color="#FFFFFF" strokeWidth={3} />
          </span>
        )}
      </button>
    </td>
  );
}

// ── 표 옆 시각 자료 ────────────────────────────────────────────────────────
// 표에서 고른 값을 색으로 바로 보여준다. 고르지 않은 쪽은 흐리게 둔다.
const ROW = 'grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_200px] gap-4 items-stretch';
const PANEL = 'border border-[#EBEBEB] bg-white p-5 flex flex-col justify-center gap-5';
const CAPTION = 'text-[11px] tracking-[0.18em] text-[#999999]';

const METAL_FILL = {
  gold: 'linear-gradient(135deg, #FBEFC4 0%, #E2BE5E 38%, #B88A2A 62%, #F3DC8C 100%)',
  silver: 'linear-gradient(135deg, #FFFFFF 0%, #D3D6DA 38%, #9EA3A9 62%, #ECEDEF 100%)',
} as const;

function TypeVisual({ metal, baseTone }: { metal: 'gold' | 'silver' | null; baseTone: 'warm' | 'cool' | null }) {
  // 톤 막대 위 점: 웜은 왼쪽, 쿨은 오른쪽, 안 골랐으면 가운데(흐리게)
  const dot = baseTone === 'warm' ? '12%' : baseTone === 'cool' ? '88%' : '50%';
  return (
    <div className={PANEL} aria-hidden>
      <div>
        <p className={CAPTION}>METAL</p>
        <div className="mt-3 flex items-center justify-around">
          {(['gold', 'silver'] as const).map((m) => {
            const on = metal === m;
            return (
              <div key={m} className="flex flex-col items-center gap-2 transition-opacity" style={{ opacity: metal && !on ? 0.3 : 1 }}>
                <span
                  className="block w-12 h-12 rounded-full"
                  style={{
                    background: METAL_FILL[m],
                    boxShadow: on ? '0 0 0 2px #FFFFFF, 0 0 0 3px #111111' : 'inset 0 0 0 1px rgba(0,0,0,0.06)',
                  }}
                />
                <span className={`text-[11px] ${on ? 'font-semibold text-[#111111]' : 'text-[#999999]'}`}>{m.toUpperCase()}</span>
              </div>
            );
          })}
        </div>
      </div>
      <div>
        <p className={CAPTION}>TONE</p>
        <div className="relative mt-3 h-3 rounded-full" style={{ background: 'linear-gradient(90deg, #E8955A 0%, #F2D3B3 48%, #CBD6E6 52%, #7F9CC6 100%)' }}>
          <span
            className="absolute top-1/2 w-4 h-4 rounded-full bg-white border-2 border-[#111111] transition-all"
            style={{ left: dot, transform: 'translate(-50%, -50%)', opacity: baseTone ? 1 : 0.25 }}
          />
        </div>
        <div className="mt-2 flex justify-between text-[11px]">
          <span className={baseTone === 'warm' ? 'font-semibold text-[#111111]' : 'text-[#999999]'}>WARM</span>
          <span className={baseTone === 'cool' ? 'font-semibold text-[#111111]' : 'text-[#999999]'}>COOL</span>
        </div>
      </div>
    </div>
  );
}

// 계절 × 톤 칸마다의 대표색. 표의 칸 배치와 똑같이 놓는다 (열 = 계절, 줄 = TONE 1~3).
const SEASON_TONE_COLORS: Record<string, [string, string, string]> = {
  spring: ['#FF8A5B', '#F2A65A', '#FFDDB8'],   // bright · warm · light
  summer: ['#C8D7EE', '#8FAACF', '#A9A6C4'],   // light · cool · mute
  autumn: ['#B39B7C', '#C2672C', '#6E4026'],   // mute · warm · deep
  winter: ['#1E2A4A', '#4F78B8', '#D3264A'],   // deep · cool · bright
};

function SeasonVisual({ season, toneRows }: { season: string; toneRows: number[] }) {
  return (
    <div className={PANEL} aria-hidden>
      <p className={CAPTION}>PALETTE</p>
      <div className="grid grid-cols-4 gap-2">
        {SEASON_ORDER.map((id) => {
          const active = season === id;
          return (
            <div key={id} className="flex flex-col items-center gap-2 transition-opacity" style={{ opacity: season && !active ? 0.25 : 1 }}>
              {SEASON_TONE_COLORS[id].map((c, row) => {
                const picked = active && toneRows.includes(row);
                return (
                  <span
                    key={row}
                    className="block w-full aspect-square rounded-full"
                    style={{
                      background: c,
                      boxShadow: picked ? '0 0 0 2px #FFFFFF, 0 0 0 3px #111111' : 'inset 0 0 0 1px rgba(0,0,0,0.06)',
                    }}
                  />
                );
              })}
              <span className={`text-[10px] ${active ? 'font-semibold text-[#111111]' : 'text-[#999999]'}`}>{id.slice(0, 3).toUpperCase()}</span>
            </div>
          );
        })}
      </div>
      <p className="text-[12px] text-[#111111] min-h-[18px]">
        {season
          ? `${season.toUpperCase()}${toneRows.length ? ' · ' + toneRows.map((r) => SEASON_TONES[season][r]).join(' · ') : ''}`
          : <span className="text-[#999999]">계절을 고르면 표시됩니다</span>}
      </p>
    </div>
  );
}
