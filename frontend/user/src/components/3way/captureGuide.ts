/**
 * 촬영 가이드에 얼굴이 맞는지 — 안 맞으면 어떻게 움직일지 안내글을 돌려준다.
 * 모든 값은 "화면에 보이는 칸" 기준 비율(0~1)이다. 카메라를 확대해서 보여 주면 확대한 뒤의 값을 넣는다.
 */
export interface FaceOnScreen { cx: number; cy: number; w: number }

export interface GuideRange {
  cx: number; cy: number;
  /** 가운데에서 이만큼까지 벗어나도 된다 */
  tolX: number; tolY: number;
  /** 얼굴 너비 */
  minW: number; maxW: number;
}

export const NO_FACE_TEXT = '얼굴이 보이지 않아요';
export const READY_TEXT = '좋아요, 지금 찍어 주세요';

/**
 * 맞으면 null, 아니면 안내글. 한 번에 하나만 — 거리부터 맞추고 위치를 맞춘다.
 * matched: 방금까지 맞았으면 조금 더 봐준다 (경계에서 글이 깜빡이지 않게)
 */
export function guideIssue(face: FaceOnScreen, range: GuideRange, matched: boolean, tooCloseText = '조금 더 멀리 떨어져 주세요'): string | null {
  const k = matched ? 1.25 : 1;
  const slackW = matched ? 0.02 : 0;
  if (face.w < range.minW - slackW) return '조금 더 가까이 와 주세요';
  if (face.w > range.maxW + slackW) return tooCloseText;
  const dx = face.cx - range.cx;
  const dy = face.cy - range.cy;
  if (Math.abs(dx) > range.tolX * k) return dx < 0 ? '얼굴을 조금 오른쪽으로 옮겨 주세요' : '얼굴을 조금 왼쪽으로 옮겨 주세요';
  if (Math.abs(dy) > range.tolY * k) return dy < 0 ? '얼굴을 조금 아래로 내려 주세요' : '얼굴을 조금 위로 올려 주세요';
  return null;
}

/** 같은 결과가 잠깐 이어질 때만 바꾼다 — 검출이 한두 번 튀어도 안내글과 버튼이 깜빡이지 않는다 */
export class SteadyIssue {
  current: string | null = NO_FACE_TEXT;
  private next: string | null = NO_FACE_TEXT;
  private since = 0;
  constructor(private holdMs = 250) {}
  push(issue: string | null, now: number): string | null {
    if (issue !== this.next) { this.next = issue; this.since = now; }
    if (this.next !== this.current && now - this.since >= this.holdMs) this.current = this.next;
    return this.current;
  }
  reset() { this.current = NO_FACE_TEXT; this.next = NO_FACE_TEXT; this.since = 0; }
}
