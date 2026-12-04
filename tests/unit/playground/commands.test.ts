import { describe, it, expect } from "vitest";
import {
  canRedo,
  canUndo,
  createInitialHistory,
  executeEditorCommand,
  MAX_HISTORY_DEPTH,
  redoHistory,
  snapCoordinate,
  undoHistory,
} from "@/lib/playground/commands";
import { cloneTemplateDocument } from "@/lib/playground/templates";
import { MAX_ARCHITECTURE_NODES } from "@/lib/backendContracts";

describe("Phase 08 Playground Command-Based Editing & Bounded History", () => {
  it("snaps coordinates to GRID_SNAP_STEP when enabled and clamps to [4, 96]", () => {
    expect(snapCoordinate(12.3, true)).toBe(10);
    expect(snapCoordinate(13.8, true)).toBe(15);
    expect(snapCoordinate(-10, true)).toBe(5);
    expect(snapCoordinate(120, true)).toBe(95);
    expect(snapCoordinate(-10, false)).toBe(4);
    expect(snapCoordinate(120, false)).toBe(96);
    expect(snapCoordinate(22.34, false)).toBe(22.3);
  });

  it("supports ADD_NODE, UPDATE_NODE, MOVE_NODES, ADD_CONNECTION, UPDATE_CONNECTION, and REMOVE_CONNECTIONS with undo/redo", () => {
    let history = createInitialHistory(cloneTemplateDocument("minimal-starter"));
    expect(history.present.nodes).toHaveLength(2);
    expect(canUndo(history)).toBe(false);

    // Add cache node
    const addRes = executeEditorCommand(history, {
      type: "ADD_NODE",
      kind: "cache",
      label: "Redis Edge",
      position: { x: 43, y: 27 },
      snapToGrid: true,
    });
    expect(addRes.error).toBeUndefined();
    expect(addRes.createdNodeIds).toHaveLength(1);
    const cacheId = addRes.createdNodeIds![0]!;
    history = addRes.history;
    expect(history.present.nodes).toHaveLength(3);
    expect(history.present.nodes.find((n) => n.id === cacheId)?.position).toEqual({
      x: 45,
      y: 25,
    });

    // Update node label & config
    const updRes = executeEditorCommand(history, {
      type: "UPDATE_NODE",
      nodeId: cacheId,
      label: "Redis Cluster",
      configPatch: { hitRate: 0.92, ttlMs: 10_000 },
    });
    history = updRes.history;
    const updatedNode = history.present.nodes.find((n) => n.id === cacheId)!;
    expect(updatedNode.label).toBe("Redis Cluster");
    expect(updatedNode.config?.hitRate).toBe(0.92);

    // Move node
    history = executeEditorCommand(history, {
      type: "MOVE_NODES",
      positions: { [cacheId]: { x: 52, y: 68 } },
      snapToGrid: true,
    }).history;
    expect(history.present.nodes.find((n) => n.id === cacheId)?.position).toEqual({
      x: 50,
      y: 70,
    });

    // Connect app-1 -> cacheId
    const connRes = executeEditorCommand(history, {
      type: "ADD_CONNECTION",
      sourceId: "app-1",
      targetId: cacheId,
      baseLatencyMs: 3,
      protocol: "cache",
    });
    expect(connRes.createdConnectionId).toBeDefined();
    history = connRes.history;
    const connId = connRes.createdConnectionId!;
    expect(history.present.connections).toHaveLength(2);

    // Update connection
    history = executeEditorCommand(history, {
      type: "UPDATE_CONNECTION",
      connectionId: connId,
      patch: { baseLatencyMs: 9, packetLossRate: 0.05 },
    }).history;
    expect(
      history.present.connections.find((c) => c.id === connId)?.baseLatencyMs,
    ).toBe(9);

    // Undo connection update -> restores 3ms
    history = undoHistory(history);
    expect(
      history.present.connections.find((c) => c.id === connId)?.baseLatencyMs,
    ).toBe(3);

    // Redo -> 9ms
    expect(canRedo(history)).toBe(true);
    history = redoHistory(history);
    expect(
      history.present.connections.find((c) => c.id === connId)?.baseLatencyMs,
    ).toBe(9);

    // Remove connection clears redo on new edit
    history = undoHistory(history);
    expect(canRedo(history)).toBe(true);
    history = executeEditorCommand(history, {
      type: "REMOVE_CONNECTIONS",
      connectionIds: [connId],
    }).history;
    expect(canRedo(history)).toBe(false);
    expect(history.present.connections).toHaveLength(1);
  });

  it("supports DUPLICATE_NODES preserving internal edges, grouping, and AUTO_LAYOUT", () => {
    let history = createInitialHistory(cloneTemplateDocument("three-tier-web"));

    // Duplicate app-1 and cache-1 together (preserving e4 edge between them)
    const dupRes = executeEditorCommand(history, {
      type: "DUPLICATE_NODES",
      nodeIds: ["app-1", "cache-1"],
      snapToGrid: true,
    });
    expect(dupRes.createdNodeIds).toHaveLength(2);
    history = dupRes.history;
    expect(history.present.nodes).toHaveLength(8);
    // Original had 6 connections + 1 internal edge (app-1 -> cache-1) duplicated
    expect(history.present.connections).toHaveLength(7);

    // Create Region group
    const grpRes = executeEditorCommand(history, {
      type: "CREATE_GROUP",
      kind: "region",
      label: "US-West",
      memberNodeIds: dupRes.createdNodeIds!,
    });
    expect(grpRes.createdGroupId).toBeDefined();
    history = grpRes.history;
    expect(history.present.groups?.some((g) => g.label === "US-West")).toBe(true);

    // Update & delete group
    history = executeEditorCommand(history, {
      type: "UPDATE_GROUP",
      groupId: grpRes.createdGroupId!,
      patch: { label: "EU-Central" },
    }).history;
    expect(
      history.present.groups?.find((g) => g.id === grpRes.createdGroupId)?.label,
    ).toBe("EU-Central");

    history = executeEditorCommand(history, {
      type: "DELETE_GROUP",
      groupId: grpRes.createdGroupId!,
    }).history;
    expect(
      history.present.groups?.some((g) => g.id === grpRes.createdGroupId),
    ).toBe(false);

    // Auto-layout aligns client before LB before servers
    history = executeEditorCommand(history, {
      type: "AUTO_LAYOUT",
      snapToGrid: true,
    }).history;
    const clientPos = history.present.nodes.find((n) => n.id === "client-1")!.position!;
    const lbPos = history.present.nodes.find((n) => n.id === "lb-1")!.position!;
    const sqlPos = history.present.nodes.find((n) => n.id === "sql-1")!.position!;
    expect(clientPos.x).toBeLessThan(lbPos.x);
    expect(lbPos.x).toBeLessThan(sqlPos.x);
  });

  it("enforces bounded history depth (MAX_HISTORY_DEPTH) and node count limits", () => {
    let history = createInitialHistory(cloneTemplateDocument("minimal-starter"));

    for (let i = 0; i < MAX_HISTORY_DEPTH + 25; i += 1) {
      history = executeEditorCommand(history, {
        type: "UPDATE_NODE",
        nodeId: "app-1",
        label: `App v${i + 1}`,
      }).history;
    }

    expect(history.past).toHaveLength(MAX_HISTORY_DEPTH);
    expect(history.present.nodes.find((n) => n.id === "app-1")?.label).toBe(
      `App v${MAX_HISTORY_DEPTH + 25}`,
    );

    // Reject removing the last remaining node
    history = executeEditorCommand(history, {
      type: "REMOVE_NODES",
      nodeIds: ["client-1"],
    }).history;
    const lastRemove = executeEditorCommand(history, {
      type: "REMOVE_NODES",
      nodeIds: ["app-1"],
    });
    expect(lastRemove.error).toBeDefined();
    expect(lastRemove.history.present.nodes).toHaveLength(1);

    // Enforce MAX_ARCHITECTURE_NODES
    for (let i = 1; i < MAX_ARCHITECTURE_NODES; i += 1) {
      const res = executeEditorCommand(history, {
        type: "ADD_NODE",
        kind: "worker",
      });
      expect(res.error).toBeUndefined();
      history = res.history;
    }
    const overflow = executeEditorCommand(history, {
      type: "ADD_NODE",
      kind: "worker",
    });
    expect(overflow.error).toContain(String(MAX_ARCHITECTURE_NODES));
  });
});
