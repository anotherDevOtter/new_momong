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
import { AssetImage, bodyAsset, CELEB_PHOTOS, itemPhotos } from './bodyAssets';
import { ItemIcon } from './bodyItemIcons';
import { BODY_TAGLINE, SILHOUETTE_NOTE, TYPE_GUIDE, silhouetteOf } from './bodyTypeGuide';

const G1 = '#111111';
const G3 = '#555550';
const G4 = '#888882';
const G5 = '#AAAAAA';
const G6 = '#CCCCCA';
const G7 = '#E2E2DE';
const G9 = '#F8F8F5';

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
    <div style={{ borderTop: `1px solid ${G7}` }}>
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
// 퍼스널컬러 장(PersonalColorTonePage)과 같은 짜임 — 위에 큰 이름 + 설명 두 칸,
// 아래로 '01 · 영문 라벨 + 한글 제목' 칸이 이어지고, 팁은 연회색 상자에 담는다.

const G8 = '#F2F2EE';

function Label({ children }: { children: React.ReactNode }) {
  return <p style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.24em', color: G4, marginBottom: 8 }}>{children}</p>;
}

/** 번호 라벨 + 한글 제목이 달린 칸 */
function Section({ no, en, title, children }: { no: number; en: string; title: string; children: React.ReactNode }) {
  return (
    <section style={{ paddingTop: 44 }}>
      <Label>{`${String(no).padStart(2, '0')} · ${en}`}</Label>
      <h3 style={{ fontSize: 20, fontWeight: 400, color: G1, marginBottom: 16 }}>{title}</h3>
      {children}
    </section>
  );
}

/** 연회색 팁 상자 — 앞에 굵은 머리말 */
function Note({ head, children }: { head: string; children: React.ReactNode }) {
  return (
    <div style={{ background: G9, padding: '14px 18px', marginTop: 14, fontSize: 12.5, color: G3, lineHeight: 1.75 }}>
      <b style={{ color: G1 }}>{head}</b>&nbsp;&nbsp;{children}
    </div>
  );
}

/** 맨 위 — 타입 이름 · 실루엣 · 핵심 설명 · 살릴 부위 · 키워드 + 체형 사진 */
export function BodyTypeHeadline({ data }: { data: BodyTypeData }) {
  const info = BODY_TYPE_INFO[data.type];
  const guide = TYPE_GUIDE[data.type];
  const sh = silhouetteOf(data.type, data.silhouette);
  const styling = STYLING[data.type];
  return (
    <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-8 sm:gap-10" style={{ paddingBottom: 32, borderBottom: `1px solid ${G7}`, alignItems: 'center' }}>
      <div>
        <Label>BODY TYPE</Label>
        <p style={{ fontSize: 44, fontWeight: 200, letterSpacing: '-0.01em', lineHeight: 1.1, color: G1 }}>
          {info.en}{sh && <b style={{ fontWeight: 600 }}> {sh.label}</b>}
        </p>
        <p style={{ fontSize: 14, color: G3, marginTop: 10 }}>{info.ko}{sh ? ` · ${sh.shape}` : ''}</p>
        <p style={{ fontSize: 13, color: G3, lineHeight: 1.8, marginTop: 18 }}>
          <b style={{ color: G1, fontWeight: 600 }}>{guide.traits[0]}</b>
          {sh ? ` — ${sh.desc}` : ''}
        </p>
        <div style={{ marginTop: 20 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '72px 1fr', gap: 10, alignItems: 'center', padding: '10px 0', borderTop: `1px solid ${G8}` }}>
            <span style={{ fontSize: 12, color: G4 }}>살릴 부위</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{styling.emphasize.map((t) => <Tag key={t} strong>{t}</Tag>)}</div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '72px 1fr', gap: 10, alignItems: 'center', padding: '10px 0', borderTop: `1px solid ${G8}`, borderBottom: `1px solid ${G8}` }}>
            <span style={{ fontSize: 12, color: G4 }}>스타일</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{styling.mood.map((t) => <Tag key={t}>{`#${t}`}</Tag>)}</div>
          </div>
        </div>
        {data.others.length > 0 && (
          <p style={{ fontSize: 12, color: G4, marginTop: 12 }}>
            함께 보이는 타입 · {data.others.map((t) => BODY_TYPE_INFO[t].ko).join(', ')}
          </p>
        )}
      </div>
      <div className="justify-self-center sm:justify-self-end" style={{ background: G9, padding: '16px 18px 12px' }}>
        <TypeFrontSide type={data.type} height={240} />
      </div>
    </div>
  );
}

/** 체형 사진 — 앞모습 + 옆모습 + 뒷모습 나란히 (사진이 없으면 선 그림) */
export function TypeFrontSide({ type, height, labels = true }: { type: BodyType; height: number; labels?: boolean }) {
  const ko = BODY_TYPE_INFO[type].ko;
  // 세 장이 휴대폰 폭에도 들어가게 좁게 — 사진 좌우 여백만 잘린다
  const w = Math.round(height * 0.42);
  const views = [
    { key: 'front', label: 'FRONT', src: bodyAsset.type(type), alt: `${ko} 체형 앞모습` },
    { key: 'side', label: 'SIDE', src: bodyAsset.typeSide(type), alt: `${ko} 체형 옆모습` },
    { key: 'back', label: 'BACK', src: bodyAsset.typeBack(type), alt: `${ko} 체형 뒷모습` },
  ];
  return (
    <div style={{ display: 'flex', gap: 4 }}>
      {views.map((v) => (
        <div key={v.key} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
          <AssetImage src={v.src} alt={v.alt} width={w} height={height}>
            <div style={{ width: w, height, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {v.key === 'front' ? <BodySilhouette type={type} size={height * 0.8} /> : null}
            </div>
          </AssetImage>
          {labels && <span style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.2em', color: G4 }}>{v.label}</span>}
        </div>
      ))}
    </div>
  );
}

/** 골격 특징 — 팔레트 줄처럼 번호 + 한 줄씩 */
function TraitRows({ traits }: { traits: string[] }) {
  return (
    <div>
      {traits.map((t, i) => (
        <div key={t} style={{ display: 'grid', gridTemplateColumns: '36px 1fr', gap: 8, alignItems: 'baseline', padding: '11px 0', borderBottom: `1px solid ${G8}` }}>
          <span style={{ fontFamily: MONO, fontSize: 10, color: G4, letterSpacing: '0.1em' }}>{String(i + 1).padStart(2, '0')}</span>
          <span style={{ fontSize: 13.5, color: G1, lineHeight: 1.7 }}>{t}</span>
        </div>
      ))}
    </div>
  );
}

/** 설명 글 — 문장·쉼표마다 줄을 나누고, 핵심 구절은 굵게 + 형광펜 */
function PointText({ text, points, strong }: { text: string; points: string[]; strong: boolean }) {
  const lines = text.split(/(?<=[.,])\s+/);
  const mark = (line: string) => {
    // 형광펜은 고객이 고른(내) 실루엣에만
    const found = strong ? points.filter((p) => line.includes(p)) : [];
    if (!found.length) return line;
    const re = new RegExp(`(${found.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`);
    return line.split(re).map((part, i) =>
      found.includes(part) ? (
        <b key={i} style={{ fontWeight: 600, color: G1, background: 'linear-gradient(transparent 58%, #FFE98A 58%)', padding: '0 1px' }}>{part}</b>
      ) : <React.Fragment key={i}>{part}</React.Fragment>,
    );
  };
  return <>{lines.map((l, i) => <p key={i} style={{ marginTop: i ? 4 : 0 }}>{mark(l)}</p>)}</>;
}

/** 실루엣 3종 — 고른 것만 진하게 + 설명 상자 */
function SilhouetteRow({ data }: { data: BodyTypeData }) {
  const guide = TYPE_GUIDE[data.type];
  const sel = silhouetteOf(data.type, data.silhouette);
  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
        {guide.silhouettes.map((sh) => {
          const on = !sel || sel.id === sh.id;
          const picked = sel?.id === sh.id;
          return (
            <div key={sh.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '18px 8px 14px', borderRadius: 4, border: `1px solid ${picked ? G1 : G8}` }}>
              <SilhouetteShape id={sh.id} active={on} size={240} />
              <p style={{ fontSize: 13, fontWeight: picked ? 600 : 400, color: on ? G1 : G5, marginTop: 4 }}>{sh.label}</p>
              <p style={{ fontSize: 11, color: on ? G4 : G6, marginTop: -4 }}>{sh.shape}</p>
              {/* 실루엣별 특징 — 고르지 않은 것도 읽을 수 있게 연하게만 */}
              <div style={{ fontSize: 12.5, lineHeight: 1.7, color: picked ? G1 : on ? G3 : G4, marginTop: 6, padding: '12px 4px 0', borderTop: `1px solid ${G8}`, alignSelf: 'stretch', textAlign: 'center', wordBreak: 'keep-all' }}>
                <PointText text={sh.desc} points={sh.point ?? []} strong={picked} />
              </div>
            </div>
          );
        })}
      </div>
      {sel && (CELEB_PHOTOS[sel.id] ? (
        <div style={{ background: G9, padding: '14px 18px 16px', marginTop: 14 }}>
          <b style={{ fontSize: 12.5, color: G1 }}>CELEB</b>
          <span style={{ fontSize: 12, color: G4 }}>&nbsp;&nbsp;{sel.label} 실루엣의 대표 연예인</span>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${CELEB_PHOTOS[sel.id]}, 1fr)`, gap: 8, margin: '12px auto 0', maxWidth: `${(CELEB_PHOTOS[sel.id] ?? 4) * 25}%` }}>
            {sel.celebs.slice(0, CELEB_PHOTOS[sel.id]).map((name, i) => (
              <div key={name}>
                <div style={{ aspectRatio: '3 / 4', overflow: 'hidden', borderRadius: 2, background: '#FFFFFF' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- PDF(html2canvas) 캡처에 그대로 찍히도록 일반 img */}
                  <img src={bodyAsset.celeb(sel.id, i + 1)} alt={name} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                </div>
                <p style={{ fontSize: 12, color: G1, textAlign: 'center', marginTop: 6 }}>{name}</p>
              </div>
            ))}
          </div>
          {sel.celebs.length > (CELEB_PHOTOS[sel.id] ?? 0) && (
            <p style={{ fontSize: 12, color: G3, marginTop: 10 }}>{sel.celebs.slice(CELEB_PHOTOS[sel.id]).join(' · ')}</p>
          )}
        </div>
      ) : (
        <Note head="CELEB">{sel.celebs.join(' · ')}</Note>
      ))}
      <p style={{ fontSize: 11.5, color: G4, marginTop: 10 }}>{SILHOUETTE_NOTE}</p>
    </div>
  );
}

/** Best / Worst — 나란한 두 카드 */
function BestWorst({ best, worst, bestNote, worstNote, render, tiles, photos }: {
  best: string[]; worst: string[]; bestNote?: string; worstNote?: string;
  render?: (name: string, good: boolean) => React.ReactNode;
  /** 아이템마다 옷 그림 + 이름 칸 */
  tiles?: boolean;
  /** 아이템 사진 — 있으면 선 그림 대신 사진 */
  photos?: (name: string) => string[];
}) {
  // 아이템 칸 — 누르면 아래 보기 칸에 크게. best 다음 worst 순서로 이전/다음 넘김
  const all = [...best.map((n) => ({ n, good: true })), ...worst.map((n) => ({ n, good: false }))];
  const [sel, setSel] = React.useState<number | null>(null);
  const viewRef = React.useRef<HTMLDivElement>(null);
  // 고르면 보기 칸이 화면 밖일 때만 살짝 내려 준다 (모바일에서 카드 아래에 있음)
  React.useEffect(() => { if (sel !== null) viewRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [sel]);
  const col = (items: string[], note: string | undefined, good: boolean) => (
    <div style={{ border: `1px solid ${good ? G1 : G8}`, borderRadius: 4, padding: '18px 20px', background: good ? '#FFFFFF' : G9 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 12 }}>
        <span style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.2em', fontWeight: 700, color: good ? G1 : G4 }}>{good ? 'BEST' : 'WORST'}</span>
        {note && <span style={{ fontSize: 12, color: G4 }}>{note}</span>}
      </div>
      {tiles ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(88px, 1fr))', gap: '10px 6px' }}>
          {items.map((n) => {
            const idx = all.findIndex((a) => a.n === n && a.good === good);
            const on = sel === idx;
            return (
              <button
                key={n}
                type="button"
                onClick={() => setSel(on ? null : idx)}
                aria-pressed={on}
                style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, textAlign: 'center',
                  padding: '8px 4px', borderRadius: 4, cursor: 'pointer', background: on ? (good ? G9 : '#FFFFFF') : 'transparent',
                  border: `1px solid ${on ? (good ? G1 : G4) : 'transparent'}`,
                }}
              >
                {photos?.(n)[0] ? (
                  <div style={{ position: 'relative', width: '100%' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photos(n)[0]} alt={n} loading="lazy" style={{ display: 'block', width: '100%', aspectRatio: '3 / 4', objectFit: 'cover', borderRadius: 2, filter: good ? undefined : 'grayscale(0.35)', opacity: good ? 1 : 0.85 }} />
                    {!good && <span style={{ position: 'absolute', right: 4, top: 4, width: 18, height: 18, borderRadius: 9, background: 'rgba(255,255,255,0.92)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, lineHeight: 1, color: G3 }}>×</span>}
                  </div>
                ) : (
                  <div style={{ position: 'relative', opacity: good ? 1 : 0.8 }}>
                    <ItemIcon name={n} size={56} color={good ? G1 : G4} />
                    {!good && <span style={{ position: 'absolute', right: -4, top: -4, fontSize: 12, lineHeight: 1, color: G3 }}>×</span>}
                  </div>
                )}
                <span style={{ fontSize: 11.5, lineHeight: 1.45, color: good ? G1 : G3, wordBreak: 'keep-all', fontWeight: on ? 600 : 400 }}>{n}</span>
              </button>
            );
          })}
        </div>
      ) : render ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>{items.map((n) => <React.Fragment key={n}>{render(n, good)}</React.Fragment>)}</div>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {items.map((n) => (
            <li key={n} style={{ display: 'flex', alignItems: 'baseline', gap: 10, fontSize: 13.5, lineHeight: 1.6, padding: '4px 0', color: good ? G1 : G3 }}>
              <span style={{ fontSize: 11, color: good ? G1 : G5, width: 10 }}>{good ? '○' : '×'}</span>{n}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
  const cur = sel !== null ? all[sel] : null;
  const go = (d: number) => setSel((s) => (s === null ? 0 : (s + d + all.length) % all.length));
  const navBtn: React.CSSProperties = { fontSize: 12, color: G1, padding: '8px 14px', border: `1px solid ${G7}`, borderRadius: 4, background: '#FFFFFF', cursor: 'pointer' };
  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-2" style={{ gap: 10 }}>
        {col(best, bestNote, true)}
        {col(worst, worstNote, false)}
      </div>
      {tiles && !cur && (
        <p data-html2canvas-ignore style={{ fontSize: 11.5, color: G4, marginTop: 10 }}>아이템을 누르면 크게 볼 수 있어요</p>
      )}
      {tiles && cur && (
        <div ref={viewRef} className="grid grid-cols-1 sm:grid-cols-[220px_1fr]" style={{ gap: 20, marginTop: 12, border: `1px solid ${cur.good ? G1 : G8}`, borderRadius: 4, padding: 20, alignItems: 'center' }}>
          {photos?.(cur.n).length ? (
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${photos(cur.n).length}, 1fr)`, gap: 4, position: 'relative' }}>
              {photos(cur.n).map((src) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={src} src={src} alt={cur.n} style={{ display: 'block', width: '100%', aspectRatio: '3 / 4', objectFit: 'cover', borderRadius: 2 }} />
              ))}
              {!cur.good && <span style={{ position: 'absolute', right: 8, top: 8, width: 26, height: 26, borderRadius: 13, background: 'rgba(255,255,255,0.92)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, color: G3 }}>×</span>}
            </div>
          ) : (
            <div style={{ background: G9, height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
              <ItemIcon name={cur.n} size={160} color={cur.good ? G1 : G4} />
              {!cur.good && <span style={{ position: 'absolute', right: 14, top: 10, fontSize: 22, color: G3 }}>×</span>}
            </div>
          )}
          <div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
              <span style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.2em', fontWeight: 700, color: cur.good ? G1 : G4 }}>{cur.good ? 'BEST' : 'WORST'}</span>
              <span style={{ fontFamily: MONO, fontSize: 10, color: G4 }}>{(sel ?? 0) + 1} / {all.length}</span>
            </div>
            <p style={{ fontSize: 24, fontWeight: 300, color: G1, marginTop: 10, lineHeight: 1.35, wordBreak: 'keep-all' }}>{cur.n}</p>
            <p style={{ fontSize: 12.5, color: G3, marginTop: 8 }}>{cur.good ? '체형을 살려 주는 아이템이에요' : '이 체형에서는 피하는 게 좋은 아이템이에요'}</p>
            <div style={{ display: 'flex', gap: 8, marginTop: 20 }}>
              <button type="button" onClick={() => go(-1)} style={navBtn}>← 이전</button>
              <button type="button" onClick={() => go(1)} style={navBtn}>다음 →</button>
              <button type="button" onClick={() => setSel(null)} style={{ ...navBtn, color: G4, marginLeft: 'auto' }}>닫기</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** 리포트 한 장 — BODY TYPE */
export function BodyTypeReportPage({ data }: { data: BodyTypeData }) {
  const hasBalance = Object.keys(data.balance).length > 0;
  const guide = TYPE_GUIDE[data.type];
  const sh = silhouetteOf(data.type, data.silhouette);
  let no = 0;
  const next = () => ++no;
  return (
    <motion.div key="body" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}>
      <div className="max-w-3xl mx-auto px-5 lg:px-10" style={{ paddingTop: 64, paddingBottom: 80, background: '#FFFFFF', color: G1 }}>
        <BodyTypeHeadline data={data} />

        <Section no={next()} en="FEATURES" title="골격 특징">
          <TraitRows traits={guide.traits.slice(1)} />
          <Note head="TIP">{BODY_TAGLINE}</Note>
        </Section>

        <Section no={next()} en="SILHOUETTE" title="나의 실루엣">
          <SilhouetteRow data={data} />
        </Section>

        {hasBalance && (
          <Section no={next()} en="BALANCE" title="부위별 밸런스">
            <BalanceProfile balance={data.balance} type={data.type} />
          </Section>
        )}

        {sh && (
          <Section no={next()} en="ITEM" title="어울리는 아이템">
            <BestWorst best={sh.best} worst={sh.worst} tiles photos={(n) => itemPhotos(sh.id, n)} />
          </Section>
        )}

        <Section no={next()} en="FABRIC" title="어울리는 소재">
          <BestWorst
            best={guide.fabric.best} worst={guide.fabric.worst}
            bestNote={guide.fabric.bestNote} worstNote={guide.fabric.worstNote}
            render={(n, good) => (
              <div style={{ opacity: good ? 1 : 0.6 }}><FabricSwatch name={n} size={56} /></div>
            )}
          />
          <Note head="MOOD">{guide.fabric.mood}</Note>
        </Section>

        <Section no={next()} en="FIT GUIDE" title="핏 가이드">
          <FitGuide type={data.type} />
        </Section>
      </div>
    </motion.div>
  );
}
