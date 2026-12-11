// ─────────────────────────────────────────────────────────────────────────
// 체형(골격) 진단 — 2WAY·3WAY 공용 데이터
//
// 출처: Canva '골격이미지 분석 차트' (2026-12). 시안은 3열 표를 한 장에 다 보여주는
// 구조였는데, 앱에서는 '부위 체크 → 타입 판정 → 그 타입의 결과만' 으로 풀었다.
//   - 밸런스 6부위가 진단 입력이다. 부위마다 고른 열이 곧 스트레이트/웨이브/내추럴 한 표.
//   - 가장 표가 많은 타입을 추천하고, 디자이너가 최종 확정한다.
//   - 핏 가이드·스타일링 포인트는 확정한 타입 것만 보여준다.
//
// 시안 각 줄의 1·2·3번째 값이 각각 스트레이트·웨이브·내추럴 열이다.
// ─────────────────────────────────────────────────────────────────────────

export type BodyType = 'straight' | 'wave' | 'natural';
export const BODY_TYPES: BodyType[] = ['straight', 'wave', 'natural'];

export const BODY_TYPE_INFO: Record<BodyType, {
  en: string;
  ko: string;
  /** 한 줄 요약 — 리포트 상단 문장 */
  summary: string;
  keywords: string[];
  fabrics: string[];
}> = {
  straight: {
    en: 'STRAIGHT',
    ko: '스트레이트',
    summary: '상체에 입체감이 있고 탄탄한 직선형. 군더더기 없는 심플한 핏이 가장 세련돼 보입니다.',
    keywords: ['탄탄한', '직선적', '심플한', '볼륨감 있는', '세련된'],
    fabrics: ['캐시미어', '울', '면'],
  },
  wave: {
    en: 'WAVE',
    ko: '웨이브',
    summary: '부드러운 곡선과 가벼운 뼈대. 허리선을 살린 여리여리한 실루엣이 가장 잘 어울립니다.',
    keywords: ['유연한', '곡선미', '여리여리한', '러블리한', '부드러운'],
    fabrics: ['트위드', '폴리'],
  },
  natural: {
    en: 'NATURAL',
    ko: '내추럴',
    summary: '골격이 넓고 길이감이 있는 프레임. 힘을 뺀 루즈한 핏과 자연스러운 소재가 잘 받습니다.',
    keywords: ['자유로운', '거친 듯 부드러운', '내추럴 무드', '편안한', '와일드한'],
    fabrics: ['데님', '골덴', '린넨'],
  },
};

// ── 밸런스 분석 (진단 입력) ─────────────────────────────────────────────

/** shoulder 는 예전 상담 기록용으로만 남긴다 (체크 목록에서는 neck 으로 바뀜) */
export type BalanceKey = 'neck' | 'shoulder' | 'pelvis' | 'chest' | 'leg' | 'waist' | 'center' | 'hand';

export const BALANCE_ITEMS: { key: BalanceKey; label: string; options: Record<BodyType, string> }[] = [
  { key: 'neck',     label: '목',     options: { straight: '다소 짧음',     wave: '길고 가는 편',    natural: '길다' } },
  { key: 'chest',    label: '가슴',   options: { straight: '위, 입체적',    wave: '아래, 평평함',    natural: '중간, 평평함' } },
  { key: 'waist',    label: '허리',   options: { straight: '짧음',          wave: '긺',              natural: '보통' } },
  { key: 'pelvis',   label: '골반/엉덩이', options: { straight: '직선형, 위', wave: '둥근형, 아래',    natural: '직선형, 뼈 돌출' } },
  { key: 'leg',      label: '다리',   options: { straight: '곧고 탄탄',     wave: '가늘고 부드러움', natural: '길고 단단함' } },
  { key: 'center',   label: '몸 중심', options: { straight: '몸통(상체)',   wave: '골반~허리',       natural: '전신' } },
];

/**
 * 남자 밸런스 체크 — 남자 골격진단 자료에 적힌 것만 (docs/male-skeleton-sources.md).
 * 여자의 '몸 중심' 줄은 내추럴 무게중심을 적은 남자 자료가 없어 빼고, 어깨·손목을 넣었다.
 * pelvis 칸은 남자에선 '허리·엉덩이'(옆모습)다.
 */
export const MALE_BALANCE_ITEMS: { key: BalanceKey; label: string; options: Record<BodyType, string> }[] = [
  { key: 'neck',     label: '목',          options: { straight: '굵고 짧은 편',         wave: '가늘고 긺',         natural: '힘줄이 보임' } },
  { key: 'shoulder', label: '어깨',        options: { straight: '둥글고 입체적',        wave: '완만하고 얇음',     natural: '각지고 뼈감이 강함' } },
  { key: 'chest',    label: '가슴·쇄골',   options: { straight: '두껍고 쇄골 안 보임',  wave: '얇고 쇄골 가늘게',  natural: '쇄골·어깨뼈 뚜렷' } },
  { key: 'pelvis',   label: '허리·엉덩이', options: { straight: '허리 높고 입체적',     wave: '허리 낮고 완만',    natural: '골반 두껍고 평평' } },
  { key: 'hand',     label: '손·손목',     options: { straight: '작고 두툼',            wave: '얇고 손목 가늚',    natural: '크고 마디 뚜렷' } },
  { key: 'leg',      label: '다리·무릎',   options: { straight: '허벅지 탄탄, 무릎 작음', wave: '허벅지 가는 편',  natural: '무릎뼈 크고 뚜렷' } },
];

export const balanceItemsOf = (male = false) => (male ? MALE_BALANCE_ITEMS : BALANCE_ITEMS);

export type BalanceSel = Partial<Record<BalanceKey, BodyType>>;

// ── 핏 가이드 (결과) ───────────────────────────────────────────────────

export const FIT_GUIDE: { key: string; label: string; options: Record<BodyType, string[]> }[] = [
  { key: 'flow',    label: '핏 흐름',     options: { straight: ['직선', '탄탄'],              wave: ['곡선', '부드러움'],                  natural: ['루즈', '자연스러움'] } },
  { key: 'neck',    label: '넥라인',      options: { straight: ['브이', '유'],                wave: ['라운드', '오프숄더'],                natural: ['스퀘어', '보트'] } },
  { key: 'top',     label: '상의',        options: { straight: ['직각 어깨', '베이직 핏'],    wave: ['허리 강조', '곡선 흐름', '미니멀 핏'], natural: ['오버핏', '드롭숄더', '레이어드'] } },
  { key: 'sleeve',  label: '소매',        options: { straight: ['기본핏 소매', '짧은 소매'],  wave: ['퍼프 소매', '볼륨 소매'],            natural: ['박시한 소매', '롤업'] } },
  { key: 'bottom',  label: '하의',        options: { straight: ['일자', '심플 슬랙스', '미디스커트'], wave: ['하이웨스트', '플레어스커트', 'A라인 스커트', '부츠컷'], natural: ['와이드팬츠', '루즈 데님', '버뮤다팬츠'] } },
  { key: 'dress',   label: '원피스',      options: { straight: ['심플 스트레이트', '미디 원피스'], wave: ['허리라인 강조', '플레어 원피스'],  natural: ['루즈핏 셔츠원피스', '와이드 드레스'] } },
];

// ── 스타일링 포인트 (결과) ──────────────────────────────────────────────

export const STYLING: Record<BodyType, { emphasize: string[]; avoid: string[]; mood: string[] }> = {
  straight: {
    emphasize: ['쇄골', '다리 길이', '몸통', '직선미', '가슴 볼륨'],
    avoid: ['과한 장식', '볼륨 부풀리기', '허리 과다 강조', '레이어드 과다', '부드러운 곡선형 핏'],
    mood: ['모던시크', '클린핏', '미니멀 무드', '올드머니'],
  },
  wave: {
    emphasize: ['어깨라인', '허리라인', '팔목', '부드러운 곡선', '엉덩이라인'],
    avoid: ['무거운 소재', '박시핏', '투박한 핏', '두꺼운 레이어링', '딱딱한 직선 실루엣'],
    mood: ['여리여리', '러블리', '페미닌 무드'],
  },
  natural: {
    emphasize: ['팔 길이', '다리 길이', '넓은 뼈대', '전체 균형'],
    avoid: ['핏 조이는 옷', '딱 붙는 슬림핏', '얇고 흐느적거리는 소재'],
    mood: ['꾸안꾸', '내추럴핏', '와이드 무드', '빈티지', '자유로운'],
  },
};

// ── 저장 형태 ─────────────────────────────────────────────────────────

/**
 * 리포트가 그리는 체형 값. 상담 저장의 consultData.skeleton(SkeletonData)에서 만든다.
 *   type   — 대표 타입 (골격 차트에서 처음 고른 것)
 *   others — 함께 고른 타입 (골격 차트는 여러 개를 고를 수 있다)
 *   balance — 밸런스 체크 (없을 수 있다)
 */
export interface BodyTypeData {
  type: BodyType;
  others: BodyType[];
  balance: BalanceSel;
  /** 세부 실루엣 (S·M·O / I·A·Q / T·Y·W). 대표 타입 기준 */
  silhouette: string | null;
  /** 남자 고객 — 남자용 문구·아이템으로 보여준다 */
  male?: boolean;
}

/** 부위별 표를 세어 타입별 점수로. */
export function tally(balance: BalanceSel): Record<BodyType, number> {
  const t: Record<BodyType, number> = { straight: 0, wave: 0, natural: 0 };
  for (const v of Object.values(balance)) if (v) t[v] += 1;
  return t;
}

/** 가장 표가 많은 타입. 동점이면 null. */
export function suggestType(balance: BalanceSel): BodyType | null {
  const t = tally(balance);
  const max = Math.max(...Object.values(t));
  if (max === 0) return null;
  const top = BODY_TYPES.filter((k) => t[k] === max);
  return top.length === 1 ? top[0] : null;
}

function isBodyType(v: unknown): v is BodyType {
  return typeof v === 'string' && (BODY_TYPES as string[]).includes(v);
}

/** 저장된 골격 값(SkeletonData) → 리포트용. 타입이 없으면 null. */
export function bodyTypeOf(skeleton: unknown): BodyTypeData | null {
  const o = skeleton as { type?: unknown; types?: unknown[]; balance?: BalanceSel; silhouette?: unknown } | null | undefined;
  if (!o || typeof o !== 'object') return null;
  const list = (Array.isArray(o.types) ? o.types : [o.type]).filter(isBodyType);
  const type = isBodyType(o.type) ? o.type : list[0];
  if (!type) return null;
  return {
    type,
    others: list.filter((t) => t !== type),
    balance: o.balance && typeof o.balance === 'object' ? o.balance : {},
    silhouette: typeof o.silhouette === 'string' ? o.silhouette : null,
  };
}
