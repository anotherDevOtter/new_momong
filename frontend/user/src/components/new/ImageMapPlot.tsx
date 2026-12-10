'use client';

import type { IMAP } from './faceAnalysisData';
import { MONO } from './faceAnalysisData';

type Cell = (typeof IMAP)[number][number];

interface Props {
  /** 3×3 이미지맵 (성별에 맞춘 것) */
  map: typeof IMAP;
  /** 고유미 칸 — 얼굴 분석이 없으면 null */
  own: [number, number] | null;
  /** 추구미 칸 — 아직 안 골랐으면 null */
  target: [number, number] | null;
  /** 칸을 누르면 그 칸 좌표를 넘긴다 */
  onPick: (r: number, c: number) => void;
}

const INK = '#111111';
const MUTED = '#999999';
const FAINT = '#B0B0B0';

/**
 * 이미지맵 — 시안 B "좌표 + 화살표" (2026-12-10).
 * 칸 선은 아주 연하게, 가운데 십자 축만 조금 진하게 둔다.
 * 고유미는 검은 점, 추구미는 빈 점, 둘 사이를 얇은 곡선 화살표 하나로 잇는다.
 * 글자에는 흰 테두리(halo)를 둘러 화살표가 지나가도 읽히게 한다.
 */
export function ImageMapPlot({ map, own, target, onPick }: Props) {
  const sameCell = !!own && !!target && own[0] === target[0] && own[1] === target[1];
  const tgt = sameCell ? null : target;

  const ownCell: Cell | null = own ? map[own[0]][own[1]] : null;
  const tgtCell: Cell | null = tgt ? map[tgt[0]][tgt[1]] : null;
  // 바로 옆 칸이면 강조 활용, 그보다 멀면 커버 · 중화 (기존 getApproach 와 같은 규칙)
  const isAcc = own && tgt
    ? Math.abs(tgt[0] - own[0]) + Math.abs(tgt[1] - own[1]) <= 1
    : null;

  // 지도 위에서 어느 쪽으로 움직이는지 한 문장. 세로(행) 0=SOFT·2=HARD, 가로(열) 0=WARM·2=COOL.
  let moveText: string | null = null;
  if (own && tgt) {
    const dirs: string[] = [];
    if (tgt[0] < own[0]) dirs.push('부드러운(SOFT)');
    if (tgt[0] > own[0]) dirs.push('또렷한(HARD)');
    if (tgt[1] < own[1]) dirs.push('따뜻한(WARM)');
    if (tgt[1] > own[1]) dirs.push('차가운(COOL)');
    moveText = `${dirs.join(' · ')} 쪽으로 옮겨 갑니다. `
      + (isAcc
        ? '바로 옆 칸이라 지금 느낌은 살리고, 그 위에 한 방향을 더해 줍니다.'
        : '거리가 있는 칸이라 지금 느낌을 조금 덜어내고, 반대 성향을 채워 균형을 맞춥니다.');
  }

  // 칸 가운데 좌표 (viewBox 300×300). 점은 이름 글자 위쪽에 둔다.
  const center = ([r, c]: [number, number]) => ({ x: (c + 0.5) * 100, y: (r + 0.5) * 100 });
  const DOT_DY = -12;

  // 고유미 → 추구미 화살표. 물결(S자) 없이 한쪽으로만 살짝 휜 활 모양 한 번.
  // 바로 옆 칸처럼 짧을 때는 조금 더 휘게 해서 점 아래 이름 글자를 덜 지나가게 한다.
  let arrow: string | null = null;
  if (own && tgt) {
    const a = center(own), b = center(tgt);
    const ax = a.x, ay = a.y + DOT_DY, bx = b.x, by = b.y + DOT_DY;
    const dx = bx - ax, dy = by - ay;
    const len = Math.hypot(dx, dy);
    const ux = dx / len, uy = dy / len;
    const pad = 11;
    const bend = len <= 100 ? 0.3 : 0.2;
    const mx = (ax + bx) / 2 - dy * bend, my = (ay + by) / 2 + dx * bend;
    arrow = `M${ax + ux * pad} ${ay + uy * pad} Q ${mx} ${my} ${bx - ux * pad} ${by - uy * pad}`;
  }

  // 글자 뒤 흰 테두리 — 선 위에서도 읽히게
  const halo = { paintOrder: 'stroke' as const, stroke: '#FFFFFF', strokeWidth: 4, strokeLinejoin: 'round' as const };

  // 고유/추구 키워드 줄. 화면 폭에 따라 놓이는 자리만 다르다.
  const keywords = (cls: string) => (ownCell || tgtCell) ? (
    <div className={`${cls} gap-y-2.5`} style={{ borderTop: '1px solid #EEEEEE', gridTemplateColumns: '64px 1fr' }}>
      {ownCell && (<>
        <span className="text-[12px] text-[#999999]" style={{ letterSpacing: '0.12em' }}><span className="text-[#111111]">●</span> 고유</span>
        <span className="text-[13px] text-[#555555]">{ownCell.kw.join(' · ')}</span>
      </>)}
      {tgtCell && (<>
        <span className="text-[12px] text-[#999999]" style={{ letterSpacing: '0.12em' }}><span className="text-[#111111]">○</span> 추구</span>
        <span className="text-[13px] text-[#111111]">{tgtCell.kw.join(' · ')}</span>
      </>)}
    </div>
  ) : null;

  const isOwn = (r: number, c: number) => !!own && own[0] === r && own[1] === c;
  const isTgt = (r: number, c: number) => !!tgt && tgt[0] === r && tgt[1] === c;

  // 넓은 화면: 지도는 왼쪽, 결론 문장(위)과 키워드(아래)는 지도 오른쪽 세로 한 줄.
  // 좁은 화면: 예전처럼 문장 → 지도 → 키워드 순서로 쌓는다. (2026-12-10)
  return (
    <div className="flex flex-col md:flex-row md:items-stretch md:gap-10">
      {/* 결론 한 문장 */}
      <div className="mb-7 md:mb-0 md:order-2 md:flex-1 md:min-w-0 md:flex md:flex-col md:justify-between md:py-6">
        <div>
        {ownCell && tgtCell ? (
          <>
            <p className="text-[13px] text-[#777777]">
              지금의 <b className="text-[#111111] font-semibold">{ownCell.ko}</b> 느낌을 {isAcc ? '살려,' : '덜고,'}
            </p>
            <p className="text-[20px] font-bold text-[#111111] tracking-tight mt-1">
              {tgtCell.ko} 방향으로 {isAcc ? '강조합니다' : '중화합니다'}
            </p>
            <p className="text-[12px] text-[#999999] mt-2" style={{ fontFamily: MONO, letterSpacing: '0.12em' }}>
              {ownCell.en} → {tgtCell.en} · {isAcc ? '강조 활용' : '커버 · 중화'}
            </p>
          </>
        ) : ownCell ? (
          <>
            <p className="text-[13px] text-[#777777]">지금 이미지는</p>
            <p className="text-[20px] font-bold text-[#111111] tracking-tight mt-1">
              {ownCell.ko} <span className="text-[14px] font-normal text-[#999999]" style={{ fontFamily: MONO }}>{ownCell.en}</span>
            </p>
            <p className="text-[12px] text-[#999999] mt-2">가고 싶은 방향의 칸을 눌러 주세요</p>
          </>
        ) : (
          <>
            <p className="text-[13px] text-[#777777]">얼굴 분석 결과가 없어 지금 이미지는 미측정이에요</p>
            <p className="text-[20px] font-bold text-[#111111] tracking-tight mt-1">
              {tgtCell ? `${tgtCell.ko} 방향을 목표로 합니다` : '가고 싶은 이미지 칸을 눌러 주세요'}
            </p>
          </>
        )}
        </div>

        {/* 설명 — 넓은 화면에서 문장과 키워드 사이 빈 자리를 채운다 (2026-12-10) */}
        {(ownCell || tgtCell) && (
          <div className="hidden md:flex md:flex-col gap-5 my-6">
            {ownCell && (
              <div>
                <p className="text-[11px] text-[#AAAAAA] mb-1.5" style={{ fontFamily: MONO, letterSpacing: '0.2em' }}>● NOW · 지금 이미지</p>
                <p className="text-[14px] text-[#555555] leading-relaxed">{ownCell.desc}</p>
              </div>
            )}
            {tgtCell && (
              <div>
                <p className="text-[11px] text-[#AAAAAA] mb-1.5" style={{ fontFamily: MONO, letterSpacing: '0.2em' }}>○ GOAL · 가고 싶은 이미지</p>
                <p className="text-[14px] text-[#111111] leading-relaxed">{tgtCell.desc}</p>
              </div>
            )}
            {moveText && (
              <div>
                <p className="text-[11px] text-[#AAAAAA] mb-1.5" style={{ fontFamily: MONO, letterSpacing: '0.2em' }}>→ HOW · 방향</p>
                <p className="text-[14px] text-[#555555] leading-relaxed">{moveText}</p>
              </div>
            )}
          </div>
        )}

        {/* 키워드 — 넓은 화면에서는 문장 아래, 지도 오른쪽 아래 */}
        {keywords('hidden md:grid md:pt-4')}
      </div>

      {/* 지도 */}
      <div className="mx-auto md:mx-0 md:order-1 w-full md:shrink-0" style={{ maxWidth: 480 }}>
        <p className="text-center text-[11px] text-[#AAAAAA] mb-2" style={{ fontFamily: MONO, letterSpacing: '0.28em' }}>SOFT</p>
        <div className="flex items-center gap-2">
          <p className="text-[11px] text-[#AAAAAA] shrink-0"
            style={{ fontFamily: MONO, letterSpacing: '0.28em', writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>WARM</p>

          <div className="relative flex-1" style={{ aspectRatio: '1' }}>
            {/* 누를 수 있는 칸 — 선은 아주 연하게 */}
            {[0, 1, 2].flatMap(r => [0, 1, 2].map(c => {
              const cell = map[r][c];
              return (
                <button key={`${r}-${c}`} type="button"
                  aria-label={`${cell.ko} (${cell.en})`}
                  aria-pressed={isTgt(r, c)}
                  onClick={() => onPick(r, c)}
                  className="absolute hover:bg-[#FAFAFA] transition-colors"
                  style={{
                    left: `${c * 33.333}%`, top: `${r * 33.333}%`,
                    width: '33.334%', height: '33.334%',
                    border: '0.5px solid #F0F0EE', cursor: 'pointer',
                  }} />
              );
            }))}

            <svg className="absolute inset-0 w-full h-full pointer-events-none"
              viewBox="0 0 300 300" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <marker id="imp-arr" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                  <path d="M0 0.5 L7 4 L0 7.5" fill="none" stroke={INK} strokeWidth="1.2" />
                </marker>
              </defs>

              {/* 바깥 테두리 + 가운데 십자 축 */}
              <rect x="0.5" y="0.5" width="299" height="299" fill="none" stroke="#F0F0EE" />
              <line x1="0" y1="150" x2="300" y2="150" stroke="#E2E2E2" strokeWidth="0.8" />
              <line x1="150" y1="0" x2="150" y2="300" stroke="#E2E2E2" strokeWidth="0.8" />

              {arrow && <path d={arrow} fill="none" stroke={INK} strokeWidth="1" markerEnd="url(#imp-arr)" />}

              {/* 칸 이름 */}
              {[0, 1, 2].flatMap(r => [0, 1, 2].map(c => {
                const cell = map[r][c];
                const { x, y } = center([r, c]);
                const mine = isOwn(r, c), want = isTgt(r, c);
                if (mine || want) {
                  return (
                    <g key={`t-${r}-${c}`}>
                      <circle cx={x} cy={y + DOT_DY} r="5"
                        fill={mine ? INK : '#FFFFFF'} stroke={INK} strokeWidth={mine ? 0 : 1.4} />
                      <text x={x} y={y + 12} textAnchor="middle" fontSize="9.5" fontWeight="700" fill={INK} style={halo}>
                        {cell.ko}
                      </text>
                      <text x={x} y={y + 24} textAnchor="middle" fontSize="7" letterSpacing="1.2" fill={MUTED} style={halo}>
                        {mine && sameCell ? '고유미 · 추구미' : mine ? '고유미' : '추구미'}
                      </text>
                    </g>
                  );
                }
                return (
                  <text key={`t-${r}-${c}`} x={x} y={y + 4} textAnchor="middle" fontSize="8.5" fill={FAINT} style={halo}>
                    {cell.ko}
                  </text>
                );
              }))}
            </svg>
          </div>

          <p className="text-[11px] text-[#AAAAAA] shrink-0"
            style={{ fontFamily: MONO, letterSpacing: '0.28em', writingMode: 'vertical-rl' }}>COOL</p>
        </div>
        <p className="text-center text-[11px] text-[#AAAAAA] mt-2" style={{ fontFamily: MONO, letterSpacing: '0.28em' }}>HARD</p>
      </div>

      {/* 키워드 — 좁은 화면에서는 지도 아래 */}
      {keywords('grid mt-6 pt-4 md:hidden order-3')}
    </div>
  );
}
