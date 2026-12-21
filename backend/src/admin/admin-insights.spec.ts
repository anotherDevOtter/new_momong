import {
  buildInsights,
  courseGroupOf,
  type InsightRow,
} from './admin-insights';

const NOW = new Date('2026-12-14T12:00:00');

function row(over: Partial<InsightRow>): InsightRow {
  return {
    userId: 's1',
    storeName: '매장A',
    customerId: 'c1',
    createdAt: new Date('2026-12-01T10:00:00'),
    course: '3WAY (신규 이식 · 개발)',
    gender: 'female',
    ageGroup: '40대',
    season: 'summer',
    undertone: 'cool',
    skeletonType: 'wave',
    imageType: '페미닌',
    isDraft: false,
    ...over,
  };
}

const count = (buckets: { key: string; count: number }[], key: string) =>
  buckets.find((b) => b.key === key)?.count ?? 0;

describe('courseGroupOf', () => {
  it('자유 문자열 코스를 큰 묶음으로 나눈다', () => {
    expect(courseGroupOf('3WAY (신규 이식 · 개발)')).toBe('3WAY');
    expect(courseGroupOf('1WAY')).toBe('1WAY');
    expect(courseGroupOf('2WAY (Personal Color) (신규 이식 · 개발)')).toBe(
      '2WAY 퍼스널컬러',
    );
    expect(courseGroupOf('2WAY (Skeleton)')).toBe('2WAY 골격');
    expect(courseGroupOf(null)).toBe('이전 기록');
  });
});

describe('buildInsights', () => {
  it('임시저장은 통계에서 빼고 따로 센다', () => {
    const r = buildInsights(
      [row({}), row({ isDraft: true, customerId: 'c2' })],
      'all',
      NOW,
    );
    expect(r.summary.consultations).toBe(1);
    expect(r.summary.drafts).toBe(1);
    expect(r.season.total).toBe(1);
  });

  it('기간 밖 상담은 분포에서 빠지지만 월별 추이에는 남는다', () => {
    const old = row({
      createdAt: new Date('2026-08-01T10:00:00'),
      season: 'winter',
    });
    const r = buildInsights([row({}), old], '30d', NOW);
    expect(r.summary.consultations).toBe(1);
    expect(count(r.season.buckets, 'winter')).toBe(0);
    expect(r.monthly).toHaveLength(12);
    expect(r.monthly.find((m) => m.key === '2026-08')?.count).toBe(1);
    expect(r.monthly.find((m) => m.key === '2026-12')?.count).toBe(1);
  });

  it('값이 없는 상담은 그 항목의 분모에서 빠진다', () => {
    const r = buildInsights(
      [row({}), row({ season: null, skeletonType: null })],
      'all',
      NOW,
    );
    expect(r.summary.consultations).toBe(2);
    expect(r.season.total).toBe(1);
    expect(r.skeleton.total).toBe(1);
    expect(r.gender.total).toBe(2);
  });

  it('3WAY 의 여자/남자 표기도 성별로 센다', () => {
    const r = buildInsights(
      [row({ gender: '남자' }), row({ gender: 'female' })],
      'all',
      NOW,
    );
    expect(count(r.gender.buckets, 'male')).toBe(1);
    expect(count(r.gender.buckets, 'female')).toBe(1);
  });

  it('연령대 × 계절 교차표를 채운다', () => {
    const r = buildInsights(
      [
        row({}),
        row({ ageGroup: '20-30대', season: 'spring' }),
        row({ ageGroup: '40대', season: 'summer' }),
      ],
      'all',
      NOW,
    );
    const ai = r.ageBySeason.rows.indexOf('40대');
    const si = r.ageBySeason.cols.findIndex((c) => c.key === 'summer');
    expect(r.ageBySeason.cells[ai][si]).toBe(2);
  });

  it('고객 수는 같은 고객을 한 번만, 매장은 상담 많은 순', () => {
    const r = buildInsights(
      [
        row({}),
        row({}),
        row({ userId: 's2', storeName: '매장B', customerId: 'c9' }),
      ],
      'all',
      NOW,
    );
    expect(r.summary.customers).toBe(2);
    expect(r.summary.activeStores).toBe(2);
    expect(r.topStores[0]).toEqual({ key: 's1', label: '매장A', count: 2 });
  });
});

describe('한국 시각 · 연령대 표기', () => {
  const base = {
    userId: 'u',
    storeName: '매장',
    isDraft: false,
    ageGroup: '20–30대',
    season: 'spring',
  } as unknown as Parameters<typeof buildInsights>[0][number];

  it('한국 시각 1일 새벽 상담은 이번 달로 센다', () => {
    const r = buildInsights(
      [{ ...base, createdAt: new Date('2026-12-01T01:00:00+09:00') }],
      'all',
      new Date('2026-12-14T12:00:00+09:00'),
    );
    expect(r.monthly.at(-1)).toMatchObject({ key: '2026-12', count: 1 });
    expect(r.monthly).toHaveLength(12);
  });

  it("'20–30대'(긴 줄표)도 20-30대 칸에 센다", () => {
    const r = buildInsights(
      [{ ...base, createdAt: new Date('2026-12-02T12:00:00+09:00') }],
      'all',
      new Date('2026-12-14T12:00:00+09:00'),
    );
    expect(r.ageGroup.buckets.find((b) => b.key === '20-30대')?.count).toBe(1);
  });
});
