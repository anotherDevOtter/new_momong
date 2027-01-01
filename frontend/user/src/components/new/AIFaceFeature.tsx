import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { BrandHeader } from './BrandHeader';
import { withJosa } from '@/lib/josa';
import { FORM, PROP, MONO, dominantOf, samplePhotoFor, type MItem } from './faceAnalysisData';
import { FaceOverlay } from './FaceOverlay';
import { useFaceLandmarks } from './useFaceLandmarks';
import { LandmarkGuideImage } from './LandmarkGuideImage';
import { measureFaceRatios } from '@/lib/face-measure/browser';
import { ANALYZED_ITEM_IDS } from './faceAnalysisToPosMap';
import type { Measurement } from '@/utils/face-analysis-api';
import { btnPrimarySm, btnSecondarySm } from '@/components/ui/buttonTone';

interface Props {
  onNext: (posMap: Record<string, number>) => void;
  onBack?: () => void;
  /** 얼굴 촬영에서 S3 에 올린 실제 고객 사진. 없으면 예시 이미지로 떨어진다. */
  facePhotoUrl?: string | null;
  /** 실제 분석 결과에서 만든 항목별 위치값. 비어 있으면 시안 기본값이 쓰인다. */
  initialPosMap?: Record<string, number>;
  /** 항목별 실측 도형. 있으면 하드코딩 오버레이 대신 이걸 그린다. */
  measurements?: Record<string, Measurement | null>;
  /** 항목별 실측 문장. 숫자·기준값이 들어 있어 화면에 그대로 쓰지 않는다 — 이마 가림 안내에만 쓴다. */
  values?: Record<string, string>;
  /** 고객 성별. 남자면 타입 예시 사진을 남자 모델로 보여준다. */
  gender?: string;
}

// ── Overlays ──────────────────────────────────────────────────────────
/**
 * 얼굴 좌표를 못 찾았을 때 떨어지는 시안 고정 오버레이.
 * 굵은 검정 실선으로 그려져 있어 랜드마크 가이드선(흰 점선)과 따로 놀았다.
 * 도형은 그대로 두고 색·굵기만 덮어써 같은 스타일로 맞춘다. (2026-09-12)
 */
const LEGACY_GUIDE_CSS = `
.mm-legacy-halo path, .mm-legacy-halo line {
  stroke: #000000; stroke-width: 2.7px; stroke-opacity: 0.22; fill: none;
  stroke-dasharray: 4 5; vector-effect: non-scaling-stroke; opacity: 1;
}
.mm-legacy-halo circle { display: none; }
.mm-legacy-guide path, .mm-legacy-guide line {
  stroke: #FFFFFF; stroke-width: 1.5px; fill: none;
  stroke-dasharray: 4 5; vector-effect: non-scaling-stroke; opacity: 1;
}
.mm-legacy-guide circle {
  fill: #1A1A1A; stroke: none; opacity: 1;
}
`;

function LegacyGuide({ node }: { node: React.ReactNode }) {
  return (
    <g opacity={0.6}>
      <style>{LEGACY_GUIDE_CSS}</style>
      <g className="mm-legacy-halo">{node}</g>
      <g className="mm-legacy-guide">{node}</g>
    </g>
  );
}

const OVERLAYS: Record<string, React.ReactNode> = {
  faceline: (
    <g>
      <path stroke="#1A1A1A" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round"
        d="M707 470 C880 470 1150 598 1238 676 C1326 754 1258 828 1232 936 C1206 1044 1172 1198 1082 1316 C992 1434 832 1636 707 1636 C582 1635 420 1430 330 1312 C240 1194 206 1042 182 934 C158 826 92 752 180 676 C268 600 534 470 707 470 Z"/>
      <circle fill="#1A1A1A" stroke="#FFF" strokeWidth="3" cx="180" cy="676" r="11"/>
      <circle fill="#1A1A1A" stroke="#FFF" strokeWidth="3" cx="1238" cy="676" r="11"/>
      <circle fill="#1A1A1A" stroke="#FFF" strokeWidth="3" cx="707" cy="1636" r="11"/>
      <circle fill="#1A1A1A" stroke="#FFF" strokeWidth="3" cx="707" cy="470" r="11"/>
    </g>
  ),
  cheek: (
    <g>
      <circle fill="#1A1A1A" stroke="#FFF" strokeWidth="3" cx="182" cy="990" r="11"/>
      <circle fill="#1A1A1A" stroke="#FFF" strokeWidth="3" cx="1232" cy="990" r="11"/>
      <line stroke="#1A1A1A" strokeWidth="2" strokeLinecap="round" strokeDasharray="6 8" opacity="0.5" x1="182" y1="930" x2="182" y2="1060"/>
      <line stroke="#1A1A1A" strokeWidth="2" strokeLinecap="round" strokeDasharray="6 8" opacity="0.5" x1="1232" y1="930" x2="1232" y2="1060"/>
    </g>
  ),
  browdir: (
    <g>
      <path stroke="#1A1A1A" strokeWidth="4" fill="none" strokeLinecap="round" d="M360 768 Q446 744 570 770"/>
      <path stroke="#1A1A1A" strokeWidth="4" fill="none" strokeLinecap="round" d="M862 770 Q994 744 1068 768"/>
      <circle fill="#1A1A1A" stroke="#FFF" strokeWidth="3" cx="360" cy="768" r="9"/>
      <circle fill="#1A1A1A" stroke="#FFF" strokeWidth="3" cx="570" cy="770" r="9"/>
      <circle fill="#1A1A1A" stroke="#FFF" strokeWidth="3" cx="862" cy="770" r="9"/>
      <circle fill="#1A1A1A" stroke="#FFF" strokeWidth="3" cx="1068" cy="768" r="9"/>
    </g>
  ),
  browshape: (
    <g>
      <path stroke="#1A1A1A" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" d="M360 768 L446 744 L570 770"/>
      <path stroke="#1A1A1A" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" d="M862 770 L994 744 L1068 768"/>
      <circle fill="#FFF" stroke="#1A1A1A" strokeWidth="4" cx="446" cy="744" r="10"/>
      <circle fill="#FFF" stroke="#1A1A1A" strokeWidth="4" cx="994" cy="744" r="10"/>
    </g>
  ),
  eyeshape: (
    <g>
      <path stroke="#1A1A1A" strokeWidth="4" fill="none" strokeLinecap="round" d="M390 876 Q484 808 584 860 Q484 918 390 876 Z"/>
      <path stroke="#1A1A1A" strokeWidth="4" fill="none" strokeLinecap="round" d="M1040 878 Q946 808 844 862 Q946 918 1040 878 Z"/>
      <circle fill="#FFF" stroke="#1A1A1A" strokeWidth="4" cx="390" cy="876" r="9"/>
      <circle fill="#FFF" stroke="#1A1A1A" strokeWidth="4" cx="584" cy="860" r="9"/>
      <circle fill="#FFF" stroke="#1A1A1A" strokeWidth="4" cx="844" cy="862" r="9"/>
      <circle fill="#FFF" stroke="#1A1A1A" strokeWidth="4" cx="1040" cy="878" r="9"/>
    </g>
  ),
  eyetail: (
    <g>
      <path stroke="#1A1A1A" strokeWidth="4" fill="none" strokeLinecap="round" d="M390 876 Q484 808 584 860 Q484 918 390 876 Z"/>
      <path stroke="#1A1A1A" strokeWidth="4" fill="none" strokeLinecap="round" d="M1040 878 Q946 808 844 862 Q946 918 1040 878 Z"/>
      <circle fill="#1A1A1A" stroke="#FFF" strokeWidth="3" cx="390" cy="876" r="11"/>
      <circle fill="#1A1A1A" stroke="#FFF" strokeWidth="3" cx="1040" cy="878" r="11"/>
    </g>
  ),
  eyefront: (
    <g>
      <path stroke="#1A1A1A" strokeWidth="4" fill="none" strokeLinecap="round" d="M390 876 Q484 808 584 860 Q484 918 390 876 Z"/>
      <path stroke="#1A1A1A" strokeWidth="4" fill="none" strokeLinecap="round" d="M1040 878 Q946 808 844 862 Q946 918 1040 878 Z"/>
      <circle fill="#FFF" stroke="#1A1A1A" strokeWidth="4" cx="584" cy="860" r="11"/>
      <circle fill="#FFF" stroke="#1A1A1A" strokeWidth="4" cx="844" cy="862" r="11"/>
    </g>
  ),
  nosewidth: (
    <g>
      <line stroke="#1A1A1A" strokeWidth="2" strokeDasharray="6 9" opacity="0.4" strokeLinecap="round" x1="707" y1="868" x2="707" y2="1210"/>
      <path stroke="#1A1A1A" strokeWidth="4" fill="none" strokeLinecap="round" d="M614 1198 Q707 1238 800 1202"/>
      <circle fill="#FFF" stroke="#1A1A1A" strokeWidth="4" cx="614" cy="1198" r="9"/>
      <circle fill="#FFF" stroke="#1A1A1A" strokeWidth="4" cx="800" cy="1202" r="9"/>
    </g>
  ),
  lips: (
    <g>
      <path stroke="#1A1A1A" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" d="M594 1376 Q651 1328 707 1334 Q763 1328 820 1378"/>
      <path stroke="#1A1A1A" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" d="M594 1376 Q707 1458 820 1378"/>
      <circle fill="#1A1A1A" stroke="#FFF" strokeWidth="3" cx="594" cy="1376" r="9"/>
      <circle fill="#1A1A1A" stroke="#FFF" strokeWidth="3" cx="820" cy="1378" r="9"/>
    </g>
  ),
  facelen: (
    <g>
      <line stroke="#1A1A1A" strokeWidth="3" strokeLinecap="round" x1="707" y1="470" x2="707" y2="1636"/>
      <line stroke="#1A1A1A" strokeWidth="3" strokeLinecap="round" x1="686" y1="470" x2="728" y2="470"/>
      <line stroke="#1A1A1A" strokeWidth="3" strokeLinecap="round" x1="686" y1="1636" x2="728" y2="1636"/>
      <circle fill="#1A1A1A" stroke="#FFF" strokeWidth="3" cx="707" cy="470" r="9"/>
      <circle fill="#1A1A1A" stroke="#FFF" strokeWidth="3" cx="707" cy="1636" r="9"/>
    </g>
  ),
  broweye: (
    <g>
      <line stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" x1="360" y1="744" x2="360" y2="820"/>
      <line stroke="#1A1A1A" strokeWidth="3" strokeLinecap="round" x1="348" y1="744" x2="372" y2="744"/>
      <line stroke="#1A1A1A" strokeWidth="3" strokeLinecap="round" x1="348" y1="820" x2="372" y2="820"/>
      <line stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" x1="1068" y1="744" x2="1068" y2="820"/>
      <line stroke="#1A1A1A" strokeWidth="3" strokeLinecap="round" x1="1056" y1="744" x2="1080" y2="744"/>
      <line stroke="#1A1A1A" strokeWidth="3" strokeLinecap="round" x1="1056" y1="820" x2="1080" y2="820"/>
    </g>
  ),
  intereye: (
    <g>
      <line stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" x1="584" y1="860" x2="844" y2="862"/>
      <circle fill="#FFF" stroke="#1A1A1A" strokeWidth="4" cx="584" cy="860" r="9"/>
      <circle fill="#FFF" stroke="#1A1A1A" strokeWidth="4" cx="844" cy="862" r="9"/>
    </g>
  ),
  thirds: (
    <g>
      <line stroke="#1A1A1A" strokeWidth="2" strokeLinecap="round" strokeDasharray="6 8" opacity="0.35" x1="160" y1="618" x2="1254" y2="618"/>
      <line stroke="#1A1A1A" strokeWidth="2" strokeLinecap="round" strokeDasharray="6 8" opacity="0.35" x1="160" y1="994" x2="1254" y2="994"/>
      <line stroke="#1A1A1A" strokeWidth="2" strokeLinecap="round" strokeDasharray="6 8" opacity="0.35" x1="160" y1="1430" x2="1254" y2="1430"/>
    </g>
  ),
  midface: (
    <g>
      <line stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" x1="707" y1="744" x2="707" y2="1238"/>
      <line stroke="#1A1A1A" strokeWidth="3" strokeLinecap="round" x1="694" y1="744" x2="720" y2="744"/>
      <line stroke="#1A1A1A" strokeWidth="3" strokeLinecap="round" x1="694" y1="1238" x2="720" y2="1238"/>
    </g>
  ),
  philtrum: (
    <g>
      <line stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" x1="707" y1="1238" x2="707" y2="1334"/>
      <line stroke="#1A1A1A" strokeWidth="3" strokeLinecap="round" x1="694" y1="1238" x2="720" y2="1238"/>
      <line stroke="#1A1A1A" strokeWidth="3" strokeLinecap="round" x1="694" y1="1334" x2="720" y2="1334"/>
    </g>
  ),
  mouthwidth: (
    <g>
      <line stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" x1="594" y1="1404" x2="820" y2="1406"/>
      <circle fill="#FFF" stroke="#1A1A1A" strokeWidth="4" cx="594" cy="1376" r="9"/>
      <circle fill="#FFF" stroke="#1A1A1A" strokeWidth="4" cx="820" cy="1378" r="9"/>
    </g>
  ),
  chinlen: (
    <g>
      <line stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" x1="707" y1="1456" x2="707" y2="1636"/>
      <line stroke="#1A1A1A" strokeWidth="3" strokeLinecap="round" x1="694" y1="1456" x2="720" y2="1456"/>
      <line stroke="#1A1A1A" strokeWidth="3" strokeLinecap="round" x1="694" y1="1636" x2="720" y2="1636"/>
      <circle fill="#1A1A1A" stroke="#FFF" strokeWidth="3" cx="707" cy="1636" r="9"/>
    </g>
  ),
  nosehigh: (
    <g>
      <line stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" x1="707" y1="868" x2="707" y2="1198"/>
      <line stroke="#1A1A1A" strokeWidth="3" strokeLinecap="round" x1="694" y1="868" x2="720" y2="868"/>
      <line stroke="#1A1A1A" strokeWidth="3" strokeLinecap="round" x1="694" y1="1198" x2="720" y2="1198"/>
      <circle fill="#1A1A1A" stroke="#FFF" strokeWidth="3" cx="707" cy="868" r="9"/>
      <circle fill="#1A1A1A" stroke="#FFF" strokeWidth="3" cx="707" cy="1198" r="9"/>
    </g>
  ),
  eyelid: (
    <g>
      <path stroke="#1A1A1A" strokeWidth="4" fill="none" strokeLinecap="round" d="M390 876 Q484 808 584 860 Q484 918 390 876 Z"/>
      <path stroke="#1A1A1A" strokeWidth="4" fill="none" strokeLinecap="round" d="M1040 878 Q946 808 844 862 Q946 918 1040 878 Z"/>
      <path stroke="#1A1A1A" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeDasharray="5 5" opacity="0.6" d="M414 858 Q484 828 556 846"/>
      <path stroke="#1A1A1A" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeDasharray="5 5" opacity="0.6" d="M856 848 Q946 826 1016 860"/>
      <circle fill="#FFF" stroke="#1A1A1A" strokeWidth="3" cx="390" cy="876" r="8"/>
      <circle fill="#FFF" stroke="#1A1A1A" strokeWidth="3" cx="584" cy="860" r="8"/>
      <circle fill="#FFF" stroke="#1A1A1A" strokeWidth="3" cx="844" cy="862" r="8"/>
      <circle fill="#FFF" stroke="#1A1A1A" strokeWidth="3" cx="1040" cy="878" r="8"/>
    </g>
  ),
  eyeouter: (
    <g>
      <line stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" x1="390" y1="876" x2="182" y2="876"/>
      <line stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" x1="1040" y1="878" x2="1238" y2="878"/>
      <circle fill="#1A1A1A" stroke="#FFF" strokeWidth="3" cx="390" cy="876" r="9"/>
      <circle fill="#1A1A1A" stroke="#FFF" strokeWidth="3" cx="182" cy="876" r="9"/>
      <circle fill="#1A1A1A" stroke="#FFF" strokeWidth="3" cx="1040" cy="878" r="9"/>
      <circle fill="#1A1A1A" stroke="#FFF" strokeWidth="3" cx="1238" cy="878" r="9"/>
    </g>
  ),
  noselen: (
    <g>
      <line stroke="#1A1A1A" strokeWidth="4" strokeLinecap="round" x1="707" y1="744" x2="707" y2="1238"/>
      <line stroke="#1A1A1A" strokeWidth="3" strokeLinecap="round" x1="694" y1="744" x2="720" y2="744"/>
      <line stroke="#1A1A1A" strokeWidth="3" strokeLinecap="round" x1="694" y1="1238" x2="720" y2="1238"/>
      <circle fill="#1A1A1A" stroke="#FFF" strokeWidth="3" cx="707" cy="744" r="9"/>
      <circle fill="#1A1A1A" stroke="#FFF" strokeWidth="3" cx="707" cy="1238" r="9"/>
    </g>
  ),
};

/**
 * 형태·비율 타입 예시 사진 슬롯.
 * 사진이 준비되면 photo 에 경로(예: '/new/type-form-warm.jpg')만 넣으면 된다. 비어 있으면 자리만 보인다.
 */
const TYPE_EXAMPLES_FEMALE: { zone: string; cols: number; fit?: boolean; types: { label: string; photo: string }[] }[] = [
  { zone: '형태', cols: 2, types: [{ label: '귀여운', photo: '/new/type-form-warm.jpg' }, { label: '세련된', photo: '/new/type-form-cool.jpg' }] },
  { zone: '비율', cols: 2, types: [{ label: '귀여운 · 순진한', photo: '/new/type-prop-left.jpg' }, { label: '부드러운 · 여성스러운', photo: '/new/type-prop-right.jpg' },
    { label: '산뜻한 · 청초한', photo: '/new/type-prop-left2.jpg' }, { label: '시원한 · 샤프한', photo: '/new/type-prop-right2.jpg' }] },
  // 형태/비율은 가로 Warm–Cool, 세로 위 Soft · 아래 Hard 의 2×2
  { zone: '형태/비율', cols: 2, fit: true, types: [
    { label: '귀여운 · 순진한', photo: '/new/type-warm-soft.jpg' }, { label: '청초한 · 산뜻한', photo: '/new/type-cool-soft.jpg' },
    { label: '부드러운 · 여성스러운', photo: '/new/type-warm-hard.jpg' }, { label: '시원한 · 샤프한', photo: '/new/type-cool-hard.jpg' },
  ] },
];

/** 남자 고객용 — 같은 남자 모델(포마드 머리)로 찍은 같은 구성. '여성스러운'은 '다정한'으로, '청초한'은 '청량한'으로 바꿨다. */
const TYPE_EXAMPLES_MALE: typeof TYPE_EXAMPLES_FEMALE = TYPE_EXAMPLES_FEMALE.map(ex => ({
  ...ex,
  types: ex.types.map(t => ({
    label: t.label.replace('여성스러운', '다정한').replace('산뜻한 · 청초한', '청량한 · 산뜻한').replace('청초한', '청량한'),
    photo: t.photo.replace('/new/', '/new/male/'),
  })),
}));

const CIRCLED = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];

const isMale = (g?: string) => g === 'male' || g === '남자';

const ZONES = [
  { tag: 'A', name: '형태 분석', count: '10항목', items: FORM },
  { tag: 'B', name: '비율 분석', count: '10항목', items: PROP },
];

/**
 * 얼굴 가이드선 — 세로 중심선과 가로 눈높이선.
 *
 * 예전에는 시안 예시 사진(1414×2000)의 절대 좌표로 그려서 실제 촬영 사진에서는 얼굴과 어긋났고,
 * 실측 도형이 있는 화면에는 아예 그려지지도 않았다.
 * 지금은 사진 크기와 무관하게 비율로 얹는다 — 어떤 사진에서도 같은 자리에 온다.
 *   세로 50%  = 좌우 대칭 기준선
 *   가로 52.6% = 시안이 눈높이로 잡았던 위치(1053/2000)와 같은 비율
 */
function GuideLines() {
  const line = 'absolute pointer-events-none';
  const style = { borderColor: 'rgba(26,26,26,0.35)', borderStyle: 'dashed' as const };
  return (
    <div className="absolute inset-0 pointer-events-none">
      <div className={line} style={{ ...style, left: '50%', top: '8%', bottom: '8%', borderLeftWidth: 1 }} />
      <div className={line} style={{ ...style, top: '52.6%', left: '6%', right: '6%', borderTopWidth: 1 }} />
    </div>
  );
}

/** 성향 글자색 — 코스 화면처럼 먹색 하나. 가운데(Neutral)만 옅게. */
const typeColor = (t: string) => (t === 'Neutral' ? '#AAAAAA' : '#111111');

/** 항목 눈금 — 코스 화면의 3px 막대와 같은 모양. 보이지 않는 range 입력을 덮어 끌어서 바꾼다. */
function AdjustSlider({ pos, l, r, onChange }: { pos: number; l: string; r: string; onChange: (v: number) => void }) {
  return (
    <div className="mt-1">
      <div className="relative h-5 flex items-center">
        <div className="absolute inset-x-0 h-[3px] bg-[#E5E5E5] rounded-full" />
        <div className="absolute left-0 h-[3px] bg-[#111111] rounded-full" style={{ width: `${pos * 100}%` }} />
        <div className="absolute w-3.5 h-3.5 rounded-full bg-[#111111] border-2 border-white shadow pointer-events-none"
          style={{ left: `${pos * 100}%`, transform: 'translateX(-50%)' }} />
        <input
          type="range" min={0} max={100} step={1}
          value={Math.round(pos * 100)}
          onChange={e => onChange(Number(e.target.value) / 100)}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          aria-label={`${l} – ${r}`}
        />
      </div>
      <div className="flex justify-between mt-1.5 text-[12px] text-[#777777]">
        <span>{l}</span>
        <span className="text-[#111111] tabular-nums" style={{ fontFamily: MONO }}>{Math.round(pos * 100)}</span>
        <span>{r}</span>
      </div>
    </div>
  );
}

export function AIFaceFeature({ onNext, onBack, facePhotoUrl, initialPosMap, measurements, values, gender }: Props) {
  const TYPE_EXAMPLES = isMale(gender) ? TYPE_EXAMPLES_MALE : TYPE_EXAMPLES_FEMALE;
  // 촬영 사진이 없을 때만 쓰는 예시 얼굴 (개발 중 건너뛰기로 넘어온 경우) — 성별에 맞춘다
  const FALLBACK_PHOTO = samplePhotoFor(gender);
  const [zoneIdx, setZoneIdx]     = useState(0);
  // 타입 예시 탭 (0 형태 · 1 비율 → 겹쳐 보기, 2 형태·비율 → 2×2 지도) (위쪽 형태/비율 분석 탭과는 따로 움직인다)
  const [exampleIdx, setExampleIdx] = useState(0);
  // 겹쳐 보기의 가운데 선 위치(%)
  const [cmpPos, setCmpPos] = useState(50);
  const [stepIdx, setStepIdx]     = useState(0);
  // 오른쪽 목록은 왼쪽 높이 안에서 스크롤한다. 고른 줄(키보드·측정 완료로 넘어간 줄 포함)이 보이게 맞춘다.
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = listRef.current;
    const row = box?.children[stepIdx] as HTMLElement | undefined;
    if (!box || !row) return;
    const top = row.offsetTop; // 목록 상자가 기준(absolute)이라 상자 안 위치다
    if (top < box.scrollTop || top > box.scrollTop + box.clientHeight - 80) {
      box.scrollTo({ top: Math.max(top - 8, 0), behavior: 'smooth' });
    }
  }, [stepIdx, zoneIdx]);
  const [guideline, setGuideline] = useState(false);
  const [done, setDone]           = useState<Record<string, boolean>>({});
  // 자동 측정 도형이 얼굴과 잘 맞는지 크게 놓고 확인한다 (보기 전용).
  const [zoomOpen, setZoomOpen] = useState(false);
  // 분석 결과(측정선)를 끄고 맨 얼굴만 볼 수 있게 한다. 작은 화면·확대 화면 모두에 적용된다.
  const [overlayOn, setOverlayOn] = useState(true);
  // 크게보기 전용 이상 비율 기준선 (2026-12-12)
  const [idealOn, setIdealOn] = useState(true);
  // 가이드선을 실제 얼굴에 맞추기 위한 좌표. 파이썬 모듈 유무와 무관하게 전 항목에 쓴다.
  const { points: landmarks, loading: findingFace } = useFaceLandmarks(facePhotoUrl || FALLBACK_PHOTO);
  // 저장된 측정값이 없을 때(샘플 사진 등) 얼굴 길이 · 상중하안부 비율을 지금 보이는 사진에서 바로 잰다
  const photoUrl = facePhotoUrl || FALLBACK_PHOTO;
  const [ratios, setRatios] = useState<{ url: string; m: Record<string, Measurement | null> } | null>(null);
  const hasRatios = !!(measurements?.facelen && measurements?.thirds);
  useEffect(() => {
    if (!landmarks || hasRatios) return;
    let alive = true;
    measureFaceRatios(photoUrl, landmarks)
      .then(m => { if (alive) setRatios({ url: photoUrl, m }); })
      .catch(() => {});   // 사진을 못 읽으면 숫자 없이 선만 보인다
    return () => { alive = false; };
  }, [landmarks, hasRatios, photoUrl]);
  // 예시 사진에 맞춰 그려 둔 고정 선은 예시 사진에만 쓴다.
  // 고객 사진 위에 띄우면 얼굴과 어긋난다 — 찾는 중이거나 못 찾았으면 사진만 보여준다. (2026-12-10)
  const showLegacy = !findingFace && !facePhotoUrl;

  // 실제 분석 결과를 출발점으로 잡는다. 디자이너가 슬라이더로 고치면 그 값이 이긴다.
  const [posMap, setPosMap]       = useState<Record<string, number>>(initialPosMap ?? {});

  const formDominant = dominantOf(FORM, posMap);
  const propDominant = dominantOf(PROP, posMap);

  const zone    = ZONES[zoneIdx];
  const items   = zone.items;
  const current = items[stepIdx] ?? null;

  const getPos = (id: string, def: number) => posMap[id] ?? def;

  // 값이 아직 없는 항목. 분석 모듈이 없거나(눈썹 방향·눈 앞머리·코 높이) 분석이 등급을 못 준 경우다.
  // 이 항목들은 판정에서 빠지므로, 다 채우기 전에는 최종 이미지타입으로 넘어가지 못하게 막는다.
  const pendingItems = [...FORM, ...PROP].filter(it => posMap[it.id] == null);

  // 20항목을 한 줄로 세워 두고 확대 화면에서 ‹ › 로 넘긴다 (존 경계도 넘어간다).
  const flatItems = ZONES.flatMap((z, zi) => z.items.map((it, si) => ({ zi, si, it })));
  const flatIdx = flatItems.findIndex((f) => f.zi === zoneIdx && f.si === stepIdx);
  const goItem = (delta: number) => {
    if (flatIdx < 0) return;
    const next = flatItems[flatIdx + delta];
    if (!next) return;
    setZoneIdx(next.zi);
    setStepIdx(next.si);
  };

  useEffect(() => {
    if (!zoomOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') goItem(-1);
      else if (e.key === 'ArrowRight') goItem(1);
      else if (e.key === 'Escape') setZoomOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoomOpen, flatIdx]);

  const FORM_AXIS = ['Warm', 'Neutral', 'Cool'];
  const PROP_AXIS = ['Soft', 'Neutral', 'Hard'];

  const deriveType = (item: MItem, pos: number): string => {
    const axis = FORM.find(it => it.id === item.id) ? FORM_AXIS : PROP_AXIS;
    if (pos < 0.33) return axis[0];
    if (pos < 0.67) return axis[1];
    return axis[2];
  };

  const deriveDesc = (item: MItem, pos: number): string => {
    const type = deriveType(item, pos);
    const side = pos < 0.33 ? item.l : pos > 0.67 ? item.r : '균형';
    if (pos >= 0.33 && pos < 0.67) {
      return `${withJosa(item.title, '이', '가')} 균형 잡힌 범위입니다. ${type} 성향으로 인상을 중립적으로 유지합니다.`;
    }
    return `${withJosa(item.title, '이', '가')} ${side} 편에 해당합니다. ${type} 성향으로 이미지에 영향을 줍니다.`;
  };

  // 우리 분석에 대응 모듈이 없는 항목. 자동 측정값이 없어 디자이너가 직접 잡아야 한다.
  const isUnmeasured = (id: string) => !ANALYZED_ITEM_IDS.includes(id);

  // 시안의 defaultValue 는 예시 사진 기준 고정 문구라 실제 위치와 어긋난다.
  // 측정 숫자와 기준값은 보여주지 않는다 — 결과만 (원장님 결정 2026-12-27, 측정 기준 보호).
  // 예외: 얼굴 길이 · 상중하안부는 잰 비율을 사진 위에 적는다 (원장님 요청 2026-12-29).
  // 숫자는 관리자 화면에서만 본다. 칸 경계는 deriveType 과 같다.
  const deriveValue = (item: MItem, pos: number): string => {
    const covered = values?.[item.id]?.includes('이마가 가려') ? ' · 이마 가림' : '';
    if (pos < 0.33) return item.l + covered;
    if (pos >= 0.67) return item.r + covered;
    return (item.id === 'eyelid' ? '속쌍 · 인라인' : '보통') + covered;
  };

  const deriveTags: Record<string, string[]> = {
    Cool:    ['#세련된', '#도시적인', '#지적인', '#성숙한'],
    Neutral: ['#자연스러운', '#균형잡힌', '#편안한'],
    Warm:    ['#따뜻한', '#부드러운', '#친근한'],
    // 남자 고객에게 '#여성적인'이 붙지 않게 (사용자 요청 12/12)
    Soft:    isMale(gender) ? ['#온화한', '#부드러운', '#섬세한'] : ['#온화한', '#부드러운', '#여성적인'],
    Hard:    ['#강한', '#또렷한', '#입체적인'],
  };

  const handleZone = (i: number) => { setZoneIdx(i); setStepIdx(0); };

  return (
    <div className="min-h-screen bg-white" style={{ fontFamily: "'Pretendard Variable','Inter',-apple-system,sans-serif" }}>
      <BrandHeader />

      <div className="pt-20 pb-40 max-w-3xl mx-auto px-6">

        {/* ── Header ───────────────────────────────────────────────── */}
        <div className="mb-6">
          <p className="text-xs tracking-[0.2em] text-[#999999] uppercase mb-2">Face Features</p>
          <div className="flex max-sm:flex-col sm:items-end sm:justify-between gap-4">
            <div>
              <h1 className="text-[26px] font-semibold text-[#111111] tracking-[-0.02em] leading-tight">이목구비 집중 분석</h1>
              <div className="w-10 h-px bg-[#111111] mt-4" />
            </div>
            {/* 다른 화면과 같은 모양의 뒤로가기. onBack 이 없으면 그리지 않는다. */}
            <div className="mb-1 flex flex-wrap sm:flex-nowrap items-center gap-2 whitespace-nowrap">
              {onBack && (
                <button
                  onClick={onBack}
                  className={btnSecondarySm}>
                  ← 돌아가기
                </button>
              )}
              <button
                onClick={() => {
                  if (pendingItems.length) {
                    // 남은 첫 항목으로 데려간다
                    const first = pendingItems[0];
                    const zi = FORM.some(f => f.id === first.id) ? 0 : 1;
                    setZoneIdx(zi);
                    setStepIdx(ZONES[zi].items.findIndex(i => i.id === first.id));
                    return;
                  }
                  onNext(posMap);
                }}
                className={pendingItems.length ? btnSecondarySm : btnPrimarySm}
                title={pendingItems.length ? `아직 값이 없는 항목: ${pendingItems.map(i => i.title).join(', ')}` : ''}>
                {pendingItems.length ? `미측정 ${pendingItems.length}개 남음 →` : '결과보기 →'}
              </button>

              {/* 남은 항목을 한 번에 확정 — 항목마다 '측정 완료' 를 누르는 게 번거롭다는 요청.
                  자동 분석이 값을 주지 못한 항목(눈썹 방향·눈 앞머리·코 높이 등)만 남는다.
                  각 항목의 현재 슬라이더 위치를 그대로 값으로 확정한다. (2026-09-11) */}
              {pendingItems.length > 0 && (
                <button
                  onClick={() => {
                    setPosMap(m => {
                      const next = { ...m };
                      pendingItems.forEach(it => {
                        if (next[it.id] == null) next[it.id] = it.defaultPos;
                      });
                      return next;
                    });
                    setDone(d => {
                      const next = { ...d };
                      pendingItems.forEach(it => { next[it.id] = true; });
                      return next;
                    });
                  }}
                  className={btnPrimarySm}
                  title={`남은 ${pendingItems.length}개를 지금 슬라이더 위치로 한 번에 확정합니다`}>
                  남은 {pendingItems.length}개 한 번에 확정
                </button>
              )}
            </div>
          </div>
        </div>

        {/* ── Photo | Item list | Detail (3 columns) ───────────────── */}
        {(() => {
          const axisLabels = zoneIdx === 0
            ? ['Warm', 'Neutral', 'Cool']
            : ['Soft', 'Neutral', 'Hard'];
          const axisCounts = items.reduce((acc, it) => {
            const t = deriveType(it, getPos(it.id, it.defaultPos));
            acc[t] = (acc[t] ?? 0) + 1;
            return acc;
          }, {} as Record<string, number>);

          const pos      = current ? getPos(current.id, current.defaultPos) : 0.5;
          const liveType = current ? deriveType(current, pos) : '';
          const liveDesc = current ? deriveDesc(current, pos) : '';
          const liveTags = current ? (deriveTags[liveType] ?? current.tags) : [];
          // 선택된 항목의 실측 도형. 매핑되지 않은 항목이면 undefined 가 되어 하드코딩 오버레이로 떨어진다.
          const currentMeasurement = current
            ? measurements?.[current.id] ?? (ratios?.url === photoUrl ? ratios.m[current.id] : null)
            : null;


          return (
            <>
            {/* ── 확대 편집 ─────────────────────────────────────────
                작은 사진에서는 점을 정확히 잡기 어렵다. 크게 놓고 끈 뒤
                여기서 바로 재분석까지 하고 닫는다. */}
            {zoomOpen && current && (
              <div
                className="fixed inset-0 z-[9998] flex items-center justify-center p-6"
                style={{ background: 'rgba(20,20,20,0.82)' }}
                onClick={() => setZoomOpen(false)}
              >
                <div
                  className="bg-white rounded-sm overflow-hidden max-h-[92vh] flex flex-col"
                  style={{ width: 'min(92vw, 760px)' }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-[#E8E8E4] whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      {/* 항목 이동 — 존(형태/비율)을 넘어서 20항목을 오간다. ← → 키도 된다 */}
                      <button
                        onClick={() => goItem(-1)}
                        disabled={flatIdx <= 0}
                        className="px-2 py-1 text-[13px] rounded-full"
                        style={{ background: 'transparent', border: '1px solid #DDDDDD',
                                 color: flatIdx <= 0 ? '#CCCCCC' : '#444444',
                                 cursor: flatIdx <= 0 ? 'default' : 'pointer' }}>‹</button>
                      <div>
                        <p className="text-[12px] tracking-[0.18em] text-[#777777]" style={{ fontFamily: MONO }}>
                          포인트 조정 · {flatIdx + 1}/{flatItems.length}
                        </p>
                        <p className="text-[14px] text-[#1A1A1A] mt-0.5">
                          {current.num}. {current.title}
                          {isUnmeasured(current.id) && (
                            <span className="ml-2 text-[10px] text-[#B08A3E]">미측정</span>
                          )}
                        </p>
                      </div>
                      <button
                        onClick={() => goItem(1)}
                        disabled={flatIdx >= flatItems.length - 1}
                        className="px-2 py-1 text-[13px] rounded-full"
                        style={{ background: 'transparent', border: '1px solid #DDDDDD',
                                 color: flatIdx >= flatItems.length - 1 ? '#CCCCCC' : '#444444',
                                 cursor: flatIdx >= flatItems.length - 1 ? 'default' : 'pointer' }}>›</button>
                    </div>
                    <div className="flex items-center gap-2">
                      {/* 크게보기는 비율을 보려고 여는 창 — 분석선 스위치 없이 기준선만 둔다 (2026-12-12) */}
                      {/* 이상 비율 기준선 — 여 1:1.4 · 남 1:1.5, 상중하 1:1:1 */}
                      <button
                        onClick={() => setIdealOn(v => !v)}
                        className="px-2.5 py-1.5 text-[12px] rounded-full"
                        style={{ background: idealOn ? '#111111' : 'transparent',
                                 color: idealOn ? '#FFFFFF' : '#666666',
                                 border: '1px solid ' + (idealOn ? '#111111' : '#E5E5E5'), cursor: 'pointer' }}>
                        기준선 {idealOn ? 'ON' : 'OFF'}
                      </button>
                      <button
                        onClick={() => setZoomOpen(false)}
                        className="px-3 py-1.5 text-[12px] text-[#666666] rounded-full"
                        style={{ background: 'transparent', border: '1px solid #DDDDDD', cursor: 'pointer' }}>
                        닫기
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 overflow-auto p-5 flex justify-center bg-[#F9F9F7]">
                    {landmarks ? (
                      <LandmarkGuideImage
                        imageUrl={facePhotoUrl || FALLBACK_PHOTO}
                        points={landmarks}
                        itemId={overlayOn && current ? current.id : null}
                        maxWidth={640}
                        alt="얼굴 분석 확대"
                        idealRatio={idealOn ? (isMale(gender) ? 1.5 : 1.4) : null}
                        plain
                      />
                    ) : (
                      // 대응 모듈이 없는 항목 — 실측 도형이 없다. 사진만 크게 보고 직접 잡는다.
                      <div className="relative" style={{ maxWidth: 640 }}>
                        <img src={facePhotoUrl || FALLBACK_PHOTO} alt="얼굴 확대" className="block w-full h-auto" />
                        {showLegacy && overlayOn && current && OVERLAYS[current.id] && (
                          <svg viewBox="0 0 1414 2000" preserveAspectRatio="xMidYMid meet"
                            xmlns="http://www.w3.org/2000/svg"
                            className="absolute inset-0 w-full h-full pointer-events-none">
                            <LegacyGuide node={OVERLAYS[current.id]} />
                          </svg>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="px-5 py-3 border-t border-[#E8E8E4]">
                    <p className="text-[10px] text-[#999999] leading-relaxed">
                      {landmarks
                        ? `연한 점선은 이상 비율 기준선입니다 (얼굴 가로:세로 1:${isMale(gender) ? '1.5' : '1.4'} · 상중하 1:1:1). 값은 항목 목록의 슬라이더로 조정해주세요.`
                        : findingFace
                          ? '얼굴을 찾는 중입니다. 잠시 후 가이드선이 나타납니다.'
                          : '얼굴을 찾지 못했습니다. 사진을 보고 항목 목록의 슬라이더로 직접 잡아주세요.'}
                      {' '}‹ › 또는 ← → 키로 항목을 넘길 수 있습니다.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* ── 사진 | 항목 목차 (2026-12-10 시안 A) ─────────────────────
                잡지 목차처럼 항목을 한 줄씩 보여주고, 고른 줄만 펼쳐 눈금·설명을 보인다.
                예전 3단(사진 | 작은 목록 | 상세)은 글씨가 작고 눈이 세 군데로 흩어졌다. */}
            {/* 형태/비율 탭 — 사진·목록 위로 꺼내 화면 전체 폭에 둔다 */}
            <div className="flex gap-8 border-b border-[#E0E0E0] mb-6">
              {ZONES.map((z, i) => (
                <button key={z.tag} onClick={() => handleZone(i)}
                  className="relative pb-3 text-[14px] tracking-tight"
                  style={{ fontWeight: i === zoneIdx ? 600 : 400, color: i === zoneIdx ? '#111111' : '#AAAAAA', background: 'none', border: 'none', cursor: 'pointer' }}>
                  {z.name}
                  <span className="ml-1.5 text-[12px]" style={{ color: '#777777', fontFamily: MONO }}>{z.count}</span>
                  {i === zoneIdx && <motion.div layoutId="ztab" className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#111111]" />}
                </button>
              ))}
            </div>

            {/* 휴대폰은 사진 아래에 목록을 그대로 펼친다 (옆에 두면 목록 폭이 0 이 되어 안 보였다).
                태블릿부터는 두 칸 높이를 왼쪽(사진+결과)에 맞춘다. 오른쪽 목록은 그 높이 안에서 스크롤 — 왼쪽 아래 빈 공간이 생기지 않는다 */}
            <div className="grid grid-cols-1 sm:grid-cols-[300px_minmax(0,1fr)] gap-6 sm:gap-9">

              {/* ── 왼쪽: 얼굴 사진 + 지금까지의 결과 ── */}
              <div>
                  <div className="relative overflow-hidden rounded-sm bg-[#F9F9F7] flex items-center justify-center" style={{ height: 420 }}>
                    {/* 실측 도형이 있으면 그걸 그린다 — 좌표가 실제 사진 기준이라 얼굴이 바뀌어도 맞는다.
                        없으면(건너뛰기·미매핑 항목) 시안이 예시 사진에 맞춰 그려둔 오버레이로 떨어진다. */}
                    {landmarks ? (
                      <div className="relative">
                        <LandmarkGuideImage
                          imageUrl={facePhotoUrl || FALLBACK_PHOTO}
                          points={landmarks}
                          itemId={overlayOn && current ? current.id : null}
                          measurement={currentMeasurement}
                          maxWidth={300}
                        />
                        {guideline && <GuideLines />}
                        {(
                          <button
                            onClick={() => setZoomOpen(true)}
                            className="absolute bottom-2 right-2 px-2.5 py-1 rounded-full text-[12px] tracking-[0.04em] text-white"
                            style={{ background: 'rgba(26,26,26,0.75)', backdropFilter: 'blur(6px)', border: 'none', cursor: 'pointer' }}>
                            크게 보기 ⤢
                          </button>
                        )}
                      </div>
                    ) : (
                    <>
                    <img src={facePhotoUrl || FALLBACK_PHOTO} alt="얼굴 분석" className="w-full h-full object-contain" />
                    <svg viewBox="0 0 1414 2000" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet"
                      className="absolute inset-0 w-full h-full pointer-events-none">
                      <AnimatePresence mode="wait">
                        {showLegacy && overlayOn && current && OVERLAYS[current.id] && (
                          <motion.g key={current.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}>
                            <LegacyGuide node={OVERLAYS[current.id]} />
                          </motion.g>
                        )}
                      </AnimatePresence>
                    </svg>
                    {guideline && <GuideLines />}
                    {/* 대응 모듈이 없는 항목도 사진을 크게 보고 직접 잡을 수 있어야 한다 */}
                    {(
                      <button
                        onClick={() => setZoomOpen(true)}
                        className="absolute bottom-2 right-2 px-2.5 py-1 rounded-full text-[12px] tracking-[0.04em] text-white"
                        style={{ background: 'rgba(26,26,26,0.75)', backdropFilter: 'blur(6px)', border: 'none', cursor: 'pointer' }}>
                        크게 보기 ⤢
                      </button>
                    )}
                    </>
                    )}
                    {/* 얼굴 점을 찾는 동안에만 보인다. 다 찾은 뒤에도 ANALYZING 이 계속 깜빡였다 (2026-12-28) */}
                    {findingFace && <div className="absolute top-2 left-2 flex items-center gap-1.5 px-2.5 py-1 rounded-full"
                      style={{ background: 'rgba(26,26,26,0.75)', backdropFilter: 'blur(6px)' }}>
                      <motion.div className="w-1.5 h-1.5 rounded-full bg-white"
                        animate={{ opacity: [1, 0.2, 1] }} transition={{ duration: 2.2, repeat: Infinity }} />
                      <span className="text-[12px] text-white">얼굴 찾는 중</span>
                    </div>}
                    <div className="absolute top-2 right-2 px-2.5 py-1 rounded-full"
                      style={{ background: 'rgba(26,26,26,0.75)', backdropFilter: 'blur(6px)' }}>
                      <span className="text-[12px] tracking-[0.12em] text-white" style={{ fontFamily: MONO }}>
                        {stepIdx + 1}/{items.length}
                      </span>
                    </div>
                    <button onClick={() => setGuideline(g => !g)}
                      className="absolute bottom-2 left-2 px-2.5 py-1 rounded-full text-[12px] tracking-wider transition-colors"
                      style={{
                        fontFamily: MONO,
                        background: guideline ? '#111111' : 'rgba(255,255,255,0.85)',
                        color: guideline ? '#FFFFFF' : '#6E6E6B',
                        border: '1px solid rgba(0,0,0,0.12)',
                        cursor: 'pointer',
                      }}>
                      가이드
                    </button>
                    {/* 측정선을 끄고 맨 얼굴을 볼 수 있게 한다. 크게 보기에서도 같은 상태가 유지된다 */}
                    <button onClick={() => setOverlayOn(v => !v)}
                      className="absolute bottom-2 left-[78px] px-2.5 py-1 rounded-full text-[12px] tracking-wider transition-colors"
                      style={{
                        fontFamily: MONO,
                        background: overlayOn ? '#111111' : 'rgba(255,255,255,0.85)',
                        color: overlayOn ? '#FFFFFF' : '#6E6E6B',
                        border: '1px solid rgba(0,0,0,0.12)',
                        cursor: 'pointer',
                      }}>
                      분석 {overlayOn ? 'ON' : 'OFF'}
                    </button>
                  </div>
                {/* 사진 밑 결과 — 최종 이미지타입 화면과 같은 모양. 막대는 지금 탭 항목들이 어느 쪽에 몰렸는지 */}
                <div className="pt-3 text-center">
                  <p className="text-xs tracking-[0.2em] text-[#999999] mb-1.5">
                    현재 이미지타입
                  </p>
                  <span className="text-[22px] font-semibold tracking-[-0.02em] text-[#111111] leading-none">
                    {formDominant} × {propDominant}
                  </span>
                  <div className="flex gap-[2px] h-[3px] mt-4 mb-2 rounded-full overflow-hidden">
                    {axisLabels.map(a => {
                      // 강조는 이 탭 축의 최종 결과 쪽 (개수가 가장 많은 쪽이 아니다 — W5·N1·C4 면 결과는 Neutral)
                      const lead = a === (zoneIdx === 0 ? formDominant : propDominant);
                      const n = axisCounts[a] ?? 0;
                      // 결과 쪽 막대는 항목이 0~1개여도 보이게 최소 길이를 준다 (W5·C5 → Neutral 처럼 표준 항목이 0개인 경우)
                      if (!n && !lead) return null;
                      return <i key={a} className="block" style={{ flex: n ? `${n} 1 0` : '0 0 24px', minWidth: lead ? 24 : undefined, background: lead ? '#111111' : '#D8D8D4' }} />;
                    })}
                  </div>
                  <div className="flex justify-center gap-3 text-[12px] text-[#777777]" style={{ fontFamily: MONO }}>
                    {axisLabels.map(a => <span key={a}>{a} {axisCounts[a] ?? 0}</span>)}
                  </div>
                </div>
              </div>


              {/* ── 오른쪽: 항목 목차 (높이는 왼쪽에 맞추고 안에서 스크롤) ── */}
              <div className="relative min-w-0">
                <div ref={listRef} className="sm:absolute sm:inset-0 sm:overflow-y-auto sm:pr-1" style={{ scrollbarWidth: 'thin' }}>
                  {items.map((it, i) => {
                    const isSel = i === stepIdx;
                    const itPos = getPos(it.id, it.defaultPos);
                    const t = deriveType(it, itPos);
                    // 값이 아직 없는 항목은 등급 대신 '—'. 버튼의 '미측정 N개' 와 같은 기준이다.
                    const pending = posMap[it.id] == null;
                    return (
                      <div key={it.id} className="border-b border-[#F0F0F0]">
                        <button onClick={() => setStepIdx(i)}
                          className="w-full grid items-baseline py-3.5 text-left"
                          style={{ gridTemplateColumns: '24px minmax(0, 1fr) auto 64px', background: 'none', border: 'none', cursor: 'pointer' }}>
                          <span className="text-[12px] text-[#777777]">{CIRCLED[i] ?? i + 1}</span>
                          <span className="text-[13px] truncate text-[#111111]" style={{ fontWeight: isSel ? 600 : 400 }}>
                            {it.title}
                            {done[it.id] && <span className="ml-1.5 text-[12px] font-normal text-[#AAAAAA]">✓</span>}
                          </span>
                          <span className="text-[12px] mr-4" style={{ color: pending ? '#BBBBBB' : '#777777' }}>
                            {pending ? '미측정' : deriveValue(it, itPos)}
                          </span>
                          <span className="text-[12px] text-right"
                            title={pending
                              ? (isUnmeasured(it.id)
                                  ? '자동 분석 모듈이 없는 항목 — 눈금으로 조정 후 측정 완료'
                                  : '분석이 이 항목의 등급을 내지 못했습니다 — 눈금으로 조정 후 측정 완료')
                              : undefined}
                            style={{ fontFamily: MONO, color: pending ? '#BBBBBB' : typeColor(t) }}>
                            {pending ? '—' : t}
                          </span>
                        </button>

                        {/* 고른 줄만 펼친다 — 눈금 · 설명 · 태그 · 측정 상태 */}
                        <AnimatePresence initial={false}>
                          {isSel && (
                            <motion.div key="detail"
                              initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                              className="overflow-hidden">
                              <div className="pl-[24px] pb-5">
                                {/* 값이 없는 항목 안내. 이유가 둘이라 문구를 나눈다 —
                                    (1) 우리 분석에 대응 모듈이 아예 없는 항목
                                    (2) 모듈은 있는데 이 사진에서 등급이 안 나온 항목 */}
                                {pending && (
                                  <p className="mb-3 px-3 py-2 text-[12px] leading-relaxed text-[#8A7645] bg-[#FBF8F0] border border-[#E8E4D8] rounded-sm">
                                    {isUnmeasured(it.id)
                                      ? '자동 분석 모듈이 없는 항목입니다.'
                                      : '이 사진에서는 자동 분석이 등급을 내지 못했습니다.'}
                                    {' '}지금 눈금은 기본값이라, 사진을 보고 맞춘 뒤 <b>측정 완료</b>를 눌러주세요.
                                  </p>
                                )}
                                {!pending && isUnmeasured(it.id) && (
                                  <p className="mb-3 px-3 py-2 text-[12px] leading-relaxed text-[#4C7A55] bg-[#F3F7F3] border border-[#DDE6DD] rounded-sm">
                                    디자이너가 직접 정한 값입니다. 자동 분석 결과가 아닙니다.
                                  </p>
                                )}

                                <AdjustSlider pos={itPos} l={it.l} r={it.r}
                                  onChange={v => {
                                    setPosMap(m => ({ ...m, [it.id]: v }));
                                    // 손으로 움직인 순간부터는 자동 분석값이 아니라 디자이너가 정한 값이다.
                                    setDone(d => ({ ...d, [it.id]: true }));
                                  }} />

                                <p className="mt-3 mb-3 text-[12px] leading-[1.7] text-[#777777]" style={{ fontWeight: 300 }}>{liveDesc}</p>

                                <div className="flex items-center justify-between gap-3">
                                  {/* 태그는 3개까지. 태블릿부터는 한 줄, 휴대폰은 잘리지 않게 줄을 바꾼다 */}
                                  <div className="flex flex-wrap sm:flex-nowrap gap-1.5 min-w-0 overflow-hidden">
                                    {liveTags.slice(0, 3).map(tag => (
                                      <span key={tag} className="shrink-0 whitespace-nowrap text-[12px] px-2.5 py-1 rounded-full border border-[#E5E5E5] text-[#555555]">{tag}</span>
                                    ))}
                                  </div>
                                  {/* 값이 없는 항목에서만 '측정 완료'. 값이 있으면 출처만 보인다 —
                                      눈금은 계속 움직일 수 있고, 움직이면 '디자이너 확정' 으로 바뀐다. */}
                                  {pending ? (
                                    <button
                                      onClick={() => {
                                        // 눈금을 안 움직였어도 지금 위치를 값으로 확정한다 —
                                        // 그래야 판정에 들어가고 '미측정 남음' 이 풀린다.
                                        setPosMap(m => ({ ...m, [it.id]: m[it.id] ?? itPos }));
                                        setDone(d => ({ ...d, [it.id]: true }));
                                        // 확정했으면 손이 멈추지 않게 다음 항목으로 넘긴다.
                                        goItem(1);
                                      }}
                                      className="shrink-0 h-10 px-4 rounded-lg font-semibold text-[13px] transition-colors bg-transparent text-[#111111] hover:bg-[#111111] hover:text-white"
                                      style={{ border: '1px solid #111111', cursor: 'pointer' }}>
                                      측정 완료 →
                                    </button>
                                  ) : (
                                    <span className="shrink-0 px-3 py-1.5 text-[12px] rounded-full" style={{ background: '#F2F4F2', color: '#4C7A55' }}>
                                      {done[it.id] || isUnmeasured(it.id) ? '✓ 디자이너 확정' : '✓ 자동 측정됨'}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
            </>
          );
        })()}

        {/* ── 타입 예시 — 한 장 지도(기본) + 겹쳐 보기 ─────────────────────── */}
        {(() => {
          const MAP = TYPE_EXAMPLES[2];
          // 2×2 지도: 가로 Warm–Cool, 세로 Soft(위)–Hard(아래). 중립이면 내 칸 표시를 하지 않는다.
          const myCol = formDominant === 'Warm' ? 0 : formDominant === 'Cool' ? 1 : -1;
          const myRow = propDominant === 'Soft' ? 0 : propDominant === 'Hard' ? 1 : -1;
          const myCell = myCol >= 0 && myRow >= 0 ? myRow * 2 + myCol : -1;
          const AXES = [['WARM · SOFT', 'COOL · SOFT'], ['WARM · HARD', 'COOL · HARD']].flat();
          const CMP = [
            { set: TYPE_EXAMPLES[0], k: ['WARM', 'COOL'],
              diff: [['둥근 얼굴선', '얼굴선', '각진 얼굴선'], ['내려간 눈꼬리', '눈꼬리', '올라간 눈꼬리'], ['둥근 눈썹', '눈썹', '각진 눈썹'], ['도톰한 입술', '입술', '얇은 입술']] },
            { set: TYPE_EXAMPLES[1], k: ['SOFT', 'HARD'],
              diff: [['넓은 눈 사이', '눈 사이', '좁은 눈 사이'], ['짧은 코', '코 길이', '긴 코'], ['짧은 인중', '인중', '긴 인중'], ['짧은 턱', '턱 길이', '긴 턱']] },
          ];
          const isMap = exampleIdx === 2;
          const cmp = CMP[isMap ? 0 : exampleIdx];
          const [lt, rt] = cmp.set.types;
          const setFromEvent = (e: React.PointerEvent<HTMLDivElement>) => {
            const r = e.currentTarget.getBoundingClientRect();
            setCmpPos(Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)));
          };
          const tabBtn = (on: boolean) => ({ fontWeight: on ? 600 : 400, color: on ? '#111111' : '#AAAAAA', background: 'none', border: 'none', cursor: 'pointer' });
          return (
        <section className="mt-12 pt-8 border-t border-[#E5E5E5]">
          <div className="flex items-end justify-between gap-4 mb-4">
            <div>
              <h2 className="text-[1.1rem] font-light text-[#111111] tracking-tight mb-1">타입 예시</h2>
              <p className="text-[12px] text-[#777777]">
                {isMap ? '내 위치와 다른 타입을 한 장에서 비교해 보세요.' : '가운데 선을 좌우로 끌어 두 인상을 비교해 보세요.'}
              </p>
            </div>
            {myCell >= 0 && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#111111] text-white whitespace-nowrap">
                <i className="w-[5px] h-[5px] rounded-full bg-white" />내 타입 · {formDominant} × {propDominant}
              </span>
            )}
          </div>

          {/* 형태 · 비율 은 두 사진 겹쳐 보기, 형태·비율 은 2×2 지도 */}
          <div className="flex border-b border-[#E0E0E0] mb-5">
            {['형태', '비율', '형태·비율'].map((label, i) => (
              <button key={label} onClick={() => { setExampleIdx(i); setCmpPos(50); }} className="relative pb-3 mr-8 text-[14px] tracking-tight" style={tabBtn(i === exampleIdx)}>
                {label}
                {i === exampleIdx && <motion.div layoutId="extab" className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#111111]" />}
              </button>
            ))}
          </div>

          {isMap ? (
            <>
              <div className="grid gap-1.5" style={{ gridTemplateColumns: '22px minmax(0, 1fr)', gridTemplateRows: 'minmax(0, 1fr) 22px' }}>
                <div className="flex flex-col justify-between items-center text-[10.5px] tracking-[0.18em] text-[#777777]" style={{ fontFamily: MONO, writingMode: 'vertical-rl', transform: 'rotate(180deg)', flexDirection: 'row' }}>
                  <span>HARD</span><span>SOFT</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {MAP.types.map((t, i) => (
                    <figure key={t.label} className="m-0 relative" style={i === myCell ? { outline: '2px solid #111111', outlineOffset: 3 } : undefined}>
                      <div className="relative overflow-hidden bg-[#F7F7F5]" style={{ aspectRatio: '4 / 3.6' }}>
                        <img src={t.photo} alt={`${AXES[i]} ${t.label} 예시`} className="w-full h-full object-cover" style={{ objectPosition: '50% 56%' }} />
                        <figcaption className="absolute left-0 right-0 bottom-0 px-3.5 pb-3 pt-7 text-white" style={{ background: 'linear-gradient(transparent, rgba(0,0,0,.55))' }}>
                          <span className="block text-[10px] tracking-[0.18em] opacity-80" style={{ fontFamily: MONO }}>{AXES[i]}</span>
                          <span className="block text-[16px] font-semibold mt-0.5">{t.label}</span>
                        </figcaption>
                        {i === myCell && (
                          <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#111111] text-white">
                            <i className="w-[5px] h-[5px] rounded-full bg-white" />내 타입
                          </span>
                        )}
                      </div>
                    </figure>
                  ))}
                </div>
                <div className="col-start-2 flex items-center justify-between text-[10.5px] tracking-[0.18em] text-[#777777]" style={{ fontFamily: MONO }}>
                  <span>WARM</span><i className="flex-1 h-px bg-[#E5E5E5] mx-3" /><span>COOL</span>
                </div>
              </div>
              <p className="mt-3 text-right text-[12px] text-[#777777]">형태(Warm–Cool) × 비율(Soft–Hard)</p>
            </>
          ) : (
            // 형태·비율 지도와 같은 폭 — 지도 왼쪽 세로 글자 칸(22px) + 틈(6px) 만큼 들여 시작한다
            <div style={{ marginLeft: 28 }}>
              {/* 두 사진을 한 틀에 겹치고, 왼쪽 사진을 선 위치까지만 보이게 자른다 */}
              <div className="relative overflow-hidden bg-[#F7F7F5] select-none touch-none" style={{ aspectRatio: '4 / 3', cursor: 'ew-resize' }}
                onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setFromEvent(e); }}
                onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) setFromEvent(e); }}>
                <img src={rt.photo} alt={`${cmp.set.zone} ${rt.label} 예시`} className="absolute inset-0 w-full h-full object-cover" style={{ objectPosition: '50% 58%' }} draggable={false} />
                <img src={lt.photo} alt={`${cmp.set.zone} ${lt.label} 예시`} className="absolute inset-0 w-full h-full object-cover" style={{ objectPosition: '50% 58%', clipPath: `inset(0 ${100 - cmpPos}% 0 0)` }} draggable={false} />
                <div className="absolute top-0 bottom-0 w-px bg-white" style={{ left: `${cmpPos}%`, boxShadow: '0 0 0 .5px rgba(0,0,0,.2)' }} />
                <div className="absolute top-1/2 w-[38px] h-[38px] -mt-[19px] -ml-[19px] rounded-full bg-white border border-[#111111] flex items-center justify-center text-[13px]" style={{ left: `${cmpPos}%` }}>⇆</div>
                <div className="absolute left-4 bottom-4 px-3 py-1.5 bg-white/90">
                  <span className="block text-[10px] tracking-[0.18em] text-[#777777]" style={{ fontFamily: MONO }}>{cmp.k[0]}</span>
                  <span className="text-[15px] font-semibold">{lt.label}</span>
                </div>
                <div className="absolute right-4 bottom-4 px-3 py-1.5 bg-white/90 text-right">
                  <span className="block text-[10px] tracking-[0.18em] text-[#777777]" style={{ fontFamily: MONO }}>{cmp.k[1]}</span>
                  <span className="text-[15px] font-semibold">{rt.label}</span>
                </div>
              </div>
              <p className="text-center text-[11.5px] text-[#AAAAAA] mt-2.5">← 끌어서 비교 →</p>
              <div className="mt-4 border-t border-[#111111]">
                {cmp.diff.map(d => (
                  <div key={d[1]} className="grid items-center py-2.5 border-b border-[#E5E5E5] text-[13.5px]" style={{ gridTemplateColumns: '1fr 110px 1fr' }}>
                    <span>{d[0]}</span>
                    <span className="text-center text-[11.5px] text-[#AAAAAA]">{d[1]}</span>
                    <span className="text-right">{d[2]}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
          );
        })()}
      </div>
    </div>
  );
}
