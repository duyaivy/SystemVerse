/**
 * Deterministic option shuffling utilities for quiz, diagnostic, and interview UIs.
 *
 * Uses FNV-1a string hashing + Mulberry32 PRNG keyed on a stable seed string
 * (such as `lessonId:questionId`) so SSR and client renders produce the exact
 * same permutation without relying on `Math.random()`.
 */

function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Returns a new deterministically shuffled shallow copy of `options`.
 * The input array is never mutated, and option `id` values are preserved.
 */
export function shuffleOptionsDeterministically<T>(
  options: readonly T[],
  seedKey: string,
): T[] {
  const copy = [...options];
  if (copy.length <= 1) {
    return copy;
  }

  const nextRandom = mulberry32(fnv1a32(seedKey));
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRandom() * (i + 1));
    const current = copy[i];
    const swap = copy[j];
    if (current !== undefined && swap !== undefined) {
      copy[i] = swap;
      copy[j] = current;
    }
  }
  return copy;
}

export interface OptionPositionStats {
  readonly total: number;
  readonly indexCounts: Readonly<Record<number, number>>;
}

/**
 * Computes how often the correct option ID lands at each display index
 * after deterministic shuffling across a suite of questions.
 */
export function getCorrectOptionDistributionStats<
  T extends { readonly id: string },
>(
  items: ReadonlyArray<{
    readonly seedKey: string;
    readonly correctOptionId: string;
    readonly options: readonly T[];
  }>,
): OptionPositionStats {
  const indexCounts: Record<number, number> = {};
  for (const item of items) {
    const shuffled = shuffleOptionsDeterministically(item.options, item.seedKey);
    const idx = shuffled.findIndex((o) => o.id === item.correctOptionId);
    if (idx >= 0) {
      indexCounts[idx] = (indexCounts[idx] ?? 0) + 1;
    }
  }
  return {
    total: items.length,
    indexCounts,
  };
}
