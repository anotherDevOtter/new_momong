'use client';

/**
 * 얼굴 사진으로 퍼스널컬러 자동 분석 — 시험용 개발 페이지. (2026-12-23)
 *
 * 얼굴 사진을 올리면 색온도·명도·채도·대비감·피부 Lab·12톤·헤어컬러 적합도를 내고
 * 상위 톤 팔레트를 얼굴 아래에 대 보는 가상 드레이핑을 보여 준다.
 * 실제 상담 화면과는 아직 연결하지 않는다. 운영 빌드에서는 열리지 않는다.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { notFound } from 'next/navigation';
import { detectLandmarks } from '@/components/new/useFaceLandmarks';
import { TONE_BY_KEY, type ToneKey } from '@/components/personalColor/tones';
import {
  REGION_LABEL, analyze, chroma, collectSamples, hueAngle, itaClass, pixelsAround,
  type Analysis, type FitRow, type Img, type RGB, type RegionKey, type Samples, type WhiteMode,
} from '@/lib/personal-color/analyze';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const INK = '#111111';
const MAX_SIDE = 1600;

const LABEL_KO: Record<string, string> = {
  Warm: '웜', Neutral: '뉴트럴', Cool: '쿨',
  Light: '밝음', Medium: '중간', Dark: '어두움',
  Soft: '부드러움', Clear: '선명', Low: '낮음', High: '높음',
};

const WHITE_MODES: { key: WhiteMode; label: string }[] = [
  { key: 'sclera', label: '눈 흰자로 자동 보정' },
  { key: 'cape', label: '흰 케이프로 자동 보정' },
  { key: 'manual', label: '흰 물체 직접 찍기' },
  { key: 'none', label: '보정 안 함' },
];

const WHITE_USED_LABEL: Record<WhiteMode, string> = { sclera: '눈 흰자', cape: '흰 케이프', manual: '직접 찍은 흰 물체', none: '없음' };

function Tool() {
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'fail'>('idle');
  const [samples, setSamples] = useState<Samples | null>(null);
  const [mode, setMode] = useState<WhiteMode>('sclera');
  const [manualWhite, setManualWhite] = useState<{ x: number; y: number; px: RGB[] } | null>(null);
  const [showMarks, setShowMarks] = useState(true);
  const photoRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<Img | null>(null);
  const viewRef = useRef<HTMLCanvasElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const result: Analysis | null = useMemo(
    () => (samples ? analyze(samples, mode, manualWhite?.px ?? null) : null),
    [samples, mode, manualWhite],
  );

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setStatus('loading');
    setManualWhite(null);
    const url = URL.createObjectURL(file);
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
      const data = ctx.getImageData(0, 0, c.width, c.height).data;
      photoRef.current = c;
      imgRef.current = { width: c.width, height: c.height, data };
      const lms = await detectLandmarks(url);
      if (!lms) { setSamples(null); setStatus('fail'); return; }
      setSamples(collectSamples(imgRef.current, lms));
      setStatus('done');
    } catch (e) {
      console.error(e);
      setSamples(null);
      setStatus('fail');
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  // 사진 + 잰 부위 표시
  useEffect(() => {
    const view = viewRef.current, photo = photoRef.current;
    if (!view || !photo || !samples) return;
    view.width = photo.width;
    view.height = photo.height;
    const ctx = view.getContext('2d')!;
    ctx.drawImage(photo, 0, 0);
    const u = Math.max(1, photo.width / 500);
    if (showMarks) {
      ctx.lineWidth = 1.6 * u;
      ctx.strokeStyle = '#FFFFFF';
      for (const m of samples.markers) {
        ctx.setLineDash(m.key === 'hair' ? [5 * u, 4 * u] : []);
        ctx.beginPath();
        if (m.r !== undefined) ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        else ctx.rect(m.x, m.y, m.w ?? 0, m.h ?? 0);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      // 큰 부위만 이름표
      ctx.font = `500 ${11 * u}px ${MONO}`;
      ctx.textBaseline = 'middle';
      const named = new Set<RegionKey>();
      for (const m of samples.markers) {
        if (!['cheekL', 'cheekR', 'forehead', 'hair'].includes(m.key) || named.has(m.key)) continue;
        named.add(m.key);
        const label = REGION_LABEL[m.key];
        const tx = m.r !== undefined ? m.x + m.r + 4 * u : m.x;
        const ty = m.r !== undefined ? m.y : m.y - 9 * u;
        const tw = ctx.measureText(label).width + 10 * u;
        ctx.fillStyle = INK; ctx.fillRect(tx, ty - 8 * u, tw, 16 * u);
        ctx.fillStyle = '#FFFFFF'; ctx.fillText(label, tx + 5 * u, ty);
      }
    }
    if (manualWhite && mode === 'manual') {
      ctx.strokeStyle = '#E8344E'; ctx.lineWidth = 2.5 * u;
      ctx.beginPath(); ctx.arc(manualWhite.x, manualWhite.y, 12 * u, 0, Math.PI * 2); ctx.stroke();
    }
  }, [samples, showMarks, manualWhite, mode]);

  const onPhotoClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (mode !== 'manual' || !imgRef.current || !viewRef.current) return;
    const rect = viewRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * imgRef.current.width;
    const y = ((e.clientY - rect.top) / rect.height) * imgRef.current.height;
    const r = Math.max(6, imgRef.current.width / 80);
    setManualWhite({ x, y, px: pixelsAround(imgRef.current, x, y, r) });
  };

  return (
    <div style={{ background: '#FFFFFF', minHeight: '100vh', color: INK }}>
      <div className="max-w-6xl mx-auto" style={{ padding: '32px 20px 80px' }}>
        <p style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.24em', color: '#999999' }}>PERSONAL COLOR · 시험용</p>
        <h1 style={{ fontSize: 24, fontWeight: 600, marginTop: 8 }}>얼굴 사진으로 퍼스널컬러 자동 분석</h1>
        <p style={{ fontSize: 13, color: '#555555', marginTop: 6, lineHeight: 1.7 }}>
          정면 · 화장 안 한 얼굴 · 자연광이나 흰 조명 · 앞머리는 넘기고 · 눈은 크게 뜨고.
          옆에 흰 종이를 같이 찍으면 &lsquo;흰 물체 직접 찍기&rsquo;로 더 정확하게 보정할 수 있어요.
          사진은 이 컴퓨터 안에서만 분석하고 어디에도 보내지 않아요.
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 24, paddingBottom: 24, borderBottom: '1px solid #E5E5E5' }}>
          <button type="button" onClick={() => fileRef.current?.click()} className="rounded-full" style={{ height: 40, padding: '0 22px', fontSize: 13, background: INK, color: '#FFFFFF' }}>
            얼굴 사진 고르기
          </button>
          <span style={{ width: 1, height: 24, background: '#E5E5E5', margin: '0 8px' }} />
          <span style={{ fontSize: 12, color: '#999999' }}>조명 보정</span>
          {WHITE_MODES.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => setMode(m.key)}
              className="rounded-full"
              style={{ height: 34, padding: '0 14px', fontSize: 12, border: `1px solid ${mode === m.key ? INK : '#E5E5E5'}`, background: mode === m.key ? INK : '#FFFFFF', color: mode === m.key ? '#FFFFFF' : '#555555' }}
            >
              {m.label}
            </button>
          ))}
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
        </div>

        {status === 'loading' && <p style={{ marginTop: 32, fontSize: 14, color: '#555555' }}>얼굴의 점을 찾는 중이에요… (처음 한 번은 분석 도구를 받느라 10~20초 걸려요)</p>}
        {status === 'fail' && <p style={{ marginTop: 32, fontSize: 14, color: '#D93025' }}>얼굴을 찾지 못했어요. 한 사람만, 정면을 본 사진으로 다시 해 주세요.</p>}
        {status === 'idle' && <p style={{ marginTop: 32, fontSize: 14, color: '#999999' }}>얼굴 사진을 올려 주세요.</p>}

        {status === 'done' && samples && (
          <div className="grid md:grid-cols-[minmax(0,380px)_minmax(0,1fr)]" style={{ gap: 32, marginTop: 32 }}>
            {/* 왼쪽: 사진 */}
            <div>
              <canvas
                ref={viewRef}
                onClick={onPhotoClick}
                style={{ width: '100%', height: 'auto', borderRadius: 12, border: '1px solid #E5E5E5', cursor: mode === 'manual' ? 'crosshair' : 'default' }}
              />
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, fontSize: 12, color: '#555555' }}>
                <input type="checkbox" checked={showMarks} onChange={(e) => setShowMarks(e.target.checked)} />
                색을 잰 부위 보기
              </label>
              {mode === 'manual' && (
                <p style={{ fontSize: 12, color: '#E8344E', marginTop: 6 }}>사진에서 흰 종이·흰 옷·흰 벽을 눌러 주세요.</p>
              )}
              {result && <RegionTable result={result} />}
            </div>

            {/* 오른쪽: 결과 */}
            {!result ? (
              <p style={{ fontSize: 14, color: '#D93025' }}>피부 색을 읽지 못했어요. 얼굴이 더 크게 나온 사진으로 다시 해 주세요.</p>
            ) : (
              <div>
                {result.warnings.length > 0 && (
                  <div style={{ border: '1px solid #F2C4C0', background: '#FDF5F4', borderRadius: 12, padding: '14px 16px', marginBottom: 24 }}>
                    {result.warnings.map((w) => <p key={w} style={{ fontSize: 13, color: '#B3261E', lineHeight: 1.7 }}>· {w}</p>)}
                  </div>
                )}
                <ToneResult result={result} />
                <AxisTable result={result} />
                <Draping photo={photoRef.current} samples={samples} result={result} />
                <HairSection result={result} />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Eyebrow({ children, top = 32 }: { children: React.ReactNode; top?: number }) {
  return <p style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.24em', color: '#999999', marginTop: top }}>{children}</p>;
}

const toneShort = (key: ToneKey) => TONE_BY_KEY[key].subtitle.split(' · ')[0];

/** 12톤 결과 */
function ToneResult({ result }: { result: Analysis }) {
  const [open, setOpen] = useState(false);
  const top = result.tones[0];
  const tone = TONE_BY_KEY[top.key];
  const list = open ? result.tones : result.tones.slice(0, 3);
  const strip = tone.palette.flatMap((r) => r.colors).slice(0, 5);
  return (
    <div>
      <Eyebrow top={0}>계절 톤 · 12톤 자동 추천</Eyebrow>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 12 }}>
        <div style={{ display: 'flex', borderRadius: 8, overflow: 'hidden' }}>
          {strip.map((c, i) => <span key={c + i} style={{ width: 22, height: 44, background: c }} />)}
        </div>
        <div>
          <p style={{ fontSize: 22, fontWeight: 600 }}>
            {top.name} <span style={{ fontSize: 14, color: '#555555', fontWeight: 500 }}>{Math.round(top.pct)}%</span>
          </p>
          <p style={{ fontSize: 12, color: '#999999', marginTop: 2 }}>{tone.subtitle}</p>
        </div>
      </div>
      <p style={{ marginTop: 12, fontSize: 13, color: result.confident ? '#1E7B45' : '#B26B00' }}>
        {result.confident
          ? '1등이 뚜렷해요. 자동 결과로 보여 줘도 돼요.'
          : `1등과 2등(${result.tones[1].name}) 차이가 작아요. 상담사가 가상 드레이핑으로 확인해 주세요.`}
      </p>
      <div style={{ marginTop: 12 }}>
        {list.map((t, i) => (
          <div key={t.key} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '5px 0' }}>
            <span style={{ width: 14, height: 14, borderRadius: 7, background: TONE_BY_KEY[t.key].palette[0]?.colors[2] ?? '#CCCCCC', border: '1px solid #E5E5E5' }} />
            <span style={{ width: 96, fontSize: 13, fontWeight: i === 0 ? 600 : 400, color: i === 0 ? INK : '#555555' }}>{t.name}</span>
            <span style={{ flex: 1, height: 6, background: '#F0F0F0', borderRadius: 3, overflow: 'hidden' }}>
              <span style={{ display: 'block', width: `${Math.round(t.pct)}%`, height: '100%', background: i === 0 ? INK : '#AAAAAA' }} />
            </span>
            <span style={{ width: 40, textAlign: 'right', fontSize: 12, color: '#555555' }}>{Math.round(t.pct)}%</span>
          </div>
        ))}
      </div>
      <button type="button" onClick={() => setOpen(!open)} style={{ marginTop: 6, fontSize: 12, color: '#555555', textDecoration: 'underline' }}>
        {open ? '3개만 보기' : '12톤 전부 보기'}
      </button>
    </div>
  );
}

/** 색온도·명도·채도·대비감 + 피부 Lab */
function AxisTable({ result }: { result: Analysis }) {
  const { axes, labels, skin } = result;
  const rows: { name: string; label: string; v: number; left: string; right: string; how: string }[] = [
    { name: '색온도', label: labels.temp, v: axes.cool, left: '웜', right: '쿨', how: `피부 색상각 ${hueAngle(skin.lab).toFixed(1)}° (클수록 노란 기운)` },
    { name: '명도', label: labels.value, v: axes.deep, left: '밝음', right: '어두움', how: `피부 L* ${skin.lab.L.toFixed(1)}${result.regions.hair ? ` · 머리 L* ${result.regions.hair.lab.L.toFixed(1)}` : ''}` },
    { name: '채도', label: labels.chroma, v: axes.soft, left: '선명', right: '부드러움', how: `피부 채도 C* ${chroma(skin.lab).toFixed(1)}` },
    { name: '대비감', label: labels.contrast, v: axes.contrast, left: '낮음', right: '높음', how: `피부와 이목구비 밝기 차 ${(skin.lab.L - result.featureL).toFixed(1)}` },
  ];
  return (
    <div>
      <Eyebrow>분석 항목 · AI-Hub 실측 기준</Eyebrow>
      <div style={{ marginTop: 8 }}>
        {rows.map((r) => (
          <div key={r.name} style={{ padding: '12px 0', borderBottom: '1px solid #F0F0F0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontSize: 15, fontWeight: 600 }}>{r.name}</span>
              <span style={{ fontSize: 14, fontWeight: 600 }}>
                {r.label} <span style={{ fontSize: 12, color: '#555555', fontWeight: 500 }}>{LABEL_KO[r.label]}</span>
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
              <span style={{ width: 52, fontSize: 11, color: '#999999' }}>{r.left}</span>
              <Scale v={r.v} />
              <span style={{ width: 52, fontSize: 11, color: '#999999', textAlign: 'right' }}>{r.right}</span>
            </div>
            <p style={{ fontSize: 12, color: '#999999', marginTop: 6 }}>{r.how}</p>
          </div>
        ))}
        <div style={{ padding: '12px 0', borderBottom: '1px solid #F0F0F0', display: 'flex', alignItems: 'center', gap: 14 }}>
          <span style={{ width: 44, height: 44, borderRadius: 10, background: skin.hex, border: '1px solid #E5E5E5', flex: 'none' }} />
          <div style={{ flex: 1 }}>
            <p style={{ fontSize: 15, fontWeight: 600 }}>피부색 L*a*b*</p>
            <p style={{ fontFamily: MONO, fontSize: 13, marginTop: 2 }}>
              L* {skin.lab.L.toFixed(1)} · a* {skin.lab.a.toFixed(1)} · b* {skin.lab.b.toFixed(1)}
            </p>
            <p style={{ fontSize: 12, color: '#999999', marginTop: 2 }}>
              ITA {result.ita.toFixed(1)}° ({itaClass(result.ita)}) · {skin.hex.toUpperCase()} · 양 볼 + 이마 {skin.n.toLocaleString()}개 점
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** 0~1 위치 막대 — 눈금 두 개가 세 구간(낮음/중간/높음) 경계 */
function Scale({ v }: { v: number }) {
  return (
    <div style={{ position: 'relative', flex: 1, height: 14 }}>
      <div style={{ position: 'absolute', top: 6, left: 0, right: 0, height: 2, background: '#EEEEEE' }} />
      {[38, 62].map((p) => <div key={p} style={{ position: 'absolute', top: 3, left: `${p}%`, width: 1, height: 8, background: '#CCCCCC' }} />)}
      <div style={{ position: 'absolute', top: 1, left: `calc(${Math.round(v * 100)}% - 6px)`, width: 12, height: 12, borderRadius: 6, background: INK, border: '2px solid #FFFFFF', boxShadow: '0 0 0 1px #111111' }} />
    </div>
  );
}

type DrapeFill = { kind: 'solid'; hex: string } | { kind: 'stripes'; colors: string[] };

const GOLD = '#D4AF4F';
const SILVER = '#C4C8CD';

/** 4계절 대표 드레이프 — 계절마다 대표 PCCS 톤 하나로 4색을 만든다 */
const SEASON_DRAPES: { season: 'spring' | 'summer' | 'autumn' | 'winter'; name: string; pccs: string; desc: string }[] = [
  { season: 'spring', name: '봄', pccs: 'b', desc: '코랄 · 옐로 · 연두 · 아쿠아' },
  { season: 'summer', name: '여름', pccs: 'lt', desc: '로즈 · 라벤더 · 스카이블루 · 민트' },
  { season: 'autumn', name: '가을', pccs: 's', desc: '오렌지 · 머스터드 · 올리브 · 틸' },
  { season: 'winter', name: '겨울', pccs: 'v', desc: '마젠타 · 로열블루 · 에메랄드 · 레드' },
];

/**
 * 12톤 — 각 톤이 해당하는 PCCS 톤(명도·채도 묶음) 표시. 천 색은 pccsColors 가 PCCS 톤 밝기·선명도로 만든 4색.
 */
const TONE_DRAPES: { key: ToneKey; pccs: string; hex: string; desc: string }[] = [
  { key: 'spring-light', pccs: 'lt', hex: '#F7AE8E', desc: '라이트 피치' },
  { key: 'spring-true', pccs: 'b', hex: '#F28A4E', desc: '브라이트 오렌지' },
  { key: 'spring-bright', pccs: 'v', hex: '#F0533A', desc: '비비드 코랄레드' },
  { key: 'summer-light', pccs: 'p', hex: '#F1C6D8', desc: '페일 핑크' },
  { key: 'summer-true', pccs: 'lt', hex: '#D98FB0', desc: '라이트 로즈' },
  { key: 'summer-mute', pccs: 'ltg', hex: '#A98D9D', desc: '그레이시 모브' },
  { key: 'autumn-mute', pccs: 'sf', hex: '#B89A78', desc: '소프트 베이지' },
  { key: 'autumn-true', pccs: 's', hex: '#B8612E', desc: '스트롱 테라코타' },
  { key: 'autumn-dark', pccs: 'dk', hex: '#6B3E22', desc: '다크 브라운' },
  { key: 'winter-bright', pccs: 'v', hex: '#DE1F86', desc: '비비드 푸시아' },
  { key: 'winter-true', pccs: 'dp', hex: '#B5123F', desc: '딥 쿨레드' },
  { key: 'winter-dark', pccs: 'dkg', hex: '#3A2350', desc: '다크 플럼' },
];

/** 가상 드레이핑 — 골드·실버(한 색), 4계절·12톤(PCCS) 팔레트 드레이프를 얼굴 아래에 대 본다 */
type DrapeItem = { id: string; title: string; note?: string; fill: DrapeFill; pick: boolean };

/**
 * 가상 드레이핑 — 분석 추천(검은 테두리)을 보여 주고, 디자이너가 카드를 눌러 골라서
 * '확대 비교'로 크게 나란히 다시 본다. (예: 봄·여름, 봄·가을, 12톤 중 몇 개)
 */
function Draping({ photo, samples, result }: { photo: HTMLCanvasElement | null; samples: Samples; result: Analysis }) {
  const top = result.tones[0].key;
  const topSeason = TONE_BY_KEY[top].season;
  const warm = result.axes.cool < 0.5;
  const [picked, setPicked] = useState<string[]>([]);
  const [zoom, setZoom] = useState(false);
  const metal: DrapeItem[] = [
    { id: 'metal:gold', title: '골드', note: '웜', fill: { kind: 'solid', hex: GOLD }, pick: warm },
    { id: 'metal:silver', title: '실버', note: '쿨', fill: { kind: 'solid', hex: SILVER }, pick: !warm },
  ];
  const seasons: DrapeItem[] = SEASON_DRAPES.map((d) => ({
    id: `season:${d.season}`, title: d.name, note: `PCCS ${d.pccs} 톤 · ${d.desc}`,
    fill: { kind: 'stripes', colors: pccsColors(d.pccs, d.season) }, pick: d.season === topSeason,
  }));
  const tones: DrapeItem[] = TONE_DRAPES.map((d) => ({
    id: `tone:${d.key}`, title: toneShort(d.key), note: `PCCS ${d.pccs} 톤`,
    fill: { kind: 'stripes', colors: pccsColors(d.pccs, d.key) }, pick: d.key === top,
  }));
  const byId = new Map([...metal, ...seasons, ...tones].map((d) => [d.id, d]));
  // 같은 단계끼리만 비교 — 다른 단계 카드를 누르면 그 카드부터 새로 고른다
  const group = (id: string) => id.split(':')[0];
  const toggle = (id: string) => setPicked((p) => {
    if (p.includes(id)) return p.filter((x) => x !== id);
    return p.length && group(p[0]) !== group(id) ? [id] : [...p, id];
  });
  const GROUP_NAME: Record<string, string> = { metal: '골드·실버', season: '4계절', tone: '12톤' };
  const compareAll = (items: DrapeItem[]) => { setPicked(items.map((d) => d.id)); setZoom(true); };
  const chosen = picked.map((id) => byId.get(id)).filter((d): d is DrapeItem => !!d);
  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setZoom(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoom]);

  const grid = (cols: number) => ({ display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: 10, marginTop: 10 });
  const sub = (t: string, all?: DrapeItem[], allLabel?: string) => (
    <div style={{ display: 'flex', alignItems: 'center', marginTop: 22 }}>
      <p style={{ fontSize: 13, fontWeight: 600 }}>{t}</p>
      <span style={{ flex: 1 }} />
      {all && <button type="button" onClick={() => compareAll(all)} style={{ fontSize: 11, fontWeight: 600, padding: '5px 10px', borderRadius: 6, cursor: 'pointer', border: '1px solid #DDDDDD', background: '#FFFFFF', color: INK }}>{allLabel}</button>}
    </div>
  );
  const card = (d: DrapeItem) => (
    <DrapeCard key={d.id} photo={photo} samples={samples} fill={d.fill} title={d.title} note={d.note} pick={d.pick}
      order={picked.indexOf(d.id) + 1} onClick={() => toggle(d.id)} />
  );
  const btn = (primary: boolean) => ({
    fontSize: 12, fontWeight: 600, padding: '8px 14px', borderRadius: 8, cursor: 'pointer',
    border: `1px solid ${INK}`, background: primary ? INK : '#FFFFFF', color: primary ? '#FFFFFF' : INK,
  });
  return (
    <div>
      <Eyebrow>가상 드레이핑 · 얼굴빛 비교</Eyebrow>
      <p style={{ fontSize: 12, color: '#999999', marginTop: 6 }}>
        얼굴이 화사하고 그림자·붉은기가 줄어 보이는 쪽이 어울리는 색이에요. 검은 테두리는 분석 추천이에요.
        같은 단계(골드·실버 / 4계절 / 12톤) 카드를 눌러 고른 뒤 &lsquo;확대 비교&rsquo;로 크게 나란히 보고 최종 판단해 주세요. 다른 단계 카드를 누르면 새로 골라져요.
      </p>
      <div style={{ position: 'sticky', top: 0, zIndex: 5, background: '#FFFFFF', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', padding: '10px 0', marginTop: 6, borderBottom: '1px solid #F0F0F0' }}>
        <span style={{ fontSize: 12, color: picked.length ? INK : '#999999', fontWeight: 600 }}>
          {picked.length ? `${GROUP_NAME[group(picked[0])]} ${picked.length}개 선택 · ${chosen.map((d) => d.title).join(' · ')}` : '같은 단계 카드끼리 골라 주세요'}
        </span>
        <span style={{ flex: 1 }} />
        <button type="button" style={btn(false)} onClick={() => setPicked(result.tones.slice(0, 3).map((t) => `tone:${t.key}`))}>추천 3톤 고르기</button>
        {picked.length > 0 && <button type="button" style={btn(false)} onClick={() => setPicked([])}>선택 해제</button>}
        <button type="button" style={{ ...btn(true), opacity: picked.length ? 1 : 0.3 }} disabled={!picked.length} onClick={() => setZoom(true)}>확대 비교</button>
      </div>
      {sub('1단계 · 골드 vs 실버', metal, '골드·실버 바로 비교')}
      <div style={grid(4)}>{metal.map(card)}</div>
      {sub('2단계 · 4계절 (PCCS 대표 톤)', seasons, '4계절 모두 비교')}
      <div style={grid(4)}>{seasons.map(card)}</div>
      {sub('3단계 · 12톤 (PCCS 톤 기준)')}
      <div style={grid(6)}>{tones.map(card)}</div>
      {zoom && chosen.length > 0 && (
        <div role="dialog" aria-label="확대 비교" onClick={() => setZoom(false)}
          style={{ position: 'fixed', inset: 0, zIndex: 100, background: '#FFFFFF', display: 'flex', flexDirection: 'column', padding: '20px 24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <p style={{ fontSize: 15, fontWeight: 700 }}>확대 비교</p>
            <p style={{ fontSize: 12, color: '#999999' }}>얼굴빛이 더 맑고 화사한 쪽을 골라 주세요 · 바깥을 누르거나 Esc 로 닫기</p>
            <span style={{ flex: 1 }} />
            <button type="button" style={btn(false)} onClick={() => setZoom(false)}>닫기</button>
          </div>
          <div style={{ flex: 1, minHeight: 0, display: 'flex', gap: 16, justifyContent: 'center', alignItems: 'center', marginTop: 14 }}>
            {chosen.map((d) => (
              <div key={d.id} onClick={(e) => e.stopPropagation()} style={{ flex: '1 1 0', minWidth: 0, maxWidth: 'calc((100vh - 150px) * 2 / 3)' }}>
                <DrapeCard photo={photo} samples={samples} fill={d.fill} title={d.title} note={d.note} pick={d.pick} big />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * PCCS 톤 색 만들기 — 같은 색상(빨강·노랑…)이라도 톤마다 밝기·선명도가 정해져 있다.
 * 비비드(v)·브라이트(b)·스트롱(s)처럼 선명한 톤은 색상마다 자연스러운 밝기가 달라서(노랑은 밝고 보라는 어둡다)
 * 그 밝기를 따라가고, 흐린 톤(p·ltg·sf·dk·dkg…)은 거의 같은 밝기로 맞춘다.
 */
const PEAK_L: [number, number][] = [[0, 48], [30, 50], [55, 66], [95, 90], [120, 82], [150, 62], [200, 68], [260, 45], [300, 36], [340, 50], [360, 48]];
function peakL(h: number) {
  for (let i = 1; i < PEAK_L.length; i++) {
    const [a, la] = PEAK_L[i - 1], [b, lb] = PEAK_L[i];
    if (h <= b) return la + ((lb - la) * (h - a)) / (b - a);
  }
  return 48;
}
/** PCCS 톤별 밝기(L) 규칙과 선명도(C) */
const PCCS_TONE: Record<string, { L: (p: number) => number; C: number }> = {
  v: { L: (p) => p, C: 85 },
  b: { L: (p) => p + (90 - p) * 0.3, C: 62 },
  s: { L: (p) => p * 0.78, C: 58 }, // 스트롱은 비비드보다 한 단계 짙다 (노랑·연두가 너무 밝으면 봄처럼 보임)
  dp: { L: (p) => p * 0.74, C: 60 }, // 너무 어두우면 다크처럼 보여서 한 단계 밝게
  lt: { L: (p) => 84 + (p - 60) * 0.12, C: 36 }, // 라이트는 브라이트보다 확실히 밝게
  sf: { L: (p) => 68 + (p - 60) * 0.1, C: 32 },
  d: { L: (p) => 52 + (p - 60) * 0.1, C: 24 },
  dk: { L: (p) => 31 + (p - 60) * 0.18, C: 36 }, // 다크도 색끼리 구분되게
  p: { L: (p) => 89 + (p - 60) * 0.05, C: 14 },
  ltg: { L: (p) => 72 + (p - 60) * 0.05, C: 17 }, // 뮤트도 색끼리 구분은 되게
  g: { L: () => 50, C: 9 },
  dkg: { L: (p) => 26 + (p - 60) * 0.08, C: 17 },
};
/** 계절별 4가지 색상 (Lab 색상각) — 봄·가을은 따뜻한 쪽, 여름·겨울은 차가운 쪽 */
const SEASON_HUES: Record<string, number[]> = {
  spring: [40, 90, 125, 195], // 코랄 · 옐로 · 연두 · 아쿠아
  summer: [355, 305, 250, 185], // 로즈 · 라벤더 · 스카이블루 · 민트
  autumn: [55, 85, 110, 200], // 오렌지 · 머스터드 · 올리브 · 틸
  winter: [345, 280, 160, 25], // 마젠타 · 로열블루 · 에메랄드 · 레드
};
function lchHex(L: number, C: number, h: number) {
  const toRgb = (c: number) => {
    const a = c * Math.cos((h * Math.PI) / 180), b = c * Math.sin((h * Math.PI) / 180);
    const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
    const inv = (t: number) => (t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787);
    const X = inv(fx) * 0.95047, Y = inv(fy), Z = inv(fz) * 1.08883;
    const lin = [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z];
    return lin.map((v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
  };
  // 화면에 못 내는 색이면 선명도만 조금씩 낮춘다
  let lo = 0, hi = C, best = toRgb(0);
  for (let k = 0; k < 20; k++) {
    const m = (lo + hi) / 2, c = toRgb(m);
    if (c.every((v) => v >= -0.001 && v <= 1.001)) { lo = m; best = c; } else hi = m;
  }
  return '#' + best.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
}
/** key 는 'spring' 같은 계절이나 'spring-light' 같은 12톤 모두 된다 */
function pccsColors(pccs: string, key: string): string[] {
  const t = PCCS_TONE[pccs];
  return SEASON_HUES[key.split('-')[0]].map((h) => lchHex(Math.min(95, t.L(peakL(h))), t.C, h));
}

function DrapeCard({ photo, samples, fill, title, note, pick, order = 0, onClick, big }: {
  photo: HTMLCanvasElement | null; samples: Samples; fill: DrapeFill; title: string; note?: string; pick?: boolean;
  /** 고른 순서 (0 = 안 고름) */ order?: number; onClick?: () => void; /** 확대 비교용 큰 그림 */ big?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const fillKey = JSON.stringify(fill);
  useEffect(() => {
    const c = ref.current;
    if (!c || !photo) return;
    const f = JSON.parse(fillKey) as DrapeFill;
    const k = big ? 3 : 1; // 확대할 때는 3배 크기로 그려서 흐리지 않게
    const W = 240 * k, H = 360 * k;
    c.width = W; c.height = H;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    // 사진 밖으로 나가는 부분은 사진 왼쪽 위 배경색으로 채운다
    const bg = photo.getContext('2d')?.getImageData(4, 4, 1, 1).data;
    ctx.fillStyle = bg ? `rgb(${bg[0]},${bg[1]},${bg[2]})` : '#EFEFEF';
    ctx.fillRect(0, 0, W, H);
    const { x, y, w, h } = samples.faceBox;
    // 상반신이 보이게 얼굴 상자를 카드 너비의 72%로 줄여 가운데·위쪽에 둔다 (턱은 상자 높이의 80% 지점)
    const s = (W * 0.72) / w;
    const top0 = 6 * k;
    const sx = x + w / 2 - W / 2 / s;
    const sy = y - top0 / s;
    ctx.drawImage(photo, sx, sy, W / s, H / s, 0, 0, W, H);
    const fw = (w / 1.6) * s; // 얼굴 너비 (카드 위)
    const top = top0 + h * 0.8 * s + fw * 0.04; // 턱 바로 아래
    const D = H - top;
    // 천 바탕
    if (f.kind === 'solid') {
      ctx.fillStyle = f.hex;
      ctx.fillRect(0, top, W, D);
    } else {
      const bw = W / f.colors.length;
      f.colors.forEach((col, i) => { ctx.fillStyle = col; ctx.fillRect(i * bw, top, bw + 1, D); });
    }
    // 주름 없이 평평하게 — 위는 살짝 밝게, 아래로 갈수록 살짝 어둡게
    const v = ctx.createLinearGradient(0, top, 0, H);
    v.addColorStop(0, 'rgba(255,255,255,0.10)');
    v.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = v;
    ctx.fillRect(0, top, W, D);
  }, [photo, samples, fillKey, big]);
  const on = order > 0;
  return (
    <div onClick={onClick} role={onClick ? 'button' : undefined} aria-pressed={onClick ? on : undefined}
      style={{ position: 'relative', cursor: onClick ? 'pointer' : 'default' }}>
      <canvas ref={ref} style={{
        display: 'block', width: '100%', height: 'auto', borderRadius: big ? 14 : 10,
        border: pick ? `2px solid ${INK}` : '1px solid #E5E5E5',
        outline: on ? `3px solid ${INK}` : 'none', outlineOffset: 2,
        maxHeight: big ? 'calc(100vh - 150px)' : undefined, objectFit: 'contain',
      }} />
      {onClick && (
        <span style={{
          position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 11, fontSize: 12, fontWeight: 700,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: on ? INK : 'rgba(255,255,255,0.85)', color: on ? '#FFFFFF' : '#999999', border: on ? 'none' : '1px solid #DDDDDD',
        }}>{on ? order : ''}</span>
      )}
      <p style={{ fontSize: big ? 16 : 12, fontWeight: 600, marginTop: 6 }}>{title}{pick ? ' · 추천' : ''}</p>
      {note && <p style={{ fontSize: big ? 13 : 11, color: '#999999', marginTop: 2 }}>{note}</p>}
    </div>
  );
}

/** 헤어컬러 적합도 */
function HairSection({ result }: { result: Analysis }) {
  const top = result.tones[0].key;
  const groups: [string, FitRow[]][] = [['명도', result.hair.value], ['색상', result.hair.hue], ['채도', result.hair.chroma]];
  return (
    <div>
      <Eyebrow>헤어컬러 적합도</Eyebrow>
      <div className="grid md:grid-cols-3" style={{ gap: 12, marginTop: 10 }}>
        {groups.map(([name, rows]) => {
          const max = Math.max(...rows.map((x) => x.pct));
          return (
            <div key={name} style={{ border: '1px solid #E5E5E5', borderRadius: 12, padding: '12px 14px' }}>
              <p style={{ fontSize: 13, fontWeight: 600 }}>{name}</p>
              {rows.map((r) => {
                const best = r.pct === max;
                return (
                  <div key={r.label} style={{ marginTop: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, fontSize: 12 }}>
                      <span style={{ fontWeight: best ? 600 : 400, color: best ? INK : '#555555' }}>
                        {r.label} <span style={{ color: '#AAAAAA', fontWeight: 400 }}>{r.detail}</span>
                      </span>
                      <span style={{ color: '#555555' }}>{r.pct}</span>
                    </div>
                    <div style={{ height: 4, background: '#F0F0F0', borderRadius: 2, marginTop: 4, overflow: 'hidden' }}>
                      <div style={{ width: `${r.pct}%`, height: '100%', background: best ? INK : '#BBBBBB' }} />
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      <p style={{ fontSize: 12, color: '#999999', marginTop: 16 }}>{toneShort(top)} 추천 헤어 (무드보드)</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 10, marginTop: 8 }}>
        {TONE_BY_KEY[top].hair.map((h) => (
          <div key={h.src}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={h.src} alt={h.label} style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 10 }} />
            <p style={{ fontSize: 12, marginTop: 4 }}>{h.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/** 부위별로 잰 색 */
function RegionTable({ result }: { result: Analysis }) {
  const keys: RegionKey[] = ['cheekL', 'cheekR', 'forehead', 'brow', 'iris', 'lip', 'hair', 'sclera', 'cape'];
  return (
    <div style={{ marginTop: 24 }}>
      <Eyebrow top={0}>부위별 색 {result.whiteUsed === 'none' ? '(보정 전)' : '(보정 후)'}</Eyebrow>
      <div style={{ marginTop: 8 }}>
        {keys.map((k) => {
          const c = result.regions[k];
          return (
            <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 0', borderBottom: '1px solid #F5F5F5' }}>
              <span style={{ width: 22, height: 22, borderRadius: 6, background: c?.hex ?? 'transparent', border: '1px solid #E5E5E5' }} />
              <span style={{ width: 64, fontSize: 12 }}>{REGION_LABEL[k]}</span>
              <span style={{ fontFamily: MONO, fontSize: 11, color: '#555555' }}>
                {c ? `L ${c.lab.L.toFixed(0)}  a ${c.lab.a.toFixed(0)}  b ${c.lab.b.toFixed(0)}` : '못 찾음'}
              </span>
            </div>
          );
        })}
      </div>
      {result.whiteUsed !== 'none' && (
        <p style={{ fontSize: 11, color: '#999999', marginTop: 8 }}>
          보정 기준 {WHITE_USED_LABEL[result.whiteUsed]} · 곱셈값 R {result.gains[0].toFixed(2)} · G {result.gains[1].toFixed(2)} · B {result.gains[2].toFixed(2)}
        </p>
      )}
    </div>
  );
}

export default function PersonalColorTestPage() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return <Tool />;
}
