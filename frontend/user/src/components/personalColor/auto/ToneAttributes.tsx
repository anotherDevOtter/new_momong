'use client';

import { useState } from 'react';
import { TONES, type ToneKey } from '@/components/personalColor/tones';
import { toneColors } from './pccs';
import { toneAttributes, toneSentence, type ToneAttr } from './toneGuide';

/** 이어진 컬러바 — 어울리는 구간에 테두리를 두른다 */
function LevelBar({ name, levels }: Pick<ToneAttr, 'name' | 'levels'>) {
  // 색마다 자기 칸 가운데에서 가장 정확하고, 칸 사이는 부드럽게 이어진다
  const bar = `linear-gradient(to right, ${levels.map((l, i) => `${l.color} ${((i + 0.5) / levels.length) * 100}%`).join(', ')})`;
  return (
    <div role="img" aria-label={`${name}, 어울리는 쪽은 ${levels.filter((l) => l.on).map((l) => l.name).join(', ')}`} className="relative">
      <div className="absolute inset-x-0 top-0 h-4" style={{ background: bar }} />
      <div className="relative grid grid-cols-3">
        {levels.map((l) => (
          <div key={l.name} className="text-center">
            <span className={`block h-4 ${l.on ? 'outline outline-2 outline-[#111111] outline-offset-2' : ''}`} />
            <span className={`block text-[13px] mt-2 whitespace-nowrap ${l.on ? 'font-semibold text-[#111111]' : 'text-[#666666]'}`}>{l.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** 톤마다 어울리는 색을 한 문장 · 실제 색 · 속성 네 줄로 — 후보 두 톤을 바로 바꿔 보고, 드레이핑으로 정한 다른 톤도 고를 수 있다 */
export function ToneAttributes({ candidates, clear, toneName }: { candidates: ToneKey[]; clear: boolean; toneName: (k: ToneKey) => string }) {
  const [picked, setPicked] = useState<ToneKey>(candidates[0]);
  const attrs = toneAttributes(picked);
  const [lead, rest] = toneSentence(attrs);
  const others = TONES.map((t) => t.key).filter((k) => !candidates.includes(k));
  const box = 'h-10 px-4 text-[13px] border transition-colors';
  const on = 'border-[#111111] bg-[#111111] text-white', off = 'border-[#E5E5E5] bg-white text-[#555555] hover:border-[#111111]';
  return (
    <section>
      <p className="text-[11px] tracking-[0.2em] text-[#999999] uppercase">How to use</p>
      <h2 className="text-lg font-semibold text-[#111111] tracking-[-0.01em] mt-2">어울리는 색의 속성</h2>
      <p className="text-[13px] text-[#555555] leading-[170%] mt-2 break-keep">색을 고를 때 이 문장을 떠올려 보세요.</p>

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

      <p className="text-[28px] sm:text-[36px] font-light text-[#111111] leading-[1.35] tracking-[-0.03em] break-keep mt-9">
        <span className="block font-semibold">{lead}</span>
        {rest}
      </p>
      <div className="grid grid-cols-4 h-28 sm:h-36 mt-7">
        {toneColors(picked).map((c) => <span key={c} style={{ background: c }} />)}
      </div>
      <p className="text-[13px] text-[#666666] mt-2.5">{toneName(picked)}에 어울리는 색</p>

      <p className="text-[13px] text-[#555555] mt-9">번호가 중요한 순서예요. 1번부터 맞춰 보세요.</p>
      <ol className="border-b border-[#E5E5E5] mt-3">
        {attrs.map((a, i) => (
          <li key={a.key} className="grid grid-cols-[20px_40px_1fr] sm:grid-cols-[20px_44px_1fr_250px] items-center gap-x-3 gap-y-4 border-t border-[#E5E5E5] py-5">
            <span className="text-[13px] text-[#666666] tabular-nums">{i + 1}</span>
            <span className="text-[15px] font-semibold text-[#111111]">{a.name}</span>
            <span className="text-[15px] text-[#111111] break-keep">{a.fit}</span>
            <div className="col-span-3 sm:col-span-1"><LevelBar name={a.name} levels={a.levels} /></div>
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
