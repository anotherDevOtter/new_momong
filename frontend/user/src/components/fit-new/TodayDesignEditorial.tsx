'use client';

import { useState } from 'react';
import type { ReactNode, CSSProperties } from 'react';
import { motion } from 'motion/react';
import { NavigationButtons } from '@/components/new/NavigationButtons';
import { MONO } from '@/components/new/faceAnalysisData';
import type { TodayDesign, NextDirection } from '@/types';

// ─────────────────────────────────────────────────────────────────────────
// FIT-NEW 07단계 'TODAY DESIGN 정리' — 1WAY 신규 코스 톤으로 다시 그린 화면 (2026-12-12).
//
//   기존 TodayDesignStep 은 원장님이 쓰는 /fit 이 그대로 쓰므로 건드리지 않고,
//   /fit-new 만 이 화면을 쓴다. 담는 값(todayDesign · *Memo · nextDirection)과
//   선택지, 여러 개 고르기, '필수 4개를 골라야 다음' 규칙은 기존과 같다.
//
//   1WAY 톤: 작은 영문 라벨 → 큰 한글 제목 → 짧은 선 → 회색 안내문,
//            섹션 제목은 내용 위(작은 영문 + 한글).
//            길이 · 앞머리 · 컬/질감 · 컬러는 1WAY 헤어컨설팅 '스타일 제안' 사진 카드로 고른다
//            (같은 사진 /new/style/<축>-<id>.png · 남자 사진이 있으면 남자 사진, 사진 없는 칸은 회색 칸).
//            고르면 검정 테두리 + 오른쪽 위 ✓, 제목 오른쪽 '+ 메모' 로 메모 칸을 연다.
//            NEXT DIRECTION 은 1WAY '다음 방향' 표 모양(메모 없음), 아래 '이전 / 다음 →'.
// ─────────────────────────────────────────────────────────────────────────

const LENGTH_OPTIONS = ['숏', '단발', '미디움', '롱'];
const BANGS_OPTIONS = ['없음', '시스루', '풀뱅', '사이드뱅', '스틱뱅', '처피뱅', '남자'];
const CURL_OPTIONS = ['스트레이트', 'C컬', 'S컬', 'CS컬', '웨이브'];
const COLOR_OPTIONS = ['톤다운', '톤업', '뿌리', '탈색', '현재 상태 유지'];

const NEXT_LENGTH_OPTIONS = ['롱', '미디움', '단발', '숏'];
const NEXT_COLOR_OPTIONS = ['톤업', '톤다운', '탈색', '특수컬러'];
const NEXT_OTHER_OPTIONS = ['앞머리 디자인 변경', '펌 / 볼륨 추가', '손상도 회복 후 디자인 확장', '이미지 변화 컨설팅'];

// 1WAY 헤어컨설팅 '스타일 제안' 사진 — 같은 파일을 쓴다 (HairConsulting.tsx 의 stylePhoto 와 같은 규칙)
const PHOTO_ID: Record<string, Record<string, string>> = {
  length: { 숏: 'short', 단발: 'bob', 미디움: 'medium', 롱: 'long' },
  bangs: { 시스루: 'seethrough', 풀뱅: 'full', 사이드뱅: 'side', 스틱뱅: 'stick', 처피뱅: 'choppy' },
  curl: { 스트레이트: 'straight', C컬: 'ccurl', S컬: 'scurl', CS컬: 'cscurl', 웨이브: 'wave' },
  color: { 톤다운: 'tonedown', 톤업: 'toneup', 뿌리: 'roots', 탈색: 'bleach', '현재 상태 유지': 'keep' },
};
const MALE_PHOTOS: Record<string, string[]> = {
  length: ['short', 'medium', 'long'],
  curl: ['straight', 'ccurl', 'wave'],
};
function photoFor(axis: string, label: string, male: boolean): string | null {
  const id = PHOTO_ID[axis]?.[label];
  if (!id) return null;
  return male && MALE_PHOTOS[axis]?.includes(id) ? `/new/style/male/${axis}-${id}.jpg` : `/new/style/${axis}-${id}.png`;
}

const HIGH_DAMAGE = ['중손상', '강손상', '극손상', '초극손상'];

interface Props {
  todayDesign: TodayDesign;
  nextDirection: NextDirection;
  clientName: string;
  imageType: string;
  damageLevel: string;
  /** 남자 고객이면 남자 사진이 있는 칸은 남자 사진으로 */
  gender?: string;
  onTodayDesignChange: (data: TodayDesign) => void;
  onNextDirectionChange: (data: NextDirection) => void;
  onNext: () => void;
  onBack: () => void;
}

export function TodayDesignEditorial({
  todayDesign, nextDirection, clientName, imageType, damageLevel, gender,
  onTodayDesignChange, onNextDirectionChange, onNext, onBack,
}: Props) {
  // 기존과 같은 규칙 — 길이 · 앞머리 · 컬/질감 · 컬러를 하나씩은 골라야 다음으로
  const isValid = todayDesign.length.length > 0 && todayDesign.bangs.length > 0 &&
    todayDesign.curlTexture.length > 0 && todayDesign.color.length > 0;
  const isHighDamage = HIGH_DAMAGE.includes(damageLevel);
  // 메모 칸은 한 번에 하나만 연다 (1WAY 다음 방향과 같게)
  const [openMemo, setOpenMemo] = useState<'length' | 'bangs' | 'curl' | 'color' | null>(null);
  const male = gender === 'male';
  const toggleMemo = (key: 'length' | 'bangs' | 'curl' | 'color') => setOpenMemo((cur) => (cur === key ? null : key));

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-3xl mx-auto px-6 pt-20 pb-24">
        {/* 라벨 · 제목 · 설명 — 1WAY 화면과 같은 머리 */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center mb-16"
        >
          <p className="text-xs tracking-[0.2em] text-[#777777] uppercase mb-3">Today Design</p>
          <h1
            className="font-semibold text-[#111111] tracking-[-0.02em] mb-4"
            style={{ fontSize: 28, lineHeight: 1.3 }}
          >
            오늘의 디자인
          </h1>
          <div className="w-10 h-px bg-[#111111] mx-auto mb-4" />
          <p className="text-[13px] text-[#555555] leading-[170%]">
            오늘의 디자인 요소를 정리해주세요. 여러 개 고를 수 있어요.
          </p>
        </motion.div>

        {/* 오늘의 디자인 (필수) — 항목마다 1WAY '스타일 제안' 사진 카드 */}
        <div style={{ borderTop: `1px solid ${INK}` }}>
          {([
            { key: 'length', axis: 'length', title: '길이', en: 'LENGTH', options: LENGTH_OPTIONS, field: 'length', memoField: 'lengthMemo' },
            { key: 'bangs', axis: 'bangs', title: '앞머리', en: 'BANG', options: BANGS_OPTIONS, field: 'bangs', memoField: 'bangsMemo' },
            { key: 'curl', axis: 'curl', title: '컬 · 질감', en: 'TEXTURE', options: CURL_OPTIONS, field: 'curlTexture', memoField: 'curlTextureMemo' },
            { key: 'color', axis: 'color', title: '컬러', en: 'COLOR', options: COLOR_OPTIONS, field: 'color', memoField: 'colorMemo' },
          ] as const).map((g) => {
            const selected = todayDesign[g.field];
            const memo = todayDesign[g.memoField];
            return (
              <Block
                key={g.key}
                title={g.title}
                en={g.en}
                aside={
                  <div className="flex items-center gap-4 text-xs">
                    <span className="text-[#999999]">{selected.length > 0 ? `${selected.length}개 선택` : '필수'}</span>
                    <button
                      type="button"
                      onClick={() => toggleMemo(g.key)}
                      style={{ color: memo ? INK : MUTE, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                    >
                      {memo ? '메모 ✓' : '+ 메모'}
                    </button>
                  </div>
                }
              >
                <PhotoGrid
                  axis={g.axis}
                  options={g.options}
                  selected={selected}
                  male={male}
                  onChange={(v) => onTodayDesignChange({ ...todayDesign, [g.field]: v })}
                />
                {openMemo === g.key ? (
                  <input
                    type="text"
                    autoFocus
                    value={memo}
                    onChange={(e) => onTodayDesignChange({ ...todayDesign, [g.memoField]: e.target.value })}
                    placeholder="세부사항 메모 (디자인 디테일)"
                    aria-label={`${g.title} 메모`}
                    style={{ marginTop: 14, width: '100%', padding: '8px 10px', fontSize: 13, fontFamily: 'inherit', color: INK, background: '#FFFFFF', border: `1px solid ${LINE}`, borderRadius: 4, outline: 'none' }}
                  />
                ) : memo ? (
                  <p style={{ fontSize: 12, color: SUB, marginTop: 12 }}>{memo}</p>
                ) : null}
              </Block>
            );
          })}

          <section style={{ padding: '30px 0', borderBottom: `1px solid ${LINE}` }}>
            {/* 자동 문장 — 옅은 회색 상자, 핵심 단어만 진하게 */}
            <div className="rounded-lg bg-[#FAFAFA] px-5 py-4 text-[13px] text-[#555555] leading-[170%]">
              <p>
                오늘 디자인은 <strong className="font-semibold text-[#111111]">{imageType.toUpperCase()}</strong> 인상과
                현재 얼굴과 모질 컨디션을 기준으로 <strong className="font-semibold text-[#111111]">{clientName}</strong>님께
                가장 어울리는 방향으로 제안되었습니다.
              </p>
              {isHighDamage && (
                <p className="mt-2">
                  모발 컨디션을 고려해 과한 디자인 요소는 배제하고 회복을 우선한 방향으로 조율했습니다.
                </p>
              )}
            </div>
          </section>

          {/* 다음 디자인 방향 (선택) — 같은 표 모양, 메모 없음 */}
          <Block title="다음 디자인 방향" en="NEXT DIRECTION" aside={<span className="text-xs text-[#999999]">선택</span>} last>
            <div>
              <DesignRow
                label="길이 변화" en="LENGTH" options={NEXT_LENGTH_OPTIONS} selected={nextDirection.lengthChange}
                onChange={(v) => onNextDirectionChange({ ...nextDirection, lengthChange: v })}
              />
              <DesignRow
                label="컬러 변화" en="COLOR" options={NEXT_COLOR_OPTIONS} selected={nextDirection.colorChange}
                onChange={(v) => onNextDirectionChange({ ...nextDirection, colorChange: v })}
              />
              <DesignRow
                label="그 밖의 방향" en="OTHERS" options={NEXT_OTHER_OPTIONS} selected={nextDirection.others}
                onChange={(v) => onNextDirectionChange({ ...nextDirection, others: v })}
              />
            </div>
          </Block>
        </div>

        <NavigationButtons onBack={onBack} onNext={onNext} nextDisabled={!isValid} />
      </div>
    </div>
  );
}

// ── 1WAY 다음 방향(NextDirection.tsx) 표와 같은 모양 ─────────────────────────
const INK = '#111111';
const SUB = '#777777';
const MUTE = '#999999';
const LINE = '#E5E5E5';
const SOFT = '#F0F0F0';
const PAPER = '#F7F7F7';

function boxStyle(on: boolean): CSSProperties {
  return {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    height: 34, padding: '0 14px', borderRadius: 4, fontSize: 12.5, fontFamily: 'inherit',
    border: `1px solid ${on ? INK : LINE}`, background: on ? PAPER : '#FFFFFF',
    color: on ? INK : SUB, fontWeight: on ? 600 : 400, cursor: 'pointer', transition: 'all 0.15s',
  };
}

/** 섹션 제목(작은 영문 위 · 한글 아래) 한 줄, 그 아래 내용. */
function Block({ title, en, aside, last, children }: {
  title: string; en: string; aside?: ReactNode; last?: boolean; children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-5" style={{ padding: '30px 0', borderBottom: last ? 'none' : `1px solid ${LINE}` }}>
      <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
        <div>
          <p style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.22em', color: '#AAAAAA', marginBottom: 12 }}>{en}</p>
          <h2 style={{ fontSize: 24, fontWeight: 600, color: INK, letterSpacing: '-0.02em', lineHeight: 1.25 }}>{title}</h2>
        </div>
        {aside && <div className="ml-auto">{aside}</div>}
      </div>
      <div style={{ minWidth: 0 }}>{children}</div>
    </section>
  );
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

// 1WAY 헤어컨설팅 '스타일 제안' 카드와 같은 모양 — 한 줄 가운데 정렬, 사진(2:3) · 고르면 검정 테두리 + ✓ · 아래 이름
// 여러 개 고르기: 누르면 넣고 / 다시 누르면 뺀다 (기존과 같음)
function PhotoGrid({ axis, options, selected, male, onChange }: {
  axis: string; options: string[]; selected: string[]; male: boolean; onChange: (v: string[]) => void;
}) {
  const toggle = (opt: string) =>
    onChange(selected.includes(opt) ? selected.filter((s) => s !== opt) : [...selected, opt]);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${options.length}, minmax(0, 120px))`, justifyContent: 'center', gap: 10 }}>
      {options.map((opt) => {
        const on = selected.includes(opt);
        const photo = photoFor(axis, opt, male);
        return (
          <button
            key={opt}
            type="button"
            onClick={() => toggle(opt)}
            aria-pressed={on}
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, textAlign: 'center', alignSelf: 'start' }}
          >
            <div style={{
              position: 'relative', overflow: 'hidden', aspectRatio: '2/3', marginBottom: 10, background: PAPER,
              outline: on ? `2px solid ${INK}` : '2px solid transparent', outlineOffset: -2,
            }}>
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo} alt={opt} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', filter: on ? 'none' : 'brightness(0.93)' }} />
              ) : (
                <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontSize: 10, letterSpacing: '0.18em', color: '#BBBBBB' }}>
                  NO IMAGE
                </div>
              )}
              {on && (
                <div style={{ position: 'absolute', top: 6, right: 6, width: 18, height: 18, background: INK, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <span style={{ color: '#FFFFFF', fontSize: 12, fontWeight: 700 }}>✓</span>
                </div>
              )}
            </div>
            <p style={{ fontSize: 13, fontWeight: on ? 600 : 400, color: on ? INK : SUB, letterSpacing: '-0.01em' }}>{opt}</p>
          </button>
        );
      })}
    </div>
  );
}
