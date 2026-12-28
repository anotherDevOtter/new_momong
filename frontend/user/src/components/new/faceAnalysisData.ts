// Shared face analysis data used by AIFaceFeature and AIFaceResultDerived

export interface MItem {
  id: string; num: number; title: string;
  l: string; r: string; defaultPos: number;
  vType: string; defaultValue: string; desc: string;
  tags: string[];
  breakdown: { label: string; pct: number }[];
}

export const FORM: MItem[] = [
  { id: 'faceline',  num:  1, title: '페이스라인',   l: '둥근',    r: '각진',         defaultPos: 0.68, vType: 'Cool',    defaultValue: '각진 편',  tags: ['#세련된', '#도시적인', '#지적인', '#성숙한'], desc: '세련되고 도시적이며 성숙한 인상을 줍니다.', breakdown: [{ label: 'Cool', pct: 44 }, { label: 'Neutral', pct: 34 }, { label: 'Warm', pct: 22 }] },
  { id: 'cheek',     num:  2, title: '광대 발달',    l: '미발달',  r: '발달',         defaultPos: 0.55, vType: 'Neutral', defaultValue: '표준',     tags: ['#자연스러운', '#균형잡힌'], desc: '광대 발달이 균형 잡힌 범위로 자연스러운 인상을 만듭니다.', breakdown: [{ label: 'Neutral', pct: 48 }, { label: 'Cool', pct: 30 }, { label: 'Warm', pct: 22 }] },
  { id: 'browshape', num:  3, title: '눈썹 형태',    l: '둥근',    r: '각진',       defaultPos: 0.70, vType: 'Cool',    defaultValue: '각진형',   tags: ['#선명한', '#각진', '#정돈된'], desc: '눈썹 산에 각이 있어 이목구비를 선명하게 정돈해 줍니다.', breakdown: [{ label: 'Cool', pct: 46 }, { label: 'Neutral', pct: 32 }, { label: 'Warm', pct: 22 }] },
  { id: 'browdir',   num:  4, title: '눈썹 방향',    l: '내려간',  r: '올라간',       defaultPos: 0.72, vType: 'Cool',    defaultValue: '+8°',      tags: ['#또렷한', '#상승감', '#시크한'], desc: '눈썹 꼬리가 위로 올라가 또렷하고 상승감 있는 인상을 줍니다.', breakdown: [{ label: 'Cool', pct: 52 }, { label: 'Neutral', pct: 28 }, { label: 'Warm', pct: 20 }] },
  { id: 'eyeshape',  num:  5, title: '눈 형태',      l: '둥근 눈', r: '가로로 긴 눈', defaultPos: 0.74, vType: 'Cool',    defaultValue: '28.6mm',   tags: ['#시원한', '#세련된', '#강한'], desc: '눈이 가로로 길어 시원하고 세련된 인상을 줍니다.', breakdown: [{ label: 'Cool', pct: 50 }, { label: 'Neutral', pct: 30 }, { label: 'Warm', pct: 20 }] },
  { id: 'eyetail',   num:  6, title: '눈꼬리',       l: '내려간',  r: '올라간',       defaultPos: 0.74, vType: 'Cool',    defaultValue: '+6.2°',    tags: ['#시크한', '#또렷한', '#상승감'], desc: '눈꼬리가 올라가 시크하고 또렷한 인상을 줍니다.', breakdown: [{ label: 'Cool', pct: 54 }, { label: 'Neutral', pct: 26 }, { label: 'Warm', pct: 20 }] },
  { id: 'eyefront',  num:  7, title: '눈 앞머리',    l: '부드러운',r: '날카로운',     defaultPos: 0.70, vType: 'Cool',    defaultValue: '날카로운', tags: ['#선명한', '#날카로운'], desc: '눈 앞머리 각이 날카로워 인상의 시작점을 선명하게 만듭니다.', breakdown: [{ label: 'Cool', pct: 45 }, { label: 'Neutral', pct: 35 }, { label: 'Warm', pct: 20 }] },
  { id: 'nosewidth', num:  8, title: '코 너비',      l: '넓다',    r: '좁다',         defaultPos: 0.50, vType: 'Neutral', defaultValue: '표준',     tags: ['#자연스러운', '#균형'], desc: '콧볼 너비가 표준 범위로 인상을 중립적으로 유지합니다.', breakdown: [{ label: 'Neutral', pct: 50 }, { label: 'Cool', pct: 28 }, { label: 'Warm', pct: 22 }] },
  { id: 'nosehigh',  num:  9, title: '코 높이',      l: '낮음',    r: '높음',         defaultPos: 0.66, vType: 'Cool',    defaultValue: '높은 편',  tags: ['#입체적', '#세련된', '#또렷한'], desc: '콧대가 높아 얼굴 중앙에 입체감과 세련된 인상을 더합니다.', breakdown: [{ label: 'Cool', pct: 46 }, { label: 'Neutral', pct: 32 }, { label: 'Warm', pct: 22 }] },
  { id: 'lips',      num: 10, title: '입술 두께',    l: '도톰',    r: '얇음',         defaultPos: 0.72, vType: 'Cool',    defaultValue: '얇음',     tags: ['#절제된', '#정돈된', '#차분한'], desc: '입술 두께가 얇아 절제되고 정돈된 인상을 줍니다.', breakdown: [{ label: 'Cool', pct: 44 }, { label: 'Neutral', pct: 36 }, { label: 'Warm', pct: 20 }] },
];

export const PROP: MItem[] = [
  { id: 'facelen',    num:  1, title: '얼굴 길이',       l: '가로비율',   r: '세로비율',              defaultPos: 0.46, vType: 'Neutral', defaultValue: '비율 1.42',   tags: ['#균형', '#자연스러운'], desc: '세로/가로 비율이 표준 범위로 전체 실루엣의 기준선을 형성합니다.', breakdown: [{ label: 'Neutral', pct: 50 }, { label: 'Soft', pct: 28 }, { label: 'Hard', pct: 22 }] },
  { id: 'thirds',     num:  2, title: '상중하안부 비율',  l: '상↑',        r: '하↑',             defaultPos: 0.54, vType: 'Neutral', defaultValue: '1:0.98:1.04', tags: ['#균형', '#안정적'], desc: '이마·중안부·하안부 세 구간의 균형이 고른 편입니다.', breakdown: [{ label: 'Neutral', pct: 55 }, { label: 'Soft', pct: 25 }, { label: 'Hard', pct: 20 }] },
  { id: 'broweye',    num:  3, title: '눈썹~눈 거리',    l: '멀다',       r: '가까움',          defaultPos: 0.55, vType: 'Neutral', defaultValue: '표준',        tags: ['#자연스러운'], desc: '눈썹과 눈 사이 간격이 표준으로 눈매의 인상 강도를 중립적으로 유지합니다.', breakdown: [{ label: 'Neutral', pct: 52 }, { label: 'Soft', pct: 26 }, { label: 'Hard', pct: 22 }] },
  { id: 'eyelid',     num:  4, title: '쌍꺼풀',          l: '무쌍', r: '인아웃 · 아웃라인', defaultPos: 0.70, vType: 'Hard',    defaultValue: '인아웃',      tags: ['#선명한', '#또렷한', '#강한'], desc: '쌍꺼풀 라인이 비교적 선명해 눈매의 존재감을 높이는 Hard 성향입니다.', breakdown: [{ label: 'Hard', pct: 48 }, { label: 'Neutral', pct: 32 }, { label: 'Soft', pct: 20 }] },
  { id: 'intereye',   num:  5, title: '눈 사이 거리',    l: '넓다',       r: '좁다',            defaultPos: 0.36, vType: 'Soft',    defaultValue: '34.1mm',      tags: ['#부드러운', '#편안한', '#친근한'], desc: '두 눈 사이가 넓어 부드럽고 편안한 인상을 만듭니다.', breakdown: [{ label: 'Soft', pct: 48 }, { label: 'Neutral', pct: 30 }, { label: 'Hard', pct: 22 }] },
  { id: 'eyeouter',   num:  6, title: '눈 바깥 여백',    l: '넓음',       r: '좁음',            defaultPos: 0.50, vType: 'Neutral', defaultValue: '표준',        tags: ['#균형', '#안정적'], desc: '눈꼬리에서 얼굴 외곽선까지 여백이 표준 범위로 눈매와 윤곽의 균형을 유지합니다.', breakdown: [{ label: 'Neutral', pct: 50 }, { label: 'Soft', pct: 28 }, { label: 'Hard', pct: 22 }] },
  { id: 'noselen',    num:  7, title: '코 길이',          l: '짧음',       r: '김',              defaultPos: 0.52, vType: 'Neutral', defaultValue: '표준',        tags: ['#균형', '#자연스러운'], desc: '미간에서 코끝까지의 세로 길이가 표준 범위로 중안부 비율의 기준선을 잡아 줍니다.', breakdown: [{ label: 'Neutral', pct: 52 }, { label: 'Soft', pct: 26 }, { label: 'Hard', pct: 22 }] },
  { id: 'philtrum',   num:  8, title: '인중 길이',        l: '짧음',       r: '김',              defaultPos: 0.48, vType: 'Neutral', defaultValue: '표준',        tags: ['#자연스러운'], desc: '코 밑에서 윗입술까지 인중 길이가 표준입니다.', breakdown: [{ label: 'Neutral', pct: 55 }, { label: 'Soft', pct: 25 }, { label: 'Hard', pct: 20 }] },
  { id: 'mouthwidth', num:  9, title: '입 폭',            l: '작음',       r: '큼',              defaultPos: 0.46, vType: 'Neutral', defaultValue: '표준',        tags: ['#균형'], desc: '입의 가로 폭이 표준 범위입니다.', breakdown: [{ label: 'Neutral', pct: 52 }, { label: 'Soft', pct: 26 }, { label: 'Hard', pct: 22 }] },
  { id: 'chinlen',    num: 10, title: '턱 길이',          l: '짧음',       r: '김',              defaultPos: 0.66, vType: 'Hard',    defaultValue: '긴 편',       tags: ['#강한', '#또렷한', '#입체적'], desc: '턱 길이가 긴 편으로 골격의 존재감이 드러나는 입체적인 인상을 줍니다.', breakdown: [{ label: 'Hard', pct: 46 }, { label: 'Neutral', pct: 32 }, { label: 'Soft', pct: 22 }] },
];

interface SideText { desc: string; tags: string[] }

/**
 * 항목별 양쪽 문구. MItem.desc/tags 는 한쪽 성향만 적혀 있어서, 반대쪽(예: 둥근 페이스라인)인데도
 * '세련되고 도시적' 같은 각진 쪽 설명이 나왔다. 진단(l/r)과 설명이 어긋나지 않도록 쪽별로 둔다.
 * L = l 쪽(pos < 0.5), R = r 쪽(pos ≥ 0.5)
 */
const SIDE_TEXT: Record<string, { L: SideText; R: SideText }> = {
  faceline:   { L: { desc: '윤곽이 둥글어 부드럽고 친근하며 어려 보이는 인상을 줍니다.', tags: ['#부드러운', '#친근한', '#동안의'] },
                R: { desc: '세련되고 도시적이며 성숙한 인상을 줍니다.', tags: ['#세련된', '#도시적인', '#지적인'] } },
  cheek:      { L: { desc: '광대가 도드라지지 않아 부드럽고 편안한 인상을 줍니다.', tags: ['#부드러운', '#편안한'] },
                R: { desc: '광대가 발달해 입체적이고 또렷한 인상을 줍니다.', tags: ['#입체적', '#또렷한', '#강한'] } },
  browshape:  { L: { desc: '눈썹이 둥글게 이어져 부드럽고 온화한 인상을 줍니다.', tags: ['#부드러운', '#온화한', '#편안한'] },
                R: { desc: '눈썹 산에 각이 있어 이목구비를 선명하게 정돈해 줍니다.', tags: ['#선명한', '#각진', '#정돈된'] } },
  browdir:    { L: { desc: '눈썹 꼬리가 아래로 내려가 온화하고 순한 인상을 줍니다.', tags: ['#온화한', '#순한', '#친근한'] },
                R: { desc: '눈썹 꼬리가 위로 올라가 또렷하고 상승감 있는 인상을 줍니다.', tags: ['#또렷한', '#상승감', '#시크한'] } },
  eyeshape:   { L: { desc: '눈이 둥글어 귀엽고 부드러운 인상을 줍니다.', tags: ['#귀여운', '#부드러운', '#순한'] },
                R: { desc: '눈이 가로로 길어 시원하고 세련된 인상을 줍니다.', tags: ['#시원한', '#세련된', '#강한'] } },
  eyetail:    { L: { desc: '눈꼬리가 내려가 순하고 다정한 인상을 줍니다.', tags: ['#순한', '#다정한', '#편안한'] },
                R: { desc: '눈꼬리가 올라가 시크하고 또렷한 인상을 줍니다.', tags: ['#시크한', '#또렷한', '#상승감'] } },
  eyefront:   { L: { desc: '눈 앞머리가 부드럽게 이어져 온화한 인상을 만듭니다.', tags: ['#부드러운', '#온화한'] },
                R: { desc: '눈 앞머리 각이 날카로워 인상의 시작점을 선명하게 만듭니다.', tags: ['#선명한', '#날카로운'] } },
  nosewidth:  { L: { desc: '콧볼이 넓은 편으로 부드럽고 친근한 인상을 줍니다.', tags: ['#친근한', '#부드러운'] },
                R: { desc: '콧볼이 좁아 날렵하고 세련된 인상을 줍니다.', tags: ['#날렵한', '#세련된'] } },
  nosehigh:   { L: { desc: '콧대가 낮아 평면적이고 편안한 인상을 줍니다.', tags: ['#편안한', '#부드러운', '#친근한'] },
                R: { desc: '콧대가 높아 얼굴 중앙에 입체감과 세련된 인상을 더합니다.', tags: ['#입체적', '#세련된', '#또렷한'] } },
  lips:       { L: { desc: '입술이 도톰해 부드럽고 풍성한 인상을 줍니다.', tags: ['#부드러운', '#풍성한', '#친근한'] },
                R: { desc: '입술 두께가 얇아 절제되고 정돈된 인상을 줍니다.', tags: ['#절제된', '#정돈된', '#차분한'] } },
  facelen:    { L: { desc: '얼굴이 가로로 넓은 비율로 부드럽고 친근한 실루엣을 만듭니다.', tags: ['#부드러운', '#친근한'] },
                R: { desc: '얼굴이 세로로 길어 갸름하고 성숙한 실루엣을 만듭니다.', tags: ['#갸름한', '#성숙한'] } },
  thirds:     { L: { desc: '상안부가 길어 이마가 시원하고 어려 보이는 인상을 줍니다.', tags: ['#시원한', '#어려보이는'] },
                R: { desc: '하안부가 길어 성숙하고 안정감 있는 인상을 줍니다.', tags: ['#성숙한', '#안정적'] } },
  broweye:    { L: { desc: '눈썹과 눈 사이가 멀어 여유롭고 부드러운 인상을 줍니다.', tags: ['#여유로운', '#부드러운'] },
                R: { desc: '눈썹과 눈이 가까워 눈매가 깊고 또렷한 인상을 줍니다.', tags: ['#깊은', '#또렷한'] } },
  eyelid:     { L: { desc: '쌍꺼풀 라인이 드러나지 않아 차분하고 부드러운 눈매를 만듭니다.', tags: ['#차분한', '#부드러운', '#은은한'] },
                R: { desc: '쌍꺼풀 라인이 비교적 선명해 눈매의 존재감을 높이는 Hard 성향입니다.', tags: ['#선명한', '#또렷한', '#강한'] } },
  intereye:   { L: { desc: '두 눈 사이가 넓어 부드럽고 편안한 인상을 만듭니다.', tags: ['#부드러운', '#편안한', '#친근한'] },
                R: { desc: '두 눈 사이가 좁아 또렷하고 집중된 인상을 줍니다.', tags: ['#또렷한', '#집중된'] } },
  eyeouter:   { L: { desc: '눈 바깥 여백이 넓어 여유롭고 편안한 인상을 줍니다.', tags: ['#여유로운', '#편안한'] },
                R: { desc: '눈 바깥 여백이 좁아 눈매가 꽉 차고 또렷한 인상을 줍니다.', tags: ['#또렷한', '#집중된'] } },
  noselen:    { L: { desc: '코가 짧아 앳되고 귀여운 인상을 줍니다.', tags: ['#앳된', '#귀여운'] },
                R: { desc: '코가 길어 성숙하고 또렷한 인상을 줍니다.', tags: ['#성숙한', '#또렷한'] } },
  philtrum:   { L: { desc: '인중이 짧아 어려 보이고 귀여운 인상을 줍니다.', tags: ['#어려보이는', '#귀여운'] },
                R: { desc: '인중이 길어 차분하고 성숙한 인상을 줍니다.', tags: ['#차분한', '#성숙한'] } },
  mouthwidth: { L: { desc: '입이 작아 앙증맞고 단정한 인상을 줍니다.', tags: ['#앙증맞은', '#단정한'] },
                R: { desc: '입이 커서 시원하고 존재감 있는 인상을 줍니다.', tags: ['#시원한', '#존재감'] } },
  chinlen:    { L: { desc: '턱이 짧아 앳되고 부드러운 인상을 줍니다.', tags: ['#앳된', '#부드러운'] },
                R: { desc: '턱 길이가 긴 편으로 골격의 존재감이 드러나는 입체적인 인상을 줍니다.', tags: ['#강한', '#또렷한', '#입체적'] } },
};

/** 진단에 쓰인 쪽(pos < 0.5 → l, 아니면 r)에 맞는 설명·태그. 균형 구간이면 항목 기본 문구. */
export function sideText(item: MItem, pos: number): SideText {
  if (pos >= 0.33 && pos < 0.67) return { desc: item.desc, tags: item.tags };
  const t = SIDE_TEXT[item.id];
  if (!t) return { desc: item.desc, tags: item.tags };
  return pos < 0.5 ? t.L : t.R;
}

// 영문·숫자 라벨 글꼴. 예전 값(JetBrains Mono)은 불러온 적이 없어 윈도우에서 굴림체로 깨져 보였다 (2026-12-28)
export const MONO = "'Pretendard','Pretendard Variable',-apple-system,BlinkMacSystemFont,sans-serif";

// 3×3 image type map
export const IMAP = [
  [
    { en: 'CUTE',     ko: '귀여운',   kw: ['사랑스러운', '귀여운', '순진한'],   desc: '사랑스럽고 순수한 인상 — 밝고 생기있는 에너지가 느껴지는 이미지' },
    { en: 'PURE',     ko: '청초한',   kw: ['맑은', '청초한', '청순한'],         desc: '맑고 청순한 인상 — 깨끗하고 투명한 분위기를 주는 이미지' },
    { en: 'FRESH',    ko: '프레시한', kw: ['산뜻한', '시원한', '깨끗한'],       desc: '시원하고 산뜻한 인상 — 깨끗하고 경쾌한 느낌을 주는 이미지' },
  ],
  [
    { en: 'CASUAL',   ko: '캐주얼',   kw: ['발랄한', '활동적인', '생기있는'],   desc: '발랄하고 친근한 인상 — 자연스럽고 활동적인 느낌의 이미지' },
    { en: 'NATURAL',  ko: '내추럴',   kw: ['수수한', '자연스러운', '단아한'],   desc: '수수하고 자연스러운 인상 — 편안하고 단아한 분위기를 주는 이미지' },
    { en: 'CHIC',     ko: '시크한',   kw: ['샤프한', '시크한', '세련된'],       desc: '시크하고 세련된 인상 — 완성도 높고 스타일리시하게 느껴지는 이미지' },
  ],
  [
    { en: 'FEMININE', ko: '페미닌',   kw: ['화려한', '여성스러운', '부드러운'], desc: '화려하고 여성스러운 인상 — 우아하고 성숙한 아름다움이 있는 이미지' },
    { en: 'CLASSIC',  ko: '클래식',   kw: ['고상한', '우아한', '정제된'],       desc: '고상하고 우아한 인상 — 정제되고 품위 있는 분위기를 주는 이미지' },
    { en: 'MODERN',   ko: '모던',     kw: ['지적인', '도회적인', '현대적인'],   desc: '지적이고 도회적인 인상 — 세련되고 현대적인 감각이 돋보이는 이미지' },
  ],
];
// Row 0 = Soft, Row 1 = Natural, Row 2 = Hard
// Col 0 = Warm, Col 1 = Neutral, Col 2 = Cool

/**
 * 남자 고객용 3×3 이미지타입 — 원장님 시안(남자이미지, 2026-12-03) 그대로.
 * 칸 위치는 여자 IMAP 과 같다 (소프트 줄: cute · pure · fresh — 시안의 '자리변경' 반영).
 * 이름이 바뀐 칸: CHIC → SPORTY, FEMININE → GENTLE, MODERN → MASCULINE.
 * desc 는 시안에 없어 키워드로 지은 초안이다.
 */
export const MALE_IMAP: typeof IMAP = [
  [
    { en: 'CUTE',      ko: '귀여운',   kw: ['귀여운', '순진한', '사랑스러운'],          desc: '귀엽고 순수한 인상 — 밝고 사랑스러운 에너지가 느껴지는 이미지' },
    { en: 'PURE',      ko: '퓨어',     kw: ['맑은', '깨끗한', '신선한'],                desc: '맑고 깨끗한 인상 — 투명하고 신선한 분위기를 주는 이미지' },
    { en: 'FRESH',     ko: '프레시한', kw: ['생기있는', '젊은', '산뜻한'],              desc: '생기 있고 산뜻한 인상 — 젊고 경쾌한 느낌을 주는 이미지' },
  ],
  [
    { en: 'CASUAL',    ko: '캐주얼',   kw: ['발랄한', '명랑한', '활기찬', '편안한'],    desc: '발랄하고 편안한 인상 — 활기차고 친근한 느낌의 이미지' },
    { en: 'NATURAL',   ko: '내추럴',   kw: ['자연스러운', '수수한', '단정한', '심플한'], desc: '자연스럽고 단정한 인상 — 수수하고 심플한 분위기를 주는 이미지' },
    { en: 'SPORTY',    ko: '스포티',   kw: ['산뜻한', '세련된', '지적인', '샤프한'],    desc: '산뜻하고 샤프한 인상 — 세련되고 지적인 감각이 돋보이는 이미지' },
  ],
  [
    { en: 'GENTLE',    ko: '젠틀',     kw: ['부드러운', '온화한', '차분한'],            desc: '부드럽고 온화한 인상 — 차분하고 신뢰감 있는 분위기의 이미지' },
    { en: 'CLASSIC',   ko: '클래식',   kw: ['신사적인', '고전적인', '품위있는'],        desc: '신사적이고 품위 있는 인상 — 고전적이고 정제된 분위기를 주는 이미지' },
    { en: 'MASCULINE', ko: '매스큘린', kw: ['강인한', '남성스러운', '기품있는'],        desc: '강인하고 남성스러운 인상 — 힘 있고 기품 있는 존재감이 돋보이는 이미지' },
  ],
];

/** 고객 성별에 맞는 3×3 이미지타입 표 */
export function imapFor(gender?: string | null): typeof IMAP {
  return gender === 'male' || gender === '남자' ? MALE_IMAP : IMAP;
}

/** 얼굴 사진이 없을 때 대신 보여줄 샘플 얼굴 — 남자 고객이면 남자 사진 */
export function samplePhotoFor(gender?: string | null): string {
  return gender === 'male' || gender === '남자' ? '/new/male/face-photo.jpg' : '/new/face-photo.jpg';
}

/** 저장된 타입 코드(en)로 칸 위치를 찾는다 — 남녀 표 둘 다 본다 (코드는 서로 겹치지 않는다) */
export function imapPos(en: string): { row: number; col: number } | null {
  const u = en.toUpperCase();
  for (const m of [IMAP, MALE_IMAP])
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 3; c++)
        if (m[r][c].en.toUpperCase() === u) return { row: r, col: c };
  return null;
}

export function computeScores(posMap: Record<string, number>) {
  const formScore = Math.round(FORM.reduce((s, it) => s + (posMap[it.id] ?? it.defaultPos), 0) / FORM.length * 100);
  const propScore = Math.round(PROP.reduce((s, it) => s + (posMap[it.id] ?? it.defaultPos), 0) / PROP.length * 100);
  return { formScore, propScore };
}

/**
 * 축 판정 — 항목별 밴드를 세서 양쪽 끝(Warm·Cool 또는 Soft·Hard) 개수의 차이로 정한다.
 *
 * 규칙 (2026-12-23 원장님 결정): Neutral 은 세지 않고, 많은 쪽에서 적은 쪽을 뺀다.
 *   차이 0~1 → Neutral, 2 이상 → 많은 쪽.
 * 예전 다수결은 한 항목만 살짝 벗어나도 바로 Warm/Cool 로 넘어갔다 (W4·N3·C3 → Warm).
 * 실제 한국인 424명(AI Hub) 기준 추정 비율: Neutral 45% · 양쪽 28%씩.
 * 교차 좌표 → 9개 타입 중 1개 확정은 7.14 알고리즘 문서 Layer 1 그대로다.
 *
 * 예전에는 이미지타입 칸을 computeScores() 의 '평균' 으로 골라서, 화면 라벨(다수결)과
 * 칸(평균)이 어긋날 수 있었다 — Warm 이라고 써 놓고 NATURAL 칸에 찍히는 식.
 * 판정은 이 함수 하나로만 한다. 평균(computeScores)은 참고 점수 표시용으로만 남는다.
 *
 * @returns 0 = Warm/Soft · 1 = Neutral · 2 = Cool/Hard
 */
export function dominantIdx(items: MItem[], posMap: Record<string, number>): number | null {
  const tally = [0, 0, 0];
  let voted = 0;
  items.forEach(it => {
    // 값이 없는 항목은 표를 던지지 않는다.
    // posMap 에는 (1) 분석 모듈이 등급을 준 항목 (2) 디자이너가 직접 조정한 항목만 들어온다.
    // 예전에는 시안 기본값(defaultPos)으로 메꿔서, 재지도 않은 눈썹 방향·눈 앞머리·코 높이가
    // 전부 Cool 쪽 표를 던졌다 — 촬영을 안 해도 CHIC 이 나오던 원인.
    const pos = posMap[it.id];
    if (pos == null) return;
    tally[pos < 0.33 ? 0 : pos < 0.67 ? 1 : 2] += 1;
    voted += 1;
  });
  if (voted === 0) return null;          // 판정할 근거가 하나도 없다 = 미측정
  return sideByDiff(tally[0], tally[2]);
}

/** 양쪽 끝 개수 차이가 이만큼 이상이어야 그쪽으로 판정한다 (그보다 작으면 Neutral) */
export const SIDE_MIN_DIFF = 2;

/** 0 = 앞쪽(Warm/Soft) · 1 = Neutral · 2 = 뒤쪽(Cool/Hard). Neutral 개수는 보지 않는다. */
export function sideByDiff(front: number, back: number): 0 | 1 | 2 {
  const d = front - back;
  return d >= SIDE_MIN_DIFF ? 0 : -d >= SIDE_MIN_DIFF ? 2 : 1;
}

/** 위 판정을 사람이 읽는 이름으로. 축 이름은 형태축(FORM)이냐 비율축이냐로 갈린다. */
export function dominantOf(items: MItem[], posMap: Record<string, number>): string {
  const axis = items === FORM ? ['Warm', 'Neutral', 'Cool'] : ['Soft', 'Neutral', 'Hard'];
  const idx = dominantIdx(items, posMap);
  return idx == null ? '미측정' : axis[idx];
}

// bandIdx(평균 점수 → 밴드) 는 지웠다. 타입 판정은 dominantIdx(양쪽 개수 차이) 하나로만 한다.
// 판정 경로가 둘이면 화면 라벨과 칸이 갈라지는 문제가 다시 생긴다.
