import { describe, expect, it, vi } from "vitest";
import { LABS } from "@/content/fixtures/curriculum";
import { buildLoadBalancerLabSimulationConfig } from "@/content/labs/loadBalancerLabConfig";
import { SimulationEngine } from "@/engine/engine";
import { createSharedSceneResources } from "@/scene/lib/resourcePool";
import {
  adaptSnapshotToScene,
  buildLayoutFromFixture,
  computeSceneBounds,
} from "@/scene/lib/topologyAdapter";

function getLoadBalancerLabFixture() {
  const lab = LABS[0];
  if (!lab || lab.slug !== "load-balancer-tail-latency") {
    throw new Error("Expected LABS[0] to be the load-balancer-tail-latency fixture.");
  }
  return lab;
}

describe("topologyAdapter & resourcePool", () => {
  it("adapts a live SimulationEngine snapshot after runUntil(500) into SceneNodeViewModels, edges, regions, and bounds", () => {
    const lab = getLoadBalancerLabFixture();
    const layout = buildLayoutFromFixture(lab);

    const engine = new SimulationEngine(
      buildLoadBalancerLabSimulationConfig({
        seed: 4201,
        strategy: "round_robin",
        nodeBSlowdown: true,
      }),
    );
    const snapshot = engine.runUntil(500);

    expect(snapshot.simTimeMs).toBe(500);
    expect(snapshot.metrics.totalRequests).toBeGreaterThan(0);

    const adaptedSelected = adaptSnapshotToScene({
      snapshot,
      lab,
      layout,
      selectedNodeId: "api-1",
      hoveredNodeId: null,
      recoveredNodeIds: new Set(["api-3"]),
    });

    expect(adaptedSelected.nodes).toHaveLength(5);
    expect(adaptedSelected.edges).toHaveLength(4);
    expect(adaptedSelected.regions).toHaveLength(3);
    expect(adaptedSelected.regions.map((r) => r.tierCode)).toEqual([
      "AZ-INGRESS",
      "AZ-ROUTER",
      "AZ-CLUSTER",
    ]);

    const nodeById = new Map(adaptedSelected.nodes.map((n) => [n.id, n]));
    const api1 = nodeById.get("api-1");
    const lbPrimary = nodeById.get("lb-primary");
    const api3 = nodeById.get("api-3");
    const clientEdge = nodeById.get("client-edge");

    expect(api1?.isSelected).toBe(true);
    expect(api1?.isHovered).toBe(false);
    expect(api1?.isConnectedToSelected).toBe(true);

    expect(lbPrimary?.isSelected).toBe(false);
    expect(lbPrimary?.isConnectedToSelected).toBe(true);

    expect(clientEdge?.isConnectedToSelected).toBe(false);
    expect(api3?.visualState).toBe("recovering");

    const edgeById = new Map(adaptedSelected.edges.map((e) => [e.id, e]));
    expect(edgeById.get("e2")?.isHighlighted).toBe(true);
    expect(edgeById.get("e1")?.isHighlighted).toBe(false);
    expect(edgeById.get("e3")?.isHighlighted).toBe(false);
    expect(edgeById.get("e4")?.isHighlighted).toBe(false);

    // Hovered node takes focus precedence for edge highlighting & connected indicator
    const adaptedHovered = adaptSnapshotToScene({
      snapshot,
      lab,
      layout,
      selectedNodeId: "api-1",
      hoveredNodeId: "client-edge",
    });

    const hoveredNodeById = new Map(adaptedHovered.nodes.map((n) => [n.id, n]));
    const hoveredEdgeById = new Map(adaptedHovered.edges.map((e) => [e.id, e]));
    expect(hoveredNodeById.get("client-edge")?.isHovered).toBe(true);
    expect(hoveredNodeById.get("api-1")?.isSelected).toBe(true);
    expect(hoveredNodeById.get("lb-primary")?.isConnectedToSelected).toBe(true);
    expect(hoveredNodeById.get("api-2")?.isConnectedToSelected).toBe(false);
    expect(hoveredEdgeById.get("e1")?.isHighlighted).toBe(true);
    expect(hoveredEdgeById.get("e2")?.isHighlighted).toBe(false);

    // Bounds verification
    expect(adaptedSelected.bounds.center[1]).toBe(0);
    expect(Number.isFinite(adaptedSelected.bounds.center[0])).toBe(true);
    expect(Number.isFinite(adaptedSelected.bounds.center[2])).toBe(true);
    expect(adaptedSelected.bounds.radius).toBeGreaterThanOrEqual(5.5);
  });

  it("reflects crashed and overloaded node states from live snapshots", () => {
    const lab = getLoadBalancerLabFixture();
    const layout = buildLayoutFromFixture(lab);

    const engine = new SimulationEngine(
      buildLoadBalancerLabSimulationConfig({
        seed: 4201,
        baseRps: 900,
        nodeBSlowdown: true,
      }),
    );
    engine.injectFault({ type: "NODE_CRASH", nodeId: "api-1" });
    const snapshot = engine.runUntil(500);

    const adapted = adaptSnapshotToScene({
      snapshot,
      lab,
      layout,
      selectedNodeId: "lb-primary",
      hoveredNodeId: null,
    });

    const nodeById = new Map(adapted.nodes.map((n) => [n.id, n]));
    expect(nodeById.get("api-1")?.status).toBe("failed");
    expect(nodeById.get("api-1")?.visualState).toBe("offline");

    // All 4 edges connected to lb-primary are highlighted when lb-primary is selected
    expect(adapted.edges.every((e) => e.isHighlighted)).toBe(true);
  });

  it("falls back cleanly to LabFixture when snapshot is null and handles empty computeSceneBounds", () => {
    const lab = getLoadBalancerLabFixture();
    const layout = buildLayoutFromFixture(lab);

    const adapted = adaptSnapshotToScene({
      snapshot: null,
      lab,
      layout,
      selectedNodeId: "api-2",
      hoveredNodeId: null,
    });

    expect(adapted.nodes).toHaveLength(lab.nodes.length);
    expect(adapted.edges).toHaveLength(lab.edges.length);

    const api2 = adapted.nodes.find((n) => n.id === "api-2");
    expect(api2?.visualState).toBe("recovering");
    expect(api2?.isSelected).toBe(true);

    expect(computeSceneBounds([])).toEqual({
      center: [0, 0, 0],
      radius: 8,
    });
  });

  it("createSharedSceneResources exposes shared geometries and materials and disposes them cleanly", () => {
    const resources = createSharedSceneResources();

    const disposables = [
      resources.boxGeo,
      resources.cylinderGeo,
      resources.hexPrismGeo,
      resources.octahedronGeo,
      resources.torusRingGeo,
      resources.sphereGeo,
      resources.packetSphereGeo,
      resources.basePedestalGeo,
      resources.baseBodyMat,
      resources.darkChassisMat,
      resources.metalTrimMat,
    ];

    for (const item of disposables) {
      expect(item).toBeDefined();
    }

    const spies = disposables.map((item) => vi.spyOn(item, "dispose"));

    expect(() => resources.dispose()).not.toThrow();

    for (const spy of spies) {
      expect(spy).toHaveBeenCalledTimes(1);
    }
  });
});
