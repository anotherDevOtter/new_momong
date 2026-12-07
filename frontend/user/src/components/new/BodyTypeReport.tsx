'use client';

// 체형 진단 결과 블록 — 상담 화면(미리보기)과 리포트가 같은 것을 쓴다.
// 리포트(PremiumReportV2)와 톤을 맞추려고 인라인 스타일 토큰을 그대로 따른다.

import React from 'react';
import { motion } from 'motion/react';
import { MONO } from './faceAnalysisData';
import {
  BALANCE_ITEMS, BODY_TYPES, BODY_TYPE_INFO, FIT_GUIDE, STYLING,
  type BodyType, type BodyTypeData, type BalanceSel,
} from './bodyTypeData';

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
        display: 'inline-block',
        fontSize: 12,
        lineHeight: 1.4,
        padding: '5px 11px',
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

/**
 * 밸런스 프로필 — 부위마다 3점 눈금에 고객 위치를 찍는다.
 * 시안의 '밸런스 분석' 을 그대로 옮기되, 고르지 않은 칸은 흐리게 눌러 한눈에 읽히게.
 */
export function BalanceProfile({ balance }: { balance: BalanceSel }) {
  return (
    <div>
      {/* 열 머리 */}
      <div style={{ display: 'grid', gridTemplateColumns: '64px 1fr 1fr 1fr', paddingBottom: 10, borderBottom: `1px solid ${G7}` }}>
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
          <div key={item.key} style={{ display: 'grid', gridTemplateColumns: '64px 1fr 1fr 1fr', alignItems: 'center', padding: '14px 0', borderBottom: `1px solid ${G7}` }}>
            <span style={{ fontSize: 13, color: G1, fontWeight: 500 }}>{item.label}</span>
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

/** 확정한 타입의 핏 가이드 + 스타일링 포인트 + 소재 */
export function BodyTypeResult({ type }: { type: BodyType }) {
  const info = BODY_TYPE_INFO[type];
  const styling = STYLING[type];
  return (
    <div>
      {/* FIT GUIDE — 라벨 | 추천 */}
      <Eyebrow>FIT GUIDE</Eyebrow>
      <div style={{ borderTop: `1px solid ${G1}`, marginBottom: 48 }}>
        {FIT_GUIDE.map((row) => (
          <div key={row.key} className="grid grid-cols-[72px_1fr] sm:grid-cols-[96px_1fr]" style={{ alignItems: 'baseline', gap: 12, padding: '14px 0', borderBottom: `1px solid ${G7}` }}>
            <span style={{ fontSize: 12, color: G4 }}>{row.label}</span>
            <span style={{ fontSize: 14, color: G1, lineHeight: 1.6 }}>
              {row.options[type].join(' · ')}
            </span>
          </div>
        ))}
      </div>

      {/* STYLING POINT — 살릴 것 / 피할 것 / 무드 */}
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

      {/* FABRIC */}
      <Eyebrow>FABRIC</Eyebrow>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {info.fabrics.map((f) => <Tag key={f}>{f}</Tag>)}
      </div>
    </div>
  );
}

/** 타입 머리 — 큰 영문명 + 한글 + 한 줄 요약 + 키워드 */
export function BodyTypeHeadline({ type, compact }: { type: BodyType; compact?: boolean }) {
  const info = BODY_TYPE_INFO[type];
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 14, flexWrap: 'wrap' }}>
        <span style={{ fontSize: compact ? 28 : 40, fontWeight: 200, color: G1, letterSpacing: '0.02em', lineHeight: 1 }}>{info.en}</span>
        <span style={{ fontSize: 14, color: G4 }}>{info.ko}</span>
      </div>
      <p style={{ fontSize: 14, color: G3, lineHeight: 1.75, marginBottom: 16, maxWidth: 520 }}>{info.summary}</p>
      <p style={{ fontSize: 12, color: G4, letterSpacing: '0.02em' }}>
        {info.keywords.map((k) => `#${k}`).join('  ')}
      </p>
    </div>
  );
}

/** 리포트 한 장 — BODY & FIT */
export function BodyTypeReportPage({ data }: { data: BodyTypeData }) {
  return (
    <motion.div key="body" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}>
      <div className="max-w-3xl mx-auto px-5 lg:px-10" style={{ paddingTop: 64, paddingBottom: 80 }}>
        <p className="text-center" style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.26em', color: G4, marginBottom: 12 }}>BODY TYPE</p>
        <h2 style={{ fontSize: 32, fontWeight: 300, color: G1, letterSpacing: '-0.01em', marginBottom: 48 }}>체형 진단과 핏 가이드</h2>

        <div style={{ paddingBottom: 48, marginBottom: 48, borderBottom: `1px solid ${G7}` }}>
          <BodyTypeHeadline type={data.type} />
        </div>

        <Eyebrow>BALANCE</Eyebrow>
        <div style={{ marginBottom: 56 }}>
          <BalanceProfile balance={data.balance} />
        </div>

        <BodyTypeResult type={data.type} />
      </div>
    </motion.div>
  );
}
