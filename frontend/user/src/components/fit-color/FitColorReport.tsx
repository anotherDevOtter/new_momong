'use client';

import type { ReactNode } from 'react';
import { MONO } from '@/components/new/faceAnalysisData';
import { SixMonthPlanReport } from '@/components/fit-new/SixMonthPlan';
import { PersonalColorTonePage } from '@/components/personalColor/PersonalColorTonePage';
import { METAL_LABEL, UNDERTONE_LABEL, hairColorSrc, tonesOf, toneNames } from '@/components/fit-color/fitColorData';
import type { ConsultationData } from '@/types';

// ─────────────────────────────────────────────────────────────────────────
// FIT 컬러컨설팅 고객 리포트 (2026-12-12)
//
//   상담 내용으로 자동으로 만들어진다 — 디자이너가 따로 쓰지 않는다.
//   공유 링크(/share/[token])로 고객이 보는 화면이고, 확인 화면의 '미리보기' 도 이것을 그린다.
//   hairStyleProposal.flow === 'fit-color' 기록만 이 화면을 본다.
//
//   구성: 표지 → 퍼스널 컬러 진단 → 오늘의 컬러 → 다음 컬러 방향 → 6개월 관리 플랜
//         → 디자이너 노트 → 톤별 상세(팔레트 · 스타일링 무드 · 추천 헤어 컬러, 2WAY 리포트와 같은 장)
//   1WAY 톤: 검정 · 흰색, 상자 대신 선, 섹션 제목은 내용 위(작은 영문 + 한글).
// ─────────────────────────────────────────────────────────────────────────

const INK = '#111111';
const BODY = '#555555';
const SUB = '#777777';
const MUTE = '#999999';
const LINE = '#E5E5E5';
const PAPER = '#F7F7F7';

function Block({ title, en, children, last }: { title: string; en: string; children: ReactNode; last?: boolean }) {
  return (
    <section className="flex flex-col gap-5" style={{ padding: '32px 0', borderBottom: last ? 'none' : `1px solid ${LINE}` }}>
      <div>
        <p style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.22em', color: '#AAAAAA', marginBottom: 12 }}>{en}</p>
        <h2 style={{ fontSize: 22, fontWeight: 600, color: INK, letterSpacing: '-0.02em', lineHeight: 1.25 }}>{title}</h2>
      </div>
      <div style={{ minWidth: 0 }}>{children}</div>
    </section>
  );
}

function Pill({ on, children }: { on: boolean; children: ReactNode }) {
  return (
    <span
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', height: 38, minWidth: 96, padding: '0 14px',
        borderRadius: 6, fontFamily: MONO, fontSize: 11.5, letterSpacing: '0.18em',
        border: `1px solid ${on ? INK : LINE}`, color: on ? INK : '#BBBBBB', fontWeight: on ? 700 : 400,
      }}
    >
      {children}
    </span>
  );
}

export function FitColorReport({ data }: { data: ConsultationData }) {
  const name = data.clientInfo?.name || '';
  const gender = data.clientInfo?.gender || null;
  const visitDate = data.visitDate || (data.createdAt ? new Date(data.createdAt).toLocaleDateString('ko-KR') : '');
  const pc = data.hairStyleProposal?.personalColor ?? null;
  const tones = tonesOf(pc);
  const picks = data.hairStyleProposal?.hairColors ?? [];
  const work = data.todayDesign?.color ?? [];
  const nd = data.nextDirection;
  const directions = [
    ...(nd?.colorChange ?? []).map((v) => `컬러 변화 · ${v}`),
    ...(nd?.others ?? []),
  ];
  const cycle = data.designCycleGuide?.cycle;

  return (
    <div className="min-h-screen bg-white" style={{ fontFamily: "'Pretendard Variable','Inter',-apple-system,sans-serif", color: INK }}>
      <div className="max-w-3xl mx-auto px-6 pt-16 pb-20">
        {/* 표지 */}
        <header className="text-center" style={{ paddingBottom: 36, borderBottom: `1px solid ${INK}` }}>
          <p style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.3em', color: SUB, marginBottom: 14 }}>FIT COLOR REPORT</p>
          <h1 style={{ fontSize: 28, fontWeight: 600, letterSpacing: '-0.02em', lineHeight: 1.35 }}>
            {name ? `${name} 님의` : ''}
            <br />
            FIT COLOR 리포트
          </h1>
          <div className="flex items-center justify-center gap-3" style={{ margin: '20px auto 18px' }}>
            <span style={{ fontFamily: MONO, fontSize: 11, letterSpacing: '0.24em', color: INK }}>FIT COLOR</span>
            <span style={{ width: 56, height: 1, background: INK }} />
          </div>
          <p style={{ fontSize: 13, color: BODY }}>{visitDate}</p>
          {data.designerName && (
            <p style={{ fontSize: 14, fontWeight: 600, color: INK, marginTop: 6 }}>{data.designerName}</p>
          )}
        </header>

        {/* 퍼스널 컬러 진단 */}
        <Block title="퍼스널 컬러 진단" en="PERSONAL COLOR">
          {tones.length === 0 ? (
            <p style={{ fontSize: 13, color: '#BBBBBB' }}>—</p>
          ) : (
            <>
              <p style={{ fontSize: 34, fontWeight: 200, letterSpacing: '-0.02em', lineHeight: 1.2 }}>{toneNames(pc)}</p>
              <div className="mt-4 space-y-1.5">
                {tones.map((t) => (
                  <p key={t.key} style={{ fontSize: 13, color: BODY }}>{t.subtitle}</p>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6" style={{ marginTop: 28 }}>
                <div>
                  <p style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.2em', color: MUTE, marginBottom: 10 }}>BEST METAL</p>
                  <div className="flex flex-wrap gap-2">
                    {(['gold', 'silver'] as const).map((m) => (
                      <Pill key={m} on={pc?.metal === m}>{METAL_LABEL[m]}</Pill>
                    ))}
                  </div>
                </div>
                <div>
                  <p style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.2em', color: MUTE, marginBottom: 10 }}>UNDERTONE</p>
                  <div className="flex flex-wrap gap-2">
                    {(['warm', 'neutral', 'cool'] as const).map((u) => (
                      <Pill key={u} on={pc?.undertone === u}>{UNDERTONE_LABEL[u]}</Pill>
                    ))}
                  </div>
                </div>
              </div>
              {/* 톤마다 대표 팔레트 한 줄 — 자세한 팔레트는 아래 톤별 장에 */}
              <div className="space-y-3" style={{ marginTop: 28 }}>
                {tones.map((t) => (
                  <div key={t.key} className="flex items-center gap-3">
                    <span style={{ width: 110, flexShrink: 0, fontSize: 12, color: SUB }}>{t.name}</span>
                    <div className="flex flex-1 gap-[3px]">
                      {t.palette.flatMap((row) => row.colors.slice(0, 2)).slice(0, 12).map((c, i) => (
                        <span key={`${c}-${i}`} style={{ flex: 1, height: 22, background: c, borderRadius: 2 }} />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </Block>

        {/* 오늘의 컬러 */}
        <Block title="오늘의 컬러" en="TODAY COLOR">
          {picks.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-6">
              {picks.map((p) => {
                const src = hairColorSrc(p);
                const tone = tones.find((t) => t.key === p.tone);
                return (
                  <figure key={`${p.tone}-${p.label}`} className="text-center">
                    <div style={{ aspectRatio: '1', overflow: 'hidden', background: PAPER, borderRadius: 4 }}>
                      {src && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={src} alt={p.label} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                      )}
                    </div>
                    <figcaption style={{ marginTop: 10 }}>
                      <p style={{ fontSize: 15, fontWeight: 600, color: INK }}>{p.label}</p>
                      {tone && <p style={{ marginTop: 2, fontFamily: MONO, fontSize: 9, letterSpacing: '0.16em', color: MUTE }}>{tone.name.toUpperCase()}</p>}
                    </figcaption>
                  </figure>
                );
              })}
            </div>
          )}
          {work.length > 0 && (
            <div className="flex flex-wrap items-center gap-2" style={{ marginTop: picks.length > 0 ? 24 : 0 }}>
              <span style={{ fontSize: 13, color: MUTE, marginRight: 6 }}>오늘의 시술</span>
              {work.map((w) => (
                <span key={w} style={{ display: 'inline-flex', alignItems: 'center', height: 32, padding: '0 12px', borderRadius: 4, border: `1px solid ${INK}`, fontSize: 13, fontWeight: 600 }}>
                  {w}
                </span>
              ))}
            </div>
          )}
          {data.todayDesign?.colorMemo && (
            <p style={{ marginTop: 12, fontSize: 13, color: SUB, lineHeight: 1.7 }}>{data.todayDesign.colorMemo}</p>
          )}
          {tones.length > 0 && (
            <p className="text-center" style={{ marginTop: 28, fontSize: 13, color: BODY, lineHeight: 1.8 }}>
              {name ? `${name}님은 ` : ''}<b style={{ color: INK }}>{toneNames(pc)}</b> 타입이에요.
              <br />
              {picks[0]
                ? <>오늘은 <b style={{ color: INK }}>{picks[0].label}</b> 계열로 피부톤이 가장 맑아 보이는 컬러를 진행했어요.</>
                : '진단 톤 안에서 피부톤이 가장 맑아 보이는 컬러를 진행했어요.'}
            </p>
          )}
        </Block>

        {/* 다음 컬러 방향 */}
        {directions.length > 0 && (
          <Block title="다음 컬러 방향" en="NEXT DIRECTION">
            <div className="flex flex-wrap gap-2">
              {directions.map((d) => (
                <span key={d} style={{ display: 'inline-flex', alignItems: 'center', height: 36, padding: '0 14px', borderRadius: 4, border: `1px solid ${INK}`, background: PAPER, fontSize: 13, fontWeight: 600 }}>
                  {d}
                </span>
              ))}
            </div>
          </Block>
        )}

        {/* 6개월 관리 플랜 — 오늘의 시술에서 자동 계산 */}
        {cycle && cycle.todayServices.length > 0 && (
          <Block title="방문 후 6개월 관리 플랜" en="CARE CYCLE">
            <SixMonthPlanReport cycle={cycle} hideTitle />
          </Block>
        )}

        {/* 디자이너 노트 */}
        <Block title="디자이너 노트" en="PROFESSIONAL NOTE" last={tones.length === 0}>
          <p style={{ fontSize: 15, color: data.afterNote ? INK : '#BBBBBB', lineHeight: 1.8, whiteSpace: 'pre-line' }}>{data.afterNote || '—'}</p>
        </Block>

        {/* 톤별 상세 — 2WAY 리포트와 같은 장 (팔레트 · 스타일링 무드 · 추천 헤어 컬러) */}
        {tones.map((t, i) => (
          <section key={t.key} style={{ paddingTop: 48, marginTop: i === 0 ? 0 : 24, borderTop: `1px solid ${INK}` }}>
            <PersonalColorTonePage tone={t} gender={gender} />
          </section>
        ))}

        <footer className="text-center" style={{ marginTop: 40, paddingTop: 32, borderTop: `1px solid ${INK}` }}>
          <p style={{ fontSize: 12, color: MUTE, lineHeight: 1.8 }}>
            컬러는 고정되지 않습니다.
            <br />
            피부, 모발 컨디션, 계절에 따라 매 방문마다 FIT은 달라질 수 있습니다.
          </p>
          <p style={{ marginTop: 14, fontFamily: MONO, fontSize: 10, letterSpacing: '0.3em', color: SUB }}>MERCI MOMONG</p>
        </footer>
      </div>
    </div>
  );
}
