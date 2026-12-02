// 인지 해시 기준값 시험: 서버와 같은 코드(_shared/image-hash.ts)로 사진 쌍을 비교한다.
//   deno run -A --config supabase/functions/bongging/deno.json tests/image-hash-eval.ts <폴더> [저장 범위] [비교 범위]
//   범위는 쉼표로: whole,trimmed,center90,center80 (기본은 image-hash.ts 의 STORED_VIEWS·QUERY_VIEWS)
// <폴더>/manifest.json: [{ a, b, kind, expect: 'block' | 'pass' | 'either' }]  (a, b는 폴더 안 사진 경로)
// block = 같은 사진을 다시 쓴 것(막아야 함), pass = 다른 사진(통과해야 함), either = 어느 쪽이든 괜찮음
import {
  decodeGray,
  distances,
  hashGray,
  type ImageHashes,
  QUERY_VIEWS,
  STORED_VIEWS,
  type View,
} from '../supabase/functions/_shared/image-hash.ts';
import {
  BONGGING_SIMILAR_MAX_DHASH,
  BONGGING_SIMILAR_MAX_PHASH,
} from '../supabase/functions/_shared/rewards.ts';

const root = Deno.args[0];
if (!root) throw new Error('폴더를 주세요');
const storedViews = (Deno.args[1]?.split(',') ?? STORED_VIEWS) as View[];
const queryViews = (Deno.args[2]?.split(',') ?? QUERY_VIEWS) as View[];
console.log(`저장 범위 [${storedViews}] · 비교 범위 [${queryViews}]`);
type Case = { a: string; b: string; kind: string; expect: 'block' | 'pass' | 'either' };
const cases: Case[] = JSON.parse(Deno.readTextFileSync(`${root}/manifest.json`));

const cache = new Map<string, ImageHashes | null>();
const times: number[] = [];
function hashOf(path: string) {
  if (!cache.has(path)) {
    const bytes = Deno.readFileSync(`${root}/${path}`);
    const mime = path.endsWith('.png') ? 'image/png' : 'image/jpeg';
    const t0 = performance.now();
    const g = decodeGray(bytes, mime);
    cache.set(path, g ? hashGray(g, storedViews, queryViews) : null);
    times.push(performance.now() - t0);
  }
  return cache.get(path)!;
}

// 쌍마다 8방향 (dHash, pHash) 거리. 저장된 쪽(a)은 받은 방향 그대로의 지문만 쓴다(서버와 같다).
type Row = Case & { dist: { d: number; p: number }[] };
const rows: Row[] = [];
let unhashable = 0;
for (const c of cases) {
  const a = hashOf(c.a), b = hashOf(c.b);
  if (!a || !b) {
    unhashable++;
    continue;
  }
  rows.push({ ...c, dist: distances(b.query, a.stored) });
}
const hit = (r: Row, maxD: number, maxP: number) => r.dist.some((x) => x.d <= maxD && x.p <= maxP);

const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
const sorted = [...times].sort((x, y) => x - y);
console.log(`사진 ${cache.size}장, 쌍 ${rows.length}개 (풀 수 없는 사진 쌍 ${unhashable})`);
console.log(`지문 계산 시간: 평균 ${avg(times).toFixed(0)}ms, 가장 느림 ${sorted.at(-1)!.toFixed(0)}ms\n`);

const block = rows.filter((r) => r.expect === 'block');
const pass = rows.filter((r) => r.expect === 'pass');

console.log('== 기준값별 결과 (막을 것 중 잡은 비율 / 통과할 것 중 잘못 잡은 수)');
const ruleLine = (maxD: number, maxP: number) => {
  const caught = block.filter((r) => hit(r, maxD, maxP)).length;
  const wrong = pass.filter((r) => hit(r, maxD, maxP));
  return `dHash≤${maxD} 그리고 pHash≤${maxP}`.padEnd(22) +
    `  잡음 ${caught}/${block.length} (${((100 * caught) / block.length).toFixed(1)}%)` +
    `  잘못 잡음 ${wrong.length}/${pass.length}` +
    (wrong.length ? `  [${[...new Set(wrong.map((r) => r.kind))].join(', ')}]` : '');
};
for (const [d, p] of [[2, 4], [3, 6], [4, 6], [4, 8], [5, 8], [6, 10], [8, 12], [10, 14]]) console.log(ruleLine(d, p));

const D = Number(Deno.env.get('MAX_D') ?? BONGGING_SIMILAR_MAX_DHASH), P = Number(Deno.env.get('MAX_P') ?? BONGGING_SIMILAR_MAX_PHASH);
console.log(`\n== 지금 기준(dHash≤${D} 그리고 pHash≤${P}) 종류별`);
const kinds = [...new Set(rows.map((r) => r.kind))];
for (const k of kinds) {
  const rs = rows.filter((r) => r.kind === k);
  const n = rs.filter((r) => hit(r, D, P)).length;
  const best = rs.map((r) => r.dist.reduce((m, x) => (x.d + x.p < m.d + m.p ? x : m)));
  console.log(
    `  ${k.padEnd(14)} [${rs[0].expect.padEnd(6)}] 잡힘 ${String(n).padStart(4)}/${String(rs.length).padEnd(5)}` +
      ` 가장 가까운 방향 거리 평균 d${avg(best.map((x) => x.d)).toFixed(1)} p${avg(best.map((x) => x.p)).toFixed(1)}` +
      `  최소 d${Math.min(...best.map((x) => x.d))} p${Math.min(...best.map((x) => x.p))}` +
      `  최대 d${Math.max(...best.map((x) => x.d))} p${Math.max(...best.map((x) => x.p))}`,
  );
}

console.log('\n== 놓친 것 (막아야 하는데 못 잡음)');
for (const r of block.filter((r) => !hit(r, D, P)).slice(0, 25)) {
  const b = r.dist.reduce((m, x) => (x.d + x.p < m.d + m.p ? x : m));
  console.log(`  ${r.kind.padEnd(10)} d${b.d} p${b.p}  ${r.b}`);
}
console.log('\n== 잘못 잡은 것 (다른 사진인데 같다고 봄)');
for (const r of pass.filter((r) => hit(r, D, P)).slice(0, 25)) {
  const b = r.dist.reduce((m, x) => (x.d + x.p < m.d + m.p ? x : m));
  console.log(`  ${r.kind.padEnd(10)} d${b.d} p${b.p}  ${r.a} ↔ ${r.b}`);
}

