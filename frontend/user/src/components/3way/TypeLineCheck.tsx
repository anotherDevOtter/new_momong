'use client';

/**
 * 골격 타입 추천 — 목 → 허리 → 엉덩이 → 눈으로 보기를 한 번에 하나씩 맞추면 가까운 타입을 알려 준다. (여자)
 * 아래 표에 어느 항목이 어느 타입에 몇 점을 줬는지 그대로 보여 준다.
 * 기준과 근거는 lib/body-measure/typeLines. 타입을 정하지는 않는다 — 밸런스 체크에 넣는 것도 버튼을 눌러야 한다.
 */

import { Fragment, useState } from 'react';
import { Check } from 'lucide-react';
import { btnPrimary, btnSecondary } from '@/components/ui/buttonTone';
import { BODY_TYPE_INFO, type BalanceSel, type BodyType } from '@/components/new/bodyTypeData';
import { runNear, type BodyMeasure } from '@/lib/body-measure/poseMeasure';
import type { Facing, SideScan } from '@/lib/body-measure/sideMeasure';
import {
  BONES, EMPTY_TYPE_CHECK, LINE_START, MANY_BONES, THICK_BODY, readLine, recommendType, settledLine, type LinePair, type TypeCheck, type TypeLineKey,
} from '@/lib/body-measure/typeLines';
import { BodyFigure, FIGURE_RATIO, type Box } from './BodyFigure';
import { Handle, Stroke } from './BodyLineEditor';

interface Part {
  key: TypeLineKey; label: string; side: boolean;
  /** 위 선 · 아래 선 이름 */
  ends: [string, string];
  guide: string;
  /** 보여 줄 범위 — 가운데 높이와 세로 길이(키의 몇 배) */
  view: [number, number];
  /** 끌 수 있는 범위 */
  range: [number, number];
}
const PARTS: Part[] = [
  { key: 'neck', label: '목', side: true, ends: ['턱', '목 끝'], guide: '턱 높이와 목이 끝나는 높이에 선을 맞춰 주세요.', view: [0.85, 0.24], range: [0.76, 0.94] },
  { key: 'waist', label: '허리', side: false, ends: ['가슴 밑', '배꼽 바로 밑'], guide: '가슴 바로 밑과 배꼽 바로 밑에 선을 맞춰 주세요.', view: [0.585, 0.36], range: [0.44, 0.74] },
  { key: 'pelvis', label: '엉덩이', side: true, ends: ['엉덩이 위', '엉덩이 밑'], guide: '엉덩이가 시작하는 곳과 끝나는 곳에 선을 맞춰 주세요.', view: [0.485, 0.4], range: [0.32, 0.65] },
];
const TYPES: BodyType[] = ['straight', 'wave', 'natural'];
/** 두 선 사이 가장 좁은 간격 */
const GAP = 0.005;

export function TypeLineCheck({ photo, result, side, thickness, heightCm, check, onCheck, balance, onBalance }: {
  photo: HTMLCanvasElement;
  result: BodyMeasure;
  side: { photo: HTMLCanvasElement; scan: SideScan; top: number; bottom: number } | null;
  /** 가슴 선 높이의 앞뒤 두께(키의 %) */
  thickness: number | null;
  heightCm: number;
  check: TypeCheck;
  onCheck: (next: TypeCheck) => void;
  balance: BalanceSel;
  onBalance: (next: BalanceSel) => void;
}) {
  const setLine = (key: TypeLineKey, pair: LinePair, ends: number[]) =>
    onCheck({ ...check, lines: { ...check.lines, [key]: pair }, moved: [...new Set([...check.moved, ...ends.map((i) => `${key}${i}`)])] });
  const [step, setStep] = useState(0);
  const touched = check.moved.length > 0 || check.bones.length > 0 || check.saddle;
  const best = recommendType(check, thickness);

  // 한 타입으로 읽힌 부위만, 이미 고른 칸은 건드리지 않는다.
  // 엉덩이 내추럴은 '뼈 돌출' 칸인데 여기서는 높이만 재므로 넣지 않고 사람이 보고 고르게 둔다
  const fill: BalanceSel = {};
  for (const p of PARTS) {
    const pair = settledLine(check, p.key);
    const types = pair ? readLine(p.key, pair).types : [];
    if (types.length === 1 && !balance[p.key] && !(p.key === 'pelvis' && types[0] === 'natural')) fill[p.key] = types[0];
  }
  const fillCount = Object.keys(fill).length;

  if (!side) {
    return <p className="mt-2 text-[14px] leading-[1.7] text-[#444444]">목과 엉덩이는 옆모습에서 봐요. 옆모습 사진을 더하면 가까운 타입을 추천해 드려요.</p>;
  }

  const part = PARTS[step];
  const next = PARTS[step + 1]?.label ?? '눈으로 보기';
  // 항목마다 어느 타입에 표를 줬는지. types 가 null 이면 아직 안 정한 항목
  const votes: { label: string; word: string; types: BodyType[] | null }[] = [
    ...PARTS.map((p) => {
      const pair = settledLine(check, p.key);
      const read = pair && readLine(p.key, pair);
      return { label: p.label, word: read ? read.word : '맞추기 전', types: read ? read.types : null };
    }),
    ...(thickness === null ? [] : [{ label: '몸통 두께', word: thickness >= THICK_BODY ? '도톰한 편' : '보통', types: thickness >= THICK_BODY ? ['straight' as const] : [] }]),
    { label: '뼈', word: check.bones.length ? `${check.bones.length}곳` : '고른 곳 없음', types: check.bones.length >= MANY_BONES ? ['natural'] : [] },
    { label: '허벅지', word: check.saddle ? '승마살' : '해당 없음', types: check.saddle ? ['wave'] : [] },
  ];

  return (
    <>
      <div role="group" aria-label="맞추는 순서" className="mt-2 grid grid-cols-4 border-b border-[#E5E5E5]">
        {[...PARTS.map((p) => ({ label: p.label, done: !!settledLine(check, p.key) })), { label: '눈으로 보기', done: check.bones.length > 0 || check.saddle }].map((t, i) => (
          <button
            key={t.label} type="button" aria-pressed={step === i} onClick={() => setStep(i)}
            className={`-mb-px flex h-12 items-center justify-center gap-1 whitespace-nowrap border-b-2 text-[14px] ${step === i ? 'border-[#111111] font-semibold text-[#111111]' : 'border-transparent text-[#666666]'}`}
          >{t.done && <Check aria-label="맞춤" className="h-3.5 w-3.5" strokeWidth={2.5} />}{t.label}</button>
        ))}
      </div>

      {part ? (
        <PartStep
          key={part.key} part={part} heightCm={heightCm} now={check.lines[part.key] ?? LINE_START[part.key]} moved={[0, 1].map((i) => check.moved.includes(`${part.key}${i}`))}
          next={next} onNext={() => setStep(step + 1)}
          onPair={(pair, ends) => setLine(part.key, pair, ends)}
          view={part.side
            ? { photo: side.photo, mask: side.scan.mask, width: side.scan.width, top: side.top, bottom: side.bottom, cx: side.scan.cx, facing: side.scan.facing }
            : { photo, mask: result.mask, width: result.width, top: result.lines.headTop, bottom: result.lines.floor, cx: (result.points[23].x + result.points[24].x) / 2 }}
        />
      ) : (
        <div className="mt-5">
          <p className="text-[15px] font-semibold text-[#111111]">도드라져 보이는 뼈</p>
          <p className="mt-1 text-[14px] text-[#666666]">{MANY_BONES}곳 이상이면 내추럴에 1점이에요.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {BONES.map((b) => (
              <Chip key={b} on={check.bones.includes(b)} label={b}
                onClick={() => onCheck({ ...check, bones: check.bones.includes(b) ? check.bones.filter((x) => x !== b) : [...check.bones, b] })} />
            ))}
          </div>
          <p className="mt-6 text-[15px] font-semibold text-[#111111]">허벅지 바깥쪽</p>
          <p className="mt-1 text-[14px] text-[#666666]">승마살이 있으면 웨이브에 1점이에요.</p>
          <div className="mt-3 flex"><Chip on={check.saddle} label="승마살이 있어요" onClick={() => onCheck({ ...check, saddle: !check.saddle })} /></div>
        </div>
      )}

      <div className="mt-9 flex min-h-10 items-end justify-between gap-3">
        <h5 className="text-[16px] font-semibold text-[#111111]">타입별 점수</h5>
        {touched && <button type="button" onClick={() => { onCheck(EMPTY_TYPE_CHECK); setStep(0); }} className="min-h-10 px-1 text-[13px] text-[#444444] underline underline-offset-4">처음부터 다시</button>}
      </div>
      <table className="mt-2 w-full border-t border-[#111111] text-center text-[14px] text-[#111111]">
        <thead>
          <tr className="border-b border-[#E5E5E5] text-[13px] text-[#666666]">
            <th scope="col" className="py-2.5 text-left font-normal">항목</th>
            {TYPES.map((t) => <th key={t} scope="col" className="w-[22%] font-normal">{BODY_TYPE_INFO[t].ko}</th>)}
          </tr>
        </thead>
        <tbody>
          {votes.map((v) => (
            <tr key={v.label} className="border-b border-[#EEEEEE]">
              <th scope="row" className="py-2.5 text-left font-semibold"><span className="mr-2 inline-block">{v.label}</span><span className="inline-block text-[13px] font-normal text-[#666666]">{v.word}</span></th>
              {TYPES.map((t) => <td key={t} className="tabular-nums">{v.types?.includes(t) ? `+${1 / v.types.length}` : <Fragment><span aria-hidden="true" className="text-[#CCCCCC]">·</span><span className="sr-only">0</span></Fragment>}</td>)}
            </tr>
          ))}
          <tr className="border-t border-[#111111]">
            <th scope="row" className="py-3 text-left font-semibold">합계</th>
            {TYPES.map((t) => (
              <td key={t} className={`text-[18px] tabular-nums ${best?.top.includes(t) ? 'font-semibold' : 'text-[#777777]'}`}>{best ? best.score[t] : '–'}</td>
            ))}
          </tr>
        </tbody>
      </table>

      <div role="status" className="mt-4 rounded-lg bg-[#F7F7F7] px-5 py-4">
        {best ? (
          <>
            <p className="text-[13px] text-[#666666]">{best.top.length > 1 ? '점수가 같아요' : '사진으로 본 가까운 타입'}</p>
            <p className="mt-0.5 text-[22px] font-semibold tracking-[-0.02em] text-[#111111]">{best.top.map((t) => BODY_TYPE_INFO[t].ko).join(' · ')}</p>
          </>
        ) : <p className="text-[14px] leading-[1.7] text-[#444444]"><b className="font-semibold text-[#111111]">{PARTS.filter((p) => !settledLine(check, p.key)).map((p) => p.label).join(' · ')}</b>까지 맞추면 가까운 타입이 나와요.</p>}
      </div>
      <p className="mt-3 text-[13px] leading-[1.7] text-[#666666]">나누는 기준은 적은 수의 사진으로 정한 임시 값이에요. 최종 타입은 밸런스 체크에서 가장 많이 고른 타입으로 정해져요.</p>
      {fillCount > 0 && (
        <>
          <button type="button" onClick={() => onBalance({ ...balance, ...fill })} className={`${btnPrimary} mt-4 w-full`}>
            {PARTS.filter((p) => fill[p.key]).map((p) => p.label).join('·')} 결과를 밸런스 체크에 넣기
          </button>
          <p className="mt-2 text-[13px] text-[#666666]">한 타입으로 나온 곳만 넣고, 이미 고른 칸은 바꾸지 않아요.</p>
        </>
      )}
    </>
  );
}

interface View { photo: HTMLCanvasElement; mask: Float32Array; width: number; top: number; bottom: number; cx: number; facing?: Facing }

function PartStep({ part, view, heightCm, now, moved, next, onNext, onPair }: {
  part: Part; view: View; heightCm: number; now: LinePair;
  /** 위 선 · 아래 선을 맞췄는지 */
  moved: boolean[];
  /** 다음 순서 이름 */
  next: string;
  onNext: () => void;
  onPair: (pair: LinePair, ends: number[]) => void;
}) {
  const tall = view.bottom - view.top;
  const yOf = (f: number) => view.bottom - tall * f;
  const [mid, span] = part.view;
  const run = runNear(view.mask, view.width, yOf(mid), view.cx);
  const h = tall * span, w = h * FIGURE_RATIO;
  const box: Box = { x: (run ? (run[0] + run[1]) / 2 : view.cx) - w / 2, y: yOf(mid) - h / 2, w, h };
  const [lo, hi] = part.range;
  const move = (i: 0 | 1, y: number) => {
    const f = (view.bottom - y) / tall;
    onPair(i === 0 ? [Math.min(hi, Math.max(now[1] + GAP, f)), now[1]] : [now[0], Math.max(lo, Math.min(now[0] - GAP, f))], [i]);
  };
  const read = moved[0] && moved[1] ? readLine(part.key, now) : null;
  // 한 선만 옮겼으면 남은 선 이름을 알려 준다
  const left = moved[0] !== moved[1] ? part.ends[moved[0] ? 1 : 0] : null;
  const cm = part.key === 'pelvis' ? ((now[0] + now[1]) / 2) * heightCm : (now[0] - now[1]) * heightCm;
  // 옆모습은 뒤쪽 윤곽을 보고 맞춘다 — 길이 선은 뒤쪽 바로 바깥에, 이름표는 가리지 않게 앞쪽에
  const right = view.facing === 'right';
  const x = view.facing && run ? (right ? run[0] - w * 0.04 : run[1] + w * 0.04) : box.x + w / 2;
  return (
    <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-7">
      <div className="mx-auto w-full max-w-[280px] shrink-0 sm:mx-0">
        <BodyFigure
          photo={view.photo} box={box} alt={`${part.label} 선을 맞추는 ${part.side ? '옆모습' : '앞모습'} 사진`}
          overlay={([0, 1] as const).map((i) => (
            <Handle key={i} box={box} label={part.ends[i]} y={yOf(now[i])} right={right} cm={now[i] * heightCm} step={(tall / heightCm) * 0.2} onMove={(y) => move(i, y)} />
          ))}
        >
          <Stroke d={`M${box.x} ${yOf(now[0])}H${box.x + box.w}M${box.x} ${yOf(now[1])}H${box.x + box.w}`} width={1.2} />
          <Stroke d={`M${x} ${yOf(now[0])}V${yOf(now[1])}`} width={2} />
        </BodyFigure>
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] leading-[1.7] text-[#111111]">{part.guide}</p>
        <p className="mt-1 text-[14px] leading-[1.7] text-[#666666]">검은 이름표를 위아래로 끌면 돼요.</p>
        <p className="mt-5 text-[14px] text-[#666666]">{part.label} {part.key === 'pelvis' ? '가운데 높이' : '길이'}</p>
        <p className="mt-1 text-[28px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-[#111111]">{cm.toFixed(1)}<span className="ml-1 text-[14px] font-normal text-[#666666]">cm</span></p>
        {read ? (
          <>
            <p role="status" className="mt-3 text-[15px] leading-[1.6] text-[#111111]">{read.word} → <b className="font-semibold">{read.types.map((t) => BODY_TYPE_INFO[t].ko).join(' · ')}</b></p>
            <button type="button" onClick={onNext} className={`${btnPrimary} mt-5 w-full`}>다음: {next}</button>
          </>
        ) : (
          <>
            {left && <p className="mt-3 text-[14px] text-[#111111]">‘{left}’ 선도 맞춰 주세요</p>}
            <button type="button" aria-label={`${part.label} 선 이대로 맞아요`} onClick={() => onPair(now, [0, 1])} className={`${btnSecondary} mt-5 w-full`}>이대로 맞아요</button>
          </>
        )}
      </div>
    </div>
  );
}

const Chip = ({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) => (
  <button
    type="button" aria-pressed={on} onClick={onClick}
    className={`inline-flex h-11 items-center gap-1 rounded-lg border px-4 text-[14px] ${on ? 'border-[#111111] bg-[#111111] font-semibold text-white' : 'border-[#E5E5E5] bg-white text-[#555555]'}`}
  >{on && <Check aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2.5} />}{label}</button>
);
