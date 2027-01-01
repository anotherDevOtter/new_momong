'use client';

import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  SERVICES, serviceOrderFor, keepServicesFor, SERVICE_DETAILS, SERVICE_KO, serviceDetailsFor,
  computeNextCare, computeNextDesign, computeCycleEvents, weekToMonthHint, nextServicesText,
  type ServiceKey,
} from '@/components/new/NextDirection';
import type { ConsultationData, CycleMonth, SixMonthCycle } from '@/types';

// ─────────────────────────────────────────────────────────────────────────
// FIT-NEW 6개월 관리 플랜 (2026-10-28)
//
//   오늘의 시술 선택 → 6개월 관리 주기 자동 생성 → 결과 페이지에 '방문 후 6개월 관리 플랜'
//
// 계산은 new 코스 NextDirection 것을 그대로 쓴다 — 주기 규칙이 두 군데로 갈라지지 않게.
// 화면 모양도 NextDirection 의 TODAY SERVICE · 6 MONTH DESIGN CYCLE 섹션,
// 리포트 모양은 PremiumReportV2 의 같은 장을 옮겼다.
//
// 2026-12-12 — 1WAY 신규 톤으로 모양만 바꿈: 금색을 빼고 검정(#111) + 굵은 글씨로 강조,
//   칸은 테두리만(고르면 검정 테두리), 여성/남성은 밑줄 탭, 주기는 가는 회색 선.
//   입력 화면은 AfterNoteEditorial 과 같은 섹션 모양(Block)으로 그린다 — 오늘의 시술 · 6개월 관리 플랜.
//   2026-12-12 — 섹션 제목을 내용 위로 (1WAY 최신 모양), 앞의 큰 번호(03 · 04)는 뺐다.
//   계산(toCycleMonths 포함)과 내보내는 이름 · props 는 그대로.
// ─────────────────────────────────────────────────────────────────────────

/**
 * 자동 주기 → 기존 FIT 의 월별 로드맵(selectedMonths) 꼴.
 * 공유 링크·고객 상세가 이 값을 읽으므로 같이 채워 둔다. 같은 달은 하나로 합친다.
 */
export function toCycleMonths(events: SixMonthCycle['cycleEvents']): CycleMonth[] {
  const byMonth = new Map<string, CycleMonth>();
  for (const ev of events) {
    if (ev.services.length === 0) continue;   // 6개월 재확인처럼 시술 없는 방문은 로드맵에 안 싣는다
    const entry = byMonth.get(ev.monthHint) ?? { month: ev.monthHint, services: [], memo: '' };
    for (const s of ev.services) if (!entry.services.includes(s)) entry.services.push(s);
    entry.memo = entry.memo ? `${entry.memo} · ${ev.purpose}` : ev.purpose;
    byMonth.set(ev.monthHint, entry);
  }
  return [...byMonth.values()];
}

/** 섹션 — 굵은 한글 제목, 그 밑에 내용 (1WAY NextDirection 과 같은 모양).
 *  AfterNoteEditorial 도 이것을 가져다 쓴다. */
export function Block({ title, aside, last, children }: {
  title: string; aside?: React.ReactNode; last?: boolean; children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-5" style={{ padding: '30px 0', borderBottom: last ? 'none' : '1px solid #E5E5E5' }}>
      <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 600, color: '#111111', letterSpacing: '-0.02em', lineHeight: 1.25 }}>{title}</h2>
        </div>
        {aside && <div className="ml-auto">{aside}</div>}
      </div>
      <div style={{ minWidth: 0 }}>{children}</div>
    </section>
  );
}

const tileClass = (on: boolean) =>
  'rounded-lg border transition-colors duration-200 ' +
  (on ? 'border-[#111111] text-[#111111] font-semibold' : 'border-[#E5E5E5] text-[#888888] hover:border-[#BBBBBB]');

// ── 입력 — After Note 안에 들어간다 (오늘의 시술 · 6개월 관리 플랜) ──

interface SixMonthPlanInputProps {
  initial?: SixMonthCycle | null;
  /** 고객 정보의 성별. 시술 주기가 성별로 다르다 (커트 여 7–9주 / 남 3–4주) */
  gender: 'female' | 'male' | '';
  onChange: (cycle: SixMonthCycle) => void;
}

export function SixMonthPlanInput({ initial, gender: clientGender, onChange }: SixMonthPlanInputProps) {
  const [gender, setGender] = useState<'female' | 'male'>(initial?.gender ?? (clientGender || 'female'));
  const [todayServices, setTodayServices] = useState<ServiceKey[]>((initial?.todayServices ?? []) as ServiceKey[]);
  const [todayDetails, setTodayDetails] = useState<Record<string, string[]>>(initial?.todayDetails ?? {});

  const cycleEvents = useMemo(() => computeCycleEvents(todayServices, gender), [todayServices, gender]);

  useEffect(() => {
    onChange({
      todayServices,
      todayDetails,
      gender,
      nextCare: computeNextCare(todayServices, gender),
      nextDesign: computeNextDesign(todayServices, gender),
      cycleEvents,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todayServices, todayDetails, gender, cycleEvents]);

  const toggleService = (key: ServiceKey) => {
    setTodayServices(prev => {
      if (prev.includes(key)) {
        setTodayDetails(d => { const n = { ...d }; delete n[key]; return n; });
        return prev.filter(k => k !== key);
      }
      return [...prev, key];
    });
  };

  const toggleDetail = (key: ServiceKey, opt: string) => {
    setTodayDetails(prev => {
      const cur = prev[key] ?? [];
      return { ...prev, [key]: cur.includes(opt) ? cur.filter(o => o !== opt) : [...cur, opt] };
    });
  };

  return (
    <>
      {/* ── 오늘의 시술 ── */}
      <Block
        title="오늘의 시술"
        aside={
          <span className="text-xs text-[#999999]">
            {todayServices.length > 0 ? `${todayServices.length}개 선택` : '진행한 시술을 모두 선택해주세요'}
          </span>
        }
      >
        {/* 여성 / 남성 — 밑줄 탭 */}
        <div className="flex gap-6 mb-5">
          {(['female', 'male'] as const).map(g => {
            const on = gender === g;
            return (
              <button
                key={g}
                type="button"
                onClick={() => { setGender(g); setTodayServices(prev => keepServicesFor(prev, g)); }}
                aria-pressed={on}
                className={
                  'pb-1.5 text-[14px] tracking-[-0.01em] border-b-[1.5px] transition-colors duration-200 ' +
                  (on ? 'text-[#111111] font-semibold border-[#111111]' : 'text-[#C4C4C0] border-transparent hover:text-[#888888]')
                }
              >{g === 'female' ? '여성' : '남성'}</button>
            );
          })}
        </div>

        <div className={`grid grid-cols-2 ${gender === 'male' ? 'sm:grid-cols-6' : 'sm:grid-cols-5'} gap-2`}>
          {serviceOrderFor(gender).map(key => {
            const meta = SERVICES[key];
            const isOn = todayServices.includes(key);
            return (
              <button
                key={key}
                type="button"
                onClick={() => toggleService(key)}
                aria-pressed={isOn}
                className={`flex flex-col items-center gap-1 px-1.5 py-3 text-center ${tileClass(isOn)}`}
              >
                <span className="text-[14px] tracking-[-0.01em] break-keep">{meta.ko}</span>
              </button>
            );
          })}
        </div>

        <AnimatePresence>
          {todayServices.filter(k => SERVICE_DETAILS[k]).map(key => {
            const selected = todayDetails[key] ?? [];
            return (
              <motion.div key={key} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.18 }} style={{ overflow: 'hidden' }}>
                <div className="flex items-center flex-wrap gap-3 py-3 mt-3 border-t border-[#F0F0EE]">
                  <span className="flex-none min-w-[72px] text-[12px] text-[#777777]">{SERVICES[key].ko}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {serviceDetailsFor(key, gender)!.map(opt => {
                      const active = selected.includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => toggleDetail(key, opt)}
                          aria-pressed={active}
                          className={`px-3 py-1.5 text-[12px] ${tileClass(active)}`}
                        >{opt}</button>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </Block>

      {/* ── 6개월 관리 플랜 — 시술을 고르면 자동으로 생긴다 ── */}
      <Block
        title="6개월 관리 플랜"
        aside={<span className="text-xs text-[#999999]">방문일 기준 자동 계산 — 결과 페이지에 반영됩니다</span>}
      >
        {todayServices.length === 0 ? (
          <p className="flex items-center h-[48px] text-[13px] text-[#BBBBBB]">오늘의 시술을 고르면 자동으로 만들어져요</p>
        ) : (
          <div>
            {/* 오늘 */}
            <div className="flex items-stretch">
              <div className="w-[88px] flex-none">
                <p className="text-[11px] tracking-[0.15em] text-[#111111] font-semibold mb-1">오늘</p>
                <p className="text-[15px] font-semibold text-[#111111]">{weekToMonthHint(0)}</p>
              </div>
              <div className="flex-1 pl-5 pb-7 border-l border-[#E5E5E5]">
                <p className="text-[15px] font-semibold text-[#111111] leading-[1.4] break-keep">
                  {todayServices.map(k => SERVICE_KO[k]).join(' · ')}
                </p>
                <p className="mt-1 text-xs text-[#999999]">오늘 진행한 시술</p>
              </div>
            </div>

            {cycleEvents.map((ev, i) => {
              const isNext = i === 0;
              const isLast = i === cycleEvents.length - 1;
              return (
                <div key={i} className="flex items-stretch">
                  <div className="w-[88px] flex-none">
                    <p className={`text-[11px] tracking-[0.15em] mb-1 ${isNext ? 'text-[#111111] font-semibold' : 'text-[#999999]'}`}>{ev.label}</p>
                    <p className={`text-[15px] ${isNext ? 'font-semibold text-[#111111]' : 'text-[#555555]'}`}>{ev.monthHint}</p>
                  </div>
                  <div className={`flex-1 pl-5 border-l ${isLast ? 'border-transparent' : 'border-[#E5E5E5] pb-7'}`}>
                    <p className={`text-[14px] leading-[1.45] break-keep ${isNext ? 'font-semibold text-[#111111]' : 'text-[#555555]'}`}>{ev.purpose}</p>
                    {ev.services.length > 0 && (
                      <p className="mt-1.5 text-[11px] tracking-[0.15em] text-[#999999]">{ev.services.join(' · ')}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Block>
    </>
  );
}

// ── 리포트 — 결과 페이지의 '방문 후 6개월 관리 플랜' ───────────────────

/** 상담한 달. 리포트는 나중에 링크로도 열어 보므로, 여는 날이 아니라 방문일로 적는다 */
export function visitMonthOf(data: Pick<ConsultationData, 'visitDate' | 'createdAt'>): string {
  const m = (data.visitDate || '').match(/\d{4}\D+(\d{1,2})/);   // '2026. 12. 29.' · '2026-12-29'
  if (m) return `${Number(m[1])}월`;
  if (data.createdAt) return `${new Date(data.createdAt).getMonth() + 1}월`;
  return weekToMonthHint(0);
}

// 다음 방문 안내 문장 — 오늘 받은 시술만 적는다 (커트만 했는데 '컬러 균형' 이라고 나오던 것 수정, 2026-12-29)
const CHECK_POINT: Record<ServiceKey, string> = {
  CUT: '커트', BANG: '앞머리', PERM: '컬', DOWN_PERM: '다운펌', ROOT_PERM: '뿌리 볼륨', STRAIGHT: '스트레이트',
  COLOR: '컬러', ROOT_COLOR: '뿌리 컬러', BLEACH: '탈색 후 모발', CLINIC: '모발 회복', SCALP: '두피',
};
const checkPoints = (cycle: SixMonthCycle, type: 'CARE' | 'DESIGN') =>
  (cycle.todayServices as ServiceKey[]).filter(k => SERVICES[k]?.type === type).map(k => CHECK_POINT[k]).join(' · ');

/** visitMonth — '오늘' 칸에 적을 달 (visitMonthOf). hideTitle — 결과 페이지처럼 바깥에 이미 제목이 있을 때 */
export function SixMonthPlanReport({ cycle, visitMonth, hideTitle }: { cycle: SixMonthCycle; visitMonth: string; hideTitle?: boolean }) {
  if (cycle.todayServices.length === 0) return null;

  const todayLabel = cycle.todayServices.map(k => SERVICE_KO[k as ServiceKey] ?? k).join(' · ');
  const plan = [
    { label: '오늘', monthHint: visitMonth, title: todayLabel, sub: '오늘 진행한 시술' },
    ...cycle.cycleEvents.map(ev => ({ label: ev.label, monthHint: ev.monthHint, title: ev.services.join(' · '), sub: ev.purpose })),
  ];
  const fmtWeeks = (min: number, max: number) => (min === max ? `약 ${min}주 후` : `${min}–${max}주 후`);

  return (
    <div>
      {!hideTitle && (
        <div className="mb-8">
          <p className="text-[11px] tracking-[0.15em] text-[#999999] uppercase mb-3">6 Month Design Cycle</p>
          <h3 className="text-[20px] font-semibold text-[#111111] tracking-[-0.02em]">방문 후 6개월 관리 플랜</h3>
        </div>
      )}

      <div className="overflow-x-auto" style={{ WebkitOverflowScrolling: 'touch' }}>
        <div className="relative flex pb-2" style={{ minWidth: `${plan.length * 120}px` }}>
          <div className="absolute top-[5px] left-[7%] right-[7%] h-px bg-[#E5E5E5]" />
          {plan.map((item, i) => {
            const isToday = i === 0;
            const isNext = i === 1;
            const strong = isToday || isNext;
            return (
              <div key={i} className="relative flex-1 flex flex-col items-center px-1.5">
                <div
                  className={
                    'rounded-full mb-3.5 ' +
                    (isToday ? 'w-[11px] h-[11px] bg-[#111111]' : `w-[9px] h-[9px] bg-white border ${isNext ? 'border-[#111111]' : 'border-[#BBBBBB]'}`)
                  }
                />
                <p className={`text-[11px] tracking-[0.15em] whitespace-nowrap mb-0.5 ${strong ? 'text-[#111111] font-semibold' : 'text-[#999999]'}`}>{item.label}</p>
                <p className={`text-[14px] whitespace-nowrap mb-3 ${strong ? 'font-semibold text-[#111111]' : 'text-[#555555]'}`}>{item.monthHint}</p>
                <p className={`text-[12px] text-center leading-[1.45] mb-1 break-keep ${strong ? 'font-semibold text-[#111111]' : 'text-[#555555]'}`}>{item.title}</p>
                <p className="text-[11px] text-center leading-[1.5] text-[#888888] break-keep">{item.sub}</p>
              </div>
            );
          })}
        </div>
      </div>

      {(cycle.nextCare || cycle.nextDesign) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-8">
          {cycle.nextCare && (
            <div className="rounded-lg border border-[#E5E5E5] px-5 py-6">
              <p className="text-[12px] text-[#777777] mb-3">다음 관리</p>
              <p className="text-[28px] font-extralight text-[#111111] leading-[1.1] mb-2.5">{fmtWeeks(cycle.nextCare.minWeeks, cycle.nextCare.maxWeeks)}</p>
              <p className="text-[12px] font-semibold text-[#111111] mb-2.5">{nextServicesText(cycle.nextCare.services)}</p>
              <p className="text-[12px] text-[#888888] leading-[1.7]">{checkPoints(cycle, 'CARE')} 상태를 확인하는 관리 방문이에요.</p>
            </div>
          )}
          {cycle.nextDesign && (
            <div className="rounded-lg border border-[#111111] px-5 py-6">
              <p className="text-[12px] text-[#111111] font-semibold mb-3">다음 디자인</p>
              <p className="text-[28px] font-extralight text-[#111111] leading-[1.1] mb-2.5">{fmtWeeks(cycle.nextDesign.minWeeks, cycle.nextDesign.maxWeeks)}</p>
              <p className="text-[12px] font-semibold text-[#111111] mb-2.5">{nextServicesText(cycle.nextDesign.services)}</p>
              <p className="text-[12px] text-[#888888] leading-[1.7]">{checkPoints(cycle, 'DESIGN')} 상태를 다시 확인하는 시점이에요.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
