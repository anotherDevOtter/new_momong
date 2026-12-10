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
import { BalanceIcon, BodySilhouette, FabricSwatch, FlowIcon, GarmentIcon, NecklineIcon, SilhouetteShape, type GarmentKind } from './bodyTypeVisuals';
import { AssetImage, bodyAsset } from './bodyAssets';
import { BODY_TAGLINE, SILHOUETTE_NOTE, TYPE_GUIDE, silhouetteOf } from './bodyTypeGuide';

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

/** 부위 이름 — '골반/엉덩이' 처럼 '/' 가 있으면 '/' 뒤에서만 줄을 바꾼다 */
function PartLabel({ label }: { label: string }) {
  const parts = label.split('/');
  return (
    <>
      {parts.map((p, i) => (
        <span key={p} style={{ whiteSpace: 'nowrap', display: 'inline-block' }}>{i < parts.length - 1 ? `${p}/` : p}</span>
      ))}
    </>
  );
}

/**
 * 앞모습 오른쪽에 옆모습 사진도 나란히 보여 줄 부위.
 * 사진은 정사각형이라 몸 양옆에 흰 여백이 많다 — 칸 비율로 양옆만 잘라 몸이 크게 보이게 한다.
 *   box   : 앞·옆 두 장을 담는 칸의 가로:세로
 *   front : 앞모습이 차지하는 가로 비율 (나머지가 옆모습)
 */
const SIDE_LAYOUT: Partial<Record<BalanceKey, { box: string; front: string; side: string }>> = {
  // 골반 앞모습은 손·골반 끝까지 꽉 차서 정사각형 그대로, 옆모습만 좁게
  pelvis: { box: 'aspect-[100/58]', front: 'w-[58%]', side: 'w-[42%]' },
  // 다리는 앞·옆 모두 가운데만 있어 둘 다 좁게 자르고 세로를 키운다
  leg: { box: 'aspect-[5/4]', front: 'w-1/2', side: 'w-1/2' },
};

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
  // 사진 높이 — 6줄(부위)이 세로 한 줄로 한 화면에 다 들어오게 화면 높이에 맞춘다 (가로는 사진 비율대로)
  const photoH = 'clamp(56px, calc((100svh - 200px) / 6 - 30px), 160px)';
  // 칸 가로폭 — 골반/엉덩이를 뺀 부위는 다리(앞+옆, 5:4) 폭에 맞춘다. 좁은 사진은 칸 가운데에 (사진 바탕이 흰색).
  // 골반/엉덩이는 앞+옆(100:58)이 넓어 제 폭 그대로 둔다
  const cellW = (key: BalanceKey) => (key === 'pelvis' ? `calc(${photoH} * 100 / 58)` : `calc(${photoH} * 5 / 4)`);
  const votes = tally(value);

  return (
    <div>
      <div className="flex items-baseline justify-center gap-2 mb-2">
        <h3 className="text-[17px] font-semibold text-[#111111] tracking-[-0.01em]">밸런스 체크</h3>
        <span style={{ fontFamily: MONO, fontSize: 11, color: G4 }}>{checked} / {BALANCE_ITEMS.length}</span>
      </div>
      <p className="text-[13px] text-[#888888] mb-5 text-center">부위마다 가장 가까운 그림을 고르면 체형이 정리됩니다.</p>

      <style>{'.balance-fill img, .balance-fill svg { width: 100% !important; height: 100% !important; display: block; } .balance-fill img { object-fit: cover; }'}</style>
      {/* 부위 이름 + 사진 묶음을 한 덩어리로 가운데에 — 이름은 사진 바로 왼쪽에 같은 줄로 */}
      <div className="border-t border-[#111111]">
       <div className="mx-auto w-fit">
        {BALANCE_ITEMS.map((item) => (
          <div key={item.key} className="grid grid-cols-[56px_auto] sm:grid-cols-[96px_auto] items-center gap-2 py-1.5 border-b border-[#EEEEEE]">
            <span className="text-[13px] sm:text-[14px] font-medium text-[#111111]"><PartLabel label={item.label} /></span>
            <div className="flex gap-1.5">
              {BODY_TYPES.map((t) => {
                const on = value[item.key] === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => choose(item.key, t)}
                    aria-pressed={on}
                    style={{ width: cellW(item.key) }}
                    className={`flex flex-col items-center overflow-hidden border transition-colors ${
                      // 고른 칸 — 검정으로 꽉 채우면 화면이 무거워서 밝은 회색 박스 + 검정 테두리로 표시한다
                      on ? 'bg-[#EEEEEE] border-[#111111]' : 'bg-white border-[#E5E5E5] hover:border-[#111111]'
                    }`}
                  >
                    {/* 사진이 칸 너비를 꽉 채운다 — 넓은 화면에서도 양옆 여백이 생기지 않게 */}
                    {/* 골반·다리는 앞모습만으로 엉덩이 높이·다리 라인이 잘 안 보여 옆모습을 오른쪽에 나란히 */}
                    {(() => {
                      const lay = SIDE_LAYOUT[item.key];
                      // 몸 중심은 전신 사진 양옆·위아래 여백이 커서 코~정강이로 자른 세로 사진(3:5)을 쓴다
                      if (item.key === 'center') {
                        return (
                          <div className="balance-fill aspect-[3/4] overflow-hidden" style={{ height: photoH }}>
                            <AssetImage src={bodyAsset.balanceCenterCrop(t)} alt="" width={360} height={600}>
                              <BalanceIcon part={item.key} type={t} size={240} />
                            </AssetImage>
                          </div>
                        );
                      }
                      if (!lay) {
                        return (
                          <div className="balance-fill aspect-square overflow-hidden" style={{ height: photoH }}>
                            <BalanceIcon part={item.key} type={t} size={240} />
                          </div>
                        );
                      }
                      return (
                        <div className={`flex w-full ${lay.box}`}>
                          <div className={`balance-fill h-full overflow-hidden ${lay.front}`}>
                            <BalanceIcon part={item.key} type={t} size={240} />
                          </div>
                          <div className={`balance-fill h-full overflow-hidden border-l border-[#EEEEEE] ${lay.side}`}>
                            <AssetImage src={bodyAsset.balanceSide(item.key, t)} alt="" width={240} height={240}>{null}</AssetImage>
                          </div>
                        </div>
                      );
                    })()}
                    <span className={`w-full px-1 py-1 text-[11.5px] leading-tight text-center whitespace-nowrap ${on ? 'text-[#111111] font-semibold' : 'text-[#555555]'}`}>
                      {item.options[t]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
       </div>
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
              <BalanceIcon part={item.key} type={sel ?? type} size={44} />
              <span style={{ fontSize: 13, color: G1, fontWeight: 500 }}><PartLabel label={item.label} /></span>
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

// ── 상담 화면: 실루엣 선택 ────────────────────────────────────────────

/** 대표 골격 타입의 세부 실루엣 3가지 중 하나를 고른다 (S·M·O / I·A·Q / T·Y·W) */
export function SilhouettePicker({ type, value, onChange, compact = false }: {
  type: BodyType; value: string | null; onChange: (id: string | null) => void;
  /** 다른 카드 안에 작게 넣을 때 — 제목 작게, 설명 문구 · 영문 이름 생략, 그림 작게 */
  compact?: boolean;
}) {
  const guide = TYPE_GUIDE[type];
  const sel = silhouetteOf(type, value);
  return (
    <div>
      {compact ? (
        <p className="text-[11px] tracking-[0.14em] text-[#999999] mb-1.5">실루엣</p>
      ) : (
        <>
          <div className="flex items-baseline justify-between mb-2">
            <h3 className="text-[17px] font-semibold text-[#111111] tracking-[-0.01em]">실루엣</h3>
            <span style={{ fontFamily: MONO, fontSize: 11, color: G4 }}>{BODY_TYPE_INFO[type].en}</span>
          </div>
          <p className="text-[13px] text-[#888888] mb-5">{SILHOUETTE_NOTE}</p>
        </>
      )}
      <div className="grid grid-cols-3 gap-1.5">
        {guide.silhouettes.map((sh) => {
          const on = value === sh.id;
          return (
            <button
              key={sh.id}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? null : sh.id)}
              className={`flex flex-col items-center ${compact ? 'gap-1.5 pt-1.5 pb-2' : 'gap-3 pt-2 pb-3'} px-1 border transition-colors ${on ? 'border-[#111111] shadow-[inset_0_0_0_1px_#111111]' : 'border-[#E5E5E5] hover:border-[#111111]'}`}
            >
              {/* 그림을 크게 — 칸 안 빈 공간을 줄여 세 실루엣이 한눈에 비교되게 */}
              <SilhouetteShape id={sh.id} active={on || !value} size={compact ? 92 : 200} />
              <span className={`${compact ? 'text-[13px]' : 'text-[15px]'} font-semibold text-[#111111]`}>{sh.label}</span>
              <span className={`${compact ? 'text-[11px] -mt-1' : 'text-[12px] -mt-2'} text-[#888888] text-center break-keep`}>{sh.shape}</span>
            </button>
          );
        })}
      </div>
      {/* 설명 칸 크기 고정 — 세 실루엣 설명을 같은 자리에 겹쳐 두고 고른 것만 보이게 한다.
          칸 높이는 셋 중 가장 긴 내용에 맞춰지므로, 실루엣을 바꿔도 화면이 들썩이지 않는다. */}
      <div className={`grid border border-[#EEEEEE] ${compact ? 'mt-2 p-3' : 'mt-4 p-4 sm:p-5'}`}>
        {guide.silhouettes.map((sh) => {
          const shown = sel?.id === sh.id;
          return (
            <div key={sh.id} aria-hidden={!shown} style={{ gridArea: '1 / 1', visibility: shown ? 'visible' : 'hidden' }}>
              <p className={`text-[13px] text-[#555555] leading-relaxed ${compact ? 'mb-2.5' : 'mb-4'}`}>{sh.desc}</p>
              {/* 상담 중 바로 짚어 줄 수 있게 — 리포트 ITEM 칸과 같은 내용 */}
              <div className={`grid grid-cols-1 sm:grid-cols-2 ${compact ? 'gap-3' : 'gap-4'}`}>
                {[
                  { title: 'Best 아이템', items: sh.best, good: true },
                  { title: 'Worst 아이템', items: sh.worst, good: false },
                ].map((g) => (
                  <div key={g.title}>
                    <p className={`text-[12px] font-semibold ${compact ? 'mb-1.5' : 'mb-2'} ${g.good ? 'text-[#111111]' : 'text-[#999999]'}`}>{g.title}</p>
                    <div className={`flex flex-wrap ${compact ? 'gap-1' : 'gap-1.5'}`}>
                      {g.items.map((it) => (
                        <span key={it} className={`text-[12px] ${compact ? 'px-1.5 py-0.5' : 'px-2 py-1'} border ${g.good ? 'border-[#111111] text-[#111111]' : 'border-[#E5E5E5] text-[#999999]'}`}>
                          {g.good ? '' : '× '}{it}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
        {!sel && (
          <p className="self-center text-center text-[13px] text-[#999999]" style={{ gridArea: '1 / 1' }}>실루엣을 고르면 어울리는 아이템이 여기에 나와요</p>
        )}
      </div>
    </div>
  );
}

// ── 리포트 본문 ──────────────────────────────────────────────────────

/** 타입 머리 — 영문명 · 실루엣 · 2D 특징 목록 + 토르소 그림 */
export function BodyTypeHeadline({ data }: { data: BodyTypeData }) {
  const info = BODY_TYPE_INFO[data.type];
  const guide = TYPE_GUIDE[data.type];
  const sh = silhouetteOf(data.type, data.silhouette);
  return (
    <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-8 sm:gap-12 items-start">
      <div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 44, fontWeight: 200, color: G1, letterSpacing: '0.02em', lineHeight: 1 }}>{info.en}</span>
          <span style={{ fontSize: 15, color: G3 }}>{info.ko}{sh ? ` ${sh.label}` : ''}</span>
        </div>
        {sh && <p style={{ fontSize: 13, color: G4, marginBottom: 18 }}>{sh.shape}</p>}
        <ul style={{ listStyle: 'none', padding: 0, margin: '18px 0 0' }}>
          {guide.traits.map((t, i) => (
            <li key={t} style={{ display: 'flex', gap: 10, fontSize: 13.5, color: i === 0 ? G1 : G3, fontWeight: i === 0 ? 600 : 400, lineHeight: 1.7, padding: '3px 0' }}>
              <span style={{ color: G6 }}>—</span>{t}
            </li>
          ))}
        </ul>
        {data.others.length > 0 && (
          <p style={{ fontSize: 12, color: G4, marginTop: 14 }}>
            함께 보이는 타입 · {data.others.map((t) => BODY_TYPE_INFO[t].ko).join(', ')}
          </p>
        )}
      </div>
      <div className="justify-self-center sm:justify-self-end" style={{ background: G9, padding: '22px 26px' }}>
        <AssetImage src={bodyAsset.type(data.type)} alt={`${BODY_TYPE_INFO[data.type].ko} 체형`} width={150} height={200}>
          <BodySilhouette type={data.type} size={170} />
        </AssetImage>
      </div>
    </div>
  );
}

/** 실루엣 3종 비교 — 고른 것만 진하게 */
function SilhouetteRow({ data }: { data: BodyTypeData }) {
  const guide = TYPE_GUIDE[data.type];
  const sel = silhouetteOf(data.type, data.silhouette);
  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
        {guide.silhouettes.map((sh) => {
          const on = !sel || sel.id === sh.id;
          const picked = sel?.id === sh.id;
          return (
            <div key={sh.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '20px 8px 16px', border: `1px solid ${picked ? G1 : G7}`, background: picked ? '#FFFFFF' : G9 }}>
              <SilhouetteShape id={sh.id} active={on} size={120} />
              <span style={{ fontSize: 15, fontWeight: 600, color: on ? G1 : G5 }}>{sh.label}</span>
              <span style={{ fontSize: 11.5, color: on ? G4 : G6, marginTop: -6 }}>{sh.shape}</span>
            </div>
          );
        })}
      </div>
      {sel ? (
        <div style={{ marginTop: 20 }}>
          <p style={{ fontSize: 14, color: G1, lineHeight: 1.75 }}>{sel.desc}</p>
          <p style={{ fontSize: 12, color: G4, marginTop: 8 }}>대표 연예인 · {sel.celebs.join(' / ')}</p>
        </div>
      ) : null}
      <p style={{ fontSize: 11.5, color: G5, marginTop: 14 }}>{SILHOUETTE_NOTE}</p>
    </div>
  );
}

/** Best / Worst — 두 줄 목록. Worst 는 취소선 없이 × 로만 구분해 읽기 쉽게 */
function BestWorst({ best, worst, bestNote, worstNote, render }: {
  best: string[]; worst: string[]; bestNote?: string; worstNote?: string;
  render?: (name: string, good: boolean) => React.ReactNode;
}) {
  const col = (title: string, note: string | undefined, items: string[], good: boolean) => (
    <div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, paddingBottom: 10, borderBottom: `1px solid ${good ? G1 : G6}`, marginBottom: 12 }}>
        <span style={{ fontSize: 15, fontWeight: 700, color: good ? G1 : G4, letterSpacing: '0.02em' }}>{title}</span>
        {note && <span style={{ fontSize: 12, color: G4 }}>{note}</span>}
      </div>
      {render ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>{items.map((n) => <React.Fragment key={n}>{render(n, good)}</React.Fragment>)}</div>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {items.map((n) => (
            <li key={n} style={{ display: 'flex', alignItems: 'baseline', gap: 10, fontSize: 14, lineHeight: 1.6, padding: '5px 0', color: good ? G1 : G4 }}>
              <span style={{ fontFamily: MONO, fontSize: 11, color: good ? G1 : G5, width: 10 }}>{good ? '○' : '×'}</span>{n}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-10 sm:gap-12">
      {col('Best', bestNote, best, true)}
      {col('Worst', worstNote, worst, false)}
    </div>
  );
}

/** 리포트 한 장 — BODY TYPE */
export function BodyTypeReportPage({ data }: { data: BodyTypeData }) {
  const hasBalance = Object.keys(data.balance).length > 0;
  const guide = TYPE_GUIDE[data.type];
  const sh = silhouetteOf(data.type, data.silhouette);
  const styling = STYLING[data.type];
  const gap = { marginBottom: 64 };
  return (
    <motion.div key="body" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}>
      <div className="max-w-3xl mx-auto px-5 lg:px-10" style={{ paddingTop: 64, paddingBottom: 80 }}>
        <p className="text-center" style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.26em', color: G4, marginBottom: 12 }}>BODY TYPE</p>
        <h2 style={{ fontSize: 32, fontWeight: 300, color: G1, letterSpacing: '-0.01em', marginBottom: 8 }}>체형 진단과 핏 가이드</h2>
        <p style={{ fontSize: 13, color: G4, marginBottom: 48 }}>{BODY_TAGLINE}</p>

        <div style={{ paddingBottom: 48, marginBottom: 56, borderBottom: `1px solid ${G7}` }}>
          <BodyTypeHeadline data={data} />
        </div>

        <Eyebrow>SILHOUETTE</Eyebrow>
        <div style={gap}><SilhouetteRow data={data} /></div>

        {hasBalance && (
          <>
            <Eyebrow>BALANCE</Eyebrow>
            <div style={gap}><BalanceProfile balance={data.balance} type={data.type} /></div>
          </>
        )}

        {sh && (
          <>
            <Eyebrow>{`ITEM · ${BODY_TYPE_INFO[data.type].ko} ${sh.label}`}</Eyebrow>
            <div style={gap}><BestWorst best={sh.best} worst={sh.worst} /></div>
          </>
        )}

        <Eyebrow>FABRIC</Eyebrow>
        <p style={{ fontSize: 14, color: G1, marginBottom: 22 }}>{`< ${guide.fabric.mood} >`}</p>
        <div style={gap}>
          <BestWorst
            best={guide.fabric.best} worst={guide.fabric.worst}
            bestNote={guide.fabric.bestNote} worstNote={guide.fabric.worstNote}
            render={(n, good) => (
              <div style={{ opacity: good ? 1 : 0.55 }}><FabricSwatch name={n} size={60} /></div>
            )}
          />
        </div>

        <Eyebrow>FIT GUIDE</Eyebrow>
        <div style={gap}><FitGuide type={data.type} /></div>

        <Eyebrow>STYLING POINT</Eyebrow>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
          <div>
            <p style={{ fontSize: 12, color: G1, fontWeight: 600, marginBottom: 12 }}>살릴 부위</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{styling.emphasize.map((t) => <Tag key={t} strong>{t}</Tag>)}</div>
          </div>
          <div>
            <p style={{ fontSize: 12, color: G1, fontWeight: 600, marginBottom: 12 }}>스타일 키워드</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{styling.mood.map((t) => <Tag key={t}>{`#${t}`}</Tag>)}</div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
