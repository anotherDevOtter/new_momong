'use client';

/**
 * 골격 타입 추천 — 목·허리·엉덩이를 크게 보여 주고, 사람이 위아래 선을 끌어 맞추면 가까운 타입을 알려 준다. (여자)
 * 기준과 근거는 lib/body-measure/typeLines. 타입을 정하지는 않는다 — 밸런스 체크에 넣는 것도 버튼을 눌러야 한다.
 */

import { Check } from 'lucide-react';
import { btnPrimary, btnSecondarySm } from '@/components/ui/buttonTone';
import { BALANCE_ITEMS, BODY_TYPE_INFO, type BalanceSel, type BodyType } from '@/components/new/bodyTypeData';
import { runNear, type BodyMeasure } from '@/lib/body-measure/poseMeasure';
import type { Facing, SideScan } from '@/lib/body-measure/sideMeasure';
import {
  BONES, EMPTY_TYPE_CHECK, LINE_START, THICK_BODY, readLine, recommendType, settledLine, type LinePair, type TypeCheck, type TypeLineKey,
} from '@/lib/body-measure/typeLines';
import { BodyFigure, FIGURE_RATIO, type Box } from './BodyFigure';
import { Handle, Stroke } from './BodyLineEditor';

interface Part {
  key: TypeLineKey; label: string; side: boolean;
  /** 위 선 · 아래 선 이름 */
  ends: [string, string];
  /** 보여 줄 범위 — 가운데 높이와 세로 길이(키의 몇 배) */
  view: [number, number];
  /** 끌 수 있는 범위 */
  range: [number, number];
}
const PARTS: Part[] = [
  { key: 'neck', label: '목', side: true, ends: ['턱', '목 끝'], view: [0.85, 0.24], range: [0.76, 0.94] },
  { key: 'waist', label: '허리', side: false, ends: ['가슴 밑', '배꼽 바로 밑'], view: [0.585, 0.36], range: [0.44, 0.74] },
  { key: 'pelvis', label: '엉덩이', side: true, ends: ['엉덩이 위', '엉덩이 밑'], view: [0.485, 0.4], range: [0.32, 0.65] },
];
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
  const touched = check.moved.length > 0 || check.bones.length > 0 || check.saddle;
  const done = PARTS.filter((p) => settledLine(check, p.key)).length;
  const best = recommendType(check, thickness);

  // 한 타입으로 읽힌 부위만, 이미 고른 칸은 건드리지 않는다
  const fill: BalanceSel = {};
  for (const p of PARTS) {
    const pair = settledLine(check, p.key);
    const types = pair ? readLine(p.key, pair).types : [];
    if (types.length === 1 && !balance[p.key]) fill[p.key] = types[0];
  }
  const fillCount = Object.keys(fill).length;

  return (
    <div className="mt-10">
      <div className="flex min-h-10 items-center justify-between gap-3">
        <h4 className="text-[15px] font-semibold text-[#111111]">골격 타입 추천</h4>
        {touched && <button type="button" onClick={() => onCheck(EMPTY_TYPE_CHECK)} className={`${btnSecondarySm} shrink-0 !px-4`}>다시 맞추기</button>}
      </div>
      <p className="mt-1 text-[13px] leading-[1.7] text-[#555555]">이름표를 위아래로 끌어 몸에 맞춰 주세요. 세 곳을 다 맞추면 가까운 타입이 나와요.</p>

      {!side ? (
        <p className="mt-3 border-t-2 border-[#111111] pt-3.5 text-[13px] leading-[1.7] text-[#777777]">목과 엉덩이는 옆모습에서 봐요. 아래에서 옆모습 사진을 더해 주세요.</p>
      ) : (
        <>
          <div className="mx-auto mt-3 grid max-w-[300px] grid-cols-1 gap-6 border-t-2 border-[#111111] pt-4 sm:max-w-none sm:grid-cols-3 sm:gap-3">
            {PARTS.map((p) => (
              <PartFigure
                key={p.key} part={p} heightCm={heightCm} now={check.lines[p.key] ?? LINE_START[p.key]} moved={[0, 1].map((i) => check.moved.includes(`${p.key}${i}`))}
                onPair={(pair, ends) => setLine(p.key, pair, ends)}
                view={p.side
                  ? { photo: side.photo, mask: side.scan.mask, width: side.scan.width, top: side.top, bottom: side.bottom, cx: side.scan.cx, facing: side.scan.facing }
                  : { photo, mask: result.mask, width: result.width, top: result.lines.headTop, bottom: result.lines.floor, cx: (result.points[23].x + result.points[24].x) / 2 }}
              />
            ))}
          </div>

          <div className="mt-7">
            <p className="text-[14px] font-semibold text-[#111111]">눈으로 보고 골라 주세요</p>
            <p className="mt-2 text-[13px] text-[#777777]">도드라져 보이는 뼈</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {BONES.map((b) => (
                <Chip key={b} on={check.bones.includes(b)} label={b}
                  onClick={() => onCheck({ ...check, bones: check.bones.includes(b) ? check.bones.filter((x) => x !== b) : [...check.bones, b] })} />
              ))}
            </div>
            <p className="mt-4 text-[13px] text-[#777777]">허벅지 바깥쪽</p>
            <div className="mt-2 flex"><Chip on={check.saddle} label="승마살이 있어요" onClick={() => onCheck({ ...check, saddle: !check.saddle })} /></div>
          </div>

          <div role="status" className="mt-7 border border-[#111111] px-5 py-5 text-center">
            {best ? (
              <>
                <p className="text-[13px] text-[#777777]">{best.top.length > 1 ? '비슷하게 나왔어요' : '가까운 타입'}</p>
                <p className="mt-1.5 text-[24px] font-semibold tracking-[-0.02em] text-[#111111]">{best.top.map((t) => BODY_TYPE_INFO[t].ko).join(' · ')}</p>
                <dl className="mt-4 grid grid-cols-3 border-t border-[#E5E5E5] pt-3">
                  {(Object.keys(best.score) as BodyType[]).map((t) => (
                    <div key={t}>
                      <dt className="text-[12px] text-[#777777]">{BODY_TYPE_INFO[t].ko}</dt>
                      <dd className="mt-0.5 text-[16px] tabular-nums text-[#111111]">{best.score[t]}점</dd>
                    </div>
                  ))}
                </dl>
                {thickness !== null && (
                  <p className="mt-3 text-[13px] text-[#555555]">몸통 두께는 {thickness >= THICK_BODY ? '도톰한 편이라 스트레이트에 1점을 더했어요.' : '도톰한 편이 아니에요.'}</p>
                )}
              </>
            ) : <p className="text-[14px] text-[#555555]">세 곳 중 {done}곳을 맞췄어요</p>}
          </div>

          {fillCount > 0 && (
            <button type="button" onClick={() => onBalance({ ...balance, ...fill })} className={`${btnPrimary} mt-3 w-full`}>밸런스 체크에 {fillCount}개 넣기</button>
          )}
          <p className="mt-3 text-[12px] leading-[1.7] text-[#777777]">
            나누는 기준은 적은 수의 사진으로 정한 임시 값이에요. 참고로만 보고, 타입은 밸런스 체크에서 직접 정해 주세요.
            {fillCount > 0 && ' 이미 고른 칸은 바꾸지 않아요.'}
          </p>
        </>
      )}
    </div>
  );
}

interface View { photo: HTMLCanvasElement; mask: Float32Array; width: number; top: number; bottom: number; cx: number; facing?: Facing }

function PartFigure({ part, view, heightCm, now, moved, onPair }: {
  part: Part; view: View; heightCm: number; now: LinePair;
  /** 위 선 · 아래 선을 맞췄는지 */
  moved: boolean[];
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
  const item = BALANCE_ITEMS.find((b) => b.key === part.key);
  const cm = part.key === 'pelvis' ? ((now[0] + now[1]) / 2) * heightCm : (now[0] - now[1]) * heightCm;
  // 옆모습은 뒤쪽 윤곽을 보고 맞춘다 — 길이 선은 뒤쪽 바로 바깥에, 이름표는 가리지 않게 앞쪽에
  const right = view.facing === 'right';
  const x = view.facing && run ? (right ? run[0] - w * 0.04 : run[1] + w * 0.04) : box.x + w / 2;
  return (
    <figure>
      <BodyFigure
        photo={view.photo} box={box} alt={`${part.label} 선을 맞추는 ${part.side ? '옆모습' : '앞모습'} 사진`}
        overlay={([0, 1] as const).map((i) => (
          <Handle key={i} box={box} label={part.ends[i]} y={yOf(now[i])} right={right} cm={now[i] * heightCm} step={(tall / heightCm) * 0.2} onMove={(y) => move(i, y)} />
        ))}
      >
        <Stroke d={`M${box.x} ${yOf(now[0])}H${box.x + box.w}M${box.x} ${yOf(now[1])}H${box.x + box.w}`} width={1.2} />
        <Stroke d={`M${x} ${yOf(now[0])}V${yOf(now[1])}`} width={2} />
      </BodyFigure>
      <figcaption className="mt-2.5 text-center">
        <p className="text-[14px] font-semibold text-[#111111]">{part.label}{read && ` · ${read.word}`}</p>
        <p className="mt-0.5 text-[13px] tabular-nums text-[#777777]">{part.key === 'pelvis' ? '가운데 높이' : '길이'} {cm.toFixed(1)}cm</p>
        {read ? (
          <p className="mt-1 flex min-h-10 items-center justify-center text-[13px] leading-[1.5] text-[#111111]">
            {read.types.map((t) => BODY_TYPE_INFO[t].ko).join(' · ')}{read.types.length === 1 && item ? ` (${item.options[read.types[0]]})` : ''}
          </p>
        ) : (
          <>
            {left && <p className="mt-1 text-[13px] leading-[1.5] text-[#111111]">‘{left}’ 선도 맞춰 주세요</p>}
            <button type="button" aria-label={`${part.label} 선 이대로 맞아요`} onClick={() => onPair(now, [0, 1])} className={`${btnSecondarySm} mt-1 !px-4`}>이대로 맞아요</button>
          </>
        )}
      </figcaption>
    </figure>
  );
}

const Chip = ({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) => (
  <button
    type="button" aria-pressed={on} onClick={onClick}
    className={`inline-flex h-11 items-center gap-1 rounded-lg border px-4 text-[14px] ${on ? 'border-[#111111] bg-[#111111] font-semibold text-white' : 'border-[#E5E5E5] bg-white text-[#555555]'}`}
  >{on && <Check aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2.5} />}{label}</button>
);
