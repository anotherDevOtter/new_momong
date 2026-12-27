/**
 * 가상 드레이프 천 그리기 — 실제 새틴 사진의 주름·광택(밝기만)에 드레이프 색을 입힌다.
 * 골드·실버만 천 사진의 색까지 그대로 쓴다.
 * 사진 밝기의 가운데값을 1로 맞춰 두어, 천의 대부분은 정한 색 그대로 보인다.
 */
import { GOLD, SILVER, type DrapeFill } from './pccs';

type Pt = [number, number];
type Shade = { w: number; h: number; v: Float32Array };
/** 새틴 밝기 그림과, 색까지 그대로 쓰는 골드·실버 천 사진 */
export type Cloths = { shade: Shade; metal: Record<string, HTMLImageElement> };

/** satin-shade.jpg 에 저장된 밝기 배수의 최댓값 (255 = 2.2배) */
const SHADE_MAX = 2.2;
const loadImage = (name: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const im = new Image();
  im.onload = () => resolve(im);
  im.onerror = () => reject(new Error(name));
  im.src = `/personal-color/${name}.jpg`;
});

let loading: Promise<Cloths> | null = null;
let ready: Cloths | null = null;
/** 이미 읽어 둔 천 — 확대할 때 기다리지 않게 */
export const readyCloths = () => ready;
/** 천 사진 세 장 — 한 번만 읽는다 */
export function loadCloths(): Promise<Cloths> {
  loading ??= Promise.all([loadImage('satin-shade'), loadImage('satin-gold'), loadImage('satin-silver')]).then(([im, gold, silver]) => {
    const c = document.createElement('canvas');
    c.width = im.naturalWidth; c.height = im.naturalHeight;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    const v = new Float32Array(c.width * c.height);
    for (let i = 0; i < v.length; i++) v[i] = (d[i * 4] / 255) * SHADE_MAX;
    ready = { shade: { w: c.width, h: c.height, v }, metal: { [GOLD]: gold, [SILVER]: silver } };
    return ready;
  }).catch((e) => { loading = null; throw e; });
  return loading;
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const GAMMA = Uint8ClampedArray.from({ length: 4097 }, (_, i) => {
  const x = i / 4096;
  return Math.round(255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055));
});
const hexLinear = (hex: string) => [1, 3, 5].map((k) => toLinear(parseInt(hex.slice(k, k + 2), 16) / 255));

/** 천마다 새틴의 다른 자리를 쓴다 — [왼쪽, 위, 좌우 뒤집기] (0~1) */
const PATCH: [number, number, boolean][] = [[0.02, 0.2, false], [0.2, 0.12, false], [0.1, 0.26, true], [0.24, 0.05, false]];

/** 색을 입힌 새틴. 색이 여럿이면 비스듬히 겹친 천 여러 장 */
function satinCloth(colors: string[], tex: Shade, W: number, H: number, top: number) {
  const n = colors.length, lin = colors.map(hexLinear);
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const im = g.createImageData(W, H), out = im.data;
  const y0 = Math.max(0, Math.floor(top) - 2), depth = H - y0;
  // 사진 크기 — 천 하나에 큰 주름 한두 개가 보이게
  const zoom = (tex.w * 0.74) / W;
  const soft = W * 0.05;
  const edges = new Float32Array(n + 1);
  for (let y = y0; y < H; y++) {
    const v = (y - y0) / depth;
    for (let i = 1; i < n; i++) edges[i] = W * (i / n + 0.075 - 0.17 * v + 0.018 * Math.sin(v * 4.2 + i * 1.7));
    let layer = 0;
    for (let x = 0; x < W; x++) {
      while (layer < n - 1 && x >= edges[layer + 1]) layer++;
      const [ox, oy, flip] = PATCH[layer % PATCH.length];
      let u = ox * tex.w + x * zoom;
      if (flip) u = tex.w - 1 - u;
      const w = oy * tex.h + (y - y0) * zoom;
      const ui = Math.min(tex.w - 2, Math.max(0, Math.floor(u))), wi = Math.min(tex.h - 2, Math.max(0, Math.floor(w)));
      const fu = Math.min(1, Math.max(0, u - ui)), fw = Math.min(1, Math.max(0, w - wi)), q = wi * tex.w + ui;
      let r = (tex.v[q] * (1 - fu) + tex.v[q + 1] * fu) * (1 - fw) + (tex.v[q + tex.w] * (1 - fu) + tex.v[q + tex.w + 1] * fu) * fw;
      if (layer < n - 1) { // 오른쪽 천이 위에 얹혀 지는 그늘
        const e = (edges[layer + 1] - x) / soft;
        if (e < 1) r *= 1 - 0.2 * (1 - e) ** 2;
      }
      if (layer > 0) { // 말린 천 끝
        const e = (x - edges[layer]) / (W * 0.022);
        if (e < 1) r *= 1 + 0.08 * Math.sin(Math.PI * e);
      }
      const shine = r > 1 ? (r - 1) * 0.22 : 0;
      const o = (y * W + x) * 4;
      for (let k = 0; k < 3; k++) {
        const l = Math.min(1, lin[layer][k] * r + shine * (1 - lin[layer][k]));
        out[o + k] = GAMMA[Math.round(l * 4096)];
      }
      out[o + 3] = 255;
    }
  }
  g.putImageData(im, 0, 0);
  return c;
}

/** 사진을 카드에 놓고, 사진이 모자란 쪽은 가장자리 색을 늘려 이음새가 안 보이게 한다 */
export function drawPortrait(ctx: CanvasRenderingContext2D, photo: HTMLCanvasElement, sx: number, sy: number, s: number, W: number, H: number) {
  const x0 = -sx * s, y0 = -sy * s, w = photo.width * s, h = photo.height * s;
  ctx.drawImage(photo, x0, y0, w, h);
  if (x0 > 0) ctx.drawImage(photo, 1, 0, 2, photo.height, 0, y0, x0 + 1, h);
  if (x0 + w < W) ctx.drawImage(photo, photo.width - 3, 0, 2, photo.height, x0 + w - 1, y0, W - x0 - w + 1, h);
  if (y0 > 0) ctx.drawImage(ctx.canvas, 0, Math.ceil(y0) + 1, W, 2, 0, 0, W, y0 + 2);
}

export function drawFabric(ctx: CanvasRenderingContext2D, neck: Pt[], fill: DrapeFill, cloths: Cloths, W: number, H: number, k: number) {
  const last = neck.length - 1;
  const top = Math.min(neck[0][1], neck[last][1]);
  const neckPath = () => {
    ctx.lineTo(neck[0][0], neck[0][1]);
    for (let i = 1; i < last; i++) {
      const [ex, ey] = i < last - 1 ? [(neck[i][0] + neck[i + 1][0]) / 2, (neck[i][1] + neck[i + 1][1]) / 2] : neck[last];
      ctx.quadraticCurveTo(neck[i][0], neck[i][1], ex, ey);
    }
  };
  // 목에 지는 옅은 그림자
  ctx.lineCap = 'round';
  for (const [lw, a] of [[13, 0.03], [8, 0.04], [4, 0.06]]) {
    ctx.beginPath(); ctx.moveTo(neck[0][0], neck[0][1]); neckPath();
    ctx.lineWidth = lw * k; ctx.strokeStyle = `rgba(60,40,30,${a})`; ctx.stroke();
  }

  // 천 모양 — 어깨는 바깥으로 갈수록 살짝 내려간다
  const drop = W * 0.055;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, top + drop);
  ctx.quadraticCurveTo(neck[0][0] * 0.55, top + drop * 0.12, neck[0][0], neck[0][1]);
  neckPath();
  ctx.quadraticCurveTo(W - (W - neck[last][0]) * 0.55, top + drop * 0.12, W, top + drop);
  ctx.lineTo(W, H); ctx.lineTo(0, H);
  ctx.closePath();
  ctx.clip();

  const metal = fill.kind === 'solid' ? cloths.metal[fill.hex] : undefined;
  if (metal) {
    // 골드·실버는 천 사진으로 — 두 장은 주름이 똑같다(실버 사진의 주름에 골드 색을 입힘). 색만 비교되게 천 자리를 꽉 채운다
    const y = top - 2, h = H - y, z = Math.max(W / metal.naturalWidth, h / metal.naturalHeight);
    ctx.drawImage(metal, (W - metal.naturalWidth * z) / 2, y, metal.naturalWidth * z, metal.naturalHeight * z);
  } else {
    // 큰 그림도 천은 480px 로 만들어 늘린다 — 주름이 부드러워 차이가 안 보이고 훨씬 빠르다
    const q = Math.min(1, 480 / W);
    ctx.drawImage(satinCloth(fill.kind === 'solid' ? [fill.hex] : fill.colors, cloths.shade, Math.round(W * q), Math.round(H * q), top * q), 0, 0, W, H);
  }

  // 목둘레 말린 끝 — 밝은 선 아래로 옅은 그늘
  for (const [lw, col] of [[15, 'rgba(0,0,0,0.05)'], [10, 'rgba(0,0,0,0.06)'], [5, 'rgba(255,255,255,0.12)'], [2.4, 'rgba(255,255,255,0.16)']] as const) {
    ctx.beginPath(); ctx.moveTo(neck[0][0], neck[0][1]); neckPath();
    ctx.lineWidth = lw * k; ctx.strokeStyle = col; ctx.stroke();
  }
  ctx.restore();
}
