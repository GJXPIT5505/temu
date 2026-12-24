import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import type { AuthoritativeGameSession, SessionLength } from '../../shared/types';

// ============================================================================
// Persistent Shoe/Bag Shuffler (Solo) + Deterministic Seeded Shuffle (Multiplayer)
// - Solo: Guarantees ZERO repeated items across consecutive replays until pool exhausted.
// - Multiplayer: Uses shared server seed so EVERY player in a room gets the
//   EXACT SAME questions, option order, cards, and board!
// ============================================================================

const SHOE_STORAGE_KEY = 'temu_game_shoe_v2';
const SOLO_PROGRESS_KEY = 'temu_solo_progress_v1';

export function clearSoloGameProgress() {
  try {
    sessionStorage.removeItem(SOLO_PROGRESS_KEY);
  } catch {
    // ignore
  }
}

function readSoloProgressMap(): Record<string, unknown> {
  try {
    const raw = sessionStorage.getItem(SOLO_PROGRESS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function useSoloGameState<T>(
  key: string,
  initialValue: T | (() => T),
  enabled: boolean
): [T, Dispatch<SetStateAction<T>>] {
  const [val, setVal] = useState<T>(() => {
    if (enabled) {
      const map = readSoloProgressMap();
      if (Object.prototype.hasOwnProperty.call(map, key)) {
        return map[key] as T;
      }
    }
    return typeof initialValue === 'function' ? (initialValue as () => T)() : initialValue;
  });

  useEffect(() => {
    if (!enabled) return;
    try {
      const map = readSoloProgressMap();
      map[key] = val;
      sessionStorage.setItem(SOLO_PROGRESS_KEY, JSON.stringify(map));
    } catch {
      // ignore
    }
  }, [key, val, enabled]);

  return [val, setVal];
}

interface ShoeState {
  remaining: number[];
  lastBatch: number[];
  poolSize: number;
}

export interface SharedMpState {
  stageIdx: number;
  turnIdx: number;
  answers: Record<string, unknown>;
  votes: Record<string, string>;
  entries: { id: string; userId: string; displayName: string; text: string; tag?: string }[];
  data: Record<string, unknown>;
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

// Fast deterministic PRNG (Mulberry32) for shared room multiplayer shuffles
function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function shuffleArray<T>(items: readonly T[], seed?: number): T[] {
  const arr = [...items];
  const rand = typeof seed === 'number' ? mulberry32(seed) : Math.random;
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getMpSeed(mpSession?: AuthoritativeGameSession | null): number | undefined {
  const s = mpSession?.state?.seed;
  return typeof s === 'number' ? s : undefined;
}

export function getSharedMpState(mpSession?: AuthoritativeGameSession | null): SharedMpState {
  const raw = (mpSession?.state?.shared ?? {}) as Partial<SharedMpState>;
  return {
    stageIdx: typeof raw.stageIdx === 'number' ? raw.stageIdx : 0,
    turnIdx: typeof raw.turnIdx === 'number' ? raw.turnIdx : 0,
    answers: raw.answers ?? {},
    votes: raw.votes ?? {},
    entries: Array.isArray(raw.entries) ? raw.entries : [],
    data: raw.data ?? {},
  };
}

/**
 * Deals `count` randomized items:
 * - When `mpSeed` is provided (multiplayer room), deterministically shuffles with
 *   `mpSeed` so ALL players in the room receive the exact same deck in the exact same order.
 * - Otherwise (solo), uses the persistent zero-repeat shoe.
 */
export function pickFreshDeck<T>(gameKey: string, pool: readonly T[], count: number, mpSeed?: number): T[] {
  const n = pool.length;
  if (n === 0) return [];
  const target = Math.min(count, n);

  if (typeof mpSeed === 'number') {
    const combinedSeed = (mpSeed ^ hashString(gameKey)) >>> 0;
    return shuffleArray(pool, combinedSeed).slice(0, target);
  }

  const shoe = getShoe(gameKey, n);
  let remaining = [...shoe.remaining];
  const chosen: number[] = [];

  while (chosen.length < target) {
    if (remaining.length === 0) {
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

export function shuffleQuizOptions(
  options: readonly string[],
  correctIndex: number,
  seed?: number
): {
  options: string[];
  answerIndex: number;
} {
  const tagged = options.map((text, idx) => ({ text, isCorrect: idx === correctIndex }));
  const shuffled = shuffleArray(tagged, seed);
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
