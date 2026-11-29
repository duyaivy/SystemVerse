import { describe, expect, it } from "vitest";
import type { SimulationDomainEvent, VisualPacketDescriptor } from "@/engine/types";
import { PacketVisualPool } from "@/scene/lib/packetPool";
import type { SceneEdgeViewModel } from "@/scene/types";

function makeEdges(): SceneEdgeViewModel[] {
  return [
    {
      id: "e1",
      sourceId: "client-edge",
      targetId: "lb-primary",
      from: [-6, 0, 0],
      to: [-2, 0, 0],
      enabled: true,
      inFlightCount: 2,
      packetLossRate: 0,
      latencyMultiplier: 1,
      isHighlighted: false,
      isDegraded: false,
      isPartitioned: false,
    },
    {
      id: "e2",
      sourceId: "lb-primary",
      targetId: "api-1",
      from: [-2, 0, 0],
      to: [3, 0, -2],
      enabled: true,
      inFlightCount: 2,
      packetLossRate: 0,
      latencyMultiplier: 1,
      isHighlighted: false,
      isDegraded: false,
      isPartitioned: false,
    },
    {
      id: "e3-degraded",
      sourceId: "lb-primary",
      targetId: "api-2",
      from: [-2, 0, 0],
      to: [3, 0, 0],
      enabled: true,
      inFlightCount: 1,
      packetLossRate: 0,
      latencyMultiplier: 2.0,
      isHighlighted: false,
      isDegraded: true,
      isPartitioned: false,
    },
    {
      id: "e4-disabled",
      sourceId: "lb-primary",
      targetId: "api-3",
      from: [-2, 0, 0],
      to: [3, 0, 2],
      enabled: false,
      inFlightCount: 0,
      packetLossRate: 0,
      latencyMultiplier: 1,
      isHighlighted: false,
      isDegraded: false,
      isPartitioned: true,
    },
  ];
}

function makePackets(count: number, edgeId = "e1"): VisualPacketDescriptor[] {
  return Array.from({ length: count }, (_, idx) => ({
    requestId: `req-${idx + 1}`,
    edgeId,
    progress: ((idx % 10) + 1) / 11,
  }));
}

describe("PacketVisualPool", () => {
  it("enforces a minimum pool capacity of 16 and defaults to 256", () => {
    expect(new PacketVisualPool().capacity).toBe(256);
    expect(new PacketVisualPool(4).capacity).toBe(16);
    expect(new PacketVisualPool(500).capacity).toBe(500);
  });

  it("samples high-traffic packet arrays down to <= targetCap while preserving exact totalActiveInEngine", () => {
    const pool = new PacketVisualPool(256);
    const edges = makeEdges();
    const packets = makePackets(600, "e1");

    const frame = pool.buildFrame(packets, edges, [], 100);

    expect(frame.totalActiveInEngine).toBe(600);
    expect(frame.isSampled).toBe(true);
    expect(frame.samplingStride).toBe(6);
    expect(frame.samplingStride).toBeGreaterThanOrEqual(2);
    expect(frame.renderedCount).toBeLessThanOrEqual(100);
    expect(frame.descriptors.length).toBe(frame.renderedCount);
    expect(frame.renderedCount).toBe(100);
    expect(frame.descriptors[0]?.scale).toBeGreaterThan(1);
    expect(frame.descriptors[0]?.scale).toBeLessThanOrEqual(1.45);
  });

  it("does not sample when packet count is within targetCap", () => {
    const pool = new PacketVisualPool(256);
    const edges = makeEdges();
    const packets = makePackets(24, "e2");

    const frame = pool.buildFrame(packets, edges, [], 96);

    expect(frame.totalActiveInEngine).toBe(24);
    expect(frame.renderedCount).toBe(24);
    expect(frame.isSampled).toBe(false);
    expect(frame.samplingStride).toBe(1);
    expect(frame.descriptors[0]?.scale).toBe(1);
  });

  it("classifies semantic packet kinds from SimulationDomainEvents and edge state", () => {
    const pool = new PacketVisualPool(64);
    const edges = makeEdges();
    const packets: VisualPacketDescriptor[] = [
      { requestId: "req-fail", edgeId: "e1", progress: 0.2 },
      { requestId: "req-reject", edgeId: "e2", progress: 0.3 },
      { requestId: "req-queue", edgeId: "e1", progress: 0.4 },
      { requestId: "req-ok", edgeId: "e2", progress: 0.5 },
      { requestId: "req-routed", edgeId: "e1", progress: 0.6 },
      { requestId: "req-degraded-edge", edgeId: "e3-degraded", progress: 0.7 },
      { requestId: "req-disabled-edge", edgeId: "e4-disabled", progress: 0.8 },
      { requestId: "req-missing-edge", edgeId: "non-existent", progress: 0.9 },
    ];

    const events: SimulationDomainEvent[] = [
      {
        id: 1,
        timestampMs: 10,
        kind: "REQUEST_ROUTED",
        requestId: "req-routed",
        message: "Routed",
      },
      {
        id: 2,
        timestampMs: 12,
        kind: "REQUEST_FAILED",
        requestId: "req-fail",
        message: "Failed",
      },
      {
        id: 3,
        timestampMs: 14,
        kind: "REQUEST_REJECTED",
        requestId: "req-reject",
        message: "Rejected",
      },
      {
        id: 4,
        timestampMs: 16,
        kind: "REQUEST_QUEUED",
        requestId: "req-queue",
        message: "Queued",
      },
      {
        id: 5,
        timestampMs: 18,
        kind: "REQUEST_SUCCEEDED",
        requestId: "req-ok",
        message: "Succeeded",
      },
      {
        id: 6,
        timestampMs: 20,
        kind: "REQUEST_SUCCEEDED",
        requestId: "req-disabled-edge",
        message: "Succeeded before link dropped",
      },
    ];

    const frame = pool.buildFrame(packets, edges, events, 64);

    // Unknown edge packet is omitted from descriptors, while totalActiveInEngine reflects engine count
    expect(frame.totalActiveInEngine).toBe(8);
    expect(frame.renderedCount).toBe(7);

    const byId = new Map(frame.descriptors.map((d) => [d.id, d]));
    expect(byId.get("req-fail")?.kind).toBe("failed");
    expect(byId.get("req-reject")?.kind).toBe("failed");
    expect(byId.get("req-queue")?.kind).toBe("queued");
    expect(byId.get("req-ok")?.kind).toBe("succeeded");
    expect(byId.get("req-routed")?.kind).toBe("in_flight");
    expect(byId.get("req-degraded-edge")?.kind).toBe("queued");
    // Disabled edge overrides event hint to failed
    expect(byId.get("req-disabled-edge")?.kind).toBe("failed");
    expect(byId.has("req-missing-edge")).toBe(false);
  });

  it("reuses pooled descriptor slots safely across frames without stale leakage", () => {
    const pool = new PacketVisualPool(32);
    const edges = makeEdges();

    const frame1 = pool.buildFrame(makePackets(30, "e1"), edges, [], 32);
    expect(frame1.renderedCount).toBe(30);
    expect(frame1.descriptors[29]?.id).toBe("req-30");

    // Subsequent smaller frame overwrites only the first 4 slots and trims output length
    const nextPackets: VisualPacketDescriptor[] = [
      { requestId: "next-1", edgeId: "e2", progress: 0.25 },
      { requestId: "next-2", edgeId: "e2", progress: 0.5 },
      { requestId: "next-3", edgeId: "e2", progress: 0.75 },
      { requestId: "next-4", edgeId: "e2", progress: 0.9 },
    ];
    const frame2 = pool.buildFrame(nextPackets, edges, [], 32);

    expect(frame2.totalActiveInEngine).toBe(4);
    expect(frame2.renderedCount).toBe(4);
    expect(frame2.isSampled).toBe(false);
    expect(frame2.descriptors.map((d) => d.id)).toEqual([
      "next-1",
      "next-2",
      "next-3",
      "next-4",
    ]);
    expect(frame2.descriptors[0]?.edgeId).toBe("e2");
    expect(frame2.descriptors[0]?.from).toEqual([-2, 0, 0]);
    expect(frame2.descriptors[0]?.to).toEqual([3, 0, -2]);

    // Empty frame returns zero descriptors cleanly
    const frame3 = pool.buildFrame([], edges, [], 32);
    expect(frame3.totalActiveInEngine).toBe(0);
    expect(frame3.renderedCount).toBe(0);
    expect(frame3.descriptors).toEqual([]);

    // targetCap larger than pool.capacity clamps cleanly to pool.capacity
    const frame4 = pool.buildFrame(makePackets(50, "e1"), edges, [], 999);
    expect(frame4.totalActiveInEngine).toBe(50);
    expect(frame4.isSampled).toBe(true);
    expect(frame4.samplingStride).toBe(2);
    expect(frame4.renderedCount).toBeLessThanOrEqual(pool.capacity);
  });
});
