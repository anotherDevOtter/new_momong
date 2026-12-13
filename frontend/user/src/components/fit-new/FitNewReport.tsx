'use client';

import type { ReactNode } from 'react';
import { MONO } from '@/components/new/faceAnalysisData';
import type { ConsultationData } from '@/types';
import { styleGroups } from '@/components/fit-new/fitNewData';

// ─────────────────────────────────────────────────────────────────────────
// FIT-NEW 고객 리포트 — 공유 링크(/share/[token])로 고객이 보는 화면 (2026-12-12).
//
//   예전 FIT 기록은 지금까지의 AFTER NOTE 화면을 그대로 보고(원장님 /fit 링크 안 바뀜),
//   FIT-NEW 로 저장된 기록(hairStyleProposal.flow === 'fit-new')만 이 화면을 본다.
//   1WAY 톤: 검정 · 흰색, 상자 대신 선, 섹션 제목은 내용 위(작은 영문 + 한글).
//   TODAY DESIGN 은 상담 때 고른 사진(헤어컨설팅 스타일 제안과 같은 사진)을 함께 보여준다.
// ─────────────────────────────────────────────────────────────────────────

const INK = '#111111';
const BODY = '#555555';
const SUB = '#777777';
const MUTE = '#999999';
const LINE = '#E5E5E5';
const SOFT = '#F0F0F0';
const PAPER = '#F7F7F7';

// 오늘의 디자인 값 → 스타일 사진 (/new/style/<축>-<id>.png, 남자 사진이 있으면 male/*.jpg)
const PHOTO_ID: Record<string, Record<string, string>> = {
  length: { 숏: 'short', 단발: 'bob', 미디움: 'medium', 롱: 'long' },
  bangs: {
    시스루: 'seethrough', 풀뱅: 'full', 사이드뱅: 'side', 스틱뱅: 'stick', 처피뱅: 'choppy',
    // 남자 — 1WAY 헤어컨설팅 남자 앞머리 사진
    가르마: 'part', 내린머리: 'down', 포마드: 'pomade',
  },
  curl: { 스트레이트: 'straight', C컬: 'ccurl', S컬: 'scurl', CS컬: 'cscurl', 웨이브: 'wave' },
  color: { 톤다운: 'tonedown', 톤업: 'toneup', 뿌리: 'roots', 탈색: 'bleach', '현재 상태 유지': 'keep' },
};
// 1WAY 헤어컨설팅과 같은 남자 사진 목록 (/new/style/male/<축>-<id>.jpg)
const MALE_PHOTOS: Record<string, string[]> = {
  length: ['short', 'medium', 'long'],
  bangs: ['part', 'down', 'pomade'],
  curl: ['straight', 'ccurl', 'wave'],
};
function photoFor(axis: string, label: string, male: boolean): string | null {
  const id = PHOTO_ID[axis]?.[label];
  if (!id) return null;
  if (male && MALE_PHOTOS[axis]?.includes(id)) return `/new/style/male/${axis}-${id}.jpg`;
  // 남자 고객에게 여자 얼굴 사진은 보여주지 않는다 (컬러는 머리카락 사진이라 그대로)
  if (male && axis !== 'color') return null;
  return `/new/style/${axis}-${id}.png`;
}

/** 공유 링크에서 FIT-NEW 기록인지 */
export function isFitNewRecord(data: ConsultationData): boolean {
  return data.hairStyleProposal?.flow === 'fit-new';
}

function Block({ title, en, children, last }: { title: string; en: string; children: ReactNode; last?: boolean }) {
  return (
    <section className="flex flex-col gap-5" style={{ padding: '32px 0', borderBottom: last ? 'none' : `1px solid ${LINE}` }}>
      <div>
        <p style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.22em', color: '#AAAAAA', marginBottom: 12 }}>{en}</p>
        <h2 style={{ fontSize: 22, fontWeight: 600, color: INK, letterSpacing: '-0.02em', lineHeight: 1.25 }}>{title}</h2>
      </div>
      <div style={{ minWidth: 0 }}>{children}</div>
    </section>
  );
}

function Row({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex items-baseline gap-4" style={{ padding: '12px 0', borderBottom: `1px solid ${SOFT}` }}>
      <span style={{ fontSize: 13, color: MUTE, width: 56, flexShrink: 0 }}>{label}</span>
      <span style={{ fontSize: 15, color: value ? INK : '#BBBBBB' }}>{value || '—'}</span>
    </div>
  );
}

export function FitNewReport({ data }: { data: ConsultationData }) {
  const name = data.clientInfo?.name || '';
  const male = data.clientInfo?.gender === 'male';
  const visitDate = data.visitDate || (data.createdAt ? new Date(data.createdAt).toLocaleDateString('ko-KR') : '');
  const imageType = (data.faceImageType?.type || '').toUpperCase();
  const hc = data.hairCondition;
  const td = data.todayDesign;
  const nd = data.nextDirection;
  const months = (data.designCycleGuide?.selectedMonths ?? []).filter((m) => m.services.length > 0);
  const cycle = data.designCycleGuide?.cycle;
  const directions = [
    ...(nd?.lengthChange ?? []).map((v) => `길이 변화 · ${v}`),
    ...(nd?.colorChange ?? []).map((v) => `컬러 변화 · ${v}`),
    ...(nd?.others ?? []),
  ];

  // 헤어스타일 제안에서 고른 값 (2026-12-13~). 없으면 예전 기록의 '오늘의 디자인' 값으로
  type DesignGroup = { axis: string; label: string; en: string; values: string[]; memo?: string; photos?: (string | null)[] };
  const fromStyle: DesignGroup[] = styleGroups(data.hairStyleProposal, male).map((g) => ({
    axis: g.axis, label: g.label, en: g.en, values: g.values.map((v) => v.label), photos: g.values.map((v) => v.photo),
  }));
  const designGroups: DesignGroup[] = fromStyle.length > 0 ? fromStyle : td
    ? [
        { axis: 'length', label: '길이', en: 'LENGTH', values: td.length ?? [], memo: td.lengthMemo },
        { axis: 'bangs', label: '앞머리', en: 'BANG', values: td.bangs ?? [], memo: td.bangsMemo },
        { axis: 'curl', label: '컬 · 질감', en: 'TEXTURE', values: td.curlTexture ?? [], memo: td.curlTextureMemo },
        { axis: 'color', label: '컬러', en: 'COLOR', values: td.color ?? [], memo: td.colorMemo },
      ].filter((g) => g.values.length > 0)
    : [];

  return (
    <div className="min-h-screen bg-white" style={{ fontFamily: "'Pretendard Variable','Inter',-apple-system,sans-serif", color: INK }}>
      <div className="max-w-3xl mx-auto px-6 pt-16 pb-20">
        {/* 표지 머리 — 1WAY 리포트 1장 맨 위와 같은 모양 (2026-12-13).
            왼쪽: CLIENT · 큰 이름 · 리포트 이름 / 오른쪽: 날짜 · 디자이너.
            휴대폰에서도 두 칸을 나란히 둬서, 이름 아래 빈 공간이 생기지 않게 함 (2026-12-13) */}
        <header className="grid grid-cols-[1fr_auto] sm:grid-cols-[3fr_2fr] items-end gap-6 sm:gap-12" style={{ paddingBottom: 32, borderBottom: `1px solid ${INK}` }}>
          <div>
            <p style={{ fontFamily: MONO, fontSize: 8, letterSpacing: '0.28em', color: '#AAAAAA', marginBottom: 16 }}>CLIENT</p>
            <h1 style={{ fontSize: name ? 34 : 18, fontWeight: name ? 500 : 300, color: name ? INK : '#AAAAAA', letterSpacing: '-0.01em', lineHeight: 1.2, marginBottom: 12 }}>
              {name || '고객 이름 미입력'}
            </h1>
            <p style={{ fontFamily: MONO, fontSize: 8, letterSpacing: '0.22em', color: '#CCCCCA' }}>AFTER NOTE</p>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20, alignItems: 'flex-end', textAlign: 'right' }}>
            <div>
              <p style={{ fontFamily: MONO, fontSize: 7, letterSpacing: '0.24em', color: '#AAAAAA', marginBottom: 6 }}>ANALYSIS DATE</p>
              <p style={{ fontSize: 13, color: '#333333', fontWeight: 300 }}>{visitDate || '—'}</p>
            </div>
            {data.designerName && (
              <div>
                <p style={{ fontFamily: MONO, fontSize: 7, letterSpacing: '0.24em', color: '#AAAAAA', marginBottom: 6 }}>DESIGNER</p>
                <p style={{ fontSize: 13, color: '#333333', fontWeight: 300 }}>{data.designerName}</p>
              </div>
            )}
          </div>
        </header>

        {/* 이미지 타입 · 모발 컨디션 */}
        <Block title="이미지 타입 · 모발 컨디션" en="IMAGE TYPE & HAIR CONDITION">
          <div className="flex gap-2 mb-6">
            {['WARM', 'NEUTRAL', 'COOL'].map((t) => {
              const on = imageType === t;
              return (
                <span
                  key={t}
                  style={{
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', height: 40, minWidth: 110, padding: '0 16px',
                    borderRadius: 6, fontFamily: MONO, fontSize: 12, letterSpacing: '0.18em',
                    border: `1px solid ${on ? INK : LINE}`, color: on ? INK : '#BBBBBB', fontWeight: on ? 700 : 400,
                  }}
                >
                  {t}
                </span>
              );
            })}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8">
            <Row label="손상도" value={hc?.damageLevel} />
            <Row label="모질" value={hc?.hairType?.join(', ')} />
            <Row label="굵기" value={hc?.thickness} />
            <Row label="숱" value={hc?.density} />
          </div>
        </Block>

        {/* 오늘의 디자인 — 상담 때 고른 사진과 함께 (제목은 1WAY 와 같은 '스타일 제안') */}
        <Block title="스타일 제안" en="STYLE CONSULTING">
          {designGroups.length === 0 ? (
            <p style={{ fontSize: 13, color: '#BBBBBB' }}>—</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-8">
              {designGroups.flatMap((g) =>
                g.values.map((v, i) => {
                  const photo = g.photos ? g.photos[i] : photoFor(g.axis, v, male);
                  return (
                    <figure key={`${g.axis}-${v}`} className="text-center">
                      <div style={{ position: 'relative', overflow: 'hidden', aspectRatio: '2/3', background: PAPER, borderRadius: 4 }}>
                        {photo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={photo} alt={v} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                        ) : (
                          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, fontWeight: 600, color: SUB }}>
                            {v}
                          </div>
                        )}
                      </div>
                      <figcaption style={{ marginTop: 12 }}>
                        <p style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.2em', color: MUTE }}>{g.en}</p>
                        <p style={{ marginTop: 4, fontSize: 13, color: SUB }}>{g.label}</p>
                        <p style={{ marginTop: 2, fontSize: 15, fontWeight: 600, color: INK }}>{v}</p>
                        {i === 0 && g.memo && <p style={{ marginTop: 6, fontSize: 12, color: SUB, lineHeight: 1.6 }}>{g.memo}</p>}
                      </figcaption>
                    </figure>
                  );
                }),
              )}
            </div>
          )}
          <p className="text-center" style={{ marginTop: 28, fontSize: 13, color: BODY, lineHeight: 1.8 }}>
            현재 얼굴 밸런스와 모질 컨디션을 기준으로 가장 잘 어울리는 방향으로 진행한 디자인이에요.
            <br />
            손상도와 이미지 변화에 따라 다음 방문 때 디자인이 조정될 수 있어요.
          </p>
        </Block>

        {/* 다음 디자인 방향 */}
        {(directions.length > 0 || nd?.othersMemo?.trim()) && (
          <Block title="다음 디자인 방향" en="NEXT DIRECTION">
            <div className="flex flex-wrap gap-2">
              {directions.map((d) => (
                <span key={d} style={{ display: 'inline-flex', alignItems: 'center', height: 36, padding: '0 14px', borderRadius: 4, border: `1px solid ${INK}`, background: PAPER, fontSize: 13, fontWeight: 600 }}>
                  {d}
                </span>
              ))}
            </div>
            {/* 그 밖의 방향 메모 — 오늘의 디자인 화면에서 적은 그대로 (2026-12-13) */}
            {nd?.othersMemo?.trim() && (
              <p style={{ marginTop: directions.length > 0 ? 12 : 0, fontSize: 13, lineHeight: 1.7, color: INK, whiteSpace: 'pre-line' }}>
                {nd.othersMemo.trim()}
              </p>
            )}
          </Block>
        )}

        {/* 6개월 관리 플랜 */}
        {months.length > 0 && (
          <Block title="방문 후 6개월 관리 플랜" en="CARE CYCLE">
            <div className="relative" style={{ paddingTop: 6 }}>
              <div className="absolute left-0 right-0" style={{ top: 11, height: 1, background: LINE }} />
              <div className="grid" style={{ gridTemplateColumns: `repeat(${months.length}, minmax(0, 1fr))` }}>
                {months.map((m, i) => (
                  <div key={`${m.month}-${i}`} className="relative text-center px-1">
                    <div
                      className="mx-auto"
                      style={{ width: 11, height: 11, borderRadius: 99, background: i === 0 ? INK : '#FFFFFF', border: `1.5px solid ${i <= 1 ? INK : '#C9C9C9'}`, position: 'relative' }}
                    />
                    <p style={{ marginTop: 12, fontSize: 11, color: MUTE, minHeight: 16 }}>{i === 0 ? '오늘' : ''}</p>
                    <p style={{ fontSize: 15, fontWeight: 600, color: i <= 1 ? INK : BODY }}>{m.month}</p>
                    <p style={{ marginTop: 6, fontSize: 13, fontWeight: 600, color: INK }}>{m.services.join(' · ')}</p>
                    {m.memo && <p style={{ marginTop: 4, fontSize: 11, color: MUTE, lineHeight: 1.5 }}>{m.memo}</p>}
                  </div>
                ))}
              </div>
            </div>
            {(cycle?.nextCare || cycle?.nextDesign) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" style={{ marginTop: 28 }}>
                {[
                  { key: 'care', en: 'NEXT CARE', plan: cycle?.nextCare, desc: '손상 상태와 컬러 후 컨디션을 확인하는 관리 방문이에요.' },
                  { key: 'design', en: 'NEXT DESIGN', plan: cycle?.nextDesign, desc: '현재 디자인과 컬러 균형을 다시 확인하는 다음 디자인 시점이에요.' },
                ].map((c) =>
                  c.plan ? (
                    <div key={c.key} style={{ border: `1px solid ${c.key === 'design' ? INK : LINE}`, borderRadius: 6, padding: '18px 20px' }}>
                      <p style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.2em', color: MUTE }}>{c.en}</p>
                      <p style={{ marginTop: 8, fontSize: 24, fontWeight: 300, letterSpacing: '-0.02em' }}>
                        {c.plan.minWeeks === c.plan.maxWeeks ? `${c.plan.minWeeks}주 후` : `${c.plan.minWeeks}–${c.plan.maxWeeks}주 후`}
                      </p>
                      <p style={{ marginTop: 6, fontSize: 12, fontWeight: 600 }}>{c.plan.services.join(' · ')}</p>
                      <p style={{ marginTop: 6, fontSize: 12, color: SUB, lineHeight: 1.6 }}>{c.desc}</p>
                    </div>
                  ) : null,
                )}
              </div>
            )}
          </Block>
        )}

        {/* 디자이너 노트 */}
        <Block title="디자이너 노트" en="PROFESSIONAL NOTE" last>
          <p style={{ fontSize: 15, color: data.afterNote ? INK : '#BBBBBB', lineHeight: 1.8, whiteSpace: 'pre-line' }}>{data.afterNote || '—'}</p>
        </Block>

        <footer className="text-center" style={{ marginTop: 24, paddingTop: 32, borderTop: `1px solid ${INK}` }}>
          <p style={{ fontSize: 12, color: MUTE, lineHeight: 1.8 }}>
            디자인은 고정되지 않습니다.
            <br />
            얼굴, 이미지, 컨디션에 따라 매 방문마다 FIT은 달라질 수 있습니다.
          </p>
          <p style={{ marginTop: 14, fontFamily: MONO, fontSize: 10, letterSpacing: '0.3em', color: SUB }}>MERCI MOMONG</p>
        </footer>
      </div>
    </div>
  );
}
