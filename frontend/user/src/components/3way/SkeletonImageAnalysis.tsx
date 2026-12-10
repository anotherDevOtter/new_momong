import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { NavigationButtons } from './NavigationButtons';
import { BalanceCheck, SilhouettePicker } from '@/components/new/BodyTypeReport';
import type { BalanceSel, BodyType } from '@/components/new/bodyTypeData';
import { AssetImage, bodyAsset } from '@/components/new/bodyAssets';

// 디자이너가 선택한 골격 타입 결과 — 부모로 끌어올려 저장 (B1)
export interface SkeletonData {
  type: string; // straight | wave | natural
  typeName: string; // Straight | Wave | Natural
  // ↓ 2WAY(신규) 골격 차트(showChart)에서 고른 값. 타입·포인트 모두 여러 개 (2026-12-07)
  /** 고른 타입들 — 고른 순서. type 은 이 목록의 첫 값 */
  types?: string[];
  /** 타입별로 체크한 포인트 */
  pointMap?: Record<string, string[]>;
  /** 밸런스 체크 — 부위(어깨·가슴·허리·골반·다리·몸 중심)별로 고른 타입. 리포트 BODY TYPE 장이 그린다 */
  balance?: BalanceSel;
  /** 대표 타입의 세부 실루엣 (S·M·O / I·A·Q / T·Y·W) */
  silhouette?: string | null;
}

interface SkeletonImageAnalysisProps {
  onBack: () => void;
  onNext: () => void;
  onChange?: (data: SkeletonData) => void;
  /**
   * 고객과 같이 보는 골격 차트(타입 3장 · 실루엣 · 포인트 체크)로 띄운다.
   * 2WAY(신규) 에서만 켠다 — 기존 3WAY·2WAY 화면은 그대로 둔다.
   */
  showChart?: boolean;
}

export function SkeletonImageAnalysis({ onBack, onNext, onChange, showChart = false }: SkeletonImageAnalysisProps) {
  // 차트 화면은 타입 여러 개 · 타입마다 포인트 여러 개
  const [typeList, setTypeList] = useState<string[]>([]);
  const [points, setPoints] = useState<Record<string, string[]>>({});
  const [balance, setBalance] = useState<BalanceSel>({});
  // 세부 실루엣은 대표 타입(처음 고른 타입)에 딸린다 — 대표가 바뀌면 다시 고른다
  const [silhouette, setSilhouette] = useState<{ of: string; id: string | null }>({ of: '', id: null });
  const selectedType = typeList[0] ?? '';
  const silhouetteId = silhouette.of === selectedType ? silhouette.id : null;
  const setSelectedType = (id: string) => setTypeList([id]);
  const togglePoint = (id: string, pt: string) => {
    if (!typeList.includes(id)) setTypeList((prev) => [...prev, id]);
    setPoints((prev) => {
      const cur = prev[id] ?? [];
      return { ...prev, [id]: cur.includes(pt) ? cur.filter((x) => x !== pt) : [...cur, pt] };
    });
  };

  const skeletonTypes = [
    {
      id: 'straight',
      name: 'Straight',
      subtitle: '직선형',
      description: '각진 골격과 명확한 라인',
      visualLines: [
        { x1: 20, y1: 20, x2: 80, y2: 20 },
        { x1: 80, y1: 20, x2: 80, y2: 80 },
        { x1: 80, y1: 80, x2: 20, y2: 80 },
        { x1: 20, y1: 80, x2: 20, y2: 20 },
      ],
      characteristics: [
        '각진 턱선과 직선적인 이미지',
        '시크하고 모던한 스타일 추천',
        '클린컷, 앞머리 없는 스타일',
      ],
      hairRecommendations: [
        '단발 보브컷',
        '원렌스 긴 머리',
        '가르마 스타일',
      ],
    },
    {
      id: 'wave',
      name: 'Wave',
      subtitle: '곡선형',
      description: '부드러운 곡선과 여성스러운 라인',
      visualLines: [
        { type: 'curve', points: '20,50 35,20 65,20 80,50' },
        { type: 'curve', points: '80,50 65,80 35,80 20,50' },
      ],
      characteristics: [
        '부드러운 턱선과 곡선 이미지',
        '여성스럽고 우아한 스타일 추천',
        '웨이브, 볼륨감 있는 스타일',
      ],
      hairRecommendations: [
        '레이어드 웨이브',
        'S컬 펌',
        '앞머리 있는 롱헤어',
      ],
    },
    {
      id: 'natural',
      name: 'Natural',
      subtitle: '자연형',
      description: '직선과 곡선의 조화',
      visualLines: [
        { x1: 20, y1: 30, x2: 50, y2: 20 },
        { type: 'curve', points: '50,20 80,30 80,70' },
        { type: 'curve', points: '80,70 50,80 20,70' },
        { x1: 20, y1: 70, x2: 20, y2: 30 },
      ],
      characteristics: [
        '직선과 곡선이 조화로운 이미지',
        '내추럴하고 편안한 스타일 추천',
        '다양한 스타일 소화 가능',
      ],
      hairRecommendations: [
        '허쉬컷',
        '미디엄 레이어드',
        '자연스러운 펌',
      ],
    },
  ];

  // 선택값 변경 시 부모로 전달 (B1: 저장 누락 방지)
  useEffect(() => {
    if (!selectedType) return;
    const name = skeletonTypes.find((s) => s.id === selectedType)?.name ?? '';
    onChange?.({
      type: selectedType,
      typeName: name,
      ...(showChart
        ? { types: typeList, pointMap: Object.fromEntries(typeList.map((id) => [id, points[id] ?? []])), balance, silhouette: silhouetteId }
        : {}),
    });
    // skeletonTypes 는 컴포넌트 내 상수라 deps 불필요
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeList, points, balance, silhouetteId]);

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
            골격 이미지 분석
          </h2>
          <p className="text-sm text-[#999999]">얼굴 골격에 어울리는 이미지 타입을 분석합니다</p>
        </motion.div>

        {/* 화면 맨 위 — 세 타입 사진. 눌러서 내 체형(대표 타입) 하나를 고른다 */}
        {showChart && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1, duration: 0.6 }} className="mb-12">
            <SkeletonViewer selected={selectedType} onPick={setSelectedType} />
          </motion.div>
        )}

        {/* 밸런스 체크 — 부위별 사진을 골라 타입을 확인한다 (Canva 골격 차트의 밸런스 분석) */}
        {showChart && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2, duration: 0.6 }} className="mb-12">
            <BalanceCheck
              value={balance}
              onChange={setBalance}
              picked={typeList}
              onSuggest={(t) => setSelectedType(t)}
            />
          </motion.div>
        )}

        {/* 고른 타입 하나만 — 왼쪽 사진, 오른쪽 특징 · 어울리는 헤어 · 포인트 */}
        {showChart && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3, duration: 0.6 }} className="mb-12">
            <SkeletonDetail
              type={selectedType}
              points={points}
              onPoint={togglePoint}
              silhouette={silhouetteId}
              onSilhouette={(id) => setSilhouette({ of: selectedType, id })}
            />
          </motion.div>
        )}

        {/* 골격 타입별 차트 — 골격 차트를 쓰는 화면에서는 차트가 이 역할을 한다 */}
        <div className={`space-y-12 mb-20 ${showChart ? 'hidden' : ''}`}>
          {skeletonTypes.map((type, index) => (
            <motion.div
              key={type.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 + index * 0.1, duration: 0.6 }}
              onClick={() => setSelectedType(type.id)}
              className={`cursor-pointer bg-white text-[#111111] border transition-colors ${
                selectedType === type.id ? 'border-[#111111]' : 'border-[#E5E5E5] hover:border-[#111111]'
              }`}
            >
              <div className="p-8">
                <div className="flex gap-8">
                  {/* 왼쪽: 시각적 표현 */}
                  <div className="flex-shrink-0">
                    <svg width="120" height="120" viewBox="0 0 100 100" className="border border-[#E5E5E5]">
                      {type.visualLines.map((line: any, idx: number) => {
                        if (line.type === 'curve') {
                          return (
                            <polyline key={idx} points={line.points} fill="none" stroke="#111111" strokeWidth="2" />
                          );
                        }
                        return (
                          <line key={idx} x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} stroke="#111111" strokeWidth="2" />
                        );
                      })}
                    </svg>
                  </div>

                  {/* 오른쪽: 설명 */}
                  <div className="flex-1">
                    {/* 헤더 */}
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <h3 className="text-lg font-semibold text-[#111111] tracking-[-0.01em] mb-1">
                          {type.name}
                        </h3>
                        <p className="text-sm text-[#777777] mb-2">{type.subtitle}</p>
                        <p className="text-xs text-[#999999]">{type.description}</p>
                      </div>

                      {/* 선택 체크박스 */}
                      <div className={`w-5 h-5 flex-shrink-0 flex items-center justify-center border-[1.5px] ${
                        selectedType === type.id ? 'bg-[#111111] border-[#111111]' : 'bg-white border-[#CCCCCC]'
                      }`}>
                        {selectedType === type.id && (
                          <div className="w-2.5 h-2.5 bg-white" />
                        )}
                      </div>
                    </div>

                    {/* 특징 */}
                    <div className="mb-4">
                      <p className="text-xs uppercase font-medium mb-2 text-[#999999]">특징</p>
                      <div className="space-y-1">
                        {type.characteristics.map((char, idx) => (
                          <div key={idx} className="flex items-start gap-2">
                            <div className="w-1 h-1 rounded-full mt-1.5 flex-shrink-0 bg-[#111111]" />
                            <p className="text-sm text-[#777777]">{char}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* 추천 헤어스타일 */}
                    <div>
                      <p className="text-xs uppercase font-medium mb-2 text-[#999999]">추천 스타일</p>
                      <div className="flex gap-2 flex-wrap">
                        {type.hairRecommendations.map((rec, idx) => (
                          <span
                            key={idx}
                            className="px-3 py-1 text-xs border bg-white text-[#777777] border-[#E5E5E5]"
                          >
                            {rec}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* 상세 분석 섹션 */}
        {selectedType && !showChart && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            transition={{ duration: 0.4 }}
            className="mb-20"
          >
            <div className="border border-[#111111] p-8">
              <h3 className="text-lg font-semibold text-[#111111] tracking-[-0.01em] mb-3">
                상세 분석
              </h3>
              <p className="text-sm text-[#777777] leading-[1.7] mb-3">
                선택하신 {skeletonTypes.find(s => s.id === selectedType)?.name} 타입의 골격 특성에 맞춰
                얼굴형 보완과 이미지 연출을 위한 헤어 디자인을 제안합니다.
              </p>
              <p className="text-sm text-[#777777] leading-[1.7]">
                볼륨 포지션, 레이어 위치, 길이감 등 세부적인 디테일까지
                전문가 컨설팅을 통해 안내해드립니다.
              </p>
            </div>
          </motion.div>
        )}

        {/* 하단 버튼 */}
        <NavigationButtons
          onBack={onBack}
          onNext={onNext}
          nextDisabled={!selectedType}
          backLabel="이전"
          nextLabel="다음"
          showBack={true}
          showNext={true}
        />
      </div>
    </div>
  );
}

// ── 골격 차트 ─────────────────────────────────────────────────────────────
// 타입 카드 3장(스트레이트 · 웨이브 · 내추럴). 가운데 실루엣, 아래 특징 · 어울리는 헤어 · 포인트 체크.
// 퍼스널 컬러 계절 보드와 같은 문법 — 카드를 누르면 켜고 끄고, 포인트를 누르면 그 타입도 함께 골라진다.
// 실루엣은 그림(SVG)이다. 레퍼런스 사진이 생기면 SKELETON_BOARD 에 photo 를 넣어 바꾼다.

type SkeletonKey = 'straight' | 'wave' | 'natural';
const SKELETON_ORDER: SkeletonKey[] = ['straight', 'wave', 'natural'];

const SKELETON_BOARD: Record<SkeletonKey, {
  name: string; ko: string; accent: string; tint: string;
  feature: string; hair: string; points: string[];
}> = {
  straight: {
    name: 'STRAIGHT', ko: '직선형', accent: '#6F86A6', tint: '#EEF2F7',
    feature: '탄탄한 입체감 · 높은 상체 볼륨 · 짧은 목 · 직선 실루엣',
    hair: '원렝스 · 쇄골 단발 · 깔끔한 C컬 · 가르마 정리',
    points: ['입체감', '직선', '탄력'],
  },
  wave: {
    name: 'WAVE', ko: '곡선형', accent: '#C98A97', tint: '#F8EEF0',
    feature: '부드러운 곡선 · 얇은 상체 · 낮은 무게중심 · 가는 목',
    hair: '레이어드 웨이브 · S컬 · 볼륨 있는 롱 · 앞머리',
    points: ['곡선', '부드러움', '하체 중심'],
  },
  natural: {
    name: 'NATURAL', ko: '자연형', accent: '#8C9670', tint: '#F1F3EB',
    feature: '또렷한 뼈대 · 넓은 어깨 프레임 · 관절감 · 러프한 실루엣',
    hair: '허쉬컷 · 러프한 레이어 · 자연스러운 펌 · 긴 기장',
    points: ['골격감', '프레임', '러프'],
  },
};

/** 밸런스 체크 아래 — 고른 타입 하나만. 왼쪽 사진, 오른쪽 설명 */
function SkeletonDetail({ type, points, onPoint, silhouette, onSilhouette }: {
  type: string; points: Record<string, string[]>; onPoint: (id: string, pt: string) => void;
  silhouette: string | null; onSilhouette: (id: string | null) => void;
}) {
  if (!SKELETON_ORDER.includes(type as SkeletonKey)) {
    return (
      <div className="bg-[#F5F5F5] px-6 py-10 text-center text-[13px] text-[#999999]">
        맨 위 사진에서 내 체형과 가장 가까운 타입을 골라주세요
      </div>
    );
  }
  const id = type as SkeletonKey;
  const b = SKELETON_BOARD[id];
  return (
    <motion.div
      key={id}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="bg-[#F5F5F5] p-1.5 sm:p-2"
    >
      <div className="bg-white flex items-start gap-4 sm:gap-6 p-3 sm:p-5" style={{ boxShadow: 'inset 0 0 0 1px #E3E3E3' }}>
        {/* 왼쪽 — 사진. 높이를 화면에 맞춰(최대) 이 칸 전체가 한 화면에 잘리지 않고 들어오게 */}
        <div
          className="skeleton-photo flex-shrink-0 flex items-center justify-center overflow-hidden"
          style={{ background: b.tint, aspectRatio: '5 / 9', height: 'min(calc(100svh - 120px), 600px)', maxWidth: '36%' }}
        >
          <style>{'.skeleton-photo img { width: 100% !important; height: 100% !important; }'}</style>
          <AssetImage src={bodyAsset.type(id)} alt={`${b.ko} 체형`} width={300} height={400}>
            <Silhouette id={id} accent={b.accent} />
          </AssetImage>
        </div>
        {/* 오른쪽 — 설명 */}
        <div className="flex-1 min-w-0 flex flex-col break-keep">
          <div className="flex items-baseline gap-2">
            <span className="text-[20px] sm:text-[26px] leading-none font-light tracking-[0.02em]" style={{ color: b.accent }}>{b.name}</span>
            <span className="text-[12px] text-[#999999]">{b.ko}</span>
          </div>
          <dl className="mt-3 space-y-2 text-[13px] sm:text-[14px] leading-[1.55]">
            <div>
              <dt className="text-[11px] tracking-[0.14em] text-[#999999] mb-0.5">특징</dt>
              <dd className="text-[#444444]">{b.feature}</dd>
            </div>
            <div>
              <dt className="text-[11px] tracking-[0.14em] text-[#999999] mb-0.5">어울리는 헤어</dt>
              <dd className="text-[#444444]">{b.hair}</dd>
            </div>
          </dl>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {b.points.map((pt) => (
              <PointPill key={pt} label={pt} on={(points[id] ?? []).includes(pt)} onClick={() => onPoint(id, pt)} />
            ))}
          </div>
          {/* 설명 아래 — 같은 타입 안의 세부 실루엣 */}
          <div className="mt-4 pt-3 border-t border-[#EEEEEE]">
            <SilhouettePicker compact type={id as BodyType} value={silhouette} onChange={onSilhouette} />
          </div>
        </div>
      </div>
    </motion.div>
  );
}

/** 같은 몸의 옆·뒷모습 — 앞모습(bodyAsset.type)과 같은 크기·위치 (900×1200) */
const typeView = (id: SkeletonKey, view: 'side' | 'back') => `/new/body/type-${id}-${view}.webp`;

/** 세 타입을 같은 방향으로 맞춰 보는 순서 */
const VIEWS = [
  { key: 'front', label: 'FRONT' },
  { key: 'side', label: 'SIDE' },
  { key: 'back', label: 'BACK' },
] as const;
type ViewKey = (typeof VIEWS)[number]['key'];
const viewSrc = (id: SkeletonKey, v: ViewKey) => (v === 'front' ? bodyAsset.type(id) : typeView(id, v));

/**
 * 화면 맨 위 — 세 타입 사진 나란히.
 *  - 옆으로 넘기면(화살표 · 스와이프 · 점) 세 타입을 앞앞앞 → 옆옆옆 → 뒤뒤뒤 로 맞춰 비교한다.
 *  - 내 타입을 누르면 그 자리에서 그 카드가 넓어지며 앞 · 옆 · 뒤 3장이 펼쳐지고,
 *    나머지 두 카드는 좁아진다(누르면 그 타입으로 바뀜). 펼친 카드를 다시 누르면 원래대로.
 */
function SkeletonViewer({ selected, onPick }: { selected: string; onPick: (id: string) => void }) {
  const [open, setOpen] = useState<SkeletonKey | null>(null);
  const [view, setView] = useState(0);
  const [dragX, setDragX] = useState<number | null>(null);
  const [swiped, setSwiped] = useState(false);
  const go = (d: number) => { setOpen(null); setView((v) => Math.min(VIEWS.length - 1, Math.max(0, v + d))); };
  const cur = VIEWS[view];
  // 사진 높이 — 세 칸이 같은 너비일 때의 2:5 높이를 그대로 써서, 펼쳐도 묶음 높이가 변하지 않게
  const photoH = 'calc((min(100vw - 64px, 480px) - 28px) / 3 * 2.5)';
  const click = (id: SkeletonKey) => {
    if (swiped) return; // 스와이프로 넘긴 직후의 손 뗌은 누름으로 치지 않는다
    onPick(id);
    setOpen(open === id ? null : id);
  };
  const arrow = (dir: -1 | 1) => (
    <button
      type="button"
      onClick={() => go(dir)}
      aria-label={dir < 0 ? '이전 방향' : '다음 방향'}
      className={`absolute top-1/2 -translate-y-1/2 ${dir < 0 ? '-left-8 sm:-left-10' : '-right-8 sm:-right-10'} w-7 h-7 flex items-center justify-center text-[#999999] hover:text-[#111111]`}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
      </svg>
    </button>
  );
  return (
    <div className="relative mx-auto" style={{ maxWidth: 480 }}>
      <style>{'.skeleton-photo img { width: 100% !important; height: 100% !important; object-fit: cover; pointer-events: none; }'}</style>
      <div
        className="bg-[#F5F5F5] p-1.5 sm:p-2 select-none touch-pan-y"
        onPointerDown={(e) => { setDragX(e.clientX); setSwiped(false); }}
        onPointerUp={(e) => {
          if (dragX === null) return;
          const dx = e.clientX - dragX;
          if (Math.abs(dx) > 40) { go(dx < 0 ? 1 : -1); setSwiped(true); }
          setDragX(null);
        }}
        onPointerLeave={() => setDragX(null)}
      >
        <div className="flex gap-1.5 sm:gap-2">
          {SKELETON_ORDER.map((id) => {
            const b = SKELETON_BOARD[id];
            const picked = selected === id;
            const wide = open === id;
            const views = wide ? VIEWS : [cur];
            return (
              <div
                key={id}
                role="button"
                tabIndex={0}
                onClick={() => click(id)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); click(id); } }}
                aria-pressed={picked}
                aria-expanded={wide}
                className="min-w-0 cursor-pointer bg-white p-1.5 sm:p-2.5 flex flex-col transition-[flex-grow,opacity,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{
                  flexGrow: open ? (wide ? 3 : 0.55) : 1,
                  flexBasis: 0,
                  boxShadow: picked ? 'inset 0 0 0 1.5px #111111' : 'inset 0 0 0 1px #E3E3E3',
                  opacity: selected && !picked ? 0.7 : 1,
                }}
              >
                <div className="text-center pt-3.5 overflow-hidden whitespace-nowrap">
                  <span className="text-[15px] sm:text-[22px] leading-none font-light tracking-[0.02em]" style={{ color: b.accent }}>
                    {open && !wide ? b.name.slice(0, 1) : b.name}
                  </span>
                </div>
                <div className="mt-2 flex gap-1">
                  {views.map((v) => (
                    <motion.div
                      key={wide ? v.key : `one-${v.key}`}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.3 }}
                      className="flex-1 min-w-0 flex flex-col items-center"
                    >
                      <div className="skeleton-photo w-full flex items-center justify-center overflow-hidden" style={{ background: b.tint, height: photoH }}>
                        <AssetImage src={viewSrc(id, v.key)} alt={`${b.ko} 체형 ${v.label}`} width={300} height={400}>
                          {v.key === 'front' ? <Silhouette id={id} accent={b.accent} /> : null}
                        </AssetImage>
                      </div>
                      {wide && <span className="mt-1.5 text-[10px] tracking-[0.2em] text-[#999999]">{v.label}</span>}
                    </motion.div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        {/* 지금 보는 방향 — 점 세 개 (펼친 동안에도 보임, 누르면 접히며 그 방향으로) */}
        {(
          <div className="flex items-center justify-center gap-1.5 pt-2.5 pb-1">
            {VIEWS.map((v, i) => (
              <button
                key={v.key}
                type="button"
                onClick={() => { setOpen(null); setView(i); }}
                aria-label={v.label}
                aria-current={!open && i === view}
                className={`h-1.5 rounded-full transition-all ${!open && i === view ? 'w-4 bg-[#111111]' : 'w-1.5 bg-[#CCCCCC]'}`}
              />
            ))}
          </div>
        )}
      </div>
      {view > 0 && arrow(-1)}
      {view < VIEWS.length - 1 && arrow(1)}
    </div>
  );
}

/** 퍼스널 컬러 화면의 선택 버튼과 같은 모양 — 투명 바탕, 고르면 검은 테두리 + 체크 */
function PointPill({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      aria-pressed={on}
      className={`inline-flex items-center justify-center gap-1 min-h-[38px] px-3.5 rounded-full border text-[14px] transition-colors ${
        on
          ? 'bg-transparent border-[#111111] shadow-[inset_0_0_0_0.5px_#111111] text-[#111111] font-semibold'
          : 'bg-transparent border-[#D5D5D5] text-[#555555] hover:border-[#111111] hover:text-[#111111]'
      }`}
    >
      {on && <span aria-hidden>✓</span>}
      {label}
    </button>
  );
}

/**
 * 타입별 상반신 실루엣 (정면). 같은 틀에 어깨 · 허리 · 골반 선만 달리 그려 나란히 비교하게 한다.
 *   스트레이트 — 상체에 볼륨, 허리 굴곡이 적고 직선적
 *   웨이브     — 좁고 처진 어깨, 잘록한 허리, 골반 쪽 곡선
 *   내추럴     — 넓고 각진 어깨, 쇄골 · 관절이 드러나는 큰 프레임
 */
function Silhouette({ id, accent }: { id: SkeletonKey; accent: string }) {
  const body: Record<SkeletonKey, string> = {
    straight: 'M60 54 C52 54 50 58 50 62 L28 70 C22 72 20 78 20 86 L22 126 L30 126 L32 98 L34 150 L86 150 L88 98 L90 126 L98 126 L100 86 C100 78 98 72 92 70 L70 62 C70 58 68 54 60 54 Z',
    wave: 'M60 54 C53 54 52 58 52 63 L36 72 C30 75 29 80 30 88 L31 124 L37 124 L39 100 C41 110 43 118 40 128 C36 138 34 146 33 152 L87 152 C86 146 84 138 80 128 C77 118 79 110 81 100 L83 124 L89 124 L90 88 C91 80 90 75 84 72 L68 63 C68 58 67 54 60 54 Z',
    natural: 'M60 54 C52 54 50 58 50 63 L22 68 C16 69 14 74 14 82 L16 126 L24 126 L27 96 L31 150 L89 150 L93 96 L96 126 L104 126 L106 82 C106 74 104 69 98 68 L70 63 C70 58 68 54 60 54 Z',
  };
  return (
    <svg viewBox="0 0 120 160" className="w-[82%] h-[82%]" aria-hidden>
      {/* 기준선 — 어깨 · 허리 · 골반 높이 */}
      {[70, 104, 132].map((y) => (
        <line key={y} x1="6" x2="114" y1={y} y2={y} stroke="#111111" strokeOpacity="0.08" strokeDasharray="2 3" />
      ))}
      <path d={body[id]} fill={accent} fillOpacity="0.22" stroke="#111111" strokeWidth="1.2" strokeLinejoin="round" />
      <ellipse cx="60" cy="36" rx="13" ry="16" fill={accent} fillOpacity="0.22" stroke="#111111" strokeWidth="1.2" />
      <path d="M55 50 L55 56 M65 50 L65 56" stroke="#111111" strokeWidth="1.2" />
      {id === 'natural' && (
        <path d="M34 72 C44 76 52 74 58 72 M62 72 C68 74 76 76 86 72" fill="none" stroke="#111111" strokeWidth="1" strokeOpacity="0.7" />
      )}
      {id === 'straight' && (
        <path d="M44 84 C50 90 56 90 58 86 M62 86 C64 90 70 90 76 84" fill="none" stroke="#111111" strokeWidth="1" strokeOpacity="0.5" />
      )}
      {id === 'wave' && (
        <path d="M40 100 C46 104 52 106 60 106 C68 106 74 104 80 100" fill="none" stroke="#111111" strokeWidth="1" strokeOpacity="0.5" />
      )}
    </svg>
  );
}
