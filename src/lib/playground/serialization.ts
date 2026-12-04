import {
  ARCHITECTURE_DOCUMENT_SCHEMA_VERSION,
  ArchitectureDocumentSchema,
  MAX_ARCHITECTURE_CONNECTIONS,
  MAX_ARCHITECTURE_GROUPS,
  MAX_ARCHITECTURE_NODES,
  MAX_TOTAL_SIM_RPS,
  type ArchitectureConnectionDoc,
  type ArchitectureDocument,
  type ArchitectureGroupDoc,
  type ArchitectureNodeDoc,
  type ArchitectureNodeKind,
} from "@/lib/backendContracts";
import { createDefaultNodeConfig, normalizeLegacyNodeKind } from "./catalog";

export const MAX_IMPORT_JSON_BYTES = 256 * 1024; // 256 KB

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export interface MigrationResult {
  readonly document: ArchitectureDocument;
  readonly migratedFromVersion: number;
  readonly migrationNotes: ReadonlyArray<string>;
}

function assertNoPrototypePollution(value: unknown, depth = 0): void {
  if (depth > 16) {
    throw new Error("JSON nesting depth exceeds maximum allowed limit (16).");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertNoPrototypePollution(item, depth + 1);
    }
    return;
  }
  const obj = value as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Disallowed prototype key "${key}" detected in imported JSON.`);
    }
    assertNoPrototypePollution(obj[key], depth + 1);
  }
}

function sanitizeSafeId(raw: unknown, fallback: string): string {
  if (typeof raw !== "string") return fallback;
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 64);
  return cleaned.length > 0 ? cleaned : fallback;
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return val !== null && typeof val === "object" && !Array.isArray(val);
}

function mapLegacyNodeKindString(raw: unknown): ArchitectureNodeKind {
  if (typeof raw !== "string") return "app_server";
  switch (raw) {
    case "database":
      return "sql_database";
    case "message_queue":
      return "message_broker";
    case "load-balancer":
      return "load_balancer";
    case "service":
      return "app_server";
    case "queue":
      return "message_broker";
    default:
      return raw as ArchitectureNodeKind;
  }
}

function computeFallbackPosition(index: number): { x: number; y: number } {
  const col = index % 5;
  const row = Math.floor(index / 5);
  return {
    x: Math.min(90, 14 + col * 18),
    y: Math.min(86, 20 + row * 22),
  };
}

/**
 * Pure schema migration pipeline (v0 -> v1 -> v2) for untrusted or legacy
 * saved architecture documents. Validates with Zod and enforces graph/RPS bounds.
 */
export function migrateArchitectureDocument(rawInput: unknown): MigrationResult {
  assertNoPrototypePollution(rawInput);

  if (!isPlainRecord(rawInput)) {
    throw new Error("Architecture JSON root must be a plain object.");
  }

  // Support wrapper exports `{ title, description, document }` as well as raw document
  const rootObj =
    isPlainRecord(rawInput.document) && !Array.isArray(rawInput.nodes)
      ? rawInput.document
      : rawInput;

  const rawVersion = rootObj.schemaVersion;
  if (rawVersion !== undefined) {
    if (typeof rawVersion !== "number" || !Number.isInteger(rawVersion)) {
      throw new Error("Invalid schemaVersion: must be an integer.");
    }
    if (rawVersion < 0 || rawVersion > ARCHITECTURE_DOCUMENT_SCHEMA_VERSION) {
      throw new Error(
        `Unsupported architecture schemaVersion ${rawVersion}. Supported versions: 0, 1, 2.`,
      );
    }
  }

  const migratedFromVersion = typeof rawVersion === "number" ? rawVersion : 0;
  const notes: string[] = [];

  if (migratedFromVersion === 0) {
    notes.push("Migrated unversioned v0 topology payload to v2.");
  } else if (migratedFromVersion === 1) {
    notes.push("Upgraded v1 architecture schema to v2 (normalized kinds & coordinates).");
  }

  const rawNodes = Array.isArray(rootObj.nodes) ? rootObj.nodes : [];
  if (rawNodes.length === 0) {
    throw new Error("Architecture document must contain at least 1 node.");
  }
  if (rawNodes.length > MAX_ARCHITECTURE_NODES) {
    throw new Error(
      `Architecture exceeds maximum node limit (${rawNodes.length} > ${MAX_ARCHITECTURE_NODES}).`,
    );
  }

  const rawConnections = Array.isArray(rootObj.connections)
    ? rootObj.connections
    : Array.isArray(rootObj.edges)
      ? rootObj.edges
      : [];

  if (rawConnections.length > MAX_ARCHITECTURE_CONNECTIONS) {
    throw new Error(
      `Architecture exceeds maximum connection limit (${rawConnections.length} > ${MAX_ARCHITECTURE_CONNECTIONS}).`,
    );
  }

  const rawGroups = Array.isArray(rootObj.groups) ? rootObj.groups : [];
  if (rawGroups.length > MAX_ARCHITECTURE_GROUPS) {
    throw new Error(
      `Architecture exceeds maximum group limit (${rawGroups.length} > ${MAX_ARCHITECTURE_GROUPS}).`,
    );
  }

  const normalizedNodes: ArchitectureNodeDoc[] = rawNodes.map((item, idx) => {
    if (!isPlainRecord(item)) {
      throw new Error(`Node at index ${idx} must be an object.`);
    }
    const rawKind = mapLegacyNodeKindString(item.kind);
    const kind = normalizeLegacyNodeKind(rawKind);
    const id = sanitizeSafeId(item.id, `node-${idx + 1}`);
    const label =
      typeof item.label === "string" && item.label.trim().length > 0
        ? item.label.trim().slice(0, 80)
        : id;

    let position: { x: number; y: number } | undefined;
    if (isPlainRecord(item.position)) {
      const px = typeof item.position.x === "number" ? item.position.x : 50;
      const py = typeof item.position.y === "number" ? item.position.y : 50;
      position = { x: px, y: py };
    } else if (typeof item.x === "number" && typeof item.y === "number") {
      position = { x: item.x, y: item.y };
    } else {
      position = computeFallbackPosition(idx);
    }

    const baseDefaults = createDefaultNodeConfig(kind);
    const rawCfg = isPlainRecord(item.config) ? item.config : {};
    const mergedCfg: Record<string, unknown> = { ...baseDefaults, ...rawCfg };

    // Remove undefined keys to satisfy strict schemas cleanly
    for (const k of Object.keys(mergedCfg)) {
      if (mergedCfg[k] === undefined) {
        delete mergedCfg[k];
      }
    }

    return {
      id,
      kind,
      label,
      position,
      config: mergedCfg as ArchitectureNodeDoc["config"],
    };
  });

  const normalizedConnections: ArchitectureConnectionDoc[] = rawConnections.map(
    (item, idx) => {
      if (!isPlainRecord(item)) {
        throw new Error(`Connection at index ${idx} must be an object.`);
      }
      const id = sanitizeSafeId(item.id, `conn-${idx + 1}`);
      const sourceId = sanitizeSafeId(item.sourceId ?? item.from, "");
      const targetId = sanitizeSafeId(item.targetId ?? item.to, "");
      const baseLatencyMs =
        typeof item.baseLatencyMs === "number"
          ? item.baseLatencyMs
          : typeof item.latencyMs === "number"
            ? item.latencyMs
            : 5;

      return {
        id,
        sourceId,
        targetId,
        baseLatencyMs,
        ...(typeof item.jitterMs === "number" ? { jitterMs: item.jitterMs } : {}),
        ...(typeof item.maxInFlight === "number"
          ? { maxInFlight: item.maxInFlight }
          : {}),
        ...(typeof item.packetLossRate === "number"
          ? { packetLossRate: item.packetLossRate }
          : {}),
        ...(typeof item.weight === "number" ? { weight: item.weight } : {}),
        ...(typeof item.enabled === "boolean" ? { enabled: item.enabled } : {}),
        ...(typeof item.protocol === "string"
          ? { protocol: item.protocol as ArchitectureConnectionDoc["protocol"] }
          : {}),
        ...(typeof item.bandwidthRps === "number"
          ? { bandwidthRps: item.bandwidthRps }
          : {}),
        ...(typeof item.label === "string" && item.label.trim().length > 0
          ? { label: item.label.trim().slice(0, 64) }
          : {}),
      };
    },
  );

  const normalizedGroups: ArchitectureGroupDoc[] | undefined =
    rawGroups.length > 0
      ? rawGroups.map((g, idx) => {
          if (!isPlainRecord(g)) {
            throw new Error(`Group at index ${idx} must be an object.`);
          }
          const memberNodeIds = Array.isArray(g.memberNodeIds)
            ? g.memberNodeIds.filter((m): m is string => typeof m === "string")
            : [];
          return {
            id: sanitizeSafeId(g.id, `group-${idx + 1}`),
            kind: g.kind === "region" ? "region" : "cluster",
            label:
              typeof g.label === "string" && g.label.trim().length > 0
                ? g.label.trim().slice(0, 80)
                : `Group ${idx + 1}`,
            ...(typeof g.colorHex === "string" ? { colorHex: g.colorHex } : {}),
            memberNodeIds,
            ...(typeof g.description === "string" && g.description.trim().length > 0
              ? { description: g.description.trim().slice(0, 240) }
              : {}),
          };
        })
      : undefined;

  const candidate: Record<string, unknown> = {
    schemaVersion: ARCHITECTURE_DOCUMENT_SCHEMA_VERSION,
    ...(typeof rootObj.presetKey === "string"
      ? { presetKey: rootObj.presetKey }
      : {}),
    nodes: normalizedNodes,
    connections: normalizedConnections,
    ...(normalizedGroups ? { groups: normalizedGroups } : {}),
    ...(Array.isArray(rootObj.faults) ? { faults: rootObj.faults } : {}),
    ...(isPlainRecord(rootObj.simulationConfig)
      ? { simulationConfig: rootObj.simulationConfig }
      : {}),
    ...(typeof rootObj.notes === "string" && rootObj.notes.trim().length > 0
      ? { notes: rootObj.notes.trim().slice(0, 2000) }
      : {}),
  };

  const validated = ArchitectureDocumentSchema.parse(candidate);

  // Enforce total simulation RPS resource ceiling across all clients
  const totalRps = validated.nodes
    .filter((n) => n.kind === "client")
    .reduce((sum, n) => sum + (n.config?.rps ?? 60), 0);

  if (totalRps > MAX_TOTAL_SIM_RPS) {
    throw new Error(
      `Combined client traffic (${totalRps} RPS) exceeds simulation resource cap (${MAX_TOTAL_SIM_RPS} RPS).`,
    );
  }

  return {
    document: validated,
    migratedFromVersion,
    migrationNotes: notes,
  };
}

/**
 * Parses and validates an untrusted JSON string within strict byte & schema limits.
 */
export function parseUntrustedArchitectureJson(
  jsonText: string,
): MigrationResult {
  const bytes = new TextEncoder().encode(jsonText).byteLength;
  if (bytes > MAX_IMPORT_JSON_BYTES) {
    throw new Error(
      `Imported JSON exceeds maximum allowed size (${bytes} > ${MAX_IMPORT_JSON_BYTES} bytes).`,
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch (err) {
    throw new Error(
      err instanceof Error ? `Invalid JSON syntax: ${err.message}` : "Invalid JSON syntax.",
    );
  }

  return migrateArchitectureDocument(parsed);
}

export function serializeArchitectureDocument(
  document: ArchitectureDocument,
  meta?: { readonly title?: string; readonly description?: string },
): string {
  const payload = meta
    ? {
        exportedAtIso: new Date().toISOString(),
        title: meta.title ?? "SystemVerse Architecture",
        description: meta.description ?? "",
        document,
      }
    : document;

  return JSON.stringify(payload, null, 2);
}
