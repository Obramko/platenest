# platenest for TypeScript

Fills a 3D printer's bed with copies of a part, or with sets of several parts, in a browser or in Node 24.

```ts
import { DEFAULTS, heightOf, outlineOf, refusal, search } from './src/index.ts';

const module = await WebAssembly.compileStreaming(fetch('/sparrow.wasm')); // rust/sparrow.wasm
const outline = outlineOf(mesh); // { vertices: [x, y, z, …], triangles: [a, b, c, …] }
const bed = { width: 230, depth: 230, height: 250 };

const reason = refusal(outline, heightOf(mesh), bed, DEFAULTS); // 'too_tall', 'too_large', 'empty_mesh' or null
for (const layout of search(module, [{ outline, count: 1 }], bed, DEFAULTS, () => performance.now())) {
  if (layout) console.log(layout.sets, layout.placements);
}
```

`search` yields every better layout, and `null` after an attempt that found none. Stop by leaving the loop. It blocks
while an attempt runs, up to 15 seconds, so run it in a worker.

- **Rows first.** Straight rows are easier to clear from a bed. Sparrow then tries one set more until nothing better
  comes for 30 seconds, or 2 minutes have passed.
- **One count:** `sets: { from: 5, to: 5 }` ends at the first layout with five.
- **Sets:** each item has a `count`, and a layout holds whole sets only.
- **Every layout is checked** on the exact outlines before you get it. `faults` does the same for a layout of your own.
- A placement is the contract of the Python library: turn by `angle` counter-clockwise around (0, 0), then move.

Not here yet: round beds, excluded areas, parts inside the holes of others and counted parts over several plates.
Parts that stand on several separate feet are laid in rows only.

A page that uses it needs `'wasm-unsafe-eval'` in the `script-src` of its content security policy, if it has one.
`clipper2-ts` (Boost Software License 1.0) unites the outlines.
