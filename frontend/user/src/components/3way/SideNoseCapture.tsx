import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Camera, Check, Lock, SwitchCamera, Upload } from 'lucide-react';
import { motion } from 'motion/react';
import { checkSideFromCanvas, measureSideFromFile, type SideShot } from '@/lib/face-measure/browser';
import { SIDE_YAW_MAX, SIDE_YAW_MIN } from '@/lib/face-measure/form';
import { prepareImageForAnalysis } from '@/utils/image-resize';
import { guideIssue, NO_FACE_TEXT, READY_TEXT, type GuideRange } from './captureGuide';

/**
 * 45도 옆모습 촬영 — 코 높이를 기준표(옆모습 「코끝 돌출 ÷ 코 길이」 0.57)대로 재려고 정면 다음에 한 장 더 찍는다.
 * 완전한 옆모습(90도)은 얼굴 점을 못 찾아서 45도로 찍는다. 찍은 뒤 각도를 재서 30~60도일 때만 쓴다.
 * 이 사진은 측정에만 쓰고 올리지 않는다.
 */
interface SideNoseCaptureProps {
  /** side = null 이면 건너뛰기 (코 높이는 정면 사진으로 추정) */
  onDone: (side: SideShot | null) => void;
  /** 정면 사진 확인 화면으로 돌아가기 */
  onBack: () => void;
  isAnalyzing: boolean;
  analyzeError: string | null;
}

type Facing = 'user' | 'environment';

/** 45도 화면에서 얼굴이 있어야 할 자리 (보이는 칸 기준, 얼굴 점 전체의 너비) */
const SIDE_RANGE: GuideRange = { cx: 0.5, cy: 0.46, tolX: 0.14, tolY: 0.12, minW: 0.3, maxW: 0.7 };
/** 찍은 뒤 다시 재면 1~2도 달라질 수 있어, 찍는 중에는 조금 안쪽일 때만 맞다고 한다 */
const YAW_MARGIN = 2;
const PREPARING_TEXT = '얼굴 인식 준비 중…';

// 색 · 버튼 · 배치는 정면 촬영 화면(FaceAnalysisCapture 의 editorial 배치)과 같은 값이다. 한쪽을 바꾸면 같이 바꾼다.
const CAPTURE_BG = '#F7F7F5';
const btnShape =
  'inline-flex items-center justify-center gap-2 h-[52px] px-6 rounded-lg text-[15px] ' +
  'transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-40';
const btnFill = `${btnShape} font-semibold border border-[#111111] bg-transparent text-[#111111] hover:bg-[#111111] hover:text-white`;
const btnBack = `${btnShape} font-medium border border-[#E5E5E5] bg-white text-[#777777] hover:border-[#111111] hover:text-[#111111]`;
const btnGhost = `${btnShape} font-semibold px-4 bg-transparent text-[#777777] hover:text-[#111111]`;

/**
 * 45도로 돌린 얼굴 안내선 (화면 오른쪽을 봄).
 * 기준 사진 50장의 얼굴 점(3차원)을 평균 내어 45도 돌린 자리에 그렸다 — 눈대중으로 고치면 각도가 어긋난다.
 * 머리 · 목 · 어깨는 얼굴 점이 없어 비율에 맞춰 이어 그린 것이다.
 */
const GUIDE = {
  body: 'M-7.4 126.1 C-6.5 122.8 -4.5 111.0 -2.0 106.1 C0.5 101.2 3.9 99.3 7.7 96.9 C11.5 94.5 17.1 93.5 20.7 91.5 C24.3 89.5 27.5 87.6 29.3 85.0 C31.2 82.5 31.5 79.4 31.8 76.4 C32.0 73.4 31.6 70.2 30.9 67.2 C30.3 64.2 28.6 61.5 27.7 58.6 C26.8 55.6 25.6 52.7 25.3 49.4 C24.9 46.1 24.8 42.1 25.5 38.6 C26.3 35.1 27.6 31.2 29.6 28.3 C31.6 25.5 34.3 23.0 37.4 21.3 C40.5 19.6 44.6 18.4 48.2 18.1 C51.8 17.8 55.8 18.4 59.0 19.4 C62.3 20.4 65.3 22.1 67.7 24.0 C70.0 26.0 71.7 28.7 73.1 31.0 C74.4 33.4 75.3 36.0 75.8 38.1 C76.3 40.1 76.1 41.6 76.0 43.5 C76.0 45.4 75.5 47.5 75.4 49.4 C75.4 51.3 75.6 52.9 75.8 54.8 C75.9 56.7 76.3 58.9 76.3 60.7 C76.3 62.5 76.1 64.0 75.9 65.6 C75.6 67.2 75.1 68.8 74.8 70.5 C74.5 72.1 74.2 73.8 73.9 75.3 C73.5 76.9 73.3 78.4 72.8 79.6 C72.2 80.9 71.6 82.1 70.6 82.9 C69.7 83.6 68.4 84.0 67.0 84.1 C65.6 84.2 63.9 83.9 62.3 83.5 C60.7 83.2 58.2 82.3 57.4 82.1 C57.4 82.9 57.0 85.6 57.7 87.2 C58.3 88.8 58.9 90.4 61.2 91.8 C63.5 93.1 67.4 94.1 71.4 95.3 C75.5 96.5 81.3 97.3 85.5 99.1 C89.6 100.9 93.6 101.6 96.3 106.1 C99.0 110.6 100.8 122.8 101.7 126.1',
  jaw: 'M37.2 61.3 C37.5 62.1 38.0 64.5 38.7 66.1 C39.4 67.8 40.3 69.7 41.4 71.3 C42.4 72.8 43.8 74.2 45.2 75.3 C46.6 76.5 48.1 77.3 49.5 78.2 C50.9 79.0 52.4 79.8 53.7 80.5 C55.0 81.1 56.8 81.8 57.4 82.1',
};

/** live: 찍는 중(흰 선 + 바깥 어둡게) · 시작 전에는 밝은 바탕에 검은 선. matched: 맞으면 정면 타원처럼 선이 굵어진다 */
function SideFaceGuide({ live, matched }: { live: boolean; matched: boolean }) {
  const strokeWidth = matched ? 0.8 : 0.35;
  return (
    <svg
      viewBox="0 0 100 125"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 w-full h-full pointer-events-none"
      fill="none"
      stroke={live ? '#FFFFFF' : '#292625'}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* 사람 바깥은 살짝 어둡게 */}
      {live && <path fillRule="evenodd" fill="rgba(20,18,17,0.38)" stroke="none" d={`M-50 -50H150V175H-50Z ${GUIDE.body}Z`} />}
      {/* 테두리 — 정면 촬영 타원과 같은 흐르는 점선 */}
      <motion.path
        d={`${GUIDE.body} ${GUIDE.jaw}`}
        strokeWidth={strokeWidth}
        strokeLinecap="butt"
        strokeDasharray="1.25 1.25"
        initial={{ strokeDashoffset: 0 }}
        animate={{ strokeDashoffset: -5 }}
        transition={{ duration: 1.4, repeat: Infinity, ease: 'linear' }}
      />
      {/* 눈 위치 · 콧대(코뿌리 → 코끝) */}
      <path d="M41.2 47.8H75.2M68.6 46.5L74.8 59" strokeWidth={strokeWidth} strokeLinecap="butt" strokeDasharray="1.25 1.25" />
    </svg>
  );
}

export function SideNoseCapture({ onDone, onBack, isAnalyzing, analyzeError }: SideNoseCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  /** 정면 촬영처럼 밝은 안내 화면을 먼저 보여 주고, '카메라 켜기'를 눌러야 찍기 시작한다 */
  const [started, setStarted] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [facing, setFacing] = useState<Facing>('user');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [shot, setShot] = useState<SideShot | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  /** 찍는 중 안내글. null = 가이드에 맞음 */
  const [liveIssue, setLiveIssue] = useState<string | null>(PREPARING_TEXT);

  const stop = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const start = async (f: Facing) => {
    stop();
    setVideoReady(false);
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('이 브라우저는 카메라를 지원하지 않아요. 사진 파일을 골라 주세요.');
      return;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: f, width: 1280, height: 720 } });
      // 권한을 묻는 사이에 화면을 떠났으면 바로 끈다
      if (!videoRef.current) { s.getTracks().forEach((t) => t.stop()); return; }
      streamRef.current = s;
      videoRef.current.srcObject = s;
    } catch {
      setCameraError('카메라를 켜지 못했어요. 권한을 허용하거나 사진 파일을 골라 주세요.');
    }
  };

  useEffect(() => {
    if (started && !preview) start(facing);
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, facing, preview]);

  // 찍는 중: 얼굴 자리와 고개 각도를 띄엄띄엄 재서, 맞을 때만 촬영 버튼을 켠다
  useEffect(() => {
    if (!started || preview || cameraError) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    let matched = false;
    const canvas = document.createElement('canvas');
    const tick = async () => {
      const startedAt = performance.now();
      const v = videoRef.current;
      try {
        if (v && v.readyState >= 2 && v.videoWidth > 0 && v.clientWidth > 0) {
          // 화면에 보이는 영역(object-cover)만 잘라서 잰다
          const cover = Math.max(v.clientWidth / v.videoWidth, v.clientHeight / v.videoHeight);
          const w = v.clientWidth / cover, h = v.clientHeight / cover;
          const k = Math.min(1, 480 / h);
          canvas.width = Math.round(w * k);
          canvas.height = Math.round(h * k);
          canvas.getContext('2d', { willReadFrequently: true })
            ?.drawImage(v, (v.videoWidth - w) / 2, (v.videoHeight - h) / 2, w, h, 0, 0, canvas.width, canvas.height);
          const face = await checkSideFromCanvas(canvas);
          if (cancelled) return;
          let issue: string | null = NO_FACE_TEXT;
          if (face) {
            // 셀카는 좌우를 뒤집어 보여 주므로 자리도 뒤집는다
            issue = guideIssue({ ...face, cx: facing === 'user' ? 1 - face.cx : face.cx }, SIDE_RANGE, matched);
            if (!issue && face.yaw !== null) {
              if (face.yaw < SIDE_YAW_MIN + YAW_MARGIN) issue = '고개를 조금 더 돌려 주세요';
              else if (face.yaw > SIDE_YAW_MAX - YAW_MARGIN) issue = '고개를 조금 덜 돌려 주세요';
            }
          }
          matched = issue === null;
          setLiveIssue(issue);
        }
      } catch (e) {
        // 얼굴 인식을 못 불러오면 촬영을 막지 않는다 — 찍은 뒤에 각도를 다시 잰다
        console.warn('[side-check]', e);
        if (!cancelled) setLiveIssue(null);
        return;
      }
      // 느린 기기에서는 간격을 더 벌린다
      if (!cancelled) timer = setTimeout(tick, Math.max(300, (performance.now() - startedAt) * 2));
    };
    timer = setTimeout(tick, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      setLiveIssue(PREPARING_TEXT);
    };
  }, [started, preview, cameraError, facing]);

  /** 사진 한 장의 각도를 재서 쓸 수 있는지 알려준다 */
  const check = async (file: Blob, url: string) => {
    setPreview(url);
    setShot(null);
    setHint(null);
    setChecking(true);
    try {
      const s = await measureSideFromFile(file);
      if (!s) setHint('얼굴을 찾지 못했어요. 얼굴이 크게 나오게 다시 찍어 주세요.');
      else if (s.yaw === null) setHint('각도를 재지 못했어요. 다시 찍어 주세요.');
      else if (s.yaw < SIDE_YAW_MIN) setHint(`지금 ${Math.round(s.yaw)}°예요. 고개를 조금 더 돌려 주세요.`);
      else if (s.yaw > SIDE_YAW_MAX) setHint(`지금 ${Math.round(s.yaw)}°예요. 고개를 조금 덜 돌려 주세요.`);
      else setShot(s);
    } catch {
      setHint('사진을 읽지 못했어요. 다시 찍어 주세요.');
    } finally {
      setChecking(false);
    }
  };

  const capture = () => {
    const v = videoRef.current;
    if (!v || v.readyState < 2 || !v.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    if (facing === 'user') { ctx.translate(c.width, 0); ctx.scale(-1, 1); }
    ctx.drawImage(v, 0, 0);
    stop();
    c.toBlob((b) => { if (b) check(b, c.toDataURL('image/jpeg', 0.9)); }, 'image/jpeg', 0.92);
  };

  const pickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f || !f.type.startsWith('image/')) return;
    stop();
    const { file } = await prepareImageForAnalysis(f);
    check(file, URL.createObjectURL(file));
  };

  const retake = () => { setPreview(null); setShot(null); setHint(null); };

  const mode: 'start' | 'live' | 'check' = preview ? 'check' : started ? 'live' : 'start';
  const head =
    mode === 'start'
      ? { label: 'Side 45°', title: '45도 옆모습 촬영', lead: '몸은 그대로 두고 고개만 45도 돌려 주세요.' }
      : mode === 'live'
      ? { label: 'Side 45° · Live', title: '45도 옆모습도 찍어 주세요', lead: '몸은 그대로 두고 고개만 45도 돌려 주세요. 눈과 코를 점선에 맞추면 촬영 버튼이 켜져요.' }
      : checking
      ? { label: 'Check', title: '각도를 재고 있어요', lead: '잠시만 기다려 주세요.' }
      : shot
      ? { label: 'Check', title: '이 사진으로 분석할까요?', lead: '마음에 들지 않으면 다시 찍을 수 있어요.' }
      : { label: 'Check', title: '다시 찍어 주세요', lead: hint ?? '' };

  const cameraOn = videoReady && !cameraError && liveIssue !== PREPARING_TEXT;
  const faceFound = cameraOn && liveIssue !== NO_FACE_TEXT;
  const matched = cameraOn && !liveIssue;
  type Cell = { title: string; sub?: string; done?: boolean; pending?: boolean };
  const cells: Cell[] =
    mode === 'start'
      ? [
          { title: '고개 45도', sub: '몸은 정면 그대로' },
          { title: '무표정', sub: '입 다물고 편하게' },
          { title: '이마 · 귀', sub: '머리 넘기기' },
          { title: '밝은 곳', sub: '그림자 없이' },
        ]
      : mode === 'live'
      ? [
          { title: '카메라', done: cameraOn, pending: !cameraOn },
          { title: '얼굴 인식', done: faceFound, pending: !faceFound },
          { title: '위치 · 각도', done: matched, pending: !matched },
        ]
      : [
          { title: '사진', done: true },
          { title: shot ? `각도 ${Math.round(shot.yaw as number)}°` : '각도', done: !!shot, pending: !shot },
          { title: '분석 준비', done: !!shot, pending: !shot },
        ];

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <div className="flex-1 pt-20 px-6 pb-8">
        <div className="max-w-3xl mx-auto flex flex-col h-full">
          <motion.div
            key={mode}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-center mb-8"
          >
            <p className="text-xs tracking-[0.2em] text-[#777777] uppercase mb-3">{head.label}</p>
            <h1 className="font-semibold text-[#292625] tracking-[-0.02em] mb-4" style={{ fontSize: 28, lineHeight: 1.3 }}>
              {head.title}
            </h1>
            <div className="w-10 h-px bg-[#4B2928] mx-auto mb-4" />
            <p className="text-[13px] text-[#555555] leading-[170%] break-keep">{head.lead}</p>
          </motion.div>

          <div className="w-full max-w-lg mx-auto">
            <div className="relative w-full aspect-[4/5] overflow-hidden" style={{ background: CAPTURE_BG }}>
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt="45도 옆모습" className="absolute inset-0 w-full h-full object-cover" />
              ) : mode === 'start' ? (
                <SideFaceGuide live={false} matched={false} />
              ) : cameraError ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
                  <Camera className="w-10 h-10 text-[#999999] mb-3" strokeWidth={1} />
                  <p className="text-[14px] font-semibold text-[#292625] mb-2">카메라를 시작할 수 없어요</p>
                  <p className="text-[12px] text-[#777777] leading-relaxed mb-4">{cameraError}</p>
                  <button onClick={() => start(facing)} className={btnFill}>다시 시도</button>
                </div>
              ) : (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    onLoadedData={() => setVideoReady(true)}
                    className="absolute inset-0 w-full h-full object-cover"
                    style={{ transform: facing === 'user' ? 'scaleX(-1)' : undefined }}
                  />
                  {videoReady ? (
                    <>
                      <SideFaceGuide live matched={matched} />
                      <motion.div
                        className="absolute left-[10%] right-[10%] h-px pointer-events-none"
                        style={{ background: 'linear-gradient(90deg,transparent,rgba(255,255,255,.95),transparent)', boxShadow: '0 0 12px rgba(255,255,255,.8)' }}
                        initial={{ top: '14%' }}
                        animate={{ top: ['14%', '78%', '14%'] }}
                        transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                      />
                    </>
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center" style={{ background: CAPTURE_BG }}>
                      <Camera className="w-12 h-12 text-[#999999] animate-pulse" strokeWidth={1} />
                    </div>
                  )}
                  <button
                    onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))}
                    className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/55 flex items-center justify-center"
                    aria-label={facing === 'user' ? '후면 카메라로 전환' : '전면 카메라로 전환'}
                  >
                    <SwitchCamera className="w-4 h-4 text-white" strokeWidth={2} />
                  </button>
                </>
              )}

              {/* 모서리 표시 */}
              <span className="absolute left-2.5 top-2.5 w-5 h-5 border-l-2 border-t-2 border-[#292625] pointer-events-none" />
              <span className="absolute right-2.5 bottom-2.5 w-5 h-5 border-r-2 border-b-2 border-[#292625] pointer-events-none" />

              {(mode === 'check' || (mode === 'live' && videoReady && !cameraError)) && (
                <div
                  role="status"
                  className="absolute top-4 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full border border-white bg-transparent flex items-center gap-2 whitespace-nowrap"
                  style={{ textShadow: '0 1px 3px rgba(0,0,0,.35)' }}
                >
                  <span className={`w-2 h-2 rounded-full ${(mode === 'live' ? matched : shot) ? 'bg-white animate-pulse' : 'border border-white'}`} />
                  <span className="text-[12px] font-medium text-white">
                    {mode === 'live' ? (liveIssue ?? READY_TEXT) : checking ? '각도를 재는 중…' : shot ? '각도가 좋아요' : '다시 찍어 주세요'}
                  </span>
                </div>
              )}
            </div>

            {/* 체크 줄 */}
            <ul
              className="grid border-t-2 border-[#292625] mt-5"
              style={{ gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))` }}
            >
              {cells.map((c, i) => (
                <li key={`${mode}-${i}`} className="px-1 pt-3 pb-1 text-center border-r last:border-r-0 border-[#E6E3DE]">
                  <p className="text-[11px] tracking-[0.14em] text-[#777777]">{String(i + 1).padStart(2, '0')}</p>
                  <p className={`mt-1 text-[14px] font-semibold inline-flex items-center gap-1 ${c.pending ? 'text-[#B3AEA8]' : 'text-[#292625]'}`}>
                    {c.done && <Check className="w-3.5 h-3.5" strokeWidth={2.4} />}
                    {c.title}
                  </p>
                  {c.sub && <p className="text-[11px] text-[#777777] mt-0.5">{c.sub}</p>}
                </li>
              ))}
            </ul>
          </div>

          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={pickFile} />

          <div className="mt-10">
            {analyzeError && <p className="text-[12px] text-[#9A3B3B] text-center mb-3">{analyzeError}</p>}

            {mode === 'start' ? (
              <div className="flex gap-3">
                <button onClick={onBack} disabled={isAnalyzing} className={`flex-1 ${btnBack}`}>이전</button>
                <button onClick={() => setStarted(true)} disabled={isAnalyzing} className={`flex-1 ${btnFill}`}>
                  카메라 켜기 <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>
            ) : mode === 'live' ? (
              <div className="flex items-center justify-between">
                <button onClick={() => { setStarted(false); setCameraError(null); }} disabled={isAnalyzing} className={`w-32 justify-start ${btnGhost}`}>이전</button>
                <button
                  onClick={capture}
                  disabled={!videoReady || !!cameraError || !!liveIssue || isAnalyzing}
                  aria-label="촬영하기"
                  className="shrink-0 rounded-full border-2 border-[#111111] flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed"
                  style={{ width: 76, height: 76 }}
                >
                  <span className="block rounded-full bg-[#111111]" style={{ width: 62, height: 62 }} />
                </button>
                <button onClick={() => fileRef.current?.click()} disabled={isAnalyzing} className={`w-32 justify-end whitespace-nowrap ${btnGhost}`}>
                  <Upload className="w-4 h-4" strokeWidth={1.8} /> 파일 선택
                </button>
              </div>
            ) : (
              <div className="flex gap-3">
                <button onClick={retake} disabled={isAnalyzing} className={`flex-1 ${btnBack}`}>다시 찍기</button>
                <button onClick={() => shot && onDone(shot)} disabled={!shot || isAnalyzing} className={`flex-1 ${btnFill}`}>
                  {isAnalyzing ? '분석 중…' : (<>이 사진으로 분석 <ArrowRight className="w-4 h-4" strokeWidth={1.5} /></>)}
                </button>
              </div>
            )}

            <div className="flex items-center justify-center gap-2 mt-3">
              {mode === 'start' && (
                <button onClick={() => fileRef.current?.click()} disabled={isAnalyzing} className={btnGhost}>
                  <Upload className="w-4 h-4" strokeWidth={1.8} /> 사진 파일에서 고르기
                </button>
              )}
              <button onClick={() => onDone(null)} disabled={isAnalyzing} className={btnGhost}>옆모습 건너뛰기</button>
            </div>

            <p className="flex items-center justify-center gap-1.5 text-[12px] text-[#777777] mt-5">
              <Lock className="w-3 h-3" strokeWidth={1.5} />
              이 사진은 측정에만 쓰고 저장하지 않습니다.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
