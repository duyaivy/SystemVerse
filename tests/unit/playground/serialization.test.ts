import { describe, it, expect } from "vitest";
import {
  MAX_IMPORT_JSON_BYTES,
  migrateArchitectureDocument,
  parseUntrustedArchitectureJson,
  serializeArchitectureDocument,
} from "@/lib/playground/serialization";
import { cloneTemplateDocument } from "@/lib/playground/templates";
import { MAX_TOTAL_SIM_RPS } from "@/lib/backendContracts";

describe("Phase 08 Untrusted JSON Import, Export & Schema Migrations", () => {
  it("migrates unversioned v0 payloads (edges[] + legacy kinds) to schema v2", () => {
    const v0Json = JSON.stringify({
      nodes: [
        { id: "c1", kind: "client", label: "Clients", x: 10, y: 50 },
        { id: "lb1", kind: "load-balancer", label: "LB", x: 35, y: 50 },
        { id: "s1", kind: "service", label: "API", x: 60, y: 50 },
        { id: "d1", kind: "database", label: "DB", x: 85, y: 50 },
      ],
      edges: [
        { id: "e1", from: "c1", to: "lb1", latencyMs: 5 },
        { id: "e2", from: "lb1", to: "s1", latencyMs: 3 },
        { id: "e3", from: "s1", to: "d1", latencyMs: 6 },
      ],
    });

    const result = parseUntrustedArchitectureJson(v0Json);
    expect(result.migratedFromVersion).toBe(0);
    expect(result.migrationNotes.length).toBeGreaterThan(0);
    expect(result.document.schemaVersion).toBe(2);
    expect(result.document.nodes.find((n) => n.id === "lb1")?.kind).toBe("load_balancer");
    expect(result.document.nodes.find((n) => n.id === "s1")?.kind).toBe("app_server");
    expect(result.document.nodes.find((n) => n.id === "d1")?.kind).toBe("sql_database");
    expect(result.document.connections[0]?.sourceId).toBe("c1");
    expect(result.document.connections[0]?.targetId).toBe("lb1");
  });

  it("upgrades v1 documents to v2 and preserves config and positions", () => {
    const v1Doc = {
      schemaVersion: 1,
      nodes: [
        { id: "c1", kind: "client", label: "Client" },
        { id: "q1", kind: "message_queue", label: "RabbitMQ" },
        { id: "d1", kind: "database", label: "Postgres" },
      ],
      connections: [
        { id: "e1", sourceId: "c1", targetId: "q1", baseLatencyMs: 4 },
        { id: "e2", sourceId: "q1", targetId: "d1", baseLatencyMs: 6 },
      ],
    };

    const result = migrateArchitectureDocument(v1Doc);
    expect(result.migratedFromVersion).toBe(1);
    expect(result.document.schemaVersion).toBe(2);
    expect(result.document.nodes.find((n) => n.id === "q1")?.kind).toBe("message_broker");
    expect(result.document.nodes.find((n) => n.id === "d1")?.kind).toBe("sql_database");
    expect(result.document.nodes[0]?.position).toBeDefined();
  });

  it("roundtrips exported v2 wrapped JSON cleanly", () => {
    const original = cloneTemplateDocument("multi-region-ha");
    const exported = serializeArchitectureDocument(original, {
      title: "Multi-Region Snapshot",
      description: "Production blueprint",
    });

    const imported = parseUntrustedArchitectureJson(exported);
    expect(imported.migratedFromVersion).toBe(2);
    expect(imported.document.nodes).toHaveLength(original.nodes.length);
    expect(imported.document.connections).toHaveLength(original.connections.length);
    expect(imported.document.groups).toHaveLength(original.groups?.length ?? 0);
  });

  it("rejects oversized payloads, prototype pollution, self-loops, future schema versions, and RPS abuse", () => {
    const oversized = JSON.stringify({
      schemaVersion: 2,
      nodes: [{ id: "c1", kind: "client", label: "C" }],
      connections: [],
      notes: "a".repeat(MAX_IMPORT_JSON_BYTES + 100),
    });
    expect(() => parseUntrustedArchitectureJson(oversized)).toThrow(/size/i);

    expect(() => parseUntrustedArchitectureJson("{bad json")).toThrow(/Invalid JSON/i);

    const polluted = '{"schemaVersion":2,"__proto__":{"polluted":true},"nodes":[{"id":"c1","kind":"client","label":"C"}],"connections":[]}';
    expect(() => parseUntrustedArchitectureJson(polluted)).toThrow(/Disallowed prototype key/i);

    expect(() =>
      migrateArchitectureDocument({
        schemaVersion: 99,
        nodes: [{ id: "c1", kind: "client", label: "C" }],
        connections: [],
      }),
    ).toThrow(/Unsupported architecture schemaVersion/i);

    expect(() =>
      migrateArchitectureDocument({
        schemaVersion: 2,
        nodes: [
          {
            id: "c1",
            kind: "client",
            label: "Flood Client 1",
            config: { rps: 6000 },
          },
          {
            id: "c2",
            kind: "client",
            label: "Flood Client 2",
            config: { rps: 6000 },
          },
        ],
        connections: [],
      }),
    ).toThrow(new RegExp(String(MAX_TOTAL_SIM_RPS)));
  });
});
