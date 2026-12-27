/**
 * 가상 드레이프 목선 — 사진에서 목 피부가 끝나고 케이프(옷)가 시작하는 둥근 선을 찾는다. (2026-12-27)
 * 못 찾으면(맨 어깨·살구색 옷 등) 얼굴 크기에 맞춘 기본 둥근 목선을 쓴다.
 */

type Pt = [number, number];
type Pixels = { width: number; height: number; data: ArrayLike<number> };
type Box = { x: number; y: number; w: number; h: number };

/** 목선을 나누는 칸 수 */
const N = 8;

/** 사진 좌표의 목선 점 9개 (왼쪽 → 오른쪽). box 는 collectSamples 의 faceBox */
export function findNeckline(img: Pixels, box: Box): Pt[] {
  const fw = box.w / 1.6, fh = box.h / 1.75; // faceBox 만드는 식(analyze.ts)을 거꾸로
  const cx = box.x + box.w / 2, chin = box.y + box.h * 0.8;
  const basic = (): Pt[] => Array.from({ length: N + 1 }, (_, i) => {
    const t = (i / N) * 2 - 1;
    return [cx + t * fw * 0.37, chin + fh * (0.12 + 0.15 * (1 - t * t))];
  });

  /** 노란 기운 비율 — 피부는 크고 흰 케이프·회색 배경은 0 에 가깝다. 점 하나의 잡티를 줄이려 3칸 평균 */
  const warm = (x: number, y: number) => {
    let r = 0, g = 0, b = 0;
    for (let d = -1; d <= 1; d++) {
      const px = Math.min(img.width - 1, Math.max(0, Math.round(x) + d));
      const i = (Math.min(img.height - 1, Math.max(0, Math.round(y))) * img.width + px) * 4;
      r += img.data[i]; g += img.data[i + 1]; b += img.data[i + 2];
    }
    return (r - b) / (r + g + b + 1);
  };
  /** 밝기 — 목 옆으로 내려온 머리카락을 가려낸다 */
  const light = (x: number, y: number) => {
    const i = (Math.min(img.height - 1, Math.max(0, Math.round(y))) * img.width + Math.min(img.width - 1, Math.max(0, Math.round(x)))) * 4;
    return img.data[i] + img.data[i + 1] + img.data[i + 2];
  };
  const mid = (xs: number[]) => [...xs].sort((a, b) => a - b)[xs.length >> 1];

  // 턱 바로 위 피부와 가슴 쪽 천의 노란 기운을 재서, 그 가운데보다 적으면 천으로 본다
  const warmAround = (v0: number) => {
    const xs: number[] = [];
    for (let u = -0.1; u <= 0.1; u += 0.02) for (let v = 0; v <= 0.04; v += 0.01) xs.push(warm(cx + u * fw, chin + (v0 + v) * fh));
    return mid(xs);
  };
  const skin = warmAround(-0.07), cloth = warmAround(0.4);
  if (skin - cloth < 0.015) return basic();
  const limit = (skin + cloth) / 2;

  /** 세로로 내려가며 천이 이어서 나오는 첫 높이 */
  const edgeAt = (x: number, from: number): number | null => {
    const end = Math.min(img.height - 1, chin + fh * 0.5), need = Math.max(3, fh * 0.03);
    let run = 0;
    for (let y = from; y <= end; y++) {
      run = warm(x, y) < limit ? run + 1 : 0;
      if (run >= need) return y - run + 1;
    }
    return null;
  };

  // 가운데에서 양옆으로 — 높이가 갑자기 뛰면 목이 끝난 것
  const centers = [-0.04, -0.02, 0, 0.02, 0.04].map((u) => edgeAt(cx + u * fw, chin)).filter((y): y is number => y !== null);
  if (centers.length < 3) return basic();
  const y0 = mid(centers);
  if (y0 < chin + fh * 0.02 || y0 > chin + fh * 0.3) return basic();
  const neckLight = mid([-0.06, -0.03, 0, 0.03, 0.06].map((u) => light(cx + u * fw, y0 - fh * 0.025)));
  const stepX = fw * 0.01; // 목 반너비는 얼굴 너비의 32~41%
  const side = (dir: number): Pt[] => {
    const out: Pt[] = [];
    let last = y0, highest = y0;
    for (let k = 1; k <= 41; k++) {
      const x = cx + dir * k * stepX;
      if (x < 1 || x > img.width - 2) break;
      const y = edgeAt(x, last - fh * 0.12);
      if (y === null || Math.abs(y - last) > fh * 0.045) break;
      // 목선은 바깥으로 갈수록 올라간다. 다시 내려가거나 바로 위가 머리카락이면 거기서 멈춘다
      if (y > highest + fh * 0.012 || light(x, y - fh * 0.025) < neckLight * 0.5) break;
      highest = Math.min(highest, y);
      out.push([x, y]);
      last = y;
    }
    return out;
  };
  const L = side(-1), R = side(1);
  if (L.length < 20 || R.length < 20) return basic();

  const all: Pt[] = [...L.reverse(), [cx, y0], ...R];
  const [x0, x1] = [all[0][0], all[all.length - 1][0]];
  const ys = Array.from({ length: N + 1 }, (_, i) => {
    const x = x0 + ((x1 - x0) * i) / N;
    return mid(all.filter((p) => Math.abs(p[0] - x) <= fw * 0.025).map((p) => p[1]));
  });
  // 케이프 테두리가 비치지 않게 살짝 위로
  return ys.map((y, i) => [x0 + ((x1 - x0) * i) / N, (i && i < N ? (ys[i - 1] + 2 * y + ys[i + 1]) / 4 : y) - fh * 0.008]);
}
