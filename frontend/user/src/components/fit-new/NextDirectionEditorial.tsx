'use client';

import { useState } from 'react';
import type { CSSProperties } from 'react';
import { MONO } from '@/components/new/faceAnalysisData';
import type { NextDirection } from '@/types';

// ─────────────────────────────────────────────────────────────────────────
// FIT '다음 디자인 방향' — 'FIT 헤어스타일 제안' 화면의 스타일 제안 아래에 붙는다 (2026-12-13).
//
//   원래 따로 있던 '오늘의 디자인' 화면 맨 아래 표였는데, 그 화면을 빼면서 이곳으로 옮겼다.
//   표 모양 · 선택지 · '그 밖의 방향' 메모는 그대로다 (여러 개 고르기, 고르지 않아도 됨).
// ─────────────────────────────────────────────────────────────────────────

const NEXT_LENGTH_OPTIONS = ['롱', '미디움', '단발', '숏'];
const NEXT_COLOR_OPTIONS = ['톤업', '톤다운', '탈색', '특수컬러'];
const NEXT_OTHER_OPTIONS = ['앞머리 디자인 변경', '펌 / 볼륨 추가', '손상도 회복 후 디자인 확장', '이미지 변화 컨설팅'];

const INK = '#111111';
const SUB = '#777777';
const MUTE = '#999999';
const LINE = '#E5E5E5';
const SOFT = '#F0F0F0';
const PAPER = '#F7F7F7';

interface Props {
  value: NextDirection;
  onChange: (data: NextDirection) => void;
}

export function NextDirectionEditorial({ value, onChange }: Props) {
  const [memoOpen, setMemoOpen] = useState(false);

  return (
    <section className="mb-10 pt-8 border-t border-[#E8E8E4]">
      <div className="flex flex-wrap items-end gap-x-3 gap-y-2 mb-5">
        <div>
          <p style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.22em', color: '#AAAAAA', marginBottom: 12 }}>NEXT DIRECTION</p>
          <h2 style={{ fontSize: 24, fontWeight: 600, color: INK, letterSpacing: '-0.02em', lineHeight: 1.25 }}>다음 디자인 방향</h2>
        </div>
        <span className="ml-auto text-xs text-[#999999]">선택</span>
      </div>
      <DesignRow
        label="길이 변화" en="LENGTH" options={NEXT_LENGTH_OPTIONS} selected={value.lengthChange}
        onChange={(v) => onChange({ ...value, lengthChange: v })}
      />
      <DesignRow
        label="컬러 변화" en="COLOR" options={NEXT_COLOR_OPTIONS} selected={value.colorChange}
        onChange={(v) => onChange({ ...value, colorChange: v })}
      />
      <DesignRow
        label="그 밖의 방향" en="OTHERS" options={NEXT_OTHER_OPTIONS} selected={value.others}
        onChange={(v) => onChange({ ...value, others: v })}
        memo={{ value: value.othersMemo ?? '', onChange: (v) => onChange({ ...value, othersMemo: v }) }}
        memoOpen={memoOpen}
        onToggleMemo={() => setMemoOpen((o) => !o)}
      />
    </section>
  );
}

function boxStyle(on: boolean): CSSProperties {
  return {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    height: 34, padding: '0 14px', borderRadius: 4, fontSize: 12.5, fontFamily: 'inherit',
    border: `1px solid ${on ? INK : LINE}`, background: on ? PAPER : '#FFFFFF',
    color: on ? INK : SUB, fontWeight: on ? 600 : 400, cursor: 'pointer', transition: 'all 0.15s',
  };
}

interface DesignRowProps {
  label: string;
  en: string;
  options: string[];
  selected: string[];
  onChange: (selected: string[]) => void;
  memo?: { value: string; onChange: (v: string) => void };
  memoOpen?: boolean;
  onToggleMemo?: () => void;
}

// 표 한 줄 — 왼쪽 항목(한글 + 작은 영문), 오른쪽 선택 박스(여러 개 고르기: 누르면 넣고/빼기), 맨 오른쪽 메모
function DesignRow({ label, en, options, selected, onChange, memo, memoOpen, onToggleMemo }: DesignRowProps) {
  const toggle = (opt: string) =>
    onChange(selected.includes(opt) ? selected.filter((s) => s !== opt) : [...selected, opt]);

  return (
    <div style={{ display: 'flex', gap: 12, padding: '10px 0', borderBottom: `1px solid ${SOFT}` }}>
      <div style={{ width: 84, flexShrink: 0, paddingTop: 4 }}>
        <p style={{ fontSize: 13, fontWeight: 600, color: INK }}>{label}</p>
        <p style={{ fontSize: 10, letterSpacing: '0.16em', color: MUTE, marginTop: 2 }}>{en}</p>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          {options.map((opt) => {
            const on = selected.includes(opt);
            return (
              <button key={opt} type="button" onClick={() => toggle(opt)} aria-pressed={on} style={boxStyle(on)}>
                {opt}
              </button>
            );
          })}
          {memo && (
            <button
              type="button"
              onClick={onToggleMemo}
              style={{ marginLeft: 'auto', fontSize: 12, color: memo.value ? INK : MUTE, background: 'none', border: 'none', cursor: 'pointer', padding: '0 2px' }}
            >
              {memo.value ? '메모 ✓' : '+ 메모'}
            </button>
          )}
        </div>
        {memo && (memoOpen ? (
          <input
            type="text"
            autoFocus
            value={memo.value}
            onChange={(e) => memo.onChange(e.target.value)}
            placeholder="세부사항 메모 (디자인 디테일)"
            aria-label={`${label} 메모`}
            style={{ marginTop: 8, width: '100%', padding: '8px 10px', fontSize: 13, fontFamily: 'inherit', color: INK, background: '#FFFFFF', border: `1px solid ${LINE}`, borderRadius: 4, outline: 'none' }}
          />
        ) : memo.value ? (
          <p style={{ fontSize: 12, color: SUB, marginTop: 6 }}>{memo.value}</p>
        ) : null)}
      </div>
    </div>
  );
}
