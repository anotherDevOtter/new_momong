'use client';

import React from 'react';
import type { ToneData } from './tones';
import { MALE_STYLE, MALE_HAIR, isMaleGender } from './tones';

// 리포트(PremiumReportV2)와 같은 톤 — 흰 바탕 · 모노 라벨 · 회색 단계
const G1 = '#111111';
const G3 = '#555550';
const G4 = '#888882';
const G7 = '#E2E2DE';
const G8 = '#F2F2EE';
const G9 = '#F8F8F5';
const GOLD = '#B8963C';
const MONO = "'SF Mono', 'Menlo', 'Consolas', monospace";

/** desc 안의 <b>…</b> 만 굵게. 그 밖의 태그는 쓰지 않는다 */
function RichText({ text }: { text: string }) {
  const parts = text.split(/<b>(.*?)<\/b>/g);
  return <>{parts.map((p, i) => (i % 2 ? <b key={i} style={{ color: G1, fontWeight: 600 }}>{p}</b> : <React.Fragment key={i}>{p}</React.Fragment>))}</>;
}

function Label({ children }: { children: React.ReactNode }) {
  return <p style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.24em', color: G4, marginBottom: 8 }}>{children}</p>;
}

function Axis({ left, right, value }: { left: string; right: string; value: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <span style={{ fontFamily: MONO, fontSize: 9, color: G4, width: 40 }}>{left}</span>
      <div style={{ position: 'relative', flex: 1, height: 1, background: G7 }}>
        <span style={{ position: 'absolute', left: `${value * 100}%`, top: -6, width: 13, height: 13, marginLeft: -6.5, borderRadius: '50%', border: `1.5px solid ${G1}`, background: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ width: 5, height: 5, borderRadius: '50%', background: G1 }} />
        </span>
      </div>
      <span style={{ fontFamily: MONO, fontSize: 9, color: G4, width: 40, textAlign: 'right' }}>{right}</span>
    </div>
  );
}

/** 진단된 톤 하나를 그리는 리포트 한 장. 팔레트 → 스타일링 무드 → 추천 헤어 컬러
 *  남자 고객이면 스타일링 무드 사진을 남자 코디로 바꾸고, 헤어 스타일 무드 카드를 덧붙인다. */
export function PersonalColorTonePage({ tone, gender }: { tone: ToneData; gender?: string | null }) {
  const [first, ...rest] = tone.name.split(' ');
  const isMale = isMaleGender(gender);
  const style = isMale ? MALE_STYLE[tone.key] : tone.style;
  const hairMood = isMale ? MALE_HAIR[tone.key] : undefined;
  return (
    <div style={{ background: '#FFFFFF', color: G1 }}>
      {/* 톤 이름 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-10" style={{ paddingBottom: 28, borderBottom: `1px solid ${G7}`, alignItems: 'center' }}>
        <div>
          <Label>PERSONAL COLOR</Label>
          <p style={{ fontSize: 44, fontWeight: 200, letterSpacing: '-0.02em', lineHeight: 1.1 }}>
            {first} <b style={{ fontWeight: 600 }}>{rest.join(' ')}</b>
          </p>
          <p style={{ fontSize: 14, color: G3, marginTop: 10 }}>{tone.subtitle}</p>
        </div>
        <div>
          <p style={{ fontSize: 13, color: G3, lineHeight: 1.8, marginBottom: 16 }}><RichText text={tone.desc} /></p>
          <div style={{ display: 'grid', gap: 12 }}>
            <Axis left="WARM" right="COOL" value={tone.axes[0]} />
            <Axis left="CLEAR" right="MUTED" value={tone.axes[1]} />
            <Axis left="LIGHT" right="DEEP" value={tone.axes[2]} />
          </div>
        </div>
      </div>

      {/* 01 팔레트 */}
      <section style={{ paddingTop: 36 }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 14 }}>
          <div>
            <Label>01 · BEST PALETTE</Label>
            <h3 style={{ fontSize: 20, fontWeight: 400 }}>나에게 어울리는 컬러</h3>
          </div>
          <span style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.2em', color: G4 }}>LIGHT ——— DEEP</span>
        </div>
        {tone.palette.map(row => (
          <div key={row.en} style={{ display: 'grid', gridTemplateColumns: '96px 1fr', gap: 12, alignItems: 'center', padding: '10px 0', borderBottom: `1px solid ${G8}` }}>
            <div>
              <p style={{ fontSize: 12, color: G1 }}>{row.ko}</p>
              <p style={{ fontFamily: MONO, fontSize: 8, letterSpacing: '0.16em', color: G4, marginTop: 2 }}>{row.en}</p>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(9, row.colors.length)}, 1fr)`, gap: 4 }}>
              {row.colors.map(c => (
                <div key={c} title={c} style={{ height: 30, borderRadius: 3, background: c, border: isLight(c) ? `1px solid ${G7}` : 'none' }} />
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* 02 스타일링 무드 — 남자 고객이면 남자 코디 사진 */}
      <section style={{ paddingTop: 40 }}>
        <Label>02 · STYLE MOOD</Label>
        <h3 style={{ fontSize: 20, fontWeight: 400, marginBottom: 14 }}>스타일링 무드</h3>
        <div className="grid grid-cols-3 md:grid-cols-5" style={{ gap: 8 }}>
          {style.map(s => (
            <div key={s.src}>
              <div style={{ aspectRatio: '2 / 3', backgroundImage: `url(${s.src})`, backgroundSize: 'cover', backgroundPosition: 'center top' }} />
              <p style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: G3, marginTop: 7 }}>
                <i style={{ width: 8, height: 8, borderRadius: '50%', background: s.dot, border: isLight(s.dot) ? `1px solid ${G7}` : 'none', flexShrink: 0 }} />
                {s.label}
              </p>
            </div>
          ))}
        </div>
        <div style={{ background: G9, padding: '14px 18px', marginTop: 16, fontSize: 12, color: G3 }}>
          <b style={{ color: G1 }}>TIP</b>&nbsp;&nbsp;{tone.tip}
        </div>
        {/* 남자: 헤어 스타일 무드 (사진이 아직 없는 톤은 숨긴다) */}
        {hairMood && (
          <>
            <h3 style={{ fontSize: 20, fontWeight: 400, margin: '32px 0 14px' }}>헤어 스타일 무드</h3>
            <div className="grid grid-cols-3 md:grid-cols-5" style={{ gap: 8 }}>
              {hairMood.map(h => (
                <div key={h.src}>
                  <div style={{ aspectRatio: '1 / 1', backgroundImage: `url(${h.src})`, backgroundSize: 'cover', backgroundPosition: 'center top' }} />
                  <p style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: G3, marginTop: 7 }}>
                    <i style={{ width: 8, height: 8, borderRadius: '50%', background: h.dot, border: isLight(h.dot) ? `1px solid ${G7}` : 'none', flexShrink: 0 }} />
                    {h.label}
                  </p>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {/* 03 추천 헤어 컬러 */}
      <section style={{ paddingTop: 40 }}>
        <Label>03 · HAIR COLOR</Label>
        <h3 style={{ fontSize: 20, fontWeight: 400, marginBottom: 14 }}>추천 헤어 컬러</h3>
        <div className="grid grid-cols-2 md:grid-cols-4" style={{ gap: 10 }}>
          {tone.hair.map(h => (
            <div key={h.src} style={{ border: `1px solid ${G8}`, borderRadius: 4, padding: '16px 10px 12px', textAlign: 'center' }}>
              <img src={h.src} alt={h.label} style={{ width: '100%', maxWidth: 130, display: 'block', margin: '0 auto' }} />
              <p style={{ fontSize: 12, color: G1, marginTop: 10 }}>{h.label}</p>
            </div>
          ))}
        </div>
        <div style={{ background: G9, padding: '14px 18px', marginTop: 16, fontSize: 12, color: G3, lineHeight: 1.7 }}>
          <b style={{ color: GOLD }}>MOMONG PICK</b>&nbsp;&nbsp;오늘 추천 — <b style={{ color: G1 }}>{tone.pick}</b>. {tone.pickDesc}
        </div>
      </section>
    </div>
  );
}

function isLight(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 238;
}
