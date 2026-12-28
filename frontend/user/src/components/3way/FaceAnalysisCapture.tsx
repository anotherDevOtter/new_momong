import { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Camera, Eye, Sun, Minus, Circle, Lock, MoveLeft, SwitchCamera, Upload, X, Check, ArrowRight } from 'lucide-react';
import { NavigationButtons } from './NavigationButtons';
import { useFaceDetector, isFaceInsideOval, type FaceDelegate } from './useFaceDetector';
import {
  dataUrlToFile,
  AnalyzeResponse,
} from '@/utils/face-analysis-api';
import { prepareImageForAnalysis } from '@/utils/image-resize';
import { analyzeFaceFile } from './analyzeFaceFile';
import { checkFrontFromCanvas, checkFrontFromUrl, type SideShot } from '@/lib/face-measure/browser';
import { HEAD_UP_MAX } from '@/lib/face-measure/form';
import { SideNoseCapture } from './SideNoseCapture';
import { CapeDim, CapeLines } from './CapeGuide';
import { guideIssue, NO_FACE_TEXT, READY_TEXT, SteadyIssue, type GuideRange } from './captureGuide';

/** 촬영 영역 배경 — 기존 회색(#F6F6F4) 대신 밝은 단색 (2026-09-06) */
const CAPTURE_BG = '#F7F7F5';

interface FaceAnalysisCaptureProps {
  onBack: () => void;
  onNext?: (result: AnalyzeResponse, faceImageUrl: string) => void;
  /** 사진만 받는다 (퍼스널컬러용) — 주면 얼굴 측정·업로드·저장 없이 찍은 사진만 넘기고 끝난다 */
  onPhoto?: (file: File, side?: SideShot | null) => void;
  /** 앞 단계(퍼스널컬러)에서 이미 찍은 정면 사진 — 주면 다시 찍지 않고 열자마자 이 사진으로 분석한다 (45도 사진도 묻지 않는다) */
  initialPhoto?: File | null;
  /** initialPhoto 와 함께 찍어 둔 45도 사진 (없으면 정면만 잰다) */
  initialSide?: SideShot | null;
  /**
   * 화면 배치. 'classic' 은 기존 3WAY 화면 그대로, 'editorial' 은 1WAY 신규 코스용
   * (가운데 정렬 · 큰 사진 · 사진 아래 체크 줄 · 다른 신규 화면과 같은 폭과 버튼). 촬영·분석 동작은 같다.
   */
  layout?: 'classic' | 'editorial';
  /** 고객 성별 ('male' · '남자' · 'female' · '여자') — 눈썹 방향만 남녀 기준이 달라 측정에 넘긴다 */
  gender?: string;
  /**
   * 정면 다음에 45도 옆모습을 한 장 더 찍을지 (코 높이를 옆에서 잰다). 건너뛸 수 있다.
   * 기본: classic 화면만 켠다. 새 3WAY 코스(editorial · new3)는 상담 화면이 켜서 넘긴다.
   */
  askSide?: boolean;
  /** 이 사진으로 퍼스널컬러도 분석할지 — 목선·어깨선을 보여 주고 케이프가 담기는 거리에서 찍게 한다 */
  capeGuide?: boolean;
}

type CameraFacing = 'user' | 'environment';

const OVAL_RATIO = { cx: 0.5, cy: 0.44, rx: 0.3, ry: 0.32 };

/** 케이프 가이드일 때 — 얼굴이 타원의 이만큼만 되어도 찍을 수 있다 (기본 0.4) */
const CAPE_MIN_FACE = 0.22;
/** 찍는 중 얼굴이 이 안에 있어야 촬영 버튼이 켜진다 (화면에 보이는 칸 기준). 케이프는 얼굴 너비가 0.6 을 넘으면 어깨가 잘린다 */
const LIVE_RANGE: GuideRange = { cx: OVAL_RATIO.cx, cy: 0.47, tolX: 0.08, tolY: 0.08, minW: 0.48, maxW: 0.72 };
const CAPE_RANGE: GuideRange = { ...LIVE_RANGE, minW: 0.4, maxW: 0.6 };
/** 정면에서 이 각도(도)보다 옆으로 돌리면 다시 앞을 보게 한다 */
const FRONT_TURN_MAX = 18;
/** 위쪽 안내 자리에 띄우는 글 */
const CAPE_TEXT = '흰 케이프가 어깨까지 보이게 해 주세요';
const CAPE_CUT_TEXT = '조금 더 멀리서, 어깨까지 보이게';

// 검출된 얼굴 박스를 중심으로 4:5 portrait 영역 자동 크롭. 헤어/이마 여유 위해 얼굴 중심을 세로 45% 지점에.
async function cropAroundFace(
  img: HTMLImageElement,
  faceBox: { originX: number; originY: number; width: number; height: number },
  options: { padding?: number; aspectRatio?: number } = {},
): Promise<File> {
  const padding = options.padding ?? 2.5;
  const aspectRatio = options.aspectRatio ?? 4 / 5; // W/H. <1 → portrait.
  const fx = faceBox.originX + faceBox.width / 2;
  const fy = faceBox.originY + faceBox.height / 2;
  const faceLong = Math.max(faceBox.width, faceBox.height);
  const baseDim = faceLong * padding;
  let cropH = baseDim;
  let cropW = baseDim * aspectRatio;
  if (aspectRatio >= 1) { cropW = baseDim; cropH = baseDim / aspectRatio; }
  let cropX = fx - cropW / 2;
  let cropY = fy - cropH * 0.45;
  if (cropW > img.naturalWidth) { cropW = img.naturalWidth; cropX = 0; }
  if (cropH > img.naturalHeight) { cropH = img.naturalHeight; cropY = 0; }
  cropX = Math.max(0, Math.min(cropX, img.naturalWidth - cropW));
  cropY = Math.max(0, Math.min(cropY, img.naturalHeight - cropH));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(cropW);
  canvas.height = Math.round(cropH);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas context');
  ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => blob ? resolve(new File([blob], 'face-crop.jpg', { type: 'image/jpeg' })) : reject(new Error('toBlob 실패')),
      'image/jpeg',
      0.92,
    );
  });
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/**
 * 분석 실패 메시지를 사람이 읽을 수 있게 바꾼다.
 * 파이썬/OpenCV 원문이 화면에 그대로 뜨던 문제(2026-09-02) 때문에 넣었다.
 */
function friendlyAnalyzeError(raw: string): string {
  const m = raw.toLowerCase();
  if (m.includes('detectmultiscale') || m.includes('!empty()') || m.includes('cascade')) {
    return '얼굴 분석 서버에 문제가 있어 분석하지 못했습니다. 잠시 후 다시 시도하거나 담당자에게 알려주세요.';
  }
  // 브라우저 측정 모델(MediaPipe wasm · 모델 파일)을 못 불러온 경우
  if (m.includes('wasm') || m.includes('.task') || m.includes('facelandmarker') || m.includes('emscripten')) {
    return '얼굴 측정 모델을 불러오지 못했습니다. 인터넷 연결을 확인하고 다시 시도해주세요.';
  }
  if (m.includes('얼굴을 감지') || m.includes('no face') || m.includes('face not')) {
    return '사진에서 얼굴을 찾지 못했습니다. 정면으로, 얼굴이 화면에 크게 담기도록 다시 촬영해주세요.';
  }
  if (m.includes('timeout') || m.includes('timed out') || m.includes('network') || m.includes('fetch')) {
    return '분석 서버에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해주세요.';
  }
  if (m.includes('413') || m.includes('too large')) {
    return '사진 용량이 너무 큽니다. 다시 촬영해주세요.';
  }
  return '분석에 실패했습니다. 다시 시도해주세요. 계속되면 담당자에게 알려주세요.';
}

/** 촬영 화면은 object-cover + scale(1.5) 로 보인다. <video> 의 transform 과 같은 값이어야 한다 */
const VIDEO_CSS_ZOOM = 1.5;

/** 화면에 실제로 보이는 영상 영역 (영상 원본 좌표) */
function visibleVideoRect(video: HTMLVideoElement, preview: HTMLElement | null) {
  const displayW = preview?.clientWidth || video.videoWidth;
  const displayH = preview?.clientHeight || video.videoHeight;
  const coverScale = Math.max(displayW / video.videoWidth, displayH / video.videoHeight);
  const w = displayW / coverScale / VIDEO_CSS_ZOOM;
  const h = displayH / coverScale / VIDEO_CSS_ZOOM;
  return { x: (video.videoWidth - w) / 2, y: (video.videoHeight - h) / 2, w, h };
}

/** 촬영 안내가 필요한 상태. 둘 다면 고개부터 알려준다 (한 번에 하나씩) */
type FrontIssue = 'turned' | 'headUp' | 'forehead';

/** 촬영 중 안내 글. 위쪽 상태 알림 자리에 같은 모양으로 띄운다. 고개는 맞을 때까지 촬영을 막고, 이마는 알려만 준다 (못 올리는 고객도 있다) */
const LIVE_ISSUE_TEXT: Record<FrontIssue, string> = {
  turned: '고개를 정면으로 돌려 주세요',
  headUp: '턱을 살짝 내려 주세요',
  forehead: '앞머리를 올려 이마를 보여 주세요',
};

/** 파일로 올린 사진의 안내. 막지는 않고 알려만 준다 — 그대로 분석할 수도 있다 */
function FrontNotice({ issue }: { issue: FrontIssue }) {
  return (
    <div role="status" className="border border-[#292625] px-4 py-3 mb-4 text-center">
      <p className="text-[14px] font-semibold text-[#292625]">
        {issue === 'headUp' ? '고개가 조금 들려 있어요' : '이마가 가려져 있어요'}
      </p>
      <p className="text-[12px] text-[#555555] leading-relaxed mt-1">
        {issue === 'headUp'
          ? '턱을 살짝 내리고 눈높이에서 찍으면 더 정확해요.'
          : '앞머리를 올리고 이마가 보이게 찍으면 더 정확해요.'}
      </p>
    </div>
  );
}

export function FaceAnalysisCapture({ onBack, onNext, onPhoto, initialPhoto, initialSide, layout = 'classic', gender, askSide = layout === 'classic', capeGuide = false }: FaceAnalysisCaptureProps) {
  // 정면 사진을 고른 뒤 45도 옆모습 단계로 넘어가면 여기에 정면 파일을 맡겨 둔다
  const [frontFile, setFrontFile] = useState<File | null>(null);
  const [cameraStarted, setCameraStarted] = useState(false);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [cameraErrorMessage, setCameraErrorMessage] = useState<string>('');
  const [faceInOval, setFaceInOval] = useState(false);
  // 화면에 얼굴이 하나라도 잡혔는지 (editorial 체크 줄의 "얼굴 인식" 칸)
  const [faceFound, setFaceFound] = useState(false);
  const [detectionHint, setDetectionHint] = useState<string>('얼굴을 원 안에 맞춰주세요');
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [imageSource, setImageSource] = useState<'upload' | 'camera' | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(!!initialPhoto);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  // 업로드 시 원본 파일 (camera 일 땐 null — dataURL 변환해서 사용)
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const uploadedImgRef = useRef<HTMLImageElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  // 전면(셀카)·후면 카메라. 검출 루프가 최신 값을 읽도록 ref 도 같이 둔다.
  const [facing, setFacing] = useState<CameraFacing>('user');
  const facingRef = useRef<CameraFacing>('user');
  const [canSwitchCamera, setCanSwitchCamera] = useState(false);
  // 전환을 연달아 누르면 늦게 끝난 요청의 스트림이 남는다 — 마지막 요청만 살린다
  const cameraRequestRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const rafRef = useRef<number | null>(null);
  // 업로드된 새 파일에 대해 한 번만 얼굴 자동 크롭 수행
  const pendingCropRef = useRef(false);
  // 업로드 이미지를 사용자가 직접 드래그/줌으로 위치 조정 (auto crop 실패 시 fallback)
  const [imgTransform, setImgTransform] = useState({ tx: 0, ty: 0, scale: 1 });
  const dragRef = useRef<{ startX: number; startY: number; startTx: number; startTy: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // ── 진단 모드 (?debug=1) ─────────────────────────────────────────
  // 안드로이드 크롬에서 미리보기가 반전돼 보이지 않고 얼굴을 못 찾는다는 보고 (2026-10-23).
  // 실기기에서 검출 방식(GPU/CPU)과 미리보기 반전을 바꿔 보며 원인을 가리려고 둔다.
  // 이 화면은 페이지가 불러온 뒤 클라이언트에서만 그려지므로 주소를 바로 읽어도 된다.
  // 켜는 방법: /3way?debug=1 로 들어오기, 또는 이 화면 제목을 5번 연속 누르기.
  // QR 로 열면 별도 탭이 되는 경우가 있어 탭과 무관한 localStorage 에 둔다.
  const [debug, setDebug] = useState(() => {
    if (typeof window === 'undefined') return false;
    if (new URLSearchParams(window.location.search).get('debug') === '1') return true;
    try { return localStorage.getItem('momong_debug') === '1'; } catch { return false; }
  });
  const titleTapsRef = useRef<number[]>([]);
  const handleTitleTap = () => {
    const now = Date.now();
    titleTapsRef.current = [...titleTapsRef.current.filter((t) => now - t < 2000), now];
    if (titleTapsRef.current.length < 5) return;
    titleTapsRef.current = [];
    setDebug((on) => {
      try {
        if (on) localStorage.removeItem('momong_debug');
        else localStorage.setItem('momong_debug', '1');
      } catch { /* 저장 불가면 이 화면에서만 켠다 */ }
      return !on;
    });
  };
  const [delegate, setDelegate] = useState<FaceDelegate>('CPU');   // 기본 CPU — useFaceDetector 참고
  const [mirrorPreview, setMirrorPreview] = useState(true);
  const statsRef = useRef({ frames: 0, withFace: 0, lastFaces: 0, lastError: '' });
  const [debugInfo, setDebugInfo] = useState('');
  const faceDetector = useFaceDetector(delegate);

  // 촬영 중 고개 들림 · 이마 가림 — 보이는 화면을 작게 줄여 띄엄띄엄 잰다 (매 프레임 재면 휴대폰이 버벅인다)
  const [liveIssue, setLiveIssue] = useState<FrontIssue | null>(null);
  // 찍는 중: 위치와 고개가 가이드에 맞을 때만 촬영 버튼이 켜진다
  const captureReady = faceInOval && liveIssue !== 'turned' && liveIssue !== 'headUp';
  const steadyRef = useRef(new SteadyIssue());
  const faceSpotRef = useRef('');
  const isLive = cameraStarted && isCameraReady && !cameraError && !previewImage;
  useEffect(() => {
    if (!isLive) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    let coveredRun = 0;   // 이마 가림이 같은 결과로 이어진 횟수 (양수 = 가림, 음수 = 보임)
    let covered = false;
    const canvas = document.createElement('canvas');
    const tick = async () => {
      const startedAt = performance.now();
      const video = videoRef.current;
      try {
        if (video && video.readyState >= 2 && video.videoWidth > 0) {
          const r = visibleVideoRect(video, previewRef.current);
          const k = Math.min(1, 480 / r.h);
          canvas.width = Math.round(r.w * k);
          canvas.height = Math.round(r.h * k);
          canvas.getContext('2d', { willReadFrequently: true })?.drawImage(video, r.x, r.y, r.w, r.h, 0, 0, canvas.width, canvas.height);
          const front = await checkFrontFromCanvas(canvas);
          if (cancelled) return;
          const angle = front?.headUp ?? null;
          // 손이나 머리카락이 스칠 때 글이 깜빡이지 않게, 두 번 이어서 같은 결과일 때만 바꾼다
          coveredRun = front?.foreheadCovered ? Math.max(1, coveredRun + 1) : Math.min(-1, coveredRun - 1);
          if (Math.abs(coveredRun) >= 2) covered = coveredRun > 0;
          // 경계에서 글이 깜빡이지 않게, 뜬 뒤에는 2도 더 내려야 지운다
          setLiveIssue((prev) => {
            if (front?.turned != null && front.turned > (prev === 'turned' ? FRONT_TURN_MAX - 3 : FRONT_TURN_MAX)) return 'turned';
            if (angle !== null && angle > (prev === 'headUp' ? HEAD_UP_MAX - 2 : HEAD_UP_MAX)) return 'headUp';
            return covered ? 'forehead' : null;
          });
        }
      } catch (e) {
        // 안내용이라 실패해도 촬영은 그대로 진행한다
        console.warn('[front-check]', e);
        return;
      }
      // 느린 기기에서는 간격을 더 벌린다
      if (!cancelled) timer = setTimeout(tick, Math.max(500, (performance.now() - startedAt) * 3));
    };
    timer = setTimeout(tick, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      setLiveIssue(null);
    };
  }, [isLive, facing]);

  // 파일로 올린 사진은 촬영 화면이 없으므로 고른 뒤에 고개 들림 · 이마 가림을 확인한다. 어느 사진의 결과인지 같이 두어 사진이 바뀌면 저절로 무효가 된다.
  const [uploadCheck, setUploadCheck] = useState<{ src: string; issue: FrontIssue | null } | null>(null);
  const uploadIssue = previewImage && uploadCheck?.src === previewImage ? uploadCheck.issue : null;
  useEffect(() => {
    if (!previewImage || imageSource !== 'upload') return;
    let cancelled = false;
    // 업로드 사진은 곧바로 자동 크롭본으로 바뀌므로 잠깐 기다렸다가 마지막 사진만 잰다
    const timer = setTimeout(async () => {
      try {
        const front = await checkFrontFromUrl(previewImage);
        const up = front?.headUp != null && front.headUp > HEAD_UP_MAX;
        if (!cancelled) setUploadCheck({ src: previewImage, issue: up ? 'headUp' : front?.foreheadCovered ? 'forehead' : null });
      } catch (e) {
        // 안내용이라 실패해도 촬영·분석은 그대로 진행한다
        console.warn('[front-check]', e);
      }
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [previewImage, imageSource]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert('이미지 파일만 업로드할 수 있습니다.');
      return;
    }
    try {
      // 큰 이미지 (2500x2500 등) 는 MediaPipe blaze_face_short_range 모델이
      // 작은 얼굴을 검출 못 함 → 업로드 시 먼저 2048px 까지 리사이즈
      const { file: prepared } = await prepareImageForAnalysis(file);
      const dataUrl = await fileToDataUrl(prepared);
      setPreviewImage(dataUrl);
      setImageSource('upload');
      setUploadedFile(prepared);
      pendingCropRef.current = true;
      setImgTransform({ tx: 0, ty: 0, scale: 1 });
      stopCamera();
    } catch (e) {
      alert(e instanceof Error ? e.message : '이미지 준비 실패');
    }
  };

  const handleClearPreview = () => {
    setPreviewImage(null);
    setImageSource(null);
    setUploadedFile(null);
    setAnalyzeError(null);
    setFaceInOval(false);
    setFaceFound(false);
    pendingCropRef.current = false;
    setImgTransform({ tx: 0, ty: 0, scale: 1 });
    if (fileInputRef.current) fileInputRef.current.value = '';
    // 카메라가 켜져 있던 흐름이면 다시 시작
    if (cameraStarted) startCamera();
  };

  const startCamera = async (nextFacing: CameraFacing = facingRef.current) => {
    const requestId = ++cameraRequestRef.current;
    steadyRef.current.reset();
    facingRef.current = nextFacing;
    setFacing(nextFacing);
    setCameraStarted(true);
    setCameraError(false);
    setCameraErrorMessage('');

    // 보안 컨텍스트 확인 (https 또는 localhost 필요)
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setCameraError(true);
      setIsCameraReady(true);
      setCameraErrorMessage('카메라는 HTTPS 또는 localhost 에서만 사용할 수 있습니다.');
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(true);
      setIsCameraReady(true);
      setCameraErrorMessage('이 브라우저는 카메라를 지원하지 않습니다.');
      return;
    }

    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        // 케이프까지 담으면 얼굴이 작아지므로 더 선명하게 받는다 (안 되는 카메라는 가능한 크기로 열린다)
        video: capeGuide ? { facingMode: nextFacing, width: 1920, height: 1080 } : { facingMode: nextFacing, width: 1280, height: 720 },
      });

      if (requestId !== cameraRequestRef.current) {
        mediaStream.getTracks().forEach((track) => track.stop());
        return;
      }

      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        streamRef.current = mediaStream;
        setIsCameraReady(true);
        setCameraError(false);
      }

      // 기기 목록은 권한을 받은 뒤에야 온전히 나온다. 카메라가 하나면 전환 버튼을 숨긴다.
      const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
      setCanSwitchCamera(devices.filter((d) => d.kind === 'videoinput').length > 1);
    } catch (error) {
      if (requestId !== cameraRequestRef.current) return;
      console.error('카메라 시작 실패', error);
      setCameraError(true);
      setIsCameraReady(true);

      const name = (error as { name?: string })?.name || '';
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        setCameraErrorMessage(
          '카메라 권한이 거부되었습니다. 브라우저 주소창의 자물쇠/카메라 아이콘을 눌러 권한을 허용한 뒤 다시 시도해주세요.',
        );
      } else if (name === 'NotFoundError' || name === 'OverconstrainedError') {
        setCameraErrorMessage('연결된 카메라를 찾을 수 없습니다.');
      } else if (name === 'NotReadableError') {
        setCameraErrorMessage('다른 앱이 카메라를 사용 중입니다. 종료 후 다시 시도해주세요.');
      } else {
        setCameraErrorMessage(`카메라를 시작할 수 없습니다. (${name || 'Unknown'})`);
      }
    }
  };

  const handleSwitchCamera = () => {
    stopCamera();
    setFaceInOval(false);
    setDetectionHint('얼굴을 원 안에 맞춰주세요');
    startCamera(facingRef.current === 'user' ? 'environment' : 'user');
  };

  // 컴포넌트 언마운트 시에만 스트림 정리 (자동 시작 X — 사용자가 버튼 클릭 시 시작)
  useEffect(() => {
    return () => {
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 비디오 프레임마다 얼굴 검출
  useEffect(() => {
    if (!debug) return;
    const id = setInterval(() => {
      const st = statsRef.current;
      const video = videoRef.current;
      const settings = streamRef.current?.getVideoTracks()[0]?.getSettings();
      setDebugInfo([
        `카메라: ${settings?.facingMode ?? '(정보 없음)'} ${settings?.width ?? '?'}x${settings?.height ?? '?'}`,
        `영상: ${video?.videoWidth ?? 0}x${video?.videoHeight ?? 0}`,
        `검출: ${faceDetector.delegate} ${faceDetector.ready ? '준비됨' : '로딩 중'}${faceDetector.error ? ' · ' + faceDetector.error : ''}`,
        `1초간 검출 ${st.frames}회 · 얼굴 찾은 횟수 ${st.withFace} · 마지막 ${st.lastFaces}개`,
        st.lastError ? `오류: ${st.lastError.slice(0, 80)}` : '오류: 없음',
        `화면 속 얼굴: ${faceSpotRef.current || '없음'}`,
        `미리보기 반전: ${mirrorPreview ? '켬' : '끔'}`,
        `UA: ${navigator.userAgent.slice(0, 90)}`,
      ].join('\n'));
      st.frames = 0;
      st.withFace = 0;
    }, 1000);
    return () => clearInterval(id);
  }, [debug, faceDetector.delegate, faceDetector.ready, faceDetector.error, mirrorPreview]);

  const detectLoop = useCallback(() => {
    const video = videoRef.current;
    const preview = previewRef.current;
    if (!video || !preview || !faceDetector.ready || previewImage) {
      rafRef.current = requestAnimationFrame(detectLoop);
      return;
    }
    if (video.readyState >= 2 && video.videoWidth > 0) {
      try {
        const detections = faceDetector.detectInVideo(video, performance.now());
        const st = statsRef.current;
        st.frames += 1;
        st.lastFaces = detections.length;
        if (detections.length > 0) st.withFace += 1;
        const rect = preview.getBoundingClientRect();
        evaluateDetections(detections, rect, video.videoWidth, video.videoHeight, facingRef.current === 'user', true);
      } catch (e) {
        // ignore transient errors (진단 모드에서는 마지막 오류를 보여준다)
        statsRef.current.lastError = e instanceof Error ? e.message : String(e);
      }
    }
    rafRef.current = requestAnimationFrame(detectLoop);
  }, [faceDetector, previewImage, capeGuide]);

  useEffect(() => {
    if (isCameraReady && !cameraError && !previewImage && faceDetector.ready) {
      rafRef.current = requestAnimationFrame(detectLoop);
      return () => {
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
      };
    }
  }, [isCameraReady, cameraError, previewImage, faceDetector.ready, detectLoop]);

  // detection 결과를 컨테이너 좌표계로 변환 + oval 검사
  const evaluateDetections = (
    detections: { originX: number; originY: number; width: number; height: number }[],
    container: DOMRect,
    sourceW: number,
    sourceH: number,
    mirrored: boolean,
    live = false,
  ) => {
    setFaceFound(detections.length > 0);
    if (live) {
      // 화면은 가운데를 기준으로 1.5배 키워 보여 주므로 얼굴 자리도 그만큼 키워서 본다
      const now = performance.now();
      let issue: string | null = NO_FACE_TEXT;
      if (detections.length > 0) {
        const b = detections.reduce((m, d) => (d.width > m.width ? d : m));   // 뒤에 다른 사람이 있어도 가장 큰 얼굴
        const k = Math.max(container.width / sourceW, container.height / sourceH) * VIDEO_CSS_ZOOM;
        const x = ((b.originX + b.width / 2 - sourceW / 2) * k) / container.width;
        const face = {
          cx: 0.5 + (mirrored ? -x : x),
          cy: 0.5 + ((b.originY + b.height / 2 - sourceH / 2) * k) / container.height,
          w: (b.width * k) / container.width,
        };
        faceSpotRef.current = `가로 ${face.cx.toFixed(2)} 세로 ${face.cy.toFixed(2)} 너비 ${face.w.toFixed(2)}`;
        issue = guideIssue(face, capeGuide ? CAPE_RANGE : LIVE_RANGE, steadyRef.current.current === null, capeGuide ? CAPE_CUT_TEXT : undefined);
      }
      const shown = steadyRef.current.push(issue, now);
      setFaceInOval(shown === null);
      setDetectionHint(shown ?? READY_TEXT);
      return;
    }
    if (detections.length === 0) {
      setFaceInOval(false);
      setDetectionHint('얼굴이 보이지 않습니다');
      return;
    }
    // object-cover + scale(1.5) 보정: 컨테이너에 맞춰 cover, 그리고 카메라는 scale(1.5)
    // 단순화: 비디오/이미지 원본 → 컨테이너로 동일 스케일 가정 후 ratio 만 비교
    const box = detections[0];
    const scaleX = container.width / sourceW;
    const scaleY = container.height / sourceH;
    const scale = Math.max(scaleX, scaleY); // object-cover
    const drawnW = sourceW * scale;
    const drawnH = sourceH * scale;
    const offsetX = (container.width - drawnW) / 2;
    const offsetY = (container.height - drawnH) / 2;

    let mappedX = offsetX + box.originX * scale;
    const mappedY = offsetY + box.originY * scale;
    const mappedW = box.width * scale;
    const mappedH = box.height * scale;

    if (mirrored) {
      mappedX = container.width - (mappedX + mappedW);
    }

    const result = isFaceInsideOval(
      { originX: mappedX, originY: mappedY, width: mappedW, height: mappedH },
      { width: container.width, height: container.height },
      OVAL_RATIO,
      // 어깨까지 담으려면 얼굴이 타원보다 작아야 하므로 조금 떨어져도 찍을 수 있게 한다
      capeGuide ? CAPE_MIN_FACE : undefined,
    );

    setFaceInOval(result.inside);
    setDetectionHint(result.inside ? '얼굴 위치가 좋습니다' : result.reason || '얼굴을 맞춰주세요');
  };

  // 업로드 이미지 검출 (첫 검출에서 얼굴 검출되면 자동 크롭 → 재로드 후 일반 oval 검사)
  const handleImageLoaded = async () => {
    const img = uploadedImgRef.current;
    const preview = previewRef.current;
    if (!img || !preview || !faceDetector.ready) return;
    try {
      const detections = faceDetector.detectInImage(img);

      if (pendingCropRef.current) {
        pendingCropRef.current = false;
        if (detections.length > 0) {
          try {
            const cropped = await cropAroundFace(img, detections[0]);
            const dataUrl = await fileToDataUrl(cropped);
            setUploadedFile(cropped);
            setPreviewImage(dataUrl); // → 재로드 → handleImageLoaded 재진입 (일반 검출)
            setImgTransform({ tx: 0, ty: 0, scale: 1 });
          } catch (cropErr) {
            console.error('자동 크롭 실패', cropErr);
            setFaceInOval(true);
            setDetectionHint('자동 크롭 실패 — 원본 그대로 분석합니다');
          }
        } else {
          // 작은 얼굴 / 전신 사진 등 MediaPipe blaze_face_short_range 한계.
          // 원본 그대로 분석 진행 (Python 서버 Face Mesh 가 더 견고함).
          setFaceInOval(true);
          setDetectionHint('얼굴 자동 검출 실패 — 원본 그대로 분석합니다');
        }
        return;
      }

      const rect = preview.getBoundingClientRect();
      evaluateDetections(detections, rect, img.naturalWidth, img.naturalHeight, false);
    } catch (e) {
      statsRef.current.lastError = e instanceof Error ? e.message : String(e);
      setFaceInOval(false);
      setDetectionHint('얼굴 검출에 실패했습니다');
    }
  };

  // 모델 로드 완료 후 업로드된 이미지가 이미 떠 있으면 검출
  useEffect(() => {
    if (faceDetector.ready && previewImage && uploadedImgRef.current?.complete) {
      handleImageLoaded();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [faceDetector.ready, previewImage]);

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || video.videoWidth === 0) return;

    // 화면은 object-cover + transform:scale(1.5) 로 크롭되어 보이므로
    // 캡처도 그 크롭+줌된 영역만 추출. 비디오 표시 스타일 바꾸면 ZOOM 도 맞춰야 함.
    const preview = previewRef.current;
    const { x: srcX, y: srcY, w: srcW, h: srcH } = visibleVideoRect(video, preview);

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(srcW);
    canvas.height = Math.round(srcH);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    if (facing === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1); // 셀카처럼 좌우 반전 보정. 후면은 보이는 그대로 저장한다.
    }
    ctx.drawImage(video, srcX, srcY, srcW, srcH, 0, 0, canvas.width, canvas.height);
    ctx.restore();
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);

    setPreviewImage(dataUrl);
    setImageSource('camera');
    setFaceInOval(false); // 새로 검출하도록 초기화
    stopCamera();
  };

  /** 정면 사진 확인 → 45도 단계가 있으면 정면 파일만 준비하고 넘어간다, 없으면 바로 분석 */
  const handleConfirm = async () => {
    if (!previewImage) return;
    if (!askSide) return runAnalysis(null);
    setAnalyzeError(null);
    try {
      const rawFile =
        imageSource === 'upload'
          ? await cropFromUploadView()
          : dataUrlToFile(previewImage, `face-${Date.now()}.jpg`);
      const { file } = await prepareImageForAnalysis(rawFile);
      setFrontFile(file);
    } catch (e) {
      const raw = e instanceof Error ? e.message : String(e);
      console.error('[face-analysis]', raw);
      setAnalyzeError(friendlyAnalyzeError(raw));
    }
  };

  /**
   * 측정 → 업로드 → 저장.
   * prepared: 45도 단계에서 맡겨 둔 정면 파일 (없으면 지금 화면의 사진으로 만든다). side: 45도 사진 (건너뛰면 없음)
   */
  const runAnalysis = async (prepared: File | null, side?: SideShot | null) => {
    if (!previewImage && !prepared) return;
    setIsAnalyzing(true);
    setAnalyzeError(null);
    try {
      // 1) 업로드용 파일 준비
      //    - 업로드: 사용자가 pan/zoom 으로 위치 조정한 영역만 crop
      //    - 카메라: handleCapture 가 이미 미리보기 영역만 잡아둔 dataUrl
      // 1-1) 3MB / 2048px 초과 시 자동 리사이즈 (재압축 최소화)
      const file = prepared ?? (await prepareImageForAnalysis(
        imageSource === 'upload'
          ? await cropFromUploadView()
          : dataUrlToFile(previewImage as string, `face-${Date.now()}.jpg`),
      )).file;

      if (onPhoto) { onPhoto(file, side); return; }

      // 2) 측정 → 업로드 → 저장
      const { result, publicUrl } = await analyzeFaceFile(file, gender, side);

      // 3) 결과 + 업로드된 S3 URL 을 상위로 전달 → consultation 저장 시 함께 보관
      onNext?.(result, publicUrl);
    } catch (e) {
      // 서버·라이브러리 원문(OpenCV assertion 등)을 그대로 띄우면 고객 앞에서 보게 된다.
      // 사람이 읽을 수 있는 안내로 바꾸고, 원문은 콘솔에만 남긴다.
      const raw = e instanceof Error ? e.message : String(e);
      console.error('[face-analysis]', raw);
      setAnalyzeError(friendlyAnalyzeError(raw));
    } finally {
      setIsAnalyzing(false);
    }
  };

  // 앞 단계 사진이 있으면 바로 분석. 실패하면 사진과 안내가 남아 다시 찍거나 다시 분석할 수 있다
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!initialPhoto || autoStarted.current) return;
    autoStarted.current = true;
    void fileToDataUrl(initialPhoto)
      .then((url) => {
        setPreviewImage(url);
        setImageSource('camera');
        return runAnalysis(initialPhoto, initialSide);
      })
      .catch((e) => { console.error('[face-analysis] 앞 단계 사진을 읽지 못했어요', e); setIsAnalyzing(false); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPhoto]);

  /** 찍는 중 '이전' — 화면을 나가지 않고 촬영 안내로 돌아간다 (퍼스널컬러용) */
  const closeCamera = () => {
    stopCamera();
    setCameraStarted(false);
    setCameraError(false);
    setFaceInOval(false);
    setFaceFound(false);
  };

  const handleRetake = () => {
    handleClearPreview();
  };

  // 업로드 이미지 pan/zoom — 드래그 (mouse + touch via pointer)
  const handleImgPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (imageSource !== 'upload') return;
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startTx: imgTransform.tx,
      startTy: imgTransform.ty,
    };
    setIsDragging(true);
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const handleImgPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const d = dragRef.current;
    setImgTransform((prev) => ({
      ...prev,
      tx: d.startTx + (e.clientX - d.startX),
      ty: d.startTy + (e.clientY - d.startY),
    }));
  };

  const handleImgPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    setIsDragging(false);
    (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
  };

  // wheel (passive 회피 위해 native addEventListener)
  useEffect(() => {
    const el = previewRef.current;
    if (!el || imageSource !== 'upload') return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? 0.9 : 1.1;
      setImgTransform((prev) => ({
        ...prev,
        scale: Math.max(1, Math.min(5, prev.scale * delta)),
      }));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [imageSource]);

  // 업로드 이미지 → 사용자가 설정한 transform 영역만 crop
  const cropFromUploadView = async (): Promise<File> => {
    const img = uploadedImgRef.current;
    const preview = previewRef.current;
    if (!img || !preview) throw new Error('이미지 준비 실패');
    const displayW = preview.clientWidth;
    const displayH = preview.clientHeight;
    const coverScale = Math.max(displayW / img.naturalWidth, displayH / img.naturalHeight);
    const totalScale = imgTransform.scale * coverScale;
    const srcW = displayW / totalScale;
    const srcH = displayH / totalScale;
    let srcX = img.naturalWidth / 2 - imgTransform.tx / totalScale - srcW / 2;
    let srcY = img.naturalHeight / 2 - imgTransform.ty / totalScale - srcH / 2;
    srcX = Math.max(0, Math.min(srcX, Math.max(0, img.naturalWidth - srcW)));
    srcY = Math.max(0, Math.min(srcY, Math.max(0, img.naturalHeight - srcH)));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(srcW);
    canvas.height = Math.round(srcH);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas context');
    ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, canvas.width, canvas.height);
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(new File([blob], 'upload-cropped.jpg', { type: 'image/jpeg' })) : reject(new Error('toBlob 실패'))),
        'image/jpeg',
        0.92,
      );
    });
  };

  const guideItems = [
    { icon: MoveLeft, text: '멀리서 촬영' },
    { icon: Camera, text: '정면 촬영' },
    { icon: Eye, text: '눈높이 유지' },
    { icon: Sun, text: '자연광에서 촬영' },
    { icon: Minus, text: '무표정 유지' },
    { icon: Circle, text: '앞머리 올려 이마 보이기' },
    { icon: Circle, text: '옆머리 귀 뒤로 넘기기' },
  ];

  // ── 진단 패널 (?debug=1) — 두 배치가 같이 쓴다 ─────────────────────────
  const debugPanel = debug ? (
    <div className="fixed left-2 right-2 bottom-2 z-[9999] rounded-lg bg-black/85 text-white p-3 text-[11px] leading-snug">
      <pre className="whitespace-pre-wrap break-all font-mono mb-2">{debugInfo || '진단 정보 수집 중…'}</pre>
      <div className="flex gap-2">
        <button
          onClick={() => setDelegate((d) => (d === 'GPU' ? 'CPU' : 'GPU'))}
          className="flex-1 rounded bg-white text-black py-2 font-medium"
        >
          검출 방식 → {delegate === 'GPU' ? 'CPU' : 'GPU'}
        </button>
        <button
          onClick={() => setMirrorPreview((m) => !m)}
          className="flex-1 rounded bg-white text-black py-2 font-medium"
        >
          반전 {mirrorPreview ? '끄기' : '켜기'}
        </button>
      </div>
    </div>
  ) : null;

  const fileInput = (
    <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
  );

  // ── 45도 옆모습 단계 ───────────────────────────────────────────────
  if (frontFile) {
    return (
      <SideNoseCapture
        onDone={(side) => runAnalysis(frontFile, side)}
        onBack={() => { setFrontFile(null); setAnalyzeError(null); }}
        isAnalyzing={isAnalyzing}
        analyzeError={analyzeError}
      />
    );
  }

  // ── editorial 배치 (1WAY 신규 코스) ──────────────────────────────────
  // 시안 C′(docs/face-capture-editorial-drafts.html): 라벨 → 제목 → 설명 → 큰 사진 → 체크 줄 → 버튼.
  // 세 상태(시작 전 · 찍는 중 · 찍은 뒤)가 같은 자리에 같은 크기로 놓여, 화면이 바뀌어도 줄이 흔들리지 않는다.
  if (layout === 'editorial') {
    const mode: 'start' | 'live' | 'check' = previewImage ? 'check' : cameraStarted ? 'live' : 'start';
    const head = {
      start: { label: onPhoto ? 'Personal Color' : 'Face', title: onPhoto ? '퍼스널컬러 촬영' : '얼굴 촬영', lead: '앞머리는 올리고, 옆머리는 귀 뒤로 넘겨 주세요.' },
      live: { label: 'Face · Live', title: '얼굴을 타원에 맞춰주세요', lead: capeGuide ? '얼굴은 타원에, 어깨는 선에 맞추면 촬영 버튼이 켜져요.' : '얼굴을 타원에 맞추면 촬영 버튼이 켜져요.' },
      check: {
        label: 'Check',
        title: initialPhoto && isAnalyzing ? '얼굴을 분석하고 있어요' : '이 사진으로 분석할까요?',
        lead: initialPhoto && isAnalyzing ? '앞에서 찍은 사진으로 바로 분석해요. 다시 찍지 않아도 돼요.' : imageSource === 'upload'
          ? '사진을 끌어서 얼굴 위치를 맞출 수 있어요.'
          : '마음에 들지 않으면 다시 찍을 수 있어요.',
      },
    }[mode];

    // 사진 아래 체크 줄. 시작 전에는 촬영 안내, 그 뒤로는 실제 검출 상태를 보여준다.
    type Cell = { title: string; sub?: string; done?: boolean; pending?: boolean };
    const cells: Cell[] =
      mode === 'start'
        ? [
            { title: '정면', sub: '눈높이 맞추기' },
            onPhoto ? { title: '민낯', sub: '화장 · 필터 없이' } : { title: '무표정', sub: '입 다물고 편하게' },
            { title: '이마 · 귀', sub: '머리 넘기기' },
            { title: '밝은 곳', sub: '그림자 없이' },
          ]
        : mode === 'live'
        ? [
            { title: '카메라', done: isCameraReady && !cameraError, pending: !isCameraReady },
            { title: '얼굴 인식', done: faceFound, pending: !faceDetector.ready || !faceFound },
            { title: '위치 맞춤', done: captureReady, pending: !captureReady },
          ]
        : [
            { title: '사진', done: true },
            { title: '얼굴 위치', done: faceInOval, pending: !faceInOval },
            { title: '분석 준비', done: faceInOval || imageSource === 'upload', pending: !(faceInOval || imageSource === 'upload') },
          ];

    // 상담 화면(이목구비·헤어 컨설팅)의 '← 돌아가기 / 다음 단계 →' 와 같은 상자: 모서리만 살짝 둥글게,
    // 버튼은 모두 검정 테두리 투명 상자(올리면 검정 채움)
    const btnShape =
      'inline-flex items-center justify-center gap-2 h-[52px] px-6 rounded-lg text-[15px] ' +
      'transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-40';
    const btnFill = `${btnShape} font-semibold border border-[#111111] bg-transparent text-[#111111] hover:bg-[#111111] hover:text-white`;
    // '이전' · '다시 찍기' 는 연회색 테두리 + 회색 글씨
    const btnBack = `${btnShape} font-medium border border-[#E5E5E5] bg-white text-[#777777] hover:border-[#111111] hover:text-[#111111]`;
    const btnGhost = `${btnShape} font-semibold px-4 bg-transparent text-[#777777] hover:text-[#111111]`;

    return (
      <div className="min-h-screen bg-white flex flex-col">
        <div className="flex-1 pt-20 px-6 pb-8">
          <div className="max-w-3xl mx-auto flex flex-col h-full">
            {/* 라벨 · 제목 · 설명 — 세 상태 모두 같은 높이 */}
            <motion.div
              key={mode}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="text-center mb-8"
            >
              <p className="text-xs tracking-[0.2em] text-[#777777] uppercase mb-3">
                {head.label}
              </p>
              <h1
                onClick={handleTitleTap}
                className="font-semibold text-[#292625] tracking-[-0.02em] mb-4 select-none"
                style={{ fontSize: 28, lineHeight: 1.3 }}
              >
                {head.title}
              </h1>
              <div className="w-10 h-px bg-[#4B2928] mx-auto mb-4" />
              <p className="text-[13px] text-[#555555] leading-[170%]">
                {head.lead}
              </p>
            </motion.div>

            <div className="w-full max-w-lg mx-auto">
              {/* 사진 칸 — 세 상태 모두 같은 크기 (4:5) */}
              <motion.div
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.1, duration: 0.6 }}
              >
                <div
                  ref={previewRef}
                  className="relative w-full aspect-[4/5] overflow-hidden"
                  onPointerDown={handleImgPointerDown}
                  onPointerMove={handleImgPointerMove}
                  onPointerUp={handleImgPointerUp}
                  onPointerCancel={handleImgPointerUp}
                  style={{
                    background: CAPTURE_BG,
                    cursor: imageSource === 'upload' ? (isDragging ? 'grabbing' : 'grab') : undefined,
                    touchAction: imageSource === 'upload' ? 'none' : undefined,
                  }}
                >
                  {previewImage ? (
                    <img
                      ref={uploadedImgRef}
                      src={previewImage}
                      alt="촬영한 얼굴 사진"
                      className="absolute inset-0 w-full h-full object-cover select-none"
                      style={{
                        transform: `translate(${imgTransform.tx}px, ${imgTransform.ty}px) scale(${imgTransform.scale})`,
                        transformOrigin: 'center center',
                        pointerEvents: 'none',
                      }}
                      onLoad={handleImageLoaded}
                      crossOrigin="anonymous"
                      draggable={false}
                    />
                  ) : cameraStarted ? (
                    <>
                      {!cameraError && (
                        <video
                          ref={videoRef}
                          autoPlay
                          playsInline
                          muted
                          className="absolute inset-0 w-full h-full object-cover"
                          style={{ transform: facing === 'user' && mirrorPreview ? 'scaleX(-1) scale(1.5)' : 'scale(1.5)' }}
                        />
                      )}
                      {cameraError && (
                        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center px-8 text-center" style={{ background: CAPTURE_BG }}>
                          <Camera className="w-10 h-10 text-[#999999] mb-3" strokeWidth={1} />
                          <p className="text-[14px] font-semibold text-[#292625] mb-2">카메라를 시작할 수 없어요</p>
                          <p className="text-[12px] text-[#777777] leading-relaxed mb-4">
                            {cameraErrorMessage || '알 수 없는 오류가 발생했습니다.'}
                          </p>
                          <button onClick={() => startCamera()} className={btnFill}>
                            다시 시도
                          </button>
                        </div>
                      )}
                      {!isCameraReady && !cameraError && (
                        <div className="absolute inset-0 flex items-center justify-center" style={{ background: CAPTURE_BG }}>
                          <Camera className="w-12 h-12 text-[#999999] animate-pulse" strokeWidth={1} />
                        </div>
                      )}
                    </>
                  ) : null}

                  {/* 타원 가이드 (OVAL_RATIO 와 같은 자리). 찍는 중에는 바깥을 살짝 어둡게 */}
                  {!cameraError && (
                    <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice">
                      {mode === 'start' && !capeGuide && (
                        <>
                          <path d="M40 520c6-74 70-112 160-112s154 38 160 112" fill="none" stroke="#D6D0C8" strokeWidth="1.2" />
                          <ellipse cx="200" cy="220" rx="96" ry="128" fill="none" stroke="#D6D0C8" strokeWidth="1.2" />
                        </>
                      )}
                      {mode === 'live' && capeGuide && <CapeDim />}
                      {mode === 'live' && !capeGuide && (
                        <path
                          fillRule="evenodd"
                          fill="rgba(20,18,17,0.38)"
                          d="M-100 -100H500V600H-100Z M80 220a120 160 0 1 0 240 0a120 160 0 1 0 -240 0Z"
                        />
                      )}
                      {mode !== 'check' && (
                        <motion.ellipse
                          cx="200"
                          cy="220"
                          rx="120"
                          ry="160"
                          fill="none"
                          stroke={mode === 'start' ? '#292625' : '#FFFFFF'}
                          strokeDasharray="5 5"
                          initial={{ strokeDashoffset: 0 }}
                          animate={{ strokeDashoffset: -20, strokeWidth: (mode === 'live' ? captureReady : faceInOval) ? 3.2 : 1.4 }}
                          transition={{ strokeDashoffset: { duration: 1.4, repeat: Infinity, ease: 'linear' }, strokeWidth: { duration: 0.25 } }}
                        />
                      )}
                      {mode !== 'check' && capeGuide && <CapeLines live={mode === 'live'} />}
                    </svg>
                  )}

                  {/* 찍는 중 스캔선 */}
                  {mode === 'live' && isCameraReady && !cameraError && (
                    <motion.div
                      className="absolute left-[10%] right-[10%] h-px pointer-events-none"
                      style={{ background: 'linear-gradient(90deg,transparent,rgba(255,255,255,.95),transparent)', boxShadow: '0 0 12px rgba(255,255,255,.8)' }}
                      initial={{ top: '14%' }}
                      animate={{ top: ['14%', '78%', '14%'] }}
                      transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                    />
                  )}

                  {/* 모서리 표시 */}
                  <span className="absolute left-2.5 top-2.5 w-5 h-5 border-l-2 border-t-2 border-[#292625] pointer-events-none" />
                  <span className="absolute right-2.5 bottom-2.5 w-5 h-5 border-r-2 border-b-2 border-[#292625] pointer-events-none" />

                  {/* 찍기 전 케이프 안내 — 찍는 중 상태 알림과 같은 자리 */}
                  {mode === 'start' && capeGuide && (
                    <p className="absolute top-4 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full border border-[#292625] text-[12px] font-medium text-[#292625] whitespace-nowrap">
                      {CAPE_TEXT}
                    </p>
                  )}

                  {/* 상태 알림 — 찍는 중 고개 · 이마 안내도 이 자리에 띄운다 */}
                  {mode !== 'start' && !cameraError && !uploadIssue && (
                    <div
                      role="status"
                      className="absolute top-4 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full border border-white bg-transparent flex items-center gap-2 whitespace-nowrap"
                      style={{ textShadow: '0 1px 3px rgba(0,0,0,.35)' }}
                    >
                      <span className={`w-2 h-2 rounded-full ${faceInOval && !liveIssue ? 'bg-white animate-pulse' : 'border border-white'}`} />
                      <span className="text-[12px] font-medium text-white">
                        {!faceDetector.ready ? '얼굴 인식 준비 중…' : !faceInOval ? detectionHint : liveIssue ? LIVE_ISSUE_TEXT[liveIssue] : mode === 'check' ? '얼굴 위치가 좋아요' : detectionHint}
                      </span>
                    </div>
                  )}

                  {/* 전면·후면 전환 / 사진 지우기 */}
                  {mode === 'live' && !cameraError && canSwitchCamera && (
                    <button
                      onClick={handleSwitchCamera}
                      className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/55 flex items-center justify-center"
                      aria-label={facing === 'user' ? '후면 카메라로 전환' : '전면 카메라로 전환'}
                    >
                      <SwitchCamera className="w-4 h-4 text-white" strokeWidth={2} />
                    </button>
                  )}
                </div>
              </motion.div>

              {/* 체크 줄 — 사진 바로 아래, 세 상태 같은 자리 */}
              <ul
                className="grid border-t-2 border-[#292625] mt-5"
                style={{ gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))` }}
              >
                {cells.map((c, i) => (
                  <li key={`${mode}-${c.title}`} className="px-1 pt-3 pb-1 text-center border-r last:border-r-0 border-[#E6E3DE]">
                    <p className="text-[11px] tracking-[0.14em] text-[#777777]">{String(i + 1).padStart(2, '0')}</p>
                    <p
                      className={`mt-1 text-[14px] font-semibold inline-flex items-center gap-1 ${c.pending ? 'text-[#B3AEA8]' : 'text-[#292625]'}`}
                    >
                      {c.done && (
                        <motion.span
                          initial={{ scale: 0, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{ type: 'spring', stiffness: 500, damping: 18, delay: i * 0.12 }}
                          className="inline-flex"
                        >
                          <Check className="w-3.5 h-3.5" strokeWidth={2.4} />
                        </motion.span>
                      )}
                      {c.title}
                    </p>
                    {c.sub && <p className="text-[11px] text-[#777777] mt-0.5">{c.sub}</p>}
                  </li>
                ))}
              </ul>
            </div>

            {fileInput}

            {/* 버튼 — 다른 신규 화면과 같은 모양 */}
            <div className="mt-10">
              {uploadIssue && <FrontNotice issue={uploadIssue} />}
              {analyzeError && <p className="text-[12px] text-[#9A3B3B] text-center mb-3">{analyzeError}</p>}

              {mode === 'start' && (
                <div className="flex gap-3">
                  <button onClick={onBack} className={`flex-1 ${btnBack}`}>이전</button>
                  <button onClick={() => startCamera()} className={`flex-1 ${btnFill}`}>
                    카메라 켜기 <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                  </button>
                </div>
              )}

              {mode === 'live' && (
                <div className="flex items-center justify-between">
                  <button onClick={onPhoto ? closeCamera : onBack} className={`w-32 justify-start ${btnGhost}`}>이전</button>
                  <button
                    onClick={handleCapture}
                    disabled={!captureReady}
                    aria-label="촬영하기"
                    className="shrink-0 rounded-full border-2 border-[#111111] flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed"
                    style={{ width: 76, height: 76 }}
                  >
                    <span className="block rounded-full bg-[#111111]" style={{ width: 62, height: 62 }} />
                  </button>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className={`w-32 justify-end whitespace-nowrap ${btnGhost}`}
                  >
                    <Upload className="w-4 h-4" strokeWidth={1.8} /> 파일 선택
                  </button>
                </div>
              )}

              {mode === 'check' && (
                <div className="flex gap-3">
                  <button onClick={handleRetake} disabled={isAnalyzing} className={`flex-1 ${btnBack}`}>
                    {imageSource === 'camera' ? '다시 찍기' : '다른 사진 선택'}
                  </button>
                  <button
                    onClick={handleConfirm}
                    disabled={(imageSource === 'camera' && !faceInOval) || isAnalyzing}
                    className={`flex-1 ${btnFill}`}
                  >
                    {isAnalyzing ? '분석 중…' : (<>{askSide ? '다음 · 45도 옆모습' : '이 사진으로 분석'} <ArrowRight className="w-4 h-4" strokeWidth={1.5} /></>)}
                  </button>
                </div>
              )}

              {mode === 'start' && (
                <div className="text-center mt-3">
                  <button onClick={() => fileInputRef.current?.click()} className={btnGhost}>
                    <Upload className="w-4 h-4" strokeWidth={1.8} /> 사진 파일에서 고르기
                  </button>
                </div>
              )}

              <p className="flex items-center justify-center gap-1.5 text-[12px] text-[#777777] mt-5">
                <Lock className="w-3 h-3" strokeWidth={1.5} />
                사진은 분석 외 용도로 저장되지 않습니다.
              </p>
            </div>
          </div>
        </div>
        {debugPanel}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      {/* 상단 브랜드 헤더 */}

      {/* 메인 콘텐츠 */}
      <div className="pt-20 px-6 pb-16">
        <div className="max-w-3xl mx-auto">
          {/* 타이틀 영역 */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center mb-8"
          >
          
            <h2 onClick={handleTitleTap} className="text-2xl font-bold text-[#111111] tracking-[-0.01em] mb-3 select-none">
              Face Precision Analysis
            </h2>
            <p className="text-sm text-[#999999] leading-relaxed">
              정확한 분석을 위해 아래 가이드를 따라 촬영해주세요.
            </p>
          </motion.div>

          {/* 촬영 가이드 */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.6 }}
            className="mb-8"
          >
            <div className="flex flex-wrap justify-center gap-6 text-xs text-gray-700">
              {guideItems.map((item, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 + index * 0.1, duration: 0.4 }}
                  className="flex items-center gap-2"
                >
                  <item.icon className="w-4 h-4 text-gray-500" strokeWidth={1.5} />
                  <span className="font-normal">{item.text}</span>
                </motion.div>
              ))}
            </div>
          </motion.div>

          {/* 카메라 프리뷰 영역 */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.4, duration: 0.6 }}
            className="mb-8"
          >
            <div
              ref={previewRef}
              className="relative w-full max-w-md mx-auto aspect-[4/5] rounded-3xl overflow-hidden"
              onPointerDown={handleImgPointerDown}
              onPointerMove={handleImgPointerMove}
              onPointerUp={handleImgPointerUp}
              onPointerCancel={handleImgPointerUp}
              style={{
                background: CAPTURE_BG,
                cursor: imageSource === 'upload' ? (isDragging ? 'grabbing' : 'grab') : undefined,
                touchAction: imageSource === 'upload' ? 'none' : undefined,
              }}
            >
              {/* 업로드된 이미지 우선 표시 */}
              {previewImage ? (
                <>
                  <img
                    ref={uploadedImgRef}
                    src={previewImage}
                    alt="업로드된 얼굴 이미지"
                    className="absolute inset-0 w-full h-full object-cover select-none"
                    style={{
                      transform: `translate(${imgTransform.tx}px, ${imgTransform.ty}px) scale(${imgTransform.scale})`,
                      transformOrigin: 'center center',
                      pointerEvents: 'none',
                    }}
                    onLoad={handleImageLoaded}
                    crossOrigin="anonymous"
                    draggable={false}
                  />
                  <button
                    onClick={handleClearPreview}
                    className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/60 backdrop-blur-sm flex items-center justify-center hover:bg-black/80 transition-colors"
                    aria-label="이미지 제거"
                  >
                    <X className="w-4 h-4 text-white" strokeWidth={2} />
                  </button>
                </>
              ) : !cameraStarted ? (
                /* 카메라 시작 전 플레이스홀더 */
                <div className="absolute inset-0 flex flex-col items-center justify-center"
                  style={{ background: CAPTURE_BG }}>
                  <Camera className="w-16 h-16 text-gray-400 mb-4" strokeWidth={1} />
                  <p className="text-sm text-gray-600 font-normal text-center px-6 mb-6">
                    카메라로 촬영하거나
                    <br />
                    아래에서 파일을 업로드하세요
                  </p>
                  <button
                    onClick={() => startCamera()}
                    className="px-6 py-2.5 bg-black text-white text-sm font-normal rounded-full hover:bg-gray-800 transition-colors"
                  >
                    카메라 시작
                  </button>
                </div>
              ) : (
                <>
                  {/* 비디오 스트림 */}
                  {!cameraError && (
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="absolute inset-0 w-full h-full object-cover"
                      style={{ transform: facing === 'user' && mirrorPreview ? 'scaleX(-1) scale(1.5)' : 'scale(1.5)' }}
                    />
                  )}

                  {/* 카메라 에러 시 플레이스홀더 */}
                  {cameraError && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center px-6"
                      style={{ background: CAPTURE_BG }}>
                      <Camera className="w-12 h-12 text-gray-400 mb-3" strokeWidth={1} />
                      <p className="text-sm text-gray-700 font-medium text-center mb-2">
                        카메라를 시작할 수 없습니다
                      </p>
                      <p className="text-xs text-gray-500 font-normal text-center leading-relaxed mb-4">
                        {cameraErrorMessage || '알 수 없는 오류가 발생했습니다.'}
                      </p>
                      <button
                        onClick={() => startCamera()}
                        className="px-4 py-2 bg-black text-white text-xs font-normal rounded-full hover:bg-gray-800 transition-colors"
                      >
                        다시 시도
                      </button>
                    </div>
                  )}

                  {/* 카메라가 준비되지 않았을 때 로딩 */}
                  {!isCameraReady && !cameraError && (
                    <div className="absolute inset-0 flex items-center justify-center"
                      style={{ background: CAPTURE_BG }}>
                      <Camera className="w-16 h-16 text-gray-400 animate-pulse" strokeWidth={1} />
                    </div>
                  )}
                </>
              )}

              {/* 오버레이 가이드 (카메라/업로드 활성 시에만 노출) */}
              {(cameraStarted || previewImage) && (
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none"
                viewBox="0 0 400 500"
                preserveAspectRatio="xMidYMid slice"
              >
                {/* 얼굴 타원 가이드 - 검출 상태에 따라 색상 변경 */}
                <motion.ellipse
                  cx="200"
                  cy="220"
                  rx="120"
                  ry="160"
                  fill="none"
                  stroke={faceInOval ? 'rgba(255, 255, 255, 1)' : 'rgba(255, 255, 255, 0.6)'}
                  initial={{ strokeWidth: 1 }}
                  animate={{ strokeWidth: faceInOval ? 2.5 : 1.2 }}
                  transition={{ duration: 0.25 }}
                />

                {/* 세로 중심선 */}
                <line
                  x1="200"
                  y1="100"
                  x2="200"
                  y2="340"
                  stroke="rgba(255, 255, 255, 0.25)"
                  strokeWidth="0.5"
                />

                {/* 눈 수평 라인 (더 진하게) */}
                <line
                  x1="80"
                  y1="200"
                  x2="320"
                  y2="200"
                  stroke="rgba(255, 255, 255, 0.4)"
                  strokeWidth="1"
                />

                {/* 상중하 3등분 그리드 - 상단 */}
                <line
                  x1="80"
                  y1="150"
                  x2="320"
                  y2="150"
                  stroke="rgba(255, 255, 255, 0.2)"
                  strokeWidth="0.5"
                />

                {/* 상중하 3등분 그리드 - 하단 */}
                <line
                  x1="80"
                  y1="250"
                  x2="320"
                  y2="250"
                  stroke="rgba(255, 255, 255, 0.2)"
                  strokeWidth="0.5"
                />
                {capeGuide && !previewImage && <CapeLines live />}
              </svg>
              )}

              {/* 전면·후면 전환 (카메라가 둘 이상일 때만) */}
              {cameraStarted && !previewImage && !cameraError && canSwitchCamera && (
                <button
                  onClick={handleSwitchCamera}
                  className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/60 backdrop-blur-sm flex items-center justify-center hover:bg-black/80 transition-colors"
                  aria-label={facing === 'user' ? '후면 카메라로 전환' : '전면 카메라로 전환'}
                >
                  <SwitchCamera className="w-4 h-4 text-white" strokeWidth={2} />
                </button>
              )}

              {/* 상단 상태 뱃지 - 카메라/프리뷰 활성 시에만 */}
              {(cameraStarted || previewImage) && !uploadIssue && (
                <div role="status" className="whitespace-nowrap absolute top-4 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full bg-black/70 backdrop-blur-sm flex items-center gap-2">
                  {imageSource && (
                    <span className="text-[10px] text-white/80 uppercase tracking-wider border border-white/30 rounded-full px-2 py-0.5">
                      {imageSource === 'camera' ? '촬영' : '업로드'}
                    </span>
                  )}
                  <p className="text-xs text-white font-normal flex items-center gap-2 whitespace-nowrap">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        faceInOval && !liveIssue ? 'bg-green-400 animate-pulse' : 'bg-yellow-400'
                      }`}
                    />
                    {!faceDetector.ready
                      ? '얼굴 인식 모델 로딩…'
                      : !faceInOval
                      ? detectionHint
                      : liveIssue
                      ? LIVE_ISSUE_TEXT[liveIssue]
                      : previewImage
                      ? '얼굴 위치가 좋습니다'
                      : detectionHint}
                  </p>
                </div>
              )}
            </div>
          </motion.div>

          {/* 안내 문구 + 액션 */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6, duration: 0.6 }}
            className="text-center mb-6"
          >
            <p className="text-xs text-gray-500 font-normal mb-6">
              {previewImage
                ? imageSource === 'camera'
                  ? '촬영한 이미지를 확인해주세요. 마음에 들지 않으면 다시 촬영할 수 있습니다.'
                  : '업로드한 이미지를 확인해주세요. 다른 이미지를 선택할 수도 있습니다.'
                : cameraStarted
                ? '얼굴이 원 안에 들어오면 촬영하기 버튼이 활성화됩니다.'
                : '카메라로 촬영하거나 이미지를 업로드하세요.'}
            </p>

            {fileInput}

            <div className="w-full max-w-md mx-auto space-y-3">
              {previewImage ? (
                <>
                  {uploadIssue && <FrontNotice issue={uploadIssue} />}
                  {/* 분석 에러 표시 */}
                  {analyzeError && (
                    <p className="text-xs text-red-500 text-center">{analyzeError}</p>
                  )}

                  {/* 프리뷰 모드: 분석 / 다시 (촬영 또는 파일 선택)
                      - 카메라: 가이드 안에 얼굴 들어와야 분석 가능
                      - 업로드: 미리보기 검출이 실패해도 분석은 시도한다 (측정 단계에서 얼굴을 못 찾으면 안내) */}
                  <button
                    onClick={handleConfirm}
                    disabled={(imageSource === 'camera' && !faceInOval) || isAnalyzing}
                    className="w-full block bg-black text-white py-4 rounded-full text-sm font-normal tracking-wider uppercase transition-all duration-300 hover:bg-gray-900 active:scale-98 disabled:bg-gray-300 disabled:cursor-not-allowed disabled:hover:bg-gray-300"
                  >
                    {isAnalyzing ? '분석 중…' : askSide ? '다음 · 45도 옆모습' : '이 이미지로 분석'}
                  </button>
                  <button
                    onClick={handleRetake}
                    disabled={isAnalyzing}
                    className="w-full inline-flex items-center justify-center gap-2 border border-gray-300 text-gray-700 py-4 rounded-full text-sm font-normal tracking-wider transition-all duration-300 hover:border-black hover:text-black disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {imageSource === 'camera' ? '다시 촬영' : '다른 이미지 선택'}
                  </button>
                </>
              ) : (
                <>
                  {/* 카메라 모드: 촬영 (faceInOval 일 때만) + 파일 업로드 */}
                  {cameraStarted && (
                    <button
                      onClick={handleCapture}
                      disabled={!captureReady}
                      className="w-full block bg-black text-white py-4 rounded-full text-sm font-normal tracking-wider uppercase transition-all duration-300 hover:bg-gray-900 active:scale-98 disabled:bg-gray-300 disabled:cursor-not-allowed disabled:hover:bg-gray-300"
                    >
                      촬영하기
                    </button>
                  )}
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full inline-flex items-center justify-center gap-2 border border-gray-300 text-gray-700 py-4 rounded-full text-sm font-normal tracking-wider transition-all duration-300 hover:border-black hover:text-black"
                  >
                    <Upload className="w-4 h-4" strokeWidth={1.8} />
                    파일에서 이미지 선택
                  </button>
                </>
              )}
            </div>
          </motion.div>

          {/* 개인정보 안내 */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8, duration: 0.6 }}
            className="flex items-center justify-center gap-2 text-xs text-gray-400 font-normal mb-8"
          >
            <Lock className="w-3 h-3" strokeWidth={1.5} />
            <span>사진은 분석 외 용도로 저장되지 않습니다.</span>
          </motion.div>

          {/* 하단 네비게이션 */}
          <NavigationButtons onBack={onBack} showNext={false} backLabel="이전" />
        </div>
      </div>

      {debugPanel}
    </div>
  );
}