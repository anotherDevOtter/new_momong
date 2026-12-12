'use client';

// 체형(골격) 시각 블록 — 상담 화면의 밸런스 체크와 리포트의 BODY TYPE 장이 함께 쓴다.
// 리포트(PremiumReportV2)와 톤을 맞추려고 인라인 스타일 토큰을 그대로 따른다.

import React from 'react';
import { motion } from 'motion/react';
import { MONO } from './faceAnalysisData';
import {
  balanceItemsOf, BODY_TYPES, BODY_TYPE_INFO, FIT_GUIDE, STYLING, suggestType, tally,
  type BalanceKey, type BalanceSel, type BodyType, type BodyTypeData,
} from './bodyTypeData';
import { BalanceIcon, BodySilhouette, FabricSwatch, FlowIcon, GarmentIcon, NecklineIcon, SilhouetteShape, type GarmentKind } from './bodyTypeVisuals';
import { AssetImage, bodyAsset, CELEB_PHOTOS, itemPhotos, MALE_CELEB_PHOTOS, maleItemPhotos } from './bodyAssets';
import { ItemIcon } from './bodyItemIcons';
import { BODY_TAGLINE, SILHOUETTE_NOTE, TYPE_GUIDE, silhouetteOf } from './bodyTypeGuide';
import { MALE_FIT_GUIDE, MALE_STYLING, MALE_TYPE_GUIDE, maleSilhouetteOf } from './bodyTypeGuideMale';

/** 남자 고객이면 남자용 가이드(문구·아이템·소재·핏) */
const guideOf = (d: BodyTypeData) => (d.male ? MALE_TYPE_GUIDE : TYPE_GUIDE)[d.type];
const silOf = (d: BodyTypeData) => (d.male ? maleSilhouetteOf : silhouetteOf)(d.type, d.silhouette);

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

/** 부위 이름 아래 작은 글 — 어느 방향 사진인지 */
const VIEW_NOTE: Partial<Record<BalanceKey, string>> = { pelvis: '앞모습', leg: '뒷모습' };
/** 남자 — 가슴·쇄골, 허리·엉덩이는 옆모습에서 잘랐다 */
const MALE_VIEW_NOTE: Partial<Record<BalanceKey, string>> = { chest: '옆모습', pelvis: '옆모습' };

/** 칸 사진 — 부위마다 가장 잘 보이는 한 장 */
function balancePhoto(key: BalanceKey, t: BodyType, male = false) {
  if (male) return bodyAsset.male.balance(key, t);
  if (key === 'center') return bodyAsset.balanceCenterCrop(t); // 목부터 보이게 자른 세로 사진
  if (key === 'leg') return bodyAsset.balanceLegBack(t); // 다리는 뒷모습이 라인이 잘 보인다
  return bodyAsset.balance(key, t);
}

/**
 * 밸런스 체크 — 세 타입을 세로줄로 세우고, 부위 사진을 그 타입 아래에 줄 맞춰 둔다.
 * 부위마다 한 칸을 고르면 줄마다 개수가 쌓이고, 가장 많은 타입을 아래에 알려 준다.
 */
export function BalanceCheck({
  value, onChange, male = false,
}: {
  value: BalanceSel;
  onChange: (next: BalanceSel) => void;
  /** 남자 고객 — 남자 부위(목·어깨·가슴쇄골·허리엉덩이·다리무릎·손목)와 남자 사진 */
  male?: boolean;
}) {
  const ITEMS = balanceItemsOf(male);
  const NOTE = male ? MALE_VIEW_NOTE : VIEW_NOTE;
  const choose = (key: BalanceKey, t: BodyType) => {
    const next = { ...value };
    if (next[key] === t) delete next[key];
    else next[key] = t;
    onChange(next);
  };
  const checked = Object.keys(value).length;
  const suggested = suggestType(value);
  const votes = tally(value);
  const cols = 'grid grid-cols-[56px_1fr_1fr_1fr] gap-1.5';

  return (
    <div className="mx-auto" style={{ maxWidth: 500 }}>
      <div className="flex flex-col items-center gap-0.5 pb-1.5 border-b border-[#111111]">
        <h3 className="text-[15px] font-semibold text-[#111111] tracking-[-0.01em]">밸런스 체크</h3>
        <span className="text-[12px] text-[#999999]">{checked} / {ITEMS.length} 완료</span>
      </div>

      <style>{'.balance-cell img, .balance-cell svg { width: 100% !important; height: 100% !important; display: block; } .balance-cell img { object-fit: cover; }'}</style>
      {/* 맨 위 — 타입 이름. 아래 사진 줄과 칸을 맞춘다 */}
      <div className={`${cols} pt-2 pb-1 border-b border-[#F0F0F0]`}>
        <span />
        {BODY_TYPES.map((t) => (
          <span key={t} className="text-center text-[10px] font-bold tracking-[0.14em] text-[#111111]">{BODY_TYPE_INFO[t].en}</span>
        ))}
      </div>

      {ITEMS.map((item) => (
        <div key={item.key} className={`${cols} items-center py-1 border-b border-[#F0F0F0]`}>
          <span className="text-center text-[12px] font-semibold leading-tight text-[#111111]">
            <PartLabel label={item.label} />
            {NOTE[item.key] && <span className="block mt-0.5 text-[9.5px] font-normal text-[#999999]">{NOTE[item.key]}</span>}
          </span>
          {BODY_TYPES.map((t) => {
            const on = value[item.key] === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => choose(item.key, t)}
                aria-pressed={on}
                className={`overflow-hidden rounded-lg text-center transition-colors ${
                  // 고른 칸 — 검정 테두리 + 반투명 검정 박스
                  on ? 'border border-[#111111] bg-[rgba(17,17,17,0.06)]' : 'border border-[#EEEEEE] bg-white hover:border-[#111111]'
                }`}
              >
                <div className={`balance-cell w-full overflow-hidden ${item.key === 'center' ? 'aspect-square [&_img]:[object-position:center_15%]' : 'aspect-[5/4]'}`}>
                  <AssetImage src={balancePhoto(item.key, t, male)} alt="" width={240} height={240}>
                    <BalanceIcon part={item.key} type={t} size={240} male={male} />
                  </AssetImage>
                </div>
                <span className={`block px-0.5 py-1 text-[11px] leading-tight whitespace-nowrap ${on ? 'bg-[rgba(17,17,17,0.12)] text-[#111111] font-bold' : 'text-[#666666]'}`}>
                  {item.options[t]}
                </span>
              </button>
            );
          })}
        </div>
      ))}

      {/* 결과 — 줄마다 몇 칸 골랐는지 */}
      <div className={`${cols} pt-2 border-t border-[#111111]`}>
        <span />
        {BODY_TYPES.map((t) => (
          <div key={t} className="text-center">
            <span className={`text-[17px] font-bold ${suggested === t ? 'text-[#111111]' : 'text-[#555555]'}`}>{votes[t]}</span>
            <span className="text-[10px] text-[#999999]"> / {ITEMS.length}</span>
            <div className="relative h-1 mx-2 mt-1 rounded-sm bg-[#EEEEEE]">
              <span className="absolute left-0 top-0 h-1 rounded-sm bg-[#111111]" style={{ width: `${(votes[t] / ITEMS.length) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>

      {suggested && (
        <div className="mt-3 [container-type:inline-size]">
          {/* 한 줄로 — 칸 너비에 맞춰 글자 크기가 줄어든다 (최대 12.5px) */}
          <p className="rounded-[10px] border border-[#111111] px-2 py-2.5 text-center whitespace-nowrap text-[min(12.5px,calc((100cqi-20px)/38))] leading-[1.5] text-[#111111]">
            체크가 가장 많은 타입은 <b className="tracking-[0.1em]">{BODY_TYPE_INFO[suggested].en}</b> 예요. 실루엣 타입 탭에서 어울리는 실루엣을 골라 주세요.
          </p>
        </div>
      )}
    </div>
  );
}

// ── 리포트 ────────────────────────────────────────────────────────────

/** 부위마다 3점 눈금 + 그 부위를 그은 실루엣. 고르지 않은 칸은 흐리게. */
export function BalanceProfile({ balance, type, male = false }: { balance: BalanceSel; type: BodyType; male?: boolean }) {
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
      {balanceItemsOf(male).map((item) => {
        const sel = balance[item.key];
        return (
          <div key={item.key} style={{ display: 'grid', gridTemplateColumns: '92px 1fr 1fr 1fr', alignItems: 'center', padding: '10px 0', borderBottom: `1px solid ${G7}` }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <BalanceIcon part={item.key} type={sel ?? type} size={44} male={male} />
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

const GARMENT_ROW: Record<string, GarmentKind> = { top: 'top', sleeve: 'sleeve', bottom: 'bottom', dress: 'dress' };
/** 남자 핏 가이드는 소매·아우터 줄에도 그림 */
const MALE_GARMENT_ROW: Record<string, GarmentKind> = { top: 'top', sleeve: 'sleeve', bottom: 'bottom', outer: 'outer' };

/** 핏 가이드 — 줄마다 그림 + 글 */
function FitGuide({ type, male = false }: { type: BodyType; male?: boolean }) {
  return (
    <div style={{ borderTop: `1px solid ${G7}` }}>
      {(male ? MALE_FIT_GUIDE : FIT_GUIDE).map((row) => {
        const opts = row.options[type];
        const garment = (male ? MALE_GARMENT_ROW : GARMENT_ROW)[row.key];
        return (
          <div key={row.key} className="grid grid-cols-[64px_1fr] sm:grid-cols-[88px_1fr]" style={{ alignItems: 'center', gap: 12, padding: '14px 0', borderBottom: `1px solid ${G7}` }}>
            <span style={{ fontSize: 12, color: G4 }}>{row.label}</span>
            {row.key === 'neck' ? (
              // 넥라인은 모양 자체가 정보 — 아이콘마다 이름을 단다
              <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
                {opts.map((o) => (
                  <div key={o} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                    <AssetImage src={bodyAsset.neck(o, male)} alt={o} width={46} height={46}>
                      <NecklineIcon name={o} size={46} />
                    </AssetImage>
                    <span style={{ fontSize: 13, color: G1 }}>{o}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                {row.key === 'flow' && <FlowIcon type={type} size={40} />}
                {/* 남자는 남자 옷 그림 (웨이브 하의는 치마 대신 턱 팬츠) */}
                {garment && (
                  <AssetImage src={bodyAsset.garment(garment, type, male)} alt={opts[0]} width={48} height={48}>
                    <GarmentIcon kind={garment} type={type} size={48} male={male} />
                  </AssetImage>
                )}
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
export function SilhouettePicker({ type, value, onChange, compact = false, male = false, title = '실루엣', shapeSize, itemsBelow = false }: {
  type: BodyType; value: string | null; onChange: (id: string | null) => void;
  /** 남자 고객 — 남자용 실루엣(골격마다 2개) */
  male?: boolean;
  /** 다른 카드 안에 작게 넣을 때 — 제목 작게, 설명 문구 · 영문 이름 생략, 그림 작게 */
  compact?: boolean;
  /** compact 일 때 위 작은 제목 */
  title?: string;
  /** 실루엣 그림 크기 — 기본 compact 92 · 보통 200 */
  shapeSize?: number;
  /** 아이템을 아래 결과 칸에서 사진으로 보여줄 때 — 설명 상자에는 설명 문장만 */
  itemsBelow?: boolean;
}) {
  const guide = (male ? MALE_TYPE_GUIDE : TYPE_GUIDE)[type];
  const sel = (male ? maleSilhouetteOf : silhouetteOf)(type, value);
  return (
    <div>
      {compact ? (
        <p className="text-[11px] tracking-[0.14em] text-[#999999] mb-1.5">{title}</p>
      ) : (
        <>
          <div className="flex items-baseline justify-between mb-2">
            <h3 className="text-[17px] font-semibold text-[#111111] tracking-[-0.01em]">실루엣</h3>
            <span style={{ fontFamily: MONO, fontSize: 11, color: G4 }}>{BODY_TYPE_INFO[type].en}</span>
          </div>
          <p className="text-[13px] text-[#888888] mb-5">{SILHOUETTE_NOTE}</p>
        </>
      )}
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${guide.silhouettes.length}, 1fr)` }}>
        {guide.silhouettes.map((sh) => {
          const on = sel?.id === sh.id;
          return (
            <button
              key={sh.id}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? null : sh.id)}
              className={`flex flex-col items-center ${compact ? 'gap-1.5 pt-1.5 pb-2' : 'gap-3 pt-2 pb-3'} px-1 border transition-colors ${on ? 'border-[#111111]' : 'border-[#E5E5E5] hover:border-[#111111]'}`}
            >
              {/* 그림을 크게 — 칸 안 빈 공간을 줄여 세 실루엣이 한눈에 비교되게 */}
              <SilhouetteShape id={sh.id} active={on || !value} size={shapeSize ?? (compact ? 92 : 200)} male={male} />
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
            <div key={sh.id} aria-hidden={!shown} className="self-center" style={{ gridArea: '1 / 1', visibility: shown ? 'visible' : 'hidden' }}>
              {/* 아이템이 아래로 빠지면 설명 한 줄만 남으니 아래 여백 없이 칸 위아래 가운데에 */}
              <p className={`text-[13px] text-[#555555] leading-relaxed ${itemsBelow ? '' : compact ? 'mb-2.5' : 'mb-4'}`}>{sh.desc}</p>
              {/* 상담 중 바로 짚어 줄 수 있게 — 리포트 ITEM 칸과 같은 내용 */}
              {!itemsBelow && <div className={`grid grid-cols-1 sm:grid-cols-2 ${compact ? 'gap-3' : 'gap-4'}`}>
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
              </div>}
            </div>
          );
        })}
        {!sel && (
          <p className="self-center text-center text-[13px] text-[#999999]" style={{ gridArea: '1 / 1' }}>{itemsBelow ? '실루엣을 고르면 어울리는 셀럽 · 아이템이 아래에 나와요' : '실루엣을 고르면 어울리는 아이템이 여기에 나와요'}</p>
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
  const guide = guideOf(data);
  const sh = silOf(data);
  const styling = (data.male ? MALE_STYLING : STYLING)[data.type];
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
      {/* 체형 사진 — 남자 고객은 남자 3D 모델 */}
      <div className="justify-self-center sm:justify-self-end" style={{ border: `1px solid ${G7}`, borderRadius: 4, padding: '16px 18px 12px' }}>
        <TypeFrontSide type={data.type} height={240} male={data.male} />
      </div>
    </div>
  );
}

/** 체형 사진 — 앞모습 + 옆모습 + 뒷모습 나란히 (사진이 없으면 선 그림) */
export function TypeFrontSide({ type, height, labels = true, male = false }: { type: BodyType; height: number; labels?: boolean; male?: boolean }) {
  const ko = BODY_TYPE_INFO[type].ko;
  // 남자 고객은 남자 3D 모델 사진
  const A = male ? bodyAsset.male : bodyAsset;
  // 세 장이 휴대폰 폭에도 들어가게 좁게 — 사진 좌우 여백만 잘린다
  const w = Math.round(height * 0.42);
  const views = [
    { key: 'front', label: 'FRONT', src: A.type(type), alt: `${ko} 체형 앞모습` },
    { key: 'side', label: 'SIDE', src: A.typeSide(type), alt: `${ko} 체형 옆모습` },
    { key: 'back', label: 'BACK', src: A.typeBack(type), alt: `${ko} 체형 뒷모습` },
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

/** 고른 실루엣의 대표 연예인 — 사진이 있으면 사진, 없으면 이름만 */
function CelebBlock({ data }: { data: BodyTypeData }) {
  const sel = silOf(data);
  if (!sel) return null;
  // 연예인 사진 — 남자 고객은 남자 연예인 사진
  const PHOTOS = data.male ? MALE_CELEB_PHOTOS : CELEB_PHOTOS;
  const celebSrc = data.male ? bodyAsset.male.celeb : bodyAsset.celeb;
  const celebN = PHOTOS[sel.id] ?? 0;
  return celebN ? (
        <div style={{ background: G9, padding: '14px 18px 16px', marginTop: 14 }}>
          <b style={{ fontSize: 12.5, color: G1 }}>CELEB</b>
          <span style={{ fontSize: 12, color: G4 }}>&nbsp;&nbsp;{sel.label} 실루엣의 대표 연예인</span>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${PHOTOS[sel.id]}, 1fr)`, gap: 8, margin: '12px auto 0', maxWidth: `${(PHOTOS[sel.id] ?? 4) * 25}%` }}>
            {sel.celebs.slice(0, PHOTOS[sel.id]).map((name, i) => (
              <div key={name}>
                <div style={{ aspectRatio: '3 / 4', overflow: 'hidden', borderRadius: 2, background: '#FFFFFF' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- PDF(html2canvas) 캡처에 그대로 찍히도록 일반 img */}
                  <img src={celebSrc(sel.id, i + 1)} alt={name} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                </div>
                <p style={{ fontSize: 12, color: G1, textAlign: 'center', marginTop: 6 }}>{name}</p>
              </div>
            ))}
          </div>
          {sel.celebs.length > (PHOTOS[sel.id] ?? 0) && (
            <p style={{ fontSize: 12, color: G3, marginTop: 10 }}>{sel.celebs.slice(PHOTOS[sel.id]).join(' · ')}</p>
          )}
        </div>
      ) : sel.celebs.length > 0 && (
        <Note head="CELEB">{sel.celebs.join(' · ')}</Note>
      );
}

/** 실루엣 3종 — 고른 것만 진하게 + 설명 상자. children 은 실루엣 카드와 셀럽 사이에 들어간다(부위별 밸런스) */
function SilhouetteRow({ data, children }: { data: BodyTypeData; children?: React.ReactNode }) {
  const guide = guideOf(data);
  const sel = silOf(data);
  return (
    <div>
      {/* 여자는 실루엣 3개, 남자는 2개 */}
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${guide.silhouettes.length}, 1fr)`, gap: 10 }}>
        {guide.silhouettes.map((sh) => {
          const on = !sel || sel.id === sh.id;
          const picked = sel?.id === sh.id;
          return (
            <div key={sh.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '18px 8px 14px', borderRadius: 4, border: `1px solid ${picked ? G1 : G8}` }}>
              {/* 3D 사진은 여자 모델이라 남자 고객은 남자용 선 그림만 */}
              <SilhouetteShape id={sh.id} active={on} size={240} male={data.male} />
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
      {children}
      {sel && <CelebBlock data={data} />}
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
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px 20px' }}>{items.map((n) => <React.Fragment key={n}>{render(n, good)}</React.Fragment>)}</div>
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
  const view = tiles && cur ? (
        <div ref={viewRef} className="grid grid-cols-1 sm:grid-cols-[220px_1fr]" style={{ gap: 20, border: `1px solid ${cur.good ? G1 : G8}`, borderRadius: 4, padding: 20, alignItems: 'center' }}>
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
  ) : null;
  return (
    <div>
      {/* 아이템 사진은 BEST 위 · WORST 아래로 쌓는다 (나란히 두면 사진이 좁게 두 줄로 밀림) */}
      {/* 크게 보기 칸 — BEST 아이템은 BEST 바로 아래, WORST 아이템은 WORST 바로 아래에 연다 */}
      <div className={tiles ? 'grid grid-cols-1' : 'grid grid-cols-1 sm:grid-cols-2'} style={{ gap: 10 }}>
        {col(best, bestNote, true)}
        {cur?.good && view}
        {col(worst, worstNote, false)}
        {cur && !cur.good && view}
      </div>
      {tiles && !cur && (
        <p data-html2canvas-ignore style={{ fontSize: 11.5, color: G4, marginTop: 10 }}>아이템을 누르면 크게 볼 수 있어요</p>
      )}
    </div>
  );
}

/** 리포트 한 장 — BODY TYPE */
export function BodyTypeReportPage({ data }: { data: BodyTypeData }) {
  const hasBalance = Object.keys(data.balance).length > 0;
  const guide = guideOf(data);
  const sh = silOf(data);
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
          <SilhouetteRow data={data}>
            {/* 부위별 밸런스 — 실루엣 카드와 셀럽 사이 */}
            {hasBalance && (
              <div style={{ marginTop: 28 }}>
                <b style={{ fontSize: 12.5, color: G1 }}>BALANCE</b>
                <span style={{ fontSize: 12, color: G4 }}>&nbsp;&nbsp;부위별 밸런스</span>
                <div style={{ marginTop: 10 }}>
                  <BalanceProfile balance={data.balance} type={data.type} male={data.male} />
                </div>
              </div>
            )}
          </SilhouetteRow>
        </Section>

        {sh && (
          <Section no={next()} en="ITEM" title="어울리는 아이템">
            <BestWorst best={sh.best} worst={sh.worst} tiles photos={(n) => (data.male ? maleItemPhotos : itemPhotos)(sh.id, n)} />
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
          <FitGuide type={data.type} male={data.male} />
        </Section>
      </div>
    </motion.div>
  );
}

/**
 * 골격 이미지 분석 화면 — 실루엣을 고르면 바로 아래에 리포트와 같은 결과(셀럽 · 아이템 · 소재 · 핏 가이드)를 보여준다.
 * 내용과 모양은 리포트 BODY TYPE 장의 같은 칸을 그대로 쓴다.
 */
export function SilhouetteResultPreview({ data }: { data: BodyTypeData }) {
  const guide = guideOf(data);
  const sh = silOf(data);
  if (!sh) return null;
  let no = 0;
  const next = () => ++no;
  return (
    <div style={{ color: G1 }}>
      {sh.celebs.length > 0 && (
        <Section no={next()} en="CELEB" title={`${sh.label} 실루엣 셀럽`}>
          <CelebBlock data={data} />
        </Section>
      )}
      <Section no={next()} en="ITEM" title="어울리는 아이템">
        <BestWorst best={sh.best} worst={sh.worst} tiles photos={(n) => (data.male ? maleItemPhotos : itemPhotos)(sh.id, n)} />
      </Section>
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
        <FitGuide type={data.type} male={data.male} />
      </Section>
    </div>
  );
}
