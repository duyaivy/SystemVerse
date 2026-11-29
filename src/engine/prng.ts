import type { LatencyDistribution, SeededRandomSource } from "./types";

function hashSeed(seed: number | string): number {
  if (typeof seed === "number") {
    if (!Number.isFinite(seed)) {
      throw new Error("Simulation seed must be a finite number.");
    }
    const intSeed = Math.trunc(seed) >>> 0;
    return intSeed === 0 ? 0x9e3779b9 : intSeed;
  }

  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const unsigned = hash >>> 0;
  return unsigned === 0 ? 0x9e3779b9 : unsigned;
}

/**
 * Deterministic Mulberry32 PRNG.
 * Produces identical sequences given identical numeric or string seeds.
 */
export class SeededPRNG implements SeededRandomSource {
  private readonly initialSeed: number | string;
  private state: number;

  constructor(seed: number | string) {
    this.initialSeed = seed;
    this.state = hashSeed(seed);
  }

  public get seed(): number | string {
    return this.initialSeed;
  }

  public reset(): void {
    this.state = hashSeed(this.initialSeed);
  }

  /**
   * Returns a deterministic pseudo-random float in [0, 1).
   */
  public nextFloat(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let z = this.state;
    z = Math.imul(z ^ (z >>> 15), z | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  }

  public nextInt(minInclusive: number, maxInclusive: number): number {
    if (maxInclusive < minInclusive) {
      throw new Error(`Invalid nextInt bounds: [${minInclusive}, ${maxInclusive}]`);
    }
    const span = maxInclusive - minInclusive + 1;
    return minInclusive + Math.floor(this.nextFloat() * span);
  }

  public nextRange(min: number, max: number): number {
    if (max < min) {
      throw new Error(`Invalid nextRange bounds: [${min}, ${max}]`);
    }
    return min + this.nextFloat() * (max - min);
  }

  public chance(probability: number): boolean {
    if (probability <= 0) return false;
    if (probability >= 1) return true;
    return this.nextFloat() < probability;
  }

  public exponential(mean: number): number {
    if (mean <= 0) return 0;
    const u = Math.max(1e-12, 1 - this.nextFloat());
    return -mean * Math.log(u);
  }

  public normal(mean: number, stdDev: number): number {
    if (stdDev <= 0) return mean;
    const u1 = Math.max(1e-12, this.nextFloat());
    const u2 = this.nextFloat();
    const z0 = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    return mean + z0 * stdDev;
  }

  public logNormal(median: number, sigma: number): number {
    if (median <= 0) return 0;
    if (sigma <= 0) return median;
    const mu = Math.log(median);
    const z = this.normal(0, 1);
    return Math.exp(mu + sigma * z);
  }

  public sampleLatency(dist: LatencyDistribution): number {
    switch (dist.kind) {
      case "constant":
        return Math.max(0, dist.valueMs);
      case "uniform":
        return Math.max(0, this.nextRange(dist.minMs, dist.maxMs));
      case "normal": {
        const raw = this.normal(dist.meanMs, dist.stdDevMs);
        const min = dist.minMs ?? 0;
        const max = dist.maxMs ?? Number.POSITIVE_INFINITY;
        return Math.min(max, Math.max(min, raw));
      }
      case "lognormal": {
        const raw = this.logNormal(dist.medianMs, dist.sigma);
        const max = dist.maxMs ?? Number.POSITIVE_INFINITY;
        return Math.min(max, Math.max(0, raw));
      }
      case "exponential": {
        const raw = this.exponential(dist.meanMs);
        const max = dist.maxMs ?? Number.POSITIVE_INFINITY;
        return Math.min(max, Math.max(0, raw));
      }
    }
  }
}
