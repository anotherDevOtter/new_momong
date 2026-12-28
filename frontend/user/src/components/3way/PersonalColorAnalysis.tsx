import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { NavigationButtons } from './NavigationButtons';
import { TONE_BY_KEY } from '@/components/personalColor/tones';
import { PersonalColorToneSummary } from '@/components/personalColor/PersonalColorToneSummary';
import type { SideShot } from '@/lib/face-measure/browser';
import { FaceAnalysisCapture } from './FaceAnalysisCapture';
import { PersonalColorAutoAnalysis } from '@/components/personalColor/auto/PersonalColorAutoAnalysis';
import { analyzeFacePhoto } from '@/components/personalColor/auto/analyzeFacePhoto';
import { RULE_VERSION, SEASON_KO, toAutoRecord, type Analysis, type AutoRecord } from '@/lib/personal-color/skinIris';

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
  /** 실제 드레이프로 확인했다는 표시. 2026-12-27 에 화면에서 뺐다 — 그 전에 저장된 값만 남아 있다 */
  draped?: boolean;
  /** 자동 분석 결과 — 위의 값(디자이너가 고른 답)과 따로 둔다 */
  auto?: AutoRecord | null;
}

/** 이 단계에서 찍은 얼굴 사진. side 는 45도 옆모습 (안 찍었으면 없음) */
export interface FacePhoto { file: File; url: string; side?: SideShot | null }

interface PersonalColorAnalysisProps {
  onBack: () => void;
  onNext: () => void;
  onChange?: (data: PersonalColorData) => void;
  /** 남자 고객이면 계절 카드에 남자 모델 사진을 보여준다 */
  isMale?: boolean;
  /** 2WAY(신규) 가 넘기던 옵션. 지금 화면은 모든 코스가 같은 12톤 화면이라 쓰지 않는다 */
  showToneTable?: boolean;
  /** 앞서 고른 값 — 뒤 화면에서 돌아오거나 저장된 상담을 다시 열 때 그 값에서 시작한다 (FIT 컬러컨설팅, 2026-12-12) */
  initial?: PersonalColorData | null;
  /** 상담 앞에서 찍은 얼굴 사진 — 있으면 들어오자마자 AI 가 퍼스널컬러를 읽어 참고로 보여 준다 (톤은 디자이너가 고른다) */
  facePhotoUrl?: string | null;
  /** 이 화면에서 직접 찍은 사진 — 상담 화면이 들고 있다가 뒤의 얼굴 분석에도 쓴다 */
  onFacePhoto?: (photo: FacePhoto) => void;
  /** 정면 다음에 45도 옆모습도 찍을지 (뒤의 얼굴 분석에서 코 높이를 잰다) — 건너뛸 수 있다 */
  askSide?: boolean;
}

type AiState = { status: 'idle' | 'running' | 'fail' } | { status: 'done'; result: Analysis };

type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';

// 계절 카드 — 모델 사진: public/personal-color/models/<season>.jpg (남자 고객은 models/male/<season>.jpg)
// chips 는 세부 톤(아래 '세부 톤 선택' 표의 칸). key 는 리포트 톤 페이지(tones.ts)의 키, dot 은 칸 옆 작은 색 점.
const SEASONS: {
  id: SeasonId; en: string; ko: string; title: string; colorsText: string;
  left: string[]; right: string[]; chips: { label: string; key: string; dot: string }[];
}[] = [
  {
    id: 'spring', en: 'SPRING', ko: '봄 웜톤', title: '#DE9C9D',
    colorsText: '코랄 핑크 · 피치 · 레몬 옐로 · 애플 그린 · 아쿠아',
    left: ['#F7A0A0', '#DAA3A5', '#C9C4C8', '#D7E7F6', '#C2C6C7', '#EDD3A3', '#B9D4E6', '#9FD38F', '#7FCEC6'],
    right: ['#F9E3B4', '#D8EB90', '#E9C6E6', '#E8E8F8', '#F6E2C2', '#A8D39C', '#E4B7A4', '#D8C8E7', '#BFC8D5'],
    chips: [{ label: 'bright', key: 'spring-bright', dot: '#F7A0A0' }, { label: 'warm', key: 'spring-true', dot: '#EDD3A3' }, { label: 'light', key: 'spring-light', dot: '#F9E3B4' }],
  },
  {
    id: 'summer', en: 'SUMMER', ko: '여름 쿨톤', title: '#62928A',
    colorsText: '라벤더 · 그레이시 블루 · 로즈 · 민트 · 오프화이트',
    left: ['#D2E0E0', '#78A9A4', '#AAA6C7', '#8F99AD', '#A893B5', '#EE8E93', '#EEC6CB', '#E6E7C5', '#B7E3D0'],
    right: ['#C5B3E2', '#A6CFC1', '#CFCCB8', '#9B9CB2', '#A89BB6', '#B9A39B', '#F1DACF', '#8E8E81', '#EDE0B7'],
    chips: [{ label: 'light', key: 'summer-light', dot: '#EEC6CB' }, { label: 'cool', key: 'summer-true', dot: '#AAA6C7' }, { label: 'mute', key: 'summer-mute', dot: '#8F99AD' }],
  },
  {
    id: 'autumn', en: 'AUTUMN', ko: '가을 웜톤', title: '#C79F83',
    colorsText: '브릭 · 카멜 · 올리브 · 버건디 브라운 · 딥 틸',
    left: ['#713D32', '#A78379', '#C56C4F', '#4C4340', '#B28987', '#8DB27C', '#B77169', '#5D362A', '#3F3D20'],
    right: ['#313439', '#CAB7A8', '#C9834C', '#6D5D4C', '#506669', '#314D53', '#717064', '#4C3C52', '#3D3C43'],
    chips: [{ label: 'mute', key: 'autumn-mute', dot: '#A78379' }, { label: 'warm', key: 'autumn-true', dot: '#C56C4F' }, { label: 'deep', key: 'autumn-dark', dot: '#5D362A' }],
  },
  {
    id: 'winter', en: 'WINTER', ko: '겨울 쿨톤', title: '#9D98B4',
    colorsText: '퓨어 화이트 · 블랙 · 로열 퍼플 · 네이비 · 와인',
    left: ['#6A5D8D', '#9A7CC1', '#8F95BD', '#4F4347', '#7C7F91', '#5B616C', '#8A84A5', '#413948', '#4E2773'],
    right: ['#A7A7CF', '#524E68', '#3D353A', '#707073', '#52416D', '#6F718A', '#343445', '#777C94', '#416C74'],
    chips: [{ label: 'deep', key: 'winter-dark', dot: '#413948' }, { label: 'cool', key: 'winter-true', dot: '#8F95BD' }, { label: 'bright', key: 'winter-bright', dot: '#9A7CC1' }],
  },
];

const UNDERTONES = [
  { id: 'warm', label: 'WARM', pos: 0 },
  { id: 'neutral', label: 'NEUTRAL', pos: 0.5 },
  { id: 'cool', label: 'COOL', pos: 1 },
] as const;

// 메탈 동그라미 — 부드러운 금·은 그라데이션
const METALS = [
  { id: 'gold', label: 'GOLD', bg: 'linear-gradient(135deg,#B8862B 0%,#F1D27A 38%,#C9982F 62%,#E9C766 100%)' },
  { id: 'silver', label: 'SILVER', bg: 'linear-gradient(135deg,#C9CCD1 0%,#FFFFFF 40%,#B9BDC3 70%,#E6E8EB 100%)' },
] as const;
const METAL_SHADOW = 'inset 0 1px 3px rgba(0,0,0,0.15)';

const undertoneOf = (p: number): PersonalColorData['undertone'] => (p < 1 / 3 ? 'warm' : p > 2 / 3 ? 'cool' : 'neutral');

export function PersonalColorAnalysis({ onBack, onNext, onChange, isMale = false, initial, facePhotoUrl: givenPhotoUrl, onFacePhoto, askSide = false }: PersonalColorAnalysisProps) {
  // 얼굴 촬영보다 이 단계가 먼저인 코스(2WAY·3WAY 신규)에서는 여기서 바로 찍는다
  const [shotUrl, setShotUrl] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const facePhotoUrl = shotUrl ?? givenPhotoUrl;
  const [metal, setMetal] = useState<PersonalColorData['metal']>(initial?.metal ?? null);
  const [tonePos, setTonePos] = useState(initial?.tonePosition ?? 0.5);
  const [seasons, setSeasons] = useState<SeasonId[]>(() =>
    [...new Set((initial?.tones ?? []).map(k => TONE_BY_KEY[k]?.season).filter(Boolean))] as SeasonId[],
  );
  const [tones, setTones] = useState<string[]>(initial?.tones ?? []);
  // 리포트 미리보기 — 톤을 고르면 그 톤의 리포트 페이지를 바로 띄워 고객에게 설명한다
  const [preview, setPreview] = useState<string | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  const undertone = undertoneOf(tonePos);

  // AI 자동 분석 — 얼굴 사진이 있으면 한 번 읽어 참고로 보여 주고, 디자이너의 답과 따로 저장한다
  const [ai, setAi] = useState<AiState>({ status: 'idle' });
  const [aiOpen, setAiOpen] = useState(false);
  const [auto, setAuto] = useState<AutoRecord | null>(initial?.auto ?? null);
  const draped = initial?.draped; // 예전에 저장된 값은 그대로 돌려준다
  // 자동 결과를 미리 골라 두던 때의 기록 — 저장된 톤이 디자이너의 답인지 알 수 없어 자동 결과를 새로 붙이지 않는다
  const [legacy] = useState((initial?.tones?.length ?? 0) > 0 && initial?.draped === undefined && initial?.auto === undefined);
  useEffect(() => {
    if (!facePhotoUrl) return;
    let alive = true;
    // 다음 틱에 시작 — 효과 안에서 바로 상태를 바꾸지 않는다
    const t = setTimeout(() => {
      if (!alive) return;
      setAi({ status: 'running' });
      analyzeFacePhoto(facePhotoUrl)
        .then(res => {
          if (!alive) return;
          if (!res) { setAi({ status: 'fail' }); setAuto(null); return; }
          setAi({ status: 'done', result: res.result });
          // 예전 기준으로 나온 기록은 그대로 둔다 — 상담할 때 디자이너가 본 결과를 남기기 위해
          if (!legacy) setAuto(prev => (prev && prev.rule !== RULE_VERSION ? prev : toAutoRecord(res.result)));
        })
        .catch(e => { console.error('퍼스널컬러 자동 분석 실패', e); if (alive) setAi({ status: 'fail' }); });
    }, 0);
    return () => { alive = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facePhotoUrl]);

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
    const adding = !tones.includes(key);
    setTones(t => (t.includes(key) ? t.filter(k => k !== key) : [...t, key]));
    if (adding) setPreview(key);
  };

  // 미리보기가 열려 있으면 뒤 화면 스크롤을 막고, Esc 로 닫는다
  useEffect(() => {
    if (!preview) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setPreview(null); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [preview]);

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
      ...(draped === undefined ? {} : { draped }),
      ...(legacy ? {} : { auto }),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tones, seasons, metal, tonePos, draped, auto]);

  return (
    <div className="min-h-screen bg-white px-8 pt-24 pb-40">
      <div className="max-w-3xl mx-auto">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }} className="text-center mb-14 space-y-3">
          <h2 className="text-2xl font-semibold text-[#111111] tracking-[-0.01em]">퍼스널 컬러 분석</h2>
          <p className="text-sm text-[#999999]">당신에게 어울리는 퍼스널 컬러를 분석합니다</p>
        </motion.div>

        {/* AI 자동 분석 — 앞에서 찍은 얼굴 사진으로 읽은 참고값. 톤은 디자이너가 아래에서 직접 고른다 */}
        {facePhotoUrl && ai.status !== 'idle' && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="border border-[#111111] px-5 py-4 mb-8 flex items-center gap-5">
            <div className="w-12 h-12 shrink-0 bg-[#EDEDED] overflow-hidden">
              <img src={facePhotoUrl} alt="" className="w-full h-full object-cover" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] tracking-[0.2em] text-[#999999]">AI PERSONAL COLOR · 참고용</p>
              {ai.status === 'running' && (
                <p className="text-[14px] text-[#111111] mt-1 flex items-center gap-2">
                  <span className="inline-block w-3 h-3 border border-[#111111] border-t-transparent rounded-full animate-spin" />
                  찍은 얼굴로 피부색을 읽고 있어요
                </p>
              )}
              {ai.status === 'fail' && <p className="text-[14px] text-[#777777] mt-1">사진에서 피부색을 읽지 못했어요. 드레이프를 대어 보며 함께 찾아요.</p>}
              {ai.status === 'done' && (
                <>
                <p className="text-[14px] text-[#111111] mt-1 truncate">
                  <span className="font-semibold">{ai.result.verdict.warm ? '웜톤' : '쿨톤'}{ai.result.verdict.clear ? ' 쪽' : '에 조금 가까움'}</span>
                  <span className="text-[#777777]"> · {ai.result.verdict.seasons.map(s => SEASON_KO[s.season]).join('과 ')} 중에서 비교</span>
                </p>
                <p className="text-[12px] text-[#777777] mt-0.5">{ai.result.verdict.clear ? '드레이프를 대어 보며 어울리는 톤을 함께 찾아요.' : '골드와 실버부터 대어 보며 어울리는 톤을 함께 찾아요.'}</p>
                </>
              )}
            </div>
            {(ai.status === 'done' || ai.status === 'fail') && (
              <button type="button" onClick={() => setCameraOpen(true)} className="h-9 shrink-0 text-[12.5px] text-[#777777] hover:text-[#111111] transition-colors">다시 찍기</button>
            )}
            {ai.status === 'done' && (
              <button type="button" onClick={() => setAiOpen(true)} className="h-9 px-4 shrink-0 border border-[#111111] text-[12.5px] text-[#111111] hover:bg-[#111111] hover:text-white transition-colors">
                분석 자세히 · 드레이핑 →
              </button>
            )}
          </motion.div>
        )}

        {/* 아직 찍은 사진이 없으면 여기서 촬영 */}
        {!facePhotoUrl && (
          <div className="border border-[#111111] px-5 py-4 mb-8 flex items-center gap-5">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] tracking-[0.2em] text-[#999999]">AI PERSONAL COLOR · 참고용</p>
              <p className="text-[14px] font-semibold text-[#111111] mt-1">얼굴을 찍으면 어울리는 색을 찾아 드려요</p>
              <p className="text-[12px] text-[#777777] mt-0.5">흰 케이프를 두르고 어깨까지 보이게 찍어 주세요.</p>
            </div>
            <button type="button" onClick={() => setCameraOpen(true)} className="h-9 px-4 shrink-0 border border-[#111111] text-[12.5px] text-[#111111] hover:bg-[#111111] hover:text-white transition-colors">
              촬영하기 →
            </button>
          </div>
        )}

        {/* 2026-12-10 시안 B(갤러리) — TYPE·TONE 두 상자 나란히 → 사진 4장 한 줄 → 12톤 표에서 세부 톤 선택 */}
        <div className="grid gap-3.5 mb-8" style={{ gridTemplateColumns: '1fr 1.4fr' }}>
          {/* TYPE — 금속 동그라미. 고르면 동그라미에 검은 테 */}
          <div className="border border-[#E5E5E5] px-5 py-4">
            <p className="text-[11px] tracking-[0.2em] text-[#999999]">TYPE</p>
            <div className="flex items-center gap-6 mt-3">
              {METALS.map(m => {
                const on = metal === m.id;
                return (
                  <button key={m.id} type="button" onClick={() => setMetal(on ? null : m.id)} className="flex items-center gap-2.5 h-11">
                    <span className={`rounded-full p-[3px] border transition-colors ${on ? 'border-[#111111]' : 'border-transparent'}`}>
                      <span className="block w-8 h-8 rounded-full" style={{ background: m.bg, boxShadow: METAL_SHADOW }} />
                    </span>
                    <span className={`text-[13px] tracking-[0.14em] transition-colors ${on ? 'text-[#111111] font-semibold' : 'text-[#AAAAAA]'}`}>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* TONE — 막대를 누르거나 끌어서 위치를 정하고, 아래 글자를 누르면 그 자리로 */}
          <div className="border border-[#E5E5E5] px-5 py-4">
            <p className="text-[11px] tracking-[0.2em] text-[#999999]">TONE</p>
            <div
              ref={trackRef}
              className="relative h-8 mt-2 cursor-pointer touch-none select-none"
              onPointerDown={e => { (e.target as HTMLElement).setPointerCapture(e.pointerId); setFromPointer(e.clientX); }}
              onPointerMove={e => { if (e.buttons) setFromPointer(e.clientX); }}
            >
              <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-2" style={{ background: 'linear-gradient(90deg,#E8955A 0%,#F2D2B0 50%,#C9D6E8 62%,#7E9ACB 100%)' }} />
              <span className="absolute top-1 bottom-1 w-[2px] -ml-px bg-[#111111]" style={{ left: `${tonePos * 100}%` }} />
            </div>
            <div className="flex justify-between">
              {UNDERTONES.map(u => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setTonePos(u.pos)}
                  className={`h-8 text-[11px] tracking-[0.16em] transition-colors ${undertone === u.id ? 'text-[#111111] font-semibold' : 'text-[#AAAAAA]'}`}
                >
                  {u.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 계절 사진 4장 — 비교용. 누르면 그 계절 선택(검은 테) */}
        <div className="grid grid-cols-4 gap-2.5 mb-8">
          {SEASONS.map((s, i) => {
            const on = seasons.includes(s.id);
            return (
              <motion.button
                key={s.id}
                type="button"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.2 + i * 0.08, duration: 0.4 }}
                onClick={() => toggleSeason(s.id)}
                className="text-left"
              >
                <div className="relative bg-[#EDEDED]" style={{ aspectRatio: '3 / 4' }}>
                  <img src={`/personal-color/models/${isMale ? 'male/' : ''}${s.id}.jpg`} alt={`${s.en} 모델`} className="w-full h-full object-cover" />
                  <span className={`absolute inset-0 border transition-colors ${on ? 'border-[#111111]' : 'border-transparent'}`} />
                </div>
                <p className="text-[13px] font-medium tracking-[0.16em] text-[#111111] mt-2.5">{s.en}</p>
                <p className="text-[11px] text-[#999999]">{s.ko}</p>
                <div className="grid grid-cols-6 gap-[2px] mt-2">
                  {[...s.left.slice(0, 6), ...s.right.slice(0, 6)].map((c, j) => <span key={j} className="block rounded-[2px]" style={{ background: c, aspectRatio: '1.5' }} />)}
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* 세부 톤 표 — 세로 줄이 위 사진의 계절과 같다 (4계절 × 3톤) */}
        <div className="border-t border-[#111111] mb-14">
          <div className="flex items-baseline justify-between pt-4 pb-3">
            <p className="text-[14px] font-semibold text-[#111111]">세부 톤 선택</p>
            <p className="text-[12px] text-[#999999]">{tones.length ? `${tones.length}개 선택됨` : '1개 이상 골라 주세요'}</p>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {[0, 1, 2].flatMap(r => SEASONS.map(s => {
              const c = s.chips[r];
              const tOn = tones.includes(c.key);
              return (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => toggleTone(s.id, c.key)}
                  className={`flex items-center justify-between h-11 px-3 border text-[12.5px] transition-colors ${tOn ? 'border-[#111111] text-[#111111] font-semibold bg-[#FAFAFA]' : 'border-[#E5E5E5] text-[#999999]'}`}
                >
                  <span>{s.en[0] + s.en.slice(1).toLowerCase()} {c.label}</span>
                  <span className="w-3 h-3 rounded-full" style={{ background: c.dot }} />
                </button>
              );
            }))}
          </div>
        </div>

        {tones.length > 0 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-16 border border-[#111111] p-8">
            <h3 className="text-lg font-semibold text-[#111111] tracking-[-0.01em] mb-3">리포트에 들어갈 톤</h3>
            <p className="text-sm text-[#777777] leading-[1.7] mb-5">
              톤마다 팔레트·스타일링 무드·추천 헤어 컬러 페이지가 리포트에 들어갑니다. 톤 이름을 누르면 리포트 화면을 미리 볼 수 있어요.
            </p>
            <div className="flex flex-wrap gap-2">
              {tones.map(k => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setPreview(k)}
                  className="h-9 px-4 border border-[#111111] text-[12.5px] text-[#111111] hover:bg-[#111111] hover:text-white transition-colors"
                >
                  {TONE_BY_KEY[k]?.name} 리포트 보기 →
                </button>
              ))}
            </div>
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

      {/* 퍼스널컬러 촬영 — 색은 이 기기 안에서만 읽는다 */}
      {cameraOpen && (
        <div className="fixed inset-0 z-50 bg-white overflow-y-auto">
          <FaceAnalysisCapture layout="editorial" askSide={askSide} capeGuide onBack={() => setCameraOpen(false)}
            onPhoto={(file, side) => { const url = URL.createObjectURL(file); setShotUrl(url); onFacePhoto?.({ file, url, side }); setCameraOpen(false); }} />
        </div>
      )}

      {/* AI 분석 자세히 — 자동 분석 화면 전체(분석 모션·항목·가상 드레이핑). 보기만 하고 고른 톤은 바꾸지 않는다 */}
      {aiOpen && facePhotoUrl && (
        <div className="fixed inset-0 z-50 bg-white overflow-y-auto">
          <PersonalColorAutoAnalysis
            initialPhotoUrl={facePhotoUrl}
            inConsult
            onClose={() => setAiOpen(false)}
          />
        </div>
      )}

      {/* 리포트 미리보기 — 실제 리포트 톤 페이지 내용을 한 화면에 요약 */}
      <AnimatePresence>
        {preview && TONE_BY_KEY[preview] && (
          <motion.div
            key="tone-preview"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 bg-black/40 flex justify-center items-end sm:items-center sm:p-6"
            onClick={() => setPreview(null)}
          >
            <motion.div
              initial={{ y: 40 }}
              animate={{ y: 0 }}
              exit={{ y: 40 }}
              transition={{ duration: 0.25 }}
              className="bg-white w-full max-w-6xl max-h-[92vh] flex flex-col"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center gap-2 px-6 h-14 border-b border-[#E5E5E5] shrink-0">
                <p className="text-[11px] tracking-[0.2em] text-[#999999] mr-2">REPORT PREVIEW</p>
                <div className="flex gap-1.5 overflow-x-auto flex-1">
                  {tones.map(k => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setPreview(k)}
                      className={`h-8 px-3 shrink-0 border text-[12px] transition-colors ${preview === k ? 'border-[#111111] text-[#111111] font-semibold' : 'border-[#E5E5E5] text-[#999999]'}`}
                    >
                      {TONE_BY_KEY[k]?.name}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={() => setPreview(null)} className="h-8 px-4 bg-[#111111] text-white text-[12px] shrink-0">
                  닫기
                </button>
              </div>
              {/* 한 화면에 다 보이게 — 넘치면 요약판이 스스로 줄어든다 */}
              {/* 팝업 높이는 내용만큼. 탭 줄(h-14=56) + 이 칸 위아래 여백(py-6=48) = 104 를 요약판에 알려 준다 */}
              <div className="px-6 sm:px-10 py-6">
                <PersonalColorToneSummary tone={TONE_BY_KEY[preview]} gender={isMale ? 'male' : null} reserved={104} />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
