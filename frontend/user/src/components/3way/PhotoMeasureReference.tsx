'use client';

/**
 * 밸런스 체크 위 — 고객 전신 사진으로 몸 길이를 재서 참고 치수로 보여 준다. (2026-12-23)
 *
 * 사진은 이 기기 안에서만 분석하고 저장·전송하지 않는다(MediaPipe, 브라우저 실행).
 * 밸런스 체크는 자동으로 고르지 않는다. AI Hub 실측 남녀 8명으로 확인해 보니 사진 오차(±3~4cm)가
 * 사람끼리 차이만큼 커서 '높은 편 · 낮은 편' 판정이 자주 틀렸다 → cm 와 오차, 같은 키 평균만 보여 준다.
 */

import { useEffect, useRef, useState } from 'react';
import { MEASURE_ROWS, averageFor, measureBody, measureValue, toCanvas, type BodyMeasure } from '@/lib/body-measure/poseMeasure';
import { drawBodyMeasure } from '@/lib/body-measure/drawMeasure';

export function PhotoMeasureReference({ male = false }: { male?: boolean }) {
  const sex = male ? 'M' : 'F';
  const [open, setOpen] = useState(false);
  const [heightText, setHeightText] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'fail'>('idle');
  const [result, setResult] = useState<BodyMeasure | null>(null);
  const [usedHeight, setUsedHeight] = useState(0);
  const photoRef = useRef<HTMLCanvasElement | null>(null);
  const viewRef = useRef<HTMLCanvasElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const readHeight = () => {
    const h = Number(heightText);
    if (!heightText || !Number.isFinite(h) || h < 130 || h > 210) {
      setError('고객 키를 130~210cm 사이로 적어 주세요');
      return null;
    }
    setError('');
    return h;
  };

  const onFile = (file: File | undefined) => {
    if (!file) return;
    const h = readHeight();
    if (h === null) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = async () => {
      URL.revokeObjectURL(url);
      photoRef.current = toCanvas(img);
      setStatus('loading');
      try {
        const m = await measureBody(photoRef.current, h);
        setResult(m);
        setUsedHeight(h);
        setStatus(m ? 'done' : 'fail');
      } catch (e) {
        console.error(e);
        setResult(null);
        setStatus('fail');
      }
    };
    img.onerror = () => { URL.revokeObjectURL(url); setStatus('fail'); };
    img.src = url;
  };

  useEffect(() => {
    if (viewRef.current && photoRef.current && result) drawBodyMeasure(viewRef.current, photoRef.current, result, { widths: false });
  }, [result]);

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
              onClick={() => { if (readHeight() !== null) fileRef.current?.click(); }}
              className={`${pill} bg-[#111111] text-white`}
            >
              {result ? '다른 사진 고르기' : '전신 사진 고르기'}
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
          </div>
          {error && <p className="mt-2 text-[12px] text-[#D93025]">{error}</p>}
          <p className="mt-2 text-[11px] text-[#999999] break-keep">
            정면 · 휴대폰은 배꼽 높이에 세로로 · 몸에 붙는 옷 · 팔은 몸에서 살짝 떼고. 사진은 이 기기 안에서만 분석하고 저장하지 않아요.
          </p>

          {status === 'loading' && <p className="mt-3 text-[13px] text-[#555555]">사진을 분석하고 있어요…</p>}
          {status === 'fail' && <p className="mt-3 text-[13px] text-[#D93025]">사람을 찾지 못했어요. 머리부터 발끝까지 나온 정면 사진으로 다시 해 주세요.</p>}

          {status === 'done' && result && (
            <div className="mt-3.5 flex gap-3.5">
              <canvas ref={viewRef} className="shrink-0 border border-[#E5E5E5]" style={{ width: 120, height: 'auto' }} />
              <div className="flex-1 min-w-0">
                <ul className="divide-y divide-[#F0F0F0]">
                  {MEASURE_ROWS.map((row) => {
                    const v = measureValue(result, row.key);
                    return (
                      <li key={row.key} className="py-1.5 first:pt-0 break-keep">
                        <div className="flex items-baseline justify-between gap-2 text-[13px]">
                          <span className="font-semibold text-[#111111]">{row.label}</span>
                          <span className="font-semibold text-[#111111] whitespace-nowrap">{v === null ? '—' : `${v}cm`}</span>
                        </div>
                        <p className="text-[11px] leading-[1.45] text-[#999999]">
                          {v === null ? '사진에서 찾지 못했어요' : `오차 ${row.error(sex)} · 같은 키 평균 ${averageFor(sex, row.key, usedHeight)}cm`}
                        </p>
                      </li>
                    );
                  })}
                </ul>
                {result.warnings.map((w) => (
                  <p key={w} className="mt-2 text-[12px] text-[#555555] break-keep">· {w}</p>
                ))}
                <p className="mt-3 text-[11px] text-[#999999] break-keep">
                  사진 오차가 사람끼리 차이만큼 커서 밸런스는 자동으로 고르지 않아요. 아래에서 직접 보고 골라 주세요.
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
