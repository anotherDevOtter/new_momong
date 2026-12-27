'use client';

/**
 * 전문가 판정 화면 — 시험용 (/dev/personal-color?step=expert).
 * 시험 얼굴(public/personal-color/test-faces/manifest.json)마다 가상 드레이핑으로
 * 골드·실버 → 4계절 → 12톤 순서로 천을 대 보며 고른다. 12톤이 애매하면 계절만 골라도 된다.
 * 자동 분석 결과·추천은 보여 주지 않는다(따라가지 않게).
 * 고른 답은 이 브라우저에 이름별로 저장되고, 끝나면 CSV로 받아 채점 화면(?step=batch)에 넣는다.
 */

import { useEffect, useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import { TONES, type ToneKey } from '@/components/personalColor/tones';
import { detectLandmarks } from '@/components/new/useFaceLandmarks';
import { collectSamples, type Samples } from '@/lib/personal-color/analyze';
import { loadPhoto } from './analyzeFacePhoto';
import { DrapeCard } from './VirtualDraping';
import { GOLD, SILVER, SEASON_DRAPES, TONE_DRAPES, pccsColors, type DrapeFill } from './pccs';

type Season = 'spring' | 'summer' | 'autumn' | 'winter';
type Metal = 'gold' | 'silver';
type Step = 'metal' | 'season' | 'tone';
const SEASON_KO: Record<Season, string> = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' };
const METAL_KO: Record<Metal, string> = { gold: '골드', silver: '실버' };
const STEPS: { key: Step; no: string; title: string }[] = [
  { key: 'metal', no: '01', title: '골드 · 실버' },
  { key: 'season', no: '02', title: '4계절' },
  { key: 'tone', no: '03', title: '12톤' },
];
const seasonOf = (k: ToneKey) => k.split('-')[0] as Season;
const toneKo = (k: ToneKey) => TONES.find((t) => t.key === k)!.subtitle.split(' · ')[0];

export const TEST_FACE_DIR = '/personal-color/test-faces/';

interface Verdict {
  metal?: Metal | null;
  season: Season | null;
  tone: ToneKey | null;
  /** 잘 모르겠어요 */
  unsure?: boolean;
}
const EMPTY: Verdict = { metal: null, season: null, tone: null };
/** 계절(또는 모름)까지 골라야 판정한 것으로 친다 */
const isDone = (v?: Verdict) => !!v && (!!v.season || !!v.unsure);

export async function loadTestFaces(): Promise<string[]> {
  const res = await fetch(`${TEST_FACE_DIR}manifest.json`, { cache: 'no-store' });
  if (!res.ok) return [];
  const j = (await res.json()) as { faces?: string[] };
  return j.faces ?? [];
}

interface Face {
  photo: HTMLCanvasElement;
  samples: Samples;
}
/** 얼굴 위치 찾기는 1초쯤 걸려서 한 번 한 것은 기억해 둔다 */
const faceCache = new Map<string, Promise<Face | null>>();
function loadFace(file: string): Promise<Face | null> {
  let p = faceCache.get(file);
  if (!p) {
    p = (async () => {
      const url = TEST_FACE_DIR + file;
      const { photo, img } = await loadPhoto(url);
      const points = await detectLandmarks(url);
      return points ? { photo, samples: collectSamples(img, points) } : null;
    })();
    p.catch(() => faceCache.delete(file));
    faceCache.set(file, p);
  }
  return p;
}

type Card = { id: string; title: string; fill: DrapeFill; on: boolean; choose: () => void };

export function PersonalColorExpertLabel() {
  const [faces, setFaces] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [started, setStarted] = useState(false);
  const [picks, setPicks] = useState<Record<string, Verdict>>({});
  const [i, setI] = useState(0);
  const [step, setStep] = useState<Step>('metal');
  const [allTones, setAllTones] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [face, setFace] = useState<{ file: string; data: Face | null } | null>(null);

  const cur = faces[i];

  useEffect(() => {
    loadTestFaces().then(setFaces);
  }, []);

  useEffect(() => {
    if (!started || !cur) return;
    let alive = true;
    loadFace(cur)
      .catch(() => null)
      .then((data) => {
        if (!alive) return;
        setFace({ file: cur, data });
        if (faces[i + 1]) loadFace(faces[i + 1]).catch(() => null); // 다음 얼굴 미리
      });
    return () => {
      alive = false;
    };
  }, [started, cur, faces, i]);

  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setZoom(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoom]);

  const key = `pc-expert:${name.trim()}`;
  const go = (n: number) => {
    setI(n);
    setStep('metal');
    setAllTones(false);
    setZoom(false);
  };
  const start = () => {
    if (!name.trim() || !faces.length) return;
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, Verdict>;
    // 예전 저장 방식: 계절이 비어 있으면 '모름'이었다
    for (const v of Object.values(saved)) if (!v.season && v.metal === undefined) v.unsure = true;
    setPicks(saved);
    const first = faces.findIndex((f) => !isDone(saved[f]));
    go(first < 0 ? 0 : first);
    setStarted(true);
  };

  const v = (cur && picks[cur]) || EMPTY;
  const save = (next: Verdict) => {
    const all = { ...picks, [cur]: next };
    setPicks(all);
    localStorage.setItem(key, JSON.stringify(all));
  };
  const chooseMetal = (metal: Metal | null) => {
    save({ ...v, metal, unsure: false });
    setStep('season');
    setZoom(false);
  };
  const chooseSeason = (season: Season) => {
    save({ ...v, season, tone: v.tone && seasonOf(v.tone) === season ? v.tone : null, unsure: false });
    setStep('tone');
    setAllTones(false);
    setZoom(false);
  };
  const chooseTone = (tone: ToneKey) => {
    save({ ...v, tone, season: seasonOf(tone), unsure: false });
    setZoom(false);
  };

  const csv = () => {
    const head = '파일,전문가,골드실버,계절,12톤';
    const who = name.trim().replace(/,/g, ' ');
    const body = faces.map((f) => {
      const p = picks[f];
      return [f, who, p?.metal ? METAL_KO[p.metal] : '', p?.season ? SEASON_KO[p.season] : p?.unsure ? '모름' : '', p?.tone ? toneKo(p.tone) : ''].join(',');
    });
    const blob = new Blob(['\uFEFF' + [head, ...body].join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `전문가판정_${name.trim()}.csv`;
    a.click();
  };

  const doneCount = faces.filter((f) => isDone(picks[f])).length;

  if (!started) {
    return (
      <div className="mx-auto max-w-[560px] px-5 py-16 text-[#111]">
        <p className="text-[12px] tracking-[0.2em] text-[#888]">TEST · EXPERT</p>
        <h1 className="mt-2 text-[28px] font-bold">전문가 판정</h1>
        <p className="mt-3 text-[14px] leading-relaxed text-[#555]">
          얼굴 {faces.length}장을 한 장씩 가상 드레이핑으로 봐요. 골드·실버, 4계절, 12톤 순서로 얼굴이 맑아 보이는 쪽을 골라 주세요. 12톤이 애매하면 계절까지만 골라도 돼요.
          <br />
          다른 전문가의 답이나 자동 분석 결과는 보지 않고 혼자 판정해 주세요. 모니터 밝기는 모두 같게 맞춰 주세요.
        </p>
        {faces.length === 0 && <p className="mt-4 text-[13px] text-[#b00]">시험 얼굴이 아직 없어요 (test-faces/manifest.json).</p>}
        <div className="mt-8 flex gap-3">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && start()}
            placeholder="이름 또는 별명 (예: 전문가A)"
            className="flex-1 border border-[#ddd] px-4 py-3 text-[14px] outline-none focus:border-[#111]"
          />
          <button type="button" onClick={start} disabled={!name.trim() || !faces.length} className="bg-[#111] px-6 py-3 text-[14px] font-semibold text-white disabled:opacity-30">
            시작
          </button>
        </div>
        <p className="mt-3 text-[12px] text-[#888]">같은 이름으로 다시 들어오면 하던 곳부터 이어서 해요.</p>
      </div>
    );
  }

  const ready = face?.file === cur ? face.data : undefined; // undefined = 아직 준비 중
  const toneList = TONE_DRAPES.filter((d) => allTones || !v.season || seasonOf(d.key) === v.season);
  const cards: Card[] =
    step === 'metal'
      ? (['gold', 'silver'] as Metal[]).map((m) => ({ id: m, title: METAL_KO[m], fill: { kind: 'solid', hex: m === 'gold' ? GOLD : SILVER }, on: v.metal === m, choose: () => chooseMetal(m) }))
      : step === 'season'
        ? SEASON_DRAPES.map((d) => ({ id: d.season, title: d.name, fill: { kind: 'stripes', colors: pccsColors(d.pccs, d.season) }, on: v.season === d.season, choose: () => chooseSeason(d.season) }))
        : toneList.map((d) => ({ id: d.key, title: toneKo(d.key), fill: { kind: 'stripes', colors: pccsColors(d.pccs, d.key) }, on: v.tone === d.key, choose: () => chooseTone(d.key) }));
  const cols = cards.length === 2 ? 'grid-cols-2 max-w-[600px]' : cards.length === 3 ? 'grid-cols-3' : cards.length === 4 ? 'grid-cols-4' : 'grid-cols-4 lg:grid-cols-6';
  const answer: Record<Step, string> = {
    metal: v.metal ? METAL_KO[v.metal] : '–',
    season: v.season ? SEASON_KO[v.season] : v.unsure ? '모름' : '–',
    tone: v.tone ? toneKo(v.tone) : '–',
  };
  const small = 'border border-[#ddd] px-4 py-2.5 text-[13px] text-[#555] hover:border-[#111] hover:text-[#111]';

  return (
    <div className="mx-auto max-w-[1200px] px-5 py-8 text-[#111]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-[#555]">
          <b className="text-[#111]">{name}</b> · {doneCount} / {faces.length}장 판정
        </p>
        <button type="button" onClick={csv} disabled={!doneCount} className="bg-[#111] px-5 py-2.5 text-[13px] font-semibold text-white disabled:opacity-30">
          판정 파일(CSV) 받기
        </button>
      </div>
      <div className="mt-2 h-[2px] bg-[#eee]">
        <div className="h-full bg-[#111]" style={{ width: `${faces.length ? (doneCount / faces.length) * 100 : 0}%` }} />
      </div>

      <div className="mt-6 grid gap-8 md:grid-cols-[260px_minmax(0,1fr)]">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={TEST_FACE_DIR + cur} alt="" className="w-full bg-[#f5f5f5]" />
          <div className="mt-2 flex items-center justify-between text-[13px]">
            <button type="button" onClick={() => go(i - 1)} disabled={i === 0} className="px-2 py-2 disabled:opacity-30">
              ← 이전
            </button>
            <span className="text-[#888]">
              {i + 1} / {faces.length}
            </span>
            <button type="button" onClick={() => go(i + 1)} disabled={i === faces.length - 1} className="px-2 py-2 disabled:opacity-30">
              다음 →
            </button>
          </div>
        </div>

        <div className="min-w-0">
          <div className="grid grid-cols-3 border border-[#ddd]">
            {STEPS.map((s) => (
              <button key={s.key} type="button" onClick={() => setStep(s.key)} aria-pressed={step === s.key} className={`px-4 py-3 text-left ${step === s.key ? 'bg-[#111] text-white' : 'bg-white text-[#111]'}`}>
                <span className={`block text-[11px] tracking-[0.14em] ${step === s.key ? 'text-white/60' : 'text-[#999]'}`}>
                  STEP {s.no} · {s.title}
                </span>
                <span className="mt-1 block text-[16px] font-semibold">{answer[s.key]}</span>
              </button>
            ))}
          </div>

          <div className="mt-4 flex min-h-[42px] flex-wrap items-center gap-2">
            <p className="flex-1 text-[14px]">얼굴이 더 맑고 화사해 보이는 쪽을 눌러 주세요</p>
            {step === 'tone' && v.season && (
              <button type="button" className={small} onClick={() => setAllTones(!allTones)}>
                {allTones ? `${SEASON_KO[v.season]} 3톤만 보기` : '12톤 모두 보기'}
              </button>
            )}
            <button type="button" className={`${small} inline-flex items-center gap-1.5`} onClick={() => setZoom(true)} disabled={!ready}>
              <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              크게 비교
            </button>
          </div>

          <div className="mt-4">
            {ready === undefined && <p className="py-24 text-center text-[13px] text-[#888]">얼굴에 천을 대는 중이에요…</p>}
            {ready === null && <p className="py-24 text-center text-[13px] text-[#b00]">이 얼굴은 드레이핑을 못 만들었어요. &quot;잘 모르겠어요&quot;를 눌러 주세요.</p>}
            {ready && (
              <div className={`grid gap-4 ${cols}`}>
                {cards.map((c) => (
                  <DrapeCard key={c.id} photo={ready.photo} samples={ready.samples} fill={c.fill} title={c.title} order={c.on ? 1 : 0} mark="✓" scale={2} onClick={c.choose} />
                ))}
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-[#eee] pt-4">
            {step === 'metal' && (
              <button type="button" className={small} onClick={() => chooseMetal(null)}>
                골드·실버 차이를 모르겠어요
              </button>
            )}
            {step !== 'metal' && (
              <button type="button" className={small} onClick={() => save({ metal: v.metal ?? null, season: null, tone: null, unsure: true })}>
                이 얼굴은 잘 모르겠어요
              </button>
            )}
            <span className="flex-1" />
            {isDone(v) && i < faces.length - 1 && (
              <button type="button" onClick={() => go(i + 1)} className="bg-[#111] px-6 py-3 text-[14px] font-semibold text-white">
                {v.tone || v.unsure ? '다음 얼굴 →' : `${SEASON_KO[v.season!]}까지만 정하고 다음 얼굴 →`}
              </button>
            )}
          </div>
          {doneCount === faces.length && <p className="mt-4 text-[14px] font-semibold">다 끝났어요. 위의 &quot;판정 파일(CSV) 받기&quot;를 눌러 주세요.</p>}
        </div>
      </div>

      <div className="mt-10 grid grid-cols-8 gap-1.5 sm:grid-cols-12">
        {faces.map((f, j) => {
          const p = picks[f];
          return (
            <button key={f} type="button" onClick={() => go(j)} className={`relative aspect-[3/4] overflow-hidden ${j === i ? 'outline outline-2 outline-[#111]' : ''}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={TEST_FACE_DIR + f} alt="" loading="lazy" className={`h-full w-full object-cover ${isDone(p) ? 'opacity-40' : ''}`} />
              {isDone(p) && <span className="absolute inset-x-0 bottom-0 bg-white/80 text-[10px]">{p.tone ? toneKo(p.tone) : p.season ? SEASON_KO[p.season] : '모름'}</span>}
            </button>
          );
        })}
      </div>

      {zoom && ready && (
        <div role="dialog" aria-label="크게 비교" className="fixed inset-0 z-[100] flex flex-col overflow-y-auto bg-white px-8 py-6">
          <div className="flex items-center justify-between">
            <p className="text-[18px] font-semibold">얼굴이 더 맑고 화사해 보이는 쪽을 눌러 주세요</p>
            <button type="button" aria-label="닫기" onClick={() => setZoom(false)} className="inline-flex h-10 w-10 items-center justify-center border border-[#e5e5e5] text-[#777] hover:border-[#111] hover:text-[#111]">
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
          <div className={`mt-5 flex flex-1 items-center justify-center gap-5 ${cards.length > 4 ? 'flex-wrap' : ''}`}>
            {cards.map((c) => (
              <div key={c.id} className={cards.length > 4 ? 'w-[22%]' : 'min-w-0 flex-1'} style={{ maxWidth: 'calc((100vh - 170px) * 2 / 3)' }}>
                <DrapeCard photo={ready.photo} samples={ready.samples} fill={c.fill} title={c.title} order={c.on ? 1 : 0} mark="✓" onClick={c.choose} big />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
