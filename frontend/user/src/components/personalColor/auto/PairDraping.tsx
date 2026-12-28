'use client';

/**
 * 순서대로 비교 — 두 색씩 나란히 보고 디자이너가 고른다 (시험 화면 전용, 2026-12-25).
 * 웜·쿨 → 명도 → 채도 → 청탁 → 대비 → 교차 검증(그린·블루·레드).
 * 한 단계에서는 되도록 한 가지만 다르게 색을 만든다. 얼굴은 같은 사진이라 자동으로 재는 값은 없고,
 * 디자이너가 고른 답만 0~1 축으로 바꿔 자동 분석과 같은 12톤 기준(scoreTones)으로 매긴다.
 */

import { useState } from 'react';
import { TONE_BY_KEY } from '@/components/personalColor/tones';
import { btnPrimarySm, btnSecondarySm } from '@/components/ui/buttonTone';
import { scoreTones, CONFIDENT_GAP, type Axes, type Samples } from '@/lib/personal-color/analyze';
import type { Analysis } from '@/lib/personal-color/skinIris';
import { DrapeCard } from './VirtualDraping';
import { lchHex, toneColors, type DrapeFill } from './pccs';

type Side = { title: string; fill: DrapeFill };
interface Pair { id: string; step: number; goal: string; ask: string; a: Side; b: Side }

const solid = (L: number, C: number, h: number): DrapeFill => ({ kind: 'solid', hex: lchHex(L, C, h) });
const stripes = (...lch: [number, number, number][]): DrapeFill => ({ kind: 'stripes', colors: lch.map((c) => lchHex(...c)) });

/** 웜도 쿨도 아닌 가운데 핑크 색상각 — 명도·채도·청탁·대비 단계에서 웜쿨이 섞이지 않게 한다 */
const PINK = 18;

/** 전문가 링크(public/personal-color/step-link)의 질문 순서·색과 같아야 한다 */
export const PAIRS: Pair[] = [
  { id: 'temp', step: 1, goal: '웜·쿨', ask: '밝기와 선명함은 같고, 노란 기운과 푸른 기운만 달라요.',
    a: { title: '피치 핑크', fill: solid(80, 30, 45) }, b: { title: '블루 핑크', fill: solid(80, 30, 350) } },
  { id: 'value', step: 2, goal: '명도', ask: '색감과 선명함은 같고, 밝기만 달라요.',
    a: { title: '라이트 핑크', fill: solid(82, 27, PINK) }, b: { title: '딥 핑크', fill: solid(48, 27, PINK) } },
  { id: 'chroma', step: 3, goal: '채도', ask: '색감과 밝기는 같고, 색의 진하기만 달라요.',
    a: { title: '소프트 핑크', fill: solid(66, 22, PINK) }, b: { title: '비비드 핑크', fill: solid(66, 58, PINK) } },
  { id: 'clarity', step: 4, goal: '청탁', ask: '맑은 색과 회색이 섞인 색을 비교해요.',
    a: { title: '클리어 로즈', fill: solid(62, 50, PINK) }, b: { title: '더스티 로즈', fill: solid(57, 20, PINK) } },
  { id: 'contrast', step: 5, goal: '대비', ask: '비슷한 밝기의 배색과 밝고 어두운 차이가 큰 배색을 비교해요.',
    a: { title: '저대비 배색', fill: stripes([78, 14, PINK], [70, 16, PINK], [62, 18, PINK]) },
    b: { title: '고대비 배색', fill: stripes([95, 3, PINK], [50, 60, PINK], [16, 4, PINK]) } },
  { id: 'green', step: 6, goal: '교차 검증 · 그린', ask: '노란 기운이 있는 그린과 푸른 기운이 있는 그린을 비교해요.',
    a: { title: '옐로 그린', fill: solid(68, 40, 118) }, b: { title: '블루 그린', fill: solid(68, 40, 170) } },
  { id: 'blue', step: 6, goal: '교차 검증 · 블루', ask: '노란 기운이 있는 블루와 푸른 기운이 있는 블루를 비교해요.',
    a: { title: '터콰이즈 블루', fill: solid(60, 32, 215) }, b: { title: '라벤더 블루', fill: solid(60, 32, 275) } },
  { id: 'red', step: 6, goal: '교차 검증 · 레드', ask: '노란 기운이 있는 레드와 푸른 기운이 있는 레드를 비교해요.',
    a: { title: '토마토 레드', fill: solid(50, 58, 42) }, b: { title: '체리 레드', fill: solid(50, 58, 12) } },
];
const STEPS = ['웜·쿨', '명도', '채도', '청탁', '대비', '교차 검증'];
const CROSS = ['green', 'blue', 'red'];

export type Answer = 'a' | 'same' | 'b';
export type Answers = Record<string, Answer | undefined>;

/** 고른 답 → 4가지 축. 왼쪽 0.2 · 비슷함 0.5 · 오른쪽 0.8 */
export function axesFromPairs(ans: Answers): Axes {
  const v = (id: string) => (ans[id] === 'a' ? 0.2 : ans[id] === 'b' ? 0.8 : 0.5);
  const cools = ['temp', ...CROSS].map(v);
  return {
    cool: cools.reduce((s, x) => s + x, 0) / cools.length,
    deep: v('value'),
    // 채도는 오른쪽(비비드)이, 청탁은 왼쪽(클리어)이 선명한 쪽이라 방향을 맞춰 평균 낸다
    soft: (1 - v('chroma') + v('clarity')) / 2,
    contrast: v('contrast'),
  };
}

/** 웜·쿨 답이 한쪽으로 모이지 않으면(가운데) 계절을 정할 수 없다 */
export const isUnclear = (axes: Axes) => Math.abs(axes.cool - 0.5) < 0.1;

const toneKo = (k: keyof typeof TONE_BY_KEY) => TONE_BY_KEY[k].subtitle.split(' · ')[0];

export function PairDraping({ photo, samples, result }: { photo: HTMLCanvasElement | null; samples: Samples; result: Analysis }) {
  const [at, setAt] = useState(0);
  const [ans, setAns] = useState<Answers>({});
  const done = PAIRS.every((p) => ans[p.id]);
  const p = PAIRS[at];

  const answer = (x: Answer) => {
    const next = { ...ans, [p.id]: x };
    setAns(next);
    // 다음에 비어 있는 단계로. 다 골랐으면 결과로
    const after = PAIRS.findIndex((q, i) => i > at && !next[q.id]);
    const any = PAIRS.findIndex((q) => !next[q.id]);
    setAt(after >= 0 ? after : any >= 0 ? any : PAIRS.length);
  };

  return (
    <section>
      <p className="text-[11px] tracking-[0.2em] text-[#999999] uppercase">Step Compare</p>
      <h2 className="text-lg font-semibold text-[#111111] tracking-[-0.01em] mt-2">순서대로 비교</h2>
      <p className="text-[13px] text-[#555555] leading-[170%] mt-2">
        두 색 중 얼굴이 더 고르고 생기 있어 보이는 쪽을 골라 주세요. 진짜 진단천을 대 보고 같은 순서로 골라도 돼요.
      </p>

      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mt-6">
        {STEPS.map((name, i) => {
          const mine = PAIRS.filter((q) => q.step === i + 1);
          const n = mine.filter((q) => ans[q.id]).length;
          const on = p?.step === i + 1;
          return (
            <button key={name} type="button" aria-current={on ? 'step' : undefined} onClick={() => setAt(PAIRS.indexOf(mine[0]))}
              className={`min-h-[56px] px-3 py-2 text-left border transition-colors ${on ? 'bg-[#111111] border-[#111111] text-white' : 'bg-white border-[#E5E5E5] text-[#111111] hover:border-[#111111]'}`}>
              <span className="block text-[13px] font-semibold">{i + 1}. {name}</span>
              <span className={`block text-[12px] ${on ? 'text-[#DDDDDD]' : 'text-[#777777]'}`}>{n === mine.length ? '골랐어요' : mine.length > 1 ? `${n} / ${mine.length}` : '아직'}</span>
            </button>
          );
        })}
      </div>

      {p ? (
        <div className="mt-6 pt-5 border-t border-[#111111]">
          <p className="text-[17px] font-semibold">{p.goal}</p>
          <p className="text-[13px] text-[#555555] mt-1">{p.ask}</p>
          <div className="grid grid-cols-2 gap-4 mt-5 max-w-[620px]">
            <DrapeCard photo={photo} samples={samples} fill={p.a.fill} title={p.a.title} scale={2} mark="✓" order={ans[p.id] === 'a' ? 1 : 0} onClick={() => answer('a')} />
            <DrapeCard photo={photo} samples={samples} fill={p.b.fill} title={p.b.title} scale={2} mark="✓" order={ans[p.id] === 'b' ? 1 : 0} onClick={() => answer('b')} />
          </div>
          <div className="grid grid-cols-3 gap-2 mt-5 max-w-[620px]">
            {([['a', p.a.title], ['same', '비슷해요'], ['b', p.b.title]] as [Answer, string][]).map(([x, t]) => (
              <button key={x} type="button" aria-pressed={ans[p.id] === x} onClick={() => answer(x)}
                className={`min-h-[48px] px-2 rounded-lg border text-[14px] font-semibold transition-colors ${ans[p.id] === x ? 'bg-[#111111] border-[#111111] text-white' : 'border-[#111111] text-[#111111] hover:bg-[#111111] hover:text-white'}`}>
                {t}
              </button>
            ))}
          </div>
          {done && <button type="button" onClick={() => setAt(PAIRS.length)} className={`mt-4 ${btnPrimarySm}`}>결과 보기</button>}
        </div>
      ) : (
        done && <PairResult ans={ans} result={result} onReset={() => { setAns({}); setAt(0); }} />
      )}
    </section>
  );
}

function PairResult({ ans, result, onReset }: { ans: Answers; result: Analysis; onReset: () => void }) {
  const axes = axesFromPairs(ans);
  const tones = scoreTones(axes);
  const close = tones[0].pct - tones[1].pct < CONFIDENT_GAP;
  const auto = result.tones[0];
  const sameSeason = TONE_BY_KEY[auto.key].season === TONE_BY_KEY[tones[0].key].season;
  // 교차 검증: 1단계와 같은 쪽을 고른 색 수
  const agree = CROSS.filter((id) => ans[id] === ans.temp).length;
  const unclear = isUnclear(axes);
  const cross = unclear ? '웜·쿨 답이 한쪽으로 모이지 않아 계절을 정하기 어려워요. 진짜 진단천으로 1단계와 6단계를 다시 봐 주세요.'
    : ans.temp === 'same' ? '1단계에서 웜·쿨이 비슷했어요. 그린·블루·레드 답으로 정했어요.'
    : agree >= 2 ? `웜·쿨이 그린·블루·레드 중 ${agree}가지에서 1단계와 같았어요.`
    : `웜·쿨이 그린·블루·레드 중 ${agree}가지에서만 1단계와 같았어요. 1단계부터 다시 봐 주세요.`;

  return (
    <div className="mt-6 border border-[#111111] p-6 md:p-8">
      <p className="text-[13px] text-[#555555]">디자이너가 고른 답으로 나온 톤</p>
      <p className="flex items-baseline justify-between gap-4 mt-2">
        <span className="text-[28px] font-semibold tracking-[-0.02em]">{toneKo(tones[0].key)}</span>
        <span className="text-[24px] tabular-nums">{Math.round(tones[0].pct)}%</span>
      </p>
      <div className="grid grid-cols-4 h-8 mt-4">{toneColors(tones[0].key).map((c, i) => <span key={c + i} style={{ background: c }} />)}</div>
      <p className="text-[14px] text-[#555555] mt-4">
        2등 {toneKo(tones[1].key)} {Math.round(tones[1].pct)}% · 3등 {toneKo(tones[2].key)} {Math.round(tones[2].pct)}%{close && ' · 1등과 2등이 비슷해요'}
      </p>
      <p className={`text-[14px] mt-2 ${unclear || (ans.temp !== 'same' && agree < 2) ? 'text-[#B00000] font-semibold' : 'text-[#555555]'}`}>{cross}</p>
      <p className="text-[14px] mt-5 pt-4 border-t border-[#E5E5E5]">
        자동 분석은 <b>{toneKo(auto.key)}</b> · {auto.key === tones[0].key ? '톤이 같아요' : sameSeason ? '계절은 같고 톤이 달라요' : '계절이 달라요'}
      </p>
      <button type="button" onClick={onReset} className={`mt-5 ${btnSecondarySm}`}>처음부터 다시</button>
    </div>
  );
}
