'use client';

/**
 * 체형 촬영 카메라 — 맞춤 선에 맞춰 앞모습 · 옆모습을 차례로 찍는다. 옆모습은 어느 쪽을 봐도 된다.
 *
 * 화면 한가운데가 '배꼽 선'이다. 휴대폰을 똑바로 세웠을 때 화면 가운데에는 휴대폰과 같은 높이가 찍히므로,
 * 배꼽을 이 선에 맞추면 휴대폰이 배꼽 높이에 온다. (낮게 두고 올려 찍으면 다리가 길게 나온다 — PhotoMeasureReference 의 ODD_CM 설명)
 * 그래서 기울기(똑바로 세웠는지)도 함께 알려 준다. 기울기 센서가 없는 기기에서는 그 안내만 빠진다.
 *
 * 찍은 사진은 이 기기 메모리에만 두고 저장·전송하지 않는다.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { SwitchCamera, X } from 'lucide-react';
import { measureBody } from '@/lib/body-measure/poseMeasure';
import { scanSide } from '@/lib/body-measure/sideMeasure';

const STEPS = [
  { title: '앞모습', guide: '가운데 점에 배꼽을 맞춰 주세요' },
  { title: '옆모습', guide: '옆으로 돌아 주세요. 어느 쪽이든 괜찮아요' },
] as const;

const TIMERS = [0, 3, 10] as const;
/** 분석에 쓰는 사진의 긴 변 — poseMeasure 의 MAX_SIDE 와 같다 */
const SHOT_H = 1280;
const SHOT_W = 720;

interface Shot { canvas: HTMLCanvasElement; url: string }
/** problems 가 비면 잘 찍힌 것. usable 이 false 면 사람을 못 찾아 쓸 수 없다 */
interface Check { problems: string[]; usable: boolean }

/** 아이폰은 버튼을 누른 순간에만 기울기 센서 허락을 물을 수 있어, 카메라를 여는 버튼에서 부른다 */
export function askMotionPermission() {
  if (typeof DeviceMotionEvent === 'undefined') return;
  const e = DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> };
  e.requestPermission?.().catch(() => {});
}

async function checkShot(step: number, canvas: HTMLCanvasElement, heightCm: number): Promise<Check> {
  const none = { problems: ['사람을 찾지 못했어요. 머리부터 발끝까지 나오게 다시 찍어 주세요'], usable: false };
  if (step === 0) {
    // 잘 찍혔는지만 본다 — 성별은 어깨 값에만 쓰여 상관없다
    const m = await measureBody(canvas, heightCm, 'F');
    return m ? { problems: m.warnings, usable: true } : none;
  }
  const s = await scanSide(canvas);
  if (!s) return none;
  const problems: string[] = [];
  if (s.top <= 1) problems.push('머리가 잘렸어요. 머리 위로 여백을 두고 찍어 주세요');
  if (s.bottom >= s.height - 2) problems.push('발이 잘렸어요. 발 아래로 여백을 두고 찍어 주세요');
  return { problems, usable: true };
}

function cameraMessage(name: string) {
  if (name === 'NotAllowedError' || name === 'SecurityError') return '카메라를 쓸 수 있게 허락해 주세요. 주소창의 자물쇠나 카메라 그림을 누르면 바꿀 수 있어요.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return '연결된 카메라를 찾지 못했어요.';
  if (name === 'NotReadableError') return '다른 앱이 카메라를 쓰고 있어요. 그 앱을 끄고 다시 해 주세요.';
  return '카메라를 켜지 못했어요. 잠시 뒤 다시 해 주세요.';
}

export function BodyCamera({ heightCm, onClose, onDone }: {
  heightCm: number;
  onClose: () => void;
  /** 앞모습만 찍고 끝내면 side 가 없다 */
  onDone: (front: HTMLCanvasElement, side?: HTMLCanvasElement) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [retry, setRetry] = useState(0);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [canSwitch, setCanSwitch] = useState(false);
  const [step, setStep] = useState(0);
  const [shots, setShots] = useState<Shot[]>([]);
  const [current, setCurrent] = useState<Shot | null>(null);
  const [check, setCheck] = useState<Check | null>(null);
  const [timer, setTimer] = useState<(typeof TIMERS)[number]>(0);
  const [count, setCount] = useState<number | null>(null);
  const [tilt, setTilt] = useState<{ pitch: number; roll: number } | null>(null);

  // 카메라 켜기 — 앞뒤를 바꾸거나 다시 시도할 때도 여기로 온다
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw new Error('unsupported');
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
        if (!alive) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
        const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
        if (alive) setCanSwitch(devices.filter((d) => d.kind === 'videoinput').length > 1);
      } catch (e) {
        if (!alive) return;
        console.error('체형 카메라 시작 실패', e);
        setError(cameraMessage((e as { name?: string })?.name ?? ''));
      }
    })();
    return () => {
      alive = false;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [facing, retry]);

  // 뒤 화면이 같이 움직이지 않게 하고, Esc 로 닫는다
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = before; window.removeEventListener('keydown', onKey); };
  }, [onClose]);

  // 기울기 — 중력 방향으로 본다. 세워 들면 pitch(앞뒤)·roll(좌우) 모두 0 에 가깝다
  useEffect(() => {
    let last = 0;
    const onMotion = (e: DeviceMotionEvent) => {
      const g = e.accelerationIncludingGravity;
      if (g?.x == null || g.y == null || g.z == null || e.timeStamp - last < 200) return;
      last = e.timeStamp;
      const deg = 180 / Math.PI;
      setTilt({ pitch: Math.atan2(Math.abs(g.z), Math.hypot(g.x, g.y)) * deg, roll: Math.atan2(Math.abs(g.x), Math.abs(g.y)) * deg });
    };
    window.addEventListener('devicemotion', onMotion);
    return () => window.removeEventListener('devicemotion', onMotion);
  }, []);

  const shoot = useCallback(async () => {
    const v = videoRef.current;
    if (!v?.videoWidth) return;
    // 화면에 보이는 9:16 부분만 — 앞 카메라는 화면만 거울처럼 보이고 사진은 뒤집지 않는다
    const w = Math.min(v.videoWidth, (v.videoHeight * 9) / 16), h = (w * 16) / 9;
    const c = document.createElement('canvas');
    c.width = SHOT_W;
    c.height = SHOT_H;
    c.getContext('2d')!.drawImage(v, (v.videoWidth - w) / 2, (v.videoHeight - h) / 2, w, h, 0, 0, SHOT_W, SHOT_H);
    const shot: Shot = { canvas: c, url: c.toDataURL('image/jpeg', 0.85) };
    setCurrent(shot);
    setCheck(null);
    try {
      setCheck(await checkShot(step, c, heightCm));
    } catch (e) {
      console.error(e);
      setCheck({ problems: ['사진을 확인하지 못했어요. 다시 찍어 주세요'], usable: false });
    }
  }, [step, heightCm]);

  useEffect(() => {
    if (count === null) return;
    const id = setTimeout(() => {
      if (count > 1) setCount(count - 1);
      else { setCount(null); void shoot(); }
    }, 1000);
    return () => clearTimeout(id);
  }, [count, shoot]);

  const retake = () => { setCurrent(null); setCheck(null); };
  const finish = (all: Shot[]) => onDone(all[0].canvas, all[1]?.canvas);
  const keep = () => {
    if (!current || !check) return;
    const all = [...shots, current];
    if (step === STEPS.length - 1) { finish(all); return; }
    setShots(all);
    setStep(step + 1);
    retake();
  };
  const restart = (next?: 'environment' | 'user') => {
    setReady(false);
    setError('');
    setCount(null);
    if (next) setFacing(next); else setRetry((n) => n + 1);
  };

  const mirrored = facing === 'user';
  const tiltText = !tilt ? '' : tilt.pitch > 4 ? '휴대폰이 앞뒤로 기울었어요. 똑바로 세워 주세요' : tilt.roll > 3 ? '휴대폰이 옆으로 기울었어요' : '똑바로 세웠어요';
  const level = !!tilt && tilt.pitch <= 4 && tilt.roll <= 3;
  const btn = 'inline-flex h-[52px] items-center justify-center rounded-lg px-6 text-[15px] font-semibold transition-colors duration-200';

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="체형 촬영" className="fixed inset-0 z-[100] flex flex-col items-center justify-between bg-[#111111] text-white">
      <div className="relative w-full flex-1 min-h-0 flex items-center justify-center">
        <div className="relative overflow-hidden bg-[#222222]" style={{ aspectRatio: '9 / 16', height: 'min(100%, calc(100vw * 16 / 9))' }}>
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            onLoadedData={() => setReady(true)}
            className="absolute inset-0 h-full w-full object-cover"
            style={{ transform: mirrored ? 'scaleX(-1)' : undefined }}
          />
          {/* eslint-disable-next-line @next/next/no-img-element -- 방금 찍은 사진(메모리) */}
          {current && <img src={current.url} alt={`찍은 ${STEPS[step].title} 사진`} className="absolute inset-0 h-full w-full object-cover" />}
          {!current && !error && <Guides kind={step === 0 ? 'front' : 'side'} />}

          <div className="absolute inset-x-0 top-0 bg-gradient-to-b from-[#111111]/70 to-transparent text-center break-keep">
            <div aria-hidden="true" className="grid grid-cols-2 gap-1.5 px-4 pt-3">
              {STEPS.map((x, i) => <span key={x.title} className={`h-0.5 ${i <= step ? 'bg-white' : 'bg-white/35'}`} />)}
            </div>
            <div className="px-12 pb-6 pt-3">
              <p className="text-[20px] font-semibold tracking-[-0.03em]">{STEPS[step].title}</p>
              {!current && !error && <p className="mt-0.5 text-[14px]">{STEPS[step].guide}</p>}
            </div>
            {!current && !error && tilt && (
              <p aria-live="polite" className={`mx-auto -mt-4 w-fit max-w-[96%] rounded px-3 py-1 text-[12px] font-medium ${level ? 'bg-white text-[#111111]' : 'bg-[#D93025] text-white'}`}>{tiltText}</p>
            )}
          </div>

          {count !== null && <p aria-live="assertive" className="absolute inset-0 flex items-center justify-center text-[128px] leading-none tracking-[-0.04em]" style={{ fontWeight: 200, textShadow: '0 2px 24px rgba(0,0,0,.5)' }}>{count}</p>}
          {!ready && !error && <p className="absolute inset-x-0 top-1/2 text-center text-[14px] text-white/80">카메라를 켜고 있어요…</p>}
          {error && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-8 text-center break-keep">
              <p className="text-[15px]">{error}</p>
              <button type="button" onClick={() => restart()} className={`${btn} bg-white text-[#111111]`}>다시 켜기</button>
            </div>
          )}
          {current && (
            <div aria-live="polite" className="absolute inset-x-3 bottom-3 border-l-2 border-[#111111] bg-white px-4 py-3 text-[#111111] break-keep">
              {!check && <p className="text-[14px]">사진을 확인하고 있어요…</p>}
              {check && check.problems.length === 0 && <p className="text-[14px] font-semibold">잘 찍혔어요</p>}
              {check?.problems.map((p) => <p key={p} className="text-[14px] text-[#D93025]">{p}</p>)}
            </div>
          )}
          <button type="button" onClick={onClose} aria-label="촬영 닫기" className="absolute right-1.5 top-5 flex h-11 w-11 items-center justify-center">
            <X className="h-6 w-6" strokeWidth={1.25} />
          </button>
        </div>
      </div>

      <div className="flex min-h-[112px] w-full max-w-[440px] items-center justify-between gap-3 px-5 py-4" style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}>
        {current ? (
          <div className="flex w-full flex-wrap justify-center gap-2.5">
            <button type="button" onClick={retake} className={`${btn} ${check?.problems.length ? 'bg-white text-[#111111]' : 'border border-white/60'}`}>다시 찍기</button>
            {check?.usable && (
              <button type="button" onClick={keep} className={`${btn} ${check.problems.length ? 'border border-white/60' : 'bg-white text-[#111111]'}`}>
                {check.problems.length ? '그냥 쓰기' : step === STEPS.length - 1 ? '분석하기' : '다음'}
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="w-[92px]">
              {count === null && (
                <button type="button" onClick={() => setTimer(TIMERS[(TIMERS.indexOf(timer) + 1) % TIMERS.length])} className="min-h-[44px] whitespace-nowrap text-left text-[14px]">
                  타이머 <b className="font-semibold">{timer ? `${timer}초` : '끔'}</b>
                </button>
              )}
            </div>
            <button
              type="button"
              aria-label={count === null ? `${STEPS[step].title} 찍기` : '타이머 멈추기'}
              disabled={!ready || !!error}
              onClick={() => { if (count !== null) setCount(null); else if (timer) setCount(timer); else void shoot(); }}
              className="flex h-[72px] w-[72px] items-center justify-center rounded-full border border-white disabled:opacity-40"
            >
              <span className={count === null ? 'h-[60px] w-[60px] rounded-full bg-white' : 'h-6 w-6 bg-white'} />
            </button>
            <div className="flex w-[92px] flex-col items-end">
              {canSwitch && count === null && (
                <button type="button" onClick={() => restart(mirrored ? 'environment' : 'user')} aria-label="앞뒤 카메라 바꾸기" className="flex h-11 w-11 items-center justify-center">
                  <SwitchCamera className="h-6 w-6" strokeWidth={1.5} />
                </button>
              )}
              {step > 0 && count === null && (
                <button type="button" onClick={() => finish(shots)} className="min-h-[44px] whitespace-nowrap text-[14px]">여기까지만</button>
              )}
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

/**
 * 맞춤 선 — 머리끝 · 배꼽 · 발끝은 점선, 화면 한가운데인 배꼽에는 점, 몸이 들어갈 자리는 네 모서리로 표시한다.
 * 9:16 화면(900×1600) 좌표. 좌우가 같은 모양이라 옆모습은 어느 쪽을 보고 서도 된다.
 * 모서리는 오른쪽 위(어깨) · 오른쪽 아래(앞모습은 손, 옆모습은 엉덩이 아래)만 적고 좌우로 뒤집어 그린다.
 */
const CORNERS = {
  front: ['M588 510H632Q660 510 660 538V580', 'M790 1002V1042Q790 1070 762 1070H720'],
  side: ['M588 510H632Q660 510 660 538V580', 'M660 1030V1072Q660 1100 632 1100H588'],
};

function Guides({ kind }: { kind: 'front' | 'side' }) {
  const half = CORNERS[kind].map((d) => <path key={d} d={d} vectorEffect="non-scaling-stroke" />);
  const lines = (
    <>
      {[320, 800, 1520].map((y) => <line key={y} x1="80" x2="820" y1={y} y2={y} strokeDasharray="6 5" vectorEffect="non-scaling-stroke" />)}
      {half}
      <g transform="translate(900 0) scale(-1 1)">{half}</g>
    </>
  );
  return (
    <svg viewBox="0 0 900 1600" aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" fill="none">
      {/* 흰 벽 앞에서도 흰 선이 보이게 화면을 살짝 어둡게 하고 선 밑에 어두운 테를 깐다 */}
      <rect width="900" height="1600" fill="#111111" opacity="0.35" />
      <g stroke="#111111" strokeWidth="3" opacity="0.15">{lines}</g>
      <g stroke="#ffffff" strokeWidth="1" opacity="0.6">{lines}</g>
      <circle cx="450" cy="800" r="10" fill="#ffffff" opacity="0.6" />
    </svg>
  );
}
