'use client';

/**
 * 골격 타입 탭 맨 위 — 고객 전신 사진으로 몸 길이를 재서 참고 치수로 보여 준다. (2026-12-23)
 *
 * 사진은 이 기기 안에서만 분석하고 저장·전송하지 않는다(MediaPipe, 브라우저 실행).
 * 밸런스 체크는 자동으로 고르지 않는다. AI Hub 실측 남녀 8명으로 확인해 보니 사진 오차(±3~4cm)가
 * 사람끼리 차이만큼 커서 '높은 편 · 낮은 편' 판정이 자주 틀렸다 → cm 와 오차, 같은 키 평균만 보여 준다.
 * 정면을 잰 뒤 옆모습 사진을 더하면 가슴·허리·엉덩이 둘레와 몸통 입체감(두께:너비)도 보여 준다(sideMeasure).
 * 옆모습은 한 장이면 된다. 왼쪽·오른쪽을 둘 다 넣으면 평균을 쓴다 — 실측 387명에서 한 장은 두 장보다 평균 0.1~0.3cm 더 틀렸다.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { ChevronDown, Lock, Plus } from 'lucide-react';
import { btnPrimary, btnPrimarySm, btnSecondary, btnSecondarySm } from '@/components/ui/buttonTone';
import { MEASURE_ROWS, averageFor, measureBody, measureValue, toCanvas, withLines, type BodyMeasure, type CompareKey } from '@/lib/body-measure/poseMeasure';
import { THICKNESS_ROWS, averageGirths, girthsFrom, scanSide, thicknessPer100 } from '@/lib/body-measure/sideMeasure';
import { ageBandLabel, ageBandOf } from '@/lib/body-measure/ageAverage';
import { EMPTY_TYPE_CHECK } from '@/lib/body-measure/typeLines';
import { headFrom, measureHead } from '@/lib/body-measure/headLength';
import type { BalanceSel, BodyType } from '@/components/new/bodyTypeData';
import type { PhotoMemory, PickKey } from './photoMemory';
import { BodyCamera, askMotionPermission } from './BodyCamera';
import { BodyShootingGuide } from './BodyShootingGuide';
import { FrontResult } from './BodyFigure';
import { BodyLineEditor } from './BodyLineEditor';
import { BodyRatios } from './BodyRatios';
import { TypeLineCheck } from './TypeLineCheck';
import { BodyResult, TapeEditor } from './BodyResult';
import { BodyScanMotion, type ScanJob } from './BodyScanMotion';

/**
 * cm 줄 아래 짧은 말. AI Hub 실측 남녀 8명의 정면 사진 64장으로 맞춘 기준이다.
 * 같은 키 평균과의 차이가 사진이 흔들리는 폭보다 클 때만 '높은/긴/넓은 편'이라고 하고, 나머지는 '보통'.
 * - '낮은/짧은 편'은 높은 카메라에서 낮게 나오는 일이 잦아(-7cm 까지) 더 크게 벗어날 때만 쓴다.
 * - 허리 위치는 셔츠를 입거나 팔이 몸에 붙으면 -27~+10cm 로 흔들려 말을 붙이지 않는다('참고만').
 */
const WORDS: Partial<Record<CompareKey, { up: number; down: number; big: string; small: string }>> = {
  crotchHeight: { up: 6, down: 9, big: '긴 편', small: '짧은 편' },
  hipHeight: { up: 6, down: 9, big: '높은 편', small: '낮은 편' },
  kneeHeight: { up: 6, down: 6, big: '높은 편', small: '낮은 편' },
  shoulderWidth: { up: 5, down: 6, big: '넓은 편', small: '좁은 편' },
};
function sizeWord(key: CompareKey, v: number, avg: number) {
  const w = WORDS[key];
  if (!w) return '참고만';
  const d = v - avg;
  return d >= w.up ? w.big : d <= -w.down ? w.small : '보통';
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

export function PhotoMeasureReference({ male = false, ageGroup, bodyType = null, silhouette = null, onSilhouette, balance, onBalance, onBalanceTab, memory }: {
  male?: boolean;
  /** 고객 연령대(고객 정보). 없으면 전체 평균과 비교 */
  ageGroup?: string;
  /** 밸런스 체크로 정해진 골격 타입 */
  bodyType?: BodyType | null;
  /** 실루엣 타입 탭에서 고른 값과 고르기 */
  silhouette?: string | null;
  onSilhouette: (id: string) => void;
  /** 밸런스 체크에서 고른 값 — 맞춘 선으로 읽은 칸을 넣을 때 쓴다 */
  balance: BalanceSel;
  onBalance: (next: BalanceSel) => void;
  /** 밸런스 체크 탭으로 가기 */
  onBalanceTab: () => void;
  /** 사진과 결과 — 단계를 옮겨도 남도록 상담 화면이 들고 있다 */
  memory: PhotoMemory;
}) {
  const sex = male ? 'M' : 'F';
  const band = ageBandOf(ageGroup);
  const { open, heightText, status, photo, result: raw, usedHeight, head: rawHead, tape, sideStatus, sides, edits, typeCheck, picks } = memory.values;
  // 사람이 측정선을 옮겼으면 그 자리로 다시 계산한 값을 화면 전체에 쓴다
  const result = useMemo(() => raw && withLines(raw, edits.lines, usedHeight, edits.shoulder), [raw, edits.lines, edits.shoulder, usedHeight]);
  const head = rawHead && result ? headFrom(rawHead.chinY, result, usedHeight, sex) : null;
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
  const setEdits = memory.setter('edits');
  const setTypeCheck = memory.setter('typeCheck');
  const setPicks = memory.setter('picks');
  const [error, setError] = useState('');
  const [pickError, setPickError] = useState('');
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
  /** 끝난 뒤 보여 줄 자리 — 옆모습만 더했으면 보던 결과, 아니면 맨 위 */
  const [landing, setLanding] = useState<'top' | 'side'>('top');
  const running = !!job;
  const wasRunning = useRef(false);
  useEffect(() => {
    if (running) topRef.current?.scrollIntoView({ block: 'start' });
    else if (wasRunning.current) (landing === 'side' ? sideRef : topRef).current?.scrollIntoView({ block: 'start' });
    wasRunning.current = running;
  }, [running, landing]);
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
      const m = await measureBody(canvas, h, sex);
      // 얼굴 길이는 못 찾아도 나머지 결과는 보여 준다
      const face = m && await measureHead(canvas, m, h, sex).catch((e) => { console.error(e); return null; });
      setSides({});
      setEdits({ lines: {}, girths: {} });
      setTypeCheck(EMPTY_TYPE_CHECK);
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

  /** 앞모습 · 옆모습 칸에 사진을 넣는다. 분석은 '분석하기'를 눌러야 시작한다 */
  const onPick = (key: PickKey, file: File | undefined) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); setPickError(''); setPicks((prev) => ({ ...prev, [key]: toCanvas(img) })); };
    img.onerror = () => { URL.revokeObjectURL(url); setPickError('사진을 열지 못했어요. 다른 사진으로 넣어 주세요.'); };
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
        setSides((prev) => ({ ...prev, [s.facing]: { photo: canvas, scan: s, ...found } }));
        setEdits((prev) => ({ ...prev, ends: { ...prev.ends, [s.facing]: undefined } }));
        // 목·엉덩이 선은 앞서 보던 옆모습에 맞춘 것이라 새 사진에서는 다시 맞춘다
        setTypeCheck((prev) => ({ ...prev, lines: { waist: prev.lines.waist }, moved: prev.moved.filter((m) => m.startsWith('waist')) }));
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

  /** 정면을 잰 뒤 옆모습을 분석한다. 정면에서 사람을 찾았는지 돌려준다 */
  const analyze = async (front: HTMLCanvasElement, side: HTMLCanvasElement | undefined, h: number) => {
    setLanding('top');
    const m = await measureFront(front, h);
    if (m && side) await measureSide(side, m, h);
    setJob(null);
    return !!m;
  };

  const onCameraDone = (front: HTMLCanvasElement, side?: HTMLCanvasElement) => {
    setCameraOpen(false);
    void analyze(front, side, Number(heightText));
  };

  const onAnalyze = async () => {
    const h = readHeight();
    setPickError(picks.front ? '' : '앞모습 사진을 넣어 주세요');
    if (h === null || !picks.front) return;
    const ok = await analyze(picks.front, picks.side, h);
    // 다음에 잴 때 앞 사진이 섞이지 않게 비운다. 실패하면 남겨 두어 한 장만 바꿀 수 있다
    if (ok) setPicks({});
  };

  const sideList = (['left', 'right'] as const).flatMap((k) => {
    const s = sides[k];
    if (!s || !result) return [];
    return [{ facing: k, ...s, found: s.girths, girths: girthsFrom(result, s.scan, usedHeight, sex, edits.girths, edits.ends?.[k]) ?? s.girths }];
  });
  const girths = averageGirths(sideList.map((x) => x.girths));
  const bothSides = sideList.length === 2;

  const odd = !!result && isOddLength(result, (k) => averageFor(sex, k, usedHeight));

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
      <div className="mx-auto mt-5 grid max-w-[400px] grid-cols-2 gap-2.5">
        {PICK_SLOTS.map((slot) => (
          <PickSlot
            key={slot.key} label={slot.label} note={slot.note} photo={picks[slot.key]}
            onPick={(file) => onPick(slot.key, file)} onClear={() => setPicks((prev) => ({ ...prev, [slot.key]: undefined }))}
          />
        ))}
      </div>
      {pickError && <p role="alert" className="mt-2 text-[13px] text-[#D93025]">{pickError}</p>}
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <button type="button" onClick={() => { if (readHeight() !== null) { askMotionPermission(); setCameraOpen(true); } }} className={`${btnSecondary} !px-3`}>
          카메라로 찍기
        </button>
        <button type="button" onClick={() => void onAnalyze()} className={`${btnPrimary} !px-3`}>
          분석하기
        </button>
      </div>
    </div>
  );

  const sideAction = (
    <div className="mb-6 flex items-center justify-between gap-4 rounded-lg border border-[#E5E5E5] px-4 py-3.5">
      <div className="min-w-0 text-[14px] leading-[1.6] text-[#444444]">
        <p>{bothSides ? '양쪽 옆모습의 평균이에요.' : girths ? '반대쪽 옆모습도 더하면 조금 더 정확해요.' : '옆모습 사진이 있어야 둘레를 잴 수 있어요.'}</p>
        {sideStatus === 'fail' && <p role="alert" className="text-[#D93025]">옆모습에서 사람을 찾지 못했어요. 머리부터 발끝까지 나온 사진으로 다시 해 주세요.</p>}
      </div>
      <button type="button" onClick={() => sideFileRef.current?.click()} className={`${girths ? btnSecondarySm : btnPrimarySm} shrink-0 !px-4`}>
        {bothSides ? '바꾸기' : girths ? '반대쪽 더하기' : '옆모습 더하기'}
      </button>
    </div>
  );

  return (
    <section ref={topRef} aria-label="사진으로 체형 분석" className="mx-auto mb-12 scroll-mt-20 break-keep" style={{ maxWidth: 560 }}>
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
            <p className="text-[14px] leading-[1.7] text-[#444444]">
              {job ? '화면을 그대로 두세요.' : result ? `키 ${usedHeight}cm` : '전신 사진으로 몸의 길이와 비율을 재요'}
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
              {result.warnings.length > 0 && (
                <ul className="mb-6 space-y-1.5 rounded-lg bg-[#F7F7F7] px-4 py-3.5">
                  {result.warnings.map((w) => <li key={w} className="text-[14px] leading-[1.6] text-[#444444]">{w}</li>)}
                </ul>
              )}

              <div ref={sideRef} className="scroll-mt-20">
                <BodyResult
                  sex={sex} band={band} height={usedHeight} front={result} photo={photo} side={sideList[0] ?? null} head={head} girths={girths?.cm ?? null} odd={odd}
                  bodyType={bodyType} silhouette={silhouette} onSilhouette={onSilhouette} tape={tape} picks={Object.values(balance).filter(Boolean).length}
                  onAddSide={() => sideFileRef.current?.click()} sideFailed={sideStatus === 'fail'} onBalanceTab={onBalanceTab}
                  typePanel={!male && !odd ? (
                    <TypeLineCheck
                      photo={photo} result={result} side={sideList[0] ?? null} thickness={girths && (girths.depth.chestGirth / usedHeight) * 100} heightCm={usedHeight}
                      check={typeCheck} onCheck={setTypeCheck} balance={balance} onBalance={onBalance}
                    />
                  ) : null}
                />
              </div>

              <details className="group/menu mt-12 border-y border-[#E5E5E5]">
                <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between text-[14px] text-[#666666] [&::-webkit-details-marker]:hidden">
                  상담자 메뉴
                  <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 transition-transform group-open/menu:rotate-180" strokeWidth={1.5} />
                </summary>
                <div className="border-t border-[#E5E5E5] [&>details:last-child]:border-b-0">
                <Fold title="줄자 값 적기" note="재어 둔 값이 있으면 적어 주세요. 사진 값보다 먼저 써요">
                  <TapeEditor
                    sex={sex} band={band} height={usedHeight} front={result} photo={photo} head={head} girths={girths?.cm ?? null}
                    tape={tape} onTape={(key, text) => setTape((prev) => ({ ...prev, [key]: text }))}
                  />
                </Fold>
                <Fold title="측정선 · 옆모습 고치기" note="선이 몸에서 어긋났을 때만 열어 주세요">
                  {sideAction}
                  {raw && <BodyLineEditor photo={photo} raw={raw} result={result} sides={sideList} girths={girths} heightCm={usedHeight} edits={edits} onEdits={setEdits} />}
                </Fold>
                <Fold title="참고 치수" note="길이 · 몸 비율 · 입체감. 결과를 정하는 데는 쓰지 않아요">
                  <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
                    <div className="mx-auto w-full max-w-[220px] shrink-0 sm:mx-0 sm:w-[200px]">
                      <FrontResult photo={photo} result={result} />
                    </div>
                    <ul className="min-w-0 flex-1 border-t border-[#111111]">
                      {MEASURE_ROWS.filter((row) => row.key !== 'shoulderWidth').map((row) => {
                        const v = measureValue(result, row.key);
                        const word = v === null ? '사진에서 찾지 못했어요' : odd ? '' : sizeWord(row.key, v, averageFor(sex, row.key, usedHeight));
                        return <MeasureRow key={row.key} label={row.label} word={word} value={v} />;
                      })}
                    </ul>
                  </div>
                  {raw && <BodyRatios photo={photo} raw={raw} edits={edits} onEdits={setEdits} />}
                  {girths && (
                    <div className="mt-10">
                      <h4 className="text-[16px] font-semibold text-[#111111]">몸통 입체감</h4>
                      <p className="mt-1 text-[14px] leading-[1.7] text-[#444444]">너비를 100으로 봤을 때 앞뒤 두께예요. 클수록 도톰해요.</p>
                      <dl className="mt-3 border-t border-[#111111]">
                        {THICKNESS_ROWS.map((row) => (
                          <div key={row.key} className="flex items-center justify-between border-b border-[#E5E5E5] py-3">
                            <dt className="text-[15px] font-semibold text-[#111111]">{row.label}</dt>
                            <dd className="text-[20px] tabular-nums text-[#111111]">{thicknessPer100(girths, row.key)}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  )}
                </Fold>
                <Fold title="얼마나 정확한가요?" note="길이는 2~5cm쯤 다를 수 있어요">
                  <ul className="list-disc space-y-1.5 pl-5 text-[14px] leading-[1.7] text-[#444444]">
                    <li>{male ? '허리 위치는 ±10cm까지 달라질 수 있어요.' : '팔이 몸에 붙으면 허리 위치는 ±10cm까지 달라질 수 있어요.'}</li>
                    <li>{male ? '둘레 오차는 가슴 ±3cm, 허리·엉덩이 ±4~5cm예요.' : '둘레는 줄자와 평균 가슴 3cm, 허리 2.5cm, 엉덩이 3cm쯤 차이 나요.'}</li>
                    <li>얼굴 길이는 줄자와 평균 0.8cm, 등신은 0.3쯤 차이 나요. 키로 어림한 값과 정확도가 비슷해서, 줄자로 재면 가장 정확해요.</li>
                    <li>헐렁한 옷은 둘레가 10cm 넘게, 입체감도 10 넘게 크게 나와요.</li>
                    <li>실루엣은 사진만으로 틀릴 수 있어요. 실측 자료로 따져 보니 줄자로 쟀을 때와 같게 나온 경우가 {male ? '열 번 중 여덟 번쯤' : '열 번 중 여섯 번쯤'}이었어요.</li>
                    <li>표준은 사이즈코리아 8차 조사의 한국인 {ageBandLabel[band]} {male ? '남자' : '여자'} 평균이에요. 타입을 나누는 경계는 저희가 정한 참고 기준이에요.</li>
                    <li>입체감은 골격진단 연구에서 보는 항목이지만, 타입을 나누는 공인된 숫자는 없어요.</li>
                  </ul>
                </Fold>
                <Fold title="다시 재기" note="다른 사진으로 처음부터 분석해요">
                <div className="mb-4 text-right"><GuideLink onClick={() => setGuideOpen(true)} /></div>
                {picker}
                <Privacy />
                </Fold>
                </div>
              </details>
            </div>
          )}
        </>
      )}
    </section>
  );
}

/** 사진 넣는 칸 — 앞모습만 있어도 분석한다. 옆모습은 어느 쪽을 봐도 되고, 반대쪽은 결과에서 더할 수 있다 */
const PICK_SLOTS: { key: PickKey; label: string; note: string }[] = [
  { key: 'front', label: '앞모습', note: '필수' },
  { key: 'side', label: '옆모습', note: '선택' },
];

function PickSlot({ label, note, photo, onPick, onClear }: {
  label: string; note: string; photo?: HTMLCanvasElement; onPick: (file: File | undefined) => void; onClear: () => void;
}) {
  const thumbRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = thumbRef.current;
    if (!c || !photo) return;
    c.width = 360;
    c.height = Math.round((360 * photo.height) / photo.width);
    c.getContext('2d')?.drawImage(photo, 0, 0, c.width, c.height);
  }, [photo]);
  return (
    <div className="min-w-0 text-center">
      <label className={`relative flex aspect-[3/4] cursor-pointer items-center justify-center overflow-hidden rounded-[10px] border bg-[#FAFAFA] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#111111] ${photo ? 'border-[#111111]' : 'border-dashed border-[#BBBBBB]'}`}>
        <input type="file" accept="image/*" aria-label={`${label} 사진 ${photo ? '바꾸기' : '넣기'}`} className="sr-only" onChange={(e) => { onPick(e.target.files?.[0]); e.target.value = ''; }} />
        {photo ? <canvas ref={thumbRef} aria-hidden="true" className="h-full w-full object-contain" /> : <Plus aria-hidden="true" className="h-6 w-6 text-[#777777]" strokeWidth={1.25} />}
      </label>
      <p className="mt-2 text-[13px] font-semibold text-[#111111]">{label}</p>
      {photo
        ? <button type="button" onClick={onClear} aria-label={`${label} 사진 빼기`} className="min-h-[36px] px-3 text-[12px] text-[#555555] underline underline-offset-4">빼기</button>
        : <p className="flex min-h-[36px] items-center justify-center text-[12px] text-[#777777]">{note}</p>}
    </div>
  );
}

/** 접어 두는 칸 */
function Fold({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <details className="group/fold border-b border-[#E5E5E5]">
      <summary className="flex min-h-[68px] cursor-pointer list-none items-center justify-between gap-4 py-3 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block text-[16px] font-semibold text-[#111111]">{title}</span>
          <span className="mt-0.5 block text-[13px] leading-[1.6] text-[#666666]">{note}</span>
        </span>
        <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 text-[#111111] transition-transform group-open/fold:rotate-180" strokeWidth={1.5} />
      </summary>
      <div className="pb-8 pt-2">{children}</div>
    </details>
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
