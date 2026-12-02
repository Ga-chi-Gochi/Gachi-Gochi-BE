// 봉그깅 사진의 "생김새 지문"(인지 해시). 같은 사진을 다시 저장·축소·캡처·회전해서 보내도 알아보기 위한 것.
//
// 순서: 사진 풀기 → 흑백 → "보는 범위"마다 64×64로 줄이기
//       → dHash(9×8 밝기 차이 64비트) + pHash(32×32 DCT의 낮은 주파수 8×8 64비트)
// 저장: 전체 · 가장자리 단색 띠를 자른 범위 · 가운데 90% 의 지문 3쌍 (받은 방향 그대로)
// 비교: 새 사진의 전체 · 띠 자른 범위를 8방향(회전 4 × 좌우 뒤집기)으로 돌린 지문 16쌍
// 16쌍 × 3쌍 중 한 쌍이라도 기준 안이면 비슷한 사진이다.
// 거리 = 서로 다른 비트 수(0~64). 작을수록 비슷하다. 기준값은 rewards.ts 에 있다.
// 시험: tests/image-hash-eval.ts (2026-12-01 결과는 rewards.ts 주석)
import jpeg from 'jpeg-js';
import { decode as decodePng } from 'fast-png';


type Gray = { width: number; height: number; data: Float32Array };

// 사진 한 장을 풀 때 쓸 최대 화소 수. 앱은 긴 변 1280px(약 1.2MP)로 줄여 보낸다(약 0.1초).
// 폰 원본(12MP)도 풀 수 있게 13MP까지 (약 1초). 더 크면 지문 없이 SHA-256만 쓴다.
const MAX_MEGAPIXELS = 13;
const GRID = 64;

// JPEG·PNG만 푼다. HEIC·WEBP처럼 풀 수 없는 형식이면 null (같은 파일인지 확인하는 SHA-256만 쓴다)
export function decodeGray(bytes: Uint8Array, mimeType: string): Gray | null {
  try {
    if (mimeType === 'image/jpeg') {
      const img = jpeg.decode(bytes, {
        useTArray: true,
        formatAsRGBA: true,
        maxResolutionInMP: MAX_MEGAPIXELS,
        maxMemoryUsageInMB: 200, // Edge Function 메모리 256MB 안에서
      });
      return toGray(img.width, img.height, img.data, 4);
    }
    if (mimeType === 'image/png') {
      const img = decodePng(bytes);
      if (img.width * img.height > MAX_MEGAPIXELS * 1_000_000) return null;
      const channels = img.channels;
      const depth = img.depth;
      const data = depth === 16 ? Uint8Array.from(img.data as Uint16Array, (v) => v >> 8) : (img.data as Uint8Array);
      return toGray(img.width, img.height, data, channels);
    }
  } catch {
    return null;
  }
  return null;
}

function toGray(width: number, height: number, data: Uint8Array, channels: number): Gray {
  const out = new Float32Array(width * height);
  for (let i = 0; i < out.length; i++) {
    const o = i * channels;
    out[i] = channels >= 3 ? 0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2] : data[o];
  }
  return { width, height, data: out };
}

// 가장자리의 "검정 또는 흰색 띠"를 잘라 낸다. 잘라 낸 범위를 돌려준다. (캡처 화면·사진 보기 화면의 띠)
// 한 색 줄 = 줄의 화소 중 FLAT_SHARE 이상이 한 밝기 ±tol 안에 있음 (상태 표시줄의 시계·배터리 글자가 조금 있어도 됨)
// 가장자리부터 한 색 줄이 이어지는 동안 보면서, 그중 마지막 "아주 어둡거나(≤ DARK) 아주 밝은(≥ LIGHT)" 줄까지만 자른다.
//   검정 상태 표시줄과 흰 여백 사이 회색 경계 줄은 넘어가고,
//   하늘·모래·벽처럼 사진 속 매끈한 부분(보통 중간 밝기)은 자르지 않는다.
// 잘라 낸 뒤 남은 넓이가 MIN_KEEP 보다 작으면 사진 대부분이 단색인 것이므로 자르지 않는다.
const FLAT_SHARE = 0.75;
const DARK = 40;
const LIGHT = 215;
const MIN_KEEP = 0.2;
// 0 = 한 색 줄 아님, 1 = 한 색 줄(중간 밝기), 2 = 한 색 줄(검정·흰색)
function lineKind(values: Float32Array, tol: number): 0 | 1 | 2 {
  const hist = new Uint32Array(256);
  for (const v of values) hist[Math.max(0, Math.min(255, Math.round(v)))]++;
  let best = 0, center = 0;
  for (let c = 0; c < 256; c++) {
    let n = 0;
    for (let k = Math.max(0, c - tol); k <= Math.min(255, c + tol); k++) n += hist[k];
    if (n > best) {
      best = n;
      center = c;
    }
  }
  if (best < values.length * FLAT_SHARE) return 0;
  return center <= DARK || center >= LIGHT ? 2 : 1;
}

// 가장자리부터 몇 줄을 자를지. kindAt(i) = 가장자리에서 i번째 줄의 종류
function bandDepth(kindAt: (i: number) => 0 | 1 | 2, limit: number): number {
  let depth = 0;
  for (let i = 0; i < limit; i++) {
    const k = kindAt(i);
    if (k === 0) break;
    if (k === 2) depth = i + 1;
  }
  return depth;
}

export function trimBounds(g: Gray, tol = 12) {
  const { width: w, height: h, data: a } = g;
  let top = 0, bottom = h, left = 0, right = w;
  const row = (y: number) => lineKind(a.subarray(y * w + left, y * w + right), tol);
  const col = (x: number) => {
    const values = new Float32Array(bottom - top);
    for (let y = top; y < bottom; y++) values[y - top] = a[y * w + x];
    return lineKind(values, tol);
  };
  top = bandDepth((i) => row(i), h - 8);
  bottom = h - bandDepth((i) => row(h - 1 - i), h - top - 8);
  left = bandDepth((i) => col(i), w - 8);
  right = w - bandDepth((i) => col(w - 1 - i), w - left - 8);
  if ((right - left) * (bottom - top) < w * h * MIN_KEEP) return { left: 0, top: 0, right: w, bottom: h };
  return { left, top, right, bottom };
}

// 영역 평균으로 줄이기 (소수 경계까지 면적 비율로 섞는다)
function resizeArea(
  src: Float32Array,
  srcW: number,
  x0: number,
  y0: number,
  w: number,
  h: number,
  outW: number,
  outH: number,
): Float32Array {
  const out = new Float32Array(outW * outH);
  const sx = w / outW, sy = h / outH;
  for (let oy = 0; oy < outH; oy++) {
    const fy0 = oy * sy, fy1 = fy0 + sy;
    for (let ox = 0; ox < outW; ox++) {
      const fx0 = ox * sx, fx1 = fx0 + sx;
      let sum = 0, area = 0;
      for (let y = Math.floor(fy0); y < Math.ceil(fy1); y++) {
        const wy = Math.min(fy1, y + 1) - Math.max(fy0, y);
        if (wy <= 0) continue;
        const row = (y0 + y) * srcW + x0;
        for (let x = Math.floor(fx0); x < Math.ceil(fx1); x++) {
          const wx = Math.min(fx1, x + 1) - Math.max(fx0, x);
          if (wx <= 0) continue;
          sum += src[row + x] * wx * wy;
          area += wx * wy;
        }
      }
      out[oy * outW + ox] = sum / area;
    }
  }
  return out;
}

// 정사각 격자를 회전(시계 방향 90° × k)·좌우 뒤집기
function orient(grid: Float32Array, n: number, rot: number, mirror: boolean): Float32Array {
  const out = new Float32Array(n * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const sx0 = mirror ? n - 1 - x : x;
      let sx = sx0, sy = y;
      for (let r = 0; r < rot; r++) {
        // 시계 방향 90°: 결과 (x, y) ← 원본 (y, n-1-x)
        const tx = sy, ty = n - 1 - sx;
        sx = tx;
        sy = ty;
      }
      out[y * n + x] = grid[sy * n + sx];
    }
  }
  return out;
}

function bitsToBigInt(bits: boolean[]): bigint {
  let v = 0n;
  for (const b of bits) v = (v << 1n) | (b ? 1n : 0n);
  return BigInt.asIntN(64, v); // Postgres bigint(부호 있음)에 그대로 넣을 수 있게
}

function dhashOf(grid: Float32Array): bigint {
  const g = resizeArea(grid, GRID, 0, 0, GRID, GRID, 9, 8);
  const bits: boolean[] = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits.push(g[y * 9 + x + 1] > g[y * 9 + x]);
  return bitsToBigInt(bits);
}

const N = 32;
const COS = (() => {
  const c = new Float64Array(N * N);
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) c[k * N + i] = Math.cos((Math.PI * (2 * i + 1) * k) / (2 * N));
  return c;
})();

function phashOf(grid: Float32Array): bigint {
  const a = resizeArea(grid, GRID, 0, 0, GRID, GRID, N, N);
  // 낮은 주파수 8×8만 필요하므로 그 부분만 계산한다: D = C · A · Cᵀ
  const tmp = new Float64Array(8 * N); // (C · A)의 위 8줄
  for (let k = 0; k < 8; k++) {
    for (let x = 0; x < N; x++) {
      let s = 0;
      for (let y = 0; y < N; y++) s += COS[k * N + y] * a[y * N + x];
      tmp[k * N + x] = s;
    }
  }
  const low: number[] = [];
  for (let k = 0; k < 8; k++) {
    for (let l = 0; l < 8; l++) {
      let s = 0;
      for (let x = 0; x < N; x++) s += tmp[k * N + x] * COS[l * N + x];
      low.push(s);
    }
  }
  const rest = low.slice(1).sort((p, q) => p - q); // 맨 앞(평균 밝기)은 빼고 중앙값
  const median = (rest[31] + rest[32]) / 2;
  return bitsToBigInt(low.map((v) => v > median));
}

// 지문을 만들 "보는 범위"
//   whole   = 받은 사진 전체
//   trimmed = 가장자리 단색 띠를 잘라 낸 범위 (캡처 화면 대비)
//   center90 = 전체의 가운데 90% (가장자리를 조금 잘라 다시 올린 사진 대비, 저장할 때만)
export type View = 'whole' | 'trimmed' | 'center90' | 'center80';
export const STORED_VIEWS: View[] = ['whole', 'trimmed', 'center90'];
export const QUERY_VIEWS: View[] = ['whole', 'trimmed'];

function viewBounds(g: Gray, view: View) {
  if (view === 'trimmed') return trimBounds(g);
  const keep = view === 'center90' ? 0.9 : view === 'center80' ? 0.8 : 1;
  const dx = Math.round((g.width * (1 - keep)) / 2), dy = Math.round((g.height * (1 - keep)) / 2);
  return { left: dx, top: dy, right: g.width - dx, bottom: g.height - dy };
}

function gridOf(g: Gray, view: View) {
  const b = viewBounds(g, view);
  return resizeArea(g.data, g.width, b.left, b.top, b.right - b.left, b.bottom - b.top, GRID, GRID);
}

export type HashPair = { dhash: bigint; phash: bigint };
export type ImageHashes = {
  // DB에 저장할 지문들 (보는 범위마다 받은 방향 그대로 하나씩, 0번 = 전체)
  stored: HashPair[];
  // 비교에 쓸 지문들 (보는 범위 × 8방향)
  query: HashPair[];
};

export function hashGray(g: Gray, storedViews = STORED_VIEWS, queryViews = QUERY_VIEWS): ImageHashes {
  const grids = new Map<View, Float32Array>();
  const grid = (v: View) => {
    if (!grids.has(v)) grids.set(v, gridOf(g, v));
    return grids.get(v)!;
  };
  const pair = (grid: Float32Array): HashPair => ({ dhash: dhashOf(grid), phash: phashOf(grid) });
  const stored = storedViews.map((v) => pair(grid(v)));
  const query: HashPair[] = [];
  for (const v of queryViews) {
    for (const mirror of [false, true]) {
      for (let rot = 0; rot < 4; rot++) query.push(pair(orient(grid(v), GRID, rot, mirror)));
    }
  }
  return { stored, query };
}

export function hashImage(bytes: Uint8Array, mimeType: string): ImageHashes | null {
  const g = decodeGray(bytes, mimeType);
  return g ? hashGray(g) : null;
}

export function hamming(a: bigint, b: bigint): number {
  let x = BigInt.asUintN(64, a ^ b);
  let n = 0;
  while (x) {
    x &= x - 1n;
    n++;
  }
  return n;
}

// 새 사진의 비교용 지문들과 저장된 지문들 사이의 모든 (dHash 거리, pHash 거리). 같은 쌍에서의 두 거리를 함께 본다.
export function distances(query: HashPair[], stored: HashPair[]) {
  const out: { d: number; p: number }[] = [];
  for (const q of query) for (const s of stored) out.push({ d: hamming(q.dhash, s.dhash), p: hamming(q.phash, s.phash) });
  return out;
}

export function isSimilar(query: HashPair[], stored: HashPair[], maxD: number, maxP: number) {
  return distances(query, stored).some((x) => x.d <= maxD && x.p <= maxP);
}
