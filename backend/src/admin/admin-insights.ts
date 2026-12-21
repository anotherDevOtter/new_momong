/**
 * 관리자 "고객 통계" 화면에 쓰는 집계.
 *
 * DB 에서 상담 한 건당 가벼운 값만 뽑아 온 줄(InsightRow)을 받아 숫자로 묶는다.
 * DB 를 모르는 순수 함수라 테스트로 바로 확인할 수 있다.
 *
 * 값이 들어 있는 곳 (client_info jsonb)
 * - course, gender, ageGroup                       : 모든 코스 공통
 * - threeWay.personalColor.season / undertone      : 퍼스널 컬러 (봄·여름·가을·겨울 / 웜·뉴트럴·쿨)
 * - threeWay.skeleton.type                         : 골격 (straight · wave · natural)
 * - threeWay.finalImageType (예전 기록은 threeWay.consultData.finalImageType) : 이미지타입
 * - threeWay.draft                                 : 임시저장 — 끝나지 않은 상담이라 통계에서 뺀다
 */

export type InsightPeriod = '30d' | '90d' | '12m' | 'all';

export const INSIGHT_PERIODS: InsightPeriod[] = ['30d', '90d', '12m', 'all'];

export interface InsightRow {
  userId: string | null;
  storeName: string | null;
  customerId: string | null;
  createdAt: Date;
  course: string | null;
  gender: string | null;
  ageGroup: string | null;
  season: string | null;
  undertone: string | null;
  skeletonType: string | null;
  imageType: string | null;
  isDraft: boolean;
}

export interface Bucket {
  key: string;
  label: string;
  count: number;
}

export interface Distribution {
  /** 값이 있는 상담 수 (비율의 분모) */
  total: number;
  buckets: Bucket[];
}

export interface InsightsResult {
  period: InsightPeriod;
  generatedAt: string;
  summary: {
    consultations: number;
    customers: number;
    activeStores: number;
    drafts: number;
  };
  /** 최근 12개월 월별 완료 상담 수 — 기간 선택과 상관없이 늘 12칸 */
  monthly: Bucket[];
  course: Distribution;
  gender: Distribution;
  ageGroup: Distribution;
  season: Distribution;
  undertone: Distribution;
  skeleton: Distribution;
  imageType: Distribution;
  /** 연령대 × 퍼스널컬러 계절 교차표 */
  ageBySeason: {
    rows: string[];
    cols: Bucket[];
    cells: number[][];
  };
  topStores: Bucket[];
}

const GENDER: [string, string][] = [
  ['female', '여성'],
  ['male', '남성'],
];
const AGE_GROUPS = ['20-30대', '40대', '50대', '60대 이상'];
const SEASONS: [string, string][] = [
  ['spring', '봄'],
  ['summer', '여름'],
  ['autumn', '가을'],
  ['winter', '겨울'],
];
const UNDERTONES: [string, string][] = [
  ['warm', '웜'],
  ['neutral', '뉴트럴'],
  ['cool', '쿨'],
];
const SKELETONS: [string, string][] = [
  ['straight', '스트레이트'],
  ['wave', '웨이브'],
  ['natural', '내추럴'],
];
const OTHER = '__other__';

/** 저장된 코스 이름은 자유 문자열('3WAY (신규 이식 · 개발)' 등) — 큰 묶음으로 나눈다 */
export function courseGroupOf(course: string | null): string {
  const c = (course ?? '').trim().toUpperCase();
  if (!c) return '이전 기록';
  const m = c.match(/^([1-3])\s*WAY/);
  if (!m) return c.startsWith('FIT') ? 'FIT' : '기타';
  if (m[1] === '2')
    return c.includes('SKELETON') ? '2WAY 골격' : '2WAY 퍼스널컬러';
  return `${m[1]}WAY`;
}

function genderKey(g: string | null): string | null {
  if (!g) return null;
  if (g === 'female' || g === '여자') return 'female';
  if (g === 'male' || g === '남자') return 'male';
  return null;
}

function lower(v: string | null): string | null {
  const s = (v ?? '').trim().toLowerCase();
  return s || null;
}

function periodStart(period: InsightPeriod, now: Date): Date | null {
  const d = new Date(now);
  if (period === '30d') d.setDate(d.getDate() - 30);
  else if (period === '90d') d.setDate(d.getDate() - 90);
  else if (period === '12m') d.setFullYear(d.getFullYear() - 1);
  else return null;
  return d;
}

/** 정해진 순서의 칸으로 센다. 목록에 없는 값은 '기타' 한 칸으로 모은다 */
function fixedDistribution(
  values: (string | null)[],
  order: [string, string][],
): Distribution {
  const counts = new Map<string, number>(order.map(([k]) => [k, 0]));
  let other = 0;
  let total = 0;
  for (const v of values) {
    if (v == null) continue;
    total += 1;
    if (counts.has(v)) counts.set(v, (counts.get(v) ?? 0) + 1);
    else other += 1;
  }
  const buckets = order.map(([key, label]) => ({
    key,
    label,
    count: counts.get(key) ?? 0,
  }));
  if (other > 0) buckets.push({ key: OTHER, label: '기타', count: other });
  return { total, buckets };
}

/** 값 자체가 이름인 칸 (코스 · 이미지타입). 많은 순, 상위 limit 개 + 나머지는 '기타' */
function openDistribution(
  values: (string | null)[],
  limit: number,
): Distribution {
  const counts = new Map<string, number>();
  let total = 0;
  for (const v of values) {
    if (v == null) continue;
    total += 1;
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  const sorted = [...counts.entries()].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko'),
  );
  const buckets: Bucket[] = sorted
    .slice(0, limit)
    .map(([k, n]) => ({ key: k, label: k, count: n }));
  const rest = sorted.slice(limit).reduce((s, [, n]) => s + n, 0);
  if (rest > 0) buckets.push({ key: OTHER, label: '기타', count: rest });
  return { total, buckets };
}

/** 달은 한국 시각으로 나눈다. 서버 시계는 UTC 라 그대로 쓰면 1일 오전 9시 전 상담이 지난달로 잡힌다 */
function kst(d: Date): Date {
  return new Date(d.getTime() + 9 * 60 * 60 * 1000); // getUTC… 로 읽으면 한국 시각
}

function monthKey(d: Date): string {
  const k = kst(d);
  return `${k.getUTCFullYear()}-${String(k.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** 화면마다 '20–30대'(긴 줄표)와 '20-30대'(하이픈)로 다르게 저장돼 있다 → 한 가지로 읽는다 */
function ageKey(v: string | null): string | null {
  return v ? v.replace(/[–—]/g, '-') : null;
}

export function buildInsights(
  rows: InsightRow[],
  period: InsightPeriod,
  now: Date = new Date(),
): InsightsResult {
  const drafts = rows.filter((r) => r.isDraft);
  const done = rows.filter((r) => !r.isDraft);

  // 월별 추이 — 이번 달 포함 최근 12개월
  const monthly: Bucket[] = [];
  const today = kst(now);
  for (let i = 11; i >= 0; i -= 1) {
    const d = new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - i, 1),
    );
    monthly.push({
      key: monthKey(d),
      label: `${d.getUTCMonth() + 1}월`,
      count: 0,
    });
  }
  const monthIndex = new Map(monthly.map((b, i) => [b.key, i]));
  for (const r of done) {
    const i = monthIndex.get(monthKey(r.createdAt));
    if (i != null) monthly[i].count += 1;
  }

  const start = periodStart(period, now);
  const inPeriod = (r: InsightRow) => !start || r.createdAt >= start;
  const scoped = done.filter(inPeriod);

  const seasonOf = (r: InsightRow) => lower(r.season);
  const ageCols: Bucket[] = SEASONS.map(([key, label]) => ({
    key,
    label,
    count: 0,
  }));
  const cells = AGE_GROUPS.map(() => SEASONS.map(() => 0));
  for (const r of scoped) {
    const ai = AGE_GROUPS.indexOf(ageKey(r.ageGroup) ?? '');
    const si = SEASONS.findIndex(([k]) => k === seasonOf(r));
    if (ai < 0 || si < 0) continue;
    cells[ai][si] += 1;
    ageCols[si].count += 1;
  }

  const storeCounts = new Map<string, { label: string; count: number }>();
  for (const r of scoped) {
    if (!r.userId) continue;
    const cur = storeCounts.get(r.userId) ?? {
      label: r.storeName || '(이름 없음)',
      count: 0,
    };
    cur.count += 1;
    storeCounts.set(r.userId, cur);
  }
  const topStores = [...storeCounts.entries()]
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 10)
    .map(([key, v]) => ({ key, label: v.label, count: v.count }));

  return {
    period,
    generatedAt: now.toISOString(),
    summary: {
      consultations: scoped.length,
      customers: new Set(scoped.map((r) => r.customerId).filter(Boolean)).size,
      activeStores: storeCounts.size,
      drafts: drafts.filter(inPeriod).length,
    },
    monthly,
    course: openDistribution(
      scoped.map((r) => courseGroupOf(r.course)),
      8,
    ),
    gender: fixedDistribution(
      scoped.map((r) => genderKey(r.gender)),
      GENDER,
    ),
    ageGroup: fixedDistribution(
      scoped.map((r) => ageKey(r.ageGroup)),
      AGE_GROUPS.map((a) => [a, a]),
    ),
    season: fixedDistribution(scoped.map(seasonOf), SEASONS),
    undertone: fixedDistribution(
      scoped.map((r) => lower(r.undertone)),
      UNDERTONES,
    ),
    skeleton: fixedDistribution(
      scoped.map((r) => lower(r.skeletonType)),
      SKELETONS,
    ),
    imageType: openDistribution(
      scoped.map((r) => (r.imageType ?? '').trim() || null),
      9,
    ),
    ageBySeason: { rows: AGE_GROUPS, cols: ageCols, cells },
    topStores,
  };
}
