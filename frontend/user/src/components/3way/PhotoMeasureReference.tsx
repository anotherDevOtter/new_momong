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
import { MEASURE_ROWS, averageFor, measureBody, measureValue, toCanvas, type BodyMeasure, type CompareKey } from '@/lib/body-measure/poseMeasure';
import { drawBodyMeasure } from '@/lib/body-measure/drawMeasure';
import { GIRTH_ROWS, THICKNESS_ROWS, averageGirths, girthWord, girthsFrom, scanSide, thicknessPer100, type Girths } from '@/lib/body-measure/sideMeasure';
import { BALANCE_ITEMS, BODY_TYPE_INFO, type BalanceKey, type BodyType } from '@/components/new/bodyTypeData';
import type { PhotoMemory } from './photoMemory';
import { BodyCamera, askMotionPermission } from './BodyCamera';
import { BodyShootingGuide } from './BodyShootingGuide';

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

export function PhotoMeasureReference({ male = false, memory }: {
  male?: boolean;
  /** 사진과 결과 — 단계를 옮겨도 남도록 상담 화면이 들고 있다 */
  memory: PhotoMemory;
}) {
  const sex = male ? 'M' : 'F';
  const { open, heightText, status, photo, result, usedHeight, sideStatus, sides } = memory.values;
  const setOpen = memory.setter('open');
  const setHeightText = memory.setter('heightText');
  const setStatus = memory.setter('status');
  const setPhoto = memory.setter('photo');
  const setResult = memory.setter('result');
  const setUsedHeight = memory.setter('usedHeight');
  const setSideStatus = memory.setter('sideStatus');
  const setSides = memory.setter('sides');
  const [error, setError] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const viewRef = useRef<HTMLCanvasElement | null>(null);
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

  const measureFront = async (canvas: HTMLCanvasElement, h: number) => {
    setPhoto(canvas);
    setStatus('loading');
    try {
      const m = await measureBody(canvas, h);
      setSides({});
      setSideStatus('idle');
      setResult(m);
      setUsedHeight(h);
      setStatus(m ? 'done' : 'fail');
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
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); void measureFront(toCanvas(img), h); };
    img.onerror = () => { URL.revokeObjectURL(url); setStatus('fail'); };
    img.src = url;
  };

  useEffect(() => {
    if (viewRef.current && photo && result) drawBodyMeasure(viewRef.current, photo, result, { widths: false });
  }, [photo, result]);

  // 옆모습 — 정면을 잰 키·사진과 함께 둘레를 계산한다
  const measureSide = async (canvas: HTMLCanvasElement, front: BodyMeasure, h: number) => {
    setSideStatus('loading');
    try {
      const s = await scanSide(canvas);
      const g = s && girthsFrom(front, s, h);
      // 같은 쪽을 다시 고르면 바꾸고, 반대쪽이면 더한다
      if (s && g) setSides((prev) => ({ ...prev, [s.facing]: { photo: canvas, girths: g } }));
      setSideStatus(g ? 'done' : 'fail');
    } catch (e) {
      console.error(e);
      setSideStatus('fail');
    }
  };

  const onSideFile = (file: File | undefined) => {
    if (!file || !result) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); void measureSide(toCanvas(img), result, usedHeight); };
    img.onerror = () => { URL.revokeObjectURL(url); setSideStatus('fail'); };
    img.src = url;
  };

  // 카메라로 찍은 정면 · 옆모습을 차례로 분석한다
  const onCameraDone = async (front: HTMLCanvasElement, sideShots: HTMLCanvasElement[]) => {
    setCameraOpen(false);
    const h = Number(heightText);
    const m = await measureFront(front, h);
    if (m) for (const shot of sideShots) await measureSide(shot, m, h);
  };

  const sideList = (['left', 'right'] as const).flatMap((k) => (sides[k] ? [{ facing: k, ...sides[k] }] : []));
  const girths = averageGirths(sideList.map((x) => x.girths));
  const bothSides = sideList.length === 2;

  const odd = !!result && isOddLength(result, (k) => averageFor(sex, k, usedHeight));
  const hints = result && !male && !odd ? photoHints(result, (k) => averageFor(sex, k, usedHeight)) : [];

  const pill = 'inline-flex items-center justify-center min-h-[38px] px-4 rounded-full text-[13px] transition-colors';

  return (
    <div className="mx-auto mb-6 border border-[#E5E5E5] px-4 py-3.5" style={{ maxWidth: 500 }}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[14px] font-semibold text-[#111111]">사진으로 몸 길이 보기 <span className="ml-1 text-[11px] font-normal text-[#999999]">참고</span></p>
          <p className="mt-0.5 text-[12px] text-[#999999] break-keep">고객 전신 사진으로 다리 길이·엉덩이 위치 등을 재서 참고로 보여 줘요</p>
        </div>
        {!open && (
          <button type="button" onClick={() => setOpen(true)} className={`${pill} shrink-0 border border-[#111111] text-[#111111]`}>
            사진으로 재기
          </button>
        )}
      </div>

      {open && (
        <div className="mt-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <label className={`${pill} border border-[#E5E5E5] gap-1.5 text-[#999999]`}>
              키
              <input
                inputMode="decimal"
                value={heightText}
                onChange={(e) => setHeightText(e.target.value.replace(/[^0-9.]/g, ''))}
                placeholder={male ? '175' : '160'}
                aria-label="고객 키(cm)"
                className="w-12 bg-transparent text-right text-[#111111] outline-none"
              />
              cm
            </label>
            <button
              type="button"
              onClick={() => { if (readHeight() !== null) { askMotionPermission(); setCameraOpen(true); } }}
              className={`${pill} bg-[#111111] text-white`}
            >
              카메라로 찍기
            </button>
            <button
              type="button"
              onClick={() => { if (readHeight() !== null) fileRef.current?.click(); }}
              className={`${pill} border border-[#111111] text-[#111111]`}
            >
              {result ? '다른 사진 고르기' : '사진 고르기'}
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
          </div>
          {error && <p className="mt-2 text-[12px] text-[#D93025]">{error}</p>}
          <p className="mt-2 text-[11px] text-[#999999] break-keep">
            정면 · 휴대폰은 배꼽 높이에 세로로 · 몸에 붙는 옷 · 팔은 몸에서 살짝 떼고. 사진은 이 기기 안에서만 분석하고 저장하지 않아요.
          </p>
          <button type="button" onClick={() => setGuideOpen(true)} className="min-h-[38px] text-[13px] text-[#111111] underline underline-offset-4">
            촬영 가이드 보기
          </button>
          {cameraOpen && <BodyCamera heightCm={Number(heightText)} onClose={() => setCameraOpen(false)} onDone={onCameraDone} />}
          {guideOpen && <BodyShootingGuide onClose={() => setGuideOpen(false)} />}

          {status === 'loading' && <p className="mt-3 text-[13px] text-[#555555]">사진을 분석하고 있어요…</p>}
          {status === 'fail' && <p className="mt-3 text-[13px] text-[#D93025]">사람을 찾지 못했어요. 머리부터 발끝까지 나온 정면 사진으로 다시 해 주세요.</p>}

          {status === 'done' && result && (
            <div className="mt-3.5 flex flex-col gap-3.5 sm:flex-row">
              <canvas ref={viewRef} className="shrink-0 self-start border border-[#E5E5E5]" style={{ width: 120, height: 'auto' }} />
              <div className="w-full flex-1 min-w-0">
                {odd && (
                  <div className="mb-3 border border-[#111111] px-3 py-2.5 break-keep">
                    <p className="text-[14px] font-semibold text-[#111111]">사진을 다시 확인해 주세요</p>
                    <p className="mt-1 text-[12px] text-[#555555]">실제 사람에게 나오기 힘든 길이라 타입은 보여 주지 않아요. 휴대폰을 배꼽 높이에 두고, 맨발로, 한 사람만 나오게 찍었는지 봐 주세요.</p>
                  </div>
                )}
                {hints.length > 0 && (
                  <ul className="mb-3 space-y-2">
                    {hints.map((h) => (
                      <li key={h.key} className="break-keep">
                        <p className="text-[14px] text-[#111111]">
                          <span className="font-semibold">{BALANCE_ITEMS.find((b) => b.key === h.key)?.label}</span>
                          {` · ${BODY_TYPE_INFO[h.type].ko} '${BALANCE_ITEMS.find((b) => b.key === h.key)?.options[h.type]}'`}
                        </p>
                        <p className="text-[12px] text-[#999999]">{h.reason}</p>
                      </li>
                    ))}
                  </ul>
                )}
                <ul className="divide-y divide-[#F0F0F0]">
                  {MEASURE_ROWS.map((row) => {
                    const v = measureValue(result, row.key);
                    return (
                      <li key={row.key} className="py-1.5 first:pt-0 break-keep">
                        <div className="flex items-baseline justify-between gap-2 text-[13px]">
                          <span className="font-semibold text-[#111111]">{row.label}</span>
                          <span className="font-semibold text-[#111111] whitespace-nowrap">{v === null ? '—' : `${v}cm`}</span>
                        </div>
                        {(v === null || !odd) && (
                          <p className="text-[11px] leading-[1.45] text-[#999999]">
                            {v === null ? '사진에서 찾지 못했어요' : sizeWord(row.key, v, averageFor(sex, row.key, usedHeight), male)}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {result.warnings.map((w) => (
                  <p key={w} className="mt-2 text-[12px] text-[#555555] break-keep">· {w}</p>
                ))}
                <div className="mt-4 border-t border-[#E5E5E5] pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[13px] font-semibold text-[#111111]">옆모습으로 둘레·입체감 보기</p>
                    <button
                      type="button"
                      onClick={() => sideFileRef.current?.click()}
                      className={`${pill} shrink-0 border border-[#111111] text-[#111111]`}
                    >
                      {bothSides ? '다른 옆모습' : girths ? '반대쪽 더하기' : '옆모습 사진 고르기'}
                    </button>
                    <input ref={sideFileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { onSideFile(e.target.files?.[0]); e.target.value = ''; }} />
                  </div>
                  {sideStatus === 'idle' && (
                    <p className="mt-1.5 text-[11px] text-[#999999] break-keep">옆으로 서서 · 같은 자리·같은 높이에서 · 몸에 붙는 옷 · 팔은 몸 옆으로 살짝 벌려서. 헐렁한 옷은 둘레가 10cm 넘게 크게 나와요. 왼쪽·오른쪽 둘 다 넣으면 값이 덜 흔들려요.</p>
                  )}
                  {sideStatus === 'loading' && <p className="mt-2 text-[13px] text-[#555555]">옆모습을 분석하고 있어요…</p>}
                  {sideStatus === 'fail' && <p className="mt-2 text-[13px] text-[#D93025]">옆모습에서 사람을 찾지 못했어요. 머리부터 발끝까지 나온 옆모습으로 다시 해 주세요.</p>}
                  {girths && (
                    <div className="mt-2.5 flex gap-3">
                      <div className="shrink-0 space-y-2">
                        {sideList.map((x) => <SideView key={x.facing} photo={x.photo} girths={x.girths} />)}
                      </div>
                      <ul className="flex-1 min-w-0 divide-y divide-[#F0F0F0]">
                        {GIRTH_ROWS.map((row) => (
                          <li key={row.key} className="py-1.5 first:pt-0 break-keep">
                            <div className="flex items-baseline justify-between gap-2 text-[13px]">
                              <span className="font-semibold text-[#111111]">{row.label}</span>
                              <span className="font-semibold text-[#111111] whitespace-nowrap">{girths.cm[row.key]}cm</span>
                            </div>
                            <p className="text-[11px] leading-[1.45] text-[#999999]">{girthWord(row, girths.cm[row.key], sex)}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {girths && (
                    <div className="mt-3 border-t border-[#F0F0F0] pt-3">
                      <p className="text-[13px] font-semibold text-[#111111]">몸통 입체감</p>
                      <p className="mt-0.5 text-[11px] text-[#999999] break-keep">너비를 100으로 봤을 때 앞뒤 두께예요. 숫자가 클수록 앞뒤로 도톰해요.</p>
                      <ul className="mt-1.5 divide-y divide-[#F0F0F0]">
                        {THICKNESS_ROWS.map((row) => (
                          <li key={row.key} className="flex items-baseline justify-between gap-2 py-1.5 text-[13px] font-semibold text-[#111111] break-keep">
                            <span>{row.label}</span>
                            <span className="whitespace-nowrap">{thicknessPer100(girths, row.key)}</span>
                          </li>
                        ))}
                      </ul>
                      <p className="mt-1.5 text-[11px] text-[#999999] break-keep">
                        {bothSides ? '왼쪽·오른쪽 평균이에요. 헐렁한 옷이면 10 넘게 크게 나와요. ' : '한쪽만 재면 값이 많이 흔들려요. 반대쪽 옆모습도 더해 주세요. '}
                        두께는 골격진단 연구에서 보는 항목이지만, 타입을 나누는 공인된 숫자는 없어요.
                      </p>
                    </div>
                  )}
                </div>
                <p className="mt-3 text-[11px] text-[#999999] break-keep">
                  사진 오차는 2~5cm예요{male ? ' (어깨너비는 실제보다 3~4cm 작게, 허리 위치는 ±10cm)' : ' (팔이 몸에 붙으면 허리 위치는 ±10cm)'}.
                  {girths ? ' 둘레는 가슴 ±3cm, 허리·엉덩이 ±4~5cm.' : ''}
                  {hints.length > 0 ? ' 위 타입은 참고만 하고, 체크는 밸런스 체크 탭에서 직접 해 주세요.' : ' 밸런스는 밸런스 체크 탭에서 직접 보고 골라 주세요.'}
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** 옆모습 사진 + 두께를 잰 줄 */
function SideView({ photo, girths }: { photo: HTMLCanvasElement; girths: Girths }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.width = photo.width;
    c.height = photo.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(photo, 0, 0);
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = Math.max(4, photo.width / 60);
    for (const row of GIRTH_ROWS) {
      const [y, l, r] = girths.sideSpans[row.key];
      ctx.beginPath();
      ctx.moveTo(l, y);
      ctx.lineTo(r, y);
      ctx.stroke();
    }
  }, [photo, girths]);
  return <canvas ref={ref} className="block border border-[#E5E5E5]" style={{ width: 64, height: 'auto' }} />;
}
