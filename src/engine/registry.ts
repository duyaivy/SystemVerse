import type { NodeBehaviorHandler, NodeKind } from "./types";

/**
 * Extensible registry mapping node kinds to behavior handlers.
 * Allows future phases (e.g. Raft consensus, consistent hashing ring)
 * to register new node behaviors without modifying the core engine loop.
 */
export class NodeRegistry {
  private readonly handlers = new Map<NodeKind, NodeBehaviorHandler>();

  public register(handler: NodeBehaviorHandler): void {
    this.handlers.set(handler.kind, handler);
  }

  public get(kind: NodeKind): NodeBehaviorHandler | undefined {
    return this.handlers.get(kind);
  }

  public has(kind: NodeKind): boolean {
    return this.handlers.has(kind);
  }

  public listKinds(): ReadonlyArray<NodeKind> {
    return Array.from(this.handlers.keys());
  }
}
