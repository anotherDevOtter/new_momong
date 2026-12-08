import { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { Check } from 'lucide-react';
import { NavigationButtons } from './NavigationButtons';
import { TONE_BY_KEY } from '@/components/personalColor/tones';

// 디자이너가 선택한 퍼스널컬러 결과 — 부모로 끌어올려 저장 (B1)
export interface PersonalColorData {
  season: string; // spring | summer | autumn | winter — 처음 고른 톤의 계절
  seasonName: string; // Spring | Summer | Autumn | Winter
  /** 고른 12톤 키 (중복 선택). 리포트는 이 순서대로 톤 페이지를 그린다 */
  tones: string[];
  /** 어울리는 메탈 */
  metal: 'gold' | 'silver' | null;
  /** 언더톤 */
  undertone: 'warm' | 'neutral' | 'cool';
  /** 톤 슬라이더 위치 0(웜)~1(쿨) */
  tonePosition: number;
}

interface PersonalColorAnalysisProps {
  onBack: () => void;
  onNext: () => void;
  onChange?: (data: PersonalColorData) => void;
  /** 남자 고객이면 계절 카드에 남자 모델 사진을 보여준다 */
  isMale?: boolean;
  /** 2WAY(신규) 가 넘기던 옵션. 지금 화면은 모든 코스가 같은 12톤 화면이라 쓰지 않는다 */
  showToneTable?: boolean;
}

type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';

// 계절 카드 — 모델 사진: public/personal-color/models/<season>.jpg (남자 고객은 models/male/<season>.jpg)
// chips 는 카드 아래 세부 톤. key 는 리포트 톤 페이지(tones.ts)의 키.
const SEASONS: {
  id: SeasonId; en: string; ko: string; title: string; colorsText: string;
  left: string[]; right: string[]; chips: { label: string; key: string }[];
}[] = [
  {
    id: 'spring', en: 'SPRING', ko: '봄 웜톤', title: '#DE9C9D',
    colorsText: '코랄 핑크 · 피치 · 레몬 옐로 · 애플 그린 · 아쿠아',
    left: ['#F7A0A0', '#DAA3A5', '#C9C4C8', '#D7E7F6', '#C2C6C7', '#EDD3A3', '#B9D4E6', '#9FD38F', '#7FCEC6'],
    right: ['#F9E3B4', '#D8EB90', '#E9C6E6', '#E8E8F8', '#F6E2C2', '#A8D39C', '#E4B7A4', '#D8C8E7', '#BFC8D5'],
    chips: [{ label: 'bright', key: 'spring-bright' }, { label: 'warm', key: 'spring-true' }, { label: 'light', key: 'spring-light' }],
  },
  {
    id: 'summer', en: 'SUMMER', ko: '여름 쿨톤', title: '#62928A',
    colorsText: '라벤더 · 그레이시 블루 · 로즈 · 민트 · 오프화이트',
    left: ['#D2E0E0', '#78A9A4', '#AAA6C7', '#8F99AD', '#A893B5', '#EE8E93', '#EEC6CB', '#E6E7C5', '#B7E3D0'],
    right: ['#C5B3E2', '#A6CFC1', '#CFCCB8', '#9B9CB2', '#A89BB6', '#B9A39B', '#F1DACF', '#8E8E81', '#EDE0B7'],
    chips: [{ label: 'light', key: 'summer-light' }, { label: 'cool', key: 'summer-true' }, { label: 'mute', key: 'summer-mute' }],
  },
  {
    id: 'autumn', en: 'AUTUMN', ko: '가을 웜톤', title: '#C79F83',
    colorsText: '브릭 · 카멜 · 올리브 · 버건디 브라운 · 딥 틸',
    left: ['#713D32', '#A78379', '#C56C4F', '#4C4340', '#B28987', '#8DB27C', '#B77169', '#5D362A', '#3F3D20'],
    right: ['#313439', '#CAB7A8', '#C9834C', '#6D5D4C', '#506669', '#314D53', '#717064', '#4C3C52', '#3D3C43'],
    chips: [{ label: 'mute', key: 'autumn-mute' }, { label: 'warm', key: 'autumn-true' }, { label: 'deep', key: 'autumn-dark' }],
  },
  {
    id: 'winter', en: 'WINTER', ko: '겨울 쿨톤', title: '#9D98B4',
    colorsText: '퓨어 화이트 · 블랙 · 로열 퍼플 · 네이비 · 와인',
    left: ['#6A5D8D', '#9A7CC1', '#8F95BD', '#4F4347', '#7C7F91', '#5B616C', '#8A84A5', '#413948', '#4E2773'],
    right: ['#A7A7CF', '#524E68', '#3D353A', '#707073', '#52416D', '#6F718A', '#343445', '#777C94', '#416C74'],
    chips: [{ label: 'deep', key: 'winter-dark' }, { label: 'cool', key: 'winter-true' }, { label: 'bright', key: 'winter-bright' }],
  },
];

const UNDERTONES = [
  { id: 'warm', label: 'WARM', pos: 0 },
  { id: 'neutral', label: 'NEUTRAL', pos: 0.5 },
  { id: 'cool', label: 'COOL', pos: 1 },
] as const;

const undertoneOf = (p: number): PersonalColorData['undertone'] => (p < 1 / 3 ? 'warm' : p > 2 / 3 ? 'cool' : 'neutral');

function Pill({ on, onClick, children, size = 'md' }: { on: boolean; onClick: () => void; children: React.ReactNode; size?: 'md' | 'sm' }) {
  return (
    <button
      type="button"
      onClick={e => { e.stopPropagation(); onClick(); }}
      className={`inline-flex items-center justify-center gap-1.5 rounded-full border transition-colors ${
        size === 'md' ? 'h-11 px-3.5 md:px-5 text-[14px] md:text-[15px] tracking-[0.06em]' : 'h-10 px-4 text-[15px]'
      } ${on ? 'border-[#111111] border-2 text-[#111111] font-semibold bg-white' : 'border-[#E2E2E2] text-[#888888] bg-white hover:border-[#BBBBBB]'}`}
    >
      {on && <Check size={14} strokeWidth={2.5} />}
      {children}
    </button>
  );
}

export function PersonalColorAnalysis({ onBack, onNext, onChange, isMale = false }: PersonalColorAnalysisProps) {
  const [metal, setMetal] = useState<PersonalColorData['metal']>(null);
  const [tonePos, setTonePos] = useState(0.5);
  const [seasons, setSeasons] = useState<SeasonId[]>([]);
  const [tones, setTones] = useState<string[]>([]);
  const trackRef = useRef<HTMLDivElement>(null);

  const undertone = undertoneOf(tonePos);

  const toggleSeason = (id: SeasonId) => {
    if (seasons.includes(id)) {
      setSeasons(s => s.filter(x => x !== id));
      const keys = SEASONS.find(s => s.id === id)!.chips.map(c => c.key);
      setTones(t => t.filter(k => !keys.includes(k)));
    } else {
      setSeasons(s => [...s, id]);
    }
  };
  const toggleTone = (season: SeasonId, key: string) => {
    if (!seasons.includes(season)) setSeasons(s => [...s, season]);
    setTones(t => (t.includes(key) ? t.filter(k => k !== key) : [...t, key]));
  };

  // 슬라이더 — 누른 자리로 바로 옮기고 끌면 따라온다
  const setFromPointer = (clientX: number) => {
    const r = trackRef.current?.getBoundingClientRect();
    if (!r) return;
    setTonePos(Math.min(1, Math.max(0, (clientX - r.left) / r.width)));
  };

  // 선택값 변경 시 부모로 전달 (B1: 저장 누락 방지)
  useEffect(() => {
    const season = (tones[0] && TONE_BY_KEY[tones[0]]?.season) || seasons[0] || '';
    const name = SEASONS.find(s => s.id === season)?.en ?? '';
    onChange?.({
      season,
      seasonName: name ? name[0] + name.slice(1).toLowerCase() : '',
      tones, metal, undertone, tonePosition: Math.round(tonePos * 100) / 100,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tones, seasons, metal, tonePos]);

  return (
    <div className="min-h-screen bg-white px-5 md:px-8 pt-24 pb-40">
      <div className="max-w-[1060px] mx-auto">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }} className="text-center mb-14 space-y-3">
          <h2 className="text-2xl font-semibold text-[#111111] tracking-[-0.01em]">퍼스널컬러 분석</h2>
          <p className="text-sm text-[#999999]">당신에게 어울리는 퍼스널컬러를 분석합니다</p>
        </motion.div>

        {/* TYPE · TONE */}
        <div className="grid grid-cols-1 md:grid-cols-2 border border-[#E8E8E8] mb-8">
          <div className="p-8 border-b md:border-b-0 md:border-r border-[#E8E8E8]">
            <p className="text-[15px] font-medium tracking-[0.2em] text-[#111111] mb-6">TYPE</p>
            <div className="grid grid-cols-2 gap-4">
              {([
                { id: 'gold', label: 'GOLD', bg: 'linear-gradient(135deg,#B8862B 0%,#F1D27A 38%,#C9982F 62%,#E9C766 100%)' },
                { id: 'silver', label: 'SILVER', bg: 'linear-gradient(135deg,#C9CCD1 0%,#FFFFFF 40%,#B9BDC3 70%,#E6E8EB 100%)' },
              ] as const).map(m => {
                const on = metal === m.id;
                return (
                  <div key={m.id} onClick={() => setMetal(on ? null : m.id)} className="flex flex-col items-center gap-3 cursor-pointer">
                    <span className={`rounded-full p-[3px] ${on ? 'border-2 border-[#111111]' : 'border-2 border-transparent'}`}>
                      <span className="block w-[88px] h-[88px] rounded-full shadow-[inset_0_1px_3px_rgba(0,0,0,0.15)]" style={{ background: m.bg }} />
                    </span>
                    <Pill on={on} onClick={() => setMetal(on ? null : m.id)}>{m.label}</Pill>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="p-8">
            <p className="text-[15px] font-medium tracking-[0.2em] text-[#111111] mb-8">TONE</p>
            <div
              ref={trackRef}
              className="relative h-6 mb-10 cursor-pointer touch-none select-none"
              onPointerDown={e => { (e.target as HTMLElement).setPointerCapture(e.pointerId); setFromPointer(e.clientX); }}
              onPointerMove={e => { if (e.buttons) setFromPointer(e.clientX); }}
            >
              <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[22px] rounded-full" style={{ background: 'linear-gradient(90deg,#E8955A 0%,#F2D2B0 50%,#C9D6E8 62%,#7E9ACB 100%)' }} />
              <div
                className="absolute top-1/2 w-7 h-7 -ml-3.5 -mt-3.5 rounded-full bg-white border-[3px] border-[#222222] shadow"
                style={{ left: `${tonePos * 100}%` }}
              />
            </div>
            <div className="grid grid-cols-3 gap-2 md:gap-4 [&>button]:w-full [&>button]:px-2">
              {UNDERTONES.map(u => (
                <Pill key={u.id} on={undertone === u.id} onClick={() => setTonePos(u.pos)}>{u.label}</Pill>
              ))}
            </div>
          </div>
        </div>

        {/* 계절 카드 */}
        <div className="bg-[#F7F7F7] p-4 md:p-6 grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
          {SEASONS.map((s, i) => {
            const on = seasons.includes(s.id);
            const anyOn = seasons.length > 0;
            return (
              <motion.div
                key={s.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: anyOn && !on ? 0.72 : 1 }}
                transition={{ delay: anyOn ? 0 : 0.2 + i * 0.08, duration: 0.4 }}
                onClick={() => toggleSeason(s.id)}
                className={`relative cursor-pointer bg-white p-5 transition-colors ${on ? 'border-[3px] border-[#111111]' : 'border border-[#EEEEEE] hover:border-[#BBBBBB]'}`}
              >
                {on && (
                  <span className="absolute -top-4 left-5 inline-flex items-center gap-1 rounded-full bg-[#111111] text-white text-[13px] font-semibold px-3 py-1">
                    <Check size={12} strokeWidth={3} />선택
                  </span>
                )}
                <div className="flex items-baseline justify-between">
                  <p className="text-[40px] font-light tracking-[0.04em] leading-none" style={{ color: s.title }}>{s.en}</p>
                  <p className="text-[17px] text-[#333333]">{s.ko}</p>
                </div>
                <p className="text-[15px] text-[#777777] leading-[1.75] mt-3 mb-6">어울리는 컬러 · {s.colorsText}</p>

                <div className="grid gap-3" style={{ gridTemplateColumns: '46px 1fr 46px' }}>
                  <div className="flex flex-col gap-1">
                    {s.left.map((c, j) => <div key={j} className="flex-1 min-h-0" style={{ background: c }} />)}
                  </div>
                  <div className="bg-[#EDEDED] overflow-hidden" style={{ aspectRatio: '3 / 4' }}>
                    <img src={`/personal-color/models/${isMale ? 'male/' : ''}${s.id}.jpg`} alt={`${s.en} 모델`} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex flex-col gap-1">
                    {s.right.map((c, j) => <div key={j} className="flex-1 min-h-0" style={{ background: c }} />)}
                  </div>
                </div>

                <div className="flex justify-center flex-wrap gap-3 mt-6">
                  {s.chips.map(c => (
                    <Pill key={c.key} size="sm" on={tones.includes(c.key)} onClick={() => toggleTone(s.id, c.key)}>{c.label}</Pill>
                  ))}
                </div>
              </motion.div>
            );
          })}
        </div>

        {tones.length > 0 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-16 border border-[#111111] p-8">
            <h3 className="text-lg font-semibold text-[#111111] tracking-[-0.01em] mb-3">리포트에 들어갈 톤</h3>
            <p className="text-sm text-[#777777] leading-[1.7]">
              {tones.map(k => TONE_BY_KEY[k]?.name).join(' · ')} — 톤마다 팔레트·스타일링 무드·추천 헤어 컬러 페이지가 리포트에 들어갑니다.
            </p>
          </motion.div>
        )}

        <NavigationButtons
          onBack={onBack}
          onNext={onNext}
          nextDisabled={!tones.length}
          backLabel="이전"
          nextLabel="다음"
          showBack={true}
          showNext={true}
        />
      </div>
    </div>
  );
}
