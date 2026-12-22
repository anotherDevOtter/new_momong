'use client';

/**
 * 사진으로 몸 비율 재기 — 시험용 개발 페이지. (2026-12-22)
 *
 * 전신 사진을 올리면 몸의 점·윤곽을 찾아 어깨너비, 허리·엉덩이 위치, 다리 길이를 재고
 * 한국인 1,000명(AI Hub 전신 치수 데이터)과 비교한다. 실제 상담 화면과는 아직 연결하지 않는다.
 * 운영 빌드에서는 열리지 않는다.
 */

import { useEffect, useRef, useState } from 'react';
import { notFound } from 'next/navigation';
import {
  POSE_LINKS, STATS_COUNT, averageFor, measureBody, percentile, shapeHint, toCanvas,
  type BodyMeasure, type CompareKey, type Sex,
} from '@/lib/body-measure/poseMeasure';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const INK = '#111111';

/** 기준표와 비교하는 항목. big/small = 값이 클 때/작을 때 하는 말 */
const ROWS: { key: CompareKey; label: string; hint: string; big: string; small: string }[] = [
  { key: 'shoulderWidth', label: '어깨너비', hint: '양쪽 어깨 끝 사이', big: '넓은 편', small: '좁은 편' },
  { key: 'waistHeight', label: '허리 위치', hint: '바닥 ~ 가장 잘록한 곳', big: '높은 편', small: '낮은 편' },
  { key: 'hipHeight', label: '엉덩이 위치', hint: '바닥 ~ 엉덩이가 가장 나온 곳', big: '높은 편', small: '낮은 편' },
  { key: 'crotchHeight', label: '다리 길이', hint: '바닥 ~ 가랑이', big: '긴 편', small: '짧은 편' },
  { key: 'kneeHeight', label: '무릎 높이', hint: '바닥 ~ 무릎', big: '높은 편', small: '낮은 편' },
];

const VALUE: Record<CompareKey, (m: BodyMeasure) => number | null> = {
  shoulderWidth: (m) => m.cm.shoulderWidth,
  waistHeight: (m) => m.cm.waistHeight,
  hipHeight: (m) => m.cm.hipHeight,
  crotchHeight: (m) => m.cm.crotchHeight,
  kneeHeight: (m) => m.cm.kneeHeight,
};

function Tool() {
  const [sex, setSex] = useState<Sex>('F');
  const [heightText, setHeightText] = useState('160');
  const [heightError, setHeightError] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'fail'>('idle');
  const [result, setResult] = useState<BodyMeasure | null>(null);
  const [usedHeight, setUsedHeight] = useState(160);
  const [usedSex, setUsedSex] = useState<Sex>('F');
  const [showMask, setShowMask] = useState(true);
  const photoRef = useRef<HTMLCanvasElement | null>(null);
  const viewRef = useRef<HTMLCanvasElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const readHeight = () => {
    const h = Number(heightText);
    if (!Number.isFinite(h) || h < 130 || h > 210) {
      setHeightError('키를 130~210cm 사이로 적어 주세요');
      return null;
    }
    setHeightError('');
    return h;
  };

  const run = async (h: number) => {
    if (!photoRef.current) return;
    setStatus('loading');
    try {
      const m = await measureBody(photoRef.current, h);
      setResult(m);
      setUsedHeight(h);
      setUsedSex(sex);
      setStatus(m ? 'done' : 'fail');
    } catch (e) {
      console.error(e);
      setResult(null);
      setStatus('fail');
    }
  };

  const onFile = (file: File | undefined) => {
    if (!file) return;
    const h = readHeight();
    if (h === null) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      photoRef.current = toCanvas(img);
      URL.revokeObjectURL(url);
      void run(h);
    };
    img.onerror = () => { URL.revokeObjectURL(url); setStatus('fail'); };
    img.src = url;
  };

  // 결과 그림: 사진 + (배경 흐리게) + 뼈대 + 잰 선
  useEffect(() => {
    const view = viewRef.current;
    const photo = photoRef.current;
    if (!view || !photo || !result) return;
    const { width: w, height: h } = result;
    view.width = w;
    view.height = h;
    const ctx = view.getContext('2d')!;
    ctx.drawImage(photo, 0, 0, w, h);

    if (showMask) {
      const fog = ctx.createImageData(w, h);
      for (let i = 0; i < result.mask.length; i++) {
        fog.data[i * 4] = 255; fog.data[i * 4 + 1] = 255; fog.data[i * 4 + 2] = 255;
        fog.data[i * 4 + 3] = Math.max(0, 1 - result.mask[i]) * 170;
      }
      const tmp = document.createElement('canvas');
      tmp.width = w; tmp.height = h;
      tmp.getContext('2d')!.putImageData(fog, 0, 0);
      ctx.drawImage(tmp, 0, 0);
    }

    const u = Math.max(1, w / 420);
    // 뼈대
    ctx.lineCap = 'round';
    for (const [a, b] of POSE_LINKS) {
      const p = result.points[a], q = result.points[b];
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 4 * u;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.6 * u;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
    }
    for (const i of [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) {
      const p = result.points[i];
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(p.x, p.y, 4 * u, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(p.x, p.y, 2.4 * u, 0, Math.PI * 2); ctx.fill();
    }

    // 높이 선 (가로 점선 + 이름표)
    const L = result.lines;
    const tags: [string, number | null][] = [
      ['머리', L.headTop], ['허리', L.waist], ['엉덩이', L.hip], ['가랑이', L.crotch], ['무릎', L.knee], ['발바닥', L.floor],
    ];
    ctx.font = `500 ${11 * u}px ${MONO}`;
    ctx.textBaseline = 'middle';
    for (const [name, y] of tags) {
      if (y === null) continue;
      ctx.setLineDash([5 * u, 4 * u]);
      ctx.strokeStyle = 'rgba(17,17,17,0.55)'; ctx.lineWidth = 1 * u;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      ctx.setLineDash([]);
      const tw = ctx.measureText(name).width + 10 * u;
      ctx.fillStyle = INK; ctx.fillRect(0, y - 8 * u, tw, 16 * u);
      ctx.fillStyle = '#FFFFFF'; ctx.fillText(name, 5 * u, y);
    }

    // 너비 선 (굵은 선 + 양끝 눈금)
    const spans: [[number, number] | null, number | null][] = [
      [result.spans.shoulderOuter, result.spanY.shoulderOuter],
      [result.spans.waist, L.waist],
      [result.spans.hip, result.spanY.hip],
    ];
    for (const [s, y] of spans) {
      if (!s || y === null) continue;
      ctx.strokeStyle = INK; ctx.lineWidth = 2.4 * u;
      ctx.beginPath(); ctx.moveTo(s[0], y); ctx.lineTo(s[1], y); ctx.stroke();
      for (const x of s) { ctx.beginPath(); ctx.moveTo(x, y - 6 * u); ctx.lineTo(x, y + 6 * u); ctx.stroke(); }
    }
  }, [result, showMask]);

  const hint = result ? shapeHint(result) : null;

  return (
    <div style={{ background: '#FFFFFF', minHeight: '100vh', color: INK }}>
      <div className="max-w-5xl mx-auto" style={{ padding: '32px 20px 80px' }}>
        <p style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.24em', color: '#999999' }}>BODY MEASURE · 시험용</p>
        <h1 style={{ fontSize: 24, fontWeight: 600, marginTop: 8 }}>사진으로 몸 비율 재기</h1>
        <p style={{ fontSize: 13, color: '#555555', marginTop: 6, lineHeight: 1.7 }}>
          정면 전신 사진 · 휴대폰은 배꼽 높이에 세로로 · 몸에 붙는 옷 · 팔은 몸에서 살짝 떼고 · 머리와 발 위아래로 여백.
          사진은 이 컴퓨터 안에서만 분석하고 어디에도 보내지 않아요.
        </p>

        {/* 입력 */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 12, marginTop: 24, paddingBottom: 24, borderBottom: '1px solid #E5E5E5' }}>
          <div style={{ display: 'flex', gap: 6 }}>
            {(['F', 'M'] as Sex[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSex(s)}
                className="rounded-full"
                style={{ height: 40, padding: '0 18px', fontSize: 13, border: `1px solid ${sex === s ? INK : '#E5E5E5'}`, background: sex === s ? INK : '#FFFFFF', color: sex === s ? '#FFFFFF' : '#555555' }}
              >
                {s === 'F' ? '여성' : '남성'}
              </button>
            ))}
          </div>
          <div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, height: 40, padding: '0 16px', border: `1px solid ${heightError ? '#D93025' : '#E5E5E5'}`, borderRadius: 999 }}>
              <span style={{ fontSize: 13, color: '#999999' }}>키</span>
              <input
                inputMode="decimal"
                value={heightText}
                onChange={(e) => { setHeightText(e.target.value); setHeightError(''); }}
                style={{ width: 52, fontSize: 14, outline: 'none', textAlign: 'right' }}
                aria-label="키(cm)"
              />
              <span style={{ fontSize: 13, color: '#999999' }}>cm</span>
            </label>
            {heightError && <p style={{ fontSize: 12, color: '#D93025', marginTop: 6 }}>{heightError}</p>}
          </div>
          <button
            type="button"
            onClick={() => { if (readHeight() !== null) fileRef.current?.click(); }}
            className="rounded-full"
            style={{ height: 40, padding: '0 22px', fontSize: 13, background: INK, color: '#FFFFFF' }}
          >
            전신 사진 고르기
          </button>
          {result && (
            <button
              type="button"
              onClick={() => { const h = readHeight(); if (h !== null) void run(h); }}
              className="rounded-full"
              style={{ height: 40, padding: '0 18px', fontSize: 13, border: '1px solid #E5E5E5', color: '#555555' }}
            >
              바꾼 키·성별로 다시 재기
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
        </div>

        {status === 'loading' && (
          <p style={{ marginTop: 32, fontSize: 14, color: '#555555' }}>몸의 점을 찾는 중이에요… (처음 한 번은 분석 도구를 받느라 10~20초 걸려요)</p>
        )}
        {status === 'fail' && (
          <p style={{ marginTop: 32, fontSize: 14, color: '#D93025' }}>사람을 찾지 못했어요. 한 사람만, 머리부터 발끝까지 나온 정면 사진으로 다시 해 주세요.</p>
        )}
        {status === 'idle' && (
          <p style={{ marginTop: 32, fontSize: 14, color: '#999999' }}>성별과 키를 고르고 전신 사진을 올려 주세요.</p>
        )}

        {status === 'done' && result && (
          <div className="grid md:grid-cols-[minmax(0,420px)_minmax(0,1fr)]" style={{ gap: 32, marginTop: 32 }}>
            {/* 왼쪽: 사진 위에 그린 결과 */}
            <div>
              <canvas ref={viewRef} style={{ width: '100%', height: 'auto', borderRadius: 12, border: '1px solid #E5E5E5' }} />
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, fontSize: 12, color: '#555555' }}>
                <input type="checkbox" checked={showMask} onChange={(e) => setShowMask(e.target.checked)} />
                찾은 몸 윤곽 보기 (배경 흐리게)
              </label>
            </div>

            {/* 오른쪽: 숫자 */}
            <div>
              {result.warnings.length > 0 && (
                <div style={{ border: '1px solid #F2C4C0', background: '#FDF5F4', borderRadius: 12, padding: '14px 16px', marginBottom: 20 }}>
                  {result.warnings.map((w) => (
                    <p key={w} style={{ fontSize: 13, color: '#B3261E', lineHeight: 1.7 }}>· {w}</p>
                  ))}
                </div>
              )}

              <p style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.24em', color: '#999999' }}>
                한국인 {usedSex === 'F' ? '여성' : '남성'} {STATS_COUNT(usedSex)}명과 비교 · 키 {usedHeight}cm 기준
              </p>
              <div style={{ marginTop: 10 }}>
                {ROWS.map((row) => {
                  const v = VALUE[row.key](result);
                  const pct = v === null ? null : percentile(usedSex, row.key, v, usedHeight);
                  const word = pct === null ? '' : pct >= 70 ? row.big : pct <= 30 ? row.small : '보통';
                  return (
                    <div key={row.key} style={{ padding: '14px 0', borderBottom: '1px solid #F0F0F0' }}>
                      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
                        <div>
                          <span style={{ fontSize: 15, fontWeight: 600 }}>{row.label}</span>
                          <span style={{ fontSize: 12, color: '#999999', marginLeft: 8 }}>{row.hint}</span>
                        </div>
                        <div style={{ fontSize: 15, fontWeight: 600, whiteSpace: 'nowrap' }}>
                          {v === null ? '—' : `${v}cm`}
                          {word && <span style={{ fontSize: 12, fontWeight: 500, color: '#555555', marginLeft: 8 }}>{word}</span>}
                        </div>
                      </div>
                      {pct !== null ? (
                        <>
                          <Bar pct={pct} />
                          <p style={{ fontSize: 12, color: '#999999', marginTop: 6 }}>
                            같은 키 평균 {averageFor(usedSex, row.key, usedHeight)}cm · 100명 중 {pct >= 50 ? `위에서 ${Math.max(1, 100 - pct)}번째` : `아래에서 ${Math.max(1, pct)}번째`}쯤
                          </p>
                        </>
                      ) : (
                        <p style={{ fontSize: 12, color: '#999999', marginTop: 6 }}>사진에서 이 부분을 찾지 못했어요</p>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* 너비와 겉모양 — 기준표에는 둘레만 있어 비교는 하지 않는다 */}
              <p style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.24em', color: '#999999', marginTop: 32 }}>정면 너비 · 겉모양 (임시 기준)</p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 10 }}>
                {([
                  ['어깨 바깥', result.cm.shoulderOuter],
                  ['허리', result.cm.waistWidth],
                  ['엉덩이', result.cm.hipWidth],
                ] as [string, number | null][]).map(([name, v]) => (
                  <div key={name} style={{ border: '1px solid #E5E5E5', borderRadius: 12, padding: '12px 14px' }}>
                    <p style={{ fontSize: 12, color: '#999999' }}>{name} 너비</p>
                    <p style={{ fontSize: 18, fontWeight: 600, marginTop: 2 }}>{v === null ? '—' : `${v}cm`}</p>
                  </div>
                ))}
              </div>
              {hint && (
                <div style={{ marginTop: 12, background: '#F7F7F7', borderRadius: 12, padding: '16px 18px' }}>
                  <p style={{ fontSize: 15, fontWeight: 600 }}>{hint.label}</p>
                  <p style={{ fontSize: 13, color: '#555555', marginTop: 4 }}>가까운 실루엣 후보: {hint.near}</p>
                  <p style={{ fontSize: 12, color: '#999999', marginTop: 8, lineHeight: 1.6 }}>
                    어깨÷엉덩이 {hint.shoulderToHip} · 허리÷엉덩이 {hint.waistToHip}. 실루엣은 골격 타입(뼈·살 느낌)까지 봐야 정해져서,
                    여기서는 겉모양으로 본 후보만 보여 줘요.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** 1,000명 중 위치 막대 — 가운데 눈금이 중간(50번째) */
function Bar({ pct }: { pct: number }) {
  return (
    <div style={{ position: 'relative', height: 14, marginTop: 10 }} aria-label={`100명 중 ${pct}% 위치`}>
      <div style={{ position: 'absolute', top: 6, left: 0, right: 0, height: 2, background: '#EEEEEE', borderRadius: 1 }} />
      <div style={{ position: 'absolute', top: 2, left: '50%', width: 1, height: 10, background: '#CCCCCC' }} />
      <div style={{ position: 'absolute', top: 1, left: `calc(${pct}% - 6px)`, width: 12, height: 12, borderRadius: 6, background: INK, border: '2px solid #FFFFFF', boxShadow: '0 0 0 1px #111111' }} />
    </div>
  );
}

export default function BodyMeasurePage() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return <Tool />;
}
