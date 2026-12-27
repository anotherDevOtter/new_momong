'use client';

/**
 * 측정선 확인 — 앱이 사진의 어디를 쟀는지 이름 붙은 선으로 보여 주고, 이름표를 끌어 높이를 고친다.
 *
 * 둘레 선: 앞모습에서 너비, 옆모습에서 앞뒤 두께를 잰 자리. 옮기면 앞·옆 모두 같은 높이에서 다시 잰다.
 * 어깨너비: 양쪽 어깨 끝의 동그라미를 끌어 고친다.
 * 길이 선: 바닥부터 선까지의 높이. 머리끝·발끝을 옮기면 키를 맞추는 기준이 바뀌어 모든 값이 다시 계산된다.
 * 선의 양 끝은 사진에서 찾은 몸 윤곽이다. 여기서는 높이만 고친다.
 */

import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { MoveVertical } from 'lucide-react';
import { btnSecondarySm } from '@/components/ui/buttonTone';
import { lineCm, type BodyMeasure, type LineKey, type Pt } from '@/lib/body-measure/poseMeasure';
import type { Facing, GirthKey, Girths } from '@/lib/body-measure/sideMeasure';
import { BodyFigure, SIDE_LABEL, frontBox, sideBox, type Box } from './BodyFigure';
import type { LineEdits } from './photoMemory';

const GIRTH_KEYS = Object.keys(SIDE_LABEL) as GirthKey[];
/** 끌 수 있는 범위 — 바닥에서 키의 몇 배 높이 */
const GIRTH_RANGE: Record<GirthKey, [number, number]> = { chestGirth: [0.6, 0.8], waistGirth: [0.5, 0.72], hipGirth: [0.38, 0.6] };
const LENGTH_LINES: { key: LineKey; label: string; right: boolean }[] = [
  { key: 'headTop', label: '머리끝', right: true },
  { key: 'waist', label: '허리', right: true },
  { key: 'hip', label: '엉덩이', right: false },
  { key: 'crotch', label: '가랑이', right: true },
  { key: 'knee', label: '무릎', right: false },
  { key: 'floor', label: '발끝', right: true },
];
const clamp = (v: number, [lo, hi]: [number, number]) => Math.min(hi, Math.max(lo, v));

/** found — 앱이 처음 찾은 값, girths — 고친 선으로 다시 잰 값 */
interface SideView { facing: Facing; photo: HTMLCanvasElement; girths: Girths; found: Girths; top: number; bottom: number }

export function BodyLineEditor({ photo, raw, result, sides, girths, heightCm, edits, onEdits }: {
  photo: HTMLCanvasElement;
  /** 앱이 처음 찾은 값 — 끄는 동안 사진이 움직이지 않게 자리를 잡는 데 쓴다 */
  raw: BodyMeasure;
  /** 고친 선으로 다시 계산한 값 */
  result: BodyMeasure;
  sides: SideView[];
  girths: Pick<Girths, 'cm' | 'depth' | 'width'> | null;
  heightCm: number;
  edits: LineEdits;
  onEdits: (next: LineEdits) => void;
}) {
  const [picked, setPicked] = useState<'girth' | 'length' | null>(null);
  const mode = picked ?? (sides.length ? 'girth' : 'length');
  const box = frontBox(raw);
  const { headTop, floor } = result.lines;
  /** 옆모습 선의 끝을 옮긴 부위인지 */
  const endsMoved = (key: GirthKey) => sides.some((s) => edits.ends?.[s.facing]?.[key]);
  const edited = Object.keys(edits.lines).length + Object.keys(edits.girths).length > 0 || !!edits.shoulder || GIRTH_KEYS.some(endsMoved);

  // 높이를 옮기면 그 부위의 양 끝은 새 높이에서 다시 찾는다
  const moveGirth = (key: GirthKey, f: number) =>
    onEdits({
      ...edits, girths: { ...edits.girths, [key]: clamp(f, GIRTH_RANGE[key]) },
      ends: { left: { ...edits.ends?.left, [key]: undefined }, right: { ...edits.ends?.right, [key]: undefined } },
    });
  const moveEnd = (s: SideView, key: GirthKey, i: 0 | 1, x: number) => {
    const [, l, r] = s.girths.sideSpans[key];
    const next: [number, number] = i === 0 ? [clamp(x, [0, r - 4]), r] : [l, clamp(x, [l + 4, s.photo.width - 1])];
    onEdits({ ...edits, ends: { ...edits.ends, [s.facing]: { ...edits.ends?.[s.facing], [key]: next } } });
  };
  const moveLine = (key: LineKey, y: number) => {
    // 머리끝과 발끝이 엇갈리지 않게, 나머지는 그 사이에서만
    const range: [number, number] = key === 'headTop' ? [0, result.lines.shoulder - 4]
      : key === 'floor' ? [result.lines.knee + 4, raw.height - 1] : [headTop + 4, floor - 4];
    // 머리끝은 눈에 보이는 머리 끝에 그린다 — 키를 맞추는 줄은 그보다 crownUp 만큼 아래
    onEdits({ ...edits, lines: { ...edits.lines, [key]: clamp(key === 'headTop' ? y + raw.crownUp : y, range) } });
  };

  const drawnY = (key: LineKey) => { const y = result.lines[key]; return key === 'headTop' && y !== null ? y - result.crownUp : y; };

  const tab = (id: 'girth' | 'length', label: string) => (
    <button
      type="button" aria-pressed={mode === id} onClick={() => setPicked(id)}
      className={`h-11 flex-1 border-b-2 text-[14px] ${mode === id ? 'border-[#111111] font-semibold text-[#111111]' : 'border-[#E5E5E5] text-[#777777]'}`}
    >{label}</button>
  );
  const tips = result.shoulderTips;
  const moveTip = (i: 0 | 1, p: Pt) => {
    const q = { x: clamp(p.x, [box.x, box.x + box.w]), y: clamp(p.y, [headTop, floor]) };
    onEdits({ ...edits, shoulder: i === 0 ? [q, tips[1]] : [tips[0], q] });
  };
  // 앞모습 사진이 나오는 두 탭 모두에 그린다
  const shoulderLine = <Stroke d={`M${tips[1].x} ${tips[1].y}L${tips[0].x} ${tips[0].y}`} width={2} />;
  const shoulderHandles = (
    <>
      <span
        aria-hidden="true" className="pointer-events-none absolute flex h-5 -translate-x-1/2 items-center bg-[#111111] px-1.5 text-[11px] font-semibold text-white"
        style={{ left: `${(((tips[0].x + tips[1].x) / 2 - box.x) / box.w) * 100}%`, top: `calc(${(((tips[0].y + tips[1].y) / 2 - box.y) / box.h) * 100}% + 6px)` }}
      >어깨너비</span>
      {([1, 0] as const).map((i) => (
        <Tip key={i} box={box} label={i === 1 ? '사진 왼쪽 어깨 끝' : '사진 오른쪽 어깨 끝'} at={tips[i]} step={((floor - headTop) / heightCm) * 0.5} onMove={(p) => moveTip(i, p)} />
      ))}
    </>
  );
  const heights = [
    ['허리', 'waist', result.cm.waistHeight], ['엉덩이', 'hip', result.cm.hipHeight],
    ['가랑이', 'crotch', result.cm.crotchHeight], ['무릎', 'knee', result.cm.kneeHeight],
  ] as const;

  return (
    <div>
      <div className="flex justify-end">
        {edited && <button type="button" onClick={() => onEdits({ lines: {}, girths: {}, ratio: edits.ratio })} className={`${btnSecondarySm} shrink-0 !px-4`}>처음 자리로</button>}
      </div>
      <div className="mt-2 flex">{tab('girth', '둘레 선')}{tab('length', '길이 선')}</div>

      {mode === 'girth' && sides.length === 0 && (
        <p className="mt-4 text-[13px] leading-[1.7] text-[#777777]">옆모습 사진을 더하면 가슴·허리·엉덩이 둘레를 어디서 쟀는지 볼 수 있어요.</p>
      )}

      {mode === 'girth' && sides.length > 0 && (
        <>
          <p className="mt-4 text-[14px] leading-[1.7] text-[#444444]">이름표를 위아래로, 어깨는 양 끝 동그라미를 끌면 값이 바로 바뀌어요. 앞과 옆은 같은 높이로 움직여요. 옆모습에 팔이 섞이면 선 끝의 동그라미를 몸통에 맞춰 주세요.</p>
          <div className="mx-auto mt-3 grid max-w-[300px] grid-cols-1 gap-3 sm:max-w-none sm:grid-cols-2">
            <figure>
              <BodyFigure
                photo={photo} box={box} alt="둘레의 너비를 잰 앞모습 사진"
                overlay={<>{shoulderHandles}{GIRTH_KEYS.map((k) => {
                  const y = sides[0].girths.frontSpans[k][0];
                  return (
                    <Handle
                      key={k} box={box} label={SIDE_LABEL[k]} y={y} right={false}
                      cm={((floor - y) / (floor - headTop)) * heightCm} step={((floor - headTop) / heightCm) * 0.5}
                      onMove={(next) => moveGirth(k, (floor - next) / (floor - headTop))}
                    />
                  );
                })}</>}
              >
                {shoulderLine}
                {GIRTH_KEYS.map((k) => <Span key={k} box={box} span={sides[0].girths.frontSpans[k]} />)}
              </BodyFigure>
              <figcaption className="mt-2 text-center text-[13px] text-[#777777]">앞모습 · 너비</figcaption>
            </figure>
            {sides.map((s) => {
              const b = sideBox(s.found, s.top, s.bottom), tall = s.bottom - s.top;
              return (
                <figure key={s.facing}>
                  <BodyFigure
                    photo={s.photo} box={b} alt="둘레의 앞뒤 두께를 잰 옆모습 사진"
                    overlay={<>{GIRTH_KEYS.map((k) => {
                      const y = s.girths.sideSpans[k][0];
                      return (
                        <Handle
                          key={k} box={b} label={SIDE_LABEL[k]} y={y} right={false}
                          cm={((s.bottom - y) / tall) * heightCm} step={(tall / heightCm) * 0.5}
                          onMove={(next) => moveGirth(k, (s.bottom - next) / tall)}
                        />
                      );
                    })}{GIRTH_KEYS.flatMap((k) => ([0, 1] as const).map((i) => (
                      <Tip
                        key={`${k}${i}`} box={b} flat label={`옆모습 ${SIDE_LABEL[k]} 선 ${i === 0 ? '왼쪽' : '오른쪽'} 끝`}
                        at={{ x: s.girths.sideSpans[k][i + 1], y: s.girths.sideSpans[k][0] }} step={(tall / heightCm) * 0.2} onMove={(p) => moveEnd(s, k, i, p.x)}
                      />
                    )))}</>}
                  >
                    {GIRTH_KEYS.map((k) => <Span key={k} box={b} span={s.girths.sideSpans[k]} />)}
                  </BodyFigure>
                  <figcaption className="mt-2 text-center text-[13px] text-[#777777]">옆모습 · 앞뒤 두께</figcaption>
                </figure>
              );
            })}
          </div>
          {girths && (
            <>
              <table className="mt-5 w-full border-t-2 border-[#111111] text-right text-[14px] tabular-nums text-[#111111]">
                <thead>
                  <tr className="border-b border-[#E5E5E5] text-[12px] text-[#777777]">
                    <th className="py-2 text-left font-normal">cm</th><th className="font-normal">너비</th><th className="font-normal">두께</th><th className="font-normal">둘레</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-[#E5E5E5]">
                    <th className="py-3 text-left font-semibold">어깨{edits.shoulder && <Edited />}</th>
                    <td>{result.cm.shoulderWidth.toFixed(1)}</td><td className="text-[#BBBBBB]">–</td><td className="text-[#BBBBBB]">–</td>
                  </tr>
                  {GIRTH_KEYS.map((k) => (
                    <tr key={k} className="border-b border-[#E5E5E5]">
                      <th className="py-3 text-left font-semibold">{SIDE_LABEL[k]}{(edits.girths[k] !== undefined || endsMoved(k)) && <Edited />}</th>
                      <td>{girths.width[k].toFixed(1)}</td><td>{girths.depth[k].toFixed(1)}</td><td className="font-semibold">{girths.cm[k].toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-[12px] leading-[1.7] text-[#777777]">둘레는 너비와 두께로 계산한 뒤, 줄자와 비교한 시험에서 찾은 오차만큼 고친 값이에요.</p>
            </>
          )}
        </>
      )}

      {mode === 'length' && (
        <>
          <p className="mt-4 text-[14px] leading-[1.7] text-[#444444]">이름표를 위아래로, 어깨는 양 끝 동그라미를 끌면 값이 바로 바뀌어요. 머리끝과 발끝을 옮기면 모든 값이 다시 계산돼요.</p>
          <div className="mt-3 flex flex-col gap-5 sm:flex-row sm:items-start">
            <div className="mx-auto w-full max-w-[300px] shrink-0 sm:mx-0">
              <BodyFigure
                photo={photo} box={box} alt="길이를 잰 앞모습 사진"
                overlay={<>{shoulderHandles}{LENGTH_LINES.map((l) => {
                  const y = drawnY(l.key);
                  return y !== null && (
                    <Handle
                      key={l.key} box={box} label={l.label} y={y} right={l.right}
                      cm={lineCm(l.key, ((floor - (result.lines[l.key] ?? y)) / (floor - headTop)) * heightCm)} step={((floor - headTop) / heightCm) * 0.5} onMove={(next) => moveLine(l.key, next)}
                    />
                  );
                })}</>}
              >
                {LENGTH_LINES.map((l) => {
                  const y = drawnY(l.key);
                  return y !== null && <Stroke key={l.key} d={`M${box.x} ${y}H${box.x + box.w}`} width={1.2} />;
                })}
                {shoulderLine}
              </BodyFigure>
            </div>
            <div className="min-w-0 flex-1">
              <dl className="border-t-2 border-[#111111] text-[14px] text-[#111111]">
                {heights.map(([label, key, v]) => (
                  <div key={key} className="flex items-baseline justify-between border-b border-[#E5E5E5] py-3">
                    <dt className="font-semibold">{label}{edits.lines[key] !== undefined && <Edited />}</dt>
                    <dd className="tabular-nums">{v === null ? '—' : v.toFixed(1)}</dd>
                  </div>
                ))}
                <div className="flex items-baseline justify-between border-b border-[#E5E5E5] py-3">
                  <dt className="font-semibold">어깨너비{edits.shoulder && <Edited />}</dt><dd className="tabular-nums">{result.cm.shoulderWidth.toFixed(1)}</dd>
                </div>
              </dl>
              <p className="mt-2 text-[12px] leading-[1.7] text-[#777777]">높이는 발끝부터 잰 cm예요. 엉덩이와 가랑이는 줄자 값에 맞춰 조금 더한 값이에요. 어깨너비는 양쪽 어깨 끝 사이예요.</p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export const Edited = () => <span className="ml-1.5 text-[12px] font-normal text-[#777777]">고침</span>;

export function Stroke({ d, width, dash }: { d: string; width: number; dash?: string }) {
  return (
    <g fill="none">
      <path d={d} stroke="#FFFFFF" strokeWidth={width + 2.4} vectorEffect="non-scaling-stroke" opacity={0.75} strokeDasharray={dash} />
      <path d={d} stroke="#111111" strokeWidth={width} vectorEffect="non-scaling-stroke" strokeDasharray={dash} />
    </g>
  );
}

/** 실제로 잰 구간(굵은 선, 양 끝 눈금)과 이름표까지 잇는 점선 */
function Span({ box, span: [y, l, r] }: { box: Box; span: [number, number, number] }) {
  const tick = box.w * 0.022;
  return (
    <>
      <Stroke d={`M${box.x} ${y}H${l}`} width={0.8} dash="3 4" />
      <Stroke d={`M${l} ${y}H${r}M${l} ${y - tick}V${y + tick}M${r} ${y - tick}V${y + tick}`} width={2} />
    </>
  );
}

/** 선 끝 동그라미 — 위아래·양옆으로 끈다. flat 이면 양옆으로만 쓰는 작은 점 */
export function Tip({ box, label, at, step, flat = false, onMove }: { box: Box; label: string; at: Pt; step: number; flat?: boolean; onMove: (p: Pt) => void }) {
  const grab = useRef<Pt | null>(null);
  const where = (e: PointerEvent<HTMLButtonElement>): Pt => {
    const r = e.currentTarget.parentElement!.getBoundingClientRect();
    return { x: box.x + ((e.clientX - r.left) / r.width) * box.w, y: box.y + ((e.clientY - r.top) / r.height) * box.h };
  };
  const onKey = (e: KeyboardEvent) => {
    const [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key] ?? [0, 0];
    if (!dx && !dy) return;
    e.preventDefault();
    onMove({ x: at.x + dx * step, y: at.y + dy * step });
  };
  return (
    <button
      type="button" aria-label={`${label} — 화살표 키로 옮기기`}
      onPointerDown={(e) => { const p = where(e); grab.current = { x: p.x - at.x, y: p.y - at.y }; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => { if (grab.current) { const p = where(e); onMove({ x: p.x - grab.current.x, y: p.y - grab.current.y }); } }}
      onPointerUp={() => { grab.current = null; }}
      onPointerCancel={() => { grab.current = null; }}
      onKeyDown={onKey}
      className={`absolute flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 ${flat ? 'cursor-ew-resize' : 'cursor-move'} touch-none select-none items-center justify-center rounded-full outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#111111]`}
      style={{ left: `${((at.x - box.x) / box.w) * 100}%`, top: `${((at.y - box.y) / box.h) * 100}%` }}
    >
      <span className={`${flat ? 'h-2.5 w-2.5' : 'h-3.5 w-3.5'} rounded-full border-2 border-[#111111] bg-white`} />
    </button>
  );
}

/** 끄는 이름표 — 세로 자리는 사진 픽셀(y)로 주고받는다. 키보드 위아래 화살표는 0.5cm 씩 */
export function Handle({ box, label, y, right, cm, unit = 'cm', step, onMove }: {
  box: Box; label: string; y: number; right: boolean; cm: number; unit?: string; step: number; onMove: (y: number) => void;
}) {
  const grab = useRef<number | null>(null);
  const at = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.parentElement!.getBoundingClientRect();
    return box.y + ((e.clientY - r.top) / r.height) * box.h;
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    onMove(y + (e.key === 'ArrowUp' ? -step : step));
  };
  return (
    <div
      role="slider" tabIndex={0} aria-orientation="vertical" aria-label={`${label} 선 높이`}
      aria-valuemin={0} aria-valuemax={250} aria-valuenow={Math.round(cm * 10) / 10} aria-valuetext={unit === 'cm' ? `바닥에서 ${cm.toFixed(1)}cm` : `바닥에서 ${unit.replace('%', `${cm.toFixed(0)}%`)}`}
      onPointerDown={(e) => { grab.current = at(e) - y; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => { if (grab.current !== null) onMove(at(e) - grab.current); }}
      onPointerUp={() => { grab.current = null; }}
      onPointerCancel={() => { grab.current = null; }}
      onKeyDown={onKey}
      className={`absolute flex h-9 -translate-y-1/2 cursor-ns-resize touch-none select-none items-center outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#111111] ${right ? 'right-0 pl-3' : 'left-0 pr-3'}`}
      style={{ top: `${((y - box.y) / box.h) * 100}%` }}
    >
      <span className="flex h-6 items-center gap-0.5 bg-[#111111] pl-1 pr-1.5 text-[12px] font-semibold text-white">
        <MoveVertical aria-hidden="true" className="h-3 w-3" strokeWidth={2} />{label}
      </span>
    </div>
  );
}
