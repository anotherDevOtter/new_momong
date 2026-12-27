'use client';

/**
 * 몸 비율 4개 — 정면 사진에서 어깨·가슴·허리·엉덩이 너비를 재서 서로 나눈다.
 * 이름표로 높이를, 동그라미로 양 끝을 고치면 바로 다시 계산한다. 팔이 섞인 줄은 '측정 보류'로 두고 까닭을 적는다.
 * 타입을 정하는 데 쓰지 않는다 — 숫자만 보여 준다.
 */

import { useMemo } from 'react';
import { btnSecondarySm } from '@/components/ui/buttonTone';
import type { BodyMeasure, Pt } from '@/lib/body-measure/poseMeasure';
import { RATIO_LABEL, RATIO_PARTS, RATIO_ROWS, RATIO_VERSION, bodyEnds, measureRatios, ratioText, scanRatios, type RatioPart } from '@/lib/body-measure/bodyRatios';
import { BodyFigure, frontBox } from './BodyFigure';
import { Edited, Handle, Stroke, Tip } from './BodyLineEditor';
import type { LineEdits } from './photoMemory';

/** 선을 끌 수 있는 범위 — 바닥에서 키의 몇 배 */
const RANGE: Record<RatioPart, [number, number]> = { chest: [0.62, 0.82], waist: [0.5, 0.72], hip: [0.36, 0.6] };
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function BodyRatios({ photo, raw, edits, onEdits }: {
  photo: HTMLCanvasElement;
  /** 앱이 처음 찾은 값 */
  raw: BodyMeasure;
  edits: LineEdits;
  onEdits: (next: LineEdits) => void;
}) {
  const scan = useMemo(() => scanRatios(raw), [raw]);
  const auto = useMemo(() => measureRatios(raw, scan), [raw, scan]);
  const tips = edits.shoulder ?? raw.shoulderTips;
  const now = measureRatios(raw, scan, tips, edits.ratio);
  const box = frontBox(raw);
  const { headTop, floor } = raw.lines;
  const tall = floor - headTop, step = tall * 0.003;
  const moved = (k: RatioPart) => !!edits.ratio?.[k];
  const edited = !!edits.shoulder || RATIO_PARTS.some(moved);
  const holds = RATIO_PARTS.filter((k) => now.hold[k]);

  const moveLine = (k: RatioPart, y: number) => {
    const line = bodyEnds(raw, clamp(y, floor - tall * RANGE[k][1], floor - tall * RANGE[k][0]));
    onEdits({ ...edits, ratio: { ...edits.ratio, [k]: { ...line, set: {} } } });
  };
  const moveEnd = (k: RatioPart, side: 'l' | 'r', x: number) => {
    const line = now.lines[k];
    const next = side === 'l' ? { ...line, l: clamp(x, 0, line.r - 4) } : { ...line, r: clamp(x, line.l + 4, raw.width - 1) };
    onEdits({ ...edits, ratio: { ...edits.ratio, [k]: { ...next, set: { ...edits.ratio?.[k]?.set, [side]: true } } } });
  };
  const moveTip = (i: 0 | 1, p: Pt) => {
    const q = { x: clamp(p.x, box.x, box.x + box.w), y: clamp(p.y, headTop, floor) };
    onEdits({ ...edits, shoulder: i === 0 ? [q, tips[1]] : [tips[0], q] });
  };
  const widths = [
    { key: 'shoulder' as const, label: '어깨', edited: !!edits.shoulder, hold: false, autoHold: false },
    ...RATIO_PARTS.map((k) => ({ key: k, label: RATIO_LABEL[k], edited: moved(k), hold: !!now.hold[k], autoHold: !!auto.hold[k] })),
  ];

  return (
    <div className="mt-10">
      <div className="flex min-h-10 items-center justify-between gap-3">
        <h4 className="text-[16px] font-semibold text-[#111111]">몸 비율</h4>
        {edited && <button type="button" onClick={() => onEdits({ ...edits, ratio: undefined, shoulder: undefined })} className={`${btnSecondarySm} shrink-0 !px-4`}>처음 자리로</button>}
      </div>
      <p className="mt-1 text-[14px] leading-[1.7] text-[#444444]">선이 몸통 끝에 맞는지 봐 주세요. 이름표는 위아래로, 동그라미는 양옆으로 끌면 비율이 바로 바뀌어요. 어깨 끝은 실루엣의 어깨너비와 함께 움직여요.</p>

      <div className="mt-3 flex flex-col gap-5 sm:flex-row sm:items-start">
        <div className="mx-auto w-full max-w-[300px] shrink-0 sm:mx-0">
          <BodyFigure
            photo={photo} box={box} alt="어깨·가슴·허리·엉덩이 너비를 잰 정면 사진"
            overlay={<>
              {RATIO_PARTS.map((k) => (
                <Handle
                  key={k} box={box} label={RATIO_LABEL[k]} y={now.lines[k].y} right={false}
                  cm={((floor - now.lines[k].y) / tall) * 100} unit="키의 %" step={step} onMove={(y) => moveLine(k, y)}
                />
              ))}
              {([1, 0] as const).map((i) => (
                <Tip key={i} box={box} label={i === 1 ? '사진 왼쪽 어깨 끝' : '사진 오른쪽 어깨 끝'} at={tips[i]} step={step} onMove={(p) => moveTip(i, p)} />
              ))}
              {RATIO_PARTS.flatMap((k) => (['l', 'r'] as const).map((side) => (
                <Tip
                  key={k + side} box={box} flat label={`${RATIO_LABEL[k]} 선 ${side === 'l' ? '왼쪽' : '오른쪽'} 끝`}
                  at={{ x: now.lines[k][side], y: now.lines[k].y }} step={step} onMove={(p) => moveEnd(k, side, p.x)}
                />
              )))}
            </>}
          >
            <Stroke d={`M${tips[1].x} ${tips[1].y}L${tips[0].x} ${tips[0].y}`} width={2} />
            {RATIO_PARTS.map((k) => (
              <Stroke key={k} d={`M${now.lines[k].l} ${now.lines[k].y}H${now.lines[k].r}`} width={2} dash={now.hold[k] ? '5 4' : undefined} />
            ))}
          </BodyFigure>
        </div>

        <div className="min-w-0 flex-1">
          <dl className="border-t-2 border-[#111111]">
            {RATIO_ROWS.map((row) => {
              const v = now.values[row.key], a = auto.values[row.key];
              const changed = edited && (v === null ? '' : ratioText(row.key, v)) !== (a === null ? '' : ratioText(row.key, a));
              return (
                <div key={row.key} className="flex items-center justify-between gap-3 border-b border-[#E5E5E5] py-3">
                  <dt className="min-w-0">
                    <p className="text-[14px] font-semibold text-[#111111]">{row.label}{changed && <Edited />}</p>
                    <p className="mt-1 text-[12px] leading-[1.5] text-[#777777]">{changed ? `자동으로 잰 값 ${a === null ? '측정 보류' : ratioText(row.key, a)}` : row.hint}</p>
                  </dt>
                  <dd className={`whitespace-nowrap tabular-nums text-[#111111] ${v === null ? 'text-[14px] font-semibold' : 'text-[24px] leading-none tracking-[-0.02em]'}`} style={v === null ? undefined : { fontWeight: 300 }}>
                    {v === null ? '측정 보류' : ratioText(row.key, v)}
                  </dd>
                </div>
              );
            })}
          </dl>
          {holds.length > 0 && (
            <div role="status" className="mt-4 bg-[#FAFAFA] px-4 py-3.5 text-[13px] leading-[1.7] text-[#555555]">
              <p className="font-semibold text-[#111111]">측정 보류한 까닭</p>
              {holds.map((k) => <p key={k}>{now.hold[k]}</p>)}
              <p className="mt-1">팔을 몸에서 떼고 다시 찍거나, 점선의 양 끝 동그라미를 몸통에 맞춰 주세요.</p>
            </div>
          )}
          <details className="mt-3 text-[12px] leading-[1.7] text-[#777777]">
            <summary className="flex min-h-[36px] cursor-pointer items-center text-[#111111] underline underline-offset-4">잰 너비 보기</summary>
            <table className="w-full text-right tabular-nums">
              <thead><tr className="border-b border-[#E5E5E5]"><th className="py-1.5 text-left font-normal">사진 픽셀</th><th className="font-normal">자동</th><th className="font-normal">고친 값</th></tr></thead>
              <tbody>
                {widths.map((w) => (
                  <tr key={w.key} className="border-b border-[#E5E5E5]">
                    <th className="py-1.5 text-left font-normal">{w.label}</th>
                    <td>{w.autoHold ? '보류' : auto.px[w.key].toFixed(0)}</td><td>{!w.edited ? '–' : w.hold ? '보류' : now.px[w.key].toFixed(0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2">허리 굴곡 = (1 − 허리 × 2 ÷ (가슴 + 엉덩이)) × 100 · 계산식 {RATIO_VERSION}</p>
          </details>
        </div>
      </div>
    </div>
  );
}
