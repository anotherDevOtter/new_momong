'use client';

/**
 * 체형 분석 결과 — 상담자와 고객이 같이 보는 화면. (2026-12-27)
 * 맨 위에 전신 앞모습 · 옆모습을 나란히 두고 치수를 사진 위에 바로 적는다. 그 아래로 등신 비율 · 치수 · 골격 타입 · 실루엣 순서로 이어진다.
 *   등신 비율 = 키 ÷ 얼굴 길이
 *   골격 타입 = 밸런스 체크에서 가장 많이 고른 타입 (여자는 사진에 맞춘 선으로 추천)
 *   실루엣   = 골격 타입 + 가슴·허리·엉덩이둘레 · 어깨너비
 * 값을 고치는 칸과 결과를 정하는 데 쓰지 않는 값은 PhotoMeasureReference 의 '상담자 메뉴'에 둔다.
 * 사진으로 잰 값이 먼저 들어가고, 줄자로 잰 값을 적으면 그 값이 우선이다.
 * 체형코드(교재): 두신지수 · 2D 체형 · 3D 체형 순서. 2D 자리는 앱 실루엣 글자를 쓴다. 74AW = 7.4등신 · A형 실루엣 · 웨이브.
 */

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { averageFor, type BodyMeasure, type Sex } from '@/lib/body-measure/poseMeasure';
import { ageBandLabel, averageBody, type AgeBand } from '@/lib/body-measure/ageAverage';
import type { GirthKey, Girths } from '@/lib/body-measure/sideMeasure';
import { shoulderFromPhoto, silhouetteFrom } from '@/lib/body-measure/shape2d';
import type { HeadLength } from '@/lib/body-measure/headLength';
import { btnPrimary, btnSecondary } from '@/components/ui/buttonTone';
import { BODY_TYPE_INFO, type BodyType } from '@/components/new/bodyTypeData';
import { silhouetteOf } from '@/components/new/bodyTypeGuide';
import { maleSilhouetteOf } from '@/components/new/bodyTypeGuideMale';
import { SilhouetteShape } from '@/components/new/bodyTypeVisuals';
import { BodyFigure, FIGURE_RATIO, SIDE_LABEL, frontBox, sideBox, type Box } from './BodyFigure';
import type { TapeKey, TapeText } from './photoMemory';

const LETTER: Record<BodyType, string> = { straight: 'S', wave: 'W', natural: 'N' };
const GIRTHS: { key: GirthKey; label: string }[] = [
  { key: 'chestGirth', label: '가슴둘레' },
  { key: 'waistGirth', label: '허리둘레' },
  { key: 'hipGirth', label: '엉덩이둘레' },
];
/** 평균과 '비슷해요'라고 하는 폭(cm) — 사진이 줄자와 다른 만큼은 차이라고 하지 않는다. 줄자로 적은 값은 1cm */
const NEAR = { girth: 4, shoulder: 2, tape: 1 };

/** 적은 글자를 치수로. 말이 안 되는 숫자는 아직 덜 적은 것으로 보고 쓰지 않는다 */
const parse = (key: TapeKey, text: string | undefined) => {
  const v = Number(text);
  const [lo, hi] = key === 'head' ? [15, 32] : [45, 160];
  return text && v >= lo && v <= hi ? v : null;
};
const signed = (d: number) => (Math.abs(d) < 0.05 ? '같음' : `${d > 0 ? '+' : '−'}${Math.abs(d).toFixed(1)}`);

export interface SideShot { photo: HTMLCanvasElement; girths: Girths; top: number; bottom: number }

export function BodyResult({ sex, band, height, front, photo, side, head, girths, odd, bodyType, silhouette, onSilhouette, tape, picks, typePanel, onAddSide, sideFailed, onBalanceTab }: {
  sex: Sex;
  /** 고객 나이대. 모르면 all */
  band: AgeBand;
  height: number;
  front: BodyMeasure;
  photo: HTMLCanvasElement;
  /** 옆모습 — 아직 없으면 null */
  side: SideShot | null;
  head: HeadLength | null;
  /** 옆모습 사진이 있을 때만 */
  girths: Record<GirthKey, number> | null;
  /** 나오기 힘든 길이의 사진 — 사진 값으로는 타입을 말하지 않는다 */
  odd: boolean;
  /** 고객의 골격 타입(3D). 아직 정하지 않았으면 null */
  bodyType: BodyType | null;
  /** 실루엣 타입 탭에서 고른 실루엣 */
  silhouette: string | null;
  onSilhouette: (id: string) => void;
  tape: TapeText;
  /** 밸런스 체크에서 고른 칸 수 — 골격 타입은 이것으로 정해진다 */
  picks: number;
  /** 골격 타입을 추천하는 칸 (여자) */
  typePanel: ReactNode;
  onAddSide: () => void;
  sideFailed: boolean;
  onBalanceTab: () => void;
}) {
  const [finding, setFinding] = useState(false);
  const male = sex === 'M';
  const guide = male ? maleSilhouetteOf : silhouetteOf;
  const typed = (key: TapeKey) => parse(key, tape[key]);
  const headCm = typed('head') ?? head?.cm ?? null;
  const heads = headCm ? height / headCm : null;
  const headsOk = heads !== null && (!odd || typed('head') !== null);
  const value = (key: GirthKey) => typed(key) ?? girths?.[key] ?? null;
  const values = { chestGirth: value('chestGirth'), waistGirth: value('waistGirth'), hipGirth: value('hipGirth') };
  const allTyped = GIRTHS.every((g) => typed(g.key) !== null);
  const { chestGirth, waistGirth, hipGirth } = values;
  const full = chestGirth !== null && waistGirth !== null && hipGirth !== null ? { chestGirth, waistGirth, hipGirth, shoulder: shoulderFromPhoto(front, height, sex) } : null;
  const typeOk = !odd || allTyped;
  const found = full && typeOk && bodyType ? silhouetteFrom(full, sex, band, bodyType, !allTyped) : null;
  // 상담자가 직접 고른 실루엣이 있으면 그것을 쓴다
  const shown = bodyType && silhouette ? guide(bodyType, silhouette) : found && bodyType ? guide(bodyType, found.id) : null;
  const average = averageBody(sex, band);
  const averageHeads = average.height / average.head;
  const who = `${ageBandLabel[band]} ${male ? '남자' : '여자'}`;
  const code = headsOk && shown && bodyType ? `${Math.round(heads * 10)}${shown.id}${LETTER[bodyType]}` : null;
  const type = bodyType && BODY_TYPE_INFO[bodyType];

  return (
    <div>
      <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
        <Shot label="앞모습">
          <FrontShot photo={photo} front={front} head={head} headCm={headCm} />
        </Shot>
        <Shot label="옆모습">
          {side ? <SideView side={side} values={values} /> : (
            <button type="button" onClick={onAddSide} className="flex w-full flex-col items-center justify-center gap-3 border border-dashed border-[#BBBBBB] bg-[#FAFAFA] px-3 text-center hover:border-[#111111]" style={{ aspectRatio: FIGURE_RATIO }}>
              <Plus aria-hidden="true" className="h-6 w-6 text-[#666666]" strokeWidth={1.25} />
              <span className="text-[15px] font-semibold text-[#111111]">옆모습 더하기</span>
              <span className="text-[13px] leading-[1.6] text-[#666666]">가슴 · 허리 · 엉덩이<br />둘레를 잴 수 있어요</span>
            </button>
          )}
        </Shot>
      </div>
      {sideFailed && <p role="alert" className="mt-3 text-[14px] leading-[1.6] text-[#D93025]">옆모습에서 사람을 찾지 못했어요. 머리부터 발끝까지 나온 사진으로 다시 해 주세요.</p>}

      <Section title="등신 비율">
        {headsOk ? (
          <>
            <Big>{heads.toFixed(1)}<span className="ml-0.5 text-[20px]">등신</span></Big>
            <Say>키가 얼굴 길이의 {heads.toFixed(1)}배예요.</Say>
            <HeadsBar value={heads} average={averageHeads} />
          </>
        ) : <Say>{heads ? '사진 길이가 맞지 않아 보여 드리지 않아요.' : '얼굴 길이를 찾지 못했어요. 줄자로 재서 적으면 나와요.'}</Say>}
      </Section>

      <Section title="치수">
        <p className="flex items-center gap-4 text-[13px] text-[#666666]">
          <span className="flex items-center gap-1.5"><span aria-hidden="true" className="h-3 w-3 rounded-full bg-[#111111]" />고객님</span>
          <span className="flex items-center gap-1.5"><span aria-hidden="true" className="h-3.5 w-0.5 bg-[#999999]" />{who} 평균</span>
        </p>
        <ul className="mt-2">
          <SizeBar label="어깨너비" value={front.cm.shoulderWidth} average={averageFor(sex, 'shoulderWidth', height)} span={8} near={NEAR.shoulder} />
          {GIRTHS.map((g) => <SizeBar key={g.key} label={g.label} value={values[g.key]} average={average[g.key]} span={24} near={typed(g.key) === null ? NEAR.girth : NEAR.tape} />)}
        </ul>
        <p className="mt-4 text-[13px] leading-[1.7] text-[#666666]">사진으로 잰 값이라 줄자와 2~5cm 다를 수 있어요. 어깨너비는 같은 키 평균과 비교해요.</p>
      </Section>

      <Section title="골격 타입">
        {type ? (
          <>
            <Big>{type.ko}</Big>
            <Say>{type.summary}</Say>
            <ul aria-label="키워드" className="mt-4 flex flex-wrap gap-2">
              {type.keywords.map((k) => <li key={k} className="rounded-full bg-[#F4F4F4] px-3.5 py-1.5 text-[14px] text-[#111111]">{k}</li>)}
            </ul>
            <p className="mt-4 text-[13px] text-[#666666]">밸런스 체크 {picks}곳을 보고 정했어요.</p>
          </>
        ) : <Say>{typePanel ? '목 · 허리 · 엉덩이를 함께 보면서 찾아요.' : odd ? '사진 길이가 맞지 않아 추천하지 않아요. 밸런스 체크에서 골라 주세요.' : '부위마다 가까운 그림을 고르면 정해져요.'}</Say>}
        <div className="mt-5 grid gap-2.5 sm:auto-cols-fr sm:grid-flow-col">
          {typePanel && <button type="button" aria-expanded={finding} onClick={() => setFinding(!finding)} className={type || finding ? btnSecondary : btnPrimary}>{finding ? '접기' : type ? '사진으로 다시 보기' : '사진으로 찾기'}</button>}
          <button type="button" onClick={onBalanceTab} className={type || typePanel ? btnSecondary : btnPrimary}>{type ? '밸런스 체크에서 바꾸기' : '밸런스 체크에서 고르기'}</button>
        </div>
        {finding && typePanel && <div className="mt-6">{typePanel}</div>}
      </Section>

      <Section title="실루엣">
        {shown && type && bodyType ? (
          <>
            <div className="flex items-center gap-5 sm:gap-8">
              <div className="min-w-0 flex-1">
                <Big>{shown.label}</Big>
                <p className="mt-2 text-[16px] font-semibold text-[#111111]">{shown.shape}</p>
                <Say>{shown.desc}</Say>
              </div>
              <div className="w-[96px] shrink-0 sm:w-[120px]"><SilhouetteShape id={shown.id} size={240} male={male} /></div>
            </div>
            {!silhouette && found?.maybe && <p className="mt-4 text-[14px] leading-[1.7] text-[#666666]">{guide(bodyType, found.maybe)?.label}과 비슷한 점도 있어요.</p>}
            <p className="mt-2 text-[13px] text-[#666666]">{silhouette && silhouette !== found?.id ? '실루엣 타입에서 정해 둔 모양이에요.' : `${type.ko} 골격과 치수로 찾았어요.`}</p>
            {found && silhouette !== found.id && (
              <button type="button" onClick={() => onSilhouette(found.id)} className={`${btnPrimary} mt-5 w-full`}>{found.id}형으로 정하기</button>
            )}
          </>
        ) : <Say>{!full ? '옆모습 사진을 더하면 나와요.' : !typeOk ? '사진 길이가 맞지 않아 보여 드리지 않아요.' : '골격 타입을 정하면 바로 나와요.'}</Say>}
        {code && <p className="mt-4 text-[13px] text-[#666666]">체형코드 <b className="ml-1 font-semibold tracking-[0.04em] text-[#111111]">{code}</b></p>}
      </Section>
    </div>
  );
}

const Shot = ({ label, children }: { label: string; children: ReactNode }) => (
  <figure className="min-w-0">
    {children}
    <figcaption className="mt-2 text-center text-[14px] font-semibold text-[#111111]">{label}</figcaption>
  </figure>
);

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section aria-label={title} className="mt-10 border-t border-[#111111] pt-5">
    <h4 className="mb-3 text-[15px] font-semibold text-[#666666]">{title}</h4>
    {children}
  </section>
);
const Big = ({ children }: { children: ReactNode }) => <p className="text-[34px] font-semibold leading-[1.15] tracking-[-0.03em] text-[#111111]">{children}</p>;
const Say = ({ children }: { children: ReactNode }) => <p className="mt-3 text-[16px] leading-[1.7] text-[#333333]">{children}</p>;

/** 막대 위 자리(%) — 평균이 가운데, 양 끝이 평균 ± span */
const spot = (value: number, average: number, span: number) => Math.min(97, Math.max(3, 50 + ((value - average) / span) * 50));

function HeadsBar({ value, average }: { value: number; average: number }) {
  const at = spot(value, average, 1.5);
  return (
    <div className="mt-6">
      <div className="relative h-7 text-[13px] font-semibold text-[#111111]">
        <span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `clamp(24px, ${at}%, calc(100% - 24px))` }}>고객님</span>
      </div>
      <Bar at={at} />
      <p className="mt-3 text-center text-[13px] text-[#666666]">평균 {average.toFixed(1)}등신</p>
    </div>
  );
}

const Bar = ({ at }: { at: number }) => (
  <div aria-hidden="true" className="relative h-1.5 rounded-full bg-[#E8E8E8]">
    <span className="absolute left-1/2 top-1/2 h-4 w-0.5 -translate-x-1/2 -translate-y-1/2 bg-[#999999]" />
    <span className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#111111]" style={{ left: `${at}%` }} />
  </div>
);

function SizeBar({ label, value, average, span, near }: { label: string; value: number | null; average: number; span: number; near: number }) {
  const d = value === null ? 0 : value - average;
  return (
    <li className="border-b border-[#EEEEEE] py-4 last:border-b-0">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[16px] font-semibold text-[#111111]">{label}</span>
        {value === null
          ? <span className="text-[14px] text-[#666666]">옆모습이 필요해요</span>
          : <span className="text-[22px] font-semibold tracking-[-0.02em] tabular-nums text-[#111111]">{value.toFixed(1)}<span className="ml-0.5 text-[14px] font-normal text-[#666666]">cm</span></span>}
      </div>
      {value !== null && (
        <>
          <div className="mt-3"><Bar at={spot(value, average, span)} /></div>
          <p className="mt-2.5 text-[14px] text-[#555555]">평균 {average.toFixed(1)}cm{Math.abs(d) < near ? '와 비슷해요' : `보다 ${Math.abs(d).toFixed(1)}cm ${d > 0 ? '커요' : '작아요'}`}</p>
        </>
      )}
    </li>
  );
}

/** 전신 앞모습 — 얼굴 길이와 어깨너비 */
function FrontShot({ photo, front, head, headCm }: { photo: HTMLCanvasElement; front: BodyMeasure; head: HeadLength | null; headCm: number | null }) {
  const box = frontBox(front), [r, l] = front.shoulderTips;
  const top = front.lines.headTop - front.crownUp;
  const end = l.x > r.x ? l : r;
  // 얼굴 옆 — 어깨 끝과 얼굴 가운데의 중간쯤
  const x = front.points[0].x + (end.x - front.points[0].x) * 0.72, cap = box.w * CAP;
  const face = head && headCm ? { top, chin: head.chinY, cm: headCm } : null;
  return (
    <BodyFigure
      photo={photo} box={box} alt="얼굴 길이와 어깨너비를 표시한 전신 앞모습"
      overlay={<>
        {face && <DimText box={box} label="얼굴" cm={face.cm} x={x} y={(face.top + face.chin) / 2} side order={0} />}
        <DimText box={box} label="어깨" cm={front.cm.shoulderWidth} x={(l.x + r.x) / 2} y={(l.y + r.y) / 2} nameAt={end} order={1} />
      </>}
    >
      {face && <DimLine d={`M${x} ${face.top}V${face.chin}M${x - cap} ${face.top}H${x + cap}M${x - cap} ${face.chin}H${x + cap}`} upright order={0} />}
      <DimLine d={`M${l.x} ${l.y}L${r.x} ${r.y}M${l.x} ${l.y - cap}V${l.y + cap}M${r.x} ${r.y - cap}V${r.y + cap}`} order={1} />
    </BodyFigure>
  );
}

/** 전신 옆모습 — 가슴 · 허리 · 엉덩이둘레 */
function SideView({ side, values }: { side: SideShot; values: Record<GirthKey, number | null> }) {
  const mid = sideBox(side.girths, side.top, side.bottom);
  // 부위 이름이 사진 밖으로 나가지 않게 몸을 조금 왼쪽에 둔다 — 사진 밖이 보이지 않을 만큼만
  const box = { ...mid, x: mid.x + Math.max(0, Math.min(mid.w * 0.12, side.photo.width - mid.x - mid.w)) };
  const cap = box.w * CAP;
  return (
    <BodyFigure
      photo={side.photo} box={box} alt="가슴·허리·엉덩이둘레를 표시한 전신 옆모습"
      overlay={GIRTHS.map((g, i) => {
        const [y, a, b] = side.girths.sideSpans[g.key];
        return <DimText key={g.key} box={box} label={SIDE_LABEL[g.key]} cm={values[g.key]} x={(a + b) / 2} y={y} nameAt={{ x: b, y }} order={i} />;
      })}
    >
      {GIRTHS.map((g, i) => {
        const [y, a, b] = side.girths.sideSpans[g.key];
        return <DimLine key={g.key} d={`M${a} ${y}H${b}M${a} ${y - cap}V${y + cap}M${b} ${y - cap}V${y + cap}`} order={i} />;
      })}
    </BodyFigure>
  );
}

/* ── 치수선 — 잰 자리에 흰 선과 양 끝 눈금, 선 위에 숫자, 선 끝에 부위 이름 ── */

/** 끝 눈금 길이의 절반 (칸 너비 대비) */
const CAP = 0.016;
const EASE = [0.16, 1, 0.3, 1] as const;
/** 부위마다 차례로 나오는 간격(초) */
const STEP = 0.16;
const ON_PHOTO = { textShadow: '0 0 2px rgba(0,0,0,0.65), 0 0 6px rgba(0,0,0,0.35)' };
const ON_BACKDROP = { textShadow: '0 0 3px #FFFFFF, 0 0 3px #FFFFFF' };

/** 가운데에서 양 끝으로 그려지는 선 */
function DimLine({ d, order, upright }: { d: string; order: number; upright?: boolean }) {
  const still = useReducedMotion();
  return (
    <motion.g
      fill="none"
      initial={still ? false : upright ? { scaleY: 0 } : { scaleX: 0 }}
      animate={upright ? { scaleY: 1 } : { scaleX: 1 }}
      transition={{ duration: 0.55, ease: EASE, delay: order * STEP }}
    >
      <path d={d} stroke="#111111" strokeOpacity={0.35} strokeWidth={3.6} vectorEffect="non-scaling-stroke" />
      <path d={d} stroke="#FFFFFF" strokeWidth={1.6} vectorEffect="non-scaling-stroke" />
    </motion.g>
  );
}

/** 선이 그려진 뒤 0에서 올라가는 정도(0~1). 처음 한 번만 움직이고 그 뒤로 바뀐 값은 바로 보인다 */
function useCountUp(delay: number): number {
  const still = useReducedMotion();
  const [k, setK] = useState(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    let raf = 0;
    const from = performance.now() + delay * 1000;
    const step = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - from) / 700));
      setK(1 - (1 - p) ** 4);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [still, delay]);
  return still ? 1 : k;
}

/** 숫자는 선 가운데 위에, 부위 이름은 선 끝 옆에. side면 세로선 옆에 나란히 둔다 */
function DimText({ box, label, cm, x, y, nameAt, side, order }: {
  box: Box; label: string; cm: number | null; x: number; y: number; nameAt?: { x: number; y: number }; side?: boolean; order: number;
}) {
  const still = useReducedMotion();
  const delay = order * STEP + 0.4;
  const k = useCountUp(delay);
  const at = (px: number, py: number) => ({ left: `${((px - box.x) / box.w) * 100}%`, top: `${((py - box.y) / box.h) * 100}%` });
  const fade = { initial: still ? false : { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.3, delay } } as const;
  const slide = { initial: still ? false : { opacity: 0, x: -6 }, animate: { opacity: 1, x: 0 }, transition: { duration: 0.45, ease: EASE, delay: delay + 0.1 } } as const;
  const number = cm !== null && (
    <motion.b {...fade} className="block text-[12px] font-medium leading-none tabular-nums text-white sm:text-[15px]" style={ON_PHOTO}>{(cm * k).toFixed(1)}</motion.b>
  );
  const name = <motion.span {...slide} className="block text-[11px] font-medium leading-none text-[#111111] sm:text-[13px]" style={ON_BACKDROP}>{label}</motion.span>;
  if (side) {
    return <span className="pointer-events-none absolute ml-1.5 flex -translate-y-1/2 items-center gap-1.5 whitespace-nowrap sm:ml-2" style={at(x, y)}>{number}{name}</span>;
  }
  return (
    <>
      <span className="pointer-events-none absolute -translate-x-1/2 -translate-y-full whitespace-nowrap pb-1 sm:pb-1.5" style={at(x, y)}>{number}</span>
      {nameAt && <span className="pointer-events-none absolute ml-1.5 -translate-y-1/2 whitespace-nowrap sm:ml-2" style={at(nameAt.x, nameAt.y)}>{name}</span>}
    </>
  );
}

/** 상담자 메뉴 — 줄자로 잰 값 적기 */
export function TapeEditor({ sex, band, height, front, photo, head, girths, tape, onTape }: {
  sex: Sex; band: AgeBand; height: number; front: BodyMeasure; photo: HTMLCanvasElement; head: HeadLength | null;
  girths: Record<GirthKey, number> | null; tape: TapeText; onTape: (key: TapeKey, text: string) => void;
}) {
  const average = averageBody(sex, band);
  const cell = (key: TapeKey, auto: number | null) => ({
    value: parse(key, tape[key]) ?? auto, average: average[key],
    input: { text: tape[key], photo: auto, onChange: (t: string) => onTape(key, t) },
  });
  return (
    <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
      {head && (
        <figure className="mx-auto w-full max-w-[200px] shrink-0 sm:mx-0">
          <HeadCheck photo={photo} front={front} head={head} />
          <figcaption className="mt-2 text-[13px] leading-[1.6] text-[#666666]">사진은 머리카락까지 길게 나와서, 얼굴 길이는 줄자 값에 맞춰 줄인 숫자예요.</figcaption>
        </figure>
      )}
      <div className="min-w-0 flex-1">
        <SizeTable>
          <Row label="키" value={height} average={average.height} />
          <Row label="얼굴 길이" {...cell('head', head?.cm ?? null)} />
          {GIRTHS.map((g) => <Row key={g.key} label={g.label} {...cell(g.key, girths?.[g.key] ?? null)} />)}
        </SizeTable>
        <p className="mt-3 text-[13px] leading-[1.7] text-[#666666]">
          밑줄 친 숫자를 고치면 결과가 바로 바뀌어요. 평균은 사이즈코리아 8차 한국인 {ageBandLabel[band]} {sex === 'M' ? '남자' : '여자'}예요.{band === 'all' && ' 고객 정보에 연령대를 넣으면 나이대 평균으로 바뀌어요.'}
        </p>
      </div>
    </div>
  );
}

function SizeTable({ children }: { children: ReactNode }) {
  return (
    <table className="w-full border-t border-[#111111] text-left">
      <thead>
        <tr className="border-b border-[#E5E5E5] text-[13px] text-[#666666]">
          <th scope="col" className="py-2 font-normal">cm</th>
          <th scope="col" className="py-2 text-right font-normal">고객</th>
          <th scope="col" className="w-[58px] py-2 text-right font-normal">평균</th>
          <th scope="col" className="w-[56px] py-2 text-right font-normal">차이</th>
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}

function Row({ label, value, average, input }: {
  label: string;
  value: number | null;
  average: number;
  input?: { text: string | undefined; photo: number | null; onChange: (text: string) => void };
}) {
  return (
    <tr className="border-b border-[#E5E5E5]">
      <th scope="row" className="py-2 pr-1 text-[15px] font-semibold text-[#111111]">{label}</th>
      <td className="h-[60px] py-2 text-right text-[20px] tracking-[-0.02em] tabular-nums text-[#111111]">
        {input ? (
          <input
            inputMode="decimal"
            aria-label={`${label}(cm)`}
            value={input.text ?? (input.photo === null ? '' : input.photo.toFixed(1))}
            placeholder="–"
            onChange={(e) => input.onChange(e.target.value.replace(/[^0-9.]/g, ''))}
            className="h-11 w-[64px] border-b border-dashed border-[#AAAAAA] bg-transparent text-right outline-none placeholder:text-[#CCCCCC] focus:border-solid focus:border-[#111111]"
          />
        ) : value?.toFixed(1)}
      </td>
      <td className="py-2 text-right text-[14px] tabular-nums text-[#666666]">{average.toFixed(1)}</td>
      <td className="py-2 text-right text-[14px] tabular-nums text-[#111111]">{value === null ? '–' : signed(value - average)}</td>
    </tr>
  );
}

/** 머리끝·턱 끝을 제대로 찾았는지 눈으로 보는 작은 사진 */
function HeadCheck({ photo, front, head }: { photo: HTMLCanvasElement; front: BodyMeasure; head: HeadLength }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const headTop = front.lines.headTop - front.crownUp;
    const size = (head.chinY - headTop) * 1.4;
    const top = headTop - size / 7;
    ctx.fillStyle = '#EEEEEE';
    ctx.fillRect(0, 0, 480, 480);
    ctx.drawImage(photo, front.points[0].x - size / 2, top, size, size, 0, 0, 480, 480);
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 4;
    for (const y of [headTop, head.chinY]) ctx.fillRect(0, ((y - top) / size) * 480 - 2, 480, 4);
    ctx.shadowBlur = 0;
  }, [photo, front, head]);
  return <canvas ref={ref} width={480} height={480} className="block aspect-square w-full" role="img" aria-label="머리끝과 턱 끝을 찾은 위치" />;
}
