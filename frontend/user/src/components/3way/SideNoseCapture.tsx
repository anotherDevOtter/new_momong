import { useEffect, useRef, useState } from 'react';
import { SwitchCamera, Upload } from 'lucide-react';
import { measureSideFromFile, type SideShot } from '@/lib/face-measure/browser';
import { SIDE_YAW_MAX, SIDE_YAW_MIN } from '@/lib/face-measure/form';
import { prepareImageForAnalysis } from '@/utils/image-resize';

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

const btnFill =
  'w-full block bg-black text-white py-4 rounded-full text-sm font-normal tracking-wider transition-all duration-300 hover:bg-gray-900 disabled:bg-gray-300 disabled:cursor-not-allowed';
const btnLine =
  'w-full inline-flex items-center justify-center gap-2 border border-gray-300 text-gray-700 py-4 rounded-full text-sm font-normal tracking-wider transition-all duration-300 hover:border-black hover:text-black disabled:opacity-50 disabled:cursor-not-allowed';

export function SideNoseCapture({ onDone, onBack, isAnalyzing, analyzeError }: SideNoseCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [facing, setFacing] = useState<Facing>('user');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [shot, setShot] = useState<SideShot | null>(null);
  const [hint, setHint] = useState<string | null>(null);

  const stop = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const start = async (f: Facing) => {
    stop();
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('이 브라우저는 카메라를 지원하지 않아요. 사진 파일을 골라 주세요.');
      return;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: f, width: 1280, height: 720 } });
      streamRef.current = s;
      if (videoRef.current) videoRef.current.srcObject = s;
    } catch {
      setCameraError('카메라를 켜지 못했어요. 권한을 허용하거나 사진 파일을 골라 주세요.');
    }
  };

  useEffect(() => {
    if (!preview) start(facing);
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facing, preview]);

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

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-md mx-auto px-6 py-10">
        <p className="text-[11px] tracking-[0.2em] uppercase text-gray-400 mb-2">Side · 45°</p>
        <h2 className="text-2xl font-semibold text-black mb-2">45도 옆모습도 찍어 주세요</h2>
        <p className="text-sm text-gray-500 mb-6 leading-relaxed">
          코 높이를 옆에서 재요. 몸은 그대로 두고 <b className="text-black">고개만 45도</b> 돌려 주세요.
          코끝과 콧볼이 다 보이면 돼요.
        </p>

        <div className="relative w-full aspect-[4/5] rounded-2xl overflow-hidden bg-[#F7F7F5] mb-4">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="45도 옆모습" className="w-full h-full object-cover" />
          ) : cameraError ? (
            <p className="absolute inset-0 flex items-center justify-center p-6 text-sm text-gray-500 text-center">{cameraError}</p>
          ) : (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
                style={{ transform: facing === 'user' ? 'scaleX(-1)' : undefined }}
              />
              {/* 45도 안내: 얼굴 자리 + 돌리는 방향 */}
              <svg viewBox="0 0 100 125" className="absolute inset-0 w-full h-full pointer-events-none">
                <ellipse cx="50" cy="55" rx="27" ry="36" fill="none" stroke="#fff" strokeWidth="0.6" strokeDasharray="2 2" />
                <path d="M38 104 Q50 112 62 104" fill="none" stroke="#fff" strokeWidth="0.8" />
                <path d="M58 106 l4 -2 l-1 4" fill="none" stroke="#fff" strokeWidth="0.8" />
              </svg>
              <span className="absolute bottom-3 left-1/2 -translate-x-1/2 text-xs text-white bg-black/50 rounded-full px-3 py-1">
                고개만 45도 돌리기
              </span>
              <button
                onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))}
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/50 text-white flex items-center justify-center"
                aria-label="카메라 전환"
              >
                <SwitchCamera className="w-4 h-4" />
              </button>
            </>
          )}
        </div>

        {preview && (
          <p className={`text-sm text-center mb-4 ${shot ? 'text-black' : 'text-gray-500'}`}>
            {checking ? '각도를 재는 중…' : shot ? `${Math.round(shot.yaw as number)}° — 좋아요` : hint}
          </p>
        )}
        {analyzeError && <p className="text-xs text-red-500 text-center mb-3">{analyzeError}</p>}

        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={pickFile} />
        <div className="space-y-3">
          {preview ? (
            <>
              <button onClick={() => shot && onDone(shot)} disabled={!shot || isAnalyzing} className={btnFill}>
                {isAnalyzing ? '분석 중…' : '이 사진으로 분석'}
              </button>
              <button onClick={retake} disabled={isAnalyzing} className={btnLine}>다시 찍기</button>
            </>
          ) : (
            <>
              <button onClick={capture} disabled={!!cameraError} className={btnFill}>촬영하기</button>
              <button onClick={() => fileRef.current?.click()} className={btnLine}>
                <Upload className="w-4 h-4" strokeWidth={1.8} /> 파일에서 이미지 선택
              </button>
            </>
          )}
          <div className="flex gap-3 pt-2">
            <button onClick={onBack} disabled={isAnalyzing} className="flex-1 text-sm text-gray-500 py-3 hover:text-black disabled:opacity-50">
              ← 정면 사진으로
            </button>
            <button onClick={() => onDone(null)} disabled={isAnalyzing} className="flex-1 text-sm text-gray-500 py-3 hover:text-black disabled:opacity-50">
              건너뛰기 →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
