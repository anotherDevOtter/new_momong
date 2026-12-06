import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Check } from 'lucide-react';
import { NavigationButtons } from './NavigationButtons';

// 디자이너가 선택한 퍼스널컬러 결과 — 부모로 끌어올려 저장 (B1)
export interface PersonalColorData {
  season: string; // spring | summer | autumn | winter
  seasonName: string; // Spring | Summer | Autumn | Winter
  // ↓ 2WAY(신규) 화면(showToneTable)에서 고른 값. 다른 코스는 비어 있다.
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
            {/* 표 대신 시각 자료가 곧 선택지다 — 그림 아래 글자를 눌러 고른다 */}
            <TypePicker metal={metal} baseTone={baseTone} onMetal={setMetal} onTone={setBaseTone} />

            {/* 계절 × 톤 차트 — 고객과 같이 보며 체크한다. 아래 계절 카드와 같은 선택값을 쓴다 */}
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

            <SeasonBoard season={selectedSeason} toneRows={toneRows} onPick={pickSeason} onTone={toggleTone} />
          </motion.div>
        )}

        {/* 계절별 컬러 차트 — 계절 보드를 쓰는 화면에서는 보드가 이 역할을 한다 */}
        <div className={`space-y-12 mb-20 ${showToneTable ? 'hidden' : ''}`}>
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


// ── TYPE 선택 (메탈 · 베이스 톤) ─────────────────────────────────────────────
// 그림 아래 글자가 선택지. 같은 걸 다시 누르면 풀린다.
// TYPE · TONE 타이틀 — 예전 체크 표의 머리칸 이름을 그대로 쓴다
const CAPTION = 'text-[15px] font-medium tracking-[0.14em] text-[#111111]';

const METAL_FILL = {
  gold: 'linear-gradient(135deg, #FBEFC4 0%, #E2BE5E 38%, #B88A2A 62%, #F3DC8C 100%)',
  silver: 'linear-gradient(135deg, #FFFFFF 0%, #D3D6DA 38%, #9EA3A9 62%, #ECEDEF 100%)',
} as const;

/**
 * 그림 아래 놓이는 선택 버튼. 고객과 같이 보는 화면이라 '눌리는 것'이 한눈에 보이게
 * 알약 모양 버튼으로 둔다 — 고르면 검정 채움 + 체크, 안 고르면 테두리만.
 */
function PickText({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      aria-pressed={on}
      className={`inline-flex items-center justify-center gap-1 min-h-[40px] min-w-[72px] px-4 rounded-full border text-[15px] tracking-[0.04em] transition-colors ${
        on
          ? 'bg-[#111111] border-[#111111] text-white font-semibold'
          : 'bg-white border-[#D5D5D5] text-[#555555] hover:border-[#111111] hover:text-[#111111]'
      }`}
    >
      {on && <span aria-hidden>✓</span>}
      {label}
    </button>
  );
}

function TypePicker({ metal, baseTone, onMetal, onTone }: {
  metal: 'gold' | 'silver' | null; baseTone: 'warm' | 'cool' | null;
  onMetal: (m: 'gold' | 'silver' | null) => void; onTone: (t: 'warm' | 'cool' | null) => void;
}) {
  // 톤 막대 위 점: 웜은 왼쪽, 쿨은 오른쪽, 안 골랐으면 가운데(흐리게)
  const dot = baseTone === 'warm' ? '12%' : baseTone === 'cool' ? '88%' : '50%';
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 border border-[#EBEBEB] bg-white">
      <div className="p-6 sm:border-r border-b sm:border-b-0 border-[#EBEBEB]">
        <p className={CAPTION}>TYPE</p>
        <div className="mt-4 flex items-start justify-around">
          {(['gold', 'silver'] as const).map((m) => {
            const on = metal === m;
            return (
              <div key={m} className="flex flex-col items-center gap-2 transition-opacity" style={{ opacity: metal && !on ? 0.6 : 1 }}>
                <button
                  type="button"
                  aria-label={m}
                  onClick={() => onMetal(on ? null : m)}
                  className="block w-16 h-16 rounded-full"
                  style={{
                    background: METAL_FILL[m],
                    boxShadow: on ? '0 0 0 3px #FFFFFF, 0 0 0 4.5px #111111' : 'inset 0 0 0 1px rgba(0,0,0,0.06)',
                  }}
                />
                <PickText label={m.toUpperCase()} on={on} onClick={() => onMetal(on ? null : m)} />
              </div>
            );
          })}
        </div>
      </div>
      <div className="p-6 flex flex-col">
        <p className={CAPTION}>TONE</p>
        <div className="flex-1 flex items-center">
          <div className="relative w-full h-4 rounded-full" style={{ background: 'linear-gradient(90deg, #E8955A 0%, #F2D3B3 48%, #CBD6E6 52%, #7F9CC6 100%)' }}>
            <span
              className="absolute top-1/2 w-5 h-5 rounded-full bg-white border-2 border-[#111111] transition-all"
              style={{ left: dot, transform: 'translate(-50%, -50%)', opacity: baseTone ? 1 : 0.25 }}
            />
          </div>
        </div>
        <div className="flex justify-between gap-2">
          {(['warm', 'cool'] as const).map((t) => (
            <PickText key={t} label={t.toUpperCase()} on={baseTone === t} onClick={() => onTone(baseTone === t ? null : t)} />
          ))}
        </div>
      </div>
    </div>
  );
}

// ── 계절 보드 ─────────────────────────────────────────────────────────────
// 계절 카드 4장(2×2). 가운데 그 계절의 레퍼런스 얼굴, 양옆에 컬러칩 9개씩.
// 고른 계절은 테두리, 나머지는 흐리게. 카드를 눌러도 계절이 골라진다.
// 레퍼런스 사진(public/new/season/*.jpg)은 원장님이 준 무드 이미지에서 잘라 온 내부 테스트용이다.

const SEASON_BOARD: Record<string, { name: string; ko: string; accent: string; photo: string; core: string; left: string[]; right: string[] }> = {
  spring: {
    name: 'SPRING', ko: '봄 웜톤', photo: '/new/season/spring.jpg', accent: '#F09A9C',
    core: '코랄 핑크 · 피치 · 레몬 옐로 · 애플 그린 · 아쿠아',
    left: ['#F7A1A1', '#D9A3A6', '#C9C3C8', '#D6E7F5', '#C2C6C6', '#EDD3A2', '#B9D3E6', '#9ED38E', '#7FCFC6'],
    right: ['#F9E3B5', '#D8EB8F', '#E9C5E6', '#E8E8F7', '#F6E1C2', '#A8D49B', '#E3B7A3', '#D8C9E6', '#BFC8D6'],
  },
  summer: {
    name: 'SUMMER', ko: '여름 쿨톤', photo: '/new/season/summer.jpg', accent: '#5E9A94',
    core: '라벤더 · 그레이시 블루 · 로즈 · 민트 · 오프화이트',
    left: ['#D3E0E0', '#79A9A3', '#A9A6C8', '#8F9AAE', '#A893B5', '#EE8E93', '#EFC6CB', '#E6E7C4', '#B8E3D0'],
    right: ['#C6B3E3', '#A5CFC0', '#CFCBB9', '#9C9CB3', '#A89BB7', '#B9A39A', '#F1D9CF', '#8F8E82', '#EFE0B8'],
  },
  autumn: {
    name: 'AUTUMN', ko: '가을 웜톤', photo: '/new/season/autumn.jpg', accent: '#D9A07A',
    core: '브릭 · 카멜 · 올리브 · 버건디 브라운 · 딥 틸',
    left: ['#6E3A2E', '#A88378', '#C76A4E', '#4A3F3C', '#B28A85', '#8BB27A', '#B86E68', '#5A3328', '#3C3A1E'],
    right: ['#2F3035', '#CDB8A8', '#C9834A', '#6B5A4B', '#4F6366', '#2E4A50', '#6E6E62', '#4A3A4E', '#3A3A40'],
  },
  winter: {
    name: 'WINTER', ko: '겨울 쿨톤', photo: '/new/season/winter.jpg', accent: '#A49BC8',
    core: '퓨어 화이트 · 블랙 · 로열 퍼플 · 네이비 · 와인',
    left: ['#6A5A8E', '#9A7CC4', '#8F96BE', '#4E4044', '#7A7E92', '#5A5E6A', '#8A82A8', '#3E3646', '#4A2470'],
    right: ['#A7A6CF', '#4E4B66', '#3A3138', '#6F6F72', '#4F3E6A', '#6D6F8A', '#2E3044', '#747C94', '#3D6A72'],
  },
};

function SeasonBoard({ season, toneRows, onPick, onTone }: {
  season: string; toneRows: number[];
  onPick: (id: string) => void; onTone: (id: string, row: number) => void;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-6 bg-[#F5F5F5] p-4 pt-6">
      {SEASON_ORDER.map((id) => {
        const b = SEASON_BOARD[id];
        const active = season === id;
        return (
          <div
            key={id}
            role="button"
            tabIndex={0}
            onClick={() => onPick(id)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(id); } }}
            aria-pressed={active}
            className="relative cursor-pointer text-left bg-white p-4 transition-all duration-300"
            style={{
              // 고객과 나란히 비교하는 차트라 안 고른 카드도 또렷하게 둔다 — 아주 살짝만 낮춘다
              opacity: season && !active ? 0.7 : 1,
              boxShadow: active ? 'inset 0 0 0 3px #111111' : 'inset 0 0 0 1px #E3E3E3',
            }}
          >
            {active && (
              <span className="absolute -top-3 left-4 px-3 py-1 rounded-full bg-[#111111] text-white text-[12px] font-semibold">✓ 선택</span>
            )}
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[30px] leading-none font-light tracking-[0.02em]" style={{ color: b.accent }}>{b.name}</span>
              <span className="text-[15px] font-medium text-[#111111]">{b.ko}</span>
            </div>
            <p className="mt-2 mb-4 text-[13px] leading-[1.5] text-[#666666]">어울리는 컬러 · {b.core}</p>
            <div className="grid grid-cols-[34px_minmax(0,1fr)_34px] gap-2.5">
              <Chips colors={b.left} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={b.photo} alt={`${b.name} 레퍼런스`} className="w-full aspect-[3/4] object-cover bg-[#EEEEEE]" />
              <Chips colors={b.right} />
            </div>
            {/* 사진 아래 TONE — 표의 세 줄과 같은 순서. 누르면 그 계절도 함께 골라진다 */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {SEASON_TONES[id].map((t, row) => (
                <PickText key={row} label={t} on={active && toneRows.includes(row)} onClick={() => onTone(id, row)} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Chips({ colors }: { colors: string[] }) {
  return (
    <div className="flex flex-col gap-1.5">
      {colors.map((c, i) => <span key={i} className="flex-1 min-h-[14px] rounded-[2px]" style={{ background: c }} />)}
    </div>
  );
}
