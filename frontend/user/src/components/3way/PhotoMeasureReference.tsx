'use client';

/**
 * 골격 타입 탭 맨 위 — 고객 전신 사진으로 몸 길이를 재서 참고 치수로 보여 준다. (2026-12-23)
 *
 * 사진은 이 기기 안에서만 분석하고 저장·전송하지 않는다(MediaPipe, 브라우저 실행).
 * 밸런스 체크는 자동으로 고르지 않는다. AI Hub 실측 남녀 8명으로 확인해 보니 사진 오차(±3~4cm)가
 * 사람끼리 차이만큼 커서 '높은 편 · 낮은 편' 판정이 자주 틀렸다 → cm 와 오차, 같은 키 평균만 보여 준다.
 * 정면을 잰 뒤 옆모습 사진을 더하면 가슴·허리·엉덩이 둘레와 몸통 입체감(두께:너비)도 보여 준다(sideMeasure).
 * 왼쪽·오른쪽 옆모습을 둘 다 넣으면 평균을 쓴다 — 한 장은 몸이 조금만 돌아가도 두께가 흔들린다.
 */

import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { Lock } from 'lucide-react';
import { btnPrimary, btnPrimarySm, btnSecondary, btnSecondarySm } from '@/components/ui/buttonTone';
import { MEASURE_ROWS, averageFor, measureBody, measureValue, toCanvas, type BodyMeasure, type CompareKey } from '@/lib/body-measure/poseMeasure';
import { GIRTH_ROWS, THICKNESS_ROWS, averageGirths, girthWord, girthsFrom, scanSide, thicknessPer100 } from '@/lib/body-measure/sideMeasure';
import { ageBandLabel, ageBandOf } from '@/lib/body-measure/ageAverage';
import { measureHead } from '@/lib/body-measure/headLength';
import { BALANCE_ITEMS, BODY_TYPE_INFO, type BalanceKey, type BodyType } from '@/components/new/bodyTypeData';
import type { PhotoMemory } from './photoMemory';
import { BodyCamera, askMotionPermission } from './BodyCamera';
import { BodyShootingGuide } from './BodyShootingGuide';
import { FrontResult, SideResult } from './BodyFigure';
import { BodyCodeReport } from './BodyCodeReport';
import { BodyScanMotion, type ScanJob } from './BodyScanMotion';

/**
 * 사진으로 본 '가까운 쪽' — 여자만. 엉덩이·다리는 확실히 높을 때만, 몸 중심은 정면 너비 비율(임시 기준).
 * AI Hub 실측 남녀 8명(정면 사진 64장)에서 사람끼리 실제 차이는 같은 키 평균 ±4cm 안이었는데
 * 사진 값은 -7~+10cm 로 흔들렸다. 평균보다 6cm 이상 높게 나온 사진은 실제로도 높은 사람이었고,
 * '낮은 편'은 높은 카메라에서 자주 틀려 쓰지 않는다. 남자 밸런스 항목(허리 높이·무릎뼈 등)은 사진 길이로 볼 수 없다.
 */
const HIGH_CM = 6;
/**
 * cm 줄 아래 짧은 말. AI Hub 실측 남녀 8명의 정면 사진 64장으로 맞춘 기준이다.
 * 같은 키 평균과의 차이가 사진이 흔들리는 폭보다 클 때만 '높은/긴/넓은 편'이라고 하고, 나머지는 '보통'.
 * - '낮은/짧은 편'은 높은 카메라에서 낮게 나오는 일이 잦아(-7cm 까지) 더 크게 벗어날 때만 쓴다.
 * - 남자 어깨너비는 사진이 3~4cm 작게 나와 3.5cm 더해서 비교한다.
 * - 허리 위치는 셔츠를 입거나 팔이 몸에 붙으면 -27~+10cm 로 흔들려 말을 붙이지 않는다('참고만').
 */
const WORDS: Partial<Record<CompareKey, { up: number; down: number; big: string; small: string }>> = {
  crotchHeight: { up: 6, down: 9, big: '긴 편', small: '짧은 편' },
  hipHeight: { up: 6, down: 9, big: '높은 편', small: '낮은 편' },
  kneeHeight: { up: 6, down: 6, big: '높은 편', small: '낮은 편' },
  shoulderWidth: { up: 5, down: 6, big: '넓은 편', small: '좁은 편' },
};
function sizeWord(key: CompareKey, v: number, avg: number, male: boolean) {
  const w = WORDS[key];
  if (!w) return '참고만';
  const d = v + (male && key === 'shoulderWidth' ? 3.5 : 0) - avg;
  return d >= w.up ? w.big : d <= -w.down ? w.small : '보통';
}

interface PhotoHint { key: BalanceKey; type: BodyType; reason: string }
function photoHints(m: BodyMeasure, avg: (k: 'hipHeight' | 'crotchHeight') => number): PhotoHint[] {
  const out: PhotoHint[] = [];
  const hipUp = Math.round(m.cm.hipHeight - avg('hipHeight'));
  if (hipUp >= HIGH_CM) out.push({ key: 'pelvis', type: 'straight', reason: '엉덩이 위치가 높은 편' });
  const legUp = Math.round(m.cm.crotchHeight - avg('crotchHeight'));
  if (legUp >= HIGH_CM) out.push({ key: 'leg', type: 'natural', reason: '다리가 긴 편' });
  // 몸 중심 — 정면 어깨(바깥):엉덩이 너비. 임시 기준(1,000명 데이터에 정면 너비가 없어 맞춰 보지 못함).
  // 팔이 몸에 붙으면 손이 엉덩이 너비에 섞여 쓰지 않는다.
  const { shoulderOuter, hipWidth } = m.cm;
  if (shoulderOuter && hipWidth && !m.warnings.some((w) => w.startsWith('팔이 몸에'))) {
    const r = shoulderOuter / hipWidth;
    if (r >= 1.35) out.push({ key: 'center', type: 'straight', reason: '어깨가 엉덩이보다 넓음' });
    else if (r < 1.15) out.push({ key: 'center', type: 'wave', reason: '엉덩이가 어깨만큼 넓음' });
    else out.push({ key: 'center', type: 'natural', reason: '어깨와 엉덩이가 고른 편' });
  }
  return out;
}

/**
 * 실제 사람에게 나오기 힘든 길이인지 — 엉덩이 위치나 다리 길이가 같은 키 평균과 12cm 이상 다르면 타입을 말하지 않는다.
 * AI Hub 실측 남녀 8명의 정면 사진 182장(2026-12-23): 가슴~배꼽 높이로 찍은 118장은 평균보다 -7.3~+10.4cm 로 하나도 걸리지 않았다.
 * 12cm 를 넘은 것은 모두 카메라가 낮은 사진이었다. 비율이 늘어난 화보 사진(+15cm)도 걸린다.
 * 키를 잘못 적은 것은 못 잡는다 — 잰 값과 평균이 키에 맞춰 같이 커진다.
 */
const ODD_CM = 12;
const isOddLength = (m: BodyMeasure, avg: (k: 'hipHeight' | 'crotchHeight') => number) =>
  (['hipHeight', 'crotchHeight'] as const).some((k) => Math.abs(m.cm[k] - avg(k)) >= ODD_CM);

export function PhotoMeasureReference({ male = false, ageGroup, bodyType = null, silhouette = null, onSilhouette, memory }: {
  male?: boolean;
  /** 고객 연령대(고객 정보). 없으면 전체 평균과 비교 */
  ageGroup?: string;
  /** 밸런스 체크로 정해진 골격 타입 — 체형코드 끝 글자 */
  bodyType?: BodyType | null;
  /** 실루엣 타입 탭에서 고른 값과 고르기 */
  silhouette?: string | null;
  onSilhouette: (id: string) => void;
  /** 사진과 결과 — 단계를 옮겨도 남도록 상담 화면이 들고 있다 */
  memory: PhotoMemory;
}) {
  const sex = male ? 'M' : 'F';
  const band = ageBandOf(ageGroup);
  const { open, heightText, status, photo, result, usedHeight, head, tape, sideStatus, sides } = memory.values;
  const setOpen = memory.setter('open');
  const setHeightText = memory.setter('heightText');
  const setStatus = memory.setter('status');
  const setPhoto = memory.setter('photo');
  const setResult = memory.setter('result');
  const setUsedHeight = memory.setter('usedHeight');
  const setHead = memory.setter('head');
  const setTape = memory.setter('tape');
  const setSideStatus = memory.setter('sideStatus');
  const setSides = memory.setter('sides');
  const [error, setError] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [job, setJob] = useState<ScanJob | null>(null);
  const reduced = useReducedMotion();
  /** 모션이 끝나기를 기다리는 쪽을 깨운다 */
  const wakeRef = useRef<(() => void) | null>(null);
  const motionDone = () => { wakeRef.current?.(); wakeRef.current = null; };
  // 모션 도중 다른 단계로 넘어가도 남은 옆모습 분석은 마저 한다
  useEffect(() => () => { wakeRef.current?.(); wakeRef.current = null; }, []);
  // 화면 아래에서 사진을 골라도 모션과 결과가 바로 보이게 그 자리로 옮긴다
  const topRef = useRef<HTMLElement | null>(null);
  const sideRef = useRef<HTMLDivElement | null>(null);
  /** 끝난 뒤 보여 줄 자리 — 옆모습만 더했으면 둘레, 아니면 결과 맨 위 */
  const [landing, setLanding] = useState<'top' | 'side'>('top');
  const running = !!job;
  const wasRunning = useRef(false);
  useEffect(() => {
    if (running) topRef.current?.scrollIntoView({ block: 'start' });
    else if (wasRunning.current) (landing === 'side' ? sideRef : topRef).current?.scrollIntoView({ block: 'start' });
    wasRunning.current = running;
  }, [running, landing]);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const sideFileRef = useRef<HTMLInputElement | null>(null);

  const readHeight = () => {
    const h = Number(heightText);
    if (!heightText || !Number.isFinite(h) || h < 130 || h > 210) {
      setError('고객 키를 130~210cm 사이로 적어 주세요');
      return null;
    }
    setError('');
    return h;
  };

  /** 화면이 먼저 그려지게 잠깐 기다린다 — 분석이 시작되면 화면 계산이 잠시 멈춘다 */
  const painted = () => new Promise<void>((ok) => { setTimeout(ok, 80); });
  /** 찾은 값으로 모션을 끝까지 보여 준다. 기기에서 '움직임 줄이기'를 켰으면 건너뛴다 */
  const play = (next: ScanJob) => (reduced ? Promise.resolve() : new Promise<void>((ok) => { wakeRef.current = ok; setJob(next); }));

  const measureFront = async (canvas: HTMLCanvasElement, h: number) => {
    setPhoto(canvas);
    setStatus('loading');
    setJob({ kind: 'front', photo: canvas, result: null });
    await painted();
    try {
      const m = await measureBody(canvas, h);
      // 얼굴 길이는 못 찾아도 나머지 결과는 보여 준다
      const face = m && await measureHead(canvas, m, h).catch((e) => { console.error(e); return null; });
      setSides({});
      setSideStatus('idle');
      setHead(face);
      setTape({});
      setResult(m);
      setUsedHeight(h);
      setStatus(m ? 'done' : 'fail');
      if (m) await play({ kind: 'front', photo: canvas, result: m });
      return m;
    } catch (e) {
      console.error(e);
      setResult(null);
      setStatus('fail');
      return null;
    }
  };

  const onFile = (file: File | undefined) => {
    if (!file) return;
    const h = readHeight();
    if (h === null) return;
    setLanding('top');
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); void measureFront(toCanvas(img), h).then(() => setJob(null)); };
    img.onerror = () => { URL.revokeObjectURL(url); setStatus('fail'); };
    img.src = url;
  };

  // 옆모습 — 정면을 잰 키·사진과 함께 둘레를 계산한다
  const measureSide = async (canvas: HTMLCanvasElement, front: BodyMeasure, h: number) => {
    setSideStatus('loading');
    setJob({ kind: 'side', photo: canvas, found: null });
    await painted();
    try {
      const s = await scanSide(canvas);
      const g = s && girthsFrom(front, s, h, sex);
      // 같은 쪽을 다시 고르면 바꾸고, 반대쪽이면 더한다
      setSideStatus(g ? 'done' : 'fail');
      if (s && g) {
        const found = { girths: g, top: s.top, bottom: s.bottom };
        setSides((prev) => ({ ...prev, [s.facing]: { photo: canvas, ...found } }));
        await play({ kind: 'side', photo: canvas, found });
      }
    } catch (e) {
      console.error(e);
      setSideStatus('fail');
    }
  };

  const onSideFile = (file: File | undefined) => {
    if (!file || !result) return;
    setLanding('side');
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); void measureSide(toCanvas(img), result, usedHeight).then(() => setJob(null)); };
    img.onerror = () => { URL.revokeObjectURL(url); setSideStatus('fail'); };
    img.src = url;
  };

  // 카메라로 찍은 정면 · 옆모습을 차례로 분석한다
  const onCameraDone = async (front: HTMLCanvasElement, sideShots: HTMLCanvasElement[]) => {
    setCameraOpen(false);
    setLanding('top');
    const h = Number(heightText);
    const m = await measureFront(front, h);
    if (m) for (const shot of sideShots) await measureSide(shot, m, h);
    setJob(null);
  };

  const sideList = (['left', 'right'] as const).flatMap((k) => (sides[k] ? [{ facing: k, ...sides[k] }] : []));
  const girths = averageGirths(sideList.map((x) => x.girths));
  const bothSides = sideList.length === 2;

  const odd = !!result && isOddLength(result, (k) => averageFor(sex, k, usedHeight));
  const hints = result && !male && !odd ? photoHints(result, (k) => averageFor(sex, k, usedHeight)) : [];

  // 사진 고르기 · 촬영 — 처음에는 화면 전체, 결과가 나온 뒤에는 맨 아래 '다시 재기'
  const picker = (
    <div>
      <label className="flex items-end justify-between border-b border-[#111111] pb-2">
        <span className="pb-0.5 text-[14px] font-semibold text-[#111111]">고객 키</span>
        <span className="flex items-baseline gap-1.5 text-[14px] text-[#777777]">
          <input
            inputMode="decimal"
            value={heightText}
            onChange={(e) => { setHeightText(e.target.value.replace(/[^0-9.]/g, '')); setError(''); }}
            placeholder={male ? '175' : '160'}
            aria-label="고객 키(cm)"
            aria-invalid={!!error}
            className="w-24 bg-transparent text-right text-[28px] leading-none tracking-[-0.02em] text-[#111111] outline-none placeholder:text-[#CCCCCC]"
            style={{ fontWeight: 300 }}
          />
          cm
        </span>
      </label>
      {error && <p role="alert" className="mt-2 text-[13px] text-[#D93025]">{error}</p>}
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <button type="button" onClick={() => { if (readHeight() !== null) { askMotionPermission(); setCameraOpen(true); } }} className={`${btnPrimary} !px-3`}>
          카메라로 찍기
        </button>
        <button type="button" onClick={() => { if (readHeight() !== null) fileRef.current?.click(); }} className={`${btnSecondary} !px-3`}>
          사진 고르기
        </button>
      </div>
    </div>
  );

  return (
    <section ref={topRef} aria-label="사진으로 체형 분석" className="mx-auto mb-12 scroll-mt-20 break-keep" style={{ maxWidth: 560 }}>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
      <input ref={sideFileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { onSideFile(e.target.files?.[0]); e.target.value = ''; }} />
      {cameraOpen && <BodyCamera heightCm={Number(heightText)} onClose={() => setCameraOpen(false)} onDone={onCameraDone} />}
      {guideOpen && <BodyShootingGuide onClose={() => setGuideOpen(false)} />}

      {!open && (
        <div className="flex items-center justify-between gap-4 border-y border-[#E5E5E5] py-4">
          <div className="min-w-0">
            <p className="text-[16px] font-semibold tracking-[-0.01em] text-[#111111]">사진으로 체형 분석</p>
            <p className="mt-1 text-[13px] text-[#777777]">전신 사진으로 몸의 길이와 비율을 재요</p>
          </div>
          <button type="button" onClick={() => setOpen(true)} className={`${btnPrimarySm} shrink-0`}>시작하기</button>
        </div>
      )}

      {open && (
        <>
          <header className="mb-7 text-center">
            <p className="mb-2.5 text-[12px] uppercase tracking-[0.2em] text-[#777777]">{job ? 'Analyzing' : result ? 'Body Report' : 'Body Analysis'}</p>
            <h3 className="text-[24px] font-semibold leading-[1.3] tracking-[-0.02em] text-[#111111]">
              {job ? '체형을 분석하고 있어요' : result ? '체형 분석 결과' : '사진으로 체형 분석'}
            </h3>
            <div className="mx-auto my-3.5 h-px w-10 bg-[#111111]" />
            <p className="text-[13px] leading-[1.7] text-[#555555]">
              {job ? '화면을 그대로 두세요.' : result ? `키 ${usedHeight}cm 기준 · 상담할 때 참고로만 봐 주세요` : '전신 사진으로 몸의 길이와 비율을 재요'}
            </p>
          </header>

          {job && <BodyScanMotion key={job.kind + (job.kind === 'front' ? '' : sideList.length)} job={job} onDone={motionDone} />}

          {!job && !result && (
            <div>
              {status === 'fail' && (
                <Notice title="사람을 찾지 못했어요">머리부터 발끝까지 나온 정면 사진으로 다시 해 주세요.</Notice>
              )}
              {picker}
              <ol className="mt-8 grid grid-cols-3 border-t-2 border-[#111111]">
                {['휴대폰은 배꼽 높이', '몸에 붙는 옷', '팔은 살짝 떼기'].map((t, i) => (
                  <li key={t} className="border-r border-[#E5E5E5] px-1.5 pb-1 pt-3 text-center last:border-r-0">
                    <p className="text-[11px] tracking-[0.14em] text-[#777777]">{String(i + 1).padStart(2, '0')}</p>
                    <p className="mt-1 text-[13px] font-semibold text-[#111111]">{t}</p>
                  </li>
                ))}
              </ol>
              <div className="mt-4 text-center">
                <GuideLink onClick={() => setGuideOpen(true)} />
              </div>
              <Privacy />
            </div>
          )}

          {!job && result && photo && (
            <div>
              {odd && (
                <Notice title="사진을 다시 확인해 주세요">
                  실제 사람에게 나오기 힘든 길이라 타입은 보여 주지 않아요. 휴대폰을 배꼽 높이에 두고, 맨발로, 한 사람만 나오게 찍었는지 봐 주세요.
                </Notice>
              )}
              <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
                <div className="mx-auto w-full max-w-[280px] shrink-0 sm:mx-0 sm:w-[230px]">
                  <FrontResult photo={photo} result={result} />
                </div>
                <div className="min-w-0 flex-1">
                  <ul className="border-t-2 border-[#111111]">
                    {MEASURE_ROWS.map((row) => {
                      const v = measureValue(result, row.key);
                      const word = v === null ? '사진에서 찾지 못했어요' : odd ? '' : sizeWord(row.key, v, averageFor(sex, row.key, usedHeight), male);
                      return <MeasureRow key={row.key} label={row.label} word={word} value={v} />;
                    })}
                  </ul>
                </div>
              </div>

              {hints.length > 0 && (
                <div className="mt-8">
                  <h4 className="text-[15px] font-semibold text-[#111111]">사진으로 본 가까운 타입</h4>
                  <ul className="mt-3 divide-y divide-[#E5E5E5] border-t-2 border-[#111111]">
                    {hints.map((h) => {
                      const item = BALANCE_ITEMS.find((b) => b.key === h.key);
                      return (
                        <li key={h.key} className="flex items-baseline justify-between gap-4 py-3.5">
                          <div>
                            <p className="text-[14px] font-semibold text-[#111111]">{item?.label}</p>
                            <p className="mt-0.5 text-[13px] text-[#777777]">{h.reason}</p>
                          </div>
                          <p className="text-right text-[17px] font-semibold tracking-[-0.01em] text-[#111111]">
                            {BODY_TYPE_INFO[h.type].ko}
                            <span className="block text-[13px] font-normal tracking-normal text-[#777777]">{item?.options[h.type]}</span>
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {result.warnings.length > 0 && (
                <ul className="mt-5 space-y-1.5 bg-[#FAFAFA] px-4 py-3.5">
                  {result.warnings.map((w) => <li key={w} className="text-[13px] leading-[1.6] text-[#555555]">{w}</li>)}
                </ul>
              )}

              <BodyCodeReport
                sex={sex} band={band} height={usedHeight} front={result} photo={photo} head={head} girths={girths?.cm ?? null} odd={odd}
                bodyType={bodyType} silhouette={silhouette} onSilhouette={onSilhouette} tape={tape} onTape={(key, text) => setTape((prev) => ({ ...prev, [key]: text }))}
              />

              <div ref={sideRef} className="mt-10 scroll-mt-20">
                <div className="flex items-center justify-between gap-3">
                  <h4 className="text-[15px] font-semibold text-[#111111]">옆모습 · 둘레와 입체감</h4>
                  <button type="button" onClick={() => sideFileRef.current?.click()} className={`${girths ? btnSecondarySm : btnPrimarySm} shrink-0 !px-4`}>
                    {bothSides ? '다른 옆모습' : girths ? '반대쪽 더하기' : '옆모습 고르기'}
                  </button>
                </div>
                {sideStatus === 'fail' && <p role="alert" className="mt-3 text-[13px] text-[#D93025]">옆모습에서 사람을 찾지 못했어요. 머리부터 발끝까지 나온 옆모습으로 다시 해 주세요.</p>}
                {!girths && (
                  <p className="mt-3 border-t-2 border-[#111111] pt-3.5 text-[13px] leading-[1.7] text-[#777777]">
                    옆으로 선 사진을 더하면 가슴·허리·엉덩이 둘레까지 볼 수 있어요. 왼쪽과 오른쪽을 둘 다 넣으면 값이 덜 흔들려요.
                  </p>
                )}
                {girths && (
                  <div className="mt-3 flex flex-col gap-6 border-t-2 border-[#111111] pt-5 sm:flex-row sm:items-start">
                    <div className={`mx-auto grid w-full shrink-0 gap-2 sm:mx-0 sm:w-[230px] ${bothSides ? 'max-w-[280px] grid-cols-2' : 'max-w-[150px] grid-cols-1'}`}>
                      {sideList.map((x) => (
                        <SideResult key={x.facing} photo={x.photo} girths={x.girths} top={x.top} bottom={x.bottom} alt={`두께를 잰 ${x.facing === 'left' ? '왼쪽' : '오른쪽'}을 보는 옆모습`} />
                      ))}
                    </div>
                    <div className="min-w-0 flex-1">
                      <ul className="-mt-3.5">
                        {GIRTH_ROWS.map((row) => (
                          <MeasureRow key={row.key} label={row.label} word={odd ? '' : girthWord(row, girths.cm[row.key], sex, band)} value={girths.cm[row.key]} />
                        ))}
                      </ul>
                      <p className="mt-6 text-[14px] font-semibold text-[#111111]">몸통 입체감</p>
                      <p className="mt-1 text-[13px] leading-[1.6] text-[#777777]">너비를 100으로 봤을 때 앞뒤 두께예요. 클수록 앞뒤로 도톰해요.</p>
                      <dl className="mt-3 grid grid-cols-2 border-t border-[#E5E5E5]">
                        {THICKNESS_ROWS.map((row) => (
                          <div key={row.key} className="border-r border-[#E5E5E5] py-3 text-center last:border-r-0">
                            <dt className="text-[13px] text-[#777777]">{row.label}</dt>
                            <dd className="mt-1 text-[28px] leading-none tracking-[-0.02em] text-[#111111]" style={{ fontWeight: 300 }}>{thicknessPer100(girths, row.key)}</dd>
                          </div>
                        ))}
                      </dl>
                      {!bothSides && <p className="mt-2 text-[13px] text-[#555555]">한쪽만 재면 값이 많이 흔들려요. 반대쪽 옆모습도 더해 주세요.</p>}
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-8 border-y border-[#E5E5E5] py-3.5 text-[13px] leading-[1.7] text-[#777777]">
                <p>사진 오차는 2~5cm예요. 타입 체크는 밸런스 체크 탭에서 직접 해 주세요.</p>
                <details className="mt-1">
                  <summary className="flex min-h-[36px] cursor-pointer items-center text-[#111111] underline underline-offset-4">얼마나 정확한가요?</summary>
                  <ul className="mt-1 space-y-1">
                    <li>{male ? '어깨너비는 실제보다 3~4cm 작게 나오고, 허리 위치는 ±10cm까지 달라질 수 있어요.' : '팔이 몸에 붙으면 허리 위치는 ±10cm까지 달라질 수 있어요.'}</li>
                    <li>{male ? '둘레 오차는 가슴 ±3cm, 허리·엉덩이 ±4~5cm예요.' : '둘레는 줄자와 평균 가슴 3cm, 허리 2.5cm, 엉덩이 4cm쯤 차이 나요.'}</li>
                    <li>헐렁한 옷은 둘레가 10cm 넘게, 입체감도 10 넘게 크게 나와요.</li>
                    <li>실루엣은 사진만으로 틀릴 수 있어요. 실측 자료로 따져 보니 줄자로 쟀을 때와 같게 나온 경우가 {male ? '열 번 중 여덟 번쯤' : '열 번 중 여섯 번쯤'}이었어요.</li>
                    <li>표준은 사이즈코리아 8차 조사의 한국인 {ageBandLabel[band]} {male ? '남자' : '여자'} 평균이에요. 타입을 나누는 경계는 저희가 정한 참고 기준이에요.</li>
                    <li>입체감은 골격진단 연구에서 보는 항목이지만, 타입을 나누는 공인된 숫자는 없어요.</li>
                  </ul>
                </details>
              </div>

              <div className="mt-10">
                <div className="mb-4 flex items-center justify-between">
                  <h4 className="text-[15px] font-semibold text-[#111111]">다시 재기</h4>
                  <GuideLink onClick={() => setGuideOpen(true)} />
                </div>
                {picker}
                <Privacy />
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div role="alert" className="mb-6 border-l-2 border-[#111111] bg-[#FAFAFA] px-4 py-3.5">
      <p className="text-[15px] font-semibold text-[#111111]">{title}</p>
      <p className="mt-1 text-[13px] leading-[1.7] text-[#555555]">{children}</p>
    </div>
  );
}

const GuideLink = ({ onClick }: { onClick: () => void }) => (
  <button type="button" onClick={onClick} className="min-h-[44px] px-2 text-[13px] font-medium text-[#111111] underline underline-offset-4">촬영 가이드 보기</button>
);

const Privacy = () => (
  <p className="mt-4 flex items-center justify-center gap-1.5 text-[12px] text-[#777777]">
    <Lock className="h-3 w-3 shrink-0" strokeWidth={1.5} />
    사진은 이 기기 안에서만 분석하고 저장하지 않아요
  </p>
);

/** 항목 한 줄 — 이름 · 세 칸 눈금(작은/보통/큰 편) · 값. 말이 없는 항목은 눈금도 없다 */
function MeasureRow({ label, word, value }: { label: string; word: string; value: number | null }) {
  const level = word === '보통' ? 1 : /^(긴|높은|넓은|큰) 편$/.test(word) ? 2 : / 편$/.test(word) ? 0 : null;
  return (
    <li className="flex items-center justify-between gap-3 border-b border-[#E5E5E5] py-3">
      <div className="min-w-0">
        <p className="text-[14px] font-semibold text-[#111111]">{label}</p>
        {word && (
          <p className="mt-1 flex items-center gap-2 text-[13px] text-[#777777]">
            {level !== null && (
              <span aria-hidden="true" className="flex gap-0.5">
                {[0, 1, 2].map((i) => <span key={i} className={`h-[3px] w-3.5 ${i === level ? 'bg-[#111111]' : 'bg-[#E0E0E0]'}`} />)}
              </span>
            )}
            {word}
          </p>
        )}
      </div>
      <p className="whitespace-nowrap text-[24px] leading-none tracking-[-0.02em] tabular-nums text-[#111111]" style={{ fontWeight: 300 }}>
        {value === null ? '—' : <>{value.toFixed(1)}<span className="ml-1 text-[13px] font-normal tracking-normal text-[#777777]">cm</span></>}
      </p>
    </li>
  );
}
