import { describe, expect, it } from "vitest";
import {
  AccessControlPolicyModel,
  BloomFilterModel,
  CanaryFeatureFlagModel,
  CdnEdgeCacheModel,
  ContainerArchitectureModel,
  DeploymentStrategyModel,
  DisasterRecoveryModel,
  DistributedLockFencingModel,
  DistributedTracingModel,
  FailureDetectorModel,
  InvertedIndexSearchModel,
  JwtAuthModel,
  KubernetesClusterModel,
  LatencyHistogramModel,
  LeaderElectionModel,
  LsmTreeStorageModel,
  MultiRegionArchitectureModel,
  MultiTenancyIsolationModel,
  OAuthOidcFlowModel,
  ObjectStorageModel,
  ObservabilityPillarsModel,
  RaftConsensusModel,
  RealtimeStreamingModel,
  SessionAuthModel,
  SloErrorBudgetModel,
  TokenLifecycleModel,
  VectorClockClusterModel,
  WebCrawlerModel,
  WebSecurityThreatModel,
  WriteAheadLogModel,
  ZeroTrustMtlsModel,
  compareVectorClocks,
} from "@/engine";

describe("Phase 06 Batch 01: Distributed Coordination & Causality Models", () => {
  it("LeaderElectionModel demonstrates Bully split-brain on 2|3 partition and Quorum-Term safety", () => {
    const model = new LeaderElectionModel(6501);
    expect(model.getSnapshot().isFullConsensus).toBe(false);
    expect(model.getSnapshot().activeLeaderIds).toEqual(["node-5"]);

    // Inject 2|3 partition under Bully -> two concurrent leaders (split-brain)
    model.setPartitionMode("split_2_3");
    const bullySplit = model.getSnapshot();
    expect(bullySplit.splitBrainDetected).toBe(true);
    expect(bullySplit.activeLeaderIds).toHaveLength(2);

    // Switch to Quorum-Term -> only majority side keeps a leader
    model.setAlgorithmMode("quorum_term");
    const quorumSplit = model.getSnapshot();
    expect(quorumSplit.splitBrainDetected).toBe(false);
    expect(quorumSplit.activeLeaderIds).toHaveLength(1);
    expect(["node-3", "node-4", "node-5"]).toContain(quorumSplit.activeLeaderIds[0]);
  });

  it("RaftConsensusModel deterministically elects a majority leader and enforces current-term commit safety", () => {
    const a = new RaftConsensusModel(6601);
    const b = new RaftConsensusModel(6601);

    a.stepMs(400);
    b.stepMs(400);

    // Determinism across identical seeds
    expect(a.getSnapshot().leaderId).toBe(b.getSnapshot().leaderId);
    expect(a.getSnapshot().leaderId).not.toBeNull();
    expect(a.getSnapshot().highestTerm).toBeGreaterThanOrEqual(2);

    // Commit 2 entries
    expect(a.submitClientCommand("SET k=1")).toBe(true);
    expect(a.submitClientCommand("SET k=2")).toBe(true);
    expect(a.getSnapshot().highestCommitIndex).toBe(2);

    // Partition 3|2 -> majority keeps committing while minority stalls
    a.togglePartition();
    expect(a.submitClientCommand("SET k=3")).toBe(true);
    expect(a.getSnapshot().highestCommitIndex).toBe(3);

    const minorityNode = a.getSnapshot().nodes.find((n) => n.id === "raft-5");
    expect(minorityNode?.commitIndex).toBe(2);

    // Heal partition -> minority catches up
    a.togglePartition();
    a.stepMs(100);
    expect(a.getSnapshot().nodes.find((n) => n.id === "raft-5")?.commitIndex).toBe(3);
  });

  it("FailureDetectorModel separates transient SUSPECTED GC pause from CONFIRMED_DEAD crash", () => {
    const fd = new FailureDetectorModel(6701);
    fd.configure({ suspicionThresholdMs: 250, confirmDeadTimeoutMs: 650 });

    fd.stepMs(200);
    expect(fd.getSnapshot().state).toBe("ALIVE");

    // 350 ms GC pause triggers SUSPECTED (>250ms) but recovers to ALIVE (<650ms)
    fd.injectGcPause(350);
    fd.stepMs(300);
    expect(fd.getSnapshot().state).toBe("SUSPECTED");
    fd.stepMs(200);
    expect(fd.getSnapshot().state).toBe("ALIVE");
    expect(fd.getSnapshot().falseConfirmations).toBe(0);

    // Permanent crash escalates to CONFIRMED_DEAD
    fd.toggleCrash();
    fd.stepMs(800);
    expect(fd.getSnapshot().state).toBe("CONFIRMED_DEAD");
    expect(fd.getSnapshot().trueCrashDetections).toBe(1);
  });

  it("VectorClockClusterModel tracks causal order (happens-before) and concurrent conflicts", () => {
    const vc = new VectorClockClusterModel();
    const e1 = vc.recordLocalEvent("A", "init");
    const msg = vc.sendMessage("A", "B", "sync");
    const e2 = vc.deliverMessage(msg.id);
    expect(e2).not.toBeNull();

    // e1 -> e2 causally
    expect(compareVectorClocks(e1.vector, e2!.vector)).toBe("happens_before");
    expect(compareVectorClocks(e2!.vector, e1.vector)).toBe("happens_after");

    // Independent writes on A and B become concurrent
    const aWrite = vc.recordLocalEvent("A", "offline-a");
    const bWrite = vc.recordLocalEvent("B", "offline-b");
    expect(compareVectorClocks(aWrite.vector, bWrite.vector)).toBe("concurrent");
    expect(vc.getSnapshot().concurrentPairsCount).toBeGreaterThanOrEqual(1);
  });
});

describe("Phase 06 Batch 02: Distributed Locks & Storage Engine Models", () => {
  it("DistributedLockFencingModel demonstrates GC lease expiry, stale write corruption when unfenced, and protection when fenced", () => {
    const fenced = new DistributedLockFencingModel();
    expect(fenced.acquireLock("client-a")).toBe(true);
    fenced.pauseClientAInGc();
    expect(fenced.acquireLock("client-b")).toBe(true);
    expect(fenced.writeToStorage("client-b")).toBe(true);
    expect(fenced.writeToStorage("client-a")).toBe(false);
    expect(fenced.getSnapshot().blockedStaleWrites).toBe(1);
    expect(fenced.getSnapshot().corruptionCount).toBe(0);

    const unfenced = new DistributedLockFencingModel();
    unfenced.setFencingEnabled(false);
    unfenced.acquireLock("client-a");
    unfenced.pauseClientAInGc();
    unfenced.acquireLock("client-b");
    unfenced.writeToStorage("client-b");
    expect(unfenced.writeToStorage("client-a")).toBe(true);
    expect(unfenced.getSnapshot().corruptionCount).toBe(1);
  });

  it("BloomFilterModel preserves zero false negatives and reduces false positives when m increases", () => {
    const bf = new BloomFilterModel(16, 3);
    const keys = ["alpha", "beta", "gamma", "delta", "epsilon", "zeta"];
    keys.forEach((k) => bf.insert(k));
    for (const k of keys) {
      const res = bf.query(k);
      expect(res.probablyPresent).toBe(true);
      expect(res.classification).toBe("true_positive");
    }
    const smallFp = bf.getSnapshot().theoreticalFalsePositiveRate;
    bf.reconfigure(64, 3);
    expect(bf.getSnapshot().theoreticalFalsePositiveRate).toBeLessThan(smallFp);
  });

  it("LsmTreeStorageModel flushes MemTables to L0 SSTables, honors tombstones, and compacts with write amplification > 1", () => {
    const lsm = new LsmTreeStorageModel();
    ["k1", "k2", "k3", "k4"].forEach((k) => lsm.put(k, "v1"));
    ["k1", "k2", "k3", "k4"].forEach((k) => lsm.put(k, "v2"));
    expect(lsm.getSnapshot().sstables.length).toBeGreaterThanOrEqual(2);

    lsm.put("k2", "", true); // tombstone
    expect(lsm.get("k2")).toContain("Tombstone");

    expect(lsm.runCompaction()).toBe(true);
    const snap = lsm.getSnapshot();
    expect(snap.compactionRuns).toBe(1);
    expect(snap.writeAmplification).toBeGreaterThan(1);
    expect(snap.sstables.some((t) => t.level === 1)).toBe(true);
  });

  it("WriteAheadLogModel recovers fsynced committed writes after power loss and loses un-fsynced commits", () => {
    const wal = new WriteAheadLogModel();
    wal.setFsyncOnCommit(true);
    wal.executeWrite("page:acct-1", "$500", true);
    wal.executeWrite("page:acct-2", "$999", false);
    wal.simulatePowerLossCrash();
    wal.recoverFromWal();
    expect(wal.getSnapshot().diskDataPages["page:acct-1"]).toBe("$500");
    expect(wal.getSnapshot().diskDataPages["page:acct-2"]).toBe("$200");
    expect(wal.getSnapshot().lostCommittedCount).toBe(0);

    const unsafeWal = new WriteAheadLogModel();
    unsafeWal.setFsyncOnCommit(false);
    unsafeWal.executeWrite("page:acct-1", "$777", true);
    unsafeWal.simulatePowerLossCrash();
    unsafeWal.recoverFromWal();
    expect(unsafeWal.getSnapshot().lostCommittedCount).toBe(1);
    expect(unsafeWal.getSnapshot().diskDataPages["page:acct-1"]).toBe("$100");
  });
});

describe("Phase 06 Batch 03: Authentication & Token Protocol Models", () => {
  it("SessionAuthModel handles Redis multi-node sharing and instant server-side revocation", () => {
    const local = new SessionAuthModel();
    local.setStoreMode("in_memory_single");
    local.login("alice", "engineer");
    expect(local.sendAuthenticatedRequest("api-2")).toBe(false);

    local.setStoreMode("shared_redis");
    expect(local.sendAuthenticatedRequest("api-2")).toBe(true);
    local.revokeCurrentSession();
    expect(local.sendAuthenticatedRequest("api-1")).toBe(false);
  });

  it("JwtAuthModel rejects tampered signatures, alg:none, audience mismatches, and expiration", () => {
    const jwt = new JwtAuthModel();
    expect(jwt.verifyOnResourceApi().valid).toBe(true);
    expect(jwt.verifyOnResourceApi().isEncrypted).toBe(false);

    jwt.tamperPayloadRoleToAdmin();
    expect(jwt.verifyOnResourceApi().valid).toBe(false);

    jwt.reset();
    jwt.setAlgorithm("none");
    expect(jwt.verifyOnResourceApi().valid).toBe(false);

    jwt.reset();
    jwt.setAudienceClaim("billing.other.dev");
    expect(jwt.verifyOnResourceApi().valid).toBe(false);

    jwt.reset();
    jwt.advanceClockSec(350);
    expect(jwt.verifyOnResourceApi().valid).toBe(false);
  });

  it("TokenLifecycleModel detects refresh token reuse and revokes the token family", () => {
    const tokens = new TokenLifecycleModel();
    tokens.copyRefreshTokenAsAttacker();
    expect(tokens.refreshWithToken("rt-1", "client")).toBe(true);
    expect(tokens.refreshWithToken("rt-1", "attacker")).toBe(false);
    expect(tokens.getSnapshot().familyRevoked).toBe(true);
  });

  it("OAuthOidcFlowModel separates OAuth2 access_token from OIDC id_token and enforces PKCE", () => {
    const flow = new OAuthOidcFlowModel();
    flow.setConfig({ mode: "oauth2_only", pkceEnabled: true });
    for (let i = 0; i < 4; i += 1) flow.stepForward();
    expect(flow.getSnapshot().hasAccessToken).toBe(true);
    expect(flow.getSnapshot().hasIdToken).toBe(false);

    flow.setConfig({ mode: "oidc_with_oauth2", pkceEnabled: true });
    for (let i = 0; i < 4; i += 1) flow.stepForward();
    expect(flow.getSnapshot().hasIdToken).toBe(true);
    expect(flow.testInterceptedCodeAttack()).toBe(true);
  });
});

describe("Phase 06 Batch 04: Authorization & Security Architecture Models", () => {
  it("AccessControlPolicyModel exposes RBAC vs ABAC divergence and contextual checks", () => {
    const policy = new AccessControlPolicyModel();
    const div = policy.evaluate();
    expect(div.rbacAllowed).toBe(true);
    expect(div.abacAllowed).toBe(false);
    expect(div.divergenceDetected).toBe(true);

    policy.setContext({
      subjectDept: "finance",
      subjectClearance: 2,
      mfaVerified: true,
    });
    const ok = policy.evaluate();
    expect(ok.rbacAllowed).toBe(true);
    expect(ok.abacAllowed).toBe(true);
  });

  it("WebSecurityThreatModel proves CORS curl bypass, CSRF defense, and XSS mitigation", () => {
    const web = new WebSecurityThreatModel();
    expect(web.simulateCorsRequest("curl_cli").allowed).toBe(true);
    web.setConfig({ apiHasAuthCheck: true });
    expect(web.simulateCorsRequest("curl_cli").allowed).toBe(false);

    expect(web.simulateCsrfAttack().blocked).toBe(false);
    web.setConfig({ sameSitePolicy: "Lax" });
    expect(web.simulateCsrfAttack().blocked).toBe(true);

    expect(web.simulateXssInjection().scriptExecuted).toBe(true);
    web.setConfig({ xssOutputEscaped: true });
    expect(web.simulateXssInjection().scriptExecuted).toBe(false);
  });

  it("ZeroTrustMtlsModel blocks lateral movement and invalid client certificates", () => {
    const zt = new ZeroTrustMtlsModel();
    expect(zt.attemptServiceCall("compromised-analytics-pod")).toBe(true);
    expect(zt.getSnapshot().perimeterBreachObserved).toBe(true);

    zt.setConfig({ archMode: "zero_trust_mtls" });
    expect(zt.attemptServiceCall("compromised-analytics-pod")).toBe(false);
    expect(zt.getSnapshot().lastLateralBlocked).toBe(true);

    zt.setConfig({ clientCert: "expired" });
    expect(zt.attemptServiceCall("checkout-api")).toBe(false);

    zt.setConfig({ clientCert: "valid_checkout" });
    expect(zt.attemptServiceCall("checkout-api")).toBe(true);
  });
});

describe("Phase 06 Batch 05: Observability & Reliability Models", () => {
  it("ObservabilityPillarsModel tracks traceId correlation and cardinality explosion", () => {
    const obs = new ObservabilityPillarsModel();
    obs.simulateCheckoutBatch(false);
    expect(obs.getSnapshot().metricSeriesCount).toBe(1);
    expect(obs.getSnapshot().cardinalityExploded).toBe(false);

    obs.setConfig({ unboundedLabelMode: true });
    obs.simulateCheckoutBatch(false);
    obs.simulateCheckoutBatch(true);
    expect(obs.getSnapshot().cardinalityExploded).toBe(true);
    expect(obs.getSnapshot().errorCounter).toBeGreaterThanOrEqual(2);
  });

  it("DistributedTracingModel models W3C traceparent propagation and orphaned spans", () => {
    const tr = new DistributedTracingModel();
    expect(tr.getSnapshot().orphanSpanCount).toBe(0);
    tr.setConfig({ propagateContext: false });
    expect(tr.getSnapshot().orphanSpanCount).toBe(1);
    tr.setConfig({ propagateContext: true, injectDbSlowdown: true });
    expect(tr.getSnapshot().orphanSpanCount).toBe(0);
    expect(tr.getSnapshot().totalDurationMs).toBeGreaterThan(200);
  });

  it("SloErrorBudgetModel triggers SLO release freeze prior to SLA breach", () => {
    const slo = new SloErrorBudgetModel();
    slo.simulateTrafficWindow("minor_deploy_bug");
    slo.simulateTrafficWindow("minor_deploy_bug");
    const snap = slo.getSnapshot();
    expect(snap.releaseFrozen).toBe(true);
    expect(snap.slaBreached).toBe(false);

    slo.simulateTrafficWindow("major_outage");
    slo.simulateTrafficWindow("major_outage");
    expect(slo.getSnapshot().slaBreached).toBe(true);
  });

  it("LatencyHistogramModel computes deterministic percentiles from observations and shows fan-out amplification", () => {
    const h1 = new LatencyHistogramModel(8401);
    const h2 = new LatencyHistogramModel(8401);
    expect(h1.getSnapshot().p99Ms).toBe(h2.getSnapshot().p99Ms);

    const k1P99 = h1.getSnapshot().p99Ms;
    h1.configure({ fanOutCalls: 25, tailSpikeRate: 0.03 });
    const k25 = h1.getSnapshot();
    expect(k25.p99Ms).toBeGreaterThan(k1P99);
    expect(k25.p99Ms).toBeGreaterThan(k25.p50Ms);
    expect(k25.fanOutP99HitProbPct).toBeGreaterThan(50);
  });
});

describe("Phase 06 Batch 06: Containers & Deployment Models", () => {
  it("ContainerArchitectureModel shares image layers and isolates OOMKilled containers", () => {
    const docker = new ContainerArchitectureModel();
    const c1 = docker.startContainer(256);
    const c2 = docker.startContainer(256);
    expect(docker.getSnapshot().totalHostImageStorageMb).toBe(88);

    docker.allocateMemorySpike(c1.id, 220);
    const snap = docker.getSnapshot();
    expect(snap.oomKilledCount).toBe(1);
    expect(snap.runningCount).toBe(1);
    expect(snap.containers.find((c) => c.id === c2.id)?.status).toBe("running");
  });

  it("KubernetesClusterModel keeps data plane serving on control-plane outage and reconciles on recovery", () => {
    const k8s = new KubernetesClusterModel();
    k8s.toggleControlPlane();
    expect(k8s.getSnapshot().dataPlaneServing).toBe(true);
    k8s.setDesiredReplicas(4);
    expect(k8s.getSnapshot().runningPods).toBe(3);

    k8s.toggleControlPlane();
    expect(k8s.getSnapshot().runningPods).toBe(4);
  });

  it("DeploymentStrategyModel compares Rolling mixed versions against Blue-Green gated cutover", () => {
    const dep = new DeploymentStrategyModel();
    dep.advanceRollout();
    expect(dep.getSnapshot().mixedVersionsLive).toBe(true);

    dep.setStrategy("blue_green");
    dep.setInjectV2Bug(true);
    dep.advanceRollout();
    dep.advanceRollout();
    dep.advanceRollout();
    expect(dep.getSnapshot().v2TrafficPct).toBe(0);

    dep.setInjectV2Bug(false);
    expect(dep.getSnapshot().v2TrafficPct).toBe(100);
  });

  it("CanaryFeatureFlagModel auto-rolls back failing canaries independently of runtime feature flags", () => {
    const cf = new CanaryFeatureFlagModel();
    cf.setCanaryShift(5);
    cf.setCanaryBug(true);
    expect(cf.getSnapshot().autoRollbackTriggered).toBe(true);
    expect(cf.getSnapshot().canaryTrafficPct).toBe(0);

    cf.configureFeatureFlag({ enabled: true, betaOnly: true });
    expect(cf.getSnapshot().flagEnabled).toBe(true);
  });
});

describe("Phase 06 Batch 07: Large-Scale Data Delivery & Indexing Models", () => {
  it("CdnEdgeCacheModel tracks cache hits, misses, TTL expiration, purge, and Origin Shield collapse", () => {
    const cdn = new CdnEdgeCacheModel();
    expect(cdn.requestAsset("us-east", "/hero.webp").outcome).toBe("MISS");
    expect(cdn.requestAsset("us-east", "/hero.webp").outcome).toBe("HIT");
    expect(cdn.getSnapshot().originRequests).toBe(1);

    cdn.setConfig({ ttlSec: 20 });
    cdn.purgeAsset("/hero.webp");
    cdn.setConfig({ originShieldEnabled: true });
    expect(cdn.requestAsset("us-east", "/hero.webp").outcome).toBe("MISS");
    expect(cdn.requestAsset("eu-west", "/hero.webp").outcome).toBe("SHIELD_HIT");
    expect(cdn.getSnapshot().shieldHits).toBe(1);

    cdn.advanceTimeSec(65);
    expect(cdn.requestAsset("us-east", "/hero.webp").outcome).toBe("EXPIRED_MISS");
  });

  it("ObjectStorageModel distinguishes flat keys from POSIX and enforces atomic multipart commit", () => {
    const obj = new ObjectStorageModel();
    obj.initiateMultipartUpload("backups/db.zst", 3);
    obj.uploadPart(1, false);
    obj.uploadPart(2, true); // failed drop
    expect(obj.completeMultipartUpload()).toBe(false);

    obj.uploadPart(2, false); // single-part retry
    obj.uploadPart(3, false);
    expect(obj.completeMultipartUpload()).toBe(true);
    const snap = obj.getSnapshot();
    expect(snap.retriedPartObserved).toBe(true);
    expect(snap.completedUploadObserved).toBe(true);
    const committed = snap.objects.find((o) => o.key === "backups/db.zst");
    expect(committed?.isPosixFile).toBe(false);
    expect(committed?.sizeMb).toBe(768);
  });

  it("InvertedIndexSearchModel indexes tokens, computes TF-IDF hits, and contrasts AND vs OR", () => {
    const search = new InvertedIndexSearchModel();
    const andHits = search.search("distributed raft", "AND");
    expect(andHits.map((h) => h.docId)).toEqual(["doc-1", "doc-3"]);

    const orHits = search.search("distributed raft", "OR");
    expect(orHits.length).toBeGreaterThanOrEqual(andHits.length);

    search.indexDocument("doc-5", "Raft Consensus Quorum");
    expect(search.search("quorum raft", "AND").some((h) => h.docId === "doc-5")).toBe(true);
  });

  it("WebCrawlerModel exercises politeness deferral, robots.txt disallow, dedup, and trap defense", () => {
    const crawler = new WebCrawlerModel();
    for (let i = 0; i < 8; i += 1) {
      crawler.stepCrawl();
    }
    const snap = crawler.getSnapshot();
    expect(snap.deferredPoliteness).toBeGreaterThanOrEqual(1);
    expect(snap.skippedRobots).toBeGreaterThanOrEqual(1);
    expect(snap.skippedDuplicates).toBeGreaterThanOrEqual(1);
    expect(snap.skippedTraps).toBeGreaterThanOrEqual(1);
    expect(snap.crawledCount).toBeLessThanOrEqual(snap.maxCrawlBudget);
  });
});

describe("Phase 06 Batch 08: Streaming, Multi-Region, DR & Tenant Isolation Models", () => {
  it("RealtimeStreamingModel scopes ordering per partition, rebalances groups, and isolates consumer lag", () => {
    const stream = new RealtimeStreamingModel();
    stream.setConsumerCount(3);
    expect(stream.getSnapshot().rebalanceCount).toBe(1);

    stream.setSlowPartition(0);
    stream.produceBurst(true);
    stream.consumeTick();
    const snap = stream.getSnapshot();
    expect(snap.globalOrderBrokenObserved).toBe(true);
    expect(snap.totalLag).toBeGreaterThan(0);

    stream.setSlowPartition(null);
    for (let i = 0; i < 6; i += 1) stream.consumeTick();
    expect(stream.getSnapshot().totalLag).toBe(0);
  });

  it("MultiRegionArchitectureModel demonstrates async stale geo-reads, active-active conflict, and failover", () => {
    const mr = new MultiRegionArchitectureModel();
    mr.writeFromRegion("us-east");
    const staleRead = mr.routeGeoRead("eu-west");
    expect(staleRead.stale).toBe(true);

    mr.syncReplication();
    expect(mr.routeGeoRead("eu-west").stale).toBe(false);

    mr.setTopology("active_active");
    mr.writeFromRegion("us-east");
    mr.writeFromRegion("eu-west");
    expect(mr.getSnapshot().conflictDetected).toBe(true);

    mr.setTopology("active_passive");
    mr.togglePrimaryOutage();
    mr.failoverPromote("eu-west");
    expect(mr.getSnapshot().failoverPerformed).toBe(true);
    expect(mr.getSnapshot().primaryRegion).toBe("eu-west");
  });

  it("DisasterRecoveryModel compares RPO (time data loss) and RTO across tiers against SLA budgets", () => {
    const dr = new DisasterRecoveryModel();
    dr.setTargets(5, 15);
    const coldDrill = dr.runDisasterDrill();
    expect(coldDrill.meetsRpo).toBe(false);
    expect(coldDrill.meetsRto).toBe(false);

    dr.setTier("warm_standby");
    const warmDrill = dr.runDisasterDrill();
    expect(warmDrill.meetsRpo).toBe(true);
    expect(warmDrill.meetsRto).toBe(true);
    expect(dr.getSnapshot().recoveredWithinBudget).toBe(true);
  });

  it("MultiTenancyIsolationModel exposes cross-tenant BOLA leak + noisy-neighbor contention and verifies isolation", () => {
    const mt = new MultiTenancyIsolationModel();
    const leak = mt.attemptCrossTenantQuery();
    expect(leak.blocked).toBe(false);
    expect(leak.leakedRows).toBeGreaterThan(0);

    mt.configure({ tenantARps: 250 });
    expect(mt.getSnapshot().noisyNeighborObserved).toBe(true);
    expect(mt.getSnapshot().tenantBErrorPct).toBeGreaterThan(0);

    mt.configure({ rlsBoundaryEnabled: true, noisyNeighborMitigated: true });
    const blocked = mt.attemptCrossTenantQuery();
    expect(blocked.blocked).toBe(true);
    expect(blocked.leakedRows).toBe(0);
    expect(mt.getSnapshot().tenantBErrorPct).toBe(0);
    expect(mt.getSnapshot().mitigationVerified).toBe(true);
  });
});
