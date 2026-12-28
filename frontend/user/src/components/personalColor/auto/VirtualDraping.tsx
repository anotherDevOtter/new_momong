'use client';

/**
 * 가상 드레이핑 — 분석 추천을 보여 주고, 디자이너가 같은 단계 카드끼리 골라
 * '확대 비교'로 크게 나란히 다시 본다. (골드·실버 / 4계절 / 12톤)
 * 디자인(2026-12-27): 화면 전체 너비, 주름진 천, 고른 카드는 가는 테두리만. 딱지·체크칸은 쓰지 않는다.
 */

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { TONE_BY_KEY } from '@/components/personalColor/tones';
import type { Samples } from '@/lib/personal-color/analyze';
import type { Analysis } from '@/lib/personal-color/skinIris';
import { drawFabric, drawPortrait, loadCloths, readyCloths, type Cloths } from './fabric';
import { findNeckline } from '@/lib/personal-color/neckline';
import { GOLD, SILVER, SEASON_DRAPES, TONE_DRAPES, drapeColors, type DrapeFill } from './pccs';

type DrapeItem = { id: string; title: string; note?: string; fill: DrapeFill; pick: boolean };

const group = (id: string) => id.split(':')[0];
const toneShort = (key: keyof typeof TONE_BY_KEY) => TONE_BY_KEY[key].subtitle.split(' · ')[0];

export function VirtualDraping({ photo, samples, result, simple = false }: { photo: HTMLCanvasElement | null; samples: Samples; result: Analysis; /** 고객이 보는 화면 — PCCS 기호를 숨긴다 */ simple?: boolean }) {
  const top = result.tones[0].key;
  const topSeason = TONE_BY_KEY[top].season;
  const warm = result.verdict.warm;
  const [picked, setPicked] = useState<string[]>([]);
  const [zoom, setZoom] = useState(false);

  const metal: DrapeItem[] = [
    { id: 'metal:gold', title: '골드', note: '따뜻한 색', fill: { kind: 'solid', hex: GOLD }, pick: warm },
    { id: 'metal:silver', title: '실버', note: '시원한 색', fill: { kind: 'solid', hex: SILVER }, pick: !warm },
  ];
  const seasons: DrapeItem[] = SEASON_DRAPES.map((d) => ({
    id: `season:${d.season}`, title: d.name, note: simple ? undefined : `PCCS ${d.pccs} · ${d.desc}`,
    fill: { kind: 'stripes', colors: drapeColors(d.pccs, d.season) }, pick: d.season === topSeason,
  }));
  const tones: DrapeItem[] = TONE_DRAPES.map((d) => ({
    id: `tone:${d.key}`, title: toneShort(d.key), note: simple ? undefined : `PCCS ${d.pccs}`,
    fill: { kind: 'stripes', colors: drapeColors(d.pccs, d.key) }, pick: d.key === top,
  }));
  const byId = new Map([...metal, ...seasons, ...tones].map((d) => [d.id, d]));
  const chosen = picked.map((id) => byId.get(id)).filter((d): d is DrapeItem => !!d);

  // 같은 단계끼리만 — 다른 단계 카드를 누르면 그 카드부터 새로 고른다
  const toggle = (id: string) => setPicked((p) => {
    if (p.includes(id)) return p.filter((x) => x !== id);
    return p.length && group(p[0]) !== group(id) ? [id] : [...p, id];
  });
  const compare = (ids: string[]) => { setPicked(ids); setZoom(true); };

  const stage = (title: string, items: DrapeItem[], cols: string, action: string, ids: string[], width = '') => (
    <div className={`mt-16 ${width}`}>
      <div className="flex items-baseline justify-between gap-4 mb-6">
        <h3 className="text-[17px] font-medium tracking-[-0.01em] text-[#111111]">{title}</h3>
        <button type="button" onClick={() => compare(ids)} className="h-9 text-[13px] text-[#555555] underline underline-offset-[6px] decoration-[#CCCCCC] hover:text-[#111111] hover:decoration-[#111111] transition-colors">
          {action}
        </button>
      </div>
      <div className={`grid items-start ${cols}`}>
        {items.map((d) => (
          <FabricCard key={d.id} photo={photo} samples={samples} item={d} order={picked.indexOf(d.id) + 1}
            dim={picked.length > 0 && group(picked[0]) === group(d.id) && !picked.includes(d.id)} onClick={() => toggle(d.id)} />
        ))}
      </div>
    </div>
  );

  return (
    <section className="relative">
      <div className="text-center">
        <h2 className="text-[26px] tracking-[-0.03em] text-[#111111]" style={{ fontWeight: 300 }}>가상 드레이핑</h2>
        <p className="text-[14px] text-[#555555] leading-[170%] mt-3">
          얼굴이 맑고 화사해 보이는 쪽이 어울리는 색이에요.<br />마음에 드는 색을 눌러 나란히 비교해 보세요.
        </p>
      </div>

      {stage('골드와 실버', metal, 'grid-cols-2 gap-5', '크게 비교', metal.map((d) => d.id), 'max-w-[660px] mx-auto')}
      {stage('사계절', seasons, 'grid-cols-2 sm:grid-cols-4 gap-5', '크게 비교', seasons.map((d) => d.id))}
      {stage('열두 가지 톤', tones, 'grid-cols-3 md:grid-cols-6 gap-x-4 gap-y-9', '추천 3톤 비교', result.tones.slice(0, 3).map((t) => `tone:${t.key}`))}

      {/* 고른 색 막대 — 고르면 화면 아래에 뜬다 */}
      <div className="sticky bottom-6 z-10 mt-10 h-14 flex justify-center pointer-events-none">
        <AnimatePresence>
          {chosen.length > 0 && !zoom && (
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} transition={{ duration: 0.25 }}
              className="pointer-events-auto max-w-full h-14 pl-6 pr-2 bg-[#111111] text-white flex items-center gap-5">
              <p className="min-w-0 truncate text-[14px]">{chosen.map((d) => d.title).join('  ·  ')}</p>
              <button type="button" onClick={() => setPicked([])} className="shrink-0 h-10 text-[13px] text-white/70 hover:text-white transition-colors">지우기</button>
              <button type="button" onClick={() => setZoom(true)} className="shrink-0 h-10 px-5 bg-white text-[#111111] text-[13px] font-medium hover:bg-[#EDEDED] transition-colors">크게 비교</button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {zoom && chosen.length > 0 && <CompareView photo={photo} samples={samples} items={chosen} onClose={() => setZoom(false)} />}
      </AnimatePresence>
    </section>
  );
}

/** 드레이프 카드 — 고르면 가는 테두리와 순서, 고르지 않은 카드는 옅어진다 */
function FabricCard({ photo, samples, item, order, dim, onClick }: {
  photo: HTMLCanvasElement | null; samples: Samples; item: DrapeItem; order: number; dim: boolean; onClick: () => void;
}) {
  const on = order > 0;
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className={`group block w-full text-left transition-opacity duration-300 ${dim ? 'opacity-45 hover:opacity-80' : ''}`}>
      <span className={`block overflow-hidden outline outline-1 outline-offset-[5px] transition-[outline-color] duration-300 ${on ? 'outline-[#111111]' : 'outline-transparent group-hover:outline-[#CCCCCC]'}`}>
        <DrapeCanvas photo={photo} samples={samples} fill={item.fill} fabric scale={2} className="block w-full h-auto" />
      </span>
      <span className="mt-4 flex items-baseline gap-2">
        <span className="text-[14px] font-medium text-[#111111] whitespace-nowrap">{item.title}</span>
        {item.pick && <span className="text-[12px] text-[#777777] whitespace-nowrap">추천</span>}
        {on && <span className="ml-auto text-[13px] text-[#111111] tabular-nums">{order}</span>}
      </span>
      {item.note && <span className="mt-1 block text-[12px] leading-[150%] text-[#777777]">{item.note}</span>}
    </button>
  );
}

/** 확대 비교 — 화면을 꽉 채워 나란히. 세로 화면이거나 장수가 많으면 두 줄로 */
function CompareView({ photo, samples, items, onClose }: { photo: HTMLCanvasElement | null; samples: Samples; items: DrapeItem[]; onClose: () => void }) {
  const [view, setView] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    const onSize = () => setView({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onSize);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('resize', onSize); };
  }, [onClose]);

  const gap = 12, n = items.length;
  // 한 장이 가장 크게 보이는 줄 수를 고른다
  let cols = n, cardW = 0;
  for (let c = 1; c <= n; c++) {
    const rows = Math.ceil(n / c);
    const w = Math.min((view.w - 48 - gap * (c - 1)) / c, ((view.h - 96 - gap * (rows - 1)) / rows - 58) / 1.5);
    if (w > cardW) { cardW = w; cols = c; }
  }

  return (
    <motion.div role="dialog" aria-modal="true" aria-label="크게 비교" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}
      onClick={onClose} className="fixed inset-0 z-[100] bg-white flex flex-col items-center justify-center pt-14 pb-4">
      <button type="button" aria-label="닫기" onClick={onClose} className="absolute top-3 right-4 w-11 h-11 inline-flex items-center justify-center text-[#111111] hover:text-[#777777] transition-colors">
        <X className="w-6 h-6" strokeWidth={1.2} />
      </button>
      <div className="grid justify-center" style={{ gap, gridTemplateColumns: `repeat(${cols}, ${Math.floor(cardW)}px)` }}>
        {items.map((d, i) => (
          <motion.figure key={d.id} onClick={(e) => e.stopPropagation()} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5, delay: 0.08 * i }}>
            <DrapeCanvas photo={photo} samples={samples} fill={d.fill} fabric scale={3} className="block w-full h-auto" />
            <figcaption className="h-[58px] flex items-center justify-center gap-3">
              <span className="text-[18px] text-[#111111] tracking-[-0.01em]" style={{ fontWeight: 400 }}>{d.title}</span>
              {d.pick && <span className="text-[13px] text-[#777777]">추천</span>}
            </figcaption>
          </motion.figure>
        ))}
      </div>
    </motion.div>
  );
}

/** 같은 사진의 카드가 여러 장이라 목선은 사진마다 한 번만 찾는다 */
const neckCache = new WeakMap<HTMLCanvasElement, { key: string; line: [number, number][] }>();
function necklineOf(photo: HTMLCanvasElement, box: Samples['faceBox']) {
  const key = `${box.x},${box.y},${box.w},${box.h}`;
  const hit = neckCache.get(photo);
  if (hit?.key === key) return hit.line;
  const line = findNeckline(photo.getContext('2d')!.getImageData(0, 0, photo.width, photo.height), box);
  neckCache.set(photo, { key, line });
  return line;
}

/** 사진에 드레이프 천을 댄 그림 */
function DrapeCanvas({ photo, samples, fill, scale = 1, fabric = false, className, style }: {
  photo: HTMLCanvasElement | null; samples: Pick<Samples, 'faceBox'>; fill: DrapeFill; /** 그림 선명도 배수 */ scale?: number;
  /** 주름진 천처럼 그리기. 전문가 판정 화면은 처음 판정 때와 같은 그림이어야 해서 끈다 */ fabric?: boolean; className?: string; style?: React.CSSProperties;
}) {
  const [cloths, setCloths] = useState<Cloths | null>(readyCloths);
  useEffect(() => {
    if (!fabric || cloths) return;
    let alive = true;
    loadCloths().then((t) => { if (alive) setCloths(t); }).catch(() => {});
    return () => { alive = false; };
  }, [fabric, cloths]);
  const ref = useRef<HTMLCanvasElement | null>(null);
  const fillKey = JSON.stringify(fill);
  useEffect(() => {
    const c = ref.current;
    if (!c || !photo) return;
    const f = JSON.parse(fillKey) as DrapeFill;
    const k = scale; // 확대할 때는 3배 크기로 그려서 흐리지 않게
    const W = 240 * k, H = 360 * k;
    c.width = W; c.height = H;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    const { x, y, w } = samples.faceBox;
    // 상반신이 보이게 얼굴 상자를 카드 너비의 72%로 줄여 가운데·위쪽에 둔다 (턱은 상자 높이의 80% 지점)
    const s = (W * 0.72) / w;
    const top0 = 6 * k;
    // 목선 — 사진에서 찾은 점을 카드 자리로 옮긴다
    const P = necklineOf(photo, samples.faceBox).map(([px, py]): [number, number] => [W / 2 + (px - x - w / 2) * s, top0 + (py - y) * s]);
    if (fabric) {
      drawPortrait(ctx, photo, x + w / 2 - W / 2 / s, y - top0 / s, s, W, H);
      if (cloths) drawFabric(ctx, P, f, cloths, W, H, k);
      return;
    }
    // 사진 밖으로 나가는 부분은 사진 왼쪽 위 배경색으로 채운다
    const bg = photo.getContext('2d')?.getImageData(4, 4, 1, 1).data;
    ctx.fillStyle = bg ? `rgb(${bg[0]},${bg[1]},${bg[2]})` : '#EFEFEF';
    ctx.fillRect(0, 0, W, H);
    ctx.drawImage(photo, x + w / 2 - W / 2 / s, y - top0 / s, W / s, H / s, 0, 0, W, H);
    // 목선을 부드럽게 잇고, 그 아래만 천을 칠한다
    const last = P.length - 1;
    const top = Math.min(P[0][1], P[last][1]) - 3 * k;
    ctx.beginPath();
    ctx.moveTo(0, top);
    ctx.lineTo(P[0][0] - 3 * k, top);
    ctx.lineTo(P[0][0], P[0][1]);
    for (let i = 1; i < last; i++) {
      const [ex, ey] = i < last - 1 ? [(P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2] : P[last];
      ctx.quadraticCurveTo(P[i][0], P[i][1], ex, ey);
    }
    ctx.lineTo(P[last][0] + 3 * k, top);
    ctx.lineTo(W, top);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.save();
    ctx.clip();
    const D = H - top;
    if (f.kind === 'solid') {
      ctx.fillStyle = f.hex;
      ctx.fillRect(0, top, W, D);
    } else {
      const bw = W / f.colors.length;
      f.colors.forEach((col, i) => { ctx.fillStyle = col; ctx.fillRect(i * bw, top, bw + 1, D); });
    }
    // 위는 살짝 밝게, 아래로 갈수록 살짝 어둡게
    const v = ctx.createLinearGradient(0, top, 0, H);
    v.addColorStop(0, 'rgba(255,255,255,0.10)');
    v.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = v;
    ctx.fillRect(0, top, W, D);
    ctx.restore();
  }, [photo, samples, fillKey, scale, fabric, cloths]);

  return <canvas ref={ref} className={className} style={style} />;
}

/** 목이 보이게 목선을 따라 둥글게 드레이프 천을 댄 카드 (전문가 판정 화면도 쓴다) */
export function DrapeCard({ photo, samples, fill, title, note, pick, order = 0, mark, onClick, big, scale }: {
  photo: HTMLCanvasElement | null; samples: Pick<Samples, 'faceBox'>; fill: DrapeFill; title: string; note?: string; pick?: boolean;
  /** 고른 순서 (0 = 안 고름) */ order?: number; onClick?: () => void; /** 확대 비교용 큰 그림 */ big?: boolean;
  /** 고른 카드에 순서 대신 보일 글자 */ mark?: string; /** 그림 선명도 배수 (기본 1, 큰 그림 3) */ scale?: number;
}) {
  const on = order > 0;
  return (
    <div onClick={onClick} role={onClick ? 'button' : undefined} aria-pressed={onClick ? on : undefined}
      className={`group relative ${onClick ? 'cursor-pointer' : ''}`}>
      <div className={`relative ${pick ? 'ring-2 ring-[#111111]' : 'ring-1 ring-[#E5E5E5]'} ${on ? 'outline outline-[3px] outline-offset-[3px] outline-[#111111]' : ''}`}>
        <DrapeCanvas photo={photo} samples={samples} fill={fill} scale={scale ?? (big ? 3 : 1)} className="block w-full h-auto" style={{ maxHeight: big ? 'calc(100vh - 170px)' : undefined, objectFit: 'contain' }} />
        {onClick && (
          <span className={`absolute top-2 right-2 w-6 h-6 inline-flex items-center justify-center text-[12px] font-semibold transition-colors ${on ? 'bg-[#111111] text-white' : 'bg-white/90 text-transparent border border-[#DDDDDD] group-hover:border-[#111111]'}`}>
            {on ? (mark ?? order) : '·'}
          </span>
        )}
      </div>
      <p className={`${big ? 'text-[17px] mt-3' : 'text-[13px] mt-2'} font-semibold text-[#111111] flex flex-wrap items-center gap-x-1.5 gap-y-0.5`}>
        <span className="whitespace-nowrap">{title}</span>
        {pick && <span className={`${big ? 'text-[11px]' : 'text-[10px]'} tracking-[0.14em] text-white bg-[#111111] px-1.5 py-0.5 font-medium whitespace-nowrap`}>추천</span>}
      </p>
      {note && <p className={`${big ? 'text-[13px]' : 'text-[11px]'} text-[#999999] mt-0.5 leading-[150%]`}>{note}</p>}
    </div>
  );
}
