'use client';

import { POSE_LINKS, type BodyMeasure } from './poseMeasure';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const INK = '#111111';

/** 결과 그림: 사진 + (배경 흐리게) + 뼈대 + 잰 높이 선 + 너비 선. 시험 화면·상담 화면 공용 */
export function drawBodyMeasure(
  view: HTMLCanvasElement,
  photo: HTMLCanvasElement,
  result: BodyMeasure,
  { fog = true, widths = true }: { fog?: boolean; widths?: boolean } = {},
) {
  const { width: w, height: h } = result;
  view.width = w;
  view.height = h;
  const ctx = view.getContext('2d')!;
  ctx.drawImage(photo, 0, 0, w, h);

  if (fog) {
    const img = ctx.createImageData(w, h);
    for (let i = 0; i < result.mask.length; i++) {
      img.data[i * 4] = 255; img.data[i * 4 + 1] = 255; img.data[i * 4 + 2] = 255;
      img.data[i * 4 + 3] = Math.max(0, 1 - result.mask[i]) * 170;
    }
    const tmp = document.createElement('canvas');
    tmp.width = w; tmp.height = h;
    tmp.getContext('2d')!.putImageData(img, 0, 0);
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
    ['머리', L.headTop - result.crownUp], ['허리', L.waist], ['엉덩이', L.hip], ['가랑이', L.crotch], ['무릎', L.knee], ['발바닥', L.floor],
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

  if (!widths) return;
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
}
