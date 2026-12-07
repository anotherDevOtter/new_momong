'use client';

// 체형(골격) 시각 블록 — 상담 화면의 밸런스 체크와 리포트의 BODY TYPE 장이 함께 쓴다.
// 리포트(PremiumReportV2)와 톤을 맞추려고 인라인 스타일 토큰을 그대로 따른다.

import React from 'react';
import { motion } from 'motion/react';
import { MONO } from './faceAnalysisData';
import {
  BALANCE_ITEMS, BODY_TYPES, BODY_TYPE_INFO, FIT_GUIDE, STYLING, suggestType, tally,
  type BalanceKey, type BalanceSel, type BodyType, type BodyTypeData,
} from './bodyTypeData';
import { BodySilhouette, FabricSwatch, FlowIcon, GarmentIcon, NecklineIcon, type GarmentKind } from './bodyTypeVisuals';

const G1 = '#111111';
const G3 = '#555550';
const G4 = '#888882';
const G5 = '#AAAAAA';
const G6 = '#CCCCCA';
const G7 = '#E2E2DE';
const G9 = '#F8F8F5';

function Eyebrow({ children }: { children: string }) {
  return <p style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.26em', color: G4, marginBottom: 14 }}>{children}</p>;
}

function Tag({ children, strong, muted }: { children: string; strong?: boolean; muted?: boolean }) {
  return (
    <span
      style={{
        display: 'inline-block', fontSize: 12, lineHeight: 1.4, padding: '5px 11px',
        border: `1px solid ${strong ? G1 : G7}`,
        background: strong ? G1 : muted ? G9 : '#FFFFFF',
        color: strong ? '#FFFFFF' : muted ? G5 : G3,
        textDecoration: muted ? 'line-through' : undefined,
        textDecorationColor: muted ? G6 : undefined,
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </span>
  );
}

// ── 상담 화면: 밸런스 체크 ─────────────────────────────────────────────

/**
 * 부위 6곳 × 3칸. 칸마다 그 체형의 실루엣에 해당 부위를 그어 보여준다 —
 * 글을 읽지 않아도 '어깨가 이렇게 생겼다' 를 그림으로 고른다.
 */
export function BalanceCheck({
  value, onChange, onSuggest, picked = [],
}: {
  value: BalanceSel;
  onChange: (next: BalanceSel) => void;
  /** 체크 결과로 나온 추천 타입을 고를 때 */
  onSuggest?: (t: BodyType) => void;
  /** 골격 차트에서 이미 고른 타입들 */
  picked?: string[];
}) {
  const choose = (key: BalanceKey, t: BodyType) => {
    const next = { ...value };
    if (next[key] === t) delete next[key];
    else next[key] = t;
    onChange(next);
  };
  const checked = Object.keys(value).length;
  const suggested = suggestType(value);
  const votes = tally(value);

  return (
    <div>
      <div className="flex items-baseline justify-between mb-2">
        <h3 className="text-[17px] font-semibold text-[#111111] tracking-[-0.01em]">밸런스 체크</h3>
        <span style={{ fontFamily: MONO, fontSize: 11, color: G4 }}>{checked} / {BALANCE_ITEMS.length}</span>
      </div>
      <p className="text-[13px] text-[#888888] mb-5">부위마다 가장 가까운 그림을 고르면 체형이 정리됩니다.</p>

      <div className="border-t border-[#111111]">
        {BALANCE_ITEMS.map((item) => (
          <div key={item.key} className="grid grid-cols-[44px_1fr] sm:grid-cols-[64px_1fr] items-center gap-2 sm:gap-3 py-3 border-b border-[#EEEEEE]">
            <span className="text-[14px] font-medium text-[#111111]">{item.label}</span>
            <div className="grid grid-cols-3 gap-1.5">
              {BODY_TYPES.map((t) => {
                const on = value[item.key] === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => choose(item.key, t)}
                    aria-pressed={on}
                    className={`flex flex-col items-center gap-2 px-1.5 pt-3 pb-2.5 border transition-colors ${
                      on ? 'bg-[#111111] border-[#111111]' : 'bg-white border-[#E5E5E5] hover:border-[#111111]'
                    }`}
                  >
                    <BodySilhouette type={t} highlight={item.key} size={64} inverted={on} />
                    <span className={`text-[12.5px] leading-snug text-center ${on ? 'text-white font-medium' : 'text-[#555555]'}`}>
                      {item.options[t]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* 결과 — 6칸 중 몇 칸이 어느 타입인지 막대로 */}
      {checked > 0 && (
        <div className="mt-5 grid grid-cols-3 gap-2">
          {BODY_TYPES.map((t) => {
            const top = suggested === t;
            const already = picked.includes(t);
            return (
              <div key={t} className={`p-3 border ${top ? 'border-[#111111]' : 'border-[#EEEEEE]'}`}>
                <div className="flex items-center justify-between mb-2">
                  <span style={{ fontFamily: MONO, fontSize: 10.5, letterSpacing: '0.1em', color: top ? G1 : G4 }}>{BODY_TYPE_INFO[t].en}</span>
                  <span style={{ fontFamily: MONO, fontSize: 11, color: top ? G1 : G5 }}>{votes[t]}</span>
                </div>
                <div className="flex gap-1">
                  {BALANCE_ITEMS.map((_, i) => (
                    <span key={i} className="h-1 flex-1" style={{ background: i < votes[t] ? G1 : '#EEEEEE' }} />
                  ))}
                </div>
                {top && onSuggest && (
                  <button
                    type="button"
                    disabled={already}
                    onClick={() => onSuggest(t)}
                    className={`mt-3 w-full text-[12px] py-1.5 border ${already ? 'border-[#EEEEEE] text-[#AAAAAA]' : 'border-[#111111] text-[#111111] hover:bg-[#111111] hover:text-white'}`}
                  >
                    {already ? '선택됨' : '이 타입 선택'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── 리포트 ────────────────────────────────────────────────────────────

/** 부위마다 3점 눈금 + 그 부위를 그은 실루엣. 고르지 않은 칸은 흐리게. */
export function BalanceProfile({ balance, type }: { balance: BalanceSel; type: BodyType }) {
  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: '92px 1fr 1fr 1fr', paddingBottom: 10, borderBottom: `1px solid ${G7}` }}>
        <span />
        {BODY_TYPES.map((t) => (
          <span key={t} style={{ fontFamily: MONO, fontSize: 8, letterSpacing: '0.16em', color: G5, textAlign: 'center' }}>
            {BODY_TYPE_INFO[t].en}
          </span>
        ))}
      </div>
      {BALANCE_ITEMS.map((item) => {
        const sel = balance[item.key];
        return (
          <div key={item.key} style={{ display: 'grid', gridTemplateColumns: '92px 1fr 1fr 1fr', alignItems: 'center', padding: '10px 0', borderBottom: `1px solid ${G7}` }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <BodySilhouette type={sel ?? type} highlight={item.key} size={44} />
              <span style={{ fontSize: 13, color: G1, fontWeight: 500 }}>{item.label}</span>
            </span>
            {BODY_TYPES.map((t) => {
              const on = sel === t;
              return (
                <div key={t} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 7 }}>
                  <span style={{ width: 9, height: 9, borderRadius: '50%', background: on ? G1 : '#FFFFFF', border: `1px solid ${on ? G1 : G6}` }} />
                  <span style={{ fontSize: 11.5, color: on ? G1 : G5, fontWeight: on ? 600 : 400, textAlign: 'center', lineHeight: 1.35 }}>
                    {item.options[t]}
                  </span>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

const GARMENT_ROW: Record<string, GarmentKind> = { top: 'top', bottom: 'bottom', dress: 'dress' };

/** 핏 가이드 — 줄마다 그림 + 글 */
function FitGuide({ type }: { type: BodyType }) {
  return (
    <div style={{ borderTop: `1px solid ${G1}` }}>
      {FIT_GUIDE.map((row) => {
        const opts = row.options[type];
        const garment = GARMENT_ROW[row.key];
        return (
          <div key={row.key} className="grid grid-cols-[64px_1fr] sm:grid-cols-[88px_1fr]" style={{ alignItems: 'center', gap: 12, padding: '14px 0', borderBottom: `1px solid ${G7}` }}>
            <span style={{ fontSize: 12, color: G4 }}>{row.label}</span>
            {row.key === 'neck' ? (
              // 넥라인은 모양 자체가 정보 — 아이콘마다 이름을 단다
              <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
                {opts.map((o) => (
                  <div key={o} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                    <NecklineIcon name={o} size={46} />
                    <span style={{ fontSize: 13, color: G1 }}>{o}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                {row.key === 'flow' && <FlowIcon type={type} size={40} />}
                {garment && <GarmentIcon kind={garment} type={type} size={48} />}
                <span style={{ fontSize: 14, color: G1, lineHeight: 1.6 }}>{opts.join(' · ')}</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** 확정한 타입의 핏 가이드 + 스타일링 포인트 + 소재 */
export function BodyTypeResult({ type }: { type: BodyType }) {
  const info = BODY_TYPE_INFO[type];
  const styling = STYLING[type];
  return (
    <div>
      <Eyebrow>FIT GUIDE</Eyebrow>
      <div style={{ marginBottom: 48 }}><FitGuide type={type} /></div>

      <Eyebrow>STYLING POINT</Eyebrow>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 sm:gap-6" style={{ marginBottom: 48 }}>
        {[
          { title: '살릴 부위', tags: styling.emphasize, kind: 'strong' as const },
          { title: '피할 스타일링', tags: styling.avoid, kind: 'muted' as const },
          { title: '스타일 키워드', tags: styling.mood, kind: 'plain' as const },
        ].map((g) => (
          <div key={g.title}>
            <p style={{ fontSize: 12, color: G1, fontWeight: 600, marginBottom: 12 }}>{g.title}</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {g.tags.map((t) => (
                <Tag key={t} strong={g.kind === 'strong'} muted={g.kind === 'muted'}>{g.kind === 'plain' ? `#${t}` : t}</Tag>
              ))}
            </div>
          </div>
        ))}
      </div>

      <Eyebrow>FABRIC</Eyebrow>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
        {info.fabrics.map((f) => <FabricSwatch key={f} name={f} size={64} />)}
      </div>
    </div>
  );
}

/** 타입 머리 — 실루엣 + 큰 영문명 + 한 줄 요약 + 키워드 */
export function BodyTypeHeadline({ type, others = [] }: { type: BodyType; others?: BodyType[] }) {
  const info = BODY_TYPE_INFO[type];
  return (
    <div className="grid grid-cols-[1fr_auto] gap-6 sm:gap-10 items-center">
      <div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 14, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 40, fontWeight: 200, color: G1, letterSpacing: '0.02em', lineHeight: 1 }}>{info.en}</span>
          <span style={{ fontSize: 14, color: G4 }}>{info.ko}</span>
        </div>
        <p style={{ fontSize: 14, color: G3, lineHeight: 1.75, marginBottom: 16, maxWidth: 460 }}>{info.summary}</p>
        <p style={{ fontSize: 12, color: G4 }}>{info.keywords.map((k) => `#${k}`).join('  ')}</p>
        {others.length > 0 && (
          <p style={{ fontSize: 12, color: G4, marginTop: 10 }}>
            함께 보이는 타입 · {others.map((t) => BODY_TYPE_INFO[t].ko).join(', ')}
          </p>
        )}
      </div>
      <div style={{ background: G9, padding: '18px 22px' }}>
        <BodySilhouette type={type} size={150} />
      </div>
    </div>
  );
}

/** 리포트 한 장 — BODY TYPE */
export function BodyTypeReportPage({ data }: { data: BodyTypeData }) {
  const hasBalance = Object.keys(data.balance).length > 0;
  return (
    <motion.div key="body" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}>
      <div className="max-w-3xl mx-auto px-5 lg:px-10" style={{ paddingTop: 64, paddingBottom: 80 }}>
        <p className="text-center" style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.26em', color: G4, marginBottom: 12 }}>BODY TYPE</p>
        <h2 style={{ fontSize: 32, fontWeight: 300, color: G1, letterSpacing: '-0.01em', marginBottom: 48 }}>체형 진단과 핏 가이드</h2>

        <div style={{ paddingBottom: 48, marginBottom: 48, borderBottom: `1px solid ${G7}` }}>
          <BodyTypeHeadline type={data.type} others={data.others} />
        </div>

        {hasBalance && (
          <>
            <Eyebrow>BALANCE</Eyebrow>
            <div style={{ marginBottom: 56 }}>
              <BalanceProfile balance={data.balance} type={data.type} />
            </div>
          </>
        )}

        <BodyTypeResult type={data.type} />
      </div>
    </motion.div>
  );
}
