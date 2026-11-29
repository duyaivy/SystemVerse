import type { SeededRandomSource } from "@/engine/types";

export interface DnsSimulationOptions {
  readonly domain: string;
  readonly cacheHitAtRecursive: boolean;
  readonly recursiveRttMs: number;
  readonly rootRttMs: number;
  readonly tldRttMs: number;
  readonly authRttMs: number;
  readonly ttlSeconds: number;
  readonly simulateUdpDrop?: boolean;
}

export interface DnsHopStep {
  readonly step: number;
  readonly from: string;
  readonly to: string;
  readonly action: string;
  readonly durationMs: number;
  readonly cumulativeMs: number;
  readonly cacheStatus: "hit" | "miss" | "referral" | "answer" | "retry";
  readonly detail: string;
}

export interface DnsLookupResult {
  readonly domain: string;
  readonly resolvedIp: string;
  readonly totalMs: number;
  readonly hops: ReadonlyArray<DnsHopStep>;
  readonly cacheHit: boolean;
  readonly ttlSeconds: number;
}

/**
 * Pure deterministic model of recursive vs iterative DNS resolution.
 * Never issues real DNS or UDP lookups.
 */
export function simulateDnsResolution(
  options: DnsSimulationOptions,
  prng?: SeededRandomSource,
): DnsLookupResult {
  const hops: DnsHopStep[] = [];
  let cumulativeMs = 0;

  const jitter = (base: number): number => {
    if (!prng) return Math.round(base);
    return Math.max(1, Math.round(base + prng.nextRange(-2, 3)));
  };

  const parts = options.domain.split(".").filter(Boolean);
  const tld = parts[parts.length - 1] ?? "com";
  const resolvedIp = "93.184.216.34";

  // Step 1: Client -> Recursive Resolver
  const d1 = jitter(options.recursiveRttMs);
  cumulativeMs += d1;

  if (options.cacheHitAtRecursive) {
    hops.push({
      step: 1,
      from: "Client Stub Resolver",
      to: "Recursive Resolver (Cache)",
      action: `A? ${options.domain} -> CACHED HIT`,
      durationMs: d1,
      cumulativeMs,
      cacheStatus: "hit",
      detail: `Recursive resolver returns ${resolvedIp} immediately from hot cache (remaining TTL ${options.ttlSeconds}s).`,
    });

    return {
      domain: options.domain,
      resolvedIp,
      totalMs: cumulativeMs,
      hops,
      cacheHit: true,
      ttlSeconds: options.ttlSeconds,
    };
  }

  hops.push({
    step: 1,
    from: "Client Stub Resolver",
    to: "Recursive Resolver",
    action: `A? ${options.domain} (Cache Miss)`,
    durationMs: d1,
    cumulativeMs,
    cacheStatus: "miss",
    detail: "Entry missing or TTL expired; recursive resolver begins iterative resolution.",
  });

  // Step 2: Recursive -> Root Nameserver
  const dRoot = jitter(options.rootRttMs);
  cumulativeMs += dRoot;
  hops.push({
    step: 2,
    from: "Recursive Resolver",
    to: "Root Nameserver (.)",
    action: `Iterative Query -> Referral to .${tld} TLD`,
    durationMs: dRoot,
    cumulativeMs,
    cacheStatus: "referral",
    detail: `Root nameserver delegates authority for .${tld} to top-level domain nameservers.`,
  });

  // Optional UDP packet loss + retry demonstration
  if (options.simulateUdpDrop) {
    const timeoutMs = 45;
    cumulativeMs += timeoutMs;
    hops.push({
      step: 3,
      from: "Recursive Resolver",
      to: `.${tld} TLD Nameserver`,
      action: "UDP Query Timeout -> Retransmit",
      durationMs: timeoutMs,
      cumulativeMs,
      cacheStatus: "retry",
      detail: "Stateless UDP query dropped in transit; resolver retries after backoff timer.",
    });
  }

  // Step 3 (or 4): Recursive -> TLD Nameserver
  const dTld = jitter(options.tldRttMs);
  cumulativeMs += dTld;
  hops.push({
    step: hops.length + 1,
    from: "Recursive Resolver",
    to: `.${tld} TLD Nameserver`,
    action: `Referral to authoritative NS for ${options.domain}`,
    durationMs: dTld,
    cumulativeMs,
    cacheStatus: "referral",
    detail: `TLD nameserver responds with NS glue records pointing to authoritative servers.`,
  });

  // Step 4: Recursive -> Authoritative Nameserver
  const dAuth = jitter(options.authRttMs);
  cumulativeMs += dAuth;
  hops.push({
    step: hops.length + 1,
    from: "Recursive Resolver",
    to: "Authoritative Nameserver",
    action: `Authoritative A Record: ${resolvedIp} (TTL ${options.ttlSeconds}s)`,
    durationMs: dAuth,
    cumulativeMs,
    cacheStatus: "answer",
    detail: "Recursive resolver caches record for TTL duration and returns IP to stub resolver.",
  });

  return {
    domain: options.domain,
    resolvedIp,
    totalMs: cumulativeMs,
    hops,
    cacheHit: false,
    ttlSeconds: options.ttlSeconds,
  };
}
