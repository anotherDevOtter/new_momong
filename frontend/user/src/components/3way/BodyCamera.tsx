'use client';

/**
 * 체형 촬영 카메라 — 사람 윤곽선에 맞춰 정면 · 옆모습 · 반대쪽 옆모습을 차례로 찍는다.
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
import { scanSide, type Facing } from '@/lib/body-measure/sideMeasure';

const STEPS = [
  { title: '정면', guide: '선에 맞춰 서고, 팔은 살짝 떼 주세요' },
  { title: '옆모습', guide: '그림처럼 옆으로 돌아 주세요' },
  { title: '반대쪽 옆모습', guide: '반대쪽으로 돌아 주세요' },
] as const;

const TIMERS = [0, 3, 10] as const;
/** 분석에 쓰는 사진의 긴 변 — poseMeasure 의 MAX_SIDE 와 같다 */
const SHOT_H = 1280;
const SHOT_W = 720;

interface Shot { canvas: HTMLCanvasElement; url: string; facing?: Facing }
/** problems 가 비면 잘 찍힌 것. usable 이 false 면 사람을 못 찾아 쓸 수 없다 */
interface Check { problems: string[]; usable: boolean; facing?: Facing }

/** 아이폰은 버튼을 누른 순간에만 기울기 센서 허락을 물을 수 있어, 카메라를 여는 버튼에서 부른다 */
export function askMotionPermission() {
  if (typeof DeviceMotionEvent === 'undefined') return;
  const e = DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> };
  e.requestPermission?.().catch(() => {});
}

async function checkShot(step: number, canvas: HTMLCanvasElement, heightCm: number, before?: Facing): Promise<Check> {
  const none = { problems: ['사람을 찾지 못했어요. 머리부터 발끝까지 나오게 다시 찍어 주세요'], usable: false };
  if (step === 0) {
    const m = await measureBody(canvas, heightCm);
    return m ? { problems: m.warnings, usable: true } : none;
  }
  const s = await scanSide(canvas);
  if (!s) return none;
  const problems: string[] = [];
  if (s.top <= 1) problems.push('머리가 잘렸어요. 머리 위로 여백을 두고 찍어 주세요');
  if (s.bottom >= s.height - 2) problems.push('발이 잘렸어요. 발 아래로 여백을 두고 찍어 주세요');
  if (before && s.facing === before) problems.push('아까와 같은 쪽이에요. 반대쪽으로 돌아서 찍어 주세요');
  return { problems, usable: true, facing: s.facing };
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
  /** 찍은 순서대로 — 첫 장이 정면, 나머지는 옆모습 */
  onDone: (front: HTMLCanvasElement, sides: HTMLCanvasElement[]) => void;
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
      setCheck(await checkShot(step, c, heightCm, shots[1]?.facing));
    } catch (e) {
      console.error(e);
      setCheck({ problems: ['사진을 확인하지 못했어요. 다시 찍어 주세요'], usable: false });
    }
  }, [step, heightCm, shots]);

  useEffect(() => {
    if (count === null) return;
    const id = setTimeout(() => {
      if (count > 1) setCount(count - 1);
      else { setCount(null); void shoot(); }
    }, 1000);
    return () => clearTimeout(id);
  }, [count, shoot]);

  const retake = () => { setCurrent(null); setCheck(null); };
  const finish = (all: Shot[]) => onDone(all[0].canvas, all.slice(1).map((s) => s.canvas));
  const keep = () => {
    if (!current || !check) return;
    const all = [...shots, { ...current, facing: check.facing }];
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
  // 두 번째 옆모습 그림은 실제로 찍힌 쪽의 반대를 보여 준다
  const outline = step === 0 ? 'front' : step === 1 ? 'left' : shots[1]?.facing === 'left' ? 'right' : 'left';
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
          {!current && !error && <Outline kind={outline} mirrored={mirrored} />}

          <div className="absolute inset-x-0 top-0 text-center break-keep">
            <div className="bg-[#111111]/75 px-12 pb-3 pt-2.5">
              <p className="text-[11px] tracking-[0.14em] text-white/80">{String(step + 1).padStart(2, '0')} / {String(STEPS.length).padStart(2, '0')}</p>
              <p className="mt-0.5 text-[17px] font-semibold tracking-[-0.01em]">{STEPS[step].title}</p>
              {!current && <p className="mt-0.5 text-[13px] text-white/85">{STEPS[step].guide}</p>}
            </div>
            <div aria-hidden="true" className="grid grid-cols-3 gap-px bg-[#111111]/75">
              {STEPS.map((x, i) => <span key={x.title} className={`h-[3px] ${i <= step ? 'bg-white' : 'bg-white/30'}`} />)}
            </div>
            {!current && !error && tilt && (
              <p aria-live="polite" className={`mx-auto mt-1.5 w-fit max-w-[96%] rounded px-3 py-1 text-[12px] font-medium ${level ? 'bg-white text-[#111111]' : 'bg-[#D93025] text-white'}`}>{tiltText}</p>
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
        </div>
        <button type="button" onClick={onClose} aria-label="촬영 닫기" className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#111111]/70">
          <X className="h-5 w-5" strokeWidth={2} />
        </button>
      </div>

      <div className="flex min-h-[112px] w-full max-w-[500px] items-center justify-between gap-3 px-5 py-4" style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}>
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
                <button type="button" onClick={() => setTimer(TIMERS[(TIMERS.indexOf(timer) + 1) % TIMERS.length])} className="min-h-[44px] text-left text-[13px] leading-snug">
                  타이머<br /><b className="text-[15px]">{timer ? `${timer}초` : '끔'}</b>
                </button>
              )}
            </div>
            <button
              type="button"
              aria-label={count === null ? `${STEPS[step].title} 찍기` : '타이머 멈추기'}
              disabled={!ready || !!error}
              onClick={() => { if (count !== null) setCount(null); else if (timer) setCount(timer); else void shoot(); }}
              className="flex h-[72px] w-[72px] items-center justify-center rounded-full border-2 border-white disabled:opacity-40"
            >
              <span className={count === null ? 'h-[58px] w-[58px] rounded-full bg-white' : 'h-6 w-6 bg-white'} />
            </button>
            <div className="flex w-[92px] flex-col items-end">
              {canSwitch && count === null && (
                <button type="button" onClick={() => restart(mirrored ? 'environment' : 'user')} aria-label="앞뒤 카메라 바꾸기" className="flex h-11 w-11 items-center justify-center">
                  <SwitchCamera className="h-6 w-6" strokeWidth={1.5} />
                </button>
              )}
              {step > 0 && count === null && (
                <button type="button" onClick={() => finish(shots)} className="min-h-[44px] whitespace-nowrap text-[13px] underline underline-offset-4">여기까지만</button>
              )}
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

const mirror = (d: string) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${200 - Number(x)} ${y}`);
/** 실제 고객이 맞추기 쉽게 넉넉한 체형으로 그렸다 — 꼭 맞출 것은 머리끝 · 배꼽 · 발끝 높이다 */
const LEG = 'M100 262 L152.5 246 C156.8 300 141.2 345 134.1 384 C141.2 415 132.7 450 121.3 484 C125.6 490 134.1 496 131.2 500 C122.7 503 109.9 502 107.1 500 L105.7 484 C104.3 450 100 415 107.1 384 C105.7 345 101.4 310 100 262 Z';
const ARM = 'M130.4 97 C149.8 97 158.2 106 161.1 118 C169.6 150 182.4 186 189.5 220 L199.4 246 C203.7 258 196.6 266 190.9 264 C183.8 262 182.4 256 180.9 246 L175.3 222 C162.5 192 148.3 160 138.3 128 Z';
const FRONT = [
  LEG, mirror(LEG), ARM, mirror(ARM),
  'M91 62 L109 62 L111 84 C117 91 132 93 143.6 99 L139.8 130 L60.2 130 L56.4 99 C68 93 83 91 89 84 Z',
  'M71.6 100 L128.4 100 L137.7 98 C145.4 112 142.6 134 138.3 148 C134.1 166 132.7 178 134.1 190 C136.9 210 146.9 226 152.5 246 L152.5 266 L47.5 266 L47.5 246 C53.1 226 63.1 210 65.9 190 C67.3 178 65.9 166 61.7 148 C57.4 134 54.6 112 62.3 98 Z',
  'M100 10 C117 10 124 28 122 42 C121 58 111.8 72 100 72 C88.2 72 79 58 78 42 C76 28 83 10 100 10 Z',
];
/** 오른쪽을 보는 옆모습 */
const SIDE = [
  'M96 62 C89.2 78 91 86 83.3 96 C70.7 112 73.2 140 82.9 168 C86.6 180 85.4 190 80.5 204 C70.7 222 65.8 240 70.7 258 C73.2 274 80.5 285 80.5 300 C80.5 330 85.4 355 86.6 384 C75.6 408 78 440 87.8 480 C85.4 490 82.9 496 85.4 500 C100 503 126.8 503 139 500 C136.6 493 122 490 111 482 C109.8 450 114.6 420 111 390 C118.3 372 122 330 122 290 C124.4 262 122 240 119.5 222 C115.9 204 114.6 190 117.1 174 C129.3 160 131.7 142 122 128 C117.1 116 114.6 100 113.9 90 L112 66 Z',
  'M100 10 C116 10 124 24 124 36 C125 42 130 46 129 49 C128 51 125 50 125 53 C125 62 122.4 69 113.3 69 C104.1 70 88 66 82 48 C76 30 84 10 100 10 Z',
];

/** 9:16 화면(900×1600)에 배꼽(그림의 y=206)이 정확히 가운데 오도록 놓은 윤곽선 */
function Outline({ kind, mirrored }: { kind: 'front' | Facing; mirrored: boolean }) {
  const S = 2.45, top = 800 - 206 * S;
  const paths = kind === 'front' ? FRONT : SIDE;
  // 앞 카메라는 화면이 거울처럼 뒤집혀 보이므로 옆모습 그림도 뒤집는다
  const flip = kind !== 'front' && (kind === 'left') !== mirrored;
  const body = <g transform={`translate(${450 - 100 * S} ${top}) scale(${S})${flip ? ' translate(200 0) scale(-1 1)' : ''}`}>{paths.map((d) => <path key={d} d={d} />)}</g>;
  const head = top + 10 * S, foot = top + 500 * S;
  return (
    <svg viewBox="0 0 900 1600" aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full">
      {/* 흰 벽 앞에서도 보이게 어두운 테두리를 먼저 깔고 흰 선을 얹는다 */}
      {[{ id: 'body-camera-shade', width: 7, color: '#111111', opacity: 0.55 }, { id: 'body-camera-line', width: 3.4, color: '#ffffff', opacity: 1 }].map((o) => (
        <g key={o.id}>
          <mask id={o.id} maskUnits="userSpaceOnUse" x="0" y="0" width="900" height="1600">
            <g fill="#ffffff" stroke="#ffffff" strokeWidth={o.width} strokeLinejoin="round">{body}</g>
            <g fill="#000000">{body}</g>
          </mask>
          <rect width="900" height="1600" fill={o.color} opacity={o.opacity} mask={`url(#${o.id})`} />
        </g>
      ))}
      {[head, foot].map((y) => (
        <g key={y} strokeDasharray="18 14">
          <line x1="40" x2="860" y1={y} y2={y} stroke="#111111" strokeWidth="9" opacity="0.45" />
          <line x1="40" x2="860" y1={y} y2={y} stroke="#ffffff" strokeWidth="4" />
        </g>
      ))}
      <line x1="0" x2="900" y1="800" y2="800" stroke="#111111" strokeWidth="15" opacity="0.6" />
      <line x1="0" x2="900" y1="800" y2="800" stroke="#ffffff" strokeWidth="7" />
      {([['머리끝', head, '#111111', '#ffffff'], ['배꼽', 800, '#ffffff', '#111111'], ['발끝', foot, '#111111', '#ffffff']] as const).map(([label, y, color, ink]) => (
        <g key={label}>
          <rect x="24" y={y - 26} width={label.length * 36 + 32} height="52" fill={color} stroke="#111111" strokeWidth="2" />
          <text x={40 + label.length * 18} y={y + 12} fontSize="34" fontWeight="600" fill={ink} textAnchor="middle">{label}</text>
        </g>
      ))}
    </svg>
  );
}
