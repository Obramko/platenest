// Run in a directory where the npm package is installed, outside the checkout: it imports, has types and its module works.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DEFAULTS, type Item, type Layout, search } from 'platenest';

const module = new WebAssembly.Module(readFileSync(fileURLToPath(import.meta.resolve('platenest/sparrow.wasm'))));
const items: Item[] = [{ outline: [{ outer: [[0, 0], [40, 0], [40, 40], [0, 40]], holes: [] }], count: 1 }];
let best: Layout | undefined;
// the rows find four at once, and the rest of the time the module looks for a fifth
const options = { ...DEFAULTS, seconds: 3 };
for (const layout of search(module, items, { width: 100, depth: 100 }, options, () => performance.now())) {
  if (layout) best = layout;
}
if (best?.sets !== 4) throw new Error(`4 squares fit, not ${best?.sets}`);
console.log('ok:', best.sets, 'copies');
