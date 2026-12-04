import { describe, it, expect } from "vitest";
import { SimulationEngine } from "@/engine/engine";
import { COMPONENT_CATALOG, createDefaultNodeConfig } from "@/lib/playground/catalog";
import {
  analyzeBottlenecksAndPropagation,
  compileArchitectureToSimulationConfig,
  runDeterministicBenchmark,
} from "@/lib/playground/compiler";
import { cloneTemplateDocument, PLAYGROUND_TEMPLATES } from "@/lib/playground/templates";
import { validateArchitecture } from "@/lib/playground/validator";
import type { ArchitectureDocument } from "@/lib/backendContracts";

describe("Phase 08 Architecture Validation, Compilation & Simulation Compatibility", () => {
  it("validates all 6 curated templates with 0 errors and simulates them deterministically", () => {
    expect(PLAYGROUND_TEMPLATES).toHaveLength(6);

    for (const tpl of PLAYGROUND_TEMPLATES) {
      const report = validateArchitecture(tpl.document);
      expect(report.validForSimulation).toBe(true);
      expect(report.errors).toHaveLength(0);

      const bench1 = runDeterministicBenchmark(tpl.document, {
        seed: 4201,
        durationMs: 2500,
      });
      const bench2 = runDeterministicBenchmark(tpl.document, {
        seed: 4201,
        durationMs: 2500,
      });

      expect(bench1.totalRequests).toBeGreaterThan(0);
      expect(bench1.completedRps).toBe(bench2.completedRps);
      expect(bench1.p95LatencyMs).toBe(bench2.p95LatencyMs);
    }
  });

  it("compiles and executes every one of the 19 concrete component types in SimulationEngine", () => {
    expect(COMPONENT_CATALOG).toHaveLength(19);

    const nonClientKinds = COMPONENT_CATALOG.filter((c) => c.kind !== "client");
    const nodes: ArchitectureDocument["nodes"] = [
      {
        id: "client-root",
        kind: "client",
        label: "Root Client",
        config: { ...createDefaultNodeConfig("client"), rps: 50 },
      },
      ...nonClientKinds.map((item, idx) => ({
        id: `comp-${idx}-${item.kind}`,
        kind: item.kind,
        label: item.labelEn,
        config: createDefaultNodeConfig(item.kind),
      })),
    ];

    const connections: ArchitectureDocument["connections"] = [];
    for (let i = 0; i < nodes.length - 1; i += 1) {
      connections.push({
        id: `edge-${i}`,
        sourceId: nodes[i]!.id,
        targetId: nodes[i + 1]!.id,
        baseLatencyMs: 2,
      });
    }

    const doc: ArchitectureDocument = {
      schemaVersion: 2,
      nodes,
      connections,
    };

    const report = validateArchitecture(doc);
    expect(report.validForSimulation).toBe(true);

    const compiled = compileArchitectureToSimulationConfig(doc, { seed: 777 });
    const engine = new SimulationEngine(compiled.config);
    const snap = engine.runUntil(3000);

    expect(snap.metrics.totalRequests).toBeGreaterThan(20);
    expect(snap.recentTraces).toBeDefined();
    expect(snap.recentTraces!.length).toBeGreaterThan(0);
    const sampleTrace = snap.recentTraces![0]!;
    expect(sampleTrace.hops.length).toBeGreaterThan(1);
    expect(sampleTrace.totalLatencyMs).toBeGreaterThanOrEqual(0);
  });

  it("distinguishes blocking errors (loops, missing client, inbound to client, invalid combos) from educational suggestions (SPOF, unreachable, direct DB)", () => {
    // 1. Routing loop + inbound to client
    const loopDoc: ArchitectureDocument = {
      schemaVersion: 2,
      nodes: [
        { id: "c1", kind: "client", label: "Client", config: { rps: 50 } },
        { id: "a1", kind: "app_server", label: "App 1" },
        { id: "a2", kind: "app_server", label: "App 2" },
      ],
      connections: [
        { id: "e1", sourceId: "c1", targetId: "a1", baseLatencyMs: 2 },
        { id: "e2", sourceId: "a1", targetId: "a2", baseLatencyMs: 2 },
        { id: "e3", sourceId: "a2", targetId: "a1", baseLatencyMs: 2 },
        { id: "e4", sourceId: "a2", targetId: "c1", baseLatencyMs: 2 },
      ],
    };
    const loopReport = validateArchitecture(loopDoc);
    expect(loopReport.validForSimulation).toBe(false);
    expect(loopReport.errors.some((e) => e.code === "ROUTING_LOOP")).toBe(true);
    expect(
      loopReport.errors.some((e) => e.code === "INVALID_CONNECTION_INTO_CLIENT"),
    ).toBe(true);

    // 2. Direct client -> DB + unreachable node + SPOF are non-blocking educational suggestions
    const suggestionDoc: ArchitectureDocument = {
      schemaVersion: 2,
      nodes: [
        { id: "c1", kind: "client", label: "Client", config: { rps: 50 } },
        { id: "db1", kind: "sql_database", label: "Primary SQL" },
        { id: "idle1", kind: "worker", label: "Orphan Worker" },
      ],
      connections: [{ id: "e1", sourceId: "c1", targetId: "db1", baseLatencyMs: 5 }],
    };
    const suggReport = validateArchitecture(suggestionDoc);
    expect(suggReport.validForSimulation).toBe(true);
    expect(suggReport.errors).toHaveLength(0);
    expect(
      suggReport.suggestions.some((s) => s.code === "DIRECT_CLIENT_TO_DATABASE"),
    ).toBe(true);
    expect(
      suggReport.suggestions.some((s) => s.code === "UNREACHABLE_NODE"),
    ).toBe(true);
    expect(
      suggReport.suggestions.some((s) => s.code === "SINGLE_POINT_OF_FAILURE"),
    ).toBe(true);
  });

  it("guards against infinite cycles inside SimulationEngine with routing_loop_detected and analyzes bottlenecks", () => {
    const cyclicDoc: ArchitectureDocument = {
      schemaVersion: 2,
      nodes: [
        { id: "c1", kind: "client", label: "Client", config: { rps: 20 } },
        { id: "a1", kind: "app_server", label: "A1", config: { maxConcurrency: 10, processingLatencyMs: 2 } },
        { id: "a2", kind: "app_server", label: "A2", config: { maxConcurrency: 10, processingLatencyMs: 2 } },
      ],
      connections: [
        { id: "e1", sourceId: "c1", targetId: "a1", baseLatencyMs: 1 },
        { id: "e2", sourceId: "a1", targetId: "a2", baseLatencyMs: 1 },
        { id: "e3", sourceId: "a2", targetId: "a1", baseLatencyMs: 1 },
      ],
    };

    const compiled = compileArchitectureToSimulationConfig(cyclicDoc, { seed: 99 });
    const engine = new SimulationEngine(compiled.config);
    const snap = engine.runUntil(1000);

    expect(snap.recentTraces?.some((t) => t.failureReason === "routing_loop_detected")).toBe(
      true,
    );

    // Bottleneck analysis on failed node
    const baselineDoc = cloneTemplateDocument("three-tier-web");
    const compiledBase = compileArchitectureToSimulationConfig(baselineDoc, { seed: 4201 });
    const engBase = new SimulationEngine(compiledBase.config);
    engBase.runUntil(1000);
    engBase.injectFault({ type: "NODE_CRASH", nodeId: "sql-1" });
    const crashedSnap = engBase.runUntil(2000);
    const analysis = analyzeBottlenecksAndPropagation(crashedSnap, baselineDoc);
    expect(analysis.failedNodes.some((f) => f.nodeId === "sql-1")).toBe(true);
    expect(
      analysis.propagationChains.some(
        (p) => p.targetNodeId === "sql-1" && p.reason === "downstream_failed",
      ),
    ).toBe(true);
  });
});
