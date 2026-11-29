/**
 * Pure TypeScript deterministic models for Distributed Coordination & Causality:
 * - Leader Election (Bully vs Quorum-Term, Split-Brain hazard, non-equivalence to consensus)
 * - Raft Consensus (Terms, Randomized Timeouts, Majority Voting, Log Replication & Commit Safety)
 * - Heartbeat & Failure Detection (Suspected vs Confirmed Dead, GC Pause vs Crash, Phi score)
 * - Vector Clocks (Partial Causal Order vs Concurrent Conflicting Events)
 *
 * Strictly framework-independent: zero React, Next.js, Three.js, DOM, Math.random, or Date.now.
 */

import { SeededPRNG } from "../prng";

export type SimLogSeverity = "info" | "warn" | "error" | "success";

export interface SimEventEntry {
  readonly id: number;
  readonly timeMs: number;
  readonly severity: SimLogSeverity;
  readonly summary: string;
  readonly causeAndEffect: string;
}

const MAX_LOG_ENTRIES = 60;

function appendLog(
  logs: SimEventEntry[],
  nextId: number,
  timeMs: number,
  severity: SimLogSeverity,
  summary: string,
  causeAndEffect: string,
): number {
  logs.push({
    id: nextId,
    timeMs,
    severity,
    summary,
    causeAndEffect,
  });
  if (logs.length > MAX_LOG_ENTRIES) {
    logs.splice(0, logs.length - MAX_LOG_ENTRIES);
  }
  return nextId + 1;
}

// ============================================================================
// 1. Leader Election Model (Lesson 65)
// ============================================================================

export type ElectionAlgorithmMode = "bully" | "quorum_term";
export type ElectionPartitionMode = "connected" | "split_2_3";

export interface ElectionNodeState {
  readonly id: string;
  readonly priority: number;
  readonly role: "leader" | "follower" | "candidate" | "down";
  readonly term: number;
  readonly partitionSide: "side_a" | "side_b";
  readonly alive: boolean;
  readonly knownLeaderId: string | null;
}

export interface LeaderElectionSnapshot {
  readonly timeMs: number;
  readonly algorithmMode: ElectionAlgorithmMode;
  readonly partitionMode: ElectionPartitionMode;
  readonly quorumRequired: number;
  readonly activeLeaderIds: ReadonlyArray<string>;
  readonly splitBrainDetected: boolean;
  readonly isFullConsensus: false;
  readonly nodes: ReadonlyArray<ElectionNodeState>;
  readonly logs: ReadonlyArray<SimEventEntry>;
}

export class LeaderElectionModel {
  private readonly prng: SeededPRNG;
  private timeMs = 0;
  private nextLogId = 1;
  private algorithmMode: ElectionAlgorithmMode = "bully";
  private partitionMode: ElectionPartitionMode = "connected";
  private nodes: ElectionNodeState[] = [];
  private logs: SimEventEntry[] = [];

  constructor(seed = 6501) {
    this.prng = new SeededPRNG(seed);
    this.reset();
  }

  public reset(): void {
    this.timeMs = 0;
    this.nextLogId = 1;
    this.partitionMode = "connected";
    this.logs = [];
    this.nodes = [1, 2, 3, 4, 5].map((priority) => ({
      id: `node-${priority}`,
      priority,
      role: priority === 5 ? "leader" : "follower",
      term: 1,
      partitionSide: priority <= 2 ? "side_a" : "side_b",
      alive: true,
      knownLeaderId: "node-5",
    }));
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.timeMs,
      "info",
      "Cluster initialized in Term 1 with node-5 as elected coordinator",
      "Leader election picks one coordinator for task/lock ownership, but does NOT by itself replicate logs or guarantee consensus durability.",
    );
  }

  public setAlgorithmMode(mode: ElectionAlgorithmMode): void {
    this.algorithmMode = mode;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.timeMs,
      "info",
      `Switched election strategy to ${mode === "bully" ? "Bully (Highest Alive ID)" : "Quorum-Term (Majority >= 3)"}`,
      mode === "bully"
        ? "Bully elects the highest reachable ID inside each connected component—without majority quorum checks, partitions cause split-brain."
        : "Quorum-Term requires >= 3/5 reachable peers to elect a leader, blocking minority partitions from crowning a second leader.",
    );
    this.recomputeElection("Strategy switched");
  }

  public setPartitionMode(mode: ElectionPartitionMode): void {
    this.partitionMode = mode;
    this.timeMs += 50;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.timeMs,
      mode === "split_2_3" ? "warn" : "success",
      mode === "split_2_3"
        ? "Network partition injected: {node-1, node-2} isolated from {node-3, node-4, node-5}"
        : "Network partition healed: all 5 nodes can communicate again",
      mode === "split_2_3"
        ? "Side A holds 2 nodes (minority) while Side B holds 3 nodes (majority)."
        : "Unified reachability lets nodes converge back to a single highest-term / highest-priority coordinator.",
    );
    this.recomputeElection(mode === "split_2_3" ? "Network split" : "Partition healed");
  }

  public toggleNodeCrash(nodeId: string): void {
    this.timeMs += 50;
    const target = this.nodes.find((n) => n.id === nodeId);
    if (!target) return;
    const nextAlive = !target.alive;
    this.nodes = this.nodes.map((n) =>
      n.id === nodeId
        ? {
            ...n,
            alive: nextAlive,
            role: nextAlive ? "follower" : "down",
            knownLeaderId: nextAlive ? n.knownLeaderId : null,
          }
        : n,
    );
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.timeMs,
      nextAlive ? "success" : "error",
      `${nodeId} ${nextAlive ? "recovered and rejoined cluster" : "crashed (heartbeat lost)"}`,
      nextAlive
        ? "Recovered node re-enters as a follower and checks for an active higher-term or higher-priority leader."
        : "Peers detect missed coordinator heartbeats and trigger a fresh election round.",
    );
    this.recomputeElection(nextAlive ? `${nodeId} recovered` : `${nodeId} crashed`);
  }

  public stepRound(): void {
    this.timeMs += 100;
    this.recomputeElection("Periodic election & heartbeat check");
  }

  private recomputeElection(reason: string): void {
    const aliveNodes = this.nodes.filter((n) => n.alive);
    if (aliveNodes.length === 0) {
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.timeMs,
        "error",
        "All nodes down — no leader can be elected",
        "Zero alive peers means cluster unavailability regardless of election algorithm.",
      );
      return;
    }

    const groups: ElectionNodeState[][] =
      this.partitionMode === "connected"
        ? [aliveNodes]
        : [
            aliveNodes.filter((n) => n.partitionSide === "side_a"),
            aliveNodes.filter((n) => n.partitionSide === "side_b"),
          ];

    const updated = new Map<string, ElectionNodeState>();
    const quorum = 3;

    for (const group of groups) {
      if (group.length === 0) continue;
      const highestTerm = Math.max(...group.map((n) => n.term));
      const nextTerm = highestTerm + 1;

      if (this.algorithmMode === "bully") {
        // Highest priority node in each connected component wins without checking quorum
        const sorted = [...group].sort((a, b) => b.priority - a.priority);
        const winner = sorted[0];
        if (winner) {
          for (const node of group) {
            updated.set(node.id, {
              ...node,
              term: nextTerm,
              role: node.id === winner.id ? "leader" : "follower",
              knownLeaderId: winner.id,
            });
          }
        }
      } else {
        // Quorum-Term requires >= 3 reachable alive nodes
        if (group.length >= quorum) {
          // Deterministic tie-broken candidate using PRNG + highest priority bias
          const jitterIdx = Math.floor(this.prng.nextFloat() * Math.min(2, group.length));
          const sorted = [...group].sort((a, b) => b.priority - a.priority);
          const winner = sorted[jitterIdx] ?? sorted[0];
          if (winner) {
            for (const node of group) {
              updated.set(node.id, {
                ...node,
                term: nextTerm,
                role: node.id === winner.id ? "leader" : "follower",
                knownLeaderId: winner.id,
              });
            }
          }
        } else {
          for (const node of group) {
            updated.set(node.id, {
              ...node,
              term: nextTerm,
              role: "candidate",
              knownLeaderId: null,
            });
          }
        }
      }
    }

    this.nodes = this.nodes.map((n) => updated.get(n.id) ?? n);
    const leaders = this.nodes.filter((n) => n.role === "leader");
    if (leaders.length > 1) {
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.timeMs,
        "error",
        `SPLIT-BRAIN (${reason}): ${leaders.map((l) => l.id).join(" & ")} both claim leadership!`,
        "Without a majority quorum check, both partition sides elected a local leader—causing conflicting writes or duplicate jobs.",
      );
    } else if (leaders.length === 1 && leaders[0]) {
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.timeMs,
        "success",
        `${reason}: ${leaders[0].id} is the sole leader (Term ${leaders[0].term})`,
        this.algorithmMode === "quorum_term"
          ? "Majority quorum (>= 3/5) prevented the minority side from electing a competing leader."
          : "All reachable nodes agreed on the highest-priority coordinator.",
      );
    } else {
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.timeMs,
        "warn",
        `${reason}: no component reached majority quorum (${quorum} nodes)`,
        "Safety preserved (no split-brain), but availability pauses until >= 3 nodes can communicate.",
      );
    }
  }

  public getSnapshot(): LeaderElectionSnapshot {
    const activeLeaderIds = this.nodes.filter((n) => n.role === "leader").map((n) => n.id);
    return {
      timeMs: this.timeMs,
      algorithmMode: this.algorithmMode,
      partitionMode: this.partitionMode,
      quorumRequired: 3,
      activeLeaderIds,
      splitBrainDetected: activeLeaderIds.length > 1,
      isFullConsensus: false,
      nodes: this.nodes,
      logs: this.logs,
    };
  }
}

// ============================================================================
// 2. Raft Consensus Model (Lesson 66)
// ============================================================================

export type RaftRole = "follower" | "candidate" | "leader" | "crashed";

export interface RaftLogEntry {
  readonly index: number;
  readonly term: number;
  readonly command: string;
}

export interface RaftNodeState {
  readonly id: string;
  readonly role: RaftRole;
  readonly currentTerm: number;
  readonly votedFor: string | null;
  readonly votesReceived: number;
  readonly electionTimeoutMs: number;
  readonly elapsedSinceContactMs: number;
  readonly partitionSide: "majority" | "minority";
  readonly log: ReadonlyArray<RaftLogEntry>;
  readonly commitIndex: number;
}

export interface RaftConsensusSnapshot {
  readonly timeMs: number;
  readonly majoritySize: number;
  readonly partitioned: boolean;
  readonly leaderId: string | null;
  readonly highestTerm: number;
  readonly highestCommitIndex: number;
  readonly nodes: ReadonlyArray<RaftNodeState>;
  readonly logs: ReadonlyArray<SimEventEntry>;
  readonly omittedProductionMechanisms: ReadonlyArray<string>;
}

export const RAFT_OMITTED_PRODUCTION_MECHANISMS: ReadonlyArray<string> = [
  "Log Compaction & Snapshotting (InstallSnapshot RPC) for bounding disk log growth.",
  "Dynamic Cluster Membership Changes (Single-Server / Joint Consensus C_old,new reconfiguration).",
  "Pre-Vote extension (prevents partitioned nodes from inflating term numbers before rejoining).",
  "ReadIndex / Leader Lease optimizations for linearizable reads without disk log appends.",
];

export class RaftConsensusModel {
  private readonly prng: SeededPRNG;
  private timeMs = 0;
  private nextLogId = 1;
  private commandSeq = 1;
  private partitioned = false;
  private nodes: RaftNodeState[] = [];
  private logs: SimEventEntry[] = [];
  private lastHeartbeatMs = 0;

  constructor(seed = 6601) {
    this.prng = new SeededPRNG(seed);
    this.reset();
  }

  private sampleTimeoutMs(): number {
    return 180 + Math.floor(this.prng.nextFloat() * 140);
  }

  public reset(): void {
    this.timeMs = 0;
    this.nextLogId = 1;
    this.commandSeq = 1;
    this.partitioned = false;
    this.lastHeartbeatMs = 0;
    this.logs = [];
    this.nodes = [1, 2, 3, 4, 5].map((i) => ({
      id: `raft-${i}`,
      role: "follower",
      currentTerm: 1,
      votedFor: null,
      votesReceived: 0,
      electionTimeoutMs: this.sampleTimeoutMs(),
      elapsedSinceContactMs: 0,
      partitionSide: i <= 3 ? "majority" : "minority",
      log: [],
      commitIndex: 0,
    }));
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      0,
      "info",
      "5-node Raft cluster booted in Term 1 (all Followers)",
      "Each follower draws a randomized election timeout (180–320 ms) from the seeded PRNG so one peer normally times out first.",
    );
  }

  private canCommunicate(a: RaftNodeState, b: RaftNodeState): boolean {
    if (a.role === "crashed" || b.role === "crashed") return false;
    if (!this.partitioned) return true;
    return a.partitionSide === b.partitionSide;
  }

  private isLogUpToDate(candidateLog: ReadonlyArray<RaftLogEntry>, voterLog: ReadonlyArray<RaftLogEntry>): boolean {
    const cLast = candidateLog[candidateLog.length - 1];
    const vLast = voterLog[voterLog.length - 1];
    const cTerm = cLast?.term ?? 0;
    const vTerm = vLast?.term ?? 0;
    if (cTerm !== vTerm) return cTerm > vTerm;
    return candidateLog.length >= voterLog.length;
  }

  public stepMs(deltaMs: number): void {
    const step = 25;
    let remaining = Math.max(0, deltaMs);
    while (remaining > 0) {
      const slice = Math.min(step, remaining);
      this.advanceTick(slice);
      remaining -= slice;
    }
  }

  private advanceTick(sliceMs: number): void {
    this.timeMs += sliceMs;

    // 1. Advance elapsed timers for non-leader, non-crashed nodes
    this.nodes = this.nodes.map((n) =>
      n.role === "crashed" || n.role === "leader"
        ? n
        : { ...n, elapsedSinceContactMs: n.elapsedSinceContactMs + sliceMs },
    );

    // 2. Active leader sends periodic heartbeats + AppendEntries replication every 50 ms
    const activeLeaders = this.nodes.filter((n) => n.role === "leader");
    if (activeLeaders.length > 0 && this.timeMs - this.lastHeartbeatMs >= 50) {
      this.lastHeartbeatMs = this.timeMs;
      for (const leader of activeLeaders) {
        this.replicateFromLeader(leader);
      }
    }

    // 3. Trigger elections for nodes whose randomized election timeout expired
    const timedOut = this.nodes.filter(
      (n) =>
        (n.role === "follower" || n.role === "candidate") &&
        n.elapsedSinceContactMs >= n.electionTimeoutMs,
    );

    for (const candidate of timedOut) {
      // Re-fetch current state in case an earlier candidate already won this tick
      const fresh = this.nodes.find((n) => n.id === candidate.id);
      if (!fresh || fresh.role === "leader" || fresh.role === "crashed") continue;
      if (fresh.elapsedSinceContactMs < fresh.electionTimeoutMs) continue;
      this.runElectionForCandidate(fresh.id);
    }
  }

  private runElectionForCandidate(candidateId: string): void {
    const startNode = this.nodes.find((n) => n.id === candidateId);
    if (!startNode || startNode.role === "crashed") return;

    const newTerm = startNode.currentTerm + 1;
    let votes = 1; // votes for itself

    this.nodes = this.nodes.map((n) =>
      n.id === candidateId
        ? {
            ...n,
            role: "candidate",
            currentTerm: newTerm,
            votedFor: candidateId,
            votesReceived: 1,
            elapsedSinceContactMs: 0,
            electionTimeoutMs: this.sampleTimeoutMs(),
          }
        : n,
    );

    const cand = this.nodes.find((n) => n.id === candidateId);
    if (!cand) return;

    for (const peer of this.nodes) {
      if (peer.id === candidateId) continue;
      if (!this.canCommunicate(cand, peer)) continue;
      if (peer.currentTerm > newTerm) {
        // Step down if a higher term is discovered
        this.nodes = this.nodes.map((n) =>
          n.id === candidateId
            ? {
                ...n,
                role: "follower",
                currentTerm: peer.currentTerm,
                votedFor: null,
                votesReceived: 0,
              }
            : n,
        );
        return;
      }

      const canVote =
        (peer.currentTerm < newTerm || peer.votedFor === null || peer.votedFor === candidateId) &&
        this.isLogUpToDate(cand.log, peer.log);

      if (canVote) {
        votes += 1;
        this.nodes = this.nodes.map((n) =>
          n.id === peer.id
            ? {
                ...n,
                role: "follower",
                currentTerm: newTerm,
                votedFor: candidateId,
                elapsedSinceContactMs: 0,
              }
            : n,
        );
      }
    }

    if (votes >= 3) {
      this.nodes = this.nodes.map((n) =>
        n.id === candidateId
          ? {
              ...n,
              role: "leader",
              currentTerm: newTerm,
              votesReceived: votes,
              elapsedSinceContactMs: 0,
            }
          : n.id !== candidateId && n.role === "leader" && this.canCommunicate(cand, n)
            ? {
                ...n,
                role: "follower",
                currentTerm: newTerm,
                votedFor: null,
                elapsedSinceContactMs: 0,
              }
            : n,
      );
      this.lastHeartbeatMs = this.timeMs;
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.timeMs,
        "success",
        `${candidateId} elected Leader for Term ${newTerm} (${votes}/5 votes)`,
        "Majority quorum (3/5) granted votes; new leader resets follower timers via periodic AppendEntries heartbeats.",
      );
    } else {
      this.nodes = this.nodes.map((n) =>
        n.id === candidateId ? { ...n, votesReceived: votes } : n,
      );
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.timeMs,
        "warn",
        `${candidateId} election in Term ${newTerm} failed (${votes}/5 votes, need 3)`,
        this.partitioned
          ? "Minority partition or crashed peers prevented reaching majority quorum (3/5)."
          : "Split vote or unreachable peers prevented majority; randomized timeouts retry in next term.",
      );
    }
  }

  private replicateFromLeader(leader: RaftNodeState): void {
    let highestPeerTerm = leader.currentTerm;
    for (const peer of this.nodes) {
      if (peer.id !== leader.id && this.canCommunicate(leader, peer) && peer.currentTerm > highestPeerTerm) {
        highestPeerTerm = peer.currentTerm;
      }
    }

    if (highestPeerTerm > leader.currentTerm) {
      this.nodes = this.nodes.map((n) =>
        n.id === leader.id
          ? {
              ...n,
              role: "follower",
              currentTerm: highestPeerTerm,
              votedFor: null,
              elapsedSinceContactMs: 0,
            }
          : n,
      );
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.timeMs,
        "warn",
        `Stale leader ${leader.id} (Term ${leader.currentTerm}) deposed by Term ${highestPeerTerm}`,
        "AppendEntries reply carried a higher term, forcing the old leader to step down immediately.",
      );
      return;
    }

    // Replicate leader log to reachable followers and overwrite conflicting uncommitted tails
    let replicatedCount = 1; // leader itself
    this.nodes = this.nodes.map((peer) => {
      if (peer.id === leader.id) return peer;
      if (!this.canCommunicate(leader, peer)) return peer;

      replicatedCount += 1;
      return {
        ...peer,
        role: "follower",
        currentTerm: leader.currentTerm,
        votedFor: peer.currentTerm === leader.currentTerm ? peer.votedFor : null,
        elapsedSinceContactMs: 0,
        log: [...leader.log],
        commitIndex: leader.commitIndex,
      };
    });

    // Advance commitIndex only if majority (3) holds entries AND highest replicated entry is from currentTerm
    if (replicatedCount >= 3 && leader.log.length > leader.commitIndex) {
      const lastEntry = leader.log[leader.log.length - 1];
      if (lastEntry && lastEntry.term === leader.currentTerm) {
        const nextCommit = leader.log.length;
        this.nodes = this.nodes.map((n) =>
          n.id === leader.id || (this.canCommunicate(leader, n) && n.log.length >= nextCommit)
            ? { ...n, commitIndex: nextCommit }
            : n,
        );
        this.nextLogId = appendLog(
          this.logs,
          this.nextLogId,
          this.timeMs,
          "success",
          `Committed log index #${nextCommit} (${lastEntry.command}) in Term ${leader.currentTerm}`,
          `Replicated on ${replicatedCount}/5 nodes (>= majority 3) with currentTerm=${leader.currentTerm}, satisfying Raft commit safety.`,
        );
      }
    }
  }

  public submitClientCommand(commandLabel?: string): boolean {
    this.timeMs += 10;
    const leaders = this.nodes.filter((n) => n.role === "leader");
    // Prefer majority-side leader if partitioned
    const targetLeader =
      leaders.find((l) => !this.partitioned || l.partitionSide === "majority") ?? leaders[0];
    if (!targetLeader) {
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.timeMs,
        "error",
        "Client write rejected: no elected Raft leader available",
        "Wait for an election timeout to elect a leader with majority quorum first.",
      );
      return false;
    }

    const cmd = commandLabel ?? `SET x=${this.commandSeq}`;
    this.commandSeq += 1;
    const newEntry: RaftLogEntry = {
      index: targetLeader.log.length + 1,
      term: targetLeader.currentTerm,
      command: cmd,
    };

    this.nodes = this.nodes.map((n) =>
      n.id === targetLeader.id ? { ...n, log: [...n.log, newEntry] } : n,
    );

    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.timeMs,
      "info",
      `${targetLeader.id} appended uncommitted entry #${newEntry.index} ("${cmd}", Term ${newEntry.term})`,
      "Entry stays uncommitted until AppendEntries replicates it to at least 3/5 nodes.",
    );

    const updatedLeader = this.nodes.find((n) => n.id === targetLeader.id);
    if (updatedLeader) {
      this.replicateFromLeader(updatedLeader);
    }
    return true;
  }

  public triggerSplitVote(): void {
    this.timeMs += 20;
    const aliveFollowers = this.nodes.filter((n) => n.role !== "crashed");
    const first = aliveFollowers[0];
    const second = aliveFollowers[1];
    if (!first || !second) return;

    const newTerm = Math.max(...this.nodes.map((n) => n.currentTerm)) + 1;
    this.nodes = this.nodes.map((n) => {
      if (n.id === first.id) {
        return {
          ...n,
          role: "candidate",
          currentTerm: newTerm,
          votedFor: first.id,
          votesReceived: 2,
          elapsedSinceContactMs: 0,
          electionTimeoutMs: this.sampleTimeoutMs(),
        };
      }
      if (n.id === second.id) {
        return {
          ...n,
          role: "candidate",
          currentTerm: newTerm,
          votedFor: second.id,
          votesReceived: 2,
          elapsedSinceContactMs: 0,
          electionTimeoutMs: this.sampleTimeoutMs(),
        };
      }
      if (n.role === "crashed") return n;
      return {
        ...n,
        role: "follower",
        currentTerm: newTerm,
        votedFor: n.id === "raft-3" ? first.id : n.id === "raft-4" ? second.id : null,
        elapsedSinceContactMs: 0,
      };
    });

    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.timeMs,
      "warn",
      `Split Vote in Term ${newTerm}: ${first.id} (2 votes) vs ${second.id} (2 votes)`,
      "Neither candidate reached majority (3/5). Randomized election timeouts break the tie in Term " + (newTerm + 1) + ".",
    );
  }

  public toggleCrashNode(nodeId: string): void {
    this.timeMs += 15;
    const target = this.nodes.find((n) => n.id === nodeId);
    if (!target) return;
    const crashing = target.role !== "crashed";
    this.nodes = this.nodes.map((n) =>
      n.id === nodeId
        ? {
            ...n,
            role: crashing ? "crashed" : "follower",
            elapsedSinceContactMs: 0,
            votesReceived: 0,
          }
        : n,
    );
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.timeMs,
      crashing ? "error" : "success",
      `${nodeId} ${crashing ? "crashed" : "recovered as Follower"}`,
      crashing
        ? "If a leader crashes, followers time out and elect a new leader from peers holding all committed entries."
        : "Recovered node syncs missed committed entries from the active leader via AppendEntries.",
    );
  }

  public togglePartition(): void {
    this.partitioned = !this.partitioned;
    this.timeMs += 20;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.timeMs,
      this.partitioned ? "warn" : "success",
      this.partitioned
        ? "Partition active: {raft-1, raft-2, raft-3} (majority) split from {raft-4, raft-5} (minority)"
        : "Partition healed: all 5 Raft nodes reconnected",
      this.partitioned
        ? "Minority {raft-4, raft-5} can never reach 3 votes and cannot commit writes; majority {raft-1..3} remains available."
        : "Any stale leader or diverging uncommitted tail on the minority side steps down and converges to the majority leader's log.",
    );
  }

  public getSnapshot(): RaftConsensusSnapshot {
    const leader = this.nodes.find((n) => n.role === "leader") ?? null;
    return {
      timeMs: this.timeMs,
      majoritySize: 3,
      partitioned: this.partitioned,
      leaderId: leader?.id ?? null,
      highestTerm: Math.max(...this.nodes.map((n) => n.currentTerm)),
      highestCommitIndex: Math.max(...this.nodes.map((n) => n.commitIndex)),
      nodes: this.nodes,
      logs: this.logs,
      omittedProductionMechanisms: RAFT_OMITTED_PRODUCTION_MECHANISMS,
    };
  }
}

// ============================================================================
// 3. Heartbeat & Failure Detection Model (Lesson 67)
// ============================================================================

export type FailureDetectorState = "ALIVE" | "SUSPECTED" | "CONFIRMED_DEAD";

export interface FailureDetectorSnapshot {
  readonly timeMs: number;
  readonly state: FailureDetectorState;
  readonly targetCrashed: boolean;
  readonly gcPauseRemainingMs: number;
  readonly silenceDurationMs: number;
  readonly heartbeatIntervalMs: number;
  readonly suspicionThresholdMs: number;
  readonly confirmDeadTimeoutMs: number;
  readonly phiScore: number;
  readonly phiThreshold: number;
  readonly heartbeatsReceived: number;
  readonly falseSuspicions: number;
  readonly falseConfirmations: number;
  readonly trueCrashDetections: number;
  readonly timeline: ReadonlyArray<{
    readonly timeMs: number;
    readonly event: "heartbeat" | "missed" | "suspected" | "confirmed_dead" | "recovered";
    readonly phi: number;
  }>;
  readonly logs: ReadonlyArray<SimEventEntry>;
}

export class FailureDetectorModel {
  private readonly prng: SeededPRNG;
  private timeMs = 0;
  private nextLogId = 1;
  private state: FailureDetectorState = "ALIVE";
  private targetCrashed = false;
  private gcPauseRemainingMs = 0;
  private silenceDurationMs = 0;
  private heartbeatIntervalMs = 100;
  private suspicionThresholdMs = 250;
  private confirmDeadTimeoutMs = 650;
  private networkJitterMs = 20;
  private phiThreshold = 4.0;
  private heartbeatsReceived = 0;
  private falseSuspicions = 0;
  private falseConfirmations = 0;
  private trueCrashDetections = 0;
  private nextHeartbeatDueMs = 100;
  private timeline: Array<{
    readonly timeMs: number;
    readonly event: "heartbeat" | "missed" | "suspected" | "confirmed_dead" | "recovered";
    readonly phi: number;
  }> = [];
  private logs: SimEventEntry[] = [];

  constructor(seed = 6701) {
    this.prng = new SeededPRNG(seed);
    this.reset();
  }

  public reset(): void {
    this.timeMs = 0;
    this.nextLogId = 1;
    this.state = "ALIVE";
    this.targetCrashed = false;
    this.gcPauseRemainingMs = 0;
    this.silenceDurationMs = 0;
    this.heartbeatsReceived = 0;
    this.falseSuspicions = 0;
    this.falseConfirmations = 0;
    this.trueCrashDetections = 0;
    this.nextHeartbeatDueMs = this.heartbeatIntervalMs;
    this.timeline = [];
    this.logs = [];
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      0,
      "info",
      "Failure detector monitoring worker-1 (100 ms heartbeat)",
      "Distinguishes transient SUSPECTED silence (e.g., GC pause) from CONFIRMED_DEAD failure before triggering expensive failover.",
    );
  }

  public configure(opts: {
    readonly suspicionThresholdMs?: number;
    readonly confirmDeadTimeoutMs?: number;
    readonly networkJitterMs?: number;
  }): void {
    if (opts.suspicionThresholdMs !== undefined) {
      this.suspicionThresholdMs = Math.max(120, opts.suspicionThresholdMs);
    }
    if (opts.confirmDeadTimeoutMs !== undefined) {
      this.confirmDeadTimeoutMs = Math.max(this.suspicionThresholdMs + 100, opts.confirmDeadTimeoutMs);
    }
    if (opts.networkJitterMs !== undefined) {
      this.networkJitterMs = Math.max(0, opts.networkJitterMs);
    }
  }

  public injectGcPause(durationMs: number): void {
    this.gcPauseRemainingMs = Math.max(100, durationMs);
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.timeMs,
      "warn",
      `Injected ${durationMs} ms Stop-The-World GC pause on worker-1`,
      "Worker freezes temporarily and stops sending heartbeats, testing whether detector merely suspects or prematurely kills it.",
    );
  }

  public toggleCrash(): void {
    this.targetCrashed = !this.targetCrashed;
    if (!this.targetCrashed) {
      this.silenceDurationMs = 0;
      this.state = "ALIVE";
      this.nextHeartbeatDueMs = this.timeMs + 50;
      this.timeline.push({ timeMs: this.timeMs, event: "recovered", phi: 0 });
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.timeMs,
        "success",
        "worker-1 restarted and resumed heartbeats (ALIVE)",
        "Fresh heartbeat resets silence duration and Phi suspicion back to baseline.",
      );
    } else {
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.timeMs,
        "error",
        "Injected permanent process crash on worker-1",
        "Heartbeats stop permanently; detector must escalate ALIVE -> SUSPECTED -> CONFIRMED_DEAD.",
      );
    }
  }

  private computePhi(silenceMs: number): number {
    const scale = Math.max(40, this.heartbeatIntervalMs + this.networkJitterMs * 0.5);
    return Number((silenceMs / scale).toFixed(2));
  }

  public stepMs(deltaMs: number): void {
    const step = 50;
    let remaining = Math.max(0, deltaMs);
    while (remaining > 0) {
      const slice = Math.min(step, remaining);
      this.advanceTick(slice);
      remaining -= slice;
    }
  }

  private advanceTick(sliceMs: number): void {
    this.timeMs += sliceMs;

    if (this.gcPauseRemainingMs > 0) {
      this.gcPauseRemainingMs = Math.max(0, this.gcPauseRemainingMs - sliceMs);
    }

    const canEmitHeartbeat = !this.targetCrashed && this.gcPauseRemainingMs === 0;
    if (canEmitHeartbeat && this.timeMs >= this.nextHeartbeatDueMs) {
      const jitter = Math.round((this.prng.nextFloat() - 0.5) * this.networkJitterMs);
      this.nextHeartbeatDueMs = this.timeMs + Math.max(40, this.heartbeatIntervalMs + jitter);
      const wasSuspected = this.state === "SUSPECTED";
      this.silenceDurationMs = 0;
      this.state = "ALIVE";
      this.heartbeatsReceived += 1;
      this.timeline.push({
        timeMs: this.timeMs,
        event: wasSuspected ? "recovered" : "heartbeat",
        phi: 0,
      });
      if (wasSuspected) {
        this.nextLogId = appendLog(
          this.logs,
          this.nextLogId,
          this.timeMs,
          "success",
          "worker-1 heartbeat resumed after pause -> recovered from SUSPECTED to ALIVE",
          "Keeping a suspicion window prevented unnecessary shard migration or split-brain failover.",
        );
      }
    } else {
      this.silenceDurationMs += sliceMs;
      const phi = this.computePhi(this.silenceDurationMs);
      if (
        this.state === "ALIVE" &&
        this.silenceDurationMs >= this.suspicionThresholdMs
      ) {
        this.state = "SUSPECTED";
        if (!this.targetCrashed) {
          this.falseSuspicions += 1;
        }
        this.timeline.push({ timeMs: this.timeMs, event: "suspected", phi });
        this.nextLogId = appendLog(
          this.logs,
          this.nextLogId,
          this.timeMs,
          "warn",
          `worker-1 marked SUSPECTED (silence ${this.silenceDurationMs} ms, phi=${phi})`,
          "Soft suspicion pauses new traffic without permanently evicting state; awaits confirmation or recovery.",
        );
      } else if (
        this.state === "SUSPECTED" &&
        this.silenceDurationMs >= this.confirmDeadTimeoutMs
      ) {
        this.state = "CONFIRMED_DEAD";
        if (this.targetCrashed) {
          this.trueCrashDetections += 1;
        } else {
          this.falseConfirmations += 1;
        }
        this.timeline.push({ timeMs: this.timeMs, event: "confirmed_dead", phi });
        this.nextLogId = appendLog(
          this.logs,
          this.nextLogId,
          this.timeMs,
          "error",
          `worker-1 CONFIRMED_DEAD (silence ${this.silenceDurationMs} ms >= ${this.confirmDeadTimeoutMs} ms)`,
          this.targetCrashed
            ? "Sustained timeout confirmed genuine crash; cluster can now fence and failover safely."
            : "Timeout was set too tight relative to the GC pause—causing a false-positive node eviction!",
        );
      } else if (this.silenceDurationMs > 0 && this.silenceDurationMs % 150 === 0) {
        this.timeline.push({ timeMs: this.timeMs, event: "missed", phi });
      }
    }

    if (this.timeline.length > 24) {
      this.timeline.splice(0, this.timeline.length - 24);
    }
  }

  public getSnapshot(): FailureDetectorSnapshot {
    const phi = this.computePhi(this.silenceDurationMs);
    return {
      timeMs: this.timeMs,
      state: this.state,
      targetCrashed: this.targetCrashed,
      gcPauseRemainingMs: this.gcPauseRemainingMs,
      silenceDurationMs: this.silenceDurationMs,
      heartbeatIntervalMs: this.heartbeatIntervalMs,
      suspicionThresholdMs: this.suspicionThresholdMs,
      confirmDeadTimeoutMs: this.confirmDeadTimeoutMs,
      phiScore: phi,
      phiThreshold: this.phiThreshold,
      heartbeatsReceived: this.heartbeatsReceived,
      falseSuspicions: this.falseSuspicions,
      falseConfirmations: this.falseConfirmations,
      trueCrashDetections: this.trueCrashDetections,
      timeline: this.timeline,
      logs: this.logs,
    };
  }
}

// ============================================================================
// 4. Vector Clocks & Causality Model (Lesson 68)
// ============================================================================

export type VectorNodeId = "A" | "B" | "C";
export type CausalRelation = "happens_before" | "happens_after" | "concurrent" | "equal";

export interface VectorEventRecord {
  readonly id: string;
  readonly nodeId: VectorNodeId;
  readonly label: string;
  readonly vector: readonly [number, number, number];
  readonly kind: "local" | "send" | "receive";
  readonly stepSeq: number;
}

export interface PendingVectorMessage {
  readonly id: string;
  readonly from: VectorNodeId;
  readonly to: VectorNodeId;
  readonly label: string;
  readonly senderVector: readonly [number, number, number];
}

export interface VectorClockSnapshot {
  readonly clocks: Record<VectorNodeId, readonly [number, number, number]>;
  readonly events: ReadonlyArray<VectorEventRecord>;
  readonly inFlightMessages: ReadonlyArray<PendingVectorMessage>;
  readonly concurrentPairsCount: number;
  readonly logs: ReadonlyArray<SimEventEntry>;
}

export function compareVectorClocks(
  v1: readonly [number, number, number],
  v2: readonly [number, number, number],
): CausalRelation {
  const le12 = v1[0] <= v2[0] && v1[1] <= v2[1] && v1[2] <= v2[2];
  const le21 = v2[0] <= v1[0] && v2[1] <= v1[1] && v2[2] <= v1[2];
  if (le12 && le21) return "equal";
  if (le12) return "happens_before";
  if (le21) return "happens_after";
  return "concurrent";
}

export class VectorClockClusterModel {
  private clocks: Record<VectorNodeId, [number, number, number]> = {
    A: [0, 0, 0],
    B: [0, 0, 0],
    C: [0, 0, 0],
  };
  private events: VectorEventRecord[] = [];
  private inFlight: PendingVectorMessage[] = [];
  private logs: SimEventEntry[] = [];
  private stepSeq = 1;
  private msgSeq = 1;
  private nextLogId = 1;

  constructor() {
    this.reset();
  }

  private nodeIndex(id: VectorNodeId): 0 | 1 | 2 {
    if (id === "A") return 0;
    if (id === "B") return 1;
    return 2;
  }

  public reset(): void {
    this.clocks = { A: [0, 0, 0], B: [0, 0, 0], C: [0, 0, 0] };
    this.events = [];
    this.inFlight = [];
    this.logs = [];
    this.stepSeq = 1;
    this.msgSeq = 1;
    this.nextLogId = 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      0,
      "info",
      "Vector clock cluster initialized: A=[0,0,0], B=[0,0,0], C=[0,0,0]",
      "Each replica maintains an integer counter for every peer so causal order and concurrent conflicts are detectable without wall clocks.",
    );
  }

  public recordLocalEvent(nodeId: VectorNodeId, label = "Local write"): VectorEventRecord {
    const idx = this.nodeIndex(nodeId);
    this.clocks[nodeId][idx] += 1;
    const snap: [number, number, number] = [...this.clocks[nodeId]];
    const rec: VectorEventRecord = {
      id: `ev-${this.stepSeq}`,
      nodeId,
      label,
      vector: snap,
      kind: "local",
      stepSeq: this.stepSeq,
    };
    this.stepSeq += 1;
    this.events.push(rec);
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.stepSeq * 10,
      "info",
      `${rec.id} on Node ${nodeId} ("${label}") -> VC=[${snap.join(",")}]`,
      `Local event increments Node ${nodeId}'s own slot without touching peer slots.`,
    );
    return rec;
  }

  public sendMessage(from: VectorNodeId, to: VectorNodeId, label = "Sync"): PendingVectorMessage {
    const idx = this.nodeIndex(from);
    this.clocks[from][idx] += 1;
    const snap: [number, number, number] = [...this.clocks[from]];
    const ev: VectorEventRecord = {
      id: `ev-${this.stepSeq}`,
      nodeId: from,
      label: `Send ${from}->${to}: ${label}`,
      vector: snap,
      kind: "send",
      stepSeq: this.stepSeq,
    };
    this.stepSeq += 1;
    this.events.push(ev);

    const msg: PendingVectorMessage = {
      id: `msg-${this.msgSeq}`,
      from,
      to,
      label,
      senderVector: snap,
    };
    this.msgSeq += 1;
    this.inFlight.push(msg);

    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.stepSeq * 10,
      "info",
      `${from} sent "${label}" to ${to} carrying VC=[${snap.join(",")}]`,
      "Message carries sender's causal history so the receiver can merge knowledge upon delivery.",
    );
    return msg;
  }

  public deliverMessage(messageId: string): VectorEventRecord | null {
    const idxMsg = this.inFlight.findIndex((m) => m.id === messageId);
    if (idxMsg === -1) return null;
    const msg = this.inFlight[idxMsg];
    if (!msg) return null;
    this.inFlight.splice(idxMsg, 1);

    const receiver = msg.to;
    const rIdx = this.nodeIndex(receiver);
    const cur = this.clocks[receiver];
    this.clocks[receiver] = [
      Math.max(cur[0], msg.senderVector[0]),
      Math.max(cur[1], msg.senderVector[1]),
      Math.max(cur[2], msg.senderVector[2]),
    ];
    this.clocks[receiver][rIdx] += 1;
    const merged: [number, number, number] = [...this.clocks[receiver]];

    const rec: VectorEventRecord = {
      id: `ev-${this.stepSeq}`,
      nodeId: receiver,
      label: `Recv ${msg.from}->${receiver}: ${msg.label}`,
      vector: merged,
      kind: "receive",
      stepSeq: this.stepSeq,
    };
    this.stepSeq += 1;
    this.events.push(rec);

    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.stepSeq * 10,
      "success",
      `${receiver} delivered ${msg.id} -> merged VC=[${merged.join(",")}]`,
      `Took element-wise max with [${msg.senderVector.join(",")}] and incremented ${receiver}'s own counter.`,
    );
    return rec;
  }

  public loadConcurrentConflictPreset(): void {
    this.reset();
    this.recordLocalEvent("A", "Cart v1 created");
    const msg = this.sendMessage("A", "B", "Replicate Cart v1");
    this.deliverMessage(msg.id);
    // Now A and B both write independently without syncing!
    this.recordLocalEvent("A", "Add Item X (offline)");
    this.recordLocalEvent("B", "Add Item Y (offline)");
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.stepSeq * 10,
      "warn",
      "Concurrent divergent writes created on A and B!",
      "Neither vector dominates the other, flagging a true causal conflict for sibling/CRDT merge.",
    );
  }

  public getSnapshot(): VectorClockSnapshot {
    let concurrentPairs = 0;
    for (let i = 0; i < this.events.length; i += 1) {
      for (let j = i + 1; j < this.events.length; j += 1) {
        const a = this.events[i];
        const b = this.events[j];
        if (a && b && compareVectorClocks(a.vector, b.vector) === "concurrent") {
          concurrentPairs += 1;
        }
      }
    }
    return {
      clocks: {
        A: [...this.clocks.A],
        B: [...this.clocks.B],
        C: [...this.clocks.C],
      },
      events: this.events,
      inFlightMessages: this.inFlight,
      concurrentPairsCount: concurrentPairs,
      logs: this.logs,
    };
  }
}
