import type {
  ArchitectureConnectionDoc,
  ArchitectureDocument,
  ArchitectureGroupDoc,
  ArchitectureNodeConfig,
  ArchitectureNodeDoc,
} from "@/lib/backendContracts";
import type { ChaosScenarioDefinition } from "@/content/schemas/chaos";
import { normalizeLegacyNodeKind } from "@/lib/playground/catalog";

export type ChaosLeverValues = Readonly<
  Record<string, string | number | boolean>
>;

export function cloneArchitectureDocument(
  doc: ArchitectureDocument,
): ArchitectureDocument {
  return {
    schemaVersion: doc.schemaVersion,
    presetKey: doc.presetKey,
    nodes: doc.nodes.map((n) => ({
      id: n.id,
      kind: n.kind,
      label: n.label,
      position: n.position ? { ...n.position } : undefined,
      config: n.config ? { ...n.config } : undefined,
    })),
    connections: doc.connections.map((c) => ({ ...c })),
    groups: doc.groups
      ? doc.groups.map((g) => ({
          ...g,
          memberNodeIds: [...g.memberNodeIds],
        }))
      : undefined,
    faults: doc.faults ? doc.faults.map((f) => ({ ...f })) : undefined,
    simulationConfig: doc.simulationConfig
      ? { ...doc.simulationConfig }
      : undefined,
    notes: doc.notes,
  };
}

export function getDefaultChaosHardeningState(
  scenario: ChaosScenarioDefinition,
): {
  readonly activeModuleIds: string[];
  readonly leverValues: Record<string, string | number | boolean>;
} {
  const leverValues: Record<string, string | number | boolean> = {};
  for (const lever of scenario.parameterLevers) {
    leverValues[lever.id] = lever.defaultValue;
  }
  return {
    activeModuleIds: [],
    leverValues,
  };
}

/**
 * Pure immutable topology transformer applying architectural hardening modules
 * and parameter levers for Chaos Engineering Step 6 ("Apply architectural improvements").
 */
export function applyChaosHardeningLevers(
  scenario: ChaosScenarioDefinition,
  activeModuleIds: ReadonlyArray<string>,
  leverValues: ChaosLeverValues,
): ArchitectureDocument {
  const base = cloneArchitectureDocument(scenario.baselineDocument);
  const activeSet = new Set(activeModuleIds);

  const nodes: ArchitectureNodeDoc[] = [...base.nodes];
  const nodeMap = new Map<string, ArchitectureNodeDoc>(
    nodes.map((n) => [n.id, n]),
  );

  let connections: ArchitectureConnectionDoc[] = [...base.connections];
  const connectionIds = new Set(connections.map((c) => c.id));

  const groups: ArchitectureGroupDoc[] = [...(base.groups ?? [])];
  const groupIds = new Set(groups.map((g) => g.id));

  for (const mod of scenario.optionalModules) {
    if (!activeSet.has(mod.id)) continue;

    if (mod.removeConnectionIds && mod.removeConnectionIds.length > 0) {
      const removed = new Set(mod.removeConnectionIds);
      connections = connections.filter((c) => !removed.has(c.id));
      for (const id of removed) connectionIds.delete(id);
    }

    for (const rawNode of mod.addNodes) {
      if (nodeMap.has(rawNode.id)) continue;
      const cloned: ArchitectureNodeDoc = {
        id: rawNode.id,
        kind: rawNode.kind,
        label: rawNode.label,
        position: rawNode.position ? { ...rawNode.position } : undefined,
        config: rawNode.config ? { ...rawNode.config } : undefined,
      };
      nodes.push(cloned);
      nodeMap.set(cloned.id, cloned);
    }

    for (const rawConn of mod.addConnections) {
      if (connectionIds.has(rawConn.id)) continue;
      connections.push({ ...rawConn });
      connectionIds.add(rawConn.id);
    }

    for (const rawGroup of mod.addGroups ?? []) {
      if (groupIds.has(rawGroup.id)) continue;
      groups.push({
        ...rawGroup,
        memberNodeIds: [...rawGroup.memberNodeIds],
      });
      groupIds.add(rawGroup.id);
    }

    for (const patch of mod.patchNodes ?? []) {
      const target = nodeMap.get(patch.nodeId);
      if (!target) continue;
      const idx = nodes.findIndex((n) => n.id === patch.nodeId);
      if (idx === -1) continue;
      const updated: ArchitectureNodeDoc = {
        ...target,
        config: {
          ...(target.config ?? {}),
          ...patch.configPatch,
        },
      };
      nodes[idx] = updated;
      nodeMap.set(updated.id, updated);
    }
  }

  for (const lever of scenario.parameterLevers) {
    const val = leverValues[lever.id] ?? lever.defaultValue;
    for (let i = 0; i < nodes.length; i += 1) {
      const node = nodes[i];
      if (!node) continue;
      const matchesId = lever.targetNodeId && node.id === lever.targetNodeId;
      const matchesKind =
        lever.targetNodeKind &&
        normalizeLegacyNodeKind(node.kind) ===
          normalizeLegacyNodeKind(lever.targetNodeKind);

      if (!matchesId && !matchesKind) continue;

      const nextConfig: Record<string, unknown> = {
        ...(node.config ?? {}),
        [lever.configKey]: val,
      };
      nodes[i] = {
        ...node,
        config: nextConfig as ArchitectureNodeConfig,
      };
    }
  }

  return {
    ...base,
    nodes,
    connections,
    groups: groups.length > 0 ? groups : undefined,
  };
}
