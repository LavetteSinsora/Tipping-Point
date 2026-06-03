/**
 * Deterministic seeded RNG (mulberry32-style).
 *
 * Design law (spec §12): the entire balance path is deterministic. NO use of
 * Math.random anywhere in the engine — every random draw threads an immutable
 * `RNGState` through these pure helpers, returning the next state alongside the
 * value. Same seed + same call sequence → identical results, always.
 */
import type { RNGState } from './types';

/**
 * Advance a 32-bit seed one step using the mulberry32 mixing function and
 * return a float in [0, 1) plus the next RNGState. Pure.
 */
export function nextFloat(rng: RNGState): { value: number; rng: RNGState } {
  // Force the seed into an unsigned 32-bit integer space, then mix.
  let a = (rng.seed + 0x6d2b79f5) | 0;
  let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  // The advanced seed becomes the new state (kept in 32-bit space).
  return { value, rng: { seed: a >>> 0 } };
}

/** Integer in [0, n). Returns 0 (and an advanced rng) when n <= 0. */
export function nextInt(rng: RNGState, n: number): { value: number; rng: RNGState } {
  const { value, rng: next } = nextFloat(rng);
  if (n <= 0) return { value: 0, rng: next };
  return { value: Math.floor(value * n), rng: next };
}

/**
 * Pick a uniformly-random element from an array. Returns `undefined` for an
 * empty array (callers MUST handle this — content arrays may be stubs).
 */
export function pick<T>(
  rng: RNGState,
  array: readonly T[],
): { value: T | undefined; rng: RNGState } {
  if (array.length === 0) {
    // Still advance the stream so a later non-empty array stays deterministic.
    const { rng: next } = nextFloat(rng);
    return { value: undefined, rng: next };
  }
  const { value: idx, rng: next } = nextInt(rng, array.length);
  return { value: array[idx], rng: next };
}

/** True with probability p (clamped to [0,1]). */
export function chance(rng: RNGState, p: number): { value: boolean; rng: RNGState } {
  const { value, rng: next } = nextFloat(rng);
  const prob = p < 0 ? 0 : p > 1 ? 1 : p;
  return { value: value < prob, rng: next };
}
