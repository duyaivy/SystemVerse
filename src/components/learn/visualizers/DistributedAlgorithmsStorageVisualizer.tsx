"use client";

import * as React from "react";
import {
  ArrowRight,
  Crown,
  Database,
  Filter,
  GitBranch,
  HardDrive,
  HeartPulse,
  Layers,
  Lock,
  Plus,
  Send,
  ShieldAlert,
  Skull,
  Split,
} from "lucide-react";
import {
  BloomFilterModel,
  DistributedLockFencingModel,
  FailureDetectorModel,
  LeaderElectionModel,
  LsmTreeStorageModel,
  RaftConsensusModel,
  VectorClockClusterModel,
  WriteAheadLogModel,
  compareVectorClocks,
  type CausalRelation,
  type ElectionAlgorithmMode,
  type VectorNodeId,
} from "@/engine";
import type { StepScenarioKey } from "@/content/schemas/lesson";
import { tBi, type Locale } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  SharedSimulationControls,
  SimulationEventLogPanel,
  VisualizerChallengeBanner,
  type VisualizerSpeed,
} from "./SharedSimulationControls";

export interface DistributedAlgorithmsStorageVisualizerProps {
  readonly scenarioKey: StepScenarioKey;
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}

const RAFT_OMITTED_VI_MAP: Record<string, string> = {
  "Log Compaction & Snapshotting (InstallSnapshot RPC) for bounding disk log growth.":
    "Nén Log & Tạo Snapshot (InstallSnapshot RPC) để giới hạn dung lượng log trên đĩa.",
  "Dynamic Cluster Membership Changes (Single-Server / Joint Consensus C_old,new reconfiguration).":
    "Thay đổi thành viên cụm động (Single-Server / tái cấu hình Joint Consensus C_old,new).",
  "Pre-Vote extension (prevents partitioned nodes from inflating term numbers before rejoining).":
    "Phần mở rộng Pre-Vote (ngăn node bị phân vùng đẩy số Term tăng vọt trước khi gia nhập lại).",
  "ReadIndex / Leader Lease optimizations for linearizable reads without disk log appends.":
    "Tối ưu ReadIndex / Leader Lease cho phép đọc tuyến tính (linearizable read) mà không cần ghi thêm vào log đĩa.",
};

function localizeRaftOmitted(item: string, locale: Locale): string {
  if (locale === "vi") {
    return RAFT_OMITTED_VI_MAP[item] ?? item;
  }
  return item;
}

function formatNodeRole(role: string, locale: Locale): string {
  switch (role) {
    case "leader":
      return "Leader";
    case "candidate":
      return "Candidate";
    case "follower":
      return "Follower";
    case "crashed":
      return tBi(locale, "SẬP", "CRASHED");
    default:
      return role;
  }
}

function formatLockClientState(state: string, locale: Locale): string {
  switch (state) {
    case "idle":
      return tBi(locale, "Rảnh (idle)", "idle");
    case "holding_lease":
      return tBi(locale, "Đang giữ Lease", "holding_lease");
    case "gc_paused":
      return tBi(locale, "Tạm dừng GC (gc_paused)", "gc_paused");
    case "writing_ok":
      return tBi(locale, "Ghi thành công (writing_ok)", "writing_ok");
    case "stale_blocked":
      return tBi(locale, "Bị chặn do lỗi thời (stale_blocked)", "stale_blocked");
    case "stale_corrupted":
      return tBi(locale, "Ghi đè làm hỏng dữ liệu (stale_corrupted)", "stale_corrupted");
    default:
      return state;
  }
}

function formatBloomClassification(classification: string, locale: Locale): string {
  switch (classification) {
    case "true_positive":
      return tBi(locale, "DƯƠNG TÍNH THẬT (True Positive)", "TRUE POSITIVE");
    case "false_positive":
      return tBi(locale, "DƯƠNG TÍNH GIẢ (False Positive)", "FALSE POSITIVE");
    case "true_negative":
      return tBi(locale, "ÂM TÍNH THẬT (Chắc chắn không tồn tại)", "TRUE NEGATIVE");
    default:
      return classification.replace("_", " ").toUpperCase();
  }
}

// ============================================================================
// 1. Leader Election Panel (Lesson 65)
// ============================================================================

function LeaderElectionPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const locale = useLocale();
  const modelRef = React.useRef<LeaderElectionModel | null>(null);
  if (!modelRef.current) modelRef.current = new LeaderElectionModel(6501);

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const [playing, setPlaying] = React.useState(false);
  const [speed, setSpeed] = React.useState<VisualizerSpeed>(1);
  const [sawSplitBrain, setSawSplitBrain] = React.useState(false);

  const sync = React.useCallback(() => {
    const next = modelRef.current!.getSnapshot();
    setSnap(next);
    if (next.splitBrainDetected) {
      setSawSplitBrain(true);
    }
  }, []);

  React.useEffect(() => {
    if (!playing) return;
    const ms = Math.max(200, Math.round(900 / speed));
    const timer = window.setInterval(() => {
      modelRef.current!.stepRound();
      sync();
    }, ms);
    return () => window.clearInterval(timer);
  }, [playing, speed, sync]);

  const challengeMetNow =
    sawSplitBrain &&
    snap.partitionMode === "split_2_3" &&
    snap.algorithmMode === "quorum_term" &&
    snap.activeLeaderIds.length === 1;

  React.useEffect(() => {
    if (challengeMetNow && !challengePassed) {
      onChallengePassed();
    }
  }, [challengeMetNow, challengePassed, onChallengePassed]);

  const setAlgorithm = (mode: ElectionAlgorithmMode): void => {
    modelRef.current!.setAlgorithmMode(mode);
    sync();
  };

  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      <SharedSimulationControls
        title={tBi(
          locale,
          "Lab Điều phối Cụm & Split-Brain",
          "Cluster Coordinator & Split-Brain Lab",
        )}
        seed={6501}
        timeLabel={`${snap.timeMs} ms`}
        playing={playing}
        speed={speed}
        healthBadge={
          snap.splitBrainDetected
            ? {
                label: tBi(
                  locale,
                  `SPLIT-BRAIN (${snap.activeLeaderIds.length} Leader)`,
                  `SPLIT-BRAIN (${snap.activeLeaderIds.length} Leaders)`,
                ),
                tone: "critical",
              }
            : snap.activeLeaderIds.length === 1
              ? {
                  label: `1 Leader (${snap.activeLeaderIds[0]})`,
                  tone: "healthy",
                }
              : {
                  label: tBi(locale, "Chưa có Quorum Leader", "No Quorum Leader"),
                  tone: "degraded",
                }
        }
        onTogglePlay={() => setPlaying((p) => !p)}
        onStep={() => {
          modelRef.current!.stepRound();
          sync();
        }}
        onReset={() => {
          setPlaying(false);
          setSawSplitBrain(false);
          modelRef.current!.reset();
          sync();
        }}
        onSpeedChange={setSpeed}
      />

      <div className="p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={snap.algorithmMode === "bully" ? "default" : "outline"}
            onClick={() => setAlgorithm("bully")}
            className="h-7 text-xs"
          >
            {tBi(
              locale,
              "Bully (ID cao nhất có thể kết nối)",
              "Bully (Highest Reachable ID)",
            )}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={snap.algorithmMode === "quorum_term" ? "default" : "outline"}
            onClick={() => setAlgorithm("quorum_term")}
            className="h-7 text-xs"
          >
            {tBi(locale, "Quorum-Term (Đa số >= 3)", "Quorum-Term (Majority >= 3)")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={snap.partitionMode === "split_2_3" ? "danger" : "outline"}
            onClick={() => {
              modelRef.current!.setPartitionMode(
                snap.partitionMode === "connected" ? "split_2_3" : "connected",
              );
              sync();
            }}
            className="h-7 gap-1 text-xs"
          >
            <Split className="h-3 w-3" />
            {snap.partitionMode === "split_2_3"
              ? tBi(locale, "Hàn gắn phân vùng 2|3", "Heal 2|3 Partition")
              : tBi(locale, "Tạo phân vùng 2|3", "Inject 2|3 Partition")}
          </Button>
        </div>

        {/* Cluster Topology View */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {(["side_a", "side_b"] as const).map((side) => {
            const sideNodes = snap.nodes.filter((n) => n.partitionSide === side);
            const label =
              side === "side_a"
                ? tBi(locale, "Vùng A (Thiểu số: 2 node)", "Zone A (Minority: 2 nodes)")
                : tBi(locale, "Vùng B (Đa số: 3 node)", "Zone B (Majority: 3 nodes)");
            return (
              <div
                key={side}
                className={cn(
                  "rounded-md border p-3 space-y-2",
                  snap.partitionMode === "split_2_3"
                    ? "border-warning/40 bg-warning-muted/5"
                    : "border-border bg-background/60",
                )}
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-foreground">{label}</span>
                  <Badge variant="muted" className="text-[10px]">
                    {sideNodes.filter((n) => n.alive).length} {tBi(locale, "đang sống", "alive")}
                  </Badge>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {sideNodes.map((node) => (
                    <div
                      key={node.id}
                      className={cn(
                        "rounded border p-2 text-xs space-y-1.5",
                        !node.alive
                          ? "border-danger/40 bg-danger-muted/10 opacity-75"
                          : node.role === "leader"
                            ? "border-accent bg-accent-muted/30"
                            : "border-border bg-surface",
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold font-mono-tabular">{node.id}</span>
                        <Badge
                          variant={
                            !node.alive
                              ? "danger"
                              : node.role === "leader"
                                ? "accent"
                                : node.role === "candidate"
                                  ? "warning"
                                  : "muted"
                          }
                          className="text-[10px] uppercase"
                        >
                          {node.role === "leader" && <Crown className="mr-1 h-2.5 w-2.5" />}
                          {!node.alive ? tBi(locale, "SẬP", "DOWN") : formatNodeRole(node.role, locale)}
                        </Badge>
                      </div>
                      <div className="flex justify-between font-mono-tabular text-[10px] text-muted-foreground">
                        <span>Term {node.term}</span>
                        <span>
                          Leader: {node.knownLeaderId ?? tBi(locale, "chưa có", "none")}
                        </span>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          modelRef.current!.toggleNodeCrash(node.id);
                          sync();
                        }}
                        className="h-6 w-full text-[10px]"
                      >
                        {node.alive
                          ? tBi(locale, "Đánh sập Node", "Crash Node")
                          : tBi(locale, "Khôi phục Node", "Recover Node")}
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div className="rounded border border-accent/30 bg-accent-muted/15 px-3 py-2 text-[11px] text-muted-foreground">
          <span className="font-semibold text-foreground">
            {tBi(locale, "Lưu ý ranh giới: ", "Boundary Note: ")}
          </span>
          {tBi(
            locale,
            "Bầu chọn Leader chọn một điều phối viên đang hoạt động (ví dụ: nắm quyền cron/scheduler), điều này ",
            "Leader election selects one active coordinator (e.g., for cron/scheduler ownership), which is ",
          )}
          <strong className="text-foreground">
            {tBi(
              locale,
              "không tương đương với đồng thuận phân tán (distributed consensus)",
              "not equivalent to distributed consensus",
            )}
          </strong>
          {tBi(
            locale,
            "—nếu thiếu quorum log sao chép và Fencing Token, một leader lỗi thời vẫn có thể làm hỏng dữ liệu.",
            "—without replicated log quorums and fencing tokens, a stale leader can still corrupt data.",
          )}
        </div>

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle={tBi(
            locale,
            "Đã vượt qua thử thách Split-Brain & An toàn Quorum",
            "Split-Brain & Quorum Safety Challenge Passed",
          )}
          pendingTitle={tBi(
            locale,
            "Thử thách: Kích hoạt Split-Brain, sau đó áp dụng An toàn Quorum",
            "Challenge: Trigger Split-Brain, Then Enforce Quorum Safety",
          )}
          description={tBi(
            locale,
            "1) Tạo phân vùng 2|3 khi đang ở chế độ Bully để quan sát 2 Leader (Split-Brain). 2) Chuyển sang Quorum-Term khi vẫn đang phân vùng để chỉ còn 1 Leader tồn tại ở nhóm đa số 3 node.",
            "1) Inject the 2|3 partition while in Bully mode to observe 2 leaders (Split-Brain). 2) Switch to Quorum-Term while partitioned so only 1 leader survives in the 3-node majority.",
          )}
        />
      </div>
    </div>
  );
}

// ============================================================================
// 2. Raft Consensus Panel (Lesson 66)
// ============================================================================

function RaftConsensusPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const locale = useLocale();
  const modelRef = React.useRef<RaftConsensusModel | null>(null);
  if (!modelRef.current) modelRef.current = new RaftConsensusModel(6601);

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const [playing, setPlaying] = React.useState(false);
  const [speed, setSpeed] = React.useState<VisualizerSpeed>(1);

  const sync = React.useCallback(() => {
    setSnap(modelRef.current!.getSnapshot());
  }, []);

  React.useEffect(() => {
    if (!playing) return;
    const ms = Math.max(60, Math.round(220 / speed));
    const timer = window.setInterval(() => {
      modelRef.current!.stepMs(50);
      sync();
    }, ms);
    return () => window.clearInterval(timer);
  }, [playing, speed, sync]);

  const majorityCommittedDuringPartition =
    snap.partitioned && snap.leaderId !== null && snap.highestCommitIndex >= 2;

  const challengeMetNow =
    snap.leaderId !== null &&
    snap.highestCommitIndex >= 2 &&
    (snap.partitioned || majorityCommittedDuringPartition || snap.highestTerm >= 2);

  React.useEffect(() => {
    if (challengeMetNow && !challengePassed) {
      onChallengePassed();
    }
  }, [challengeMetNow, challengePassed, onChallengePassed]);

  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      <SharedSimulationControls
        title={tBi(
          locale,
          "Cụm đồng thuận Raft (Term, Bầu chọn & An toàn Commit Log)",
          "Raft Consensus Cluster (Terms, Elections & Log Commit Safety)",
        )}
        seed={6601}
        timeLabel={`${snap.timeMs} ms · Term ${snap.highestTerm}`}
        playing={playing}
        speed={speed}
        healthBadge={
          snap.leaderId
            ? {
                label: `Leader: ${snap.leaderId} · Commit #${snap.highestCommitIndex}`,
                tone: "healthy",
              }
            : {
                label: tBi(
                  locale,
                  "Đang bầu Leader (Chưa có Leader)",
                  "Electing Leader (No Leader)",
                ),
                tone: "degraded",
              }
        }
        onTogglePlay={() => setPlaying((p) => !p)}
        onStep={() => {
          modelRef.current!.stepMs(75);
          sync();
        }}
        onReset={() => {
          setPlaying(false);
          modelRef.current!.reset();
          sync();
        }}
        onSpeedChange={setSpeed}
      />

      <div className="p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => {
              modelRef.current!.submitClientCommand();
              sync();
            }}
            className="h-7 gap-1 text-xs"
          >
            <Plus className="h-3 w-3" />
            {tBi(locale, "Ghi lệnh Client vào Log", "Append Client Write")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.triggerSplitVote();
              sync();
            }}
            className="h-7 text-xs"
          >
            {tBi(locale, "Kích hoạt Split Vote", "Trigger Split Vote")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={snap.partitioned ? "danger" : "outline"}
            onClick={() => {
              modelRef.current!.togglePartition();
              sync();
            }}
            className="h-7 gap-1 text-xs"
          >
            <Split className="h-3 w-3" />
            {snap.partitioned
              ? tBi(locale, "Hàn gắn phân vùng 3|2", "Heal 3|2 Partition")
              : tBi(locale, "Phân vùng 3|2", "Partition 3|2")}
          </Button>
        </div>

        {/* 5 Raft Node State Machines + Replicated Logs */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {snap.nodes.map((node) => {
            const timeoutPct = Math.min(
              100,
              Math.round((node.elapsedSinceContactMs / node.electionTimeoutMs) * 100),
            );
            return (
              <div
                key={node.id}
                className={cn(
                  "rounded-md border p-2.5 text-xs space-y-2",
                  node.role === "crashed"
                    ? "border-danger/40 bg-danger-muted/10 opacity-70"
                    : node.role === "leader"
                      ? "border-accent bg-accent-muted/25"
                      : node.role === "candidate"
                        ? "border-warning bg-warning-muted/15"
                        : "border-border bg-background/60",
                )}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono-tabular font-semibold">{node.id}</span>
                  <Badge
                    variant={
                      node.role === "leader"
                        ? "accent"
                        : node.role === "candidate"
                          ? "warning"
                          : node.role === "crashed"
                            ? "danger"
                            : "muted"
                    }
                    className="text-[9px] uppercase"
                  >
                    {formatNodeRole(node.role, locale)}
                  </Badge>
                </div>

                <div className="space-y-1 font-mono-tabular text-[10px] text-muted-foreground">
                  <div className="flex justify-between">
                    <span>Term {node.currentTerm}</span>
                    <span>Commit #{node.commitIndex}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>
                      {node.partitionSide === "majority"
                        ? tBi(locale, "Đa số (3)", "majority")
                        : tBi(locale, "Thiểu số (2)", "minority")}
                    </span>
                    <span>
                      {tBi(locale, "Phiếu", "Votes")}: {node.votesReceived}
                    </span>
                  </div>
                </div>

                {/* Election Timeout Progress */}
                <div className="space-y-0.5">
                  <div className="flex justify-between text-[9px] text-muted-foreground font-mono-tabular">
                    <span>{tBi(locale, "Hết giờ chờ", "Timeout")}</span>
                    <span>
                      {node.elapsedSinceContactMs}/{node.electionTimeoutMs}ms
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-surface-elevated overflow-hidden">
                    <div
                      className={cn(
                        "h-full transition-all",
                        node.role === "leader" ? "bg-accent" : "bg-warning",
                      )}
                      style={{ width: `${node.role === "leader" ? 100 : timeoutPct}%` }}
                    />
                  </div>
                </div>

                {/* Node Log Entries */}
                <div className="space-y-1 border-t border-border pt-1.5">
                  <div className="text-[9px] font-semibold uppercase text-muted-foreground">
                    Log ({node.log.length})
                  </div>
                  {node.log.length === 0 ? (
                    <div className="text-[10px] text-muted-foreground italic">
                      {tBi(locale, "trống", "empty")}
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1">
                      {node.log.slice(-4).map((entry) => {
                        const committed = entry.index <= node.commitIndex;
                        return (
                          <span
                            key={`${node.id}-${entry.index}`}
                            className={cn(
                              "rounded border px-1 py-0.5 font-mono-tabular text-[9px]",
                              committed
                                ? "border-success/40 bg-success-muted/15 text-success"
                                : "border-warning/40 bg-warning-muted/15 text-warning",
                            )}
                            title={tBi(
                              locale,
                              `Vị trí ${entry.index} Term ${entry.term}: ${entry.command}`,
                              `Index ${entry.index} Term ${entry.term}: ${entry.command}`,
                            )}
                          >
                            #{entry.index} T{entry.term}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    modelRef.current!.toggleCrashNode(node.id);
                    sync();
                  }}
                  className="h-6 w-full text-[10px]"
                >
                  {node.role === "crashed"
                    ? tBi(locale, "Khôi phục", "Recover")
                    : tBi(locale, "Đánh sập", "Crash")}
                </Button>
              </div>
            );
          })}
        </div>

        <div className="rounded border border-border bg-background/50 p-2.5 text-[11px] space-y-1">
          <div className="font-semibold text-foreground">
            {tBi(
              locale,
              "Phạm vi Raft giáo dục giản lược (Các cơ chế Production được lược bỏ):",
              "Simplified Educational Raft Scope (Omitted Production Mechanisms):",
            )}
          </div>
          <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2 text-muted-foreground text-[10px]">
            {snap.omittedProductionMechanisms.map((m) => (
              <li key={m}>• {localizeRaftOmitted(m, locale)}</li>
            ))}
          </ul>
        </div>

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle={tBi(
            locale,
            "Đã vượt qua thử thách Đồng thuận Raft",
            "Raft Consensus Challenge Passed",
          )}
          pendingTitle={tBi(
            locale,
            "Thử thách: Bầu Leader & Commit >= 2 mục Log được sao chép",
            "Challenge: Elect a Leader & Commit >= 2 Replicated Entries",
          )}
          description={tBi(
            locale,
            "Nhấn Bước hoặc Chạy cho tới khi một Raft Leader thắng đa số (3/5) ở Term >= 2, ghi ít nhất 2 lệnh client để Commit Index đạt #2, và thử Phân vùng 3|2 để kiểm chứng tính sẵn sàng của phe đa số.",
            "Step or Play until a Raft leader wins a majority (3/5) in Term >= 2, append at least 2 client writes so Commit Index reaches #2, and test Partition 3|2 to verify majority availability.",
          )}
        />
      </div>
    </div>
  );
}

// ============================================================================
// 3. Heartbeat & Failure Detection Panel (Lesson 67)
// ============================================================================

function FailureDetectionPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const locale = useLocale();
  const modelRef = React.useRef<FailureDetectorModel | null>(null);
  if (!modelRef.current) modelRef.current = new FailureDetectorModel(6701);

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const [playing, setPlaying] = React.useState(false);
  const [speed, setSpeed] = React.useState<VisualizerSpeed>(1);
  const [recoveredFromSuspicion, setRecoveredFromSuspicion] = React.useState(false);
  const [confirmedRealCrash, setConfirmedRealCrash] = React.useState(false);

  const sync = React.useCallback(() => {
    const next = modelRef.current!.getSnapshot();
    setSnap(next);
    if (next.falseSuspicions >= 1 && next.state === "ALIVE" && next.falseConfirmations === 0) {
      setRecoveredFromSuspicion(true);
    }
    if (next.trueCrashDetections >= 1 && next.state === "CONFIRMED_DEAD") {
      setConfirmedRealCrash(true);
    }
  }, []);

  React.useEffect(() => {
    if (!playing) return;
    const ms = Math.max(60, Math.round(200 / speed));
    const timer = window.setInterval(() => {
      modelRef.current!.stepMs(50);
      sync();
    }, ms);
    return () => window.clearInterval(timer);
  }, [playing, speed, sync]);

  React.useEffect(() => {
    if (recoveredFromSuspicion && confirmedRealCrash && !challengePassed) {
      onChallengePassed();
    }
  }, [recoveredFromSuspicion, confirmedRealCrash, challengePassed, onChallengePassed]);

  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      <SharedSimulationControls
        title={tBi(
          locale,
          "Giám sát Heartbeat & Máy trạng thái nghi ngờ Phi-Accrual",
          "Heartbeat Monitor & Phi Suspicion State Machine",
        )}
        seed={6701}
        timeLabel={`${snap.timeMs} ms`}
        playing={playing}
        speed={speed}
        healthBadge={{
          label:
            snap.state === "ALIVE"
              ? tBi(locale, "ALIVE (Đang sống)", "ALIVE")
              : snap.state === "SUSPECTED"
                ? tBi(locale, "SUSPECTED (Nghi ngờ)", "SUSPECTED")
                : tBi(locale, "CONFIRMED_DEAD (Xác nhận sập)", "CONFIRMED_DEAD"),
          tone:
            snap.state === "ALIVE"
              ? "healthy"
              : snap.state === "SUSPECTED"
                ? "degraded"
                : "critical",
        }}
        onTogglePlay={() => setPlaying((p) => !p)}
        onStep={() => {
          modelRef.current!.stepMs(100);
          sync();
        }}
        onReset={() => {
          setPlaying(false);
          setRecoveredFromSuspicion(false);
          setConfirmedRealCrash(false);
          modelRef.current!.reset();
          sync();
        }}
        onSpeedChange={setSpeed}
      />

      <div className="p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.injectGcPause(350);
              sync();
            }}
            className="h-7 gap-1 text-xs"
          >
            <HeartPulse className="h-3 w-3 text-warning" />
            {tBi(locale, "Tiêm tạm dừng GC 350 ms", "Inject 350 ms GC Pause")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={snap.targetCrashed ? "secondary" : "danger"}
            onClick={() => {
              modelRef.current!.toggleCrash();
              sync();
            }}
            className="h-7 gap-1 text-xs"
          >
            <Skull className="h-3 w-3" />
            {snap.targetCrashed
              ? tBi(locale, "Khởi động lại Worker", "Restart Worker")
              : tBi(locale, "Đánh sập Worker", "Crash Worker")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.configure({ suspicionThresholdMs: 250, confirmDeadTimeoutMs: 650 });
              sync();
            }}
            className="h-7 text-xs"
          >
            {tBi(locale, "Timeout an toàn (250/650 ms)", "Safe Timeouts (250/650 ms)")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.configure({ suspicionThresholdMs: 150, confirmDeadTimeoutMs: 300 });
              sync();
            }}
            className="h-7 text-xs"
          >
            {tBi(locale, "Timeout gắt (150/300 ms)", "Aggressive Timeouts (150/300 ms)")}
          </Button>
        </div>

        {/* State Machine & Phi Gauge */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div className="rounded border border-border bg-background/60 p-3">
            <div className="text-[10px] uppercase text-muted-foreground">
              {tBi(locale, "Trạng thái Detector", "Detector State")}
            </div>
            <div
              className={cn(
                "mt-1 text-sm font-semibold",
                snap.state === "ALIVE"
                  ? "text-success"
                  : snap.state === "SUSPECTED"
                    ? "text-warning"
                    : "text-danger",
              )}
            >
              {snap.state}
            </div>
            <div className="text-[10px] text-muted-foreground mt-1">
              {tBi(locale, "Im lặng", "Silence")}: {snap.silenceDurationMs} ms
            </div>
          </div>
          <div className="rounded border border-border bg-background/60 p-3">
            <div className="text-[10px] uppercase text-muted-foreground">
              {tBi(locale, "Điểm nghi ngờ Phi-Accrual", "Phi Suspicion Score")}
            </div>
            <div className="mt-1 font-mono-tabular text-sm font-semibold text-accent">
              φ = {snap.phiScore.toFixed(2)}
            </div>
            <div className="text-[10px] text-muted-foreground mt-1">
              {tBi(
                locale,
                `Nghi ngờ ${snap.suspicionThresholdMs} ms · Sập ${snap.confirmDeadTimeoutMs} ms`,
                `Suspect ${snap.suspicionThresholdMs} ms · Dead ${snap.confirmDeadTimeoutMs} ms`,
              )}
            </div>
          </div>
          <div className="rounded border border-border bg-background/60 p-3">
            <div className="text-[10px] uppercase text-muted-foreground">
              {tBi(locale, "Xác nhận sập nhầm", "False Confirmations")}
            </div>
            <div className="mt-1 font-mono-tabular text-sm font-semibold text-foreground">
              {snap.falseConfirmations}
            </div>
            <div className="text-[10px] text-muted-foreground mt-1">
              {tBi(locale, "Nghi ngờ thoáng qua:", "Transient Suspicions:")}{" "}
              {snap.falseSuspicions}
            </div>
          </div>
          <div className="rounded border border-border bg-background/60 p-3">
            <div className="text-[10px] uppercase text-muted-foreground">
              {tBi(locale, "Sập thật đã xác nhận", "Confirmed Crashes")}
            </div>
            <div className="mt-1 font-mono-tabular text-sm font-semibold text-foreground">
              {snap.trueCrashDetections}
            </div>
            <div className="text-[10px] text-muted-foreground mt-1">
              {tBi(locale, "Heartbeat hợp lệ:", "Heartbeats OK:")} {snap.heartbeatsReceived}
            </div>
          </div>
        </div>

        {/* Heartbeat Timeline Strip */}
        <div className="rounded border border-border bg-background/60 p-3 space-y-2">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {tBi(
              locale,
              "Dòng thời gian Heartbeat & Nghi ngờ (24 mẫu gần nhất)",
              "Heartbeat & Suspicion Timeline (Recent 24 Samples)",
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {snap.timeline.length === 0 ? (
              <span className="text-[11px] text-muted-foreground">
                {tBi(
                  locale,
                  "Nhấn Chạy hoặc Bước để quan sát các nhịp heartbeat đến...",
                  "Press Play or Step to observe heartbeat arrivals...",
                )}
              </span>
            ) : (
              snap.timeline.map((item, idx) => (
                <span
                  key={`${item.timeMs}-${idx}`}
                  className={cn(
                    "rounded border px-1.5 py-0.5 font-mono-tabular text-[10px]",
                    item.event === "heartbeat" || item.event === "recovered"
                      ? "border-success/40 bg-success-muted/15 text-success"
                      : item.event === "suspected" || item.event === "missed"
                        ? "border-warning/40 bg-warning-muted/15 text-warning"
                        : "border-danger/40 bg-danger-muted/15 text-danger",
                  )}
                >
                  {item.timeMs}ms:{item.event}
                </span>
              ))
            )}
          </div>
        </div>

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle={tBi(
            locale,
            "Đã vượt qua thử thách Phát hiện lỗi",
            "Failure Detection Challenge Passed",
          )}
          pendingTitle={tBi(
            locale,
            "Thử thách: Sống sót qua tạm dừng GC ở trạng thái SUSPECTED, rồi xác nhận sự cố sập thật",
            "Challenge: Survive a GC Pause as SUSPECTED, Then Confirm a Real Crash",
          )}
          description={tBi(
            locale,
            "1) Với Timeout an toàn (250/650 ms), tiêm tạm dừng GC 350 ms rồi Bước/Chạy để worker-1 chuyển ALIVE -> SUSPECTED -> ALIVE mà không báo sập nhầm. 2) Đánh sập Worker và cho chạy tiếp đến khi đạt CONFIRMED_DEAD.",
            "1) With Safe Timeouts (250/650 ms), inject a 350 ms GC Pause and step/play so worker-1 transitions ALIVE -> SUSPECTED -> ALIVE without a false dead confirmation. 2) Crash Worker and advance until CONFIRMED_DEAD.",
          )}
        />
      </div>
    </div>
  );
}

// ============================================================================
// 4. Vector Clocks Panel (Lesson 68)
// ============================================================================

function VectorClocksPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const locale = useLocale();
  const modelRef = React.useRef<VectorClockClusterModel | null>(null);
  if (!modelRef.current) modelRef.current = new VectorClockClusterModel();

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const [compareA, setCompareA] = React.useState<string>("");
  const [compareB, setCompareB] = React.useState<string>("");

  const sync = React.useCallback(() => {
    const next = modelRef.current!.getSnapshot();
    setSnap(next);
    if (next.events.length >= 2) {
      setCompareA((prev) =>
        next.events.some((e) => e.id === prev) ? prev : next.events[next.events.length - 2]!.id,
      );
      setCompareB((prev) =>
        next.events.some((e) => e.id === prev) ? prev : next.events[next.events.length - 1]!.id,
      );
    }
  }, []);

  const eventA = snap.events.find((e) => e.id === compareA);
  const eventB = snap.events.find((e) => e.id === compareB);
  const relation: CausalRelation | null =
    eventA && eventB ? compareVectorClocks(eventA.vector, eventB.vector) : null;

  const challengeMetNow =
    snap.concurrentPairsCount >= 1 &&
    snap.events.some((e) => e.kind === "receive") &&
    relation === "concurrent";

  React.useEffect(() => {
    if (challengeMetNow && !challengePassed) {
      onChallengePassed();
    }
  }, [challengeMetNow, challengePassed, onChallengePassed]);

  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-elevated/50 px-3 py-2">
        <div className="flex items-center gap-2">
          <GitBranch className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold text-foreground">
            {tBi(
              locale,
              "Trình khám phá Quan hệ Nhân-Quả & Xung đột Vector Clock 3 Node",
              "3-Node Vector Clock Causality & Conflict Explorer",
            )}
          </span>
          <Badge variant="muted" className="font-mono-tabular text-[10px]">
            {snap.events.length} {tBi(locale, "sự kiện", "events")} · {snap.concurrentPairsCount}{" "}
            {tBi(locale, "cặp đồng thời", "concurrent pairs")}
          </Badge>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => {
              modelRef.current!.loadConcurrentConflictPreset();
              sync();
            }}
            className="h-7 text-[11px]"
          >
            {tBi(locale, "Nạp mẫu Xung đột đồng thời", "Load Concurrent Conflict Demo")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.reset();
              setCompareA("");
              setCompareB("");
              sync();
            }}
            className="h-7 text-[11px]"
          >
            {tBi(locale, "Đặt lại", "Reset")}
          </Button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Per-Node Controls */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {(["A", "B", "C"] as const).map((nodeId) => {
            const nextPeers: readonly VectorNodeId[] = (["A", "B", "C"] as const).filter(
              (p) => p !== nodeId,
            );
            return (
              <div
                key={nodeId}
                className="rounded-md border border-border bg-background/60 p-3 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground">
                    {tBi(locale, "Bản sao", "Replica")} {nodeId}
                  </span>
                  <Badge variant="accent" className="font-mono-tabular text-[11px]">
                    VC [{snap.clocks[nodeId].join(", ")}]
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      modelRef.current!.recordLocalEvent(nodeId, `Write on ${nodeId}`);
                      sync();
                    }}
                    className="h-6 text-[10px]"
                  >
                    {tBi(locale, "+ Sự kiện cục bộ", "+ Local Event")}
                  </Button>
                  {nextPeers.map((peer) => (
                    <Button
                      key={peer}
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        modelRef.current!.sendMessage(nodeId, peer, `Sync ${nodeId}->${peer}`);
                        sync();
                      }}
                      className="h-6 gap-1 text-[10px]"
                    >
                      <Send className="h-2.5 w-2.5" />
                      {tBi(locale, "Gửi", "Send")} → {peer}
                    </Button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* In-Flight Messages (Allowing out-of-order delivery) */}
        <div className="rounded border border-border bg-background/50 p-3 space-y-2">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {tBi(
              locale,
              `Thông điệp đang truyền trên mạng (${snap.inFlightMessages.length}) — Giao theo thứ tự bất kỳ`,
              `In-Flight Network Messages (${snap.inFlightMessages.length}) — Deliver in Any Order`,
            )}
          </div>
          {snap.inFlightMessages.length === 0 ? (
            <p className="text-[11px] text-muted-foreground">
              {tBi(
                locale,
                "Không có thông điệp nào đang truyền. Nhấn Gửi → Node khác trên bất kỳ bản sao nào để mô phỏng sao chép bất đồng bộ.",
                "No messages in transit. Click Send → Peer on any replica to simulate async replication.",
              )}
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {snap.inFlightMessages.map((msg) => (
                <Button
                  key={msg.id}
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    modelRef.current!.deliverMessage(msg.id);
                    sync();
                  }}
                  className="h-7 gap-1.5 text-[11px] font-mono-tabular"
                >
                  <ArrowRight className="h-3 w-3 text-accent" />
                  {tBi(locale, "Giao", "Deliver")} {msg.from}→{msg.to} [{msg.senderVector.join(",")}]
                </Button>
              ))}
            </div>
          )}
        </div>

        {/* Event History & Pairwise Causal Comparison */}
        {snap.events.length >= 2 && (
          <div className="rounded border border-border bg-background/60 p-3 space-y-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {tBi(
                locale,
                "Bộ so sánh Thứ tự Nhân-Quả (Happens-Before vs Đồng thời)",
                "Causal Order Comparator (Happens-Before vs Concurrent)",
              )}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="text-[11px] space-y-1">
                <span className="text-muted-foreground">
                  {tBi(locale, "Sự kiện 1:", "Event 1:")}
                </span>
                <select
                  value={compareA}
                  onChange={(e) => setCompareA(e.target.value)}
                  className="w-full rounded border border-border bg-surface px-2 py-1 text-xs text-foreground"
                >
                  {snap.events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.id} ({ev.nodeId}) [{ev.vector.join(",")}] — {ev.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-[11px] space-y-1">
                <span className="text-muted-foreground">
                  {tBi(locale, "Sự kiện 2:", "Event 2:")}
                </span>
                <select
                  value={compareB}
                  onChange={(e) => setCompareB(e.target.value)}
                  className="w-full rounded border border-border bg-surface px-2 py-1 text-xs text-foreground"
                >
                  {snap.events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.id} ({ev.nodeId}) [{ev.vector.join(",")}] — {ev.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {eventA && eventB && relation && (
              <div
                className={cn(
                  "rounded border px-3 py-2 text-xs",
                  relation === "concurrent"
                    ? "border-warning/40 bg-warning-muted/15 text-foreground"
                    : "border-accent/40 bg-accent-muted/15 text-foreground",
                )}
              >
                <span className="font-mono-tabular font-semibold">
                  [{eventA.vector.join(",")}]{" "}
                  {relation === "happens_before"
                    ? tBi(locale, "→ (xảy ra trước / happens-before)", "→ (happens-before)")
                    : relation === "happens_after"
                      ? tBi(locale, "← (xảy ra sau / happens-after)", "← (happens-after)")
                      : relation === "concurrent"
                        ? tBi(locale, "|| (XUNG ĐỘT ĐỒNG THỜI)", "|| (CONCURRENT CONFLICT)")
                        : tBi(locale, "= (trùng khớp)", "= (identical)")}{" "}
                  [{eventB.vector.join(",")}]
                </span>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {relation === "concurrent"
                    ? tBi(
                        locale,
                        "Không vector nào trội hơn trên cả 3 chỉ số—các cập nhật này xảy ra mà không biết nhân-quả của nhau và cần giải quyết xung đột.",
                        "Neither vector dominates across all 3 indices—these updates occurred without causal knowledge of each other and require conflict resolution.",
                      )
                    : tBi(
                        locale,
                        "Mọi phần tử của vector trước đều <= vector sau và nhỏ hơn hẳn ở ít nhất một vị trí, chứng minh quan hệ tổ tiên nhân-quả.",
                        "Every slot of the earlier vector is <= the later vector and strictly smaller in at least one slot, proving causal ancestry.",
                      )}
                </p>
              </div>
            )}
          </div>
        )}

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle={tBi(
            locale,
            "Đã vượt qua thử thách Nhân-Quả Vector Clock",
            "Vector Clocks Causality Challenge Passed",
          )}
          pendingTitle={tBi(
            locale,
            "Thử thách: So sánh một cặp sự kiện đồng thời (||) sau khi giao thông điệp",
            "Challenge: Compare a Concurrent Event Pair (||) After Message Delivery",
          )}
          description={tBi(
            locale,
            "Tạo ít nhất một thông điệp đã giao VÀ các ghi đồng thời giữa các bản sao (hoặc nhấn Nạp mẫu Xung đột đồng thời), sau đó chọn hai sự kiện đồng thời trong bộ so sánh để hiển thị || (XUNG ĐỘT ĐỒNG THỜI).",
            "Create at least one delivered message AND concurrent writes across replicas (or click Load Concurrent Conflict Demo), then select the two concurrent events in the comparator so it displays || (CONCURRENT CONFLICT).",
          )}
        />
      </div>
    </div>
  );
}

// ============================================================================
// 5. Distributed Locks & Fencing Tokens Panel (Lesson 69)
// ============================================================================

function DistributedLocksFencingPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const locale = useLocale();
  const modelRef = React.useRef<DistributedLockFencingModel | null>(null);
  if (!modelRef.current) modelRef.current = new DistributedLockFencingModel();

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const sync = React.useCallback(() => setSnap(modelRef.current!.getSnapshot()), []);

  const challengeMetNow =
    snap.fencingEnabled &&
    snap.blockedStaleWrites >= 1 &&
    snap.storageHighestToken >= 2;

  React.useEffect(() => {
    if (challengeMetNow && !challengePassed) {
      onChallengePassed();
    }
  }, [challengeMetNow, challengePassed, onChallengePassed]);

  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-elevated/50 px-3 py-2">
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold text-foreground">
            {tBi(
              locale,
              "Mô phỏng Thuê Khóa Phân tán & Fencing Token Lưu trữ",
              "Distributed Lock Lease & Storage Fencing Simulator",
            )}
          </span>
          <Badge variant="muted" className="font-mono-tabular text-[10px]">
            {snap.timeMs} ms · {tBi(locale, "Token lưu trữ", "Storage Token")} #
            {snap.storageHighestToken}
          </Badge>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={snap.fencingEnabled ? "default" : "danger"}
            onClick={() => {
              modelRef.current!.setFencingEnabled(!snap.fencingEnabled);
              sync();
            }}
            className="h-7 text-[11px]"
          >
            Fencing: {snap.fencingEnabled ? tBi(locale, "BẬT", "ON") : tBi(locale, "TẮT", "OFF")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.reset();
              sync();
            }}
            className="h-7 text-[11px]"
          >
            {tBi(locale, "Đặt lại", "Reset")}
          </Button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {snap.clients.map((client) => (
            <div
              key={client.id}
              className={cn(
                "rounded-md border p-3 space-y-2 text-xs",
                client.state === "stale_corrupted"
                  ? "border-danger bg-danger-muted/15"
                  : client.state === "stale_blocked"
                    ? "border-success bg-success-muted/10"
                    : client.state === "gc_paused"
                      ? "border-warning bg-warning-muted/10"
                      : "border-border bg-background/60",
              )}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold font-mono-tabular">{client.id}</span>
                <Badge variant="muted" className="font-mono-tabular text-[10px]">
                  {client.token !== null
                    ? `Token #${client.token}`
                    : tBi(locale, "Chưa có Token", "No Token")}
                </Badge>
              </div>
              <div className="text-[11px] text-muted-foreground">
                {tBi(locale, "Trạng thái:", "State:")}{" "}
                <span className="font-semibold text-foreground">
                  {formatLockClientState(client.state, locale)}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    modelRef.current!.acquireLock(client.id);
                    sync();
                  }}
                  className="h-6 text-[10px]"
                >
                  {tBi(locale, "Xin khóa (Acquire Lock)", "Acquire Lock")}
                </Button>
                {client.id === "client-a" && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      modelRef.current!.pauseClientAInGc();
                      sync();
                    }}
                    className="h-6 text-[10px]"
                  >
                    {tBi(locale, "Tiêm tạm dừng GC (450ms)", "Inject GC Pause (450ms)")}
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    modelRef.current!.writeToStorage(client.id);
                    sync();
                  }}
                  className="h-6 text-[10px]"
                >
                  {tBi(locale, "Ghi vào Storage", "Write Storage")}
                </Button>
              </div>
            </div>
          ))}

          {/* Lock Service + Storage Node */}
          <div className="rounded-md border border-accent/40 bg-accent-muted/10 p-3 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">
                {tBi(locale, "Dịch vụ Khóa & Lưu trữ", "Lock Service & Storage")}
              </span>
              <Database className="h-3.5 w-3.5 text-accent" />
            </div>
            <div className="space-y-1 font-mono-tabular text-[11px]">
              <div>
                {tBi(locale, "Chủ sở hữu Lease:", "Lease Owner:")}{" "}
                <span className="text-foreground">
                  {snap.leaseOwner ?? tBi(locale, "hết hạn/trống", "expired/free")}
                </span>
              </div>
              <div>
                {tBi(locale, "Giá trị lưu trữ:", "Storage Value:")}{" "}
                <span className="text-accent font-semibold">{snap.storageValue}</span>
              </div>
              <div>
                {tBi(locale, "Token lớn nhất đã thấy:", "Highest Seen Token:")}{" "}
                <span className="text-foreground">#{snap.storageHighestToken}</span>
              </div>
              <div className="flex justify-between text-[10px]">
                <span className="text-success">
                  {tBi(locale, "Ghi lỗi thời bị chặn:", "Blocked Stale:")}{" "}
                  {snap.blockedStaleWrites}
                </span>
                <span className="text-danger">
                  {tBi(locale, "Số lần hỏng dữ liệu:", "Corruptions:")} {snap.corruptionCount}
                </span>
              </div>
            </div>
          </div>
        </div>

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle={tBi(
            locale,
            "Đã vượt qua thử thách An toàn Fencing Token",
            "Fencing Token Safety Challenge Passed",
          )}
          pendingTitle={tBi(
            locale,
            "Thử thách: Chặn lượt ghi lỗi thời do tạm dừng GC bằng Fencing Token",
            "Challenge: Block a Stale GC-Paused Write Using Fencing Tokens",
          )}
          description={tBi(
            locale,
            "1) Xin khóa trên client-a (Token #1). 2) Tiêm tạm dừng GC (450ms) để lease hết hạn. 3) Xin khóa & Ghi vào Storage trên client-b (Token #2). 4) Đảm bảo Fencing đang BẬT, rồi thử Ghi vào Storage trên client-a đã lỗi thời để hệ thống lưu trữ từ chối Token #1.",
            "1) Acquire Lock on client-a (Token #1). 2) Inject GC Pause (450ms) to expire the lease. 3) Acquire Lock & Write Storage on client-b (Token #2). 4) Ensure Fencing is ON, then attempt Write Storage on stale client-a so storage rejects Token #1.",
          )}
        />
      </div>
    </div>
  );
}

// ============================================================================
// 6. Bloom Filters Panel (Lesson 70)
// ============================================================================

function BloomFilterPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const locale = useLocale();
  const modelRef = React.useRef<BloomFilterModel | null>(null);
  if (!modelRef.current) modelRef.current = new BloomFilterModel(24, 3);

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const [keyInput, setKeyInput] = React.useState("user:alice");
  const sync = React.useCallback(() => setSnap(modelRef.current!.getSnapshot()), []);

  const challengeMetNow =
    snap.observedFalsePositives >= 1 ||
    (snap.insertedKeys.length >= 4 && snap.bitSizeM >= 32 && snap.theoreticalFalsePositiveRate < 0.15);

  const [sawFpAndTuned, setSawFpAndTuned] = React.useState({ fp: false, tuned: false });
  React.useEffect(() => {
    setSawFpAndTuned((prev) => ({
      fp: prev.fp || snap.observedFalsePositives >= 1,
      tuned: prev.tuned || (snap.bitSizeM >= 48 && snap.theoreticalFalsePositiveRate < 0.15 && snap.insertedKeys.length >= 4),
    }));
  }, [snap]);

  React.useEffect(() => {
    if (sawFpAndTuned.fp && sawFpAndTuned.tuned && !challengePassed) {
      onChallengePassed();
    }
  }, [sawFpAndTuned, challengePassed, onChallengePassed]);

  const highlightSet = new Set(snap.lastQuery?.indices ?? []);

  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-elevated/50 px-3 py-2">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold text-foreground">
            {tBi(
              locale,
              `Trình khám phá Bloom Filter xác suất (m=${snap.bitSizeM} bit, k=${snap.hashCountK} hàm băm)`,
              `Probabilistic Bloom Filter Explorer (m=${snap.bitSizeM} bits, k=${snap.hashCountK} hashes)`,
            )}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {([16, 24, 48, 64] as const).map((m) => (
            <Button
              key={m}
              type="button"
              size="sm"
              variant={snap.bitSizeM === m ? "default" : "outline"}
              onClick={() => {
                modelRef.current!.reconfigure(m, snap.hashCountK);
                sync();
              }}
              className="h-6 px-2 text-[10px] font-mono-tabular"
            >
              m={m}
            </Button>
          ))}
          {([1, 2, 3, 5] as const).map((k) => (
            <Button
              key={k}
              type="button"
              size="sm"
              variant={snap.hashCountK === k ? "secondary" : "outline"}
              onClick={() => {
                modelRef.current!.reconfigure(snap.bitSizeM, k);
                sync();
              }}
              className="h-6 px-2 text-[10px] font-mono-tabular"
            >
              k={k}
            </Button>
          ))}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.reset();
              setSawFpAndTuned({ fp: false, tuned: false });
              sync();
            }}
            className="h-6 px-2 text-[10px]"
          >
            {tBi(locale, "Đặt lại", "Reset")}
          </Button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            aria-label={tBi(locale, "Nhập khóa Bloom Filter", "Bloom filter key input")}
            className="h-7 rounded border border-border bg-background px-2 text-xs text-foreground"
            placeholder={tBi(locale, "Nhập khóa (vd: user:alice)", "Enter key (e.g. user:alice)")}
          />
          <Button
            type="button"
            size="sm"
            onClick={() => {
              modelRef.current!.insert(keyInput);
              sync();
            }}
            className="h-7 text-xs"
          >
            {tBi(locale, "Chèn khóa", "Insert Key")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => {
              modelRef.current!.query(keyInput);
              sync();
            }}
            className="h-7 text-xs"
          >
            {tBi(locale, "Truy vấn khóa", "Query Key")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              ["k1", "k2", "k3", "k4", "k5", "k6"].forEach((k) => modelRef.current!.insert(k));
              // Probe candidates until a false positive hits deterministically on small m
              for (let i = 1; i <= 40; i += 1) {
                const res = modelRef.current!.query(`probe-${i}`);
                if (res.classification === "false_positive") break;
              }
              sync();
            }}
            className="h-7 text-xs"
          >
            {tBi(locale, "Demo va chạm False Positive", "Demo False Positive Collision")}
          </Button>
        </div>

        {/* Bit Array Visualization */}
        <div className="rounded border border-border bg-background/60 p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between text-[11px]">
            <span className="font-semibold text-foreground">
              {tBi(
                locale,
                `Mảng bit (${snap.setBitsCount}/${snap.bitSizeM} bit đã bật)`,
                `Bit Array (${snap.setBitsCount}/${snap.bitSizeM} bits set)`,
              )}
            </span>
            <span className="font-mono-tabular text-accent">
              {tBi(
                locale,
                `Tỉ lệ FP lý thuyết: ${(snap.theoreticalFalsePositiveRate * 100).toFixed(1)}% · FP thực tế: ${snap.observedFalsePositives}`,
                `Theoretical FP: ${(snap.theoreticalFalsePositiveRate * 100).toFixed(1)}% · Observed FPs: ${snap.observedFalsePositives}`,
              )}
            </span>
          </div>
          <div className="flex flex-wrap gap-1">
            {snap.bits.map((bit, idx) => (
              <div
                key={idx}
                className={cn(
                  "flex h-7 w-7 flex-col items-center justify-center rounded border font-mono-tabular text-[10px]",
                  highlightSet.has(idx)
                    ? "border-accent bg-accent text-accent-foreground font-bold"
                    : bit === 1
                      ? "border-success/50 bg-success-muted/20 text-success"
                      : "border-border bg-surface text-muted-foreground",
                )}
              >
                <span>{bit}</span>
                <span className="text-[8px] opacity-70">{idx}</span>
              </div>
            ))}
          </div>
          {snap.lastQuery && (
            <div className="text-[11px] text-muted-foreground">
              {tBi(locale, "Truy vấn gần nhất", "Last query")}{" "}
              <span className="font-mono-tabular text-foreground">&quot;{snap.lastQuery.key}&quot;</span>{" "}
              {tBi(locale, "đã dò các chỉ số", "probed indices")} [
              {snap.lastQuery.indices.join(", ")}] →{" "}
              <span className="font-semibold text-foreground uppercase">
                {formatBloomClassification(snap.lastQuery.classification, locale)}
              </span>
            </div>
          )}
        </div>

        <div className="rounded border border-border bg-background/50 px-3 py-2 text-[11px] text-muted-foreground">
          <span className="font-semibold text-foreground">
            {tBi(
              locale,
              "Giả định Không Âm tính Giả (Zero-False-Negative): ",
              "Zero-False-Negative Assumptions: ",
            )}
          </span>
          {tBi(
            locale,
            "Bloom Filter chuẩn chỉ đảm bảo 0 âm tính giả khi: (1) khóa thực sự đã được chèn, (2) các hàm băm tất định ánh xạ giống nhau giữa lúc chèn/truy vấn, và (3) các bit không bao giờ bị xóa (xóa ngây thơ sẽ phá vỡ tính chất này—hãy dùng Counting Bloom Filter nếu cần xóa).",
            "Standard Bloom filters guarantee 0 false negatives only if: (1) the key was actually inserted, (2) deterministic hash functions map identically across insert/query, and (3) bits are never cleared (naive deletion breaks this—use Counting Bloom Filters if deletes are needed).",
          )}
        </div>

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle={tBi(
            locale,
            "Đã vượt qua thử thách Tinh chỉnh Bloom Filter",
            "Bloom Filter Tuning Challenge Passed",
          )}
          pendingTitle={tBi(
            locale,
            "Thử thách: Tạo va chạm False Positive, rồi tăng kích thước mảng bit để FP < 15%",
            "Challenge: Trigger a False Positive Collision, Then Resize Bit Array to <15% FP",
          )}
          description={tBi(
            locale,
            "1) Nhấn 'Demo va chạm False Positive' trên mảng bit nhỏ (m=16 hoặc 24) để quan sát False Positive. 2) Tăng kích thước mảng bit lên m=48 hoặc m=64 để tỉ lệ FP lý thuyết giảm xuống dưới 15% với >= 4 khóa đã chèn.",
            "1) Click 'Demo False Positive Collision' on a compact bit array (m=16 or 24) to observe a False Positive. 2) Increase bit array size to m=48 or m=64 so theoretical FP drops below 15% with >= 4 inserted keys.",
          )}
        />
        {challengeMetNow && !challengePassed ? null : null}
      </div>
    </div>
  );
}

// ============================================================================
// 7. LSM Trees & Compaction Panel (Lesson 71)
// ============================================================================

function LsmTreeCompactionPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const locale = useLocale();
  const modelRef = React.useRef<LsmTreeStorageModel | null>(null);
  if (!modelRef.current) modelRef.current = new LsmTreeStorageModel();

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const [keyInput, setKeyInput] = React.useState("user:42");
  const [valInput, setValInput] = React.useState("v1");
  const [batchSeq, setBatchSeq] = React.useState(1);
  const sync = React.useCallback(() => setSnap(modelRef.current!.getSnapshot()), []);

  const challengeMetNow =
    snap.compactionRuns >= 1 &&
    snap.sstables.some((t) => t.level >= 1) &&
    snap.writeAmplification > 1;

  React.useEffect(() => {
    if (challengeMetNow && !challengePassed) {
      onChallengePassed();
    }
  }, [challengeMetNow, challengePassed, onChallengePassed]);

  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-elevated/50 px-3 py-2">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold text-foreground">
            {tBi(
              locale,
              "Lab LSM-Tree: MemTable, các tầng SSTable & Compaction",
              "LSM-Tree MemTable, SSTable Levels & Compaction Lab",
            )}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={snap.strategy === "leveled" ? "default" : "outline"}
            onClick={() => {
              modelRef.current!.setStrategy("leveled");
              sync();
            }}
            className="h-6 text-[10px]"
          >
            Leveled
          </Button>
          <Button
            type="button"
            size="sm"
            variant={snap.strategy === "size_tiered" ? "default" : "outline"}
            onClick={() => {
              modelRef.current!.setStrategy("size_tiered");
              sync();
            }}
            className="h-6 text-[10px]"
          >
            Size-Tiered
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.reset();
              setBatchSeq(1);
              sync();
            }}
            className="h-6 text-[10px]"
          >
            {tBi(locale, "Đặt lại", "Reset")}
          </Button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            aria-label={tBi(locale, "Khóa LSM", "LSM key")}
            className="h-7 w-28 rounded border border-border bg-background px-2 text-xs text-foreground"
          />
          <input
            type="text"
            value={valInput}
            onChange={(e) => setValInput(e.target.value)}
            aria-label={tBi(locale, "Giá trị LSM", "LSM value")}
            className="h-7 w-24 rounded border border-border bg-background px-2 text-xs text-foreground"
          />
          <Button
            type="button"
            size="sm"
            onClick={() => {
              modelRef.current!.put(keyInput, valInput, false);
              sync();
            }}
            className="h-7 text-xs"
          >
            PUT
          </Button>
          <Button
            type="button"
            size="sm"
            variant="danger"
            onClick={() => {
              modelRef.current!.put(keyInput, "", true);
              sync();
            }}
            className="h-7 text-xs"
          >
            DELETE (Tombstone)
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => {
              const b = batchSeq;
              modelRef.current!.put("k:alpha", `v${b}`);
              modelRef.current!.put("k:beta", `v${b}`);
              modelRef.current!.put("k:gamma", `v${b}`);
              modelRef.current!.put("k:delta", `v${b}`);
              setBatchSeq((prev) => prev + 1);
              sync();
            }}
            className="h-7 text-xs"
          >
            {tBi(locale, "Ghi lô 4 khóa (Tự động Flush)", "Write 4-Key Batch (Auto-Flush)")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.runCompaction();
              sync();
            }}
            className="h-7 text-xs"
          >
            {tBi(locale, "Chạy Compaction", "Run Compaction")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.get(keyInput);
              sync();
            }}
            className="h-7 text-xs"
          >
            {tBi(locale, "Đọc khóa", "Read Key")}
          </Button>
        </div>

        {/* Metrics Summary */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs">
          <div className="rounded border border-border bg-background/60 p-2.5">
            <div className="text-[10px] text-muted-foreground">
              {tBi(locale, "Khuếch đại ghi (Write Amp)", "Write Amplification")}
            </div>
            <div className="font-mono-tabular font-semibold text-accent">
              {snap.writeAmplification.toFixed(2)}x
            </div>
          </div>
          <div className="rounded border border-border bg-background/60 p-2.5">
            <div className="text-[10px] text-muted-foreground">
              {tBi(locale, "Ước tính Khuếch đại đọc", "Read Amp Estimate")}
            </div>
            <div className="font-mono-tabular font-semibold text-foreground">
              {snap.readAmplificationEstimate} {tBi(locale, "SSTable", "SSTables")}
            </div>
          </div>
          <div className="rounded border border-border bg-background/60 p-2.5">
            <div className="text-[10px] text-muted-foreground">
              {tBi(locale, "Logic vs Vật lý", "Logical vs Physical")}
            </div>
            <div className="font-mono-tabular font-semibold text-foreground">
              {snap.logicalBytesWritten}B / {snap.physicalBytesWritten}B
            </div>
          </div>
          <div className="rounded border border-border bg-background/60 p-2.5">
            <div className="text-[10px] text-muted-foreground">
              {tBi(locale, "Số lần Compaction", "Compaction Runs")}
            </div>
            <div className="font-mono-tabular font-semibold text-success">
              {snap.compactionRuns}
            </div>
          </div>
        </div>

        {/* RAM MemTable & Disk SSTables */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded border border-accent/35 bg-accent-muted/10 p-3 space-y-2 text-xs">
            <div className="flex justify-between font-semibold">
              <span>
                RAM MemTable ({snap.memtable.length}/{snap.memtableCapacity})
              </span>
              <span className="text-[10px] text-muted-foreground">
                {tBi(locale, "Sắp xếp trong RAM", "Sorted in memory")}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {snap.memtable.length === 0 ? (
                <span className="text-[11px] text-muted-foreground italic">
                  {tBi(locale, "Trống", "Empty")}
                </span>
              ) : (
                snap.memtable.map((e) => (
                  <Badge
                    key={e.key}
                    variant={e.tombstone ? "danger" : "accent"}
                    className="font-mono-tabular text-[10px]"
                  >
                    {e.key}={e.value}
                  </Badge>
                ))
              )}
            </div>
          </div>

          <div className="rounded border border-border bg-background/60 p-3 space-y-2 text-xs">
            <div className="font-semibold">
              {tBi(
                locale,
                `SSTable bất biến trên đĩa (${snap.sstables.length})`,
                `Immutable On-Disk SSTables (${snap.sstables.length})`,
              )}
            </div>
            {snap.sstables.length === 0 ? (
              <span className="text-[11px] text-muted-foreground italic">
                {tBi(
                  locale,
                  "Flush đủ 4 mục để tạo các SSTable tầng L0.",
                  "Flush 4 entries to generate L0 SSTables.",
                )}
              </span>
            ) : (
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {snap.sstables.map((sst) => (
                  <div key={sst.id} className="rounded border border-border bg-surface p-1.5 text-[10px]">
                    <div className="font-mono-tabular font-semibold text-foreground">
                      {sst.id} ({tBi(locale, "Tầng", "Level")} {sst.level})
                    </div>
                    <div className="font-mono-tabular text-muted-foreground">
                      {sst.entries.map((e) => `${e.key}:${e.tombstone ? "DEL" : e.value}`).join(", ")}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle={tBi(
            locale,
            "Đã vượt qua thử thách LSM Compaction & Khuếch đại ghi",
            "LSM Compaction & Write Amplification Challenge Passed",
          )}
          pendingTitle={tBi(
            locale,
            "Thử thách: Tích lũy SSTable tầng L0 và chạy Compaction lên L1",
            "Challenge: Accumulate L0 SSTables and Run Compaction to L1",
          )}
          description={tBi(
            locale,
            "Nhấn 'Ghi lô 4 khóa (Tự động Flush)' ít nhất hai lần để tạo các SSTable L0 chồng chéo, sau đó nhấn 'Chạy Compaction' để gộp chúng lên L1 và quan sát Write Amplification > 1x.",
            "Click 'Write 4-Key Batch (Auto-Flush)' at least twice to generate overlapping L0 SSTables, then click 'Run Compaction' to merge them into L1 and observe Write Amplification > 1x.",
          )}
        />
      </div>
    </div>
  );
}

// ============================================================================
// 8. Write-Ahead Logging (WAL) Panel (Lesson 72)
// ============================================================================

function WriteAheadLogPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const locale = useLocale();
  const modelRef = React.useRef<WriteAheadLogModel | null>(null);
  if (!modelRef.current) modelRef.current = new WriteAheadLogModel();

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const sync = React.useCallback(() => setSnap(modelRef.current!.getSnapshot()), []);

  const challengeMetNow =
    snap.fsyncOnCommit &&
    snap.recoveredTransactions >= 1 &&
    !snap.crashed;

  React.useEffect(() => {
    if (challengeMetNow && !challengePassed) {
      onChallengePassed();
    }
  }, [challengeMetNow, challengePassed, onChallengePassed]);

  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-elevated/50 px-3 py-2">
        <div className="flex items-center gap-2">
          <HardDrive className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold text-foreground">
            {tBi(
              locale,
              "Lab Write-Ahead Log (WAL), Buffer Pool & Phục hồi sau sự cố",
              "Write-Ahead Log (WAL), Buffer Pool & Crash Recovery Lab",
            )}
          </span>
          <Badge variant={snap.crashed ? "danger" : "success"} className="text-[10px]">
            {snap.crashed
              ? tBi(locale, "SẬP NGUỒN (MẤT SẠCH RAM)", "CRASHED (RAM WIPED)")
              : tBi(locale, "TRỰC TUYẾN", "ONLINE")}
          </Badge>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={snap.fsyncOnCommit ? "default" : "danger"}
            onClick={() => {
              modelRef.current!.setFsyncOnCommit(!snap.fsyncOnCommit);
              sync();
            }}
            className="h-7 text-[11px]"
          >
            fsync: {snap.fsyncOnCommit ? tBi(locale, "BẬT", "ON") : tBi(locale, "TẮT", "OFF")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.reset();
              sync();
            }}
            className="h-7 text-[11px]"
          >
            {tBi(locale, "Đặt lại", "Reset")}
          </Button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            disabled={snap.crashed}
            onClick={() => {
              modelRef.current!.executeWrite("page:acct-1", "$150", true);
              sync();
            }}
            className="h-7 text-xs"
          >
            {tBi(locale, "Ghi có Commit (acct-1=$150)", "Commit Write (acct-1=$150)")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={snap.crashed}
            onClick={() => {
              modelRef.current!.executeWrite("page:acct-2", "$999", false);
              sync();
            }}
            className="h-7 text-xs"
          >
            {tBi(locale, "Ghi chưa Commit (acct-2=$999)", "Uncommitted Write (acct-2=$999)")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={snap.crashed}
            onClick={() => {
              modelRef.current!.checkpoint();
              sync();
            }}
            className="h-7 text-xs"
          >
            {tBi(locale, "Chạy Checkpoint", "Run Checkpoint")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="danger"
            disabled={snap.crashed}
            onClick={() => {
              modelRef.current!.simulatePowerLossCrash();
              sync();
            }}
            className="h-7 gap-1 text-xs"
          >
            <ShieldAlert className="h-3 w-3" />
            {tBi(locale, "Mô phỏng sập mất điện", "Simulate Power Loss Crash")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="default"
            disabled={!snap.crashed}
            onClick={() => {
              modelRef.current!.recoverFromWal();
              sync();
            }}
            className="h-7 text-xs"
          >
            {tBi(locale, "Khởi động lại & Phát lại WAL", "Restart & Replay WAL")}
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 text-xs">
          <div className="rounded border border-border bg-background/60 p-3 space-y-1.5">
            <div className="font-semibold text-foreground">
              {tBi(locale, "Buffer Pool trên RAM khả biến", "Volatile RAM Buffer Pool")}
            </div>
            {Object.keys(snap.bufferPoolPages).length === 0 ? (
              <div className="text-danger text-[11px]">
                {tBi(locale, "RAM đã bị xóa sạch do mất điện!", "RAM wiped by power loss!")}
              </div>
            ) : (
              Object.entries(snap.bufferPoolPages).map(([k, v]) => (
                <div key={k} className="flex justify-between font-mono-tabular text-[11px]">
                  <span>{k}</span>
                  <span className={v.dirty ? "text-warning font-semibold" : "text-success"}>
                    {v.value}{" "}
                    {v.dirty ? tBi(locale, "(bẩn)", "(dirty)") : tBi(locale, "(sạch)", "(clean)")}
                  </span>
                </div>
              ))
            )}
          </div>

          <div className="rounded border border-border bg-background/60 p-3 space-y-1.5">
            <div className="font-semibold text-foreground">
              {tBi(
                locale,
                `WAL trên đĩa (Checkpoint LSN #${snap.checkpointLsn})`,
                `Disk WAL (Checkpoint LSN #${snap.checkpointLsn})`,
              )}
            </div>
            <div className="text-[11px] font-mono-tabular">
              {tBi(locale, "Mục WAL bền vững:", "Durable WAL entries:")} {snap.walDisk.length} ·{" "}
              {tBi(locale, "Bộ đệm OS khả biến:", "Volatile OS cache:")}{" "}
              {snap.walVolatileBuffer.length}
            </div>
            <div className="text-[10px] text-muted-foreground">
              {tBi(locale, "TX đã phục hồi:", "Recovered TXs:")}{" "}
              <span className="text-success font-semibold">{snap.recoveredTransactions}</span> ·{" "}
              {tBi(locale, "TX bị mất:", "Lost TXs:")}{" "}
              <span className="text-danger font-semibold">{snap.lostCommittedCount}</span>
            </div>
          </div>

          <div className="rounded border border-border bg-background/60 p-3 space-y-1.5">
            <div className="font-semibold text-foreground">
              {tBi(locale, "Trang dữ liệu trên đĩa", "Disk Data Pages")}
            </div>
            {Object.entries(snap.diskDataPages).map(([k, v]) => (
              <div key={k} className="flex justify-between font-mono-tabular text-[11px]">
                <span>{k}</span>
                <span className="text-accent font-semibold">{v}</span>
              </div>
            ))}
          </div>
        </div>

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle={tBi(
            locale,
            "Đã vượt qua thử thách Phục hồi sự cố WAL",
            "WAL Crash Recovery Challenge Passed",
          )}
          pendingTitle={tBi(
            locale,
            "Thử thách: Phục hồi giao dịch đã Commit sau khi mất điện",
            "Challenge: Recover a Committed Write After Power Loss",
          )}
          description={tBi(
            locale,
            "Giữ fsync: BẬT, thực hiện một lượt Ghi có Commit (và có thể thêm Ghi chưa Commit), kích hoạt 'Mô phỏng sập mất điện', rồi nhấn 'Khởi động lại & Phát lại WAL' để khôi phục trạng thái đã commit mà không áp dụng phần chưa commit.",
            "Keep fsync: ON, execute a Committed Write (and optionally an Uncommitted Write), trigger 'Simulate Power Loss Crash', then click 'Restart & Replay WAL' to restore committed state without applying uncommitted edits.",
          )}
        />
      </div>
    </div>
  );
}

// ============================================================================
// Host Export
// ============================================================================

export function DistributedAlgorithmsStorageVisualizer({
  scenarioKey,
  challengePassed,
  onChallengePassed,
}: DistributedAlgorithmsStorageVisualizerProps): React.JSX.Element {
  const locale = useLocale();

  switch (scenarioKey) {
    case "leader-election":
      return (
        <LeaderElectionPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "raft-consensus":
      return (
        <RaftConsensusPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "heartbeat-failure-detection":
      return (
        <FailureDetectionPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "vector-clocks":
      return (
        <VectorClocksPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "distributed-locks-fencing":
      return (
        <DistributedLocksFencingPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "bloom-filters":
      return (
        <BloomFilterPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "lsm-trees-compaction":
      return (
        <LsmTreeCompactionPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "write-ahead-logging":
      return (
        <WriteAheadLogPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    default:
      return (
        <div className="rounded border border-border bg-surface p-4 text-xs text-muted-foreground">
          {tBi(locale, "Mã kịch bản không được hỗ trợ:", "Unsupported scenario key:")}{" "}
          {scenarioKey}
        </div>
      );
  }
}
