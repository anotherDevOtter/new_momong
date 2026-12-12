import { TONE_BY_KEY, type ToneData } from '@/components/personalColor/tones';
import type { ConsultationData, FitColorPick, FitColorResult } from '@/types';

// ─────────────────────────────────────────────────────────────────────────
// FIT 컬러컨설팅 — 데이터 도우미 (2026-12-12)
//
//   저장은 FIT 상담과 같은 자리(consultations)에 한다. 컬러 전용 값은
//   hairStyleProposal 안에 둔다 (서버가 jsonb 로 통째 보관 — 서버 수정 없음):
//     flow: 'fit-color'          ← 고객 상세 · 공유 링크가 이 표식으로 컬러 화면을 고른다
//     personalColor              ← 퍼스널 컬러 진단 (2WAY 컬러 분석 화면 값 그대로)
//     hairColors                 ← 진단 톤의 추천 헤어 컬러 중 오늘 고른 것
//   오늘의 컬러 시술 · 다음 방향 · 6개월 주기는 FIT 과 같은 칸
//   (todayDesign.color · nextDirection · designCycleGuide)을 쓴다.
// ─────────────────────────────────────────────────────────────────────────

export const UNDERTONE_LABEL: Record<FitColorResult['undertone'], string> = {
  warm: 'WARM',
  neutral: 'NEUTRAL',
  cool: 'COOL',
};

export const METAL_LABEL: Record<'gold' | 'silver', string> = { gold: 'GOLD', silver: 'SILVER' };

/** 공유 링크 · 고객 상세에서 FIT 컬러컨설팅 기록인지 */
export function isFitColorRecord(data: ConsultationData): boolean {
  return data.hairStyleProposal?.flow === 'fit-color';
}

/** 고른 톤 키 → 톤 데이터 (모르는 키는 뺀다) */
export function tonesOf(result?: FitColorResult | null): ToneData[] {
  return (result?.tones ?? []).map((k) => TONE_BY_KEY[k]).filter(Boolean);
}

/** 고른 헤어 컬러의 사진 주소 — 톤 데이터에서 같은 이름을 찾는다 */
export function hairColorSrc(pick: FitColorPick): string | null {
  return TONE_BY_KEY[pick.tone]?.hair.find((h) => h.label === pick.label)?.src ?? null;
}

/** 톤 이름들 — 'Autumn Mute · Autumn True' */
export function toneNames(result?: FitColorResult | null): string {
  return tonesOf(result).map((t) => t.name).join(' · ');
}

/** 새 상담의 빈 값 */
export const INITIAL_FIT_COLOR: ConsultationData = {
  clientInfo: { name: '', phone: '', ageGroup: '', gender: '' },
  todayKeyword: { faceConcerns: [], faceConcernsMemo: '', hairConcerns: [], hairConcernsMemo: '', imageKeywords: [] },
  fashionStyle: { selected: [] },
  faceImageType: { type: '', features: { face: '', eyebrows: '', eyes: '', nose: '', lips: '' } },
  hairCondition: { damageLevel: '', hairType: [], thickness: '', density: '', curl: '' },
  hairStyleProposal: { length: '', referenceImage: '', flow: 'fit-color', hairColors: [] },
  todayDesign: { length: [], lengthMemo: '', bangs: [], bangsMemo: '', curlTexture: [], curlTextureMemo: '', color: [], colorMemo: '' },
  nextDirection: { lengthChange: [], colorChange: [], others: [] },
  designCycleGuide: { selectedMonths: [] },
  designerName: '',
  visitDate: '',
  afterNote: '',
};
