import { describe, expect, it } from "vitest";
import {
  ConsistentHashRing,
  DeterministicCacheStore,
  SimulationEngine,
  decomposeNetworkDelay,
  estimateIndexLookupCost,
  evaluateIsolationAnomaly,
  simulateConnectionHandshake,
  simulateDnsResolution,
} from "@/engine";

describe("Phase 04 Pure Engine Extensions", () => {
  it("ConsistentHashRing deterministically routes keys and minimizes movement on node add/remove", () => {
    const keys = Array.from({ length: 400 }, (_, i) => `user:${i}`);
    const ring = new ConsistentHashRing(32, ["cache-1", "cache-2", "cache-3"]);

    const firstPass = keys.map((k) => ring.getNodeForKey(k));
    const ringReloaded = new ConsistentHashRing(32, ["cache-3", "cache-1", "cache-2"]);
    const secondPass = keys.map((k) => ringReloaded.getNodeForKey(k));
    expect(secondPass).toEqual(firstPass);

    const redistribution = ConsistentHashRing.compareRedistribution(
      ["cache-1", "cache-2", "cache-3"],
      ["cache-1", "cache-2", "cache-3", "cache-4"],
      keys,
      32,
    );
    // Theoretical optimal is ~25% (1/4); ring movement should stay well below modulo-hash ~75%
    expect(redistribution.movedFraction).toBeGreaterThan(0.1);
    expect(redistribution.movedFraction).toBeLessThan(0.4);
  });

  it("DeterministicCacheStore enforces LRU vs LFU eviction, TTL expiry, and write-back crash loss", () => {
    const lru = new DeterministicCacheStore({
      capacity: 2,
      ttlMs: 1000,
      evictionPolicy: "lru",
      writePolicy: "cache_aside",
    });
    lru.put("a", 0);
    lru.put("b", 10);
    // Access "a" twice so "b" is least-recently-used
    expect(lru.get("a", 20).hit).toBe(true);
    expect(lru.put("c", 30).evictedKey).toBe("b");
    expect(lru.get("b", 40).hit).toBe(false);
    // After TTL=1000 expires at t=1030, "a" & "c" expire
    expect(lru.get("a", 1200).expired).toBe(true);
    expect(lru.get("c", 1200).expired).toBe(true);

    const lfu = new DeterministicCacheStore({
      capacity: 2,
      ttlMs: 5000,
      evictionPolicy: "lfu",
    });
    lfu.put("hot", 0);
    lfu.get("hot", 10);
    lfu.get("hot", 20);
    lfu.put("warm", 30);
    // Inserting "new" evicts "warm" (freq 1) instead of "hot" (freq 3) even though "warm" is more recent
    expect(lfu.put("new", 40).evictedKey).toBe("warm");

    const writeBack = new DeterministicCacheStore({
      capacity: 4,
      writePolicy: "write_back",
    });
    writeBack.write("dirty-1", 10);
    writeBack.write("dirty-2", 20);
    expect(writeBack.getStats().dirtyEntries).toBe(2);
    const lost = writeBack.crash();
    expect(lost).toBe(2);
    expect(writeBack.getStats().dataLossEvents).toBe(2);
  });

  it("DeterministicCacheStore singleflight coalesces concurrent misses & penetration filter caches null sentinels", () => {
    const cache = new DeterministicCacheStore({
      capacity: 8,
      singleflightEnabled: true,
      penetrationFilterEnabled: true,
    });
    cache.registerNonexistentKey("ghost-id");

    const leader = cache.get("hot-key", 100);
    const follower = cache.get("hot-key", 105);
    expect(leader.hit).toBe(false);
    expect(leader.coalescedWaiter).toBe(false);
    expect(follower.hit).toBe(false);
    expect(follower.coalescedWaiter).toBe(true);

    const missProbe = cache.get("ghost-id", 110);
    expect(missProbe.penetrationBlocked).toBe(true);
    expect(cache.getStats().coalesced).toBe(1);
    expect(cache.getStats().penetrationBlocked).toBe(1);
  });

  it("SimulationEngine integrates DeterministicCacheStore & ReplicaStats cleanly", () => {
    const engine = new SimulationEngine({
      seed: 99,
      topology: {
        nodes: [
          {
            id: "c1",
            kind: "client",
            label: "Client",
            arrivalPattern: { kind: "constant", rps: 100 },
          },
          {
            id: "cache1",
            kind: "cache",
            label: "Redis",
            hitRate: 0.5,
            hitLatency: { kind: "constant", valueMs: 2 },
            missLatency: { kind: "constant", valueMs: 3 },
            missTargetNodeId: "db1",
            capacity: 12,
            ttlMs: 800,
            evictionPolicy: "lru",
            keySpaceSize: 20,
          },
          {
            id: "db1",
            kind: "database",
            label: "Replica",
            maxConcurrency: 4,
            maxQueueDepth: 20,
            processingLatency: { kind: "constant", valueMs: 10 },
            replicaLagMs: 300,
            isTerminal: true,
          },
        ],
        connections: [
          { id: "e1", sourceId: "c1", targetId: "cache1", baseLatencyMs: 2 },
          { id: "e2", sourceId: "cache1", targetId: "db1", baseLatencyMs: 3 },
        ],
      },
    });

    const snap = engine.step(2000);
    const cacheSnap = snap.nodes["cache1"];
    const dbSnap = snap.nodes["db1"];
    expect(cacheSnap?.cacheStats).toBeDefined();
    expect((cacheSnap?.cacheStats?.hits ?? 0) + (cacheSnap?.cacheStats?.misses ?? 0)).toBeGreaterThan(20);
    expect(dbSnap?.replicaStats).toBeDefined();
    expect(dbSnap?.replicaStats?.replicaLagMs).toBe(300);
  });

  it("DNS resolution, network delay decomposition, connection handshake, and DB models execute deterministically", () => {
    const dnsMiss = simulateDnsResolution({
      domain: "api.systemverse.dev",
      cacheHitAtRecursive: false,
      recursiveRttMs: 8,
      rootRttMs: 24,
      tldRttMs: 22,
      authRttMs: 30,
      ttlSeconds: 300,
    });
    expect(dnsMiss.cacheHit).toBe(false);
    expect(dnsMiss.hops).toHaveLength(4);
    expect(dnsMiss.totalMs).toBe(84);

    const delay = decomposeNetworkDelay({
      distanceKm: 4000,
      bandwidthMbps: 100,
      payloadBytes: 125_000,
      queueDelayMs: 5,
      processingDelayMs: 2,
    });
    expect(delay.propagationMs).toBe(20);
    expect(delay.transmissionMs).toBe(10);
    expect(delay.totalOneWayMs).toBe(37);

    const tls13 = simulateConnectionHandshake({ protocol: "tls13", rttMs: 40 });
    const tls12 = simulateConnectionHandshake({ protocol: "tls12", rttMs: 40 });
    expect(tls13.handshakeRtts).toBeLessThan(tls12.handshakeRtts);

    const hashRange = estimateIndexLookupCost({
      rowCount: 1_000_000,
      queryType: "range",
      strategy: "hash",
    });
    const btreeRange = estimateIndexLookupCost({
      rowCount: 1_000_000,
      queryType: "range",
      strategy: "btree",
    });
    expect(hashRange.indexSupported).toBe(false);
    expect(btreeRange.indexSupported).toBe(true);
    expect(btreeRange.pagesScanned).toBeLessThan(hashRange.pagesScanned);

    expect(evaluateIsolationAnomaly("read_uncommitted", "dirty_read").anomalyOccurs).toBe(true);
    expect(evaluateIsolationAnomaly("read_committed", "dirty_read").anomalyOccurs).toBe(false);
    expect(evaluateIsolationAnomaly("read_committed", "non_repeatable_read").anomalyOccurs).toBe(true);
    expect(evaluateIsolationAnomaly("repeatable_read", "non_repeatable_read").anomalyOccurs).toBe(false);
  });
});
