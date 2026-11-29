import { describe, expect, it } from "vitest";
import {
  DeterministicCircuitBreaker,
  EventSourcedOrderProjection,
  IdempotencyKeyStore,
  LeakyBucketRateLimiter,
  MESSAGING_MODEL_ASSUMPTIONS_NOTE,
  OutboxRelayModel,
  PartitionedTopicBroker,
  QuorumSystemModel,
  RabbitMqExchangeRouter,
  ReplicationClusterModel,
  SagaOrchestratorModel,
  SeededPRNG,
  ServiceDiscoveryRegistry,
  ShardRouterModel,
  SimulationEngine,
  SlidingWindowRateLimiter,
  TwoPhaseCommitModel,
  compareRpcProtocols,
  computeRetryDelayMs,
  evaluateCapPacelcScenario,
  type ExchangeBinding,
  type SimulationConfig,
} from "@/engine";

describe("1. Messaging Model (PartitionedTopicBroker & RabbitMqExchangeRouter)", () => {
  it("enforces strict per-partition FIFO ordering by key and calculates consumer lag", () => {
    const broker = new PartitionedTopicBroker({
      topic: "orders",
      partitionCount: 3,
      deliverySemantics: "at_least_once",
    });

    broker.rebalanceConsumerGroup(["consumer-a"]);

    const p1 = broker.publish("order-42", "created", 10);
    const p2 = broker.publish("order-42", "paid", 20);
    const p3 = broker.publish("order-42", "shipped", 30);

    expect(p1.accepted).toBe(true);
    expect(p2.accepted).toBe(true);
    expect(p3.accepted).toBe(true);
    expect(p2.partition).toBe(p1.partition);
    expect(p3.partition).toBe(p1.partition);
    expect([p1.offset, p2.offset, p3.offset]).toEqual([0, 1, 2]);

    const initialSnap = broker.getSnapshot();
    expect(initialSnap.totalLag).toBe(3);
    expect(initialSnap.partitions[p1.partition]?.lag).toBe(3);

    // Poll first message; head-of-line blocks offset 1 while offset 0 is in-flight
    const first = broker.pollNext("consumer-a", 40);
    expect(first?.offset).toBe(0);
    expect(first?.payload).toBe("created");
    expect(broker.pollNext("consumer-a", 45)).toBeNull();

    // Ack offset 0 -> lag drops to 2, offset 1 becomes deliverable
    expect(broker.ack(first!.messageId).acked).toBe(true);
    expect(broker.getSnapshot().totalLag).toBe(2);

    const second = broker.pollNext("consumer-a", 50);
    expect(second?.offset).toBe(1);
    expect(second?.payload).toBe("paid");
    expect(broker.ack(second!.messageId).acked).toBe(true);
    expect(broker.getSnapshot().totalLag).toBe(1);

    const third = broker.pollNext("consumer-a", 60);
    expect(third?.offset).toBe(2);
    expect(third?.payload).toBe("shipped");
    expect(broker.ack(third!.messageId).acked).toBe(true);

    const finalSnap = broker.getSnapshot();
    expect(finalSnap.totalLag).toBe(0);
    expect(finalSnap.partitions[p1.partition]?.lag).toBe(0);
    expect(finalSnap.ackCount).toBe(3);
  });

  it("rebalances consumer group with idle excess consumers when consumers > partitions", () => {
    const broker = new PartitionedTopicBroker({
      topic: "events",
      partitionCount: 2,
    });

    const assignments = broker.rebalanceConsumerGroup(["c3", "c1", "c2"]);
    // Sorted consumer IDs: c1 -> [0], c2 -> [1], c3 -> [] (idle excess)
    expect(assignments).toEqual({
      c1: [0],
      c2: [1],
      c3: [],
    });

    broker.publish("", "msg-0", 10);
    broker.publish("", "msg-1", 20);

    // Excess consumer c3 receives no messages
    expect(broker.pollNext("c3", 30)).toBeNull();
    expect(broker.pollNext("c1", 30)?.partition).toBe(0);
    expect(broker.pollNext("c2", 30)?.partition).toBe(1);
  });

  it("contrasts at_most_once message loss vs at_least_once duplicates vs effectively_once_scoped deduplication", () => {
    // 1) at_most_once: offset committed before processing -> nack loses message with 0 duplicates
    const atMostOnce = new PartitionedTopicBroker({
      topic: "telemetry",
      partitionCount: 1,
      deliverySemantics: "at_most_once",
      maxDeliveryAttempts: 3,
    });
    atMostOnce.rebalanceConsumerGroup(["c1"]);
    atMostOnce.publish("k1", "ping", 0);

    const m1 = atMostOnce.pollNext("c1", 10);
    expect(m1).not.toBeNull();
    const nack1 = atMostOnce.nackOrTimeout(m1!.messageId, 20);
    expect(nack1.status).toBe("lost");
    expect(atMostOnce.pollNext("c1", 30)).toBeNull();

    const snapAtMost = atMostOnce.getSnapshot();
    expect(snapAtMost.lostMessages).toBe(1);
    expect(snapAtMost.duplicateDeliveries).toBe(0);

    // 2) at_least_once: nack requeues and marks potentialDuplicate / increments duplicateDeliveries on redelivery
    const atLeastOnce = new PartitionedTopicBroker({
      topic: "payments",
      partitionCount: 1,
      deliverySemantics: "at_least_once",
      maxDeliveryAttempts: 3,
    });
    atLeastOnce.rebalanceConsumerGroup(["c1"]);
    atLeastOnce.publish("k1", "charge", 0);

    const m2 = atLeastOnce.pollNext("c1", 10);
    const nack2 = atLeastOnce.nackOrTimeout(m2!.messageId, 20);
    expect(nack2.status).toBe("requeued");
    expect(nack2.potentialDuplicate).toBe(true);

    const m2Retry = atLeastOnce.pollNext("c1", 30);
    expect(m2Retry?.isRedelivery).toBe(true);
    expect(m2Retry?.potentialDuplicate).toBe(true);
    expect(m2Retry?.attempts).toBe(2);
    expect(atLeastOnce.getSnapshot().duplicateDeliveries).toBe(1);

    // 3) effectively_once_scoped: deduplicates producer sequence & idempotent ack, documents scope limits
    const effectivelyOnce = new PartitionedTopicBroker({
      topic: "ledger",
      partitionCount: 1,
      deliverySemantics: "effectively_once_scoped",
      maxDeliveryAttempts: 3,
    });
    effectivelyOnce.rebalanceConsumerGroup(["c1"]);

    const firstPub = effectivelyOnce.publish("k1", "debit-100", 10, {
      producerId: "prod-1",
      producerSeq: 1,
    });
    const dupPub = effectivelyOnce.publish("k1", "debit-100", 15, {
      producerId: "prod-1",
      producerSeq: 1,
    });

    expect(firstPub.accepted).toBe(true);
    expect(firstPub.deduplicated).toBe(false);
    expect(dupPub.accepted).toBe(true);
    expect(dupPub.deduplicated).toBe(true);
    expect(dupPub.reason).toBe("duplicate_producer_seq");

    const polled = effectivelyOnce.pollNext("c1", 20);
    const nackEo = effectivelyOnce.nackOrTimeout(polled!.messageId, 25);
    expect(nackEo.status).toBe("requeued");
    expect(nackEo.potentialDuplicate).toBe(false);

    const redelivered = effectivelyOnce.pollNext("c1", 30);
    expect(redelivered?.isRedelivery).toBe(true);
    expect(redelivered?.potentialDuplicate).toBe(false);
    expect(effectivelyOnce.ack(redelivered!.messageId).acked).toBe(true);
    expect(effectivelyOnce.ack(redelivered!.messageId).alreadyCommitted).toBe(true);

    const snapEo = effectivelyOnce.getSnapshot();
    expect(snapEo.deduplicatedPublishes).toBe(1);
    expect(snapEo.duplicateDeliveries).toBe(0);
    expect(snapEo.assumptionsNote).toBe(MESSAGING_MODEL_ASSUMPTIONS_NOTE);
    expect(snapEo.assumptionsNote).toContain("effectively_once_scoped");
    expect(snapEo.assumptionsNote).toContain("cannot prevent duplicate external HTTP");
  });

  it("drops messages on queue overflow and routes poison-pill messages to DLQ after maxDeliveryAttempts", () => {
    const broker = new PartitionedTopicBroker({
      topic: "jobs",
      partitionCount: 1,
      maxPartitionQueueDepth: 2,
      maxDeliveryAttempts: 2,
      deliverySemantics: "at_least_once",
    });
    broker.rebalanceConsumerGroup(["worker-1"]);

    const r1 = broker.publish("same-key", "job-1", 10);
    const r2 = broker.publish("same-key", "job-2", 20);
    const r3 = broker.publish("same-key", "job-3", 30);

    expect(r1.accepted).toBe(true);
    expect(r2.accepted).toBe(true);
    expect(r3.accepted).toBe(false);
    expect(r3.reason).toBe("queue_overflow");
    expect(broker.getSnapshot().overflowDrops).toBe(1);

    // Exhaust maxDeliveryAttempts=2 on job-1 -> routed to DLQ, unblocking job-2
    const attempt1 = broker.pollNext("worker-1", 40);
    expect(attempt1?.payload).toBe("job-1");
    expect(broker.nackOrTimeout(attempt1!.messageId, 50).status).toBe("requeued");

    const attempt2 = broker.pollNext("worker-1", 60);
    expect(attempt2?.payload).toBe("job-1");
    expect(attempt2?.attempts).toBe(2);
    const dlqResult = broker.nackOrTimeout(attempt2!.messageId, 70);
    expect(dlqResult.status).toBe("dlq");

    const snap = broker.getSnapshot();
    expect(snap.dlqMessages).toHaveLength(1);
    expect(snap.dlqMessages[0]?.payload).toBe("job-1");
    expect(snap.dlqMessages[0]?.attempts).toBe(2);
    expect(snap.dlqMessages[0]?.reason).toContain("maxDeliveryAttempts (2)");

    // Next poll advances to job-2 cleanly
    const nextJob = broker.pollNext("worker-1", 80);
    expect(nextJob?.payload).toBe("job-2");
    expect(broker.ack(nextJob!.messageId).acked).toBe(true);
    expect(broker.getSnapshot().totalLag).toBe(0);
  });

  it("RabbitMqExchangeRouter routes direct, fanout, topic (* and #), and headers exchanges accurately", () => {
    const router = new RabbitMqExchangeRouter();

    // Direct exchange
    const directBindings: ExchangeBinding[] = [
      { queueId: "q-err", bindingKey: "error" },
      { queueId: "q-info", bindingKey: "info" },
    ];
    expect(router.routeMessage("direct", "error", directBindings).matchedQueues).toEqual([
      "q-err",
    ]);
    const unroutableDirect = router.routeMessage("direct", "warn", directBindings);
    expect(unroutableDirect.matchedQueues).toEqual([]);
    expect(unroutableDirect.unroutable).toBe(true);

    // Fanout exchange (ignores routing key)
    const fanoutRes = router.routeMessage("fanout", "ignored.key", directBindings);
    expect(fanoutRes.matchedQueues).toEqual(["q-err", "q-info"]);
    expect(fanoutRes.unroutable).toBe(false);

    // Topic exchange (* = exactly 1 word, # = 0 or more words)
    const topicBindings: ExchangeBinding[] = [
      { queueId: "q-us-any-order", bindingKey: "order.*.created" },
      { queueId: "q-all-order-events", bindingKey: "order.#" },
      { queueId: "q-eu-exact", bindingKey: "order.eu.cancelled" },
    ];
    expect(
      router.routeMessage("topic", "order.us.created", topicBindings).matchedQueues,
    ).toEqual(["q-us-any-order", "q-all-order-events"]);
    expect(
      router.routeMessage("topic", "order", topicBindings).matchedQueues,
    ).toEqual(["q-all-order-events"]);
    expect(
      router.routeMessage("topic", "order.us.vip.created", topicBindings).matchedQueues,
    ).toEqual(["q-all-order-events"]);

    // Headers exchange (x-match all vs any)
    const headerBindings: ExchangeBinding[] = [
      {
        queueId: "q-pdf-high",
        headers: { format: "pdf", priority: "high" },
        matchAllHeaders: true,
      },
      {
        queueId: "q-any-pdf-or-urgent",
        headers: { format: "pdf", urgent: "true" },
        matchAllHeaders: false,
      },
    ];
    expect(
      router.routeMessage("headers", "", headerBindings, {
        format: "pdf",
        priority: "low",
      }).matchedQueues,
    ).toEqual(["q-any-pdf-or-urgent"]);
    expect(
      router.routeMessage("headers", "", headerBindings, {
        format: "pdf",
        priority: "high",
      }).matchedQueues,
    ).toEqual(["q-pdf-high", "q-any-pdf-or-urgent"]);
  });
});

describe("2. Distributed Data Model", () => {
  it("ReplicationClusterModel demonstrates stale reads under async lag, permanent data loss on primary crash, and sync blocking on partition", () => {
    const cluster = new ReplicationClusterModel({
      replicaCount: 2,
      mode: "async",
      replicaLagMs: 100,
    });

    const w1 = cluster.write("profile:1", "v1-alice", 0);
    expect(w1.accepted).toBe(true);
    expect(w1.status).toBe("committed_async");
    expect(w1.version).toBe(1);

    // Read replica before lag elapses -> temporary stale read & RYOW violation
    const staleRead = cluster.read("replica", "profile:1", 50, {
      readYourOwnWritesSessionVersion: 1,
    });
    expect(staleRead.stale).toBe(true);
    expect(staleRead.dataLossDetected).toBe(false);
    expect(staleRead.readYourOwnWritesViolated).toBe(true);
    expect(staleRead.readStatus).toBe("stale_replica_lag");

    // Advance past replicaLagMs -> replica converges
    const freshRead = cluster.read("replica", "profile:1", 120, {
      readYourOwnWritesSessionVersion: 1,
    });
    expect(freshRead.stale).toBe(false);
    expect(freshRead.value).toBe("v1-alice");
    expect(freshRead.readStatus).toBe("fresh");

    // Async write followed by primary crash before replication -> permanent data loss
    const w2 = cluster.write("profile:1", "v2-bob", 200);
    expect(w2.version).toBe(2);
    const crash = cluster.crashPrimary(220);
    expect(crash.lostWriteCount).toBe(1);
    expect(crash.lostKeys).toEqual(["profile:1"]);

    cluster.promoteReplicaAsNewPrimary();
    const afterCrashRead = cluster.read("replica", "profile:1", 400);
    expect(afterCrashRead.dataLossDetected).toBe(true);
    expect(afterCrashRead.readStatus).toBe("permanent_data_loss");
    expect(afterCrashRead.value).toBe("v1-alice");
    expect(afterCrashRead.lostVersion).toBe(2);

    // Sync mode blocks writes when region is partitioned
    cluster.setMode("sync");
    cluster.setRegionPartitioned(true, 500);
    const blockedSync = cluster.write("profile:1", "v3-carol", 510);
    expect(blockedSync.accepted).toBe(false);
    expect(blockedSync.status).toBe("blocked_no_sync_quorum");
  });

  it("ShardRouterModel compares range hot-spotting on sequential keys vs balanced hash and consistent_hash skewRatio", () => {
    const router = new ShardRouterModel();
    const sequentialKeys = Array.from({ length: 200 }, (_, i) =>
      `order-2026-${String(i).padStart(4, "0")}`,
    );

    const rangeRes = router.routeKeys(sequentialKeys, 4, "range", {
      queryKind: "range_scan",
    });
    const hashRes = router.routeKeys(sequentialKeys, 4, "hash", {
      queryKind: "range_scan",
    });
    const consistentRes = router.routeKeys(sequentialKeys, 4, "consistent_hash", {
      queryKind: "range_scan",
      vnodesPerShard: 64,
    });

    // All keys share the same prefix -> range puts all 200 keys on a single hot shard
    expect(rangeRes.skewRatio).toBe(4);
    expect(rangeRes.rangeQueryCost).toBe(1);
    expect(rangeRes.crossShardQueryCost).toBe(1);

    // Hash & consistent_hash spread keys across shards much more evenly
    expect(hashRes.skewRatio).toBeLessThan(1.4);
    expect(consistentRes.skewRatio).toBeLessThan(1.5);
    expect(hashRes.rangeQueryCost).toBe(4);
    expect(consistentRes.rangeQueryCost).toBe(4);
  });

  it("evaluateCapPacelcScenario accurately distinguishes healthy C+A, CP vs AP under partition, and PACELC PA/EL vs PC/EC", () => {
    const healthyEl = evaluateCapPacelcScenario({
      networkPartitioned: false,
      consistencyPreference: "A",
      elsePreference: "L",
    });
    expect(healthyEl.capMode).toBe("C+A (No Partition)");
    expect(healthyEl.pacelcLabel).toBe("PA/EL");
    expect(healthyEl.availability).toBe("full");
    expect(healthyEl.latencyTier).toBe("low_local_ack");

    const healthyEc = evaluateCapPacelcScenario({
      networkPartitioned: false,
      consistencyPreference: "C",
      elsePreference: "C",
    });
    expect(healthyEc.capMode).toBe("C+A (No Partition)");
    expect(healthyEc.pacelcLabel).toBe("PC/EC");
    expect(healthyEc.readConsistency).toBe("linearizable_strong");
    expect(healthyEc.latencyTier).toBe("elevated_sync_replication");

    const partitionedCp = evaluateCapPacelcScenario({
      networkPartitioned: true,
      consistencyPreference: "C",
      elsePreference: "C",
    });
    expect(partitionedCp.capMode).toBe("CP");
    expect(partitionedCp.writeOutcomeOnMinority).toBe("rejected_or_blocked_minority");

    const partitionedAp = evaluateCapPacelcScenario({
      networkPartitioned: true,
      consistencyPreference: "A",
      elsePreference: "L",
    });
    expect(partitionedAp.capMode).toBe("AP");
    expect(partitionedAp.writeOutcomeOnMinority).toBe("accepted_divergent_split_brain");
  });

  it("QuorumSystemModel evaluates W+R>N overlap, W+R<=N stale read risk, and unavailable writes when healthyNodes < W", () => {
    const strictQuorum = new QuorumSystemModel({
      replicationFactor: 5,
      writeQuorum: 3,
      readQuorum: 3,
      healthyNodes: 5,
    }).evaluate();

    expect(strictQuorum.strictQuorumOverlap).toBe(true);
    expect(strictQuorum.guaranteedOverlapCount).toBe(1);
    expect(strictQuorum.staleReadRisk).toBe(false);
    expect(strictQuorum.writesAvailable).toBe(true);
    expect(strictQuorum.readsAvailable).toBe(true);
    expect(strictQuorum.sampleSimulation.intersectionCount).toBe(1);
    expect(strictQuorum.sampleSimulation.staleReadObserved).toBe(false);

    const sloppyQuorum = new QuorumSystemModel({
      replicationFactor: 5,
      writeQuorum: 2,
      readQuorum: 2,
      healthyNodes: 5,
    }).evaluate();

    expect(sloppyQuorum.strictQuorumOverlap).toBe(false);
    expect(sloppyQuorum.guaranteedOverlapCount).toBe(0);
    expect(sloppyQuorum.staleReadRisk).toBe(true);
    expect(sloppyQuorum.sampleSimulation.intersectionCount).toBe(0);
    expect(sloppyQuorum.sampleSimulation.staleReadObserved).toBe(true);

    const degradedCluster = new QuorumSystemModel({
      replicationFactor: 5,
      writeQuorum: 3,
      readQuorum: 3,
      healthyNodes: 2,
    }).evaluate();

    expect(degradedCluster.writesAvailable).toBe(false);
    expect(degradedCluster.readsAvailable).toBe(false);
  });

  it("TwoPhaseCommitModel handles COMMITTED, ABORTED on NO vote, and BLOCKED_COORDINATOR_CRASH holding locks", () => {
    const tpc = new TwoPhaseCommitModel(["shard-a", "shard-b"]);

    // 1) Clean COMMITTED
    tpc.startTransaction("tx-1");
    expect(tpc.getSnapshot().heldLockCount).toBe(2);
    tpc.receiveParticipantVote("shard-a", "YES");
    tpc.receiveParticipantVote("shard-b", "YES");
    expect(tpc.advancePhase().phase).toBe("PREPARED");
    expect(tpc.advancePhase().phase).toBe("COMMITTING");
    const committedSnap = tpc.advancePhase();
    expect(committedSnap.phase).toBe("COMMITTED");
    expect(committedSnap.heldLockCount).toBe(0);

    // 2) ABORTED on NO vote
    tpc.reset();
    tpc.startTransaction("tx-2");
    tpc.receiveParticipantVote("shard-a", "YES");
    tpc.receiveParticipantVote("shard-b", "NO");
    const abortedSnap = tpc.advancePhase();
    expect(abortedSnap.phase).toBe("ABORTED");
    expect(abortedSnap.heldLockCount).toBe(0);

    // 3) BLOCKED_COORDINATOR_CRASH holds locks indefinitely
    tpc.reset();
    tpc.startTransaction("tx-3");
    tpc.receiveParticipantVote("shard-a", "YES");
    tpc.receiveParticipantVote("shard-b", "YES");
    const blockedSnap = tpc.advancePhase({ crashCoordinatorAfterPrepare: true });
    expect(blockedSnap.phase).toBe("BLOCKED_COORDINATOR_CRASH");
    expect(blockedSnap.isBlocked).toBe(true);
    expect(blockedSnap.coordinatorCrashed).toBe(true);
    expect(blockedSnap.heldLockCount).toBe(2);

    // Advancing while crashed remains blocked with locks held
    const stillBlocked = tpc.advancePhase();
    expect(stillBlocked.phase).toBe("BLOCKED_COORDINATOR_CRASH");
    expect(stillBlocked.heldLockCount).toBe(2);
  });
});

describe("3. Microservices & Distributed Architecture Model", () => {
  it("ServiceDiscoveryRegistry contrasts stale client cache until TTL vs immediate server-side eviction", () => {
    const registry = new ServiceDiscoveryRegistry();
    registry.register({
      instanceId: "pay-1",
      serviceName: "payments",
      endpoint: "10.0.1.10:8080",
      ttlMs: 5000,
      nowMs: 0,
    });
    registry.register({
      instanceId: "pay-2",
      serviceName: "payments",
      endpoint: "10.0.1.11:8080",
      ttlMs: 5000,
      nowMs: 0,
    });

    // Populate client cache at t=0
    const initialClient = registry.resolve("payments", "client_side", 2000, 0);
    expect(initialClient.cacheStatus).toBe("miss");
    expect(initialClient.staleRouting).toBe(false);

    // Instance pay-1 crashes abruptly at t=500
    expect(registry.crashInstance("pay-1")).toBe(true);

    // Client-side cache hit at t=1000 (< clientCacheTtl 2000) still returns crashed pay-1
    const staleHit = registry.resolve("payments", "client_side", 2000, 1000);
    expect(staleHit.cacheStatus).toBe("hit");
    expect(staleHit.staleRouting).toBe(true);
    expect(staleHit.crashedInstancesReturned).toEqual(["pay-1"]);

    // Healthy pay-2 renews its heartbeat, while crashed pay-1 stops heartbeating
    expect(registry.heartbeat("pay-2", 3000)).toBe(true);
    expect(registry.heartbeat("pay-1", 3000)).toBe(false);

    // After clientCacheTtl expires AND pay-1's heartbeat lease TTL expires (t=5500), client cache refreshes cleanly
    const expiredClean = registry.resolve("payments", "client_side", 2000, 5500);
    expect(expiredClean.cacheStatus).toBe("expired");
    expect(expiredClean.staleRouting).toBe(false);
    expect(expiredClean.crashedInstancesReturned).toEqual([]);
    expect(expiredClean.expiredByTtlIds).toEqual(["pay-1"]);
    expect(expiredClean.instances.map((i) => i.instanceId)).toEqual(["pay-2"]);

    // Server-side discovery immediately probes and evicts crashed instance before TTL
    const serverRegistry = new ServiceDiscoveryRegistry();
    serverRegistry.register({
      instanceId: "pay-1",
      serviceName: "payments",
      endpoint: "10.0.1.10:8080",
      ttlMs: 5000,
      nowMs: 0,
    });
    serverRegistry.register({
      instanceId: "pay-2",
      serviceName: "payments",
      endpoint: "10.0.1.11:8080",
      ttlMs: 5000,
      nowMs: 0,
    });
    serverRegistry.crashInstance("pay-1");

    const serverRes = serverRegistry.resolve("payments", "server_side", 2000, 500);
    expect(serverRes.cacheStatus).toBe("bypassed_server_side");
    expect(serverRes.staleRouting).toBe(false);
    expect(serverRes.crashedInstancesReturned).toEqual([]);
    expect(serverRes.evictedByHealthProbeIds).toEqual(["pay-1"]);
    expect(serverRes.instances.map((i) => i.instanceId)).toEqual(["pay-2"]);
  });

  it("compareRpcProtocols models HTTP/2 Protobuf multiplexing vs HTTP/1.1 JSON HoL stalls and browser proxy note", () => {
    const internalRpc = compareRpcProtocols({
      payloadBytes: 1000,
      concurrentCalls: 12,
      streaming: false,
      browserDirect: false,
    });

    expect(internalRpc.grpc.connectionsOpened).toBe(1);
    expect(internalRpc.grpc.applicationHolStalls).toBe(0);
    expect(internalRpc.rest.connectionsOpened).toBe(6);
    expect(internalRpc.rest.applicationHolStalls).toBe(6);
    expect(internalRpc.grpc.totalWireBytes).toBeLessThan(internalRpc.rest.totalWireBytes);
    expect(internalRpc.wireByteSavingsPercent).toBeGreaterThan(0);
    expect(internalRpc.recommendedProtocol).toBe("grpc");
    expect(internalRpc.grpc.browserProxyRequired).toBe(false);

    const browserDirect = compareRpcProtocols({
      payloadBytes: 400,
      concurrentCalls: 2,
      streaming: false,
      browserDirect: true,
    });

    expect(browserDirect.grpc.browserProxyRequired).toBe(true);
    expect(browserDirect.grpc.browserGatewayNote).toContain("grpc-web");
    expect(browserDirect.rest.browserProxyRequired).toBe(false);
    expect(browserDirect.recommendedProtocol).toBe("rest");
  });

  it("SagaOrchestratorModel executes reverse compensations on failure and flags COMPENSATION_FAILED dirty state", () => {
    const saga = new SagaOrchestratorModel({
      mode: "orchestration",
      compensationPolicy: "halt_on_failure",
    });

    const compensated = saga.runScenario({ failAtStep: 2 });
    expect(compensated.sagaStatus).toBe("COMPENSATED");
    expect(compensated.requiresManualReconciliation).toBe(false);
    expect(compensated.dirtyServices).toEqual([]);

    const compEvents = compensated.events.filter((e) => e.phase === "compensation");
    expect(compEvents.map((e) => e.action)).toEqual([
      "refund_payment",
      "release_inventory",
    ]);

    const dirtyFailure = saga.runScenario({
      failAtStep: 2,
      failCompensationAtStep: 1,
    });
    expect(dirtyFailure.sagaStatus).toBe("COMPENSATION_FAILED");
    expect(dirtyFailure.requiresManualReconciliation).toBe(true);
    expect(dirtyFailure.dirtyServices).toEqual(["inventory-service", "payment-service"]);
    expect(dirtyFailure.events.some((e) => e.phase === "alert")).toBe(true);
  });

  it("OutboxRelayModel contrasts dual-write event loss vs transactional outbox + idempotent consumer", () => {
    const model = new OutboxRelayModel();

    const dualWriteCrash = model.executeOrderWrite({
      mode: "dual_write",
      crashAfterDbCommit: true,
      relayRetriesEnabled: false,
      consumerIdempotent: true,
    });
    expect(dualWriteCrash.dbOrderCommitted).toBe(true);
    expect(dualWriteCrash.outboxRowCommitted).toBe(false);
    expect(dualWriteCrash.lostEvents).toBe(1);
    expect(dualWriteCrash.stateConsistent).toBe(false);

    const outboxIdempotent = model.executeOrderWrite({
      mode: "transactional_outbox",
      crashAfterDbCommit: true,
      relayRetriesEnabled: true,
      consumerIdempotent: true,
    });
    expect(outboxIdempotent.dbOrderCommitted).toBe(true);
    expect(outboxIdempotent.outboxRowCommitted).toBe(true);
    expect(outboxIdempotent.outboxRowStatus).toBe("sent");
    expect(outboxIdempotent.lostEvents).toBe(0);
    expect(outboxIdempotent.duplicateDeliveries).toBe(1);
    expect(outboxIdempotent.deduplicatedCount).toBe(1);
    expect(outboxIdempotent.consumerEffectsApplied).toBe(1);
    expect(outboxIdempotent.stateConsistent).toBe(true);

    const outboxNonIdempotent = model.executeOrderWrite({
      mode: "transactional_outbox",
      crashAfterDbCommit: true,
      relayRetriesEnabled: true,
      consumerIdempotent: false,
    });
    expect(outboxNonIdempotent.lostEvents).toBe(0);
    expect(outboxNonIdempotent.duplicateDeliveries).toBe(1);
    expect(outboxNonIdempotent.consumerEffectsApplied).toBe(2);
    expect(outboxNonIdempotent.stateConsistent).toBe(false);
  });

  it("EventSourcedOrderProjection appends events, exposes projection lag, and deterministically rebuilds from offset 0", () => {
    const projection = new EventSourcedOrderProjection();

    projection.appendEvent({ type: "OrderCreated", orderId: "ord-1", customerId: "cust-9" });
    projection.appendEvent({
      type: "ItemAdded",
      orderId: "ord-1",
      sku: "sku-keyboard",
      quantity: 2,
      unitPriceCents: 4500,
    });
    projection.appendEvent({
      type: "PaymentAuthorized",
      orderId: "ord-1",
      paymentId: "pay-77",
      amountCents: 9000,
    });
    projection.appendEvent({
      type: "OrderShipped",
      orderId: "ord-1",
      trackingNumber: "TRK-999",
    });

    expect(projection.getLagEvents()).toBe(4);

    // Advance leaving 1 event lagging behind write-side log
    const lagged = projection.advanceProjection(1);
    expect(lagged.lagEvents).toBe(1);
    expect(lagged.appliedEventCount).toBe(3);
    const laggedView = projection.getReadModel("ord-1");
    expect(laggedView.status).toBe("PAYMENT_AUTHORIZED");
    expect(laggedView.totalCents).toBe(9000);
    expect(laggedView.trackingNumber).toBeNull();

    // Catch up completely
    const caughtUp = projection.advanceProjection(0);
    expect(caughtUp.lagEvents).toBe(0);
    expect(projection.getReadModel("ord-1").status).toBe("SHIPPED");
    expect(projection.getReadModel("ord-1").trackingNumber).toBe("TRK-999");

    // Deterministic rebuild from offset 0 produces identical state and checksum
    const rebuild1 = projection.rebuildFromZero();
    const rebuild2 = projection.rebuildFromZero();
    expect(rebuild1.replayedEventsCount).toBe(4);
    expect(rebuild1.deterministicChecksum).toBe(rebuild2.deterministicChecksum);
    expect(rebuild1.readModels).toEqual(rebuild2.readModels);
  });
});

describe("4. Resilience, Rate Limiting & SimulationEngine Integration", () => {
  it("LeakyBucketRateLimiter and SlidingWindowRateLimiter enforce deterministic virtual-time limits", () => {
    const leaky = new LeakyBucketRateLimiter({ capacity: 3, drainRatePerSec: 2 });
    expect(leaky.allow(0, 2).allowed).toBe(true);
    expect(leaky.allow(0, 1).allowed).toBe(true);
    expect(leaky.getWaterLevel()).toBe(3);

    const leakyRejected = leaky.allow(0, 1);
    expect(leakyRejected.allowed).toBe(false);
    expect(leakyRejected.retryAfterMs).toBe(500);

    // After 500ms at 2 units/sec, 1 unit drains -> waterLevel=2 -> cost=1 allowed
    expect(leaky.allow(500, 1).allowed).toBe(true);
    expect(leaky.getWaterLevel()).toBe(3);

    const sliding = new SlidingWindowRateLimiter({ limit: 2, windowMs: 1000 });
    expect(sliding.allow(100, 1).allowed).toBe(true);
    expect(sliding.allow(400, 1).allowed).toBe(true);
    const slidingRejected = sliding.allow(900, 1);
    expect(slidingRejected.allowed).toBe(false);
    // Oldest timestamp=100 expires at 1100 -> retryAfterMs = 100 + 1000 - 900 = 200
    expect(slidingRejected.retryAfterMs).toBe(200);

    // At 1100ms, timestamp=100 is <= cutoff (1100 - 1000 = 100) and evicted
    expect(sliding.allow(1100, 1).allowed).toBe(true);
    sliding.reset();
    expect(sliding.allow(1100, 2).allowed).toBe(true);
  });

  it("DeterministicCircuitBreaker executes closed -> open -> half_open -> closed and half_open -> open on virtual clock", () => {
    const cb = new DeterministicCircuitBreaker({
      enabled: true,
      failureThreshold: 2,
      openDurationMs: 1000,
      halfOpenSuccessThreshold: 2,
    });

    expect(cb.getState()).toBe("closed");
    expect(cb.canAttempt(100).allowed).toBe(true);
    expect(cb.recordFailure(100).transitioned).toBe(false);
    const trip = cb.recordFailure(200);
    expect(trip.transitioned).toBe(true);
    expect(trip.fromState).toBe("closed");
    expect(trip.toState).toBe("open");

    // Rejects while open before openDurationMs elapses
    const blocked = cb.canAttempt(500);
    expect(blocked.allowed).toBe(false);
    expect(blocked.state).toBe("open");

    // Transitions open -> half_open at openedAtMs (200) + openDurationMs (1000) = 1200
    const probe1 = cb.canAttempt(1200);
    expect(probe1.allowed).toBe(true);
    expect(probe1.transitioned).toBe(true);
    expect(probe1.fromState).toBe("open");
    expect(probe1.toState).toBe("half_open");

    // Failure in half_open immediately re-opens circuit
    const reOpen = cb.recordFailure(1250);
    expect(reOpen.transitioned).toBe(true);
    expect(reOpen.fromState).toBe("half_open");
    expect(reOpen.toState).toBe("open");

    // Wait openDurationMs again -> half_open -> 2 successes -> closed
    expect(cb.canAttempt(2250).state).toBe("half_open");
    expect(cb.canAttempt(2260).allowed).toBe(true);
    expect(cb.recordSuccess(2300).state).toBe("half_open");
    const recovered = cb.recordSuccess(2350);
    expect(recovered.transitioned).toBe(true);
    expect(recovered.fromState).toBe("half_open");
    expect(recovered.toState).toBe("closed");
    expect(cb.getStats().tripCount).toBe(2);
    expect(cb.getStats().rejectedOpenCount).toBe(1);
  });

  it("computeRetryDelayMs computes deterministic fixed, exponential, and jittered backoffs with SeededPRNG", () => {
    const prngA = new SeededPRNG("retry-seed");
    const prngB = new SeededPRNG("retry-seed");

    expect(
      computeRetryDelayMs(
        3,
        {
          enabled: true,
          maxRetries: 5,
          baseDelayMs: 50,
          maxDelayMs: 200,
          backoffStrategy: "fixed",
        },
        prngA,
      ),
    ).toBe(50);

    expect(
      computeRetryDelayMs(
        3,
        {
          enabled: true,
          maxRetries: 5,
          baseDelayMs: 50,
          maxDelayMs: 200,
          backoffStrategy: "exponential",
        },
        prngA,
      ),
    ).toBe(200);

    // Full jitter in [0, cap] and deterministic across matching seeds
    const fullPolicy = {
      enabled: true,
      maxRetries: 5,
      baseDelayMs: 50,
      maxDelayMs: 400,
      backoffStrategy: "exponential_jitter" as const,
      jitterMode: "full" as const,
    };
    const full1 = computeRetryDelayMs(3, fullPolicy, prngA);
    const full2 = computeRetryDelayMs(3, fullPolicy, prngB);
    expect(full1).toBe(full2);
    expect(full1).toBeGreaterThanOrEqual(0);
    expect(full1).toBeLessThanOrEqual(200);

    // Equal jitter in [cap / 2, cap]
    const equalPolicy = {
      enabled: true,
      maxRetries: 5,
      baseDelayMs: 50,
      maxDelayMs: 400,
      backoffStrategy: "exponential_jitter" as const,
      jitterMode: "equal" as const,
    };
    const eq1 = computeRetryDelayMs(3, equalPolicy, prngA);
    const eq2 = computeRetryDelayMs(3, equalPolicy, prngB);
    expect(eq1).toBe(eq2);
    expect(eq1).toBeGreaterThanOrEqual(100);
    expect(eq1).toBeLessThanOrEqual(200);
  });

  it("IdempotencyKeyStore differentiates replayed_cached vs duplicate_side_effect", () => {
    const idempotentStore = new IdempotencyKeyStore(true);
    expect(idempotentStore.checkOrRecord("req-1", 10).action).toBe("executed_new");
    const replay = idempotentStore.checkOrRecord("req-1", 20);
    expect(replay.duplicateRequest).toBe(true);
    expect(replay.action).toBe("replayed_cached");
    expect(idempotentStore.getStats()).toEqual({
      idempotencyHits: 1,
      duplicateSideEffects: 0,
      trackedKeys: 1,
    });

    const unsafeStore = new IdempotencyKeyStore(false);
    expect(unsafeStore.checkOrRecord("req-2", 10).action).toBe("executed_new");
    const dupEffect = unsafeStore.checkOrRecord("req-2", 20);
    expect(dupEffect.duplicateRequest).toBe(true);
    expect(dupEffect.action).toBe("duplicate_side_effect");
    expect(unsafeStore.getStats()).toEqual({
      idempotencyHits: 0,
      duplicateSideEffects: 1,
      trackedKeys: 1,
    });
  });

  it("SimulationEngine trips circuit breaker OPEN, deduplicates retries via idempotency keys, sheds excess load, and conserves requests", () => {
    // 1) Circuit breaker trips OPEN + request conservation
    const cbConfig: SimulationConfig = {
      seed: "cb-test",
      topology: {
        nodes: [
          {
            id: "client",
            kind: "client",
            label: "Client",
            arrivalPattern: { kind: "constant", rps: 20 },
            maxRequests: 10,
          },
          {
            id: "api",
            kind: "app_server",
            label: "API",
            maxConcurrency: 10,
            maxQueueDepth: 20,
            processingLatency: { kind: "constant", valueMs: 5 },
            circuitBreaker: {
              enabled: true,
              failureThreshold: 2,
              openDurationMs: 10_000,
              halfOpenSuccessThreshold: 1,
            },
          },
          {
            id: "ext",
            kind: "external_service",
            label: "External",
            maxConcurrency: 10,
            maxQueueDepth: 20,
            processingLatency: { kind: "constant", valueMs: 5 },
            failureProbability: 1,
            isTerminal: true,
          },
        ],
        connections: [
          { id: "e1", sourceId: "client", targetId: "api", baseLatencyMs: 2 },
          { id: "e2", sourceId: "api", targetId: "ext", baseLatencyMs: 2 },
        ],
      },
    };
    const cbEngine = new SimulationEngine(cbConfig);
    const cbSnap = cbEngine.runUntil(2000);
    expect(cbSnap.nodes["api"]?.circuitBreakerStats?.state).toBe("open");
    expect(cbSnap.nodes["api"]?.circuitBreakerStats?.tripCount).toBeGreaterThanOrEqual(1);
    expect(cbSnap.nodes["api"]?.circuitBreakerStats?.rejectedOpenCount).toBeGreaterThan(0);
    expect(
      cbSnap.recentEvents.some((e) => e.kind === "CIRCUIT_BREAKER_STATE_CHANGED"),
    ).toBe(true);
    expect(cbSnap.metrics.totalRequests).toBe(
      cbSnap.metrics.successfulRequests +
        cbSnap.metrics.failedRequests +
        cbSnap.metrics.rejectedRequests +
        cbSnap.metrics.timeoutCount +
        cbSnap.metrics.activeRequests,
    );

    // 2) Retry + Idempotency Key prevents duplicate side effects (duplicateSideEffects === 0 && idempotencyHits > 0)
    const retryIdemConfig: SimulationConfig = {
      seed: "retry-idem-seed",
      topology: {
        nodes: [
          {
            id: "client",
            kind: "client",
            label: "Client",
            arrivalPattern: { kind: "constant", rps: 10 },
            maxRequests: 15,
            requestTimeoutMs: 5000,
          },
          {
            id: "api",
            kind: "app_server",
            label: "API",
            maxConcurrency: 20,
            maxQueueDepth: 50,
            processingLatency: { kind: "constant", valueMs: 2 },
            idempotencyEnabled: true,
            retryPolicy: {
              enabled: true,
              maxRetries: 4,
              baseDelayMs: 5,
              maxDelayMs: 20,
              backoffStrategy: "fixed",
            },
          },
          {
            id: "ext",
            kind: "external_service",
            label: "External",
            maxConcurrency: 20,
            maxQueueDepth: 50,
            processingLatency: { kind: "constant", valueMs: 2 },
            failureProbability: 0.5,
            isTerminal: true,
          },
        ],
        connections: [
          { id: "e1", sourceId: "client", targetId: "api", baseLatencyMs: 2 },
          { id: "e2", sourceId: "api", targetId: "ext", baseLatencyMs: 2 },
        ],
      },
    };
    const retryEngine = new SimulationEngine(retryIdemConfig);
    const retrySnap = retryEngine.runUntil(4000);
    const apiResilience = retrySnap.nodes["api"]?.resilienceStats;
    expect(apiResilience?.retryAttempts).toBeGreaterThan(0);
    expect(apiResilience?.idempotencyHits).toBeGreaterThan(0);
    expect(apiResilience?.duplicateSideEffects).toBe(0);
    expect(retrySnap.metrics.totalRequests).toBe(
      retrySnap.metrics.successfulRequests +
        retrySnap.metrics.failedRequests +
        retrySnap.metrics.rejectedRequests +
        retrySnap.metrics.timeoutCount +
        retrySnap.metrics.activeRequests,
    );

    // 3) Load shedding rejects excess requests when queue ratio exceeds threshold
    const shedConfig: SimulationConfig = {
      seed: "shed-seed",
      topology: {
        nodes: [
          {
            id: "client",
            kind: "client",
            label: "Client",
            arrivalPattern: { kind: "constant", rps: 100 },
            maxRequests: 25,
          },
          {
            id: "api",
            kind: "app_server",
            label: "API",
            maxConcurrency: 1,
            maxQueueDepth: 10,
            processingLatency: { kind: "constant", valueMs: 200 },
            loadShedding: {
              enabled: true,
              maxQueueRatio: 0.2,
            },
            isTerminal: true,
          },
        ],
        connections: [{ id: "e1", sourceId: "client", targetId: "api", baseLatencyMs: 1 }],
      },
    };
    const shedEngine = new SimulationEngine(shedConfig);
    const shedSnap = shedEngine.runUntil(5000);
    expect(shedSnap.nodes["api"]?.resilienceStats?.loadShedCount).toBeGreaterThan(0);
    expect(shedSnap.metrics.rejectedRequests).toBeGreaterThan(0);
    expect(shedSnap.metrics.totalRequests).toBe(
      shedSnap.metrics.successfulRequests +
        shedSnap.metrics.failedRequests +
        shedSnap.metrics.rejectedRequests +
        shedSnap.metrics.timeoutCount +
        shedSnap.metrics.activeRequests,
    );
  });
});
