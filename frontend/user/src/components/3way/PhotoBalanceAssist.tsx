'use client';

/**
 * 밸런스 체크 위 — 고객 전신 사진으로 일부 부위를 미리 체크한다. (2026-12-23)
 *
 * 사진은 이 기기 안에서만 분석하고 저장·전송하지 않는다(MediaPipe, 브라우저 실행).
 * 위치·길이·너비로 알 수 있는 부위만 추천하고(balanceFromPhoto.ts), 디자이너가 '체크에 넣기'를 눌러야 반영된다.
 */

import { useEffect, useRef, useState } from 'react';
import { measureBody, toCanvas, type BodyMeasure } from '@/lib/body-measure/poseMeasure';
import { drawBodyMeasure } from '@/lib/body-measure/drawMeasure';
import { balanceFromMeasure, canSuggestFromPhoto, type BalanceHint } from '@/lib/body-measure/balanceFromPhoto';
import { BODY_TYPE_INFO, balanceItemsOf, type BalanceSel } from '@/components/new/bodyTypeData';

export function PhotoBalanceAssist({ value, onApply, male = false }: {
  value: BalanceSel;
  onApply: (next: BalanceSel) => void;
  male?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [heightText, setHeightText] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'fail'>('idle');
  const [result, setResult] = useState<BodyMeasure | null>(null);
  const [hints, setHints] = useState<BalanceHint[]>([]);
  const [applied, setApplied] = useState(false);
  const photoRef = useRef<HTMLCanvasElement | null>(null);
  const viewRef = useRef<HTMLCanvasElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const items = balanceItemsOf(male);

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
      setApplied(false);
      try {
        const m = await measureBody(photoRef.current, h);
        setResult(m);
        setHints(m ? balanceFromMeasure(m, male ? 'M' : 'F', h) : []);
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

  const apply = () => {
    const next = { ...value };
    for (const h of hints) next[h.key] = h.type;
    onApply(next);
    setApplied(true);
  };

  // 남자 밸런스 항목은 사진으로 추천할 수 있는 게 없어 띄우지 않는다
  if (!canSuggestFromPhoto(male ? 'M' : 'F')) return null;

  const pill = 'inline-flex items-center justify-center min-h-[38px] px-4 rounded-full text-[13px] transition-colors';

  return (
    <div className="mx-auto mb-6 border border-[#E5E5E5] px-4 py-3.5" style={{ maxWidth: 500 }}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[14px] font-semibold text-[#111111]">사진으로 자동 체크 <span className="ml-1 text-[11px] font-normal text-[#999999]">베타</span></p>
          <p className="mt-0.5 text-[12px] text-[#999999] break-keep">고객 전신 사진으로 골반/엉덩이·다리·몸 중심을 미리 체크해요</p>
        </div>
        {!open && (
          <button type="button" onClick={() => setOpen(true)} className={`${pill} shrink-0 border border-[#111111] text-[#111111]`}>
            사진으로 체크하기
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
                placeholder="160"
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
                {hints.length === 0 ? (
                  <p className="text-[13px] text-[#555555] break-keep">이 사진으로는 뚜렷한 부위가 없어요(보통에 가까움). 아래에서 직접 골라 주세요.</p>
                ) : (
                  <ul className="space-y-2">
                    {hints.map((h) => {
                      const item = items.find((i) => i.key === h.key);
                      return (
                        <li key={h.key} className="text-[13px] leading-[1.45] break-keep">
                          <span className="font-semibold text-[#111111]">{item?.label}</span>
                          <span className="text-[#111111]"> · {BODY_TYPE_INFO[h.type].ko} &lsquo;{item?.options[h.type]}&rsquo;</span>
                          <span className="block text-[12px] text-[#999999]">{h.reason}</span>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {result.warnings.map((w) => (
                  <p key={w} className="mt-2 text-[12px] text-[#555555] break-keep">· {w}</p>
                ))}
                {hints.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button type="button" onClick={apply} className={`${pill} bg-[#111111] text-white`}>
                      {applied ? '다시 넣기' : '체크에 넣기'}
                    </button>
                    {applied && <span className="text-[12px] text-[#555555]">넣었어요. 다르면 아래에서 바꿔 주세요</span>}
                  </div>
                )}
                <p className="mt-3 text-[11px] text-[#999999] break-keep">
                  목·가슴·허리는 사진으로 정확히 알 수 없어요. 직접 보고 골라 주세요.
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
