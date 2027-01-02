'use client';

/**
 * 체형 분석 중 모션그래픽 시안 5종 비교용 개발 페이지. (2026-12-28)
 * 로그인 없이 사진을 실제로 분석해 다섯 연출을 동시에 반복 재생한다. 운영 빌드에서는 열리지 않는다.
 * 고른 사진은 이 기기 안에서만 쓴다.
 *   (기본)     지금 화면 틀 그대로, 사진 위 점·선만 바꾼 시안
 *   ?set=live  실제 화면에 적용한 모션
 *   ?set=full  사진 칸 전체를 새로 짠 시안
 *   ?v=1~5     한 시안만 크게
 */

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { notFound, useSearchParams } from 'next/navigation';
import { BODY_OVERLAY_VARIANTS, BodyScanOverlay } from '@/components/3way/BodyScanOverlay';
import { BodyScanMotion } from '@/components/3way/BodyScanMotion';
import { BODY_SCAN_VARIANTS, BodyScanVisual } from '@/components/3way/BodyScanVisual';
import { measureBody, toCanvas, type BodyMeasure } from '@/lib/body-measure/poseMeasure';

const PHOTO = '/drafts/female/type-natural.webp';
const HEIGHT_CM = 165;
/** '찾는 중' 장면을 보여 주는 시간 */
const SEARCH_MS = 1700;

export default function BodyMotionPreviewPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <Suspense><BodyMotionPreview /></Suspense>;
}

function BodyMotionPreview() {
  const [photo, setPhoto] = useState<HTMLCanvasElement | null>(null);
  const [result, setResult] = useState<BodyMeasure | null>(null);
  const [error, setError] = useState('');
  const [found, setFound] = useState(false);
  const [round, setRound] = useState(0);
  // 파일 이름에 '키161.3' 처럼 적혀 있으면 그 키로 잰다
  const [{ src, cm }, setSource] = useState({ src: PHOTO, cm: HEIGHT_CM });
  const params = useSearchParams();
  const only = Number(params.get('v'));
  const live = params.get('set') === 'live';
  const full = params.get('set') === 'full';
  const list = (full ? BODY_SCAN_VARIANTS : BODY_OVERLAY_VARIANTS).filter((v) => !only || v.id === only);
  const base = full ? '/dev/body-motion?set=full' : '/dev/body-motion?set=photo';

  useEffect(() => {
    let alive = true;
    const img = new Image();
    img.onload = async () => {
      const canvas = toCanvas(img);
      if (!alive) return;
      setPhoto(canvas);
      try {
        const m = await measureBody(canvas, cm, 'F');
        if (!alive) return;
        if (m) setResult(m); else setError('사진에서 사람을 찾지 못했어요');
      } catch (e) {
        console.error(e);
        if (alive) setError('분석 도구를 불러오지 못했어요');
      }
    };
    img.src = src;
    return () => { alive = false; };
  }, [src, cm]);

  useEffect(() => {
    if (!result || found) return;
    const t = setTimeout(() => setFound(true), SEARCH_MS);
    return () => clearTimeout(t);
  }, [result, found, round]);

  const replay = () => { setFound(false); setRound((r) => r + 1); };

  const pick = (file: File | undefined) => {
    if (!file) return;
    if (src.startsWith('blob:')) URL.revokeObjectURL(src);
    setPhoto(null);
    setResult(null);
    setError('');
    replay();
    setSource({ src: URL.createObjectURL(file), cm: Number(file.name.normalize('NFC').match(/키(\d+(?:\.\d+)?)/)?.[1]) || HEIGHT_CM });
  };

  return (
    <main className="min-h-screen break-keep bg-white px-5 py-10 text-[#111111]">
      <header className="mb-8 text-center">
        <h1 className="text-[22px] font-semibold tracking-[-0.02em]">{live ? '체형 분석 모션 (적용)' : '체형 분석 모션 시안'}</h1>
        <p className="mt-2 text-[13px] text-[#555555]">{error || (result ? `키 ${cm}cm 기준으로 사진을 실제로 잰 값이에요.${live ? '' : ' 시안을 누르면 크게 볼 수 있어요.'}` : '사진을 분석하고 있어요')}</p>
        <div className="mt-2 flex justify-center gap-4 text-[13px] underline underline-offset-4">
          <button type="button" onClick={replay} disabled={!found} className="min-h-[44px] disabled:text-[#999999]">처음부터 다시</button>
          <label className="flex min-h-[44px] cursor-pointer items-center">
            다른 사진으로 보기
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
          {!!only && <Link href={base} className="flex min-h-[44px] items-center">다섯 개 같이 보기</Link>}
        </div>
      </header>
      <div className="flex flex-wrap justify-center gap-x-6 gap-y-10">
        {live && photo && (
          <div className="w-full" style={{ maxWidth: 390 }}>
            <BodyScanMotion key={round} job={{ kind: 'front', photo, result: found ? result : null }} onDone={replay} />
          </div>
        )}
        {!live && photo && list.map((v, i) => (
          <Link key={v.id} href={`${base}&v=${v.id}`} className="block w-full" style={{ maxWidth: only ? 390 : 250 }}>
            {/* 길이가 모두 같아 첫 시안이 끝날 때 함께 다시 시작한다 */}
            {full
              ? <BodyScanVisual key={round} variant={v.id} photo={photo} result={found ? result : null} onDone={i === 0 ? replay : undefined} />
              : <BodyScanOverlay key={round} variant={v.id} photo={photo} result={found ? result : null} onDone={i === 0 ? replay : undefined} />}
            <p className="mt-3 text-[15px] font-semibold">{v.id}. {v.name}</p>
            <p className="mt-0.5 text-[13px] text-[#555555]">{v.desc}</p>
          </Link>
        ))}
      </div>
    </main>
  );
}
