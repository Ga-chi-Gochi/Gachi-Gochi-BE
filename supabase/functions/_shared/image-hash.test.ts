// deno test -A --config supabase/functions/bongging/deno.json supabase/functions/_shared/image-hash.test.ts
// 외부 사진 없이 코드로 그린 그림으로 확인한다. 실제 사진으로 하는 기준값 시험은 tests/image-hash-eval.ts
import jpeg from 'jpeg-js';
import { encode as encodePng } from 'fast-png';
import { hamming, hashImage, isSimilar } from './image-hash.ts';
import { BONGGING_SIMILAR_MAX_DHASH as D, BONGGING_SIMILAR_MAX_PHASH as P } from './rewards.ts';

type Draw = (x: number, y: number) => [number, number, number];

function picture(w: number, h: number, draw: Draw) {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g, b] = draw(x / w, y / h);
      const i = (y * w + x) * 4;
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = 255;
    }
  }
  return { width: w, height: h, data };
}
const toJpeg = (img: ReturnType<typeof picture>, q = 80) => jpeg.encode(img, q).data as Uint8Array;

// 바닷가 흉내: 하늘·바다·모래 + 쓰레기 몇 개
const beach: Draw = (x, y) => {
  if ((x - 0.3) ** 2 + (y - 0.75) ** 2 < 0.004) return [200, 30, 30]; // 빨간 캔
  if (Math.abs(x - 0.7) < 0.05 && Math.abs(y - 0.8) < 0.08) return [240, 240, 250]; // 페트병
  if (y < 0.35) return [120 + 80 * y, 170, 230];
  if (y < 0.55) return [30, 90 + 60 * x, 150];
  return [210 - 40 * y, 190 - 30 * x, 140];
};
// 다른 장소: 골목 흉내
const alley: Draw = (x, y) => {
  if (Math.abs(x - 0.5) < 0.15 && y > 0.6) return [60, 60, 60];
  const brick = (Math.floor(y * 20) + Math.floor(x * 8 + (Math.floor(y * 20) % 2) * 0.5)) % 2;
  return brick ? [150, 70, 50] : [120, 60, 45];
};

const W = 1280, H = 960;
const base = hashImage(toJpeg(picture(W, H, beach)), 'image/jpeg')!;
const near = (bytes: Uint8Array, mime = 'image/jpeg') => isSimilar(hashImage(bytes, mime)!.query, base.stored, D, P);

Deno.test('같은 그림을 다시 저장·축소하면 비슷하다', () => {
  assert(near(toJpeg(picture(W, H, beach), 40)));
  assert(near(toJpeg(picture(640, 480, beach))));
});

Deno.test('회전·뒤집기해도 비슷하다', () => {
  assert(near(toJpeg(picture(H, W, (x, y) => beach(y, 1 - x))))); // 90도 회전
  assert(near(toJpeg(picture(W, H, (x, y) => beach(1 - x, y))))); // 좌우 뒤집기
});

Deno.test('캡처 화면(위아래 띠 + 상태 표시줄 글자)도 비슷하다', () => {
  const sw = 600, sh = 1300, top = (sh - 450) / 2;
  const shot = picture(sw, sh, (x, y) => {
    const py = y * sh;
    if (py < 50) return x > 0.05 && x < 0.15 && py > 15 && py < 35 ? [255, 255, 255] : [20, 20, 20]; // 시계 글자
    if (py < top || py >= top + 450) return [250, 250, 250];
    return beach(x, (py - top) / 450);
  });
  assert(near(toJpeg(shot)));
});

Deno.test('PNG로 바꿔 보내도 비슷하다', () => {
  const png = encodePng({ ...picture(W, H, beach), channels: 4 });
  assert(near(png, 'image/png'));
});

Deno.test('다른 장소 사진은 비슷하지 않다', () => {
  assert(!near(toJpeg(picture(W, H, alley))));
});

Deno.test('풀 수 없는 형식이면 null', () => {
  assert(hashImage(new Uint8Array([1, 2, 3]), 'image/jpeg') === null);
  assert(hashImage(new Uint8Array([1, 2, 3]), 'image/heic') === null);
});

Deno.test('64비트 맨 앞 비트(음수 bigint)도 센다', () => {
  assert(hamming(-9223372036854775808n, 9223372036854775807n) === 64);
  assert(hamming(-1n, 0n) === 64);
});

function assert(ok: boolean) {
  if (!ok) throw new Error('확인 실패');
}
