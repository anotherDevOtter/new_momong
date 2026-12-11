// 앱 버튼 톤 — 얼굴 촬영 화면(C′)에서 정한 모양을 모든 화면이 같이 쓴다.
//  · 주 버튼: 검정 테두리 투명 상자, 올리면 검정으로 채워짐
//  · 보조 버튼(이전·돌아가기 등): 연회색 테두리 + 회색 글씨, 올리면 검정
//  · 모서리는 살짝만 둥글게(8px)
const base = 'inline-flex items-center justify-center gap-2 rounded-lg transition-colors duration-200 disabled:opacity-40 disabled:cursor-not-allowed';
const primary = 'border border-[#111111] bg-transparent text-[#111111] font-semibold hover:bg-[#111111] hover:text-white';
const secondary = 'border border-[#E5E5E5] bg-white text-[#777777] font-medium hover:border-[#111111] hover:text-[#111111]';

/** 화면 아래 큰 버튼 (높이 52px) */
export const btnPrimary = `${base} h-[52px] px-6 text-[15px] ${primary}`;
export const btnSecondary = `${base} h-[52px] px-6 text-[15px] ${secondary}`;

/** 제목 옆 작은 버튼 (높이 40px) */
export const btnPrimarySm = `${base} h-10 px-5 text-[13px] ${primary}`;
export const btnSecondarySm = `${base} h-10 px-5 text-[13px] ${secondary}`;
