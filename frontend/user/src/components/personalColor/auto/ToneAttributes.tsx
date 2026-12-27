'use client';

import { useState } from 'react';
import { TONES, type ToneKey } from '@/components/personalColor/tones';
import { RANK_LABEL, toneAttributes, type ToneAttr } from './toneGuide';

/** 단계별 색 그래프 — 어울리는 단계만 높게, 검은 줄과 굵은 이름으로 */
function LevelGraph({ name, levels }: Pick<ToneAttr, 'name' | 'levels'>) {
  return (
    <div role="img" aria-label={`${name} 그래프, 어울리는 쪽은 ${levels.filter((l) => l.on).map((l) => l.name).join(', ')}`} className="flex gap-1.5">
      {levels.map((l) => (
        <div key={l.name} className="flex-1 min-w-0">
          <div className="h-14 flex items-end">
            <div className={`flex w-full transition-all duration-300 ${l.on ? 'h-14' : 'h-6'}`}>
              {l.colors.map((c, i) => <span key={i} className="flex-1" style={{ background: c }} />)}
            </div>
          </div>
          <div className={`h-[3px] mt-1.5 ${l.on ? 'bg-[#111111]' : 'bg-[#E5E5E5]'}`} />
          <p className={`text-center text-[13px] mt-2 whitespace-nowrap ${l.on ? 'font-semibold text-[#111111]' : 'text-[#777777]'}`}>{l.name}</p>
          <p className="text-center text-[11px] text-[#111111] h-4">{l.on ? '어울려요' : ''}</p>
        </div>
      ))}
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
      <p className="text-[13px] text-[#555555] leading-[170%] mt-2 break-keep">위에서부터 중요한 순서예요. 색을 고를 때 1번부터 맞춰 보세요.</p>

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

      <ol className="border-t border-[#111111] mt-5">
        {toneAttributes(picked).map((a, i) => (
          <li key={a.key} className="border-b border-[#E5E5E5] py-7">
            <div className="flex items-center gap-3">
              <p className="text-[15px] font-semibold text-[#111111]"><span className="text-[#999999] font-normal mr-1.5 tabular-nums">{i + 1}</span>{a.name}</p>
              <p className={`text-[11px] px-2 py-0.5 border whitespace-nowrap ${i === 0 ? 'border-[#111111] bg-[#111111] text-white' : i === 1 ? 'border-[#111111] text-[#111111]' : 'border-[#E5E5E5] text-[#777777]'}`}>{RANK_LABEL[i]}</p>
            </div>
            <p className={`text-[#111111] tracking-[-0.01em] break-keep mt-3 mb-4 ${i === 0 ? 'text-[20px] font-semibold' : 'text-[17px] font-medium'}`}>{a.fit}</p>
            <LevelGraph name={a.name} levels={a.levels} />
            <p className="text-[13px] text-[#555555] leading-[170%] mt-3 break-keep">{a.use}</p>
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
