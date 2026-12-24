'use client';

/**
 * 전문가 판정 화면 — 시험용 (/dev/personal-color?step=expert).
 * 시험 얼굴(public/personal-color/test-faces/manifest.json)을 한 장씩 보여 주고,
 * 전문가가 12톤(또는 계절만)을 고른다. 자동 분석 결과는 보여 주지 않는다(따라가지 않게).
 * 고른 답은 이 브라우저에 이름별로 저장되고, 끝나면 CSV로 받아 채점 화면(?step=batch)에 넣는다.
 */

import { useEffect, useState } from 'react';
import { TONES, type ToneKey } from '@/components/personalColor/tones';

type Season = 'spring' | 'summer' | 'autumn' | 'winter';
const SEASON_KO: Record<Season, string> = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' };
const SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter'];
const toneKo = (k: ToneKey) => TONES.find((t) => t.key === k)!.subtitle.split(' · ')[0];

export const TEST_FACE_DIR = '/personal-color/test-faces/';

interface Pick {
  tone: ToneKey | null;
  season: Season | null;
}

export async function loadTestFaces(): Promise<string[]> {
  const res = await fetch(`${TEST_FACE_DIR}manifest.json`, { cache: 'no-store' });
  if (!res.ok) return [];
  const j = (await res.json()) as { faces?: string[] };
  return j.faces ?? [];
}

export function PersonalColorExpertLabel() {
  const [faces, setFaces] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [started, setStarted] = useState(false);
  const [picks, setPicks] = useState<Record<string, Pick>>({});
  const [i, setI] = useState(0);

  useEffect(() => {
    loadTestFaces().then(setFaces);
  }, []);

  const key = `pc-expert:${name.trim()}`;
  const start = () => {
    if (!name.trim()) return;
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, Pick>;
    setPicks(saved);
    const first = faces.findIndex((f) => !saved[f]);
    setI(first < 0 ? 0 : first);
    setStarted(true);
  };

  const choose = (p: Pick) => {
    const next = { ...picks, [faces[i]]: p };
    setPicks(next);
    localStorage.setItem(key, JSON.stringify(next));
    if (i < faces.length - 1) setI(i + 1);
  };

  const csv = () => {
    const head = '파일,전문가,12톤,계절';
    const body = faces.map((f) => {
      const p = picks[f];
      return [f, name.trim().replace(/,/g, ' '), p?.tone ? toneKo(p.tone) : '', p?.season ? SEASON_KO[p.season] : p ? '모름' : ''].join(',');
    });
    const blob = new Blob(['\uFEFF' + [head, ...body].join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `전문가판정_${name.trim()}.csv`;
    a.click();
  };

  const doneCount = faces.filter((f) => picks[f]).length;
  const cur = faces[i];
  const curPick = cur ? picks[cur] : undefined;

  if (!started) {
    return (
      <div className="mx-auto max-w-[560px] px-5 py-16 text-[#111]">
        <p className="text-[12px] tracking-[0.2em] text-[#888]">TEST · EXPERT</p>
        <h1 className="mt-2 text-[28px] font-bold">전문가 판정</h1>
        <p className="mt-3 text-[14px] leading-relaxed text-[#555]">
          얼굴 {faces.length}장을 한 장씩 보고 12톤을 골라 주세요. 12톤이 애매하면 계절만 골라도 돼요.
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

  return (
    <div className="mx-auto max-w-[1080px] px-5 py-8 text-[#111]">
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

      <div className="mt-6 grid gap-8 md:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex flex-col items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={TEST_FACE_DIR + cur} alt="" className="max-h-[72vh] w-auto bg-[#f5f5f5] object-contain" />
          <div className="mt-3 flex items-center gap-4 text-[13px]">
            <button type="button" onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0} className="px-3 py-2 disabled:opacity-30">
              ← 이전
            </button>
            <span className="text-[#888]">
              {i + 1} / {faces.length}
            </span>
            <button type="button" onClick={() => setI(Math.min(faces.length - 1, i + 1))} disabled={i === faces.length - 1} className="px-3 py-2 disabled:opacity-30">
              다음 →
            </button>
          </div>
        </div>

        <div>
          {SEASONS.map((s) => (
            <div key={s} className="mb-4">
              <p className="mb-1.5 text-[12px] tracking-[0.1em] text-[#888]">{SEASON_KO[s]}</p>
              <div className="grid grid-cols-4 gap-1.5">
                {TONES.filter((t) => t.key.startsWith(s)).map((t) => {
                  const on = curPick?.tone === t.key;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => choose({ tone: t.key, season: s })}
                      className={`whitespace-nowrap border px-2 py-3 text-[13px] ${on ? 'border-[#111] bg-[#111] text-white' : 'border-[#ddd] bg-white'}`}
                    >
                      {toneKo(t.key).replace(`${SEASON_KO[s]} `, '')}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => choose({ tone: null, season: s })}
                  className={`whitespace-nowrap border px-2 py-3 text-[12px] ${curPick && !curPick.tone && curPick.season === s ? 'border-[#111] bg-[#111] text-white' : 'border-dashed border-[#ccc] text-[#888]'}`}
                >
                  {SEASON_KO[s]}만
                </button>
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() => choose({ tone: null, season: null })}
            className={`mt-2 w-full border py-3 text-[13px] ${curPick && !curPick.season ? 'border-[#111] bg-[#111] text-white' : 'border-[#ddd] text-[#888]'}`}
          >
            잘 모르겠어요
          </button>
          {doneCount === faces.length && <p className="mt-6 text-[14px] font-semibold">다 끝났어요. 위의 &quot;판정 파일(CSV) 받기&quot;를 눌러 주세요.</p>}
        </div>
      </div>

      <div className="mt-10 grid grid-cols-8 gap-1.5 sm:grid-cols-12">
        {faces.map((f, j) => (
          <button key={f} type="button" onClick={() => setI(j)} className={`relative aspect-[3/4] overflow-hidden ${j === i ? 'outline outline-2 outline-[#111]' : ''}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={TEST_FACE_DIR + f} alt="" className={`h-full w-full object-cover ${picks[f] ? 'opacity-40' : ''}`} />
            {picks[f] && <span className="absolute inset-x-0 bottom-0 bg-white/80 text-[10px]">{picks[f].tone ? toneKo(picks[f].tone!) : picks[f].season ? SEASON_KO[picks[f].season!] : '모름'}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
