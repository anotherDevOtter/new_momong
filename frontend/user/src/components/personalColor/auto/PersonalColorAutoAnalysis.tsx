'use client';

/**
 * 퍼스널컬러 자동 분석 화면 — 얼굴 사진 한 장으로 색온도·명도·채도·대비감·피부 Lab·12톤·헤어컬러 적합도를 내고
 * 가상 드레이핑으로 디자이너가 다시 확인한다.
 *
 * 앱 톤앤매너(3WAY 가이드 화면과 같은 결)로 만든 컴포넌트라 상담 화면에 그대로 끼울 수 있다.
 *  · 글자: 회색 대문자 라벨(11px · 0.2em) / 제목 #111 semibold / 본문 #555 13px · 170%
 *  · 상자: 각진 상자, 선 #E5E5E5, 강조는 #111 선
 *  · 버튼: 앱 공용 buttonTone
 *  · 분석 중: AnalyzingMotion (앱 '얼굴 정밀 분석' 모션과 같은 결)
 * 사진은 브라우저 안에서만 분석하고 어디에도 보내지 않는다.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, type Variants } from 'motion/react';
import { AlertCircle, Check, ChevronDown, ImagePlus, Lock, RotateCcw, ScanFace, Sun, Sparkles, UserRound, X } from 'lucide-react';
import { detectLandmarks, type LandmarkPoint } from '@/components/new/useFaceLandmarks';
import { TONE_BY_KEY } from '@/components/personalColor/tones';
import { btnPrimary, btnSecondarySm } from '@/components/ui/buttonTone';
import {
  REGION_LABEL, chroma, collectSamples, itaClass, pixelsAround,
  DEFAULT_WHITE_MODE, type Axes, type FitRow, type Img, type RGB, type RegionKey, type Samples, type WhiteMode,
} from '@/lib/personal-color/analyze';
import { LIGHT_FIX_LABEL, SEASON_KO, analyze, verdictOf, type Analysis } from '@/lib/personal-color/skinIris';
import { FaceAnalysisCapture } from '@/components/3way/FaceAnalysisCapture';
import { AnalyzingMotion } from './AnalyzingMotion';
import { PairDraping } from './PairDraping';
import { VirtualDraping } from './VirtualDraping';
import { customerNotices } from './customerNotices';
import { toneColors } from './pccs';

const MAX_SIDE = 1600;

const LABEL_KO: Record<string, string> = {
  Warm: '웜', Neutral: '뉴트럴', Cool: '쿨',
  Light: '밝음', Medium: '중간', Dark: '어두움',
  Soft: '부드러움', Clear: '선명', Low: '낮음', High: '높음',
};

const WHITE_MODES: { key: WhiteMode; label: string }[] = [
  { key: 'cape', label: '흰 케이프' },
  { key: 'sclera', label: '눈 흰자' },
  { key: 'manual', label: '흰 물체 찍기' },
  { key: 'none', label: '보정 안 함' },
];
const WHITE_USED_LABEL: Record<WhiteMode, string> = { sclera: '눈 흰자', cape: '흰 케이프', manual: '직접 찍은 흰 물체', none: '없음' };

const TIPS = [
  { icon: UserRound, title: '정면', desc: '얼굴이 화면 가운데' },
  { icon: Sparkles, title: '민낯', desc: '화장·필터 없이' },
  { icon: Sun, title: '자연광', desc: '흰 조명, 그림자 없이' },
  { icon: ScanFace, title: '이마·눈', desc: '앞머리 넘기고 눈 크게' },
];

const toneShort = (key: keyof typeof TONE_BY_KEY) => TONE_BY_KEY[key].subtitle.split(' · ')[0];

/** 결과가 아래로 차례차례 올라오는 모션 */
const list: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.12 } } };
const item: Variants = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } } };

type Phase = 'idle' | 'analyzing' | 'done' | 'fail';

export function PersonalColorAutoAnalysis({ onResult, initialPhotoUrl, inConsult = false, onClose }: {
  /** 분석이 끝나거나 보정 방식을 바꿀 때마다 결과를 알려 준다 (앱 상담 화면에서 저장용) */
  onResult?: (result: Analysis) => void;
  /** 상담에서 이미 찍은 얼굴 사진 — 주면 열자마자 그 사진으로 분석한다 */
  initialPhotoUrl?: string | null;
  /** 고객이 보는 화면 (상담 · 시험 화면 기본) — 고객이 함께 보므로 시험용 칸·측정 숫자·내부 말을 숨긴다 */
  inConsult?: boolean;
  /** 오른쪽 위 닫기 버튼 */
  onClose?: () => void;
}) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [failMsg, setFailMsg] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [points, setPoints] = useState<LandmarkPoint[] | null>(null);
  const [samples, setSamples] = useState<Samples | null>(null);
  const [mode, setMode] = useState<WhiteMode>(DEFAULT_WHITE_MODE);
  const [manualWhite, setManualWhite] = useState<{ x: number; y: number; px: RGB[] } | null>(null);
  const [showMarks, setShowMarks] = useState(true);
  const photoRef = useRef<HTMLCanvasElement | null>(null);
  const [photo, setPhoto] = useState<HTMLCanvasElement | null>(null);
  const imgRef = useRef<Img | null>(null);
  const viewRef = useRef<HTMLCanvasElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const result: Analysis | null = useMemo(
    () => (samples ? analyze(samples, mode, manualWhite?.px ?? null) : null),
    [samples, mode, manualWhite],
  );

  useEffect(() => { if (result && phase === 'done') onResult?.(result); }, [result, phase, onResult]);
  // 사진 주소 정리
  useEffect(() => () => { if (photoUrl) URL.revokeObjectURL(photoUrl); }, [photoUrl]);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPhotoUrl(url);
    setPoints(null);
    setSamples(null);
    setManualWhite(null);
    setPhase('analyzing');
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('사진을 열지 못했어요'));
        el.src = url;
      });
      const k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      const ctx = c.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(img, 0, 0, c.width, c.height);
      photoRef.current = c;
      setPhoto(c);
      imgRef.current = { width: c.width, height: c.height, data: ctx.getImageData(0, 0, c.width, c.height).data };
      setSize({ w: c.width, h: c.height });
      const lms = await detectLandmarks(url);
      if (!lms) { setFailMsg('얼굴을 찾지 못했어요. 한 사람만, 정면을 본 사진으로 다시 해 주세요.'); setPhase('fail'); return; }
      const smp = collectSamples(imgRef.current, lms);
      // 얼굴은 찾았는데 피부색을 못 읽은 경우
      if (!analyze(smp, mode, null)) { setFailMsg('피부 색을 읽지 못했어요. 얼굴이 더 크게 나온 사진으로 다시 해 주세요.'); setPhase('fail'); return; }
      setPoints(lms);
      setSamples(smp);
    } catch (e) {
      console.error(e);
      setFailMsg('사진을 열지 못했어요. 다른 사진으로 다시 해 주세요.');
      setPhase('fail');
    }
  };
  // 고객 화면에서 사진 없이 열면 촬영 화면부터 보여 준다 (직원용은 파일 올리기 칸)
  const useCamera = inConsult && !initialPhotoUrl;
  const pickFile = () => { if (useCamera) setPhase('idle'); else fileRef.current?.click(); };
  const pickLabel = useCamera ? '다시 찍기' : '다른 사진';

  // 상담에서 찍은 사진이 있으면 바로 분석
  const started = useRef(false);
  useEffect(() => {
    if (!initialPhotoUrl || started.current) return;
    started.current = true;
    fetch(initialPhotoUrl)
      .then((r) => r.blob())
      .then((b) => onFile(new File([b], 'face.jpg', { type: b.type || 'image/jpeg' })))
      .catch((e) => { console.error('촬영 사진을 불러오지 못했어요', e); setFailMsg('사진을 열지 못했어요. 다른 사진으로 다시 해 주세요.'); setPhase('fail'); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPhotoUrl]);
  const onFinish = useCallback(() => setPhase('done'), []);

  // 결과 화면 사진 + 잰 부위 — 점선 네모 → 동그라미 → 지시선 순서로 그려지며 나타남 (같은 사진은 한 번만)
  const marksAnim = useRef<{ samples: Samples; start: number } | null>(null);
  useEffect(() => {
    const view = viewRef.current, photo = photoRef.current;
    if (phase !== 'done' || !view || !photo || !samples) return;
    view.width = photo.width;
    view.height = photo.height;
    const ctx = view.getContext('2d')!;
    const u = Math.max(1, photo.width / 500);
    const ease = (t: number) => 1 - (1 - t) ** 3;
    const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

    // 이름표 — 반투명 흰 박스 + 검정 글씨 (읽은 색 칩은 있을 때만)
    const font = `600 ${10.5 * u}px -apple-system, 'Noto Sans KR', sans-serif`;
    ctx.font = font;
    const tag = (text: string, x: number, y: number, align: 'left' | 'right', swatch: string | undefined, a: number) => {
      ctx.save();
      ctx.globalAlpha = a; ctx.font = font; ctx.textBaseline = 'middle';
      const pad = 5 * u, sw = swatch ? 12 * u : 0;
      const w = ctx.measureText(text).width + pad * 2 + sw, h = 17 * u;
      const x0 = (align === 'left' ? x : x - w) + (align === 'left' ? -1 : 1) * (1 - a) * 6 * u;
      ctx.fillStyle = 'rgba(255,255,255,0.82)'; ctx.fillRect(x0, y - h / 2, w, h);
      if (swatch) {
        ctx.fillStyle = swatch; ctx.fillRect(x0 + pad, y - 4 * u, 8 * u, 8 * u);
        ctx.strokeStyle = 'rgba(17,17,17,0.25)'; ctx.lineWidth = 0.8 * u; ctx.strokeRect(x0 + pad, y - 4 * u, 8 * u, 8 * u);
      }
      ctx.fillStyle = '#111111'; ctx.fillText(text, x0 + pad + sw, y + 0.5 * u);
      ctx.restore();
    };
    // 네모 테두리를 왼쪽 위부터 시계 방향으로 t 만큼만 그림
    const rectPart = (x: number, y: number, w: number, h: number, t: number) => {
      const pts = [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
      let left = 2 * (w + h) * t;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let i = 1; i < 5 && left > 0; i++) {
        const seg = i % 2 ? w : h, k = Math.min(1, left / seg);
        ctx.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k);
        left -= seg;
      }
      ctx.stroke();
    };

    // 그릴 순서표 — 각 항목은 시작 시각(ms)·길이(ms)·그리기(0~1)
    const steps: { t0: number; dur: number; draw: (t: number) => void }[] = [];
    if (showMarks) {
      // 대표님과 정한 측정 표시 — 점선 네모(머리) → 동그라미(이마·볼·입술) → 지시선(눈썹·눈동자·흰자).
      // 판정에는 피부와 눈동자만 쓰지만, 이 그림은 잰 자리를 모두 보여 준다. 계산식을 바꿔도 이 효과는 유지한다.
      const POINTED: RegionKey[] = ['brow', 'iris', 'sclera'];
      const rects = samples.markers.filter((m) => !POINTED.includes(m.key) && m.r === undefined);
      const ORDER: RegionKey[] = ['forehead', 'cheekL', 'cheekR', 'lip'];
      const rank = (k: RegionKey) => (ORDER.includes(k) ? ORDER.indexOf(k) : ORDER.length);
      const circles = samples.markers.filter((m) => !POINTED.includes(m.key) && m.r !== undefined)
        .sort((p, q) => rank(p.key) - rank(q.key));
      const named = new Set<RegionKey>();
      const NAMED: RegionKey[] = ['cheekL', 'cheekR', 'forehead', 'hair'];

      // 1) 점선 네모 (머리카락)
      rects.forEach((m, i) => {
        const t0 = i * 120, needName = NAMED.includes(m.key) && !named.has(m.key);
        if (needName) named.add(m.key);
        steps.push({ t0, dur: 500, draw: (t) => {
          ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.4 * u;
          ctx.setLineDash(m.key === 'hair' ? [5 * u, 4 * u] : []);
          rectPart(m.x, m.y, m.w ?? 0, m.h ?? 0, ease(t));
          ctx.setLineDash([]);
        } });
        if (needName) steps.push({ t0: t0 + 420, dur: 260, draw: (t) => tag(REGION_LABEL[m.key], m.x, m.y - 11 * u, 'left', undefined, ease(t)) });
      });
      // 2) 동그라미 (이마·볼·입술)
      const c0 = rects.length ? 450 + rects.length * 120 : 0;
      circles.forEach((m, i) => {
        const t0 = c0 + i * 150, needName = NAMED.includes(m.key) && !named.has(m.key);
        if (needName) named.add(m.key);
        steps.push({ t0, dur: 520, draw: (t) => {
          ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.4 * u;
          ctx.beginPath(); ctx.arc(m.x, m.y, m.r ?? 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ease(t)); ctx.stroke();
        } });
        if (needName) steps.push({ t0: t0 + 420, dur: 260, draw: (t) => tag(REGION_LABEL[m.key], m.x + (m.r ?? 0) + 4 * u, m.y, 'left', undefined, ease(t)) });
      });

      // 3) 눈썹·눈동자·흰자 — 점이 찍히고 → 선이 비스듬히 뻗고 → 이름표 (작은 원 여러 개는 물고기처럼 보여서 안 씀)
      const faceMidX = photo.width / 2;
      const centerOf = (key: RegionKey, side: 'L' | 'R') => {
        const ms = samples.markers.filter((m) => m.key === key && (side === 'L' ? m.x < faceMidX : m.x >= faceMidX));
        if (!ms.length) return null;
        return { x: ms.reduce((a, m) => a + m.x, 0) / ms.length, y: ms.reduce((a, m) => a + m.y, 0) / ms.length };
      };
      // 선 방향 — 얼굴 폭(두 볼 사이) 기준으로 비스듬히 얼굴 바깥으로 (눈썹: 왼쪽 위, 눈동자: 왼쪽 아래, 흰자: 오른쪽 위)
      const cheekL = centerOf('cheekL', 'L'), cheekR = centerOf('cheekR', 'R');
      const fw = cheekL && cheekR ? Math.abs(cheekR.x - cheekL.x) : photo.width * 0.42;
      const leaders: { key: RegionKey; side: 'L' | 'R'; dx: number; dy: number }[] = [
        { key: 'brow', side: 'L', dx: -0.35, dy: -0.37 },
        { key: 'iris', side: 'L', dx: -0.6, dy: 0.21 },
        { key: 'sclera', side: 'R', dx: 0.35, dy: -0.5 },
      ];
      const l0 = c0 + Math.max(0, circles.length - 1) * 150 + 450;
      leaders.forEach(({ key, side, dx, dy }, i) => {
        const c = centerOf(key, side) ?? centerOf(key, side === 'L' ? 'R' : 'L');
        if (!c) return;
        const label = REGION_LABEL[key], swatch = result?.regions[key]?.hex;
        const tagW = ctx.measureText(label).width + 10 * u + (swatch ? 12 * u : 0);
        // 선 끝 — 이름표가 사진 밖으로 나가지 않게 가둔다
        const ex = side === 'L'
          ? Math.max(tagW + 8 * u, c.x + dx * fw)
          : Math.min(photo.width - tagW - 8 * u, c.x + dx * fw);
        const ey = Math.min(photo.height - 14 * u, Math.max(14 * u, c.y + dy * fw));
        const t0 = l0 + i * 260;
        steps.push({ t0, dur: 220, draw: (t) => {
          ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(c.x, c.y, 3 * u * (t < 1 ? 1 + 0.6 * Math.sin(Math.PI * t) : 1) * Math.min(1, t * 2), 0, Math.PI * 2); ctx.fill();
        } });
        steps.push({ t0: t0 + 150, dur: 420, draw: (t) => {
          const k = ease(t);
          ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1 * u;
          ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + (ex - c.x) * k, c.y + (ey - c.y) * k); ctx.stroke();
        } });
        steps.push({ t0: t0 + 520, dur: 260, draw: (t) => tag(label, side === 'L' ? ex - 2 * u : ex + 2 * u, ey, side === 'L' ? 'right' : 'left', swatch, ease(t)) });
      });
    }
    const total = steps.reduce((a, st) => Math.max(a, st.t0 + st.dur), 0);

    const render = (ms: number) => {
      ctx.clearRect(0, 0, view.width, view.height);
      ctx.drawImage(photo, 0, 0);
      for (const st of steps) {
        const t = clamp01((ms - st.t0) / st.dur);
        if (t > 0) st.draw(t);
      }
      if (manualWhite && mode === 'manual') {
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.5 * u;
        ctx.beginPath(); ctx.arc(manualWhite.x, manualWhite.y, 12 * u, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#111111'; ctx.lineWidth = 1 * u;
        ctx.beginPath(); ctx.arc(manualWhite.x, manualWhite.y, 14 * u, 0, Math.PI * 2); ctx.stroke();
      }
    };

    // 같은 사진이면 이어서(또는 완성된 채로), 새 사진이면 처음부터
    if (marksAnim.current?.samples !== samples) marksAnim.current = { samples, start: performance.now() };
    const start = marksAnim.current.start;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce || performance.now() - start >= total) { render(Infinity); return; }
    let raf = 0;
    const loop = (now: number) => {
      const ms = now - start;
      render(ms);
      if (ms < total) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase, samples, showMarks, manualWhite, mode, result]);

  const onPhotoClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (mode !== 'manual' || !imgRef.current || !viewRef.current) return;
    const rect = viewRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * imgRef.current.width;
    const y = ((e.clientY - rect.top) / rect.height) * imgRef.current.height;
    setManualWhite({ x, y, px: pixelsAround(imgRef.current, x, y, Math.max(6, imgRef.current.width / 80)) });
  };

  const notices = !result ? [] : inConsult ? customerNotices(result.warnings) : result.warnings;

  // 시험 화면에서만 고른다 — 상담에서는 항상 흰 케이프 (못 읽으면 분석이 알아서 눈 흰자를 쓴다)
  const modePicker = (
    <div>
      <p className="text-[11px] tracking-[0.2em] text-[#999999]">LIGHT CORRECTION · 조명 보정</p>
      <div className="grid grid-cols-4 mt-2 border border-[#E5E5E5]">
        {WHITE_MODES.map((m) => (
          <button key={m.key} type="button" onClick={() => setMode(m.key)}
            className={`h-10 text-[12.5px] border-r last:border-r-0 border-[#E5E5E5] transition-colors ${mode === m.key ? 'bg-[#111111] text-white font-semibold' : 'text-[#777777] hover:text-[#111111]'}`}>
            {m.label}
          </button>
        ))}
      </div>
    </div>
  );

  if (useCamera && phase === 'idle') {
    return <FaceAnalysisCapture layout="editorial" askSide={false} capeGuide onBack={onClose ?? (() => history.back())} onPhoto={(file) => void onFile(file)} />;
  }

  return (
    <div className="min-h-screen bg-white text-[#111111]">
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
      {onClose && (
        <button type="button" aria-label="닫기" onClick={onClose}
          className="fixed top-5 right-5 z-20 w-10 h-10 bg-white inline-flex items-center justify-center border border-[#E5E5E5] text-[#777777] hover:border-[#111111] hover:text-[#111111] transition-colors">
          <X className="w-4 h-4" strokeWidth={1.5} />
        </button>
      )}
      <div className="max-w-6xl mx-auto px-6 md:px-10 pt-20 pb-32">
        {/* 머리말 */}
        <motion.header initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="text-center mb-12">
          <p className="text-xs tracking-[0.2em] text-[#999999] uppercase mb-3">{phase === 'analyzing' ? 'Analyzing' : phase === 'done' ? 'Result' : 'AI Personal Color'}</p>
          <h1 className="font-semibold text-[#111111] tracking-[-0.02em] mb-4" style={{ fontSize: 28, lineHeight: 1.3 }}>
            {phase === 'analyzing' ? '피부색을 읽고 있어요' : phase === 'done' ? '퍼스널컬러 분석 결과' : '퍼스널컬러 자동 분석'}
          </h1>
          <div className="w-10 h-px bg-[#111111] mx-auto mb-4" />
          <p className="text-[13px] text-[#555555] leading-[170%]">
            {phase === 'analyzing' ? '보통 5초 안에 끝나요. 화면을 그대로 두세요.'
              : phase === 'done' ? (inConsult ? '어울리는 색을 얼굴에 대어 보며 함께 비교해 볼게요.' : '자동 결과를 보고, 가상 드레이핑으로 한 번 더 확인해 주세요.')
                : '얼굴 사진 한 장으로 웜톤인지 쿨톤인지 보고, 어울리는 계절 후보를 찾아요.'}
          </p>
        </motion.header>

        {/* 1. 사진 올리기 */}
        {phase === 'idle' && !initialPhotoUrl && (
          <motion.div variants={list} initial="hidden" animate="show" className="max-w-lg mx-auto">
            <motion.button variants={item} type="button" onClick={pickFile}
              className="group relative w-full aspect-[4/5] border border-dashed border-[#CCCCCC] hover:border-[#111111] bg-[#FAFAFA] flex flex-col items-center justify-center gap-4 transition-colors">
              <span className="absolute left-3 top-3 w-5 h-5 border-l-2 border-t-2 border-[#111111]" />
              <span className="absolute right-3 bottom-3 w-5 h-5 border-r-2 border-b-2 border-[#111111]" />
              <span className="w-14 h-14 border border-[#111111] inline-flex items-center justify-center group-hover:bg-[#111111] group-hover:text-white transition-colors">
                <ImagePlus className="w-6 h-6" strokeWidth={1.4} />
              </span>
              <span className="text-[15px] font-semibold">얼굴 사진 올리기</span>
              <span className="text-[12px] text-[#999999]">눌러서 사진을 고르세요 · JPG · PNG</span>
            </motion.button>
            <motion.ul variants={item} className="grid grid-cols-4 border-t-2 border-[#111111] mt-5">
              {TIPS.map((t, i) => (
                <li key={t.title} className="px-1 pt-3 pb-1 text-center border-r last:border-r-0 border-[#E5E5E5]">
                  <p className="text-[11px] tracking-[0.14em] text-[#999999]">{String(i + 1).padStart(2, '0')}</p>
                  <t.icon className="w-4 h-4 mx-auto mt-2 text-[#111111]" strokeWidth={1.5} />
                  <p className="mt-1.5 text-[13px] font-semibold">{t.title}</p>
                  <p className="mt-0.5 text-[11px] text-[#999999] leading-[150%]">{t.desc}</p>
                </li>
              ))}
            </motion.ul>
            {!inConsult && <motion.div variants={item} className="mt-10">{modePicker}</motion.div>}
            <motion.div variants={item}>
              <button type="button" onClick={pickFile} className={`w-full mt-10 ${btnPrimary}`}>사진 고르기</button>
              <p className="flex items-center justify-center gap-1.5 text-[12px] text-[#777777] mt-6">
                <Lock className="w-3 h-3" strokeWidth={1.5} />사진은 이 기기 안에서만 분석하고 저장하지 않아요.
              </p>
            </motion.div>
          </motion.div>
        )}

        {/* 2. 분석 중 */}
        {phase === 'analyzing' && photoUrl && size.w > 0 && (
          <div className="max-w-lg mx-auto">
            <AnalyzingMotion photoUrl={photoUrl} size={size} points={points} samples={samples} result={result} onFinish={onFinish} simple={inConsult} />
          </div>
        )}

        {/* 실패 */}
        {phase === 'fail' && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="max-w-lg mx-auto border border-[#111111] p-8 text-center">
            <AlertCircle className="w-6 h-6 mx-auto" strokeWidth={1.4} />
            <p className="text-[15px] font-semibold mt-4">{failMsg}</p>
            <p className="text-[13px] text-[#777777] mt-2 leading-[170%]">정면 · 민낯 · 밝은 곳에서 얼굴이 크게 나온 사진이 좋아요.</p>
            <button type="button" onClick={pickFile} className={`w-full mt-8 ${btnPrimary}`}>{useCamera ? '다시 찍기' : '다른 사진 고르기'}</button>
          </motion.div>
        )}

        {/* 3. 결과 */}
        {phase === 'done' && samples && result && (
          <>
          <div className="grid lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] gap-12">
            <motion.aside initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5 }} className="lg:sticky lg:top-6 self-start">
              <div className="relative ring-1 ring-[#E5E5E5]">
                <canvas ref={viewRef} onClick={onPhotoClick} className={`block w-full h-auto ${mode === 'manual' ? 'cursor-crosshair' : ''}`} />
                <span className="absolute left-3 top-3 w-5 h-5 border-l-2 border-t-2 border-white pointer-events-none" />
              </div>
              {mode === 'manual' && <p className="text-[12px] text-[#111111] mt-3 font-semibold">사진에서 흰 종이 · 흰 옷 · 흰 벽을 눌러 주세요.</p>}
              {/* 상담에서 찍은 사진으로 열었을 때는 사진을 바꾸지 않는다 */}
              {(!inConsult || !initialPhotoUrl) && (
              <div className="flex items-center justify-between mt-4">
                {inConsult ? <span /> : <Toggle on={showMarks} onChange={setShowMarks} label="측정 부위 보기" />}
                <button type="button" onClick={pickFile} className={btnSecondarySm}><RotateCcw className="w-3.5 h-3.5" strokeWidth={1.6} />{pickLabel}</button>
              </div>
              )}
              {!inConsult && <div className="mt-8">{modePicker}</div>}
              {!inConsult && <RegionTable result={result} />}
            </motion.aside>

            <motion.div variants={list} initial="hidden" animate="show" className="min-w-0">
              {notices.length > 0 && (
                <motion.div variants={item} className="border-l-2 border-[#111111] bg-[#FAFAFA] px-5 py-4 mb-8">
                  {notices.map((w) => <p key={w} className="text-[13px] text-[#555555] leading-[170%]">· {w}</p>)}
                </motion.div>
              )}
              <motion.div variants={item}><ToneHero result={result} inConsult={inConsult} /></motion.div>
              <motion.div variants={item} className="mt-14"><Metrics result={result} inConsult={inConsult} /></motion.div>
              {/* 두 방식 비교는 시험 화면에서만 — 상담(inConsult)에서는 결과 하나만 보여 준다 */}
              {!inConsult && <motion.div variants={item} className="mt-16"><MethodCompare result={result} /></motion.div>}
            </motion.div>
          </div>
          <motion.div variants={list} initial="hidden" animate="show" className="mt-28">
            <motion.div variants={item} ><VirtualDraping photo={photo} samples={samples} result={result} simple={inConsult} /></motion.div>
            {!inConsult && <motion.div variants={item} className="mt-16 max-w-[660px]"><PairDraping key={photoUrl} photo={photo} samples={samples} result={result} /></motion.div>}
            <motion.div variants={item} className="mt-24"><HairFit result={result} inConsult={inConsult} /></motion.div>
          </motion.div>
          </>
        )}
      </div>
    </div>
  );
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="inline-flex items-center gap-2 text-[12.5px] text-[#555555]">
      <span className={`relative w-8 h-[18px] rounded-full transition-colors ${on ? 'bg-[#111111]' : 'bg-[#DDDDDD]'}`}>
        <span className={`absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white transition-all ${on ? 'left-[16px]' : 'left-[2px]'}`} />
      </span>
      {label}
    </button>
  );
}

const SectionHead = ({ en, ko, desc }: { en: string; ko: string; desc?: string }) => (
  <>
    <p className="text-[11px] tracking-[0.2em] text-[#999999] uppercase">{en}</p>
    <h2 className="text-lg font-semibold text-[#111111] tracking-[-0.01em] mt-2">{ko}</h2>
    {desc && <p className="text-[13px] text-[#555555] leading-[170%] mt-2">{desc}</p>}
  </>
);

/** 시험용 — 지금 방식(v2)과 예전 방식(v1) 결과를 나란히 */
function MethodCompare({ result }: { result: Analysis }) {
  const sides = [
    { name: '지금 방식', uses: '얼굴 전체 피부 70% · 눈동자 30%', r: { ...result, warm: result.verdict.warm } },
    { name: '예전 방식', uses: '볼·이마 피부 · 머리 · 눈썹 · 눈동자 · 입술', r: { ...result.old, warm: verdictOf(result.old.axes, result.old.tones).warm } },
  ];
  const axisRows: { name: string; key: keyof Axes; left: string; right: string }[] = [
    { name: '색온도', key: 'cool', left: '웜', right: '쿨' },
    { name: '명도', key: 'deep', left: '밝음', right: '어두움' },
    { name: '채도', key: 'soft', left: '선명', right: '부드러움' },
    { name: '대비감', key: 'contrast', left: '낮음', right: '높음' },
  ];
  const [a, b] = sides.map((x) => x.r);
  const desc = a.warm !== b.warm ? '두 방식의 웜·쿨이 달라요. 드레이핑으로 꼭 확인해 주세요.'
    : a.tones[0].key === b.tones[0].key ? '두 방식의 결과가 같아요.' : '웜·쿨은 같고 가까운 톤이 달라요.';
  return (
    <section>
      <SectionHead en="Compare" ko="예전 방식과 비교" desc={desc} />
      <div className="grid sm:grid-cols-2 gap-3 mt-6">
        {sides.map(({ name, uses, r }) => (
          <div key={name} className="border border-[#E5E5E5] px-6 py-6">
            <p className="text-[14px] font-semibold">{name}</p>
            <p className="text-[12.5px] text-[#777777] mt-1">{uses}</p>
            <p className="text-[24px] font-semibold tracking-[-0.02em] mt-5">{r.warm ? '웜톤' : '쿨톤'}</p>
            <p className="text-[13px] text-[#555555] mt-1">가까운 톤 {toneShort(r.tones[0].key)} · {toneShort(r.tones[1].key)}</p>
            <div className="mt-5 pt-3 border-t border-[#E5E5E5]">
              {axisRows.map((x) => (
                <div key={x.key} className="flex items-center gap-3 py-1.5 text-[12.5px]">
                  <span className="w-12 shrink-0">{x.name}</span>
                  <span className="w-10 shrink-0 text-right text-[#777777]">{x.left}</span>
                  <Scale v={r.axes[x.key]} />
                  <span className="w-12 shrink-0 text-[#777777]">{x.right}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/** 결과 — 가장 잘 맞는 웜·쿨을 크게, 계절은 후보 둘로 */
function ToneHero({ result, inConsult }: { result: Analysis; inConsult: boolean }) {
  const [open, setOpen] = useState(false);
  const { warm, clear, seasons } = result.verdict;
  return (
    <section className="border border-[#111111] p-8 md:p-10">
      <p className="text-[11px] tracking-[0.2em] text-[#999999]">{inConsult ? 'YOUR COLOR · 어울리는 색' : 'WARM · COOL 자동 판정'}</p>
      <p className="text-[40px] leading-[1.1] tracking-[-0.03em] mt-3" style={{ fontWeight: 300 }}>{warm ? '웜톤' : '쿨톤'}{clear ? ' 쪽' : '에 조금 가까움'}</p>
      <div className="flex items-center gap-3 mt-6">
        <span className="text-[12px] text-[#777777]">웜</span>
        <Scale v={result.axes.cool} delay={0.3} marks={[30, 70]} />
        <span className="text-[12px] text-[#777777]">쿨</span>
      </div>
      <p className="flex items-start gap-2 text-[13px] mt-5 text-[#111111] leading-[170%]">
        {clear ? <Check className="w-4 h-4 mt-[3px] shrink-0" strokeWidth={2} /> : <AlertCircle className="w-4 h-4 mt-[3px] shrink-0" strokeWidth={1.8} />}
        {inConsult
          ? (clear ? `${warm ? '따뜻한' : '시원한'} 색이 잘 어울려 보여요. 아래 두 계절의 색을 함께 비교해 볼게요.` : '따뜻한 색과 시원한 색의 가운데에 가까워요. 골드와 실버부터 함께 비교해 볼게요.')
          : clear
          ? `${warm ? '웜' : '쿨'} 쪽이 뚜렷해요. 아래 두 계절부터 드레이프로 비교해 주세요.`
          : '웜과 쿨의 가운데에 가까워 애매해요. 골드·실버 천부터 직접 확인해 주세요.'}
      </p>

      <div className="grid sm:grid-cols-2 gap-3 mt-7">
        {seasons.map(({ season, tone }, i) => (
          <div key={season} className={`border px-5 py-5 ${i === 0 ? 'border-[#111111]' : 'border-[#E5E5E5]'}`}>
            <p className="text-[12px] text-[#777777]">{i === 0 ? '먼저 볼 계절' : '함께 비교할 계절'}</p>
            <p className="text-[22px] font-semibold tracking-[-0.01em] mt-1">{SEASON_KO[season]}</p>
            <div className="grid grid-cols-4 h-7 mt-4">
              {toneColors(tone).map((c, k) => (
                <motion.span key={c + k} style={{ background: c, originY: 1 }} initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.5, delay: 0.3 + k * 0.04, ease: [0.22, 1, 0.36, 1] }} />
              ))}
            </div>
            <p className="text-[13px] text-[#555555] mt-3">이 계절에서 가까운 톤 · {toneShort(tone)}</p>
          </div>
        ))}
      </div>
      {!inConsult && (
        <p className="text-[12.5px] text-[#777777] leading-[170%] mt-5">
          시험 얼굴 50장에서 전문가 답과 웜·쿨은 67%, 계절은 32% 같았어요. 계절과 12톤은 참고만 하고 드레이프로 정해 주세요.
        </p>
      )}

      {!inConsult && (
      <button type="button" onClick={() => setOpen(!open)} className="mt-6 h-9 text-[12.5px] text-[#777777] hover:text-[#111111] inline-flex items-center gap-1 transition-colors">
        {open ? '12톤 순서 접기' : '12톤 가까운 순서 보기'}
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} strokeWidth={1.6} />
      </button>
      )}
      {open && (
        <div className="mt-2 pt-4 border-t border-[#E5E5E5]">
          {result.tones.map((t, i) => (
            <div key={t.key} className="flex items-center gap-4 py-2">
              <span className="w-6 text-[12px] text-[#999999] tabular-nums">{i + 1}</span>
              <span className="w-3 h-3 shrink-0" style={{ background: toneColors(t.key)[0] }} />
              <span className={`w-28 text-[14px] ${i === 0 ? 'font-semibold text-[#111111]' : 'text-[#555555]'}`}>{t.name}</span>
              <span className="relative flex-1 h-[2px] bg-[#EEEEEE]">
                <span className="absolute left-0 top-0 h-full" style={{ background: i === 0 ? '#111111' : '#BBBBBB', width: `${Math.round(t.pct)}%` }} />
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/** 색온도·명도·채도·대비감 + 피부 Lab */
function Metrics({ result, inConsult }: { result: Analysis; inConsult: boolean }) {
  const { axes, labels, skin } = result;
  const { iris } = result.regions;
  const rows = [
    { en: 'Temperature', name: '색온도', label: labels.temp, v: axes.cool, left: '웜', right: '쿨', how: `피부 노란 기운 b* ${skin.lab.b.toFixed(1)}${iris ? ` · 눈동자 b* ${iris.lab.b.toFixed(1)}` : ''}` },
    { en: 'Value', name: '명도', label: labels.value, v: axes.deep, left: '밝음', right: '어두움', how: `피부 L* ${skin.lab.L.toFixed(1)}${iris ? ` · 눈동자 L* ${iris.lab.L.toFixed(1)}` : ''}` },
    { en: 'Chroma', name: '채도', label: labels.chroma, v: axes.soft, left: '선명', right: '부드러움', how: `피부 C* ${chroma(skin.lab).toFixed(1)}${iris ? ` · 눈동자 C* ${chroma(iris.lab).toFixed(1)}` : ''}` },
    { en: 'Contrast', name: '대비감', label: labels.contrast, v: axes.contrast, left: '낮음', right: '높음', how: iris ? `피부와 눈동자 밝기 차 ${(skin.lab.L - iris.lab.L).toFixed(1)} · 톤 판정에는 안 써요` : '눈동자를 못 읽어 재지 못했어요' },
  ];
  const soft = (t: string) => (inConsult && t === '어두움' ? '깊음' : t);
  // 고객 화면에는 숫자 대신 무엇을 본 것인지 적는다
  const plain = ['피부와 눈동자에 따뜻한 기운이 도는지 봐요', '피부와 눈동자가 밝은지 깊은지 봐요', '피부와 눈동자 색이 맑은지 차분한지 봐요', '피부와 눈동자의 밝기 차이를 봐요'];
  return (
    <section>
      <SectionHead en="Analysis" ko="분석 항목" desc={inConsult ? '얼굴 피부색과 눈동자 색을 함께 살펴봤어요.' : '얼굴 전체 피부 70%와 눈동자 30%로 재요. 시험 얼굴로 맞춘 임시 기준이에요.'} />
      <div className="grid md:grid-cols-2 gap-3 mt-6">
        {rows.map((r, i) => (
          <div key={r.name} className="border border-[#E5E5E5] px-6 py-5">
            <p className="text-[11px] tracking-[0.2em] text-[#999999] uppercase">{r.en} · {r.name}</p>
            <p className="mt-2 flex items-baseline gap-2">
              <span className="text-[22px] font-semibold tracking-[-0.01em]">{soft(LABEL_KO[r.label] ?? r.label)}</span>
              {!inConsult && <span className="text-[12px] text-[#999999]">{r.label}</span>}
            </p>
            <div className="flex items-center gap-3 mt-4">
              <span className="text-[11px] text-[#999999] w-10">{r.left}</span>
              <Scale v={r.v} delay={0.2 + i * 0.08} />
              <span className="text-[11px] text-[#999999] w-12 text-right">{soft(r.right)}</span>
            </div>
            <p className="text-[12px] text-[#999999] mt-3 tabular-nums">{inConsult ? plain[i] : r.how}</p>
          </div>
        ))}
      </div>
      {!inConsult && (
      <div className="border border-[#E5E5E5] px-6 py-5 mt-3 flex items-center gap-5">
        <span className="w-14 h-14 shrink-0 ring-1 ring-[#E5E5E5]" style={{ background: skin.hex }} />
        <div className="min-w-0">
          <p className="text-[11px] tracking-[0.2em] text-[#999999]">SKIN · 피부색 L*a*b*</p>
          <p className="text-[18px] font-semibold mt-1 tabular-nums">
            L* {skin.lab.L.toFixed(1)} <span className="text-[#DDDDDD] font-light mx-1">/</span> a* {skin.lab.a.toFixed(1)} <span className="text-[#DDDDDD] font-light mx-1">/</span> b* {skin.lab.b.toFixed(1)}
          </p>
          <p className="text-[12px] text-[#999999] mt-1">ITA {result.ita.toFixed(1)}° ({itaClass(result.ita)}) · {skin.hex.toUpperCase()} · 얼굴 전체 {skin.n.toLocaleString()}개 점</p>
        </div>
      </div>
      )}
    </section>
  );
}

/** 0~1 위치 막대 — 눈금 두 개가 세 구간(낮음/중간/높음) 경계 */
function Scale({ v, delay = 0, marks = [38, 62] }: { v: number; delay?: number; marks?: number[] }) {
  return (
    <div className="relative flex-1 h-4">
      <div className="absolute top-[7px] left-0 right-0 h-[2px] bg-[#EEEEEE]" />
      {marks.map((p) => <div key={p} className="absolute top-1 w-px h-2 bg-[#CCCCCC]" style={{ left: `${p}%` }} />)}
      <motion.div className="absolute top-[2px] w-3 h-3 rounded-full bg-[#111111] ring-2 ring-white"
        initial={{ left: 'calc(50% - 6px)', opacity: 0 }} animate={{ left: `calc(${Math.round(v * 100)}% - 6px)`, opacity: 1 }}
        transition={{ duration: 0.9, delay, ease: [0.22, 1, 0.36, 1] }} />
    </div>
  );
}

/** 헤어컬러 적합도 */
function HairFit({ result, inConsult }: { result: Analysis; inConsult: boolean }) {
  const top = result.tones[0].key;
  const groups: [string, string, FitRow[]][] = [['Level', '명도', result.hair.value], ['Hue', '색상', result.hair.hue], ['Chroma', '채도', result.hair.chroma]];
  return (
    <section>
      <SectionHead en="Hair Color" ko={inConsult ? '어울리는 헤어컬러' : '헤어컬러 적합도'} desc={inConsult ? '막대가 길수록 잘 어울려요.' : undefined} />
      <div className="grid md:grid-cols-3 gap-3 mt-6">
        {groups.map(([en, name, rows]) => {
          const max = Math.max(...rows.map((x) => x.pct));
          return (
            <div key={name} className="border border-[#E5E5E5] px-5 py-5">
              <p className="text-[11px] tracking-[0.2em] text-[#999999] uppercase">{en} · {name}</p>
              {rows.map((r, i) => {
                const best = r.pct === max;
                return (
                  <div key={r.label} className="mt-4">
                    <div className="flex justify-between gap-2 text-[12.5px]">
                      <span className={best ? 'font-semibold text-[#111111]' : 'text-[#555555]'}>
                        {r.label} <span className="text-[#AAAAAA] font-normal text-[11px]">{r.detail}</span>
                      </span>
                      {!inConsult && <span className="text-[#555555] tabular-nums">{r.pct}</span>}
                    </div>
                    <div className="relative h-[2px] bg-[#EEEEEE] mt-2">
                      <motion.div className="absolute left-0 top-0 h-full" style={{ background: best ? '#111111' : '#BBBBBB' }}
                        initial={{ width: 0 }} whileInView={{ width: `${r.pct}%` }} viewport={{ once: true }} transition={{ duration: 0.8, delay: i * 0.05 }} />
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      <p className="text-[11px] tracking-[0.2em] text-[#999999] mt-10">RECOMMENDED · {toneShort(top)} 추천 헤어</p>
      <div className="grid grid-cols-4 gap-3 mt-3">
        {TONE_BY_KEY[top].hair.map((h) => (
          <div key={h.src}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={h.src} alt={h.label} className="w-full aspect-square object-cover ring-1 ring-[#E5E5E5]" />
            <p className="text-[12.5px] mt-2 text-[#111111]">{h.label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/** 부위별로 잰 색 — 접어 두는 상세 */
function RegionTable({ result }: { result: Analysis }) {
  const [open, setOpen] = useState(false);
  const keys: RegionKey[] = ['cheekL', 'cheekR', 'forehead', 'brow', 'iris', 'lip', 'hair', 'sclera', 'cape'];
  return (
    <div className="mt-8 border-t border-[#111111]">
      <button type="button" onClick={() => setOpen(!open)} className="w-full flex items-center justify-between py-3.5">
        <span className="text-[11px] tracking-[0.2em] text-[#999999]">DETAIL · 부위별 색 {result.whiteUsed === 'none' ? '(보정 전)' : '(보정 후)'}</span>
        <ChevronDown className={`w-4 h-4 text-[#999999] transition-transform ${open ? 'rotate-180' : ''}`} strokeWidth={1.5} />
      </button>
      {open && (
        <div>
          {keys.map((k) => {
            const c = result.regions[k];
            return (
              <div key={k} className="flex items-center gap-3 py-2 border-b border-[#F2F2F2]">
                <span className="w-5 h-5 ring-1 ring-[#E5E5E5]" style={{ background: c?.hex ?? 'transparent' }} />
                <span className="w-16 text-[12.5px]">{REGION_LABEL[k]}</span>
                <span className="text-[12px] text-[#555555] tabular-nums">{c ? `L ${c.lab.L.toFixed(0)} · a ${c.lab.a.toFixed(0)} · b ${c.lab.b.toFixed(0)}` : '못 찾음'}</span>
              </div>
            );
          })}
          {result.whiteUsed !== 'none' && (
            <p className="text-[11px] text-[#999999] mt-3 tabular-nums">
              보정 기준 {WHITE_USED_LABEL[result.whiteUsed]} · R {result.gains[0].toFixed(2)} · G {result.gains[1].toFixed(2)} · B {result.gains[2].toFixed(2)}
              <br />좌우 보정 · {LIGHT_FIX_LABEL[result.lightFix]}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
