'use client';

/**
 * 체형 분석 중 모션그래픽 — 얼굴 분석 중 화면(FaceAnalysisProcessing)과 같은 톤.
 *
 *   1 위치 찾기 — 빛줄기가 사진을 훑는다. 실제로 사진을 분석하는 동안이다.
 *   2 길이 재기 — 몸에 맞춰 다가가며 배경이 어두워진다. 정면은 몸 윤곽선이 그려지고 치수선이 재는 곳마다
 *     움직이며 값이 하나씩 나온다. 옆모습은 두께를 잰 줄과 둘레가 나온다.
 *   3 결과 정리 — 사진이 밝아지고 결과로 넘어간다.
 *
 * 점·선·숫자는 모두 이 고객 사진에서 실제로 잰 값이다. 분석이 끝나야 2단계로 간다(꾸며 낸 퍼센트는 쓰지 않는다).
 * 분석하는 동안에는 화면 계산이 멈칫하므로, 빛줄기만은 끊기지 않는 CSS transform 으로 움직인다.
 */

import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Check } from 'lucide-react';
import type { BodyMeasure } from '@/lib/body-measure/poseMeasure';
import type { GirthKey, Girths } from '@/lib/body-measure/sideMeasure';
import { BodyFigure, SIDE_LABEL, frontBox, sideBox } from './BodyFigure';
import { DimensionMarks, OutlineMarks, heightLevels } from './BodyScanMarks';
import { makeCutout, makeOutline } from './bodyOutline';

export type ScanJob =
  | { kind: 'front'; photo: HTMLCanvasElement; result: BodyMeasure | null }
  | { kind: 'side'; photo: HTMLCanvasElement; found: { girths: Girths; top: number; bottom: number } | null };

const FRONT_STEPS = ['위치 찾기', '길이 재기', '결과 정리'];
const SIDE_STEPS = ['위치 찾기', '두께 재기', '둘레 계산'];
/** 값이 처음 나오는 때, 값 하나를 보여 주는 시간, 끝나고 머무는 시간 (ms) */
const FRONT_MS = { start: 1500, each: 800 };
const SIDE_MS = { start: 1000, each: 650 };
const HOLD_MS = 700;
const ease = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

export function BodyScanMotion({ job, onDone }: { job: ScanJob; onDone: () => void }) {
  const front = job.kind === 'front';
  const values = job.kind === 'front'
    ? job.result && heightLevels(job.result)
    : job.found && (Object.keys(SIDE_LABEL) as GirthKey[]).map((k) => ({ label: `${SIDE_LABEL[k]}둘레`, cm: job.found!.girths.cm[k] }));
  const count = values?.length ?? 0;
  const { start: startMs, each: eachMs } = front ? FRONT_MS : SIDE_MS;
  const measured = startMs + count * eachMs;
  const found = count > 0;

  const [elapsed, setElapsed] = useState(0);
  const doneRef = useRef(onDone);
  useEffect(() => { doneRef.current = onDone; }, [onDone]);
  useEffect(() => {
    if (!found) return;
    const start = performance.now();
    const id = setInterval(() => setElapsed(performance.now() - start), 50);
    const end = setTimeout(() => doneRef.current(), measured + HOLD_MS);
    return () => { clearInterval(id); clearTimeout(end); };
  }, [found, measured]);

  const step = !found ? 0 : elapsed < measured ? 1 : 2;
  const at = Math.min(count - 1, Math.floor((elapsed - startMs) / eachMs));
  const now = values && at >= 0 ? values[at] : null;
  const shown = now ? now.cm * ease((elapsed - startMs - at * eachMs) / (eachMs * 0.7)) : 0;

  // 사진 크기는 화면 높이에 맞춘다 — 제목·사진·단계가 휴대폰 한 화면에 다 들어오게
  return (
    <div className="mx-auto w-full" style={{ maxWidth: 'clamp(200px, 32vh, 340px)' }}>
      <style>{'@keyframes body-scan{0%{transform:translateY(-20%)}100%{transform:translateY(100%)}}'}</style>
      <p role="status" className="sr-only">{front ? '정면 사진을 분석하고 있어요' : '옆모습 사진을 분석하고 있어요'}</p>
      <BodyFigure
        photo={job.photo}
        box={job.kind === 'front' ? job.result && frontBox(job.result) : job.found && sideBox(job.found.girths, job.found.top, job.found.bottom)}
        alt={front ? '분석 중인 정면 사진' : '분석 중인 옆모습 사진'}
        overlay={(
          <>
            {!found && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ animation: 'body-scan 1.8s cubic-bezier(.45,0,.55,1) infinite alternate', willChange: 'transform' }}>
                <div className="h-[18%] border-b border-white" style={{ background: 'linear-gradient(transparent, rgba(255,255,255,.35))', boxShadow: '0 1px 14px rgba(255,255,255,.7)' }} />
              </div>
            )}
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 px-4 pb-4 pt-16 text-white" style={{ background: 'linear-gradient(transparent, rgba(10,10,10,.7))' }}>
              <p className="text-[13px]">{now ? now.label : front ? '몸의 위치를 찾고 있어요' : '옆모습을 찾고 있어요'}</p>
              <p className="mt-1 h-[44px] text-[44px] leading-none tracking-[-0.04em] tabular-nums" style={{ fontWeight: 200 }}>
                {now && <>{shown.toFixed(1)}<span className="ml-1 text-[16px] tracking-normal">cm</span></>}
              </p>
            </div>
          </>
        )}
      >
        <motion.rect
          x={-job.photo.width} y={-job.photo.height} width={job.photo.width * 3} height={job.photo.height * 3}
          fill="#0A0A0A" initial={{ opacity: 0.25 }} animate={{ opacity: step === 2 ? 0.2 : found ? (front ? 0.68 : 0.5) : 0.35 }} transition={{ duration: 0.6 }}
        />
        {job.kind === 'front' && job.result && <FrontMarks photo={job.photo} m={job.result} at={at} done={step === 2} />}
        {job.kind === 'side' && job.found && <SideMarks g={job.found.girths} />}
      </BodyFigure>

      <ol className="mt-4 -mx-5 grid grid-cols-3 border-t-2 border-[#111111]">
        {(front ? FRONT_STEPS : SIDE_STEPS).map((label, i) => (
          <li key={label} aria-current={i === step ? 'step' : undefined} className="border-r border-[#E5E5E5] px-1 pb-1 pt-3 text-center last:border-r-0">
            <p className="text-[11px] tracking-[0.14em] text-[#777777]">{String(i + 1).padStart(2, '0')}</p>
            <p className={`mt-1 inline-flex items-center gap-1 text-[14px] ${i <= step ? 'text-[#111111]' : 'text-[#999999]'}`} style={{ fontWeight: i === step ? 700 : 500 }}>
              {i < step && <Check className="h-3.5 w-3.5" strokeWidth={2.4} />}
              {label}
            </p>
          </li>
        ))}
      </ol>
      <div className="mt-2 h-11 text-center">
        {found && <button type="button" onClick={onDone} className="h-11 px-4 text-[13px] text-[#777777] hover:text-[#111111]">바로 결과 보기</button>}
      </div>
    </div>
  );
}

const LINE = { fill: 'none', stroke: '#FFFFFF', vectorEffect: 'non-scaling-stroke' as const };

/** 배경보다 밝게 남긴 몸 + 윤곽선 + 치수선. 숫자는 자주 바뀌므로 이 그림은 재는 곳이 바뀔 때만 다시 그린다 */
const FrontMarks = memo(function FrontMarks({ photo, m, at, done }: { photo: HTMLCanvasElement; m: BodyMeasure; at: number; done: boolean }) {
  const art = useMemo(() => ({ cutout: makeCutout(photo, m), outline: makeOutline(m), box: frontBox(m), levels: heightLevels(m) }), [photo, m]);
  return (
    <g>
      <motion.image href={art.cutout} x={0} y={0} width={m.width} height={m.height} initial={{ opacity: 0 }} animate={{ opacity: done ? 1 : 0.8 }} transition={{ duration: 0.6 }} />
      <motion.g animate={{ opacity: done ? 0 : 1 }} transition={{ duration: 0.5 }}>
        <OutlineMarks outline={art.outline} box={art.box} dim={at >= 0} />
        <DimensionMarks m={m} box={art.box} levels={art.levels} at={at} />
      </motion.g>
    </g>
  );
});

function SideMarks({ g }: { g: Girths }) {
  return (
    <g>
      {(Object.keys(SIDE_LABEL) as GirthKey[]).map((k, i) => {
        const [y, l, r] = g.sideSpans[k];
        const delay = (SIDE_MS.start + i * SIDE_MS.each) / 1000;
        return (
          <g key={k}>
            <motion.path {...LINE} strokeWidth={2.4} d={`M${l} ${y}H${r}`} initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ duration: 0.45, delay, ease: 'easeOut' }} />
            {/* 두께에서 둘레로 — 줄 둘레를 타원이 한 바퀴 돈다 */}
            <motion.ellipse {...LINE} strokeWidth={1.2} cx={(l + r) / 2} cy={y} rx={(r - l) / 2} ry={(r - l) * 0.13} initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 0.85 }} transition={{ duration: 0.6, delay: delay + 0.15, ease: 'easeInOut' }} />
          </g>
        );
      })}
    </g>
  );
}
