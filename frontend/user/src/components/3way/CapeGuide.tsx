/**
 * 퍼스널컬러용 촬영 가이드 선 — 얼굴 타원 아래 목에서 이어지는 어깨선. (2026-12-27)
 * 자동 분석은 어깨 쪽 흰 케이프로 조명 색을 맞추므로, 얼굴만 꽉 차게 찍으면 케이프가 잘려 색이 틀어진다.
 * FaceAnalysisCapture 의 400×500 그림판 위에 그린다 (얼굴 타원은 cx200 cy220 rx120 ry160).
 */

const SHOULDERS = 'M130 352C116 384 34 388 4 452M270 352C284 384 366 388 396 452';
/** 목선 아래 케이프 자리 (아래로 화면 밖까지) */
const CAPE_AREA = 'M130 352C146 396 254 396 270 352C284 384 366 388 396 452L500 640H-100L4 452C34 388 116 384 130 352Z';

/** 얼굴 타원과 케이프 자리만 밝게 두고 바깥을 살짝 어둡게 */
export function CapeDim() {
  return (
    <>
      <mask id="cape-guide-mask">
        <rect x="-100" y="-100" width="600" height="800" fill="#fff" />
        <ellipse cx="200" cy="220" rx="120" ry="160" fill="#000" />
        <path d={CAPE_AREA} fill="#000" />
      </mask>
      <rect x="-100" y="-100" width="600" height="800" fill="rgba(20,18,17,0.38)" mask="url(#cape-guide-mask)" />
    </>
  );
}

export function CapeLines({ live }: { live: boolean }) {
  const color = live ? '#FFFFFF' : '#292625';
  // 흰 케이프 위에서도 흰 선이 보이게 어두운 선을 밑에 깐다
  const lines = (stroke: string, width: number) => (
    <g fill="none" stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeDasharray="5 5">
      <path d={SHOULDERS} />
    </g>
  );
  return (
    <>
      {live && lines('rgba(20,18,17,0.45)', 3.4)}
      {lines(color, 1.6)}
      {live && <rect x="108" y="423" width="184" height="26" rx="13" fill="rgba(20,18,17,0.6)" />}
      <text x="200" y="441" textAnchor="middle" fontSize="14" fontWeight="600" fill={color}>흰 케이프가 어깨까지 보이게</text>
    </>
  );
}
