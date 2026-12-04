import {
  MAX_ARCHITECTURE_CONNECTIONS,
  MAX_ARCHITECTURE_GROUPS,
  MAX_ARCHITECTURE_NODES,
  type ArchitectureConnectionDoc,
  type ArchitectureDocument,
  type ArchitectureGroupDoc,
  type ArchitectureNodeConfig,
  type ArchitectureNodeDoc,
  type ArchitectureNodeKind,
  type ConnectionProtocol,
} from "@/lib/backendContracts";
import {
  createDefaultNodeConfig,
  getComponentCatalogItem,
  normalizeLegacyNodeKind,
} from "./catalog";

export const MAX_HISTORY_DEPTH = 100;
export const GRID_SNAP_STEP = 5;

export interface HistoryEntry {
  readonly document: ArchitectureDocument;
  readonly labelVi: string;
  readonly labelEn: string;
}

export interface EditorHistoryState {
  readonly present: ArchitectureDocument;
  readonly past: ReadonlyArray<HistoryEntry>;
  readonly future: ReadonlyArray<HistoryEntry>;
}

export type EditorCommand =
  | {
      readonly type: "ADD_NODE";
      readonly kind: ArchitectureNodeKind;
      readonly position?: { readonly x: number; readonly y: number };
      readonly label?: string;
      readonly config?: ArchitectureNodeConfig;
      readonly id?: string;
      readonly snapToGrid?: boolean;
    }
  | {
      readonly type: "REMOVE_NODES";
      readonly nodeIds: ReadonlyArray<string>;
    }
  | {
      readonly type: "MOVE_NODES";
      readonly positions: Readonly<Record<string, { readonly x: number; readonly y: number }>>;
      readonly snapToGrid?: boolean;
    }
  | {
      readonly type: "UPDATE_NODE";
      readonly nodeId: string;
      readonly label?: string;
      readonly configPatch?: Partial<ArchitectureNodeConfig>;
    }
  | {
      readonly type: "DUPLICATE_NODES";
      readonly nodeIds: ReadonlyArray<string>;
      readonly snapToGrid?: boolean;
    }
  | {
      readonly type: "ADD_CONNECTION";
      readonly sourceId: string;
      readonly targetId: string;
      readonly baseLatencyMs?: number;
      readonly protocol?: ConnectionProtocol;
      readonly label?: string;
    }
  | {
      readonly type: "REMOVE_CONNECTIONS";
      readonly connectionIds: ReadonlyArray<string>;
    }
  | {
      readonly type: "UPDATE_CONNECTION";
      readonly connectionId: string;
      readonly patch: Partial<
        Pick<
          ArchitectureConnectionDoc,
          | "baseLatencyMs"
          | "jitterMs"
          | "maxInFlight"
          | "packetLossRate"
          | "weight"
          | "enabled"
          | "protocol"
          | "label"
        >
      >;
    }
  | {
      readonly type: "CREATE_GROUP";
      readonly kind: "region" | "cluster";
      readonly label: string;
      readonly memberNodeIds: ReadonlyArray<string>;
      readonly colorHex?: string;
    }
  | {
      readonly type: "UPDATE_GROUP";
      readonly groupId: string;
      readonly patch: Partial<
        Pick<ArchitectureGroupDoc, "label" | "colorHex" | "memberNodeIds" | "description">
      >;
    }
  | {
      readonly type: "DELETE_GROUP";
      readonly groupId: string;
    }
  | {
      readonly type: "AUTO_LAYOUT";
      readonly snapToGrid?: boolean;
    }
  | {
      readonly type: "REPLACE_DOCUMENT";
      readonly document: ArchitectureDocument;
      readonly labelVi: string;
      readonly labelEn: string;
    };

export interface CommandExecutionResult {
  readonly history: EditorHistoryState;
  readonly createdNodeIds?: ReadonlyArray<string>;
  readonly createdConnectionId?: string;
  readonly createdGroupId?: string;
  readonly error?: string;
}

export function snapCoordinate(value: number, enabled: boolean): number {
  const clamped = Math.max(4, Math.min(96, value));
  if (!enabled) return Number(clamped.toFixed(1));
  const snapped = Math.round(clamped / GRID_SNAP_STEP) * GRID_SNAP_STEP;
  return Math.max(4, Math.min(96, snapped));
}

export function createInitialHistory(
  document: ArchitectureDocument,
): EditorHistoryState {
  return {
    present: document,
    past: [],
    future: [],
  };
}

export function canUndo(history: EditorHistoryState): boolean {
  return history.past.length > 0;
}

export function canRedo(history: EditorHistoryState): boolean {
  return history.future.length > 0;
}

export function undoHistory(history: EditorHistoryState): EditorHistoryState {
  if (history.past.length === 0) return history;
  const previousEntry = history.past[history.past.length - 1];
  if (!previousEntry) return history;
  const nextPast = history.past.slice(0, -1);
  const nextFuture: HistoryEntry[] = [
    {
      document: history.present,
      labelVi: previousEntry.labelVi,
      labelEn: previousEntry.labelEn,
    },
    ...history.future,
  ].slice(0, MAX_HISTORY_DEPTH);

  return {
    present: previousEntry.document,
    past: nextPast,
    future: nextFuture,
  };
}

export function redoHistory(history: EditorHistoryState): EditorHistoryState {
  if (history.future.length === 0) return history;
  const nextEntry = history.future[0];
  if (!nextEntry) return history;
  const nextFuture = history.future.slice(1);
  const nextPast = [
    ...history.past,
    {
      document: history.present,
      labelVi: nextEntry.labelVi,
      labelEn: nextEntry.labelEn,
    },
  ].slice(-MAX_HISTORY_DEPTH);

  return {
    present: nextEntry.document,
    past: nextPast,
    future: nextFuture,
  };
}

function pushHistory(
  history: EditorHistoryState,
  nextDoc: ArchitectureDocument,
  labelVi: string,
  labelEn: string,
): EditorHistoryState {
  const nextPast = [
    ...history.past,
    {
      document: history.present,
      labelVi,
      labelEn,
    },
  ].slice(-MAX_HISTORY_DEPTH);

  return {
    present: nextDoc,
    past: nextPast,
    future: [],
  };
}

function generateUniqueId(
  prefix: string,
  existingIds: ReadonlySet<string>,
): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]+/g, "-").slice(0, 24) || "item";
  let idx = 1;
  while (existingIds.has(`${cleanPrefix}-${idx}`)) {
    idx += 1;
  }
  return `${cleanPrefix}-${idx}`;
}

function computeAutoLayoutPositions(
  doc: ArchitectureDocument,
  snap: boolean,
): Record<string, { readonly x: number; readonly y: number }> {
  const nodes = doc.nodes;
  const outgoing = new Map<string, string[]>();
  const inDegree = new Map<string, number>();

  for (const n of nodes) {
    outgoing.set(n.id, []);
    inDegree.set(n.id, 0);
  }
  for (const c of doc.connections) {
    if (c.sourceId === c.targetId) continue;
    outgoing.get(c.sourceId)?.push(c.targetId);
    inDegree.set(c.targetId, (inDegree.get(c.targetId) ?? 0) + 1);
  }

  // Kahn-inspired longest-path layer assignment with cycle resilience
  const layer = new Map<string, number>();
  const seeds = nodes
    .filter(
      (n) =>
        normalizeLegacyNodeKind(n.kind) === "client" ||
        (inDegree.get(n.id) ?? 0) === 0,
    )
    .map((n) => n.id);

  const queue: string[] = seeds.length > 0 ? [...seeds] : nodes[0] ? [nodes[0].id] : [];
  for (const id of queue) {
    layer.set(id, 0);
  }

  const visits = new Map<string, number>();
  let head = 0;
  while (head < queue.length) {
    const u = queue[head];
    head += 1;
    if (!u) continue;
    const uLayer = layer.get(u) ?? 0;
    for (const v of outgoing.get(u) ?? []) {
      const count = (visits.get(v) ?? 0) + 1;
      if (count > nodes.length * 2) continue;
      visits.set(v, count);
      const nextLayer = Math.min(nodes.length - 1, uLayer + 1);
      if ((layer.get(v) ?? -1) < nextLayer) {
        layer.set(v, nextLayer);
        queue.push(v);
      }
    }
  }

  // Assign disconnected components to layer 0
  for (const n of nodes) {
    if (!layer.has(n.id)) {
      layer.set(n.id, 0);
    }
  }

  const columns = new Map<number, ArchitectureNodeDoc[]>();
  let maxLayer = 0;
  for (const n of nodes) {
    const col = layer.get(n.id) ?? 0;
    if (col > maxLayer) maxLayer = col;
    const list = columns.get(col) ?? [];
    list.push(n);
    columns.set(col, list);
  }

  const result: Record<string, { readonly x: number; readonly y: number }> = {};
  const colSpan = Math.max(1, maxLayer);

  for (const [colIdx, colNodes] of columns.entries()) {
    colNodes.sort((a, b) => (a.position?.y ?? 50) - (b.position?.y ?? 50));
    const xRaw = colSpan === 0 ? 50 : 12 + (colIdx / colSpan) * 76;
    const x = snapCoordinate(xRaw, snap);
    const count = colNodes.length;
    colNodes.forEach((node, rowIdx) => {
      const yRaw = count === 1 ? 50 : 16 + (rowIdx / (count - 1)) * 68;
      const y = snapCoordinate(yRaw, snap);
      result[node.id] = { x, y };
    });
  }

  return result;
}

export function executeEditorCommand(
  history: EditorHistoryState,
  command: EditorCommand,
): CommandExecutionResult {
  const current = history.present;

  switch (command.type) {
    case "ADD_NODE": {
      if (current.nodes.length >= MAX_ARCHITECTURE_NODES) {
        return {
          history,
          error: `Maximum ${MAX_ARCHITECTURE_NODES} nodes allowed.`,
        };
      }
      const existingIds = new Set(current.nodes.map((n) => n.id));
      const normalizedKind = normalizeLegacyNodeKind(command.kind);
      const catalogItem = getComponentCatalogItem(normalizedKind);
      const id =
        command.id && !existingIds.has(command.id)
          ? command.id
          : generateUniqueId(catalogItem.shortCode.toLowerCase(), existingIds);

      const defaultIdx = current.nodes.length;
      const fallbackX = 16 + (defaultIdx % 5) * 16;
      const fallbackY = 24 + Math.floor(defaultIdx / 5) * 18;
      const snap = command.snapToGrid ?? true;
      const pos = {
        x: snapCoordinate(command.position?.x ?? fallbackX, snap),
        y: snapCoordinate(command.position?.y ?? fallbackY, snap),
      };

      const newNode: ArchitectureNodeDoc = {
        id,
        kind: normalizedKind,
        label: command.label?.trim() || `${catalogItem.defaultLabelEn} ${current.nodes.length + 1}`,
        position: pos,
        config: {
          ...createDefaultNodeConfig(normalizedKind),
          ...(command.config ?? {}),
        },
      };

      const nextDoc: ArchitectureDocument = {
        ...current,
        nodes: [...current.nodes, newNode],
      };

      return {
        history: pushHistory(
          history,
          nextDoc,
          `Thêm ${catalogItem.labelVi}`,
          `Add ${catalogItem.labelEn}`,
        ),
        createdNodeIds: [id],
      };
    }

    case "REMOVE_NODES": {
      const removeSet = new Set(command.nodeIds);
      if (removeSet.size === 0) return { history };
      const remainingNodes = current.nodes.filter((n) => !removeSet.has(n.id));
      if (remainingNodes.length === 0) {
        return {
          history,
          error: "Architecture must keep at least 1 node.",
        };
      }
      const remainingConnections = current.connections.filter(
        (c) => !removeSet.has(c.sourceId) && !removeSet.has(c.targetId),
      );
      const remainingGroups = current.groups
        ?.map((g) => ({
          ...g,
          memberNodeIds: g.memberNodeIds.filter((id) => !removeSet.has(id)),
        }))
        .filter((g) => g.memberNodeIds.length > 0);

      const nextDoc: ArchitectureDocument = {
        ...current,
        nodes: remainingNodes,
        connections: remainingConnections,
        ...(remainingGroups && remainingGroups.length > 0
          ? { groups: remainingGroups }
          : { groups: undefined }),
      };

      return {
        history: pushHistory(
          history,
          nextDoc,
          `Xóa ${removeSet.size} thành phần`,
          `Remove ${removeSet.size} node(s)`,
        ),
      };
    }

    case "MOVE_NODES": {
      const snap = command.snapToGrid ?? true;
      let changed = false;
      const nextNodes = current.nodes.map((node) => {
        const target = command.positions[node.id];
        if (!target) return node;
        const nextPos = {
          x: snapCoordinate(target.x, snap),
          y: snapCoordinate(target.y, snap),
        };
        if (
          node.position?.x === nextPos.x &&
          node.position?.y === nextPos.y
        ) {
          return node;
        }
        changed = true;
        return { ...node, position: nextPos };
      });

      if (!changed) return { history };
      return {
        history: pushHistory(
          history,
          { ...current, nodes: nextNodes },
          "Di chuyển thành phần",
          "Move nodes",
        ),
      };
    }

    case "UPDATE_NODE": {
      let found = false;
      const nextNodes = current.nodes.map((node) => {
        if (node.id !== command.nodeId) return node;
        found = true;
        const mergedConfig: ArchitectureNodeConfig = {
          ...(node.config ?? {}),
          ...(command.configPatch ?? {}),
        };
        const cleanedConfig: Record<string, unknown> = { ...mergedConfig };
        for (const k of Object.keys(cleanedConfig)) {
          if (cleanedConfig[k] === undefined) {
            delete cleanedConfig[k];
          }
        }
        return {
          ...node,
          label:
            command.label !== undefined && command.label.trim().length > 0
              ? command.label.trim().slice(0, 80)
              : node.label,
          config: cleanedConfig as ArchitectureNodeConfig,
        };
      });

      if (!found) return { history };
      return {
        history: pushHistory(
          history,
          { ...current, nodes: nextNodes },
          "Cập nhật cấu hình node",
          "Update node settings",
        ),
      };
    }

    case "DUPLICATE_NODES": {
      const targets = current.nodes.filter((n) => command.nodeIds.includes(n.id));
      if (targets.length === 0) return { history };
      if (current.nodes.length + targets.length > MAX_ARCHITECTURE_NODES) {
        return {
          history,
          error: `Duplicating exceeds maximum ${MAX_ARCHITECTURE_NODES} nodes.`,
        };
      }

      const existingIds = new Set(current.nodes.map((n) => n.id));
      const snap = command.snapToGrid ?? true;
      const oldToNew = new Map<string, string>();
      const clones: ArchitectureNodeDoc[] = [];

      for (const node of targets) {
        const newId = generateUniqueId(`${node.id}-copy`, existingIds);
        existingIds.add(newId);
        oldToNew.set(node.id, newId);
        clones.push({
          ...node,
          id: newId,
          label: `${node.label} (Copy)`.slice(0, 80),
          position: {
            x: snapCoordinate((node.position?.x ?? 50) + 6, snap),
            y: snapCoordinate((node.position?.y ?? 50) + 6, snap),
          },
          config: node.config ? { ...node.config } : undefined,
        });
      }

      // Preserve internal edges between duplicated nodes
      const existingConnIds = new Set(current.connections.map((c) => c.id));
      const clonedEdges: ArchitectureConnectionDoc[] = [];
      for (const conn of current.connections) {
        const mappedSrc = oldToNew.get(conn.sourceId);
        const mappedDst = oldToNew.get(conn.targetId);
        if (mappedSrc && mappedDst) {
          if (
            current.connections.length + clonedEdges.length <
            MAX_ARCHITECTURE_CONNECTIONS
          ) {
            const newConnId = generateUniqueId("edge", existingConnIds);
            existingConnIds.add(newConnId);
            clonedEdges.push({
              ...conn,
              id: newConnId,
              sourceId: mappedSrc,
              targetId: mappedDst,
            });
          }
        }
      }

      const nextDoc: ArchitectureDocument = {
        ...current,
        nodes: [...current.nodes, ...clones],
        connections: [...current.connections, ...clonedEdges],
      };

      return {
        history: pushHistory(
          history,
          nextDoc,
          `Nhân bản ${clones.length} thành phần`,
          `Duplicate ${clones.length} node(s)`,
        ),
        createdNodeIds: clones.map((c) => c.id),
      };
    }

    case "ADD_CONNECTION": {
      if (command.sourceId === command.targetId) {
        return { history, error: "Self-loop connections are not permitted." };
      }
      const hasSrc = current.nodes.some((n) => n.id === command.sourceId);
      const hasDst = current.nodes.some((n) => n.id === command.targetId);
      if (!hasSrc || !hasDst) {
        return { history, error: "Connection endpoints must exist." };
      }
      if (current.connections.length >= MAX_ARCHITECTURE_CONNECTIONS) {
        return {
          history,
          error: `Maximum ${MAX_ARCHITECTURE_CONNECTIONS} connections allowed.`,
        };
      }
      const duplicate = current.connections.some(
        (c) => c.sourceId === command.sourceId && c.targetId === command.targetId,
      );
      if (duplicate) {
        return { history, error: "Connection between these nodes already exists." };
      }

      const existingIds = new Set(current.connections.map((c) => c.id));
      const id = generateUniqueId("edge", existingIds);
      const newConn: ArchitectureConnectionDoc = {
        id,
        sourceId: command.sourceId,
        targetId: command.targetId,
        baseLatencyMs: Math.max(0, command.baseLatencyMs ?? 5),
        enabled: true,
        ...(command.protocol ? { protocol: command.protocol } : {}),
        ...(command.label ? { label: command.label } : {}),
      };

      return {
        history: pushHistory(
          history,
          { ...current, connections: [...current.connections, newConn] },
          "Tạo kết nối mạng",
          "Connect nodes",
        ),
        createdConnectionId: id,
      };
    }

    case "REMOVE_CONNECTIONS": {
      const removeSet = new Set(command.connectionIds);
      if (removeSet.size === 0) return { history };
      const remaining = current.connections.filter((c) => !removeSet.has(c.id));
      if (remaining.length === current.connections.length) return { history };

      return {
        history: pushHistory(
          history,
          { ...current, connections: remaining },
          "Ngắt kết nối",
          "Disconnect nodes",
        ),
      };
    }

    case "UPDATE_CONNECTION": {
      let found = false;
      const nextConns = current.connections.map((conn) => {
        if (conn.id !== command.connectionId) return conn;
        found = true;
        const merged: Record<string, unknown> = { ...conn, ...command.patch };
        for (const k of Object.keys(merged)) {
          if (merged[k] === undefined) {
            delete merged[k];
          }
        }
        return merged as ArchitectureConnectionDoc;
      });
      if (!found) return { history };
      return {
        history: pushHistory(
          history,
          { ...current, connections: nextConns },
          "Cập nhật kết nối",
          "Update connection",
        ),
      };
    }

    case "CREATE_GROUP": {
      const existingGroups = current.groups ?? [];
      if (existingGroups.length >= MAX_ARCHITECTURE_GROUPS) {
        return {
          history,
          error: `Maximum ${MAX_ARCHITECTURE_GROUPS} groups allowed.`,
        };
      }
      const nodeIds = new Set(current.nodes.map((n) => n.id));
      const validMembers = Array.from(
        new Set(command.memberNodeIds.filter((id) => nodeIds.has(id))),
      );
      if (validMembers.length === 0) {
        return { history, error: "Select at least 1 node to group." };
      }

      const existingIds = new Set(existingGroups.map((g) => g.id));
      const id = generateUniqueId(command.kind, existingIds);
      const group: ArchitectureGroupDoc = {
        id,
        kind: command.kind,
        label: command.label.trim().slice(0, 80) || `${command.kind} ${existingGroups.length + 1}`,
        colorHex:
          command.colorHex ?? (command.kind === "region" ? "#38bdf8" : "#818cf8"),
        memberNodeIds: validMembers,
      };

      return {
        history: pushHistory(
          history,
          { ...current, groups: [...existingGroups, group] },
          `Nhóm thành ${command.kind === "region" ? "Region" : "Cluster"}`,
          `Create ${command.kind} group`,
        ),
        createdGroupId: id,
      };
    }

    case "UPDATE_GROUP": {
      const existingGroups = current.groups ?? [];
      const nextGroups = existingGroups.map((g) =>
        g.id === command.groupId ? { ...g, ...command.patch } : g,
      );
      return {
        history: pushHistory(
          history,
          { ...current, groups: nextGroups },
          "Cập nhật nhóm",
          "Update group",
        ),
      };
    }

    case "DELETE_GROUP": {
      const existingGroups = current.groups ?? [];
      const nextGroups = existingGroups.filter((g) => g.id !== command.groupId);
      return {
        history: pushHistory(
          history,
          {
            ...current,
            groups: nextGroups.length > 0 ? nextGroups : undefined,
          },
          "Xóa nhóm",
          "Delete group",
        ),
      };
    }

    case "AUTO_LAYOUT": {
      const positions = computeAutoLayoutPositions(
        current,
        command.snapToGrid ?? true,
      );
      const nextNodes = current.nodes.map((n) => ({
        ...n,
        position: positions[n.id] ?? n.position ?? { x: 50, y: 50 },
      }));
      return {
        history: pushHistory(
          history,
          { ...current, nodes: nextNodes },
          "Tự động sắp xếp bố cục",
          "Auto-layout topology",
        ),
      };
    }

    case "REPLACE_DOCUMENT": {
      return {
        history: pushHistory(
          history,
          command.document,
          command.labelVi,
          command.labelEn,
        ),
      };
    }
  }
}
