import type { SessionLength } from '../../shared/types';

// ============================================================================
// Persistent Shoe/Bag Shuffler (like a casino card shoe / Tetris 7-bag)
// Guarantees ZERO repeated items across consecutive replays, exits, or reloads
// until EVERY SINGLE item in the pool has been played!
// ============================================================================

const SHOE_STORAGE_KEY = 'temu_game_shoe_v2';

interface ShoeState {
  remaining: number[];
  lastBatch: number[];
  poolSize: number;
}

const memoryShoes = new Map<string, ShoeState>();

function getBrowserStorage(): { getItem(k: string): string | null; setItem(k: string, v: string): void } | null {
  const g = globalThis as unknown as {
    localStorage?: { getItem(k: string): string | null; setItem(k: string, v: string): void };
  };
  return g.localStorage ?? null;
}

function loadShoes(): Record<string, ShoeState> {
  const ls = getBrowserStorage();
  if (!ls) return {};
  try {
    const raw = ls.getItem(SHOE_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, ShoeState>) : {};
  } catch {
    return {};
  }
}

function saveShoe(gameKey: string, state: ShoeState) {
  memoryShoes.set(gameKey, state);
  const ls = getBrowserStorage();
  if (!ls) return;
  try {
    const all = loadShoes();
    all[gameKey] = state;
    ls.setItem(SHOE_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore quota/private mode errors
  }
}

function getShoe(gameKey: string, poolSize: number): ShoeState {
  const fromMem = memoryShoes.get(gameKey);
  if (fromMem && fromMem.poolSize === poolSize) return fromMem;

  const fromDisk = loadShoes()[gameKey];
  if (fromDisk && fromDisk.poolSize === poolSize && Array.isArray(fromDisk.remaining)) {
    memoryShoes.set(gameKey, fromDisk);
    return fromDisk;
  }

  return {
    remaining: shuffleArray(Array.from({ length: poolSize }, (_, i) => i)),
    lastBatch: [],
    poolSize,
  };
}

export function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Deals `count` randomized items from a persistent shuffled shoe for `gameKey`.
 * - Never repeats any item until the entire pool is exhausted.
 * - When the shoe refills, items from `lastBatch` are pushed to the back so the
 *   first questions of the new game are ALWAYS different from the previous game!
 */
export function pickFreshDeck<T>(gameKey: string, pool: readonly T[], count: number): T[] {
  const n = pool.length;
  if (n === 0) return [];
  const target = Math.min(count, n);

  const shoe = getShoe(gameKey, n);
  let remaining = [...shoe.remaining];
  const chosen: number[] = [];

  while (chosen.length < target) {
    if (remaining.length === 0) {
      // Refill shoe: put anything NOT in chosen & NOT in lastBatch at the front!
      const all = Array.from({ length: n }, (_, i) => i);
      const excludeFront = new Set([...chosen, ...shoe.lastBatch]);
      const freshFirst = shuffleArray(all.filter((i) => !excludeFront.has(i)));
      const restBack = shuffleArray(all.filter((i) => excludeFront.has(i) && !chosen.includes(i)));
      remaining = [...freshFirst, ...restBack];
      if (remaining.length === 0) break;
    }
    const nextIdx = remaining.shift()!;
    if (!chosen.includes(nextIdx)) {
      chosen.push(nextIdx);
    }
  }

  saveShoe(gameKey, {
    remaining,
    lastBatch: chosen,
    poolSize: n,
  });

  return chosen.map((idx) => pool[idx]);
}

export function shuffleQuizOptions(options: readonly string[], correctIndex: number): {
  options: string[];
  answerIndex: number;
} {
  const tagged = options.map((text, idx) => ({ text, isCorrect: idx === correctIndex }));
  const shuffled = shuffleArray(tagged);
  return {
    options: shuffled.map((x) => x.text),
    answerIndex: shuffled.findIndex((x) => x.isCorrect),
  };
}

export function getStageCount(
  length: SessionLength,
  counts: { short: number; medium: number; long: number }
): number {
  return counts[length];
}

export const SESSION_LENGTH_META: Record<
  SessionLength,
  { label: string; badge: string; desc: string }
> = {
  short: {
    label: 'Cepat',
    badge: '3–5 Stage',
    desc: 'Pemanasan singkat & gesit',
  },
  medium: {
    label: 'Sedang',
    badge: '7–8 Stage',
    desc: 'Pas buat nongkrong santai',
  },
  long: {
    label: 'Panjang',
    badge: '12–15 Stage',
    desc: 'Maraton seru bareng bestie',
  },
};
