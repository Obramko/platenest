/** One shared case on this package: `python cases/check.py node typescript/cases/run-case.ts`, see `cases/README.md`. */
import { readFileSync } from 'node:fs';
import { json } from 'node:stream/consumers';
import { type Bed, DEFAULTS, heightOf, type Item, type Layout, outlineOf, refusal, search } from '../src/index.ts';

interface Case {
  parts: { vertices: number[][]; triangles: number[][]; quantity: number; fill: boolean }[];
  zone: { width: number; depth: number; allowed: number[][][]; excluded: number[][][]; max_height: number | null };
  options: { spacing: number; rotations: number[]; centre: boolean; fill_limit: number };
}

const module = new WebAssembly.Module(readFileSync(new URL('../../rust/sparrow.wasm', import.meta.url)));

function answer({ parts, zone, options }: Case) {
  if (zone.allowed.length + zone.excluded.length > 0) return { unsupported: 'allowed and excluded areas' };
  const bed: Bed = { width: zone.width, depth: zone.depth, height: zone.max_height ?? undefined };
  const { spacing, rotations, centre } = options;
  const best = (items: Item[], from: number, to: number) => {
    const limits = { spacing, rotations, centre, sets: { from, to }, idleSeconds: 2, seconds: 20 };
    let last: Layout | null = null;
    for (const layout of search(module, items, bed, { ...DEFAULTS, ...limits }, () => performance.now())) last = layout ?? last;
    return last;
  };

  const meshes = parts.map((part) => ({ vertices: part.vertices.flat(), triangles: part.triangles.flat() }));
  const outlines = meshes.map(outlineOf);
  const rejected = outlines.flatMap((outline, part) => {
    const reason = refusal(outline, heightOf(meshes[part]!), bed, options);
    return reason ? [{ part, reason }] : [];
  });
  const left = parts.map((part, index) => ({ ...part, index })).filter(({ index }) => !rejected.some((r) => r.part === index));

  const plates: { of: number[]; layout: Layout }[] = [];
  const counted = left.filter(({ fill }) => !fill);
  if (counted.length > 0) {
    const layout = best(counted.map(({ index, quantity }) => ({ outline: outlines[index]!, count: quantity })), 1, 1);
    if (!layout) return { unsupported: 'counted parts on several plates, or inside the holes of others' };
    plates.push({ of: counted.map(({ index }) => index), layout });
  }
  const limited: number[] = [];
  for (const { index } of left.filter(({ fill }) => fill)) {
    const layout = best([{ outline: outlines[index]!, count: 1 }], 1, options.fill_limit)!;
    plates.push({ of: [index], layout });
    if (layout.sets === options.fill_limit) limited.push(index);
  }
  const placements = plates.flatMap(({ of, layout }, plate) =>
    layout.placements.map(({ item, x, y, angle }) => ({ part: of[item]!, plate, x, y, angle })),
  );
  return { plate_count: plates.length, placements, rejected, fill_limited: limited };
}

let result: object;
try {
  result = answer((await json(process.stdin)) as Case);
} catch (error) {
  if (!(error instanceof RangeError)) throw error;
  result = { error: error.message };
}
console.log(JSON.stringify(result));
