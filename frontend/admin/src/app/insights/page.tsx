'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import AdminHeader from '@/components/AdminHeader';
import { getAdminInsights } from '@/utils/api';
import { getAdminToken } from '@/utils/auth';
import type { AdminInsights, InsightBucket, InsightDistribution, InsightPeriod } from '@/utils/api';

// 고객 통계 — 쌓인 상담 기록으로 퍼스널컬러 · 골격 · 연령대 분포를 본다.
// 색은 메인 톤(검정 #111 · 회색)만 쓴다. 막대 하나하나가 한 가지 값이라 범례 없이 이름을 바로 붙인다.

const PERIODS: { key: InsightPeriod; label: string }[] = [
  { key: '30d', label: '최근 30일' },
  { key: '90d', label: '최근 90일' },
  { key: '12m', label: '최근 12개월' },
  { key: 'all', label: '전체' },
];

const pct = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 100) : 0);

export default function InsightsPage() {
  const router = useRouter();
  const [period, setPeriod] = useState<InsightPeriod>('12m');
  const [data, setData] = useState<AdminInsights | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getAdminToken();
    if (!token) {
      router.push('/login');
      return;
    }
    let cancelled = false;
    setLoading(true);
    getAdminInsights(token, period)
      .then((d) => !cancelled && setData(d))
      .catch(() => !cancelled && toast.error('통계를 불러오지 못했습니다.'))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [period, router]);

  return (
    <div className="min-h-screen bg-white">
      <AdminHeader currentPath="/insights" />

      <main className="max-w-6xl mx-auto px-6 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <h1 className="text-lg font-medium text-[#111111]">고객 통계</h1>
            <p className="text-xs text-[#999999] mt-1">
              완료된 상담만 셉니다. 임시저장(끝나지 않은 상담)은 빠집니다.
            </p>
          </div>
          <div className="flex items-center gap-2" role="group" aria-label="기간">
            {PERIODS.map((p) => (
              <button
                key={p.key}
                onClick={() => setPeriod(p.key)}
                aria-pressed={period === p.key}
                className={`rounded-full px-4 py-1.5 text-xs transition-colors ${
                  period === p.key
                    ? 'bg-[#111111] text-white'
                    : 'border border-[#E5E5E5] text-[#555555] hover:border-[#111111]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {loading && !data ? (
          <div className="text-sm text-[#999999]">불러오는 중...</div>
        ) : !data ? (
          <div className="text-sm text-[#999999]">통계를 불러오지 못했습니다.</div>
        ) : (
          <div className={`space-y-10 transition-opacity ${loading ? 'opacity-50' : ''}`}>
            <SummaryTiles data={data} />

            <Section title="월별 상담 수" note="최근 12개월 · 기간 선택과 상관없이 늘 12개월">
              <MonthlyBars months={data.monthly} />
            </Section>

            {data.summary.consultations === 0 ? (
              <p className="text-sm text-[#999999] border border-[#E5E5E5] p-6">
                이 기간에는 완료된 상담이 없습니다. 기간을 넓혀 보세요.
              </p>
            ) : (
              <>
                <div className="grid gap-10 md:grid-cols-2">
                  <Section title="퍼스널 컬러 (계절)">
                    <BarList dist={data.season} all={data.summary.consultations} />
                  </Section>
                  <Section title="언더톤">
                    <BarList dist={data.undertone} all={data.summary.consultations} />
                  </Section>
                  <Section title="골격 타입">
                    <BarList dist={data.skeleton} all={data.summary.consultations} />
                  </Section>
                  <Section title="이미지 타입">
                    <BarList dist={data.imageType} all={data.summary.consultations} />
                  </Section>
                  <Section title="연령대">
                    <BarList dist={data.ageGroup} all={data.summary.consultations} />
                  </Section>
                  <Section title="성별">
                    <BarList dist={data.gender} all={data.summary.consultations} />
                  </Section>
                </div>

                <Section
                  title="연령대별 퍼스널 컬러"
                  note="칸 숫자 = 상담 수, 괄호 = 그 연령대 안에서의 비율. 진할수록 많습니다."
                >
                  <CrossTable data={data.ageBySeason} />
                </Section>

                <div className="grid gap-10 md:grid-cols-2">
                  <Section title="코스">
                    <BarList dist={data.course} all={data.summary.consultations} />
                  </Section>
                  <Section title="상담 많은 매장" note="상위 10곳">
                    <BarList
                      dist={{
                        total: data.summary.consultations,
                        buckets: data.topStores,
                      }}
                      all={data.summary.consultations}
                      hideMissing
                    />
                  </Section>
                </div>
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-4">
        <h2 className="text-sm font-medium text-[#111111] tracking-wide">{title}</h2>
        {note && <p className="text-[11px] text-[#999999] mt-1">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function SummaryTiles({ data }: { data: AdminInsights }) {
  const s = data.summary;
  const tiles = [
    { label: '완료된 상담', value: s.consultations },
    { label: '상담받은 고객', value: s.customers },
    { label: '상담한 매장', value: s.activeStores },
    { label: '임시저장 (미완료)', value: s.drafts },
  ];
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
      {tiles.map((t) => (
        <div key={t.label} className="border border-[#E5E5E5] p-6">
          <p className="text-3xl font-light text-[#111111] mb-1 tabular-nums">{t.value.toLocaleString()}</p>
          <p className="text-xs text-[#999999]">{t.label}</p>
        </div>
      ))}
    </div>
  );
}

/** 가로 막대 목록 — 이름 · 막대 · 건수(비율). 값이 없는 상담 수는 아래에 따로 적는다 */
function BarList({
  dist,
  all,
  hideMissing,
}: {
  dist: InsightDistribution;
  all: number;
  hideMissing?: boolean;
}) {
  const max = Math.max(1, ...dist.buckets.map((b) => b.count));
  const missing = all - dist.total;
  if (dist.total === 0) {
    return <p className="text-xs text-[#999999]">아직 이 항목이 기록된 상담이 없습니다.</p>;
  }
  return (
    <div>
      <ul className="space-y-2">
        {dist.buckets.map((b) => (
          <li
            key={b.key}
            className="grid grid-cols-[96px_1fr_88px] items-center gap-3 text-xs"
            title={`${b.label} · ${b.count}건 (${pct(b.count, dist.total)}%)`}
          >
            <span className="truncate text-[#555555]">{b.label}</span>
            <span className="h-3 bg-[#F4F4F4] rounded-r-[4px]">
              <span
                className="block h-full bg-[#111111] rounded-r-[4px]"
                style={{ width: `${(b.count / max) * 100}%`, minWidth: b.count > 0 ? 2 : 0 }}
              />
            </span>
            <span className="text-right tabular-nums text-[#111111]">
              {b.count}
              <span className="text-[#999999]"> ({pct(b.count, dist.total)}%)</span>
            </span>
          </li>
        ))}
      </ul>
      {!hideMissing && missing > 0 && (
        <p className="text-[11px] text-[#999999] mt-3">
          {dist.total}건 기준 · 이 항목을 기록하지 않은 상담 {missing}건은 뺐습니다
        </p>
      )}
    </div>
  );
}

/** 월별 세로 막대 — 막대에 마우스를 올리면 그 달 건수가 보인다 */
function MonthlyBars({ months }: { months: InsightBucket[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...months.map((m) => m.count));
  const peak = months.reduce((best, m, i) => (m.count > months[best].count ? i : best), 0);
  const last = months.length - 1;
  const H = 160;

  return (
    <div className="border border-[#E5E5E5] p-6">
      <div className="relative flex items-end gap-2" style={{ height: H + 20 }} onMouseLeave={() => setHover(null)}>
        {/* 기준선 */}
        <div className="absolute left-0 right-0 border-t border-[#E5E5E5]" style={{ bottom: 20 }} />
        {months.map((m, i) => {
          const h = (m.count / max) * H;
          // 숫자는 가장 많은 달과 이번 달에만 붙인다 (나머지는 마우스를 올리면)
          const showLabel = (i === peak || i === last || i === hover) && m.count > 0;
          return (
            <div
              key={m.key}
              className="relative flex-1 h-full flex flex-col justify-end items-center cursor-default"
              onMouseEnter={() => setHover(i)}
            >
              {showLabel && (
                <span
                  className={`absolute text-[11px] tabular-nums ${i === hover ? 'text-[#111111] font-medium' : 'text-[#555555]'}`}
                  style={{ bottom: h + 24 }}
                >
                  {m.count}
                </span>
              )}
              <div
                className={`w-full max-w-[36px] rounded-t-[4px] transition-colors ${
                  hover === null || hover === i ? 'bg-[#111111]' : 'bg-[#BBBBBB]'
                }`}
                style={{ height: Math.max(h, m.count > 0 ? 2 : 0), marginBottom: 20 }}
              />
              <span className="absolute bottom-0 text-[11px] text-[#999999]">{m.label}</span>
            </div>
          );
        })}
      </div>
      {hover !== null && (
        <p className="text-xs text-[#555555] mt-3 tabular-nums">
          {months[hover].key.replace('-', '년 ')}월 · {months[hover].count}건
        </p>
      )}
    </div>
  );
}

/** 연령대 × 계절 표. 칸 진하기 = 상담 수 (한 가지 색의 진하기만 쓴다) */
function CrossTable({ data }: { data: AdminInsights['ageBySeason'] }) {
  const max = Math.max(1, ...data.cells.flat());
  const shade = (n: number) => {
    if (n === 0) return { background: '#FFFFFF', color: '#BBBBBB' };
    const t = n / max; // 0~1
    const light = Math.round(244 - t * (244 - 17)); // #F4F4F4 → #111111
    return {
      background: `rgb(${light},${light},${light})`,
      color: t > 0.5 ? '#FFFFFF' : '#111111',
    };
  };
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr>
            <th className="text-left font-normal text-[#999999] p-3 border-b border-[#E5E5E5]">연령대</th>
            {data.cols.map((c) => (
              <th key={c.key} className="font-normal text-[#999999] p-3 border-b border-[#E5E5E5]">
                {c.label}
              </th>
            ))}
            <th className="font-normal text-[#999999] p-3 border-b border-[#E5E5E5]">합계</th>
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row, ri) => {
            const rowTotal = data.cells[ri].reduce((s, n) => s + n, 0);
            return (
              <tr key={row}>
                <td className="text-[#555555] p-3 border-b border-[#E5E5E5]">{row}</td>
                {data.cells[ri].map((n, ci) => (
                  <td key={ci} className="p-[2px] border-b border-[#E5E5E5]">
                    <div
                      className="text-center py-2.5 tabular-nums rounded-[4px]"
                      style={shade(n)}
                      title={`${row} · ${data.cols[ci].label} · ${n}건`}
                    >
                      {n}
                      {n > 0 && <span className="opacity-60"> ({pct(n, rowTotal)}%)</span>}
                    </div>
                  </td>
                ))}
                <td className="text-center text-[#111111] tabular-nums p-3 border-b border-[#E5E5E5]">
                  {rowTotal}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
