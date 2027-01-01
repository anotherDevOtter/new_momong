import { useState } from 'react';
import { motion } from 'motion/react';
import { BrandHeader } from './BrandHeader';
import { FORM, PROP, MONO, imapFor, samplePhotoFor, computeScores, dominantOf, dominantIdx, sideText } from './faceAnalysisData';
import type { MItem } from './faceAnalysisData';

// 촬영 사진이 없을 때만 쓰는 예시 얼굴은 성별에 맞춰 컴포넌트 안에서 고른다 (samplePhotoFor)

interface Props {
  posMap: Record<string, number>;
  onNext: () => void;
  onBack?: () => void;
  /** 얼굴 촬영에서 S3 에 올린 실제 고객 사진. 없으면 예시 이미지로 떨어진다. */
  facePhotoUrl?: string | null;
  /** 고객 성별 — 남자면 남자용 3×3 이미지타입 이름·키워드 */
  gender?: string | null;
}

/**
 * 레이더·순위에 쓰는 부위 묶음.
 *
 * 시안은 눈·코·입술·페이스라인·눈썹 5부위를 고정 점수(눈 92 · 코 76 …)로 그려서,
 * 누구를 촬영하든 같은 오각형이 나왔다. 여기서는 20항목을 이름 그대로 부위에 나눠 담고
 * 실제 위치값으로 계산한다. (부위 구분은 문서에 없다 — 항목 이름을 따른 것이다)
 */
export const AREA_ITEMS: { area: string; ids: string[] }[] = [
  { area: '눈',        ids: ['eyeshape', 'eyetail', 'eyefront', 'broweye', 'intereye', 'eyeouter', 'eyelid'] },
  { area: '코',        ids: ['nosewidth', 'nosehigh', 'noselen'] },
  { area: '입술',      ids: ['lips', 'mouthwidth', 'philtrum'] },
  { area: '페이스라인', ids: ['faceline', 'cheek', 'facelen', 'thirds', 'chinlen'] },
  { area: '눈썹',      ids: ['browshape', 'browdir'] },
];

/**
 * 부위별 영향도 — 그 부위 항목들이 중립(0.5)에서 얼마나 벗어났는지의 평균.
 * 벗어날수록 그 부위가 인상을 끌고 간다는 뜻이다. (화면에는 areaShares 로 나눈 몫을 보여 준다)
 */
export function areaScores(posMap: Record<string, number>) {
  return AREA_ITEMS.map(({ area, ids }) => {
    const vals = ids.map(id => posMap[id]).filter((v): v is number => v != null);
    const value = vals.length
      ? Math.round(vals.reduce((sum, v) => sum + Math.abs(v - 0.5) * 200, 0) / vals.length)
      : 0;
    return { area, value };
  });
}

/** 부위별 영향도를 합이 100 이 되게 나눈 몫(%). 결과 화면과 리포트가 같은 숫자를 쓴다 */
export function areaShares(posMap: Record<string, number>) {
  const raw = areaScores(posMap);
  const total = raw.reduce((s, r) => s + r.value, 0);
  return raw.map(r => ({ area: r.area, pct: total ? Math.round((r.value / total) * 100) : 0 }));
}

/** 선택한 부위의 작은 영문 표기 (에디토리얼 톤) */
const AREA_EN: Record<string, string> = { 눈: 'EYES', 코: 'NOSE', 입술: 'LIPS', 페이스라인: 'FACELINE', 눈썹: 'BROWS' };

const ALL_ITEMS: MItem[] = [...FORM, ...PROP];

const INK = '#111111';
const SUB = '#777777';
const MUTE = '#AAAAAA';
const LINE = '#E5E5E5';
const PAPER = '#F7F7F5';

// 앱 공통 버튼 톤 — 검정 테두리 투명 상자(주), 연회색 테두리(보조), 모서리 8px
const BTN = 'inline-flex items-center justify-center gap-2 rounded-lg transition-colors duration-200 h-[52px] px-6 text-[15px]';
const BTN_PRIMARY = `${BTN} border border-[#111111] bg-transparent text-[#111111] font-semibold hover:bg-[#111111] hover:text-white`;
const BTN_SECONDARY = `${BTN} border border-[#E5E5E5] bg-white text-[#777777] font-medium hover:border-[#111111] hover:text-[#111111]`;

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="text-[11px] tracking-[0.22em]" style={{ fontFamily: MONO, color: MUTE }}>{children}</p>;
}

/** 한 축의 위치를 가는 선 위 점 하나로. score 0~100 (왼쪽 → 오른쪽) */
function AxisScale({ left, right, score, lead }: { left: string; right: string; score: number; lead: string }) {
  return (
    <div className="grid items-center gap-3" style={{ gridTemplateColumns: '44px 1fr 44px' }}>
      <span className="text-[11px] tracking-[0.12em]" style={{ fontFamily: MONO, color: lead === left ? INK : MUTE, fontWeight: lead === left ? 600 : 400 }}>{left.toUpperCase()}</span>
      <div className="relative h-[14px]">
        <div className="absolute left-0 right-0 top-1/2 h-px" style={{ background: LINE }} />
        <div className="absolute top-1/2 h-[7px] w-px -translate-y-1/2" style={{ left: '50%', background: '#CCCCCC' }} />
        <motion.span className="absolute top-1/2 rounded-full"
          style={{ width: 9, height: 9, background: INK, marginTop: -4.5, marginLeft: -4.5, boxShadow: '0 0 0 3px #FFFFFF' }}
          initial={{ left: '50%' }} animate={{ left: `${Math.min(Math.max(score, 0), 100)}%` }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
      </div>
      <span className="text-right text-[11px] tracking-[0.12em]" style={{ fontFamily: MONO, color: lead === right ? INK : MUTE, fontWeight: lead === right ? 600 : 400 }}>{right.toUpperCase()}</span>
    </div>
  );
}

/**
 * 이미지를 결정짓는 요소 — 5부위 레이더.
 * 값은 부위별 영향도를 합이 100 이 되게 나눈 몫이다. 점선 오각형은 고르게 나눴을 때(20%)의 기준선.
 * 부위 이름을 누르면 그 부위가 선택된다.
 */
function FactorRadar({ shares, active, onPick }: { shares: { area: string; pct: number }[]; active: number; onPick: (i: number) => void }) {
  const W = 320, H = 290, cx = 160, cy = 148, R = 92, n = shares.length;
  const maxPct = Math.max(40, ...shares.map(s => s.pct));
  const pt = (i: number, r: number): [number, number] => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  };
  const poly = (rs: number[]) => rs.map((r, i) => pt(i, r).map(v => v.toFixed(1)).join(',')).join(' ');

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block w-full max-w-[320px] mx-auto overflow-visible" role="img" aria-label="부위별 영향도 레이더 차트">
      {[0.25, 0.5, 0.75, 1].map(k => (
        <polygon key={k} points={poly(shares.map(() => R * k))} fill="none" stroke="#ECECEA" strokeWidth={1} />
      ))}
      {shares.map((_, i) => {
        const [x, y] = pt(i, R);
        return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="#ECECEA" strokeWidth={1} />;
      })}
      <polygon points={poly(shares.map(() => (R * 20) / maxPct))} fill="none" stroke="#BBBBBB" strokeWidth={1} strokeDasharray="2 3" />
      <motion.polygon
        points={poly(shares.map(s => (R * s.pct) / maxPct))}
        fill="rgba(17,17,17,0.05)" stroke={INK} strokeWidth={1.2} strokeLinejoin="round"
        initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }}
        style={{ transformOrigin: `${cx}px ${cy}px` }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }} />
      {shares.map((s, i) => {
        const [x, y] = pt(i, (R * s.pct) / maxPct);
        return i === active
          ? <g key={i}><circle cx={x} cy={y} r={9} fill="rgba(17,17,17,0.10)" /><circle cx={x} cy={y} r={4} fill={INK} /></g>
          : <circle key={i} cx={x} cy={y} r={2.4} fill={INK} />;
      })}
      {shares.map((s, i) => {
        const [x, y] = pt(i, R + 26);
        const anchor = Math.abs(x - cx) < 8 ? 'middle' : x < cx ? 'end' : 'start';
        const dy = y < cy - 40 ? -6 : y > cy + 40 ? 10 : 0;
        const on = i === active;
        return (
          <g key={s.area} onClick={() => onPick(i)} style={{ cursor: 'pointer' }}>
            <rect x={x - (anchor === 'end' ? 90 : anchor === 'middle' ? 45 : 0)} y={y + dy - 16} width={90} height={24} fill="transparent" />
            <text x={x} y={y + dy} textAnchor={anchor}>
              <tspan style={{ fontSize: 13, fill: on ? INK : SUB, fontWeight: on ? 600 : 400 }}>{s.area}</tspan>
              <tspan dx={6} style={{ fontSize: 11, fill: on ? INK : MUTE, fontFamily: MONO }}>{s.pct}%</tspan>
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function AIFaceResultDerived({ posMap, onNext, onBack, facePhotoUrl, gender }: Props) {
  const IMAP = imapFor(gender);
  const FALLBACK_PHOTO = samplePhotoFor(gender);
  const { formScore, propScore } = computeScores(posMap);
  const formDominant = dominantOf(FORM, posMap);
  const propDominant = dominantOf(PROP, posMap);

  // 다수결 (7.14 Layer 1). 값이 없는 항목은 표를 던지지 않으므로, 분석이 하나도 없으면 null 이다.
  const colIdx = dominantIdx(FORM, posMap); // 0=Warm 1=Neutral 2=Cool
  const rowIdx = dominantIdx(PROP, posMap); // 0=Soft 1=Neutral 2=Hard
  const imageType = colIdx != null && rowIdx != null ? IMAP[rowIdx][colIdx] : null;
  const meKey = colIdx != null && rowIdx != null ? rowIdx * 3 + colIdx : null;

  // 지도에서 다른 칸을 누르면 그 타입 설명을 잠깐 본다 (내 결과는 그대로)
  const [viewKey, setViewKey] = useState<number | null>(meKey);
  const viewed = viewKey != null ? IMAP[Math.floor(viewKey / 3)][viewKey % 3] : null;
  const viewingOther = viewKey != null && viewKey !== meKey;

  // 부위별 영향도 → 합이 100 이 되는 몫
  const shares = areaShares(posMap);
  const topIdx = shares.reduce((best, s, i) => (s.pct > shares[best].pct ? i : best), 0);
  const [areaIdx, setAreaIdx] = useState(topIdx);
  // 부위마다 중립에서 가장 많이 벗어난 항목 하나로 이유를 설명한다
  const explain = (areaName: string) => {
    let lead: { item: MItem; pos: number } | null = null;
    let leadStrength = -1;
    for (const id of AREA_ITEMS.find(a => a.area === areaName)?.ids ?? []) {
      const item = ALL_ITEMS.find(it => it.id === id);
      const pos = posMap[id];
      if (!item || pos == null) continue;
      const strength = Math.abs(pos - 0.5);
      if (strength > leadStrength) { lead = { item, pos }; leadStrength = strength; }
    }
    const l = lead as { item: MItem; pos: number } | null;
    return {
      lead: l,
      side: l ? (l.pos < 0.33 ? l.item.l : l.pos > 0.67 ? l.item.r : '균형') : null,
      text: l ? sideText(l.item, l.pos) : null,
    };
  };

  // 영향이 큰 순서로 상위 3가지 부위 (2026-12-10)
  const top3 = shares
    .map((s, i) => ({ ...s, i }))
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 3);

  return (
    <div className="min-h-screen bg-white" style={{ fontFamily: "'Pretendard Variable','Inter',-apple-system,sans-serif", color: INK }}>
      <BrandHeader />

      <div className="pt-20 pb-24 max-w-3xl mx-auto px-5">

        {/* ── 제목 ─────────────────────────────────────────────── */}
        <div className="flex items-end justify-between pb-6">
          <div>
            <Eyebrow>FINAL IMAGE TYPE</Eyebrow>
            <h1 className="mt-2 text-[28px] font-semibold tracking-[-0.02em]">최종 이미지 타입</h1>
          </div>
          <span className="text-[12px]" style={{ color: MUTE }}>칸을 누르면 설명이 바뀌어요</span>
        </div>

        {/* ── 이미지 지도 + 결과 ─────────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_250px] gap-9 items-start pb-10">
          <div className="relative px-[30px] py-[24px]">
            <span className="absolute top-0 left-1/2 -translate-x-1/2 text-[11px] tracking-[0.18em]" style={{ fontFamily: MONO, color: SUB }}>SOFT</span>
            <span className="absolute bottom-0 left-1/2 -translate-x-1/2 text-[11px] tracking-[0.18em]" style={{ fontFamily: MONO, color: SUB }}>HARD</span>
            <span className="absolute left-0 top-1/2 text-[11px] tracking-[0.18em]" style={{ fontFamily: MONO, color: SUB, writingMode: 'vertical-rl', transform: 'translateY(-50%) rotate(180deg)' }}>WARM</span>
            <span className="absolute right-0 top-1/2 text-[11px] tracking-[0.18em]" style={{ fontFamily: MONO, color: SUB, writingMode: 'vertical-rl', transform: 'translateY(-50%)' }}>COOL</span>

            <div className="grid grid-cols-3 grid-rows-3 aspect-square" style={{ borderTop: `1px solid ${INK}`, borderLeft: `1px solid ${LINE}` }}>
              {[0, 1, 2].flatMap(r => [0, 1, 2].map(c => {
                const key = r * 3 + c;
                const cell = IMAP[r][c];
                const on = key === viewKey;
                const me = key === meKey;
                return (
                  <button key={key} type="button" onClick={() => setViewKey(key)}
                    className="relative flex flex-col items-center justify-center"
                    style={{ borderRight: `1px solid ${LINE}`, borderBottom: `1px solid ${LINE}`, background: on ? PAPER : '#FFFFFF', cursor: 'pointer' }}>
                    <span className="text-[11px] tracking-[0.14em]" style={{ fontFamily: MONO, color: on || me ? INK : MUTE, fontWeight: on || me ? 600 : 400 }}>{cell.en}</span>
                    <span className="mt-1 text-[13px]" style={{ color: on || me ? INK : MUTE, fontWeight: on || me ? 600 : 400 }}>{cell.ko}</span>
                    {me && (
                      <motion.span className="absolute rounded-full"
                        style={{ width: 11, height: 11, background: INK, boxShadow: '0 0 0 5px rgba(17,17,17,0.10)', top: '18%', right: '20%' }}
                        initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.3, duration: 0.4 }} />
                    )}
                  </button>
                );
              }))}
            </div>
          </div>

          <div>
            <div className="overflow-hidden" style={{ background: PAPER, aspectRatio: '1 / 1' }}>
              <img src={facePhotoUrl || FALLBACK_PHOTO} alt="얼굴 분석" className="w-full h-full object-cover" style={{ objectPosition: '50% 30%' }} />
            </div>
            <p className="mt-5 text-[40px] font-extralight tracking-[-0.03em] leading-none">{viewed ? viewed.en : '—'}</p>
            <p className="mt-2 text-[16px] font-light">{viewed ? viewed.ko : '미측정'}</p>
            <p className="mt-3 text-[13px] leading-[1.7]" style={{ color: SUB }}>
              {viewed
                ? viewed.desc
                : '얼굴 분석 결과가 없어 이미지타입을 판정하지 않았습니다. 앞 단계에서 항목을 조정하면 그 값으로 판정합니다.'}
            </p>
            {viewingOther && imageType && (
              <button type="button" onClick={() => setViewKey(meKey)} className="mt-2 text-[12px] underline underline-offset-4" style={{ color: INK, cursor: 'pointer' }}>
                내 결과({imageType.ko})로 돌아가기
              </button>
            )}
            {!viewingOther && viewed && viewed.kw.length > 0 && (
              <p className="mt-1 text-[12px]" style={{ color: SUB }}>{viewed.kw.map((k: string) => `#${k}`).join('   ')}</p>
            )}
            <div className="mt-5 pt-4 flex flex-col gap-2.5" style={{ borderTop: `1px solid ${INK}` }}>
              <AxisScale left="Warm" right="Cool" score={formScore} lead={formDominant} />
              <AxisScale left="Soft" right="Hard" score={propScore} lead={propDominant} />
            </div>
          </div>
        </div>

        {/* ── 이미지를 결정짓는 요소 ───────────────────────────────── */}
        <div className="flex items-end justify-between pb-3" style={{ borderBottom: `1px solid ${INK}` }}>
          <div>
            <Eyebrow>IMAGE DECISION FACTORS</Eyebrow>
            <h2 className="mt-1.5 text-[24px] font-semibold tracking-[-0.02em]">이미지를 결정짓는 요소</h2>
          </div>
          <span className="text-[12px]" style={{ color: MUTE }}>차트의 이름을 눌러 보세요</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[320px_1fr] gap-10 items-center pt-7 pb-10">
          <div>
            <FactorRadar shares={shares} active={areaIdx} onPick={setAreaIdx} />
            <div className="mt-1 flex justify-center gap-4 text-[11px]" style={{ color: MUTE }}>
              <span className="inline-flex items-center gap-1.5"><i className="inline-block w-3.5" style={{ borderTop: `1.2px solid ${INK}` }} />나의 인상</span>
              <span className="inline-flex items-center gap-1.5"><i className="inline-block w-3.5" style={{ borderTop: '1px dashed #BBBBBB' }} />평균 20%</span>
            </div>
          </div>

          {/* 영향이 큰 상위 3가지 — 차트에서 이름을 누르면 그 줄이 진해진다 */}
          <div className="flex flex-col">
            {top3.map((s, rank) => {
              const { lead, side, text } = explain(s.area);
              const on = s.i === areaIdx;
              return (
                <motion.button key={s.area} type="button" onClick={() => setAreaIdx(s.i)}
                  initial={{ opacity: 0, x: 6 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, delay: rank * 0.08 }}
                  className="grid items-start gap-4 py-4 pl-4 text-left"
                  style={{ gridTemplateColumns: '84px 1fr', borderTop: rank ? `1px solid ${LINE}` : 'none', boxShadow: on ? `inset 2px 0 0 ${INK}` : 'none', cursor: 'pointer', transition: 'box-shadow .2s' }}>
                  <div>
                    <Eyebrow>{String(rank + 1).padStart(2, '0')} — {AREA_EN[s.area] ?? ''}</Eyebrow>
                    <p className="mt-1.5 text-[36px] font-extralight tracking-[-0.04em] leading-[0.9]" style={{ color: INK }}>
                      {s.pct}<span className="ml-0.5 text-[14px]">%</span>
                    </p>
                  </div>
                  <div>
                    <p className="text-[15px] font-medium" style={{ color: INK }}>
                      {s.area}{lead && side ? ` · ${lead.item.title} ${side}` : ''}
                    </p>
                    <p className="mt-1 text-[13px] leading-[1.7]" style={{ color: SUB }}>
                      {text ? text.desc : '이 부위는 측정값이 없어 설명할 수 없어요.'}
                    </p>
                    {text && text.tags.length > 0 && (
                      <p className="mt-1 text-[12px]" style={{ color: SUB }}>{text.tags.slice(0, 3).join('   ')}</p>
                    )}
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* ── 버튼 ─────────────────────────────────────────────── */}
        <div className="flex items-center justify-between pt-6" style={{ borderTop: `1px solid ${LINE}` }}>
          {onBack ? <button type="button" onClick={onBack} className={BTN_SECONDARY} style={{ cursor: 'pointer' }}>← 이전</button> : <span />}
          <button type="button" onClick={onNext} className={BTN_PRIMARY} style={{ cursor: 'pointer' }}>다음 단계로 →</button>
        </div>
      </div>
    </div>
  );
}
