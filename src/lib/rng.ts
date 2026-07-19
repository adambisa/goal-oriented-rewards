/**
 * Deterministic PRNG utilities. Every random value in a card — stain shape,
 * droplet placement, streak angles — flows from a single numeric seed via
 * this generator, so (seed, text, mode) fully determines the rendered card.
 */

export type RNG = () => number

/**
 * mulberry32: small, fast, good-enough-for-graphics PRNG.
 * Returns a function producing floats in [0, 1).
 */
export function mulberry32(seed: number): RNG {
  let a = seed >>> 0
  return function (): number {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Random float in [min, max). */
export function range(rng: RNG, min: number, max: number): number {
  return min + rng() * (max - min)
}

/** Random integer in [min, max] (inclusive both ends). */
export function intRange(rng: RNG, min: number, max: number): number {
  return Math.floor(range(rng, min, max + 1))
}

/** Pick a random element from an array. */
export function pick<T>(rng: RNG, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)]
}

/** True with the given probability (0..1). */
export function chance(rng: RNG, probability: number): boolean {
  return rng() < probability
}

/** Generate a fresh random seed suitable for display/editing (6 digits). */
export function randomSeed(): number {
  return Math.floor(Math.random() * 900000) + 100000
}
