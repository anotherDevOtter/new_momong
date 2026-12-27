'use client';

import { useState } from 'react';
import { TONES, type ToneKey } from '@/components/personalColor/tones';
import { RANK_LABEL, toneAttributes, type ToneAttr } from './toneGuide';

/** 선 그래프의 점과 그 아래 이어진 컬러바 — 어울리는 구간에 점을 찍고 테두리를 두른다 */
function LevelGraph({ name, levels }: Pick<ToneAttr, 'name' | 'levels'>) {
  // 색마다 자기 칸 가운데에서 가장 정확하고, 칸 사이는 부드럽게 이어진다
  const bar = `linear-gradient(to right, ${levels.map((l, i) => `${l.color} ${((i + 0.5) / levels.length) * 100}%`).join(', ')})`;
  return (
    <div role="img" aria-label={`${name} 그래프, 어울리는 쪽은 ${levels.filter((l) => l.on).map((l) => l.name).join(', ')}`} className="relative">
      <div className="absolute inset-x-0 top-[7px] h-[2px] bg-[#E5E5E5]" />
      <div className="absolute inset-x-0 top-7 h-10" style={{ background: bar }} />
      <div className="relative grid grid-cols-3">
        {levels.map((l) => (
          <div key={l.name} className="flex flex-col items-center">
            <span className="h-4 flex items-center">
              {l.on ? <span className="w-4 h-4 rounded-full bg-[#111111] ring-2 ring-white" /> : <span className="w-px h-2 bg-[#BBBBBB]" />}
            </span>
            <span className={`w-full h-10 mt-3 ${l.on ? 'outline outline-2 outline-[#111111] outline-offset-2' : ''}`} />
            <span className={`text-[12px] mt-2.5 whitespace-nowrap ${l.on ? 'font-semibold text-[#111111]' : 'text-[#777777]'}`}>{l.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** 톤마다 어울리는 색의 속성을 중요한 순서대로 — 후보 두 톤을 바로 바꿔 보고, 드레이핑으로 정한 다른 톤도 고를 수 있다 */
export function ToneAttributes({ candidates, clear, toneName }: { candidates: ToneKey[]; clear: boolean; toneName: (k: ToneKey) => string }) {
  const [picked, setPicked] = useState<ToneKey>(candidates[0]);
  const others = TONES.map((t) => t.key).filter((k) => !candidates.includes(k));
  const box = 'h-10 px-4 text-[13px] border transition-colors';
  const on = 'border-[#111111] bg-[#111111] text-white', off = 'border-[#E5E5E5] bg-white text-[#555555] hover:border-[#111111]';
  return (
    <section>
      <p className="text-[11px] tracking-[0.2em] text-[#999999] uppercase">How to use</p>
      <h2 className="text-lg font-semibold text-[#111111] tracking-[-0.01em] mt-2">어울리는 색의 속성</h2>
      <p className="text-[13px] text-[#555555] leading-[170%] mt-2 break-keep">번호가 중요한 순서예요. 색을 고를 때 1번부터 맞춰 보세요.</p>

      <div className="flex flex-wrap gap-2 mt-5">
        {candidates.map((k) => (
          <button key={k} type="button" aria-pressed={picked === k} onClick={() => setPicked(k)} className={`${box} ${picked === k ? on : off}`}>{toneName(k)}</button>
        ))}
        <select aria-label="다른 톤 보기" value={candidates.includes(picked) ? '' : picked} onChange={(e) => e.target.value && setPicked(e.target.value as ToneKey)}
          className={`${box} ${candidates.includes(picked) ? off : 'border-[#111111] bg-white text-[#111111] font-semibold'}`}>
          <option value="" disabled>다른 톤 보기</option>
          {others.map((k) => <option key={k} value={k}>{toneName(k)}</option>)}
        </select>
      </div>

      <ol className="grid sm:grid-cols-2 gap-3 mt-5">
        {toneAttributes(picked).map((a, i) => (
          <li key={a.key} className={`border px-6 py-6 ${i === 0 ? 'border-[#111111]' : 'border-[#E5E5E5]'}`}>
            <div className="flex items-center justify-between">
              <p className="text-[13px] text-[#555555]"><span className="text-[#999999] mr-1.5 tabular-nums">{i + 1}</span>{a.name}</p>
              <p className={`text-[11px] px-2 py-0.5 border whitespace-nowrap ${i === 0 ? 'border-[#111111] bg-[#111111] text-white' : i === 1 ? 'border-[#111111] text-[#111111]' : 'border-[#E5E5E5] text-[#777777]'}`}>{RANK_LABEL[i]}</p>
            </div>
            <p className="text-[19px] font-semibold text-[#111111] tracking-[-0.02em] break-keep mt-2 mb-5">{a.fit}</p>
            <LevelGraph name={a.name} levels={a.levels} />
            <p className="text-[13px] text-[#555555] leading-[170%] mt-5 break-keep">{a.use}</p>
            <p className="text-[12px] text-[#777777] leading-[170%] break-keep">줄이면 좋아요 · {a.avoid}</p>
          </li>
        ))}
      </ol>
      <p className="text-[12px] text-[#777777] leading-[170%] mt-3 break-keep">
        {clear ? '' : '따뜻한 색과 시원한 색의 가운데에 가까워서, 온도는 골드와 실버로 먼저 확인해 주세요. '}
        자동 분석으로 고른 톤이라 참고용이에요. 드레이핑에서 다른 톤이 더 어울리면 그 톤으로 바꿔 보세요.
      </p>
    </section>
  );
}
