/** 받침에 맞는 조사를 붙인다 — withJosa('눈', '이', '가') → '눈이'. 한글로 끝나지 않으면 받침 없는 쪽을 쓴다 */
export function withJosa(word: string, withFinal: string, withoutFinal: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  const hasFinal = code >= 0 && code <= 11171 && code % 28 !== 0;
  return word + (hasFinal ? withFinal : withoutFinal);
}
