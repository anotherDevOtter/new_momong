import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { NavigationButtons } from './NavigationButtons';
import { BalanceCheck, SilhouettePicker, SilhouetteResultPreview } from '@/components/new/BodyTypeReport';
import { suggestType, type BalanceSel, type BodyType } from '@/components/new/bodyTypeData';
import { AssetImage, bodyAsset } from '@/components/new/bodyAssets';
import { SilhouetteShape } from '@/components/new/bodyTypeVisuals';
import { TYPE_GUIDE } from '@/components/new/bodyTypeGuide';
import { MALE_TYPE_GUIDE } from '@/components/new/bodyTypeGuideMale';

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
  /** 남자 고객 — 실루엣을 남자용(골격마다 2개)으로 */
  isMale?: boolean;
  /** 앞서 고른 값 — 뒤 화면에서 돌아오거나 저장된 상담을 다시 열 때 그 값에서 시작한다 */
  initial?: SkeletonData | null;
}

export function SkeletonImageAnalysis({ onBack, onNext, onChange, showChart = false, isMale = false, initial }: SkeletonImageAnalysisProps) {
  // 차트 화면은 타입 여러 개 · 타입마다 포인트 여러 개
  const [typeList, setTypeList] = useState<string[]>(initial?.types ?? (initial?.type ? [initial.type] : []));
  const [points, setPoints] = useState<Record<string, string[]>>(initial?.pointMap ?? {});
  const [balance, setBalance] = useState<BalanceSel>(initial?.balance ?? {});
  // 세부 실루엣은 대표 타입(처음 고른 타입)에 딸린다 — 대표가 바뀌면 다시 고른다
  const [silhouette, setSilhouette] = useState<{ of: string; id: string | null }>({ of: initial?.type ?? '', id: initial?.silhouette ?? null });
  const [tab, setTab] = useState<ChartTab>('type');
  // 골격 차트 화면에서는 밸런스 체크에서 가장 많이 고른 타입이 곧 골격 타입이다 (골격 타입 탭 사진은 설명용).
  // 동점이거나 아직 안 골랐으면 타입 없음.
  const balanceType = suggestType(balance) ?? '';
  const selectedType = showChart ? balanceType : (typeList[0] ?? '');
  const silhouetteId = silhouette.of === selectedType ? silhouette.id : null;
  // 골격 차트 화면은 밸런스 체크로 타입이 정해진 뒤, 실루엣 타입까지 골라야 다음으로 넘어간다
  const needsSilhouette = showChart && !!selectedType && !silhouetteId;
  const setSelectedType = (id: string) => setTypeList([id]);
  const togglePoint = (id: string, pt: string) => {
    if (!showChart && !typeList.includes(id)) setTypeList((prev) => [...prev, id]);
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
        ? { types: [selectedType], pointMap: { [selectedType]: points[selectedType] ?? [] }, balance, silhouette: silhouetteId }
        : {}),
    });
    // skeletonTypes 는 컴포넌트 내 상수라 deps 불필요
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedType, typeList, points, balance, silhouetteId]);

  return (
    <div className="min-h-screen bg-white px-8 pt-24 pb-40">
      <div className="max-w-3xl mx-auto">
        {/* 상단 타이틀 영역 */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8 }}
          className={`text-center space-y-3 ${showChart ? 'mb-6' : 'mb-12'}`}
        >
          <h2 className="text-2xl font-semibold text-[#111111] tracking-[-0.01em]">
            골격 이미지 분석
          </h2>
          <p className="text-sm text-[#999999]">
            {showChart ? '부위마다 가장 가까운 그림을 고르면 타입이 정리됩니다' : '얼굴 골격에 어울리는 이미지 타입을 분석합니다'}
          </p>
        </motion.div>

        {/* 위 탭 — 골격 타입 / 밸런스 체크 / 실루엣 타입. 한 번에 한 칸만 보인다 */}
        {showChart && (
          <div className="mx-auto mb-6 flex border-b border-[#E5E5E5]" style={{ maxWidth: 560 }} role="tablist">
            {CHART_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={tab === t.key}
                onClick={() => setTab(t.key)}
                className={`flex-1 -mb-px py-2.5 text-[13px] border-b ${
                  tab === t.key ? 'border-[#111111] text-[#111111] font-bold' : 'border-transparent text-[#999999]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {/* 골격 타입 — 세 타입 사진. 눌러서 내 골격(대표 타입) 하나를 고른다 */}
        {showChart && tab === 'type' && (
          <motion.div key="tab-type" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="mb-12">
            <SkeletonViewer isMale={isMale} />
          </motion.div>
        )}

        {/* 밸런스 체크 — 부위별 사진을 골라 타입을 확인한다 (Canva 골격 차트의 밸런스 분석) */}
        {showChart && tab === 'balance' && (
          <motion.div key="tab-balance" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="mb-12">
            <BalanceCheck value={balance} onChange={setBalance} male={isMale} />
          </motion.div>
        )}

        {/* 실루엣 타입 — 고른 타입 설명(특징 · 어울리는 헤어 · 키워드) 아래에 그 타입의 실루엣 */}
        {showChart && tab === 'silhouette' && (
          <motion.div key="tab-silhouette" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="mb-12 mx-auto" style={{ maxWidth: 560 }}>
            <SkeletonDetail isMale={isMale} type={selectedType} points={points} onPoint={togglePoint} />
            {SKELETON_ORDER.includes(selectedType as SkeletonKey) && (
              <div className="mt-6">
                <SilhouettePicker
                  compact
                  title="어울리는 실루엣"
                  shapeSize={317}
                  type={selectedType as BodyType}
                  value={silhouetteId}
                  onChange={(id) => setSilhouette({ of: selectedType, id })}
                  male={isMale}
                  itemsBelow
                />
                {/* 실루엣을 고르면 — 리포트와 같은 결과(셀럽 · 아이템 · 소재 · 핏 가이드) */}
                {silhouetteId && (
                  <motion.div key={silhouetteId} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
                    <SilhouetteResultPreview
                      data={{ type: selectedType as BodyType, others: [], balance, silhouette: silhouetteId, male: isMale }}
                    />
                  </motion.div>
                )}
              </div>
            )}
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
                      <div className={`w-5 h-5 flex-shrink-0 flex items-center justify-center border ${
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

        {/* 실루엣을 아직 안 골랐으면 — 다음이 왜 안 눌리는지 알려 주고, 누르면 실루엣 타입 탭으로 */}
        {needsSilhouette && (
          <p role="status" className="text-center text-[13px] text-[#777777] break-keep">
            {tab === 'silhouette' ? (
              '어울리는 실루엣을 하나 골라야 다음으로 넘어갈 수 있어요'
            ) : (
              <button
                type="button"
                onClick={() => {
                  setTab('silhouette');
                  window.scrollTo({ top: 0 });
                }}
                className="py-2 text-[#111111] underline underline-offset-4"
              >
                실루엣 타입을 골라야 다음으로 넘어갈 수 있어요
              </button>
            )}
          </p>
        )}

        {/* 하단 버튼 */}
        <NavigationButtons
          onBack={onBack}
          onNext={onNext}
          nextDisabled={!selectedType || needsSilhouette}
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

type ChartTab = 'type' | 'balance' | 'silhouette';
const CHART_TABS: { key: ChartTab; label: string }[] = [
  { key: 'type', label: '골격 타입' },
  { key: 'balance', label: '밸런스 체크' },
  { key: 'silhouette', label: '실루엣 타입' },
];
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

/**
 * 남자 카드 — 특징은 남자 골격진단 자료, 헤어·키워드는 남자 헤어 자료 두 곳(styleupjapan · beautystyle)이
 * 같이 말하는 것만 (docs/male-skeleton-sources.md).
 */
const MALE_SKELETON_BOARD: Record<SkeletonKey, { feature: string; hair: string; points: string[] }> = {
  straight: {
    feature: '몸 앞뒤로 두께가 있고 무게중심이 위 · 가슴판이 두껍고 근육이 탄탄 · 목이 짧은 편 · 허리 위치가 높음',
    hair: '짧은 머리 · 직선적인 커트 · 뿌리를 세운 센터파트 · 투블록',
    points: ['직선', '존재감', '깔끔함'],
  },
  wave: {
    feature: '몸 앞뒤 두께가 얇고 무게중심이 아래 · 가슴판이 얇고 쇄골이 가늘게 보임 · 목이 가늘고 긺 · 근육이 잘 안 붙고 부드러움',
    hair: '짧은~보통 기장 · 가는 모다발로 가볍게 · 부드러운 펌 · 앞쪽 볼륨',
    points: ['부드러움', '볼륨', '움직임'],
  },
  natural: {
    feature: '살보다 뼈·관절·힘줄의 프레임이 눈에 띔 · 어깨가 넓고 쇄골·어깨뼈가 큼 · 무릎뼈가 크고 손이 큼',
    hair: '미디엄~긴 기장 · 무심하게 흐트러진 질감 · 무게감 있는 움직임 · 펌으로 흐름',
    points: ['무심함', '러프', '무게감'],
  },
};

/** 실루엣 타입 탭 맨 위 — 고른 타입 하나만. 왼쪽 사진, 오른쪽 특징 · 어울리는 헤어 · 키워드 */
function SkeletonDetail({ type, points, onPoint, isMale = false }: {
  type: string; points: Record<string, string[]>; onPoint: (id: string, pt: string) => void;
  isMale?: boolean;
}) {
  if (!SKELETON_ORDER.includes(type as SkeletonKey)) {
    return (
      <div className="border border-[#E3E3E3] px-6 py-10 text-center text-[13px] text-[#999999]">
        밸런스 체크에서 부위마다 가장 가까운 사진을 골라 주세요. 가장 많이 고른 타입의 실루엣이 여기에 나와요
      </div>
    );
  }
  const id = type as SkeletonKey;
  const b = { ...SKELETON_BOARD[id], ...(isMale ? MALE_SKELETON_BOARD[id] : {}) };
  return (
    <motion.div
      key={id}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="bg-white border border-[#E3E3E3] flex items-center gap-4 sm:gap-6 p-3 sm:p-5"
    >
      {/* 왼쪽 — 사진 */}
      <div
        className="skeleton-photo flex-shrink-0 flex items-center justify-center overflow-hidden"
        style={{ background: b.tint, aspectRatio: '5 / 9', width: '34%' }}
      >
        <style>{'.skeleton-photo img { width: 100% !important; height: 100% !important; }'}</style>
        <AssetImage src={(isMale ? bodyAsset.male : bodyAsset).type(id)} alt={`${b.ko} 골격`} width={300} height={400}>
          <Silhouette id={id} accent={b.accent} />
        </AssetImage>
      </div>
      {/* 오른쪽 — 설명 */}
      <div className="flex-1 min-w-0 flex flex-col break-keep">
        <div className="flex items-baseline gap-2">
          <span className="text-[16px] sm:text-[19px] leading-none font-bold tracking-[0.16em] text-[#111111]">{b.name}</span>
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
      </div>
    </motion.div>
  );
}

/** 같은 몸의 옆·뒷모습 — 앞모습(bodyAsset.type)과 같은 크기·위치 (900×1200) */
const typeView = (id: SkeletonKey, view: 'side' | 'back') => `/new/body/type-${id}-${view}.webp`;

/** 앞 · 옆 · 뒤 — 돌려보기 순서 */
const VIEWS = [
  { key: 'front', label: '앞' },
  { key: 'side', label: '옆' },
  { key: 'back', label: '뒤' },
] as const;
type ViewKey = (typeof VIEWS)[number]['key'];
const viewSrc = (id: SkeletonKey, v: ViewKey, male = false) => {
  if (male) return v === 'front' ? bodyAsset.male.type(id) : v === 'side' ? bodyAsset.male.typeSide(id) : bodyAsset.male.typeBack(id);
  return v === 'front' ? bodyAsset.type(id) : typeView(id, v);
};

/**
 * 화면 맨 위 — 세 타입 사진 나란히.
 *  - '다 같이 돌려보기' 를 누르면 세 타입이 함께 앞 → 옆 → 뒤 로 돈다.
 *  - 설명용이라 눌러도 타입이 정해지지 않는다(타입은 밸런스 체크에서). 누르면 그 카드가 옆으로 펼쳐져 앞 · 옆 · 뒤 3장이 보인다.
 *    다시 누르면 제자리(세 장)로 돌아간다.
 */
function SkeletonViewer({ isMale = false }: { isMale?: boolean }) {
  const [open, setOpen] = useState<SkeletonKey | null>(null);
  const [view, setView] = useState(0);
  const [spin, setSpin] = useState(0); // 돌릴 때마다 사진을 새로 그려 회전 효과를 다시 낸다
  const turn = () => { setView((v) => (v + 1) % VIEWS.length); setSpin((n) => n + 1); };
  const click = (id: SkeletonKey) => {
    setOpen(open === id ? null : id);
  };
  const photoH = 'clamp(220px, 42vw, 360px)';
  return (
    <div className="mx-auto" style={{ maxWidth: 560 }}>
      <style>{'.skeleton-photo img { width: 100% !important; height: 100% !important; object-fit: cover; pointer-events: none; }'}</style>
      {/* 돌려보기 — 펼쳐 둔 동안은 한 타입만 보이니 쉰다 */}
      <div className={`flex items-center justify-center gap-2.5 mb-3.5 transition-opacity ${open ? 'opacity-30 pointer-events-none' : ''}`}>
        <button
          type="button"
          onClick={turn}
          className="rounded-full border border-[#111111] bg-white px-3.5 py-1.5 text-[12px] font-semibold text-[#111111]"
        >
          ↻ 다 같이 돌려보기
        </button>
        <span className="text-[11px] tracking-[0.05em] text-[#BBBBBB]">
          {VIEWS.map((v, i) => (
            <span key={v.key}>
              {i > 0 && ' · '}
              <b className={i === view ? 'font-bold text-[#111111]' : 'font-normal'}>{v.label}</b>
            </span>
          ))}
        </span>
      </div>

      <div className={`flex transition-[gap] duration-500 ${open ? 'gap-0' : 'gap-2'}`}>
        {SKELETON_ORDER.map((id) => {
          const b = SKELETON_BOARD[id];
          const wide = open === id;
          const hidden = open !== null && !wide;
          const views = wide ? VIEWS : [VIEWS[view]];
          return (
            <div
              key={id}
              role="button"
              tabIndex={hidden ? -1 : 0}
              onClick={() => click(id)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); click(id); } }}
              aria-expanded={wide}
              className={`min-w-0 cursor-pointer select-none overflow-hidden rounded-[10px] bg-white text-center transition-[flex-grow,opacity,padding,border-width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                hidden ? 'opacity-0 p-0 border-0' : 'px-1 py-1.5 border border-[#E5E5E5]'
              }`}
              style={{ flexGrow: hidden ? 0 : 1, flexBasis: 0 }}
            >
              <div className="whitespace-nowrap text-[11px] font-bold tracking-[0.16em] text-[#111111]">{b.name}</div>
              <div className="mt-1 flex" style={{ perspective: 800 }}>
                {views.map((v) => (
                  <motion.div
                    key={wide ? `wide-${v.key}` : `one-${v.key}-${spin}`}
                    initial={wide ? { opacity: 0 } : { opacity: 0.2, rotateY: 75 }}
                    animate={{ opacity: 1, rotateY: 0 }}
                    transition={{ duration: wide ? 0.45 : 0.35, delay: wide ? 0.15 : 0 }}
                    className="flex-1 min-w-0 flex flex-col items-center"
                  >
                    <div className="skeleton-photo w-full overflow-hidden" style={{ height: photoH }}>
                      <AssetImage src={viewSrc(id, v.key, isMale)} alt={`${b.ko} 골격 ${v.label}`} width={300} height={400}>
                        {v.key === 'front' ? <Silhouette id={id} accent={b.accent} /> : null}
                      </AssetImage>
                    </div>
                    {wide && <span className="mt-0.5 text-[10px] text-[#999999]">{v.label}</span>}
                  </motion.div>
                ))}
              </div>
              <p className="mt-0.5 text-[10px] text-[#777777]">{b.ko}</p>
            </div>
          );
        })}
      </div>
      {/* 펼친 골격의 실루엣 형태 — 앞·옆·뒤 아래에 그 타입이 가질 수 있는 실루엣들 */}
      {open && (
        <motion.div key={`sil-${open}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.2 }} className="mt-4">
          <p className="text-[11px] tracking-[0.14em] text-[#999999] mb-1.5">실루엣 형태</p>
          <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${(isMale ? MALE_TYPE_GUIDE : TYPE_GUIDE)[open].silhouettes.length}, 1fr)` }}>
            {(isMale ? MALE_TYPE_GUIDE : TYPE_GUIDE)[open].silhouettes.map((sh) => (
              <div key={sh.id} className="flex flex-col items-center gap-1.5 pt-1.5 pb-2 px-1 border border-[#E5E5E5]">
                <SilhouetteShape id={sh.id} size={317} male={isMale} />
                <span className="text-[13px] font-semibold text-[#111111]">{sh.label}</span>
                <span className="text-[11px] -mt-1 text-[#888888] text-center break-keep">{sh.shape}</span>
              </div>
            ))}
          </div>
        </motion.div>
      )}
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
          ? 'bg-transparent border-[#111111] text-[#111111] font-semibold'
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
