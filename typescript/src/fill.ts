import { faults } from './check.ts';
import { attempt, type Clock } from './module.ts';
import { areaOf, boundsOf, place } from './outline.ts';
import { rows } from './rows.ts';
import type { Bed, Item, Outline, Placement } from './types.ts';

export interface SearchOptions {
  /** Millimetres between two copies; half of it is kept to the edges of the bed. */
  spacing: number;
  /** Allowed angles in degrees. */
  rotations: readonly number[];
  /** Moves the finished group to the middle of the bed. */
  centre: boolean;
  /** How many sets to look for. The same number twice asks for exactly that many. */
  sets: { from: number; to: number };
  /** The search ends this long after the last better layout, and after `seconds` in any case. */
  idleSeconds: number;
  seconds: number;
  seed: number;
}

export const DEFAULTS: SearchOptions = {
  spacing: 2,
  rotations: [0, 90, 180, 270],
  centre: true,
  sets: { from: 1, to: 1000 },
  idleSeconds: 30,
  seconds: 120,
  seed: 1,
};

export interface Layout {
  sets: number;
  way: 'rows' | 'sparrow';
  placements: Placement[];
}

/** The module counts in single precision; this much more spacing keeps the asked one. */
const SPARE = 0.002;
/** No attempt is longer, so that another seed gets its chance. */
const ATTEMPT_SECONDS = 15;

export type Refusal = 'empty_mesh' | 'too_tall' | 'too_large';

/** Why a part cannot be printed on an empty bed; `null` when it can. */
export function refusal(
  outline: Outline,
  height: number,
  bed: Bed,
  { spacing, rotations }: Pick<SearchOptions, 'spacing' | 'rotations'>,
): Refusal | null {
  checkBed(bed, spacing, rotations);
  if (outline.length === 0) return 'empty_mesh';
  if (bed.height !== undefined && height > bed.height + 1e-6) return 'too_tall';
  return rows([{ outline, count: 1 }], bed, spacing, rotations) ? null : 'too_large';
}

/**
 * Looks for a layout with as many sets as fit. Yields every better layout, and `null` after an attempt without one, so
 * the caller can stop between any two. It blocks while an attempt runs and belongs in a worker.
 *
 * Straight rows come first, because they are easier to clear; Sparrow continues with one set more. Without the module
 * only rows are tried.
 */
export function* search(
  module: WebAssembly.Module | null,
  items: readonly Item[],
  bed: Bed,
  options: SearchOptions,
  clock: Clock,
): Generator<Layout | null, void> {
  const { spacing, rotations, sets, idleSeconds, seconds } = options;
  check(items, bed, options);
  const start = clock();
  let better = start;
  const times = (count: number) => items.map((item) => ({ ...item, count: item.count * count }));
  const accept = (count: number, way: Layout['way'], placements: Placement[]): Layout | null => {
    const moved = options.centre ? centred(items, bed, placements) : placements;
    return faults(items, bed, spacing, moved).length === 0 ? { sets: count, way, placements: moved } : null;
  };

  let next = sets.from;
  let straight: Placement[] | null = null;
  for (; next <= sets.to; next++) {
    const placements = rows(times(next), bed, spacing, rotations);
    if (!placements) break;
    straight = placements;
  }
  if (straight) yield accept(next - 1, 'rows', straight);

  // Sparrow knows one closed outline a part
  if (!module || items.some(({ outline }) => outline.length !== 1)) return;
  const covered = items.reduce((sum, { outline, count }) => {
    return sum + count * areaOf([{ outer: outline[0]!.outer, holes: [] }]);
  }, 0);
  for (let seed = options.seed; next <= sets.to && next * covered <= bed.width * bed.depth; seed++) {
    const now = clock();
    const left = Math.min(better / 1000 + idleSeconds, start / 1000 + seconds) - now / 1000;
    if (left <= 0) return;
    const request = {
      items: times(next).map(({ outline, count }) => ({ outline: outline[0]!.outer, count })),
      width: bed.width,
      height: bed.depth,
      spacing: spacing + SPARE,
      rotations,
      seconds: Math.min(ATTEMPT_SECONDS, left),
      seed,
    };
    const { placements } = attempt(module, request, clock);
    const layout = placements.length > 0 ? accept(next, 'sparrow', placements) : null;
    if (layout) {
      better = clock();
      next++;
    }
    yield layout;
  }
}

function demand(holds: boolean, what: string) {
  if (!holds) throw new RangeError(what);
}

function checkBed(bed: Bed, spacing: number, rotations: readonly number[]) {
  demand(bed.width > 0 && bed.depth > 0 && Number.isFinite(bed.width + bed.depth), 'the bed needs a width and a depth');
  demand(spacing >= 0 && Number.isFinite(spacing), 'spacing must be a number from 0');
  demand(rotations.length > 0 && rotations.every(Number.isFinite), 'rotations need at least one angle');
}

function check(items: readonly Item[], bed: Bed, { spacing, rotations, sets, idleSeconds, seconds }: SearchOptions) {
  const whole = (value: number) => Number.isInteger(value) && value >= 1;
  checkBed(bed, spacing, rotations);
  demand(items.length > 0 && items.every(({ outline }) => outline.length > 0), 'every item needs an outline');
  demand(items.every(({ count }) => whole(count)), 'every count must be a whole number from 1');
  demand(whole(sets.from) && whole(sets.to) && sets.from <= sets.to, 'sets must be whole numbers from 1 in order');
  demand(idleSeconds > 0 && seconds > 0, 'idleSeconds and seconds must be positive');
}

function centred(items: readonly Item[], bed: Bed, placements: Placement[]): Placement[] {
  const all = placements.map((placement) => boundsOf(place(items[placement.item]!.outline, placement)));
  const middle = (low: 0 | 1, high: 2 | 3) =>
    (Math.min(...all.map((bounds) => bounds[low])) + Math.max(...all.map((bounds) => bounds[high]))) / 2;
  const [dx, dy] = [bed.width / 2 - middle(0, 2), bed.depth / 2 - middle(1, 3)];
  return placements.map((placement) => ({ ...placement, x: placement.x + dx, y: placement.y + dy }));
}
