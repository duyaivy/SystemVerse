import type {
  EdgeId,
  NetworkConnectionDefinition,
  NodeDefinition,
  NodeId,
  SimulationTopology,
} from "./types";

/**
 * Validated directed topology graph connecting nodes and network links.
 */
export class TopologyGraph {
  private readonly nodeMap = new Map<NodeId, NodeDefinition>();
  private readonly edgeMap = new Map<EdgeId, NetworkConnectionDefinition>();
  private readonly outgoingMap = new Map<NodeId, NetworkConnectionDefinition[]>();
  private readonly incomingMap = new Map<NodeId, NetworkConnectionDefinition[]>();

  constructor(topology: SimulationTopology) {
    for (const node of topology.nodes) {
      if (this.nodeMap.has(node.id)) {
        throw new Error(`Duplicate node id in topology: "${node.id}".`);
      }
      this.nodeMap.set(node.id, node);
      this.outgoingMap.set(node.id, []);
      this.incomingMap.set(node.id, []);
    }

    for (const edge of topology.connections) {
      if (this.edgeMap.has(edge.id)) {
        throw new Error(`Duplicate connection id in topology: "${edge.id}".`);
      }
      if (!this.nodeMap.has(edge.sourceId)) {
        throw new Error(
          `Connection "${edge.id}" references unknown sourceId "${edge.sourceId}".`,
        );
      }
      if (!this.nodeMap.has(edge.targetId)) {
        throw new Error(
          `Connection "${edge.id}" references unknown targetId "${edge.targetId}".`,
        );
      }
      if (edge.baseLatencyMs < 0) {
        throw new Error(
          `Connection "${edge.id}" baseLatencyMs must be >= 0, got ${edge.baseLatencyMs}.`,
        );
      }
      this.edgeMap.set(edge.id, edge);
      this.outgoingMap.get(edge.sourceId)?.push(edge);
      this.incomingMap.get(edge.targetId)?.push(edge);
    }
  }

  public getNodes(): ReadonlyArray<NodeDefinition> {
    return Array.from(this.nodeMap.values());
  }

  public getEdges(): ReadonlyArray<NetworkConnectionDefinition> {
    return Array.from(this.edgeMap.values());
  }

  public getNode(nodeId: NodeId): NodeDefinition | undefined {
    return this.nodeMap.get(nodeId);
  }

  public getEdge(edgeId: EdgeId): NetworkConnectionDefinition | undefined {
    return this.edgeMap.get(edgeId);
  }

  public getOutgoingEdges(nodeId: NodeId): ReadonlyArray<NetworkConnectionDefinition> {
    return this.outgoingMap.get(nodeId) ?? [];
  }

  public getIncomingEdges(nodeId: NodeId): ReadonlyArray<NetworkConnectionDefinition> {
    return this.incomingMap.get(nodeId) ?? [];
  }
}
