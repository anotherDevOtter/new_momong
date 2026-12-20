// 상담 기록(client_info.course)에 남기는 3WAY 계열 코스 이름.
// 상담 화면이 이 이름으로 저장·복원하고, 고객 상세의 '수정' 버튼이 이 이름으로 코스를 되찾는다.
export const THREE_WAY_COURSE_NAMES: Record<string, string> = {
  '3way': '3WAY',
  '2way-personal': '2WAY (Personal Color)',
  '2way-skeleton': '2WAY (Skeleton Image)',
  '1way': '1WAY',
  'new': '1WAY (신규 이식 · 개발)',
  'new2-personal': '2WAY (Personal Color) (신규 이식 · 개발)',
  'new2-skeleton': '2WAY (Skeleton Image) (신규 이식 · 개발)',
  'new3': '3WAY (신규 이식 · 개발)',
};

/** 저장된 코스 이름 → 상담 화면 코스 id. 모르는 이름이면 null */
export function threeWayCourseIdFromName(name: string | null | undefined): string | null {
  if (!name) return null;
  return Object.keys(THREE_WAY_COURSE_NAMES).find((id) => THREE_WAY_COURSE_NAMES[id] === name) ?? null;
}
