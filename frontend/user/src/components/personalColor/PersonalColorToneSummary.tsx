'use client';

import React, { useLayoutEffect, useRef, useState } from 'react';
import type { ToneData } from './tones';
import { MALE_STYLE, isMaleGender } from './tones';

// 리포트 톤 페이지(PersonalColorTonePage)를 한 화면에 담은 요약판.
// 분석 화면에서 톤을 고를 때 고객에게 바로 보여 주는 용도 — 스크롤 없이 한눈에.
const G1 = '#111111';
const G3 = '#555550';
const G4 = '#888882';
const G7 = '#E2E2DE';
const G8 = '#F2F2EE';
const G9 = '#F8F8F5';
const GOLD = '#B8963C';
const MONO = "'SF Mono', 'Menlo', 'Consolas', monospace";

function RichText({ text }: { text: string }) {
  const parts = text.split(/<b>(.*?)<\/b>/g);
  return <>{parts.map((p, i) => (i % 2 ? <b key={i} style={{ color: G1, fontWeight: 600 }}>{p}</b> : <React.Fragment key={i}>{p}</React.Fragment>))}</>;
}

function Label({ children }: { children: React.ReactNode }) {
  return <p style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.22em', color: G4, marginBottom: 8 }}>{children}</p>;
}

function Axis({ left, right, value }: { left: string; right: string; value: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ fontFamily: MONO, fontSize: 8, color: G4, width: 34 }}>{left}</span>
      <div style={{ position: 'relative', flex: 1, height: 1, background: G7 }}>
        <span style={{ position: 'absolute', left: `${value * 100}%`, top: -4, width: 9, height: 9, marginLeft: -4.5, borderRadius: '50%', border: `1.5px solid ${G1}`, background: '#FFFFFF' }} />
      </div>
      <span style={{ fontFamily: MONO, fontSize: 8, color: G4, width: 34, textAlign: 'right' }}>{right}</span>
    </div>
  );
}

/** 톤 하나를 한 화면에 — 왼쪽: 톤 이름·설명·팔레트 / 오른쪽: 스타일링 무드·헤어 컬러.
 *  화면이 작으면 전체를 같은 비율로 줄여서라도 스크롤 없이 다 보이게 한다. */
export function PersonalColorToneSummary({ tone, gender, reserved = 104 }: {
  tone: ToneData;
  gender?: string | null;
  /** 팝업에서 이 요약판 말고 차지하는 높이(위 탭 줄 + 위아래 안쪽 여백). 화면 92% 에서 이만큼 빼고 남는 높이에 맞춘다 */
  reserved?: number;
}) {
  const [first, ...rest] = tone.name.split(' ');
  const style = isMaleGender(gender) ? MALE_STYLE[tone.key] : tone.style;

  const innerRef = useRef<HTMLDivElement>(null);
  const [natural, setNatural] = useState(0);
  const [scale, setScale] = useState(1);

  // 팝업은 내용 높이만큼만 커진다(위아래 빈 공간 없음). 화면보다 크면 그만큼 줄여 스크롤 없이 다 보이게.
  // transform 은 자리 계산에 영향이 없어 원래 높이를 그대로 잴 수 있다.
  useLayoutEffect(() => {
    const inner = innerRef.current;
    if (!inner) return;
    const fit = () => {
      const h = inner.offsetHeight;
      const avail = window.innerHeight * 0.92 - reserved;
      setNatural(h);
      setScale(h > avail ? Math.max(0.5, avail / h) : 1);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(inner);
    window.addEventListener('resize', fit);
    return () => { ro.disconnect(); window.removeEventListener('resize', fit); };
  }, [tone.key, gender, reserved]);

  return (
    <div style={{ height: natural ? natural * scale : 'auto', overflow: 'hidden' }}>
      <div
        ref={innerRef}
        className="grid grid-cols-1 md:grid-cols-2"
        style={{ gap: 36, color: G1, background: '#FFFFFF', transform: `scale(${scale})`, transformOrigin: 'top center' }}
      >
        {/* 왼쪽 — 톤 이름 + 팔레트 */}
        <div>
          <Label>PERSONAL COLOR</Label>
          <p style={{ fontSize: 32, fontWeight: 200, letterSpacing: '-0.02em', lineHeight: 1.1 }}>
            {first} <b style={{ fontWeight: 600 }}>{rest.join(' ')}</b>
          </p>
          <p style={{ fontSize: 12, color: G3, marginTop: 6 }}>{tone.subtitle}</p>
          <p style={{ fontSize: 12, color: G3, lineHeight: 1.7, marginTop: 12 }}><RichText text={tone.desc} /></p>
          <div style={{ display: 'grid', gap: 9, marginTop: 14, paddingBottom: 16, borderBottom: `1px solid ${G7}` }}>
            <Axis left="WARM" right="COOL" value={tone.axes[0]} />
            <Axis left="CLEAR" right="MUTED" value={tone.axes[1]} />
            <Axis left="LIGHT" right="DEEP" value={tone.axes[2]} />
          </div>

          <div style={{ paddingTop: 32 }}>
            <Label>01 · BEST PALETTE</Label>
            {tone.palette.map(row => (
              <div key={row.en} style={{ display: 'grid', gridTemplateColumns: '76px 1fr', gap: 10, alignItems: 'center', padding: '4px 0', borderBottom: `1px solid ${G8}` }}>
                <p style={{ fontSize: 11, color: G1, whiteSpace: 'nowrap' }}>{row.ko}</p>
                <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(9, row.colors.length)}, 1fr)`, gap: 3 }}>
                  {row.colors.map(c => (
                    <div key={c} title={c} style={{ height: 20, borderRadius: 2, background: c, border: isLight(c) ? `1px solid ${G7}` : 'none' }} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 오른쪽 — 스타일링 무드 + 헤어 컬러. 헤어 블록을 아래로 붙여 왼쪽 팔레트 끝선과 맞춘다 */}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <Label>02 · STYLE MOOD</Label>
          <div className="grid grid-cols-5" style={{ gap: 6 }}>
            {style.map(s => (
              <div key={s.src}>
                <div style={{ aspectRatio: '2 / 3', backgroundImage: `url(${s.src})`, backgroundSize: 'cover', backgroundPosition: 'center top' }} />
                <p style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, color: G3, marginTop: 5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  <i style={{ width: 7, height: 7, borderRadius: '50%', background: s.dot, border: isLight(s.dot) ? `1px solid ${G7}` : 'none', flexShrink: 0 }} />
                  {s.label}
                </p>
              </div>
            ))}
          </div>
          <div style={{ background: G9, padding: '9px 12px', marginTop: 10, fontSize: 11, color: G3, lineHeight: 1.6 }}>
            <b style={{ color: G1 }}>TIP</b>&nbsp;&nbsp;{tone.tip}
          </div>

          <div style={{ marginTop: 'auto', paddingTop: 36 }}>
            <Label>03 · HAIR COLOR</Label>
            <div className="grid grid-cols-4" style={{ gap: 8 }}>
              {tone.hair.map(h => (
                <div key={h.src} style={{ border: `1px solid ${G8}`, borderRadius: 4, padding: '10px 6px 8px', textAlign: 'center' }}>
                  <img src={h.src} alt={h.label} style={{ width: '100%', maxWidth: 84, display: 'block', margin: '0 auto' }} />
                  <p style={{ fontSize: 11, color: G1, marginTop: 6 }}>{h.label}</p>
                </div>
              ))}
            </div>
            <div style={{ background: G9, padding: '9px 12px', marginTop: 10, fontSize: 11, color: G3, lineHeight: 1.6 }}>
              <b style={{ color: GOLD }}>MOMONG PICK</b>&nbsp;&nbsp;오늘 추천 — <b style={{ color: G1 }}>{tone.pick}</b>. {tone.pickDesc}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function isLight(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 238;
}
