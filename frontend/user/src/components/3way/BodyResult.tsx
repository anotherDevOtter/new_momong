'use client';

/**
 * 체형 분석 결과 — 결과 3개(등신 비율 · 골격 타입 · 실루엣)를 맨 위에 두고, 누르면 그 결과를 정한 측정만 보여 준다. (2026-12-27)
 *   등신 비율 = 키 ÷ 얼굴 길이
 *   골격 타입 = 밸런스 체크에서 가장 많이 고른 타입 (여자는 사진에 맞춘 선으로 추천)
 *   실루엣   = 골격 타입 + 가슴·허리·엉덩이둘레 · 어깨너비
 * 결과를 정하는 데 쓰지 않는 값은 여기에 넣지 않는다 — PhotoMeasureReference 의 '참고 치수'로 간다.
 * 사진으로 잰 값이 먼저 들어가고, 줄자로 잰 값이 있으면 고쳐 적는다. 적은 값이 우선이다.
 * 체형코드(교재): 두신지수 · 2D 체형 · 3D 체형 순서. 2D 자리는 앱 실루엣 글자를 쓴다. 74AW = 7.4등신 · A형 실루엣 · 웨이브.
 */

import { useEffect, useRef, type ReactNode } from 'react';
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
import { BodyFigure, SIDE_LABEL, frontBox, type Box } from './BodyFigure';
import { Stroke } from './BodyLineEditor';
import type { TapeKey, TapeText } from './photoMemory';

export type ResultKey = 'heads' | 'type' | 'silhouette';

const LETTER: Record<BodyType, string> = { straight: 'S', wave: 'W', natural: 'N' };
const TYPES: BodyType[] = ['straight', 'wave', 'natural'];
const GIRTHS: { key: GirthKey; label: string }[] = [
  { key: 'chestGirth', label: '가슴둘레' },
  { key: 'waistGirth', label: '허리둘레' },
  { key: 'hipGirth', label: '엉덩이둘레' },
];
/** 적은 글자를 치수로. 말이 안 되는 숫자는 아직 덜 적은 것으로 보고 쓰지 않는다 */
const parse = (key: TapeKey, text: string | undefined) => {
  const v = Number(text);
  const [lo, hi] = key === 'head' ? [15, 32] : [45, 160];
  return text && v >= lo && v <= hi ? v : null;
};
const signed = (d: number) => (Math.abs(d) < 0.05 ? '같음' : `${d > 0 ? '+' : '−'}${Math.abs(d).toFixed(1)}`);

export function BodyResult({ sex, band, height, front, photo, head, girths, spans, odd, bodyType, silhouette, onSilhouette, tape, onTape, picks, active, onActive, typePanel, sideAction, lineEditor, onBalanceTab }: {
  sex: Sex;
  /** 고객 나이대. 모르면 all */
  band: AgeBand;
  height: number;
  front: BodyMeasure;
  photo: HTMLCanvasElement;
  head: HeadLength | null;
  /** 옆모습 사진이 있을 때만 */
  girths: Record<GirthKey, number> | null;
  /** 앞모습에서 둘레의 너비를 잰 자리 — 그림용 */
  spans: Girths['frontSpans'] | null;
  /** 나오기 힘든 길이의 사진 — 사진 값으로는 타입을 말하지 않는다 */
  odd: boolean;
  /** 고객의 골격 타입(3D). 아직 정하지 않았으면 null */
  bodyType: BodyType | null;
  /** 실루엣 타입 탭에서 고른 실루엣 */
  silhouette: string | null;
  onSilhouette: (id: string) => void;
  tape: TapeText;
  onTape: (key: TapeKey, text: string) => void;
  /** 밸런스 체크에서 고른 칸 수 — 골격 타입은 이것으로 정해진다 */
  picks: number;
  /** 펼쳐 둔 결과 */
  active: ResultKey;
  onActive: (key: ResultKey) => void;
  /** 골격 타입을 추천하는 칸 (여자) */
  typePanel: ReactNode;
  /** 옆모습 더하기 */
  sideAction: ReactNode;
  /** 측정선 고치기 */
  lineEditor: ReactNode;
  onBalanceTab: () => void;
}) {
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

  const cards: { key: ResultKey; label: string; text: string | null; todo: string; note?: string }[] = [
    { key: 'heads', label: '등신 비율', text: headsOk ? `${heads.toFixed(1)}등신` : null, todo: heads ? '사진 확인' : '얼굴 길이 필요' },
    { key: 'type', label: '골격 타입', text: bodyType ? BODY_TYPE_INFO[bodyType].ko : null, todo: '아직 안 정함' },
    { key: 'silhouette', label: '실루엣', text: shown ? `${shown.id}형` : null, todo: !full ? '둘레 필요' : !typeOk ? '사진 확인' : '골격 타입 먼저', note: silhouette ? undefined : '추천' },
  ];

  return (
    <div>
      <div role="group" aria-label="분석 결과" className="grid grid-cols-3 gap-2">
        {cards.map((c, i) => {
          const on = active === c.key;
          return (
            <button
              key={c.key} type="button" aria-pressed={on} onClick={() => onActive(c.key)}
              className={`flex min-h-[104px] min-w-0 flex-col justify-between rounded-lg border px-3 py-3.5 text-left transition-colors sm:px-4 ${on ? 'border-[#111111] bg-[#111111] text-white' : 'border-[#DDDDDD] bg-white text-[#111111] hover:border-[#111111]'}`}
            >
              <span className={`text-[13px] ${on ? 'text-[#CCCCCC]' : 'text-[#666666]'}`}>{i + 1}. {c.label}</span>
              {c.text
                ? <span className="text-[19px] font-semibold leading-[1.2] tracking-[-0.03em] sm:text-[22px]">{c.text}{c.note && ' '}{c.note && <span className={`text-[13px] font-normal tracking-normal ${on ? 'text-[#CCCCCC]' : 'text-[#666666]'}`}>{c.note}</span>}</span>
                : <span className={`text-[14px] leading-[1.3] ${on ? 'text-[#CCCCCC]' : 'text-[#777777]'}`}>{c.todo}</span>}
            </button>
          );
        })}
      </div>
      {code && <p className="mt-3 text-right text-[13px] text-[#666666]">체형코드 <b className="ml-1 font-semibold tracking-[0.04em] text-[#111111]">{code}</b></p>}

      <div className="mt-8">
        {active === 'heads' && (
          <>
            <PanelHead title="등신 비율" from={['키', '얼굴 길이']} use="상담할 때 보는 값이에요. 리포트에는 들어가지 않아요." />
            <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-start">
              {head && (
                <figure className="mx-auto w-full max-w-[220px] shrink-0 sm:mx-0">
                  <HeadCheck photo={photo} front={front} head={head} />
                  <figcaption className="mt-2 text-[13px] leading-[1.6] text-[#666666]">사진은 머리카락까지 길게 나와서, 얼굴 길이는 줄자 값에 맞춰 줄인 숫자예요. 줄자로 재서 적으면 가장 정확해요.</figcaption>
                </figure>
              )}
              <div className="min-w-0 flex-1">
                {!head && typed('head') === null && (
                  <p className="mb-4 text-[14px] leading-[1.7] text-[#444444]">얼굴 길이를 찾지 못했어요. 머리끝에서 턱 끝까지 재서 적어 주세요.</p>
                )}
                <SizeTable>
                  <Row label="키" value={height} average={average.height} />
                  <Row label="얼굴 길이" value={headCm} average={average.head} input={{ text: tape.head, photo: head?.cm ?? null, onChange: (t) => onTape('head', t) }} />
                </SizeTable>
                <p className="mt-4 text-[15px] leading-[1.7] text-[#111111]">
                  {headsOk && <><b className="font-semibold">{heads.toFixed(1)}등신</b> · </>}{who} 평균 {averageHeads.toFixed(1)}등신
                </p>
              </div>
            </div>
          </>
        )}

        {active === 'type' && (
          <>
            <PanelHead
              title="골격 타입"
              from={['밸런스 체크에서 가장 많이 고른 타입']}
              use="여기서 정한 타입에 따라 실루엣과 리포트의 스타일 추천이 달라져요."
            />
            {bodyType && <p className="mt-4 rounded-lg bg-[#F7F7F7] px-4 py-3 text-[14px] leading-[1.7] text-[#444444]">지금은 밸런스 체크 {picks}곳을 골라 <b className="font-semibold text-[#111111]">{BODY_TYPE_INFO[bodyType].ko}</b>로 나왔어요. 더 고르면 바뀔 수 있어요.</p>}
            {typePanel && <h5 className="mt-7 text-[16px] font-semibold text-[#111111]">사진으로 추천받기</h5>}
            {typePanel ?? (
              <p className="mt-5 text-[14px] leading-[1.7] text-[#444444]">
                {odd ? '사진 길이가 맞지 않아 추천하지 않아요. 사진을 다시 찍거나 밸런스 체크에서 직접 골라 주세요.' : '남자는 사진으로 추천하지 않아요. 밸런스 체크에서 부위마다 가까운 그림을 골라 주세요.'}
              </p>
            )}
            <div className="mt-6 grid gap-2.5 sm:auto-cols-fr sm:grid-flow-col">
              <button type="button" onClick={onBalanceTab} className={bodyType || typePanel ? btnSecondary : btnPrimary}>{bodyType ? '밸런스 체크에서 바꾸기' : '밸런스 체크에서 고르기'}</button>
              {bodyType && <button type="button" onClick={() => onActive('silhouette')} className={btnPrimary}>다음: 실루엣 보기</button>}
            </div>
          </>
        )}

        {active === 'silhouette' && (
          <>
            <PanelHead title="실루엣" from={['골격 타입', '어깨너비', '가슴둘레', '허리둘레', '엉덩이둘레']} use="여기서 고른 실루엣이 리포트의 아이템·핏 추천을 정해요." />

            {full && typeOk && bodyType && found && (
              <div className="mt-6 flex items-center gap-5 rounded-lg bg-[#F7F7F7] p-5">
                <div className="w-[104px] shrink-0"><SilhouetteShape id={found.id} size={208} male={male} /></div>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] text-[#666666]">{BODY_TYPE_INFO[bodyType].ko} 기준</p>
                  <p className="mt-0.5 text-[22px] font-semibold tracking-[-0.02em] text-[#111111]">{guide(bodyType, found.id)?.label}</p>
                  <p className="mt-1.5 text-[14px] leading-[1.7] text-[#444444]">{guide(bodyType, found.id)?.desc}</p>
                  {found.maybe && <p className="mt-1.5 text-[14px] leading-[1.7] text-[#444444]">사진 오차로 <b className="font-semibold text-[#111111]">{guide(bodyType, found.maybe)?.label}</b>일 수도 있어요.</p>}
                </div>
              </div>
            )}
            {full && typeOk && bodyType && found && (
              silhouette === found.id
                ? <p className="mt-3 text-[14px] font-semibold text-[#111111]">{found.id}형으로 정했어요. 자세한 추천은 실루엣 타입 탭에 있어요.</p>
                : <>
                    {silhouette && <p className="mt-3 text-[14px] text-[#444444]">지금은 직접 고른 {silhouette}형으로 되어 있어요.</p>}
                    <button type="button" onClick={() => onSilhouette(found.id)} className={`${btnPrimary} mt-3 w-full`}>{found.id}형으로 정하기</button>
                  </>
            )}

            {full && typeOk && !bodyType && (
              <div className="mt-6 rounded-lg bg-[#F7F7F7] p-5">
                <p className="text-[15px] font-semibold text-[#111111]">골격 타입을 정하면 하나로 좁혀져요</p>
                <ul className="mt-3 divide-y divide-[#E5E5E5]">
                  {TYPES.map((t) => {
                    const f = silhouetteFrom(full, sex, band, t, !allTyped);
                    return (
                      <li key={t} className="flex items-baseline justify-between gap-3 py-2.5 text-[14px]">
                        <span className="text-[#444444]">{BODY_TYPE_INFO[t].ko}라면</span>
                        <span className="text-right text-[#666666]"><b className="mr-2 text-[16px] font-semibold text-[#111111]">{guide(t, f.id)?.label}</b>{guide(t, f.id)?.shape}</span>
                      </li>
                    );
                  })}
                </ul>
                <button type="button" onClick={() => onActive('type')} className={`${btnPrimary} mt-4 w-full bg-white`}>골격 타입 정하기</button>
              </div>
            )}
            {full && !typeOk && <p className="mt-5 text-[14px] leading-[1.7] text-[#444444]">사진 길이가 맞지 않아 실루엣을 말하지 않아요. 둘레 세 곳을 줄자로 재서 적으면 나와요.</p>}

            {!girths && sideAction}
            <h5 className="mt-8 text-[16px] font-semibold text-[#111111]">{full ? '실루엣을 정한 치수' : '실루엣에 필요한 치수'}</h5>
            <div className="mt-3 flex flex-col gap-6 sm:flex-row sm:items-start">
              <div className="mx-auto w-full max-w-[220px] shrink-0 sm:mx-0 sm:w-[200px]">
                <WidthFigure photo={photo} front={front} spans={spans} />
              </div>
              <div className="min-w-0 flex-1">
                <SizeTable>
                  <Row label="어깨너비" value={front.cm.shoulderWidth} average={averageFor(sex, 'shoulderWidth', height)} />
                  {GIRTHS.map((g) => (
                    <Row key={g.key} label={g.label} value={values[g.key]} average={average[g.key]} input={{ text: tape[g.key], photo: girths?.[g.key] ?? null, onChange: (t) => onTape(g.key, t) }} />
                  ))}
                </SizeTable>
                <p className="mt-3 text-[13px] leading-[1.7] text-[#666666]">{full ? '줄자로 잰 값이 있으면 밑줄 친 숫자를 고쳐 주세요. 결과가 바로 바뀌어요.' : '줄자로 잰 둘레를 밑줄 친 칸에 적어도 실루엣이 나와요.'}</p>
              </div>
            </div>
            <p className="mt-3 text-[13px] leading-[1.7] text-[#666666]">
              평균은 한국인 {who}(사이즈코리아 8차), 어깨너비는 같은 키 기준이에요.{band === 'all' && ' 고객 정보에 연령대를 넣으면 나이대 평균으로 바뀌어요.'}
            </p>
            {girths && sideAction}
            {lineEditor}
          </>
        )}
      </div>
    </div>
  );
}

/** 결과 이름 · 무엇으로 정했는지 · 어디에 쓰이는지 */
function PanelHead({ title, from, use }: { title: string; from: string[]; use: string }) {
  return (
    <div className="border-t-2 border-[#111111] pt-5">
      <h4 className="text-[20px] font-semibold tracking-[-0.02em] text-[#111111]">{title}</h4>
      <dl className="mt-3 grid grid-cols-[68px_1fr] gap-y-2 text-[14px] leading-[1.6]">
        <dt className="text-[#666666]">정하는 값</dt><dd className="font-semibold text-[#111111]">{from.join(' · ')}</dd>
        <dt className="text-[#666666]">쓰이는 곳</dt><dd className="text-[#444444]">{use}</dd>
      </dl>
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

/** 실루엣에 쓰는 네 곳만 그린 앞모습 */
function WidthFigure({ photo, front, spans }: { photo: HTMLCanvasElement; front: BodyMeasure; spans: Girths['frontSpans'] | null }) {
  const box = frontBox(front), [r, l] = front.shoulderTips;
  return (
    <BodyFigure
      photo={photo} box={box} alt="어깨너비와 가슴·허리·엉덩이를 잰 앞모습 사진"
      overlay={<>
        <Tag box={box} label="어깨" y={(r.y + l.y) / 2} />
        {spans && GIRTHS.map((g) => <Tag key={g.key} box={box} label={SIDE_LABEL[g.key]} y={spans[g.key][0]} />)}
      </>}
    >
      <Stroke d={`M${l.x} ${l.y}L${r.x} ${r.y}`} width={2} />
      {spans && GIRTHS.map((g) => { const [y, a, b] = spans[g.key]; return <Stroke key={g.key} d={`M${a} ${y}H${b}`} width={2} />; })}
    </BodyFigure>
  );
}

const Tag = ({ box, label, y }: { box: Box; label: string; y: number }) => (
  <span aria-hidden="true" className="pointer-events-none absolute right-0 flex h-5 -translate-y-1/2 items-center bg-[#111111] px-1.5 text-[12px] font-semibold text-white" style={{ top: `${((y - box.y) / box.h) * 100}%` }}>{label}</span>
);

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
