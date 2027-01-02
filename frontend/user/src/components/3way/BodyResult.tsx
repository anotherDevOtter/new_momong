'use client';

/**
 * 체형 분석 결과 — 상담자와 고객이 같이 보는 화면. (2026-12-27)
 * 맨 위에 전신 앞모습 · 옆모습을 나란히 두고 치수를 사진 위에 바로 적는다. 바로 아래 등신 비율 · 치수까지 한 화면에 보이고, 골격 타입 · 실루엣이 이어진다.
 *   등신 비율 = 키 ÷ 얼굴 길이
 *   골격 타입 = 밸런스 체크에서 가장 많이 고른 타입 (여자는 사진에 맞춘 선으로 추천)
 *   실루엣   = 골격 타입 + 가슴·허리·엉덩이둘레 · 어깨너비
 * 값을 고치는 칸과 결과를 정하는 데 쓰지 않는 값은 PhotoMeasureReference 의 '상담자 메뉴'에 둔다.
 * 사진으로 잰 값이 먼저 들어가고, 줄자로 잰 값을 적으면 그 값이 우선이다.
 * 체형코드: 두신지수 · 골격 타입 · 실루엣 순서 (교재는 실루엣이 먼저지만 화면 순서에 맞춘다). 74WA = 7.4등신 · 웨이브 · A형 실루엣.
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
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

/** 그래프 양 끝의 말(작은 쪽, 큰 쪽) */
const WORDS: Record<GirthKey | 'shoulder', readonly [string, string]> = {
  shoulder: ['좁은', '넓은'], chestGirth: ['작은', '큰'], waistGirth: ['가는', '굵은'], hipGirth: ['작은', '큰'],
};

/** 적은 글자를 치수로. 말이 안 되는 숫자는 아직 덜 적은 것으로 보고 쓰지 않는다 */
const parse = (key: TapeKey, text: string | undefined) => {
  const v = Number(text);
  const [lo, hi] = key === 'head' ? [15, 32] : [45, 160];
  return text && v >= lo && v <= hi ? v : null;
};
const signed = (d: number) => (Math.abs(d) < 0.05 ? '같음' : `${d > 0 ? '+' : '−'}${Math.abs(d).toFixed(1)}`);

export interface SideShot { photo: HTMLCanvasElement; girths: Girths; top: number; bottom: number }

export function BodyResult({ sex, band, height, front, photo, side, head, girths, odd, bodyType, silhouette, onSilhouette, tape, picks, typePanel, sideFailed, onRetake, onBalanceTab }: {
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
  sideFailed: boolean;
  /** 사진을 다시 넣는 칸 열기 */
  onRetake: () => void;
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
  const type = bodyType && BODY_TYPE_INFO[bodyType];
  const code = headsOk && shown && bodyType && type ? [
    { mark: `${Math.round(heads * 10)}`, means: `${heads.toFixed(1)}등신 · 평균 ${averageHeads.toFixed(1)}` },
    { mark: LETTER[bodyType], means: `${type.ko} 골격` },
    { mark: shown.id, means: `${shown.label} 실루엣` },
  ] : null;
  const shoulder = front.cm.shoulderWidth;
  const sizes: Size[] = [
    size('어깨', WORDS.shoulder, shoulder, averageFor(sex, 'shoulderWidth', height), NEAR.shoulder, !odd),
    ...GIRTHS.map((g) => size(SIDE_LABEL[g.key], WORDS[g.key], values[g.key], average[g.key], typed(g.key) === null ? NEAR.girth : NEAR.tape, !odd || typed(g.key) !== null)),
  ];

  return (
    <div>
      {/* 낮은 화면에서도 사진과 등신 · 치수가 한 번에 보이게 사진은 제목 · 치수 줄(약 485px)을 뺀 높이까지만 쓴다 */}
      <div className="mx-auto grid grid-cols-2 gap-1.5" style={{ maxWidth: `max(272px, calc((100dvh - 485px) * ${FIGURE_RATIO * 2}))` }}>
        <Shot label="앞모습" left={shiftOf(frontBox(front), photo)}>
          <FrontShot photo={photo} front={front} head={head} headCm={headCm} />
        </Shot>
        <Shot label="옆모습" left={side ? shiftOf(sideBox(side.girths, side.top, side.bottom), side.photo) : 0}>
          {side ? <SideView side={side} values={values} /> : (
            <div className="flex w-full flex-col items-center justify-center gap-2 border border-dashed border-[#BBBBBB] bg-[#FAFAFA] px-3 text-center" style={{ aspectRatio: FIGURE_RATIO }}>
              <span className="text-[15px] font-semibold text-[#111111]">옆모습이 없어요</span>
              <span className="text-[13px] leading-[1.6] text-[#666666]">옆모습을 넣으면<br />둘레를 잴 수 있어요</span>
              <button type="button" onClick={onRetake} className="min-h-[44px] px-2 text-[14px] font-medium text-[#111111] underline underline-offset-4">사진 다시 넣기</button>
            </div>
          )}
        </Shot>
      </div>
      {sideFailed && <p role="alert" className="mt-3 text-[14px] leading-[1.6] text-[#D93025]">옆모습에서 사람을 찾지 못했어요. 머리부터 발끝까지 나온 사진으로 다시 해 주세요.</p>}

      <section aria-label="등신 비율과 치수" className="mt-1">
        {/* 화면의 중심 — 체형코드를 등신 · 골격 · 실루엣 세 칸으로 나눈다. 골격 타입이나 실루엣이 아직 없으면 등신 비율을 크게 적는다 */}
        {code ? (
          <>
            <h3 className="sr-only">체형코드 {code.map((c) => c.mark).join('')}</h3>
            <ul className="mb-2.5 mt-3 grid grid-cols-3 divide-x divide-[#DDDDDD] border border-[#DDDDDD] text-center">
              {code.map((c, i) => (
                <li key={i} className="min-w-0 pb-2 pt-2.5">
                  <p aria-hidden="true" className="text-[46px] font-extralight leading-none tracking-[-0.04em] tabular-nums text-[#111111]">{c.mark}</p>
                  <p className="mt-1.5 whitespace-nowrap text-[12px] leading-[16px] tracking-[-0.02em] tabular-nums text-[#666666] sm:text-[13px]">{c.means}</p>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <div className="pb-3 pt-3.5 text-center">
            {headsOk && heads ? (
              <p className="text-[60px] font-extralight leading-none tracking-[-0.05em] tabular-nums text-[#111111]">{heads.toFixed(1)}</p>
            ) : <p className="py-3 text-[15px] text-[#111111]">{heads ? '사진을 확인해 주세요' : '얼굴 길이를 못 찾았어요'}</p>}
            <div className="mt-1.5 flex items-center justify-center gap-2.5 text-[13px] leading-[18px] text-[#666666]">
              <h3>등신 비율</h3>
              <span aria-hidden="true" className="h-2.5 w-px bg-[#BBBBBB]" />
              <p className="tabular-nums">평균 {averageHeads.toFixed(1)}</p>
            </div>
          </div>
        )}
        <ul>
          {sizes.map((z, i) => <ScaleRow key={z.name} order={i} {...z} />)}
        </ul>
      </section>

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
      </Section>
    </div>
  );
}

/** left = 몸을 왼쪽으로 옮긴 만큼(칸 너비 대비). 이름이 몸 바로 아래에 오게 한다 */
const Shot = ({ label, left, children }: { label: string; left: number; children: ReactNode }) => (
  <figure className="min-w-0">
    {children}
    <figcaption className="mt-1 text-center text-[13px] text-[#666666]" style={{ paddingRight: `${left * 200}%` }}>{label}</figcaption>
  </figure>
);

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section aria-label={title} className="mt-12 border-t border-[#E5E5E5] pt-6">
    <h4 className="mb-3 text-[13px] text-[#666666]">{title}</h4>
    {children}
  </section>
);
const Big = ({ children }: { children: ReactNode }) => <p className="text-[34px] font-medium leading-[1.15] tracking-[-0.035em] text-[#111111]">{children}</p>;
const Say = ({ children }: { children: ReactNode }) => <p className="mt-3 text-[16px] leading-[1.7] text-[#333333]">{children}</p>;

type Place = -1 | 0 | 1;
interface Size { name: string; words: readonly [string, string]; value: number | null; /** 사진을 믿기 어려우면 null — 평균과 견주지 않는다 */ at: Place | null }

/** 평균과 견준 자리 — near 안쪽이면 평균으로 본다 */
const compare = (value: number | null, average: number, near: number): Place => (value === null || Math.abs(value - average) < near ? 0 : value > average ? 1 : -1);

const size = (name: string, words: Size['words'], value: number | null, average: number, near: number, trusted: boolean): Size => (
  { name, words, value, at: trusted ? compare(value, average, near) : null }
);

/** 한 줄 — 이름과 작은 수치, 그리고 작은 쪽 · 평균 · 큰 쪽 중 어디인지. 점이 평균에서 제자리로 한 번 움직인다 */
function ScaleRow({ name, words, value, at, order }: Size & { order: number }) {
  const still = useReducedMotion();
  const stops = [words[0], '평균', words[1]];
  return (
    <li className="flex h-[47px] items-center gap-3 sm:gap-6">
      <div className="w-[64px] shrink-0 sm:w-[96px]">
        <p className="text-[15px] font-medium leading-tight text-[#111111] sm:text-[16px]">{name}</p>
        {value !== null && <p className="mt-0.5 text-[12px] leading-tight tabular-nums text-[#666666]">{value.toFixed(1)}cm</p>}
      </div>
      {value === null ? <p className="flex-1 text-right text-[13px] text-[#666666]">옆모습이 필요해요</p> : at === null ? <p className="flex-1 text-right text-[13px] text-[#666666]">사진을 확인해 주세요</p> : (
        <div className="flex-1">
          <p className="sr-only">{stops[at + 1]}{at ? ' 편' : '과 비슷해요'}</p>
          <div aria-hidden="true" className="grid grid-cols-3 text-center text-[13px] leading-[18px]">
            {stops.map((t, i) => <span key={t} className={i === at + 1 ? 'font-semibold text-[#111111]' : 'text-[#767676]'}>{t}</span>)}
          </div>
          {/* 세 칸의 가운데(1/6 · 3/6 · 5/6)에 눈금을 둔 가는 선 */}
          <div aria-hidden="true" className="relative mx-[16.67%] mt-1 h-[11px]">
            <span className="absolute inset-x-0 top-1/2 h-px bg-[#D4D4D4]" />
            {[0, 50, 100].map((x) => <span key={x} className="absolute top-[3px] h-[6px] w-px -translate-x-1/2 bg-[#ABABAB]" style={{ left: `${x}%` }} />)}
            <motion.span
              className="absolute top-0 -ml-[5.5px] h-[11px] w-[11px] rounded-full bg-[#111111] ring-[3px] ring-white"
              initial={still ? false : { left: '50%' }} animate={{ left: `${(at + 1) * 50}%` }}
              transition={{ duration: 0.8, ease: EASE, delay: 0.5 + order * 0.08 }}
            />
          </div>
        </div>
      )}
    </li>
  );
}

/** 몸 오른쪽에 이름과 숫자를 적을 자리가 나게 몸을 조금 왼쪽에 둔다 — 사진 밖이 보이지 않을 만큼만 */
const shiftOf = (box: Box, photo: HTMLCanvasElement) => Math.max(0, Math.min(0.12, (photo.width - box.x - box.w) / box.w));
const aside = (box: Box, photo: HTMLCanvasElement): Box => ({ ...box, x: box.x + shiftOf(box, photo) * box.w });

/** 전신 앞모습 — 얼굴 길이와 어깨너비 */
function FrontShot({ photo, front, head, headCm }: { photo: HTMLCanvasElement; front: BodyMeasure; head: HeadLength | null; headCm: number | null }) {
  const box = aside(frontBox(front), photo), [r, l] = front.shoulderTips;
  const top = front.lines.headTop - front.crownUp;
  const end = l.x > r.x ? l : r;
  // 얼굴 옆 — 어깨 끝과 얼굴 가운데의 중간쯤
  const x = front.points[0].x + (end.x - front.points[0].x) * 0.72, cap = box.w * CAP;
  const face = head && headCm ? { top, chin: head.chinY, cm: headCm } : null;
  return (
    <BodyFigure
      bare photo={photo} box={box} alt="얼굴 길이와 어깨너비를 표시한 전신 앞모습"
      overlay={<>
        {face && <DimText photo={photo} box={box} label="얼굴" cm={face.cm} x={x} y={(face.top + face.chin) / 2} order={0} />}
        <DimText photo={photo} box={box} label="어깨" cm={front.cm.shoulderWidth} x={end.x} y={end.y} order={1} />
      </>}
    >
      {face && <DimLine d={`M${x} ${face.top}V${face.chin}M${x - cap} ${face.top}H${x + cap}M${x - cap} ${face.chin}H${x + cap}`} dark={darkIn(photo, x - cap, face.top, x + cap, face.chin)} upright order={0} />}
      <DimLine d={`M${l.x} ${l.y}L${r.x} ${r.y}M${l.x} ${l.y - cap}V${l.y + cap}M${r.x} ${r.y - cap}V${r.y + cap}`} dark={darkIn(photo, Math.min(l.x, r.x), Math.min(l.y, r.y) - cap, end.x, Math.max(l.y, r.y) + cap)} order={1} />
    </BodyFigure>
  );
}

/** 전신 옆모습 — 가슴 · 허리 · 엉덩이둘레 */
function SideView({ side, values }: { side: SideShot; values: Record<GirthKey, number | null> }) {
  const box = aside(sideBox(side.girths, side.top, side.bottom), side.photo);
  const cap = box.w * CAP;
  return (
    <BodyFigure
      bare photo={side.photo} box={box} alt="가슴·허리·엉덩이둘레를 표시한 전신 옆모습"
      overlay={GIRTHS.map((g, i) => {
        const [y, , b] = side.girths.sideSpans[g.key];
        return <DimText key={g.key} photo={side.photo} box={box} label={SIDE_LABEL[g.key]} cm={values[g.key]} x={b} y={y} order={i} />;
      })}
    >
      {GIRTHS.map((g, i) => {
        const [y, a, b] = side.girths.sideSpans[g.key];
        return <DimLine key={g.key} d={`M${a} ${y}H${b}M${a} ${y - cap}V${y + cap}M${b} ${y - cap}V${y + cap}`} dark={darkIn(side.photo, a, y - cap, b, y + cap)} order={i} />;
      })}
    </BodyFigure>
  );
}

/* ── 치수선 — 잰 자리에 선과 양 끝 눈금, 선 끝 옆에 부위 이름과 숫자. 머리카락·옷과 겹치지 않게 몸 위에는 글자를 두지 않는다 ── */

/** 끝 눈금 길이의 절반 (칸 너비 대비) */
const CAP = 0.012;
const EASE = [0.16, 1, 0.3, 1] as const;
/** 부위마다 차례로 나오는 간격(초) */
const STEP = 0.16;
/** 어두운 자리에는 흰색, 밝은 자리에는 검정 — 옷·배경 색이 제각각이라 글자와 선이 놓일 자리를 보고 고른다 */
/** 글자 크기는 사진 칸 너비를 따른다 — 칸이 작아도 위아래 선의 숫자끼리 겹치지 않게 */
const NUMBER_SIZE = 'clamp(11px, 6cqw, 17px)', NAME_SIZE = 'clamp(10px, 4.4cqw, 13px)';
const ON_DARK = { color: '#FFFFFF', textShadow: '0 0 2px rgba(0,0,0,0.65), 0 0 6px rgba(0,0,0,0.35)' };
const ON_LIGHT = { color: '#111111', textShadow: '0 0 3px #FFFFFF, 0 0 3px #FFFFFF, 0 0 6px #FFFFFF' };

/** 사진의 이 네모 안이 어두운가 (사진 픽셀 좌표) */
function darkIn(photo: HTMLCanvasElement, x0: number, y0: number, x1: number, y1: number): boolean {
  const x = Math.max(0, Math.round(x0)), y = Math.max(0, Math.round(y0));
  const w = Math.min(photo.width, Math.round(x1)) - x, h = Math.min(photo.height, Math.round(y1)) - y;
  const ctx = photo.getContext('2d');
  if (!ctx || w < 1 || h < 1) return false;
  const px = ctx.getImageData(x, y, w, h).data;
  let sum = 0, n = 0;
  for (let i = 0; i < px.length; i += 16) { sum += px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114; n += 1; }
  return sum / n < 110;
}

/** 가운데에서 양 끝으로 그려지는 선 */
function DimLine({ d, dark, order, upright }: { d: string; dark: boolean; order: number; upright?: boolean }) {
  const still = useReducedMotion();
  return (
    <motion.g
      fill="none"
      initial={still ? false : upright ? { scaleY: 0 } : { scaleX: 0 }}
      animate={upright ? { scaleY: 1 } : { scaleX: 1 }}
      transition={{ duration: 0.55, ease: EASE, delay: order * STEP }}
    >
      <path d={d} stroke={dark ? '#111111' : '#FFFFFF'} strokeOpacity={dark ? 0.3 : 0.75} strokeWidth={3} vectorEffect="non-scaling-stroke" />
      <path d={d} stroke={dark ? '#FFFFFF' : '#111111'} strokeWidth={1} vectorEffect="non-scaling-stroke" />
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

/** 선 끝(x, y) 오른쪽에 이름과 숫자를 나란히. 자리가 모자라면 위아래로 쌓는다 */
function DimText({ photo, box, label, cm, x, y, order }: {
  photo: HTMLCanvasElement; box: Box; label: string; cm: number | null; x: number; y: number; order: number;
}) {
  const still = useReducedMotion();
  const delay = order * STEP + 0.4;
  const k = useCountUp(delay);
  const u = box.w * 0.05;
  const dark = useMemo(() => darkIn(photo, x + u * 0.6, y - u * 0.6, x + u * 6, y + u * 0.6), [photo, x, y, u]);
  const stack = (box.x + box.w - x) / box.w < 0.27 + label.length * 0.075;
  return (
    <motion.span
      initial={still ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4, ease: EASE, delay }}
      className={`pointer-events-none absolute ml-1.5 flex -translate-y-1/2 whitespace-nowrap leading-none sm:ml-2 ${stack ? 'flex-col items-start gap-[2px]' : 'items-baseline gap-[3px] sm:gap-1.5'}`}
      style={{ left: `${((x - box.x) / box.w) * 100}%`, top: `${((y - box.y) / box.h) * 100}%`, ...(dark ? ON_DARK : ON_LIGHT) }}
    >
      <span style={{ fontSize: NAME_SIZE }}>{label}</span>
      {cm !== null && <b className="font-semibold tracking-[-0.02em] tabular-nums" style={{ fontSize: NUMBER_SIZE }}>{(cm * k).toFixed(1)}</b>}
    </motion.span>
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
