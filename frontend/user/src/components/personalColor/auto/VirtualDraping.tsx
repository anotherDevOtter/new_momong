'use client';

/**
 * 가상 드레이핑 — 분석 추천(검은 테두리)을 보여 주고, 디자이너가 같은 단계 카드끼리 골라
 * '확대 비교'로 크게 나란히 다시 본다. (골드·실버 / 4계절 / 12톤)
 * 앱 톤앤매너: 검정 #111 · 회색 라벨 · 각진 상자 · 앱 공용 버튼(buttonTone).
 */

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Maximize2, X } from 'lucide-react';
import { TONE_BY_KEY } from '@/components/personalColor/tones';
import { btnPrimarySm, btnSecondarySm } from '@/components/ui/buttonTone';
import type { Samples } from '@/lib/personal-color/analyze';
import type { Analysis } from '@/lib/personal-color/skinIris';
import { findNeckline } from '@/lib/personal-color/neckline';
import { GOLD, SILVER, SEASON_DRAPES, TONE_DRAPES, pccsColors, type DrapeFill } from './pccs';

type DrapeItem = { id: string; title: string; note?: string; fill: DrapeFill; pick: boolean };

const GROUP_NAME: Record<string, string> = { metal: '골드·실버', season: '4계절', tone: '12톤' };
const group = (id: string) => id.split(':')[0];
const toneShort = (key: keyof typeof TONE_BY_KEY) => TONE_BY_KEY[key].subtitle.split(' · ')[0];

export function VirtualDraping({ photo, samples, result, simple = false }: { photo: HTMLCanvasElement | null; samples: Samples; result: Analysis; /** 고객이 보는 화면 — PCCS 기호를 숨긴다 */ simple?: boolean }) {
  const top = result.tones[0].key;
  const topSeason = TONE_BY_KEY[top].season;
  const warm = result.verdict.warm;
  const [picked, setPicked] = useState<string[]>([]);
  const [zoom, setZoom] = useState(false);

  const metal: DrapeItem[] = [
    { id: 'metal:gold', title: '골드', note: '웜', fill: { kind: 'solid', hex: GOLD }, pick: warm },
    { id: 'metal:silver', title: '실버', note: '쿨', fill: { kind: 'solid', hex: SILVER }, pick: !warm },
  ];
  const seasons: DrapeItem[] = SEASON_DRAPES.map((d) => ({
    id: `season:${d.season}`, title: d.name, note: simple ? d.desc : `PCCS ${d.pccs} · ${d.desc}`,
    fill: { kind: 'stripes', colors: pccsColors(d.pccs, d.season) }, pick: d.season === topSeason,
  }));
  const tones: DrapeItem[] = TONE_DRAPES.map((d) => ({
    id: `tone:${d.key}`, title: toneShort(d.key), note: simple ? undefined : `PCCS ${d.pccs}`,
    fill: { kind: 'stripes', colors: pccsColors(d.pccs, d.key) }, pick: d.key === top,
  }));
  const byId = new Map([...metal, ...seasons, ...tones].map((d) => [d.id, d]));
  const chosen = picked.map((id) => byId.get(id)).filter((d): d is DrapeItem => !!d);

  // 같은 단계끼리만 — 다른 단계 카드를 누르면 그 카드부터 새로 고른다
  const toggle = (id: string) => setPicked((p) => {
    if (p.includes(id)) return p.filter((x) => x !== id);
    return p.length && group(p[0]) !== group(id) ? [id] : [...p, id];
  });
  const compareAll = (items: DrapeItem[]) => { setPicked(items.map((d) => d.id)); setZoom(true); };

  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setZoom(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoom]);

  const card = (d: DrapeItem) => (
    <DrapeCard key={d.id} photo={photo} samples={samples} fill={d.fill} title={d.title} note={d.note} pick={d.pick}
      order={picked.indexOf(d.id) + 1} onClick={() => toggle(d.id)} />
  );
  const stage = (no: string, title: string, items: DrapeItem[], cols: string, allLabel?: string) => (
    <div className="mt-10">
      <div className="flex items-end justify-between gap-3 pb-3 border-b border-[#111111]">
        <div>
          <p className="text-[11px] tracking-[0.2em] text-[#999999]">STEP {no}</p>
          <p className="text-[15px] font-semibold text-[#111111] mt-1">{title}</p>
        </div>
        {allLabel && (
          <button type="button" onClick={() => compareAll(items)} className="text-[12px] text-[#777777] hover:text-[#111111] inline-flex items-center gap-1.5 transition-colors">
            <Maximize2 className="w-3.5 h-3.5" strokeWidth={1.5} />{allLabel}
          </button>
        )}
      </div>
      <div className={`grid ${cols} gap-3 mt-4`}>{items.map(card)}</div>
    </div>
  );

  return (
    <section>
      <p className="text-[11px] tracking-[0.2em] text-[#999999] uppercase">Virtual Draping</p>
      <h2 className="text-lg font-semibold text-[#111111] tracking-[-0.01em] mt-2">가상 드레이핑</h2>
      <p className="text-[13px] text-[#555555] leading-[170%] mt-2">
        얼굴이 맑고 화사해지는 쪽이 어울리는 색이에요. 검은 테두리가 분석 추천이에요.{' '}
        {simple ? '카드를 골라 크게 비교해 볼 수 있어요.' : '같은 단계 카드를 눌러 고른 뒤 확대해서 비교해 주세요.'}
      </p>

      {/* 고른 카드 막대 — 내려도 따라온다 */}
      <div className="sticky top-0 z-10 bg-white/95 backdrop-blur flex items-center gap-2 py-3 mt-4 border-b border-[#E5E5E5]">
        <p className={`text-[13px] flex-1 min-w-0 truncate ${picked.length ? 'text-[#111111] font-semibold' : 'text-[#999999]'}`}>
          {picked.length ? `${GROUP_NAME[group(picked[0])]} ${picked.length} · ${chosen.map((d) => d.title).join(' · ')}` : simple ? '비교할 색을 골라 주세요' : '비교할 카드를 같은 단계에서 골라 주세요'}
        </p>
        <button type="button" className={btnSecondarySm} onClick={() => setPicked(result.tones.slice(0, 3).map((t) => `tone:${t.key}`))}>추천 3톤</button>
        {picked.length > 0 && <button type="button" className={btnSecondarySm} onClick={() => setPicked([])}>해제</button>}
        <button type="button" className={btnPrimarySm} disabled={!picked.length} onClick={() => setZoom(true)}>
          <Maximize2 className="w-3.5 h-3.5" strokeWidth={1.8} />확대 비교
        </button>
      </div>

      {stage('01', '골드 vs 실버', metal, 'grid-cols-4', '바로 비교')}
      {stage('02', simple ? '4계절' : '4계절 · PCCS 대표 톤', seasons, 'grid-cols-4', '4계절 모두 비교')}
      {stage('03', simple ? '12톤' : '12톤 · PCCS 톤', tones, 'grid-cols-4 md:grid-cols-6')}

      <AnimatePresence>
        {zoom && chosen.length > 0 && (
          <motion.div
            role="dialog" aria-label="확대 비교"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}
            onClick={() => setZoom(false)}
            className="fixed inset-0 z-[100] bg-white flex flex-col px-8 py-6"
          >
            <div className="flex items-center gap-4">
              <div>
                <p className="text-[11px] tracking-[0.2em] text-[#999999]">COMPARE · {GROUP_NAME[group(chosen[0].id)]}</p>
                <p className="text-[18px] font-semibold text-[#111111] mt-1">얼굴빛이 더 맑고 화사한 쪽을 골라 주세요</p>
              </div>
              <span className="flex-1" />
              <button type="button" aria-label="닫기" onClick={() => setZoom(false)} className="w-10 h-10 inline-flex items-center justify-center border border-[#E5E5E5] text-[#777777] hover:border-[#111111] hover:text-[#111111] transition-colors">
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
            <div className="flex-1 min-h-0 flex gap-5 justify-center items-center mt-5">
              {chosen.map((d, i) => (
                <motion.div
                  key={d.id}
                  initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.05 + i * 0.06 }}
                  onClick={(e) => e.stopPropagation()}
                  className="flex-1 min-w-0" style={{ maxWidth: 'calc((100vh - 170px) * 2 / 3)' }}
                >
                  <DrapeCard photo={photo} samples={samples} fill={d.fill} title={d.title} note={d.note} pick={d.pick} big />
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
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

/** 목이 보이게 목선을 따라 둥글게 드레이프 천을 댄 카드 (전문가 판정 화면도 쓴다) */
export function DrapeCard({ photo, samples, fill, title, note, pick, order = 0, mark, onClick, big, scale }: {
  photo: HTMLCanvasElement | null; samples: Pick<Samples, 'faceBox'>; fill: DrapeFill; title: string; note?: string; pick?: boolean;
  /** 고른 순서 (0 = 안 고름) */ order?: number; onClick?: () => void; /** 확대 비교용 큰 그림 */ big?: boolean;
  /** 고른 카드에 순서 대신 보일 글자 */ mark?: string; /** 그림 선명도 배수 (기본 1, 큰 그림 3) */ scale?: number;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const fillKey = JSON.stringify(fill);
  useEffect(() => {
    const c = ref.current;
    if (!c || !photo) return;
    const f = JSON.parse(fillKey) as DrapeFill;
    const k = scale ?? (big ? 3 : 1); // 확대할 때는 3배 크기로 그려서 흐리지 않게
    const W = 240 * k, H = 360 * k;
    c.width = W; c.height = H;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    // 사진 밖으로 나가는 부분은 사진 왼쪽 위 배경색으로 채운다
    const bg = photo.getContext('2d')?.getImageData(4, 4, 1, 1).data;
    ctx.fillStyle = bg ? `rgb(${bg[0]},${bg[1]},${bg[2]})` : '#EFEFEF';
    ctx.fillRect(0, 0, W, H);
    const { x, y, w } = samples.faceBox;
    // 상반신이 보이게 얼굴 상자를 카드 너비의 72%로 줄여 가운데·위쪽에 둔다 (턱은 상자 높이의 80% 지점)
    const s = (W * 0.72) / w;
    const top0 = 6 * k;
    ctx.drawImage(photo, x + w / 2 - W / 2 / s, y - top0 / s, W / s, H / s, 0, 0, W, H);
    // 목선 — 사진에서 찾은 점을 카드 자리로 옮겨 부드럽게 잇고, 그 아래만 천을 칠한다
    const P = necklineOf(photo, samples.faceBox).map(([px, py]) => [W / 2 + (px - x - w / 2) * s, top0 + (py - y) * s]);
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
  }, [photo, samples, fillKey, big, scale]);

  const on = order > 0;
  return (
    <div onClick={onClick} role={onClick ? 'button' : undefined} aria-pressed={onClick ? on : undefined}
      className={`group relative ${onClick ? 'cursor-pointer' : ''}`}>
      <div className={`relative ${pick ? 'ring-2 ring-[#111111]' : 'ring-1 ring-[#E5E5E5]'} ${on ? 'outline outline-[3px] outline-offset-[3px] outline-[#111111]' : ''}`}>
        <canvas ref={ref} className="block w-full h-auto" style={{ maxHeight: big ? 'calc(100vh - 170px)' : undefined, objectFit: 'contain' }} />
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
