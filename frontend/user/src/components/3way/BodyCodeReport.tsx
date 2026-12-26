'use client';

/**
 * 신체치수 5가지(키·얼굴·가슴·허리·엉덩이) → 표준체형과 비교 → 앱 실루엣 타입 → 체형코드. (2026-12-23)
 * 사진으로 잰 값이 먼저 들어가고, 줄자로 잰 값이 있으면 고쳐 적는다. 적은 값이 우선이다.
 * 체형코드(교재): 두신지수 · 2D 체형 · 3D 체형 순서. 2D 자리는 앱 실루엣 글자를 쓴다. 74AW = 7.4등신 · A형 실루엣 · 웨이브.
 */

import { useEffect, useRef } from 'react';
import type { BodyMeasure, Sex } from '@/lib/body-measure/poseMeasure';
import { ageBandLabel, averageBody, type AgeBand } from '@/lib/body-measure/ageAverage';
import type { GirthKey } from '@/lib/body-measure/sideMeasure';
import { shoulderFromPhoto, silhouetteFrom } from '@/lib/body-measure/shape2d';
import type { HeadLength } from '@/lib/body-measure/headLength';
import { btnPrimarySm, btnSecondarySm } from '@/components/ui/buttonTone';
import { BODY_TYPE_INFO, type BodyType } from '@/components/new/bodyTypeData';
import { silhouetteOf } from '@/components/new/bodyTypeGuide';
import { maleSilhouetteOf } from '@/components/new/bodyTypeGuideMale';
import { SilhouetteShape } from '@/components/new/bodyTypeVisuals';
import type { TapeKey, TapeText } from './photoMemory';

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

export function BodyCodeReport({ sex, band, height, front, photo, head, girths, odd, bodyType, silhouette, onSilhouette, tape, onTape }: {
  sex: Sex;
  /** 고객 나이대. 모르면 all */
  band: AgeBand;
  height: number;
  front: BodyMeasure;
  photo: HTMLCanvasElement;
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
  onTape: (key: TapeKey, text: string) => void;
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
  const full = chestGirth !== null && waistGirth !== null && hipGirth !== null ? { chestGirth, waistGirth, hipGirth, shoulder: shoulderFromPhoto(front.cm.shoulderWidth, sex) } : null;
  const typeOk = !odd || allTyped;
  const found = full && typeOk && bodyType ? silhouetteFrom(full, sex, band, bodyType, !allTyped) : null;
  // 상담자가 직접 고른 실루엣이 있으면 코드에는 그것을 쓴다
  const shown = bodyType && silhouette ? guide(bodyType, silhouette) : found && bodyType ? guide(bodyType, found.id) : null;
  const average = averageBody(sex, band);
  const who = `${ageBandLabel[band]} ${male ? '남자' : '여자'}`;

  const code: { text: string | null; label: string; sub: string }[] = [
    { text: headsOk ? String(Math.round(heads * 10)) : null, label: '두신지수', sub: headsOk ? `${heads.toFixed(1)}등신` : heads ? '사진 확인 필요' : '얼굴 길이 필요' },
    { text: shown?.id ?? null, label: '2D 실루엣', sub: shown ? shown.shape.replace(' 실루엣', '') : !full ? '둘레 필요' : typeOk ? '밸런스 체크 후' : '사진 확인 필요' },
    { text: bodyType ? LETTER[bodyType] : null, label: '3D 골격', sub: bodyType ? BODY_TYPE_INFO[bodyType].ko : '밸런스 체크 후' },
  ];

  return (
    <div className="mt-10">
      <h4 className="text-[15px] font-semibold text-[#111111]">체형코드</h4>
      <dl className="mt-3 grid grid-cols-3 border-b border-t-2 border-b-[#E5E5E5] border-t-[#111111]">
        {code.map((c) => (
          <div key={c.label} className="flex flex-col border-r border-[#E5E5E5] px-1 py-4 text-center last:border-r-0">
            <dt className="text-[13px] text-[#777777]">{c.label}</dt>
            <dd className={`mt-2 flex h-11 items-center justify-center tracking-[-0.03em] ${c.text ? 'text-[#111111]' : 'text-[#CCCCCC]'} text-[42px]`} style={{ fontWeight: 300 }}>
              {c.text ?? '–'}
            </dd>
            <dd className="mt-1.5 text-[13px] text-[#111111]">{c.sub}</dd>
          </div>
        ))}
      </dl>

      {full && typeOk && (
        <div className="mt-8">
          <div className="flex items-baseline justify-between gap-3">
            <h4 className="text-[15px] font-semibold text-[#111111]">{bodyType ? '사진으로 본 실루엣' : '골격 타입별 실루엣'}</h4>
            {bodyType && <p className="text-[13px] text-[#777777]">{BODY_TYPE_INFO[bodyType].ko}</p>}
          </div>
          {bodyType && found ? (
            <div className="mt-3 flex items-center gap-5 border-t-2 border-[#111111] pt-4">
              <div className="w-[128px] shrink-0"><SilhouetteShape id={found.id} size={256} male={male} /></div>
              <div className="min-w-0 flex-1">
                <p className="text-[24px] font-semibold tracking-[-0.02em] text-[#111111]">{guide(bodyType, found.id)?.label}</p>
                <p className="mt-0.5 text-[14px] text-[#111111]">{guide(bodyType, found.id)?.shape}</p>
                <p className="mt-2 text-[13px] leading-[1.7] text-[#555555]">{guide(bodyType, found.id)?.desc}</p>
                {found.maybe && (
                  <p className="mt-2 text-[13px] leading-[1.7] text-[#555555]">사진 오차 때문에 <b className="font-semibold text-[#111111]">{guide(bodyType, found.maybe)?.label}</b>일 수도 있어요.</p>
                )}
                <button type="button" disabled={silhouette === found.id} onClick={() => onSilhouette(found.id)} className={`${silhouette === found.id ? btnSecondarySm : btnPrimarySm} mt-4 !px-4 disabled:opacity-60`}>
                  {silhouette === found.id ? `${found.id}형 선택됨` : `${found.id}형으로 선택`}
                </button>
              </div>
            </div>
          ) : (
            <>
              <ul className="mt-3 grid grid-cols-3 gap-1.5 border-t-2 border-[#111111] pt-4">
                {TYPES.map((t) => {
                  const f = silhouetteFrom(full, sex, band, t, !allTyped);
                  return (
                    <li key={t} className="text-center">
                      <p className="text-[13px] text-[#777777]">{BODY_TYPE_INFO[t].ko}</p>
                      <div className="mx-auto mt-2 flex justify-center"><SilhouetteShape id={f.id} size={200} male={male} /></div>
                      <p className="mt-2 text-[17px] font-semibold text-[#111111]">{guide(t, f.id)?.label}</p>
                      <p className="mt-0.5 text-[12px] text-[#777777]">{guide(t, f.id)?.shape}</p>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-3 text-[13px] leading-[1.7] text-[#555555]">밸런스 체크에서 골격 타입이 정해지면 하나로 좁혀져요.</p>
            </>
          )}
        </div>
      )}

      <div className="mt-8 flex items-baseline justify-between gap-3">
        <h4 className="text-[15px] font-semibold text-[#111111]">신체치수 · 표준체형 비교</h4>
        <p className="text-[12px] text-[#777777]">단위 cm</p>
      </div>
      <table className="mt-3 w-full border-t-2 border-[#111111] text-left">
        <thead>
          <tr className="border-b border-[#E5E5E5] text-[12px] text-[#777777]">
            <th scope="col" className="py-2 font-normal">항목</th>
            <th scope="col" className="py-2 text-right font-normal">고객</th>
            <th scope="col" className="w-[68px] py-2 text-right font-normal">표준</th>
            <th scope="col" className="w-[60px] py-2 text-right font-normal">차이</th>
          </tr>
        </thead>
        <tbody>
          <Row label="키" value={height} average={average.height} />
          <Row label="얼굴 길이" value={headCm} average={average.head} input={{ text: tape.head, photo: head?.cm ?? null, onChange: (t) => onTape('head', t) }} />
          {GIRTHS.map((g) => (
            <Row key={g.key} label={g.label} value={values[g.key]} average={average[g.key]} input={{ text: tape[g.key], photo: girths?.[g.key] ?? null, onChange: (t) => onTape(g.key, t) }} />
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-[12px] leading-[1.7] text-[#777777]">
        표준은 한국인 {who} 평균이에요. (사이즈코리아 8차 인체치수조사){band === 'all' && ' 고객 정보에 연령대를 넣으면 나이대 평균으로 바뀌어요.'}
      </p>
      {full && (
        <div className="mt-4 flex items-center gap-5">
          <Silhouette mine={full} average={average} />
          <p className="flex flex-col gap-2 text-[13px] text-[#777777]">
            <span className="flex items-center gap-2"><span className="h-0.5 w-5 bg-[#111111]" />고객</span>
            <span className="flex items-center gap-2"><span className="w-5 border-t-2 border-dashed border-[#AAAAAA]" />표준체형 ({who} 평균)</span>
          </p>
        </div>
      )}
      <p className="mt-3 text-[13px] leading-[1.7] text-[#555555]">
        {full ? '줄자로 잰 값이 있으면 숫자를 눌러 고쳐 주세요. 타입이 더 정확해져요.' : '아래에서 옆모습 사진을 더하거나, 줄자로 잰 둘레를 적으면 실루엣 타입이 나와요.'}
      </p>

      <div className="mt-5 flex items-center gap-4 bg-[#FAFAFA] p-4">
        {head && <HeadCheck photo={photo} front={front} head={head} />}
        <div className="min-w-0 flex-1 text-[13px] leading-[1.7] text-[#555555]">
          {head ? (
            <>
              <p className="font-semibold text-[#111111]">선이 머리끝과 턱 끝에 맞나요?</p>
              <p>다르면 얼굴 길이를 고쳐 주세요. 머리카락이 부풀면 길게 나와요.</p>
            </>
          ) : typed('head') === null && (
            <>
              <p className="font-semibold text-[#111111]">얼굴 길이를 찾지 못했어요</p>
              <p>마스크를 벗고 얼굴이 보이게 찍거나, 머리끝에서 턱 끝까지 재서 적어 주세요.</p>
            </>
          )}
          <p className="text-[#777777]">{who} 평균은 {(average.height / average.head).toFixed(1)}등신이에요.</p>
        </div>
      </div>
    </div>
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
      <th scope="row" className="py-2 text-[14px] font-semibold text-[#111111]">{label}</th>
      <td className="py-2 text-right text-[22px] tracking-[-0.02em] tabular-nums text-[#111111]" style={{ fontWeight: 300 }}>
        {input ? (
          <input
            inputMode="decimal"
            aria-label={`${label}(cm)`}
            value={input.text ?? (input.photo === null ? '' : input.photo.toFixed(1))}
            placeholder="–"
            onChange={(e) => input.onChange(e.target.value.replace(/[^0-9.]/g, ''))}
            className="h-11 w-[84px] border-b border-dashed border-[#AAAAAA] bg-transparent text-right outline-none placeholder:text-[#CCCCCC] focus:border-solid focus:border-[#111111]"
          />
        ) : value?.toFixed(1)}
      </td>
      <td className="py-2 text-right text-[14px] tabular-nums text-[#777777]">{average.toFixed(1)}</td>
      <td className="py-2 text-right text-[14px] tabular-nums text-[#111111]">{value === null ? '–' : signed(value - average)}</td>
    </tr>
  );
}

/** 가슴·허리·엉덩이 둘레로 그린 몸통 선. 둘레 차이가 잘 보이도록 45cm 를 뺀 나머지로 폭을 정한다 */
function Silhouette({ mine, average }: { mine: Record<GirthKey, number>; average: Record<GirthKey, number> }) {
  const outline = (g: Record<GirthKey, number>) => {
    const w = (v: number) => Math.min(66, Math.max(8, (v - 45) * 0.9));
    const c = w(g.chestGirth), t = w(g.waistGirth), h = w(g.hipGirth);
    const side = (s: 1 | -1) => `${70 + s * c} 22 C ${70 + s * c} 50 ${70 + s * t} 52 ${70 + s * t} 76 C ${70 + s * t} 102 ${70 + s * h} 104 ${70 + s * h} 136`;
    return `M ${side(-1)} M ${side(1)}`;
  };
  return (
    <svg viewBox="0 0 140 158" className="w-[128px] shrink-0 bg-[#FAFAFA]" role="img" aria-label="표준체형과 비교한 고객의 몸통 선">
      <path d={outline(average)} fill="none" stroke="#AAAAAA" strokeWidth="1.5" strokeDasharray="4 3" />
      <path d={outline(mine)} fill="none" stroke="#111111" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** 머리끝·턱 끝을 제대로 찾았는지 눈으로 보는 작은 사진 */
function HeadCheck({ photo, front, head }: { photo: HTMLCanvasElement; front: BodyMeasure; head: HeadLength }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const { headTop } = front.lines;
    const size = (head.chinY - headTop) * 1.4;
    const top = headTop - size / 7;
    ctx.fillStyle = '#EEEEEE';
    ctx.fillRect(0, 0, 240, 240);
    ctx.drawImage(photo, front.points[0].x - size / 2, top, size, size, 0, 0, 240, 240);
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 4;
    for (const y of [headTop, head.chinY]) ctx.fillRect(0, ((y - top) / size) * 240 - 1.5, 240, 3);
    ctx.shadowBlur = 0;
  }, [photo, front, head]);
  return <canvas ref={ref} width={240} height={240} className="h-[112px] w-[112px] shrink-0" role="img" aria-label="머리끝과 턱 끝을 찾은 위치" />;
}
