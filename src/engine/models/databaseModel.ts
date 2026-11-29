export type IndexStrategy = "full_scan" | "btree" | "btree_covering" | "hash";
export type QueryShape = "equality" | "range";

export interface IndexLookupEstimate {
  readonly strategy: IndexStrategy;
  readonly queryType: QueryShape;
  readonly rowCount: number;
  readonly pagesScanned: number;
  readonly estimatedLatencyMs: number;
  readonly indexSupported: boolean;
  readonly summary: string;
}

export type SqlIsolationLevel =
  | "read_uncommitted"
  | "read_committed"
  | "repeatable_read"
  | "serializable";

export type ConcurrencyAnomaly =
  | "dirty_read"
  | "non_repeatable_read"
  | "phantom_read"
  | "lost_update";

export interface IsolationEvaluation {
  readonly level: SqlIsolationLevel;
  readonly scenario: ConcurrencyAnomaly;
  readonly anomalyOccurs: boolean;
  readonly lockOverheadLevel: "minimal" | "moderate" | "high" | "strict";
  readonly explanation: string;
}

/**
 * Deterministic storage I/O page cost estimator comparing Full Table Scan, B-Tree,
 * Covering Index, and Hash Index across equality vs range queries.
 */
export function estimateIndexLookupCost(options: {
  readonly rowCount: number;
  readonly queryType: QueryShape;
  readonly strategy: IndexStrategy;
  readonly rowsPerPage?: number;
}): IndexLookupEstimate {
  const rows = Math.max(100, options.rowCount);
  const rowsPerPage = Math.max(10, options.rowsPerPage ?? 100);
  const totalHeapPages = Math.ceil(rows / rowsPerPage);

  if (options.strategy === "full_scan") {
    return {
      strategy: options.strategy,
      queryType: options.queryType,
      rowCount: rows,
      pagesScanned: totalHeapPages,
      estimatedLatencyMs: Number((totalHeapPages * 0.08).toFixed(2)),
      indexSupported: true,
      summary: `Reads all ${totalHeapPages.toLocaleString()} heap pages sequentially (O(N)).`,
    };
  }

  if (options.strategy === "hash") {
    if (options.queryType === "range") {
      return {
        strategy: options.strategy,
        queryType: options.queryType,
        rowCount: rows,
        pagesScanned: totalHeapPages,
        estimatedLatencyMs: Number((totalHeapPages * 0.08).toFixed(2)),
        indexSupported: false,
        summary:
          "Hash indexes cannot preserve key sort order; query falls back to full table scan (O(N)).",
      };
    }

    return {
      strategy: options.strategy,
      queryType: options.queryType,
      rowCount: rows,
      pagesScanned: 2,
      estimatedLatencyMs: 0.45,
      indexSupported: true,
      summary: "O(1) hash bucket lookup + 1 heap page fetch regardless of table size.",
    };
  }

  // B-Tree fanout ~200 keys per internal page
  const treeDepth = Math.max(2, Math.ceil(Math.log(rows) / Math.log(200)));
  const rangeExtraLeafPages = options.queryType === "range" ? 4 : 0;
  const heapFetchPages =
    options.strategy === "btree_covering"
      ? 0
      : options.queryType === "range"
        ? 25
        : 1;
  const pagesScanned = treeDepth + rangeExtraLeafPages + heapFetchPages;

  return {
    strategy: options.strategy,
    queryType: options.queryType,
    rowCount: rows,
    pagesScanned,
    estimatedLatencyMs: Number((pagesScanned * 0.25).toFixed(2)),
    indexSupported: true,
    summary:
      options.strategy === "btree_covering"
        ? `Index-only scan traverses ${treeDepth} B-Tree levels with 0 heap fetches.`
        : `Traverses ${treeDepth} B-Tree levels (${options.queryType}) + ${heapFetchPages} heap page fetch(es).`,
  };
}

/**
 * Evaluates standard SQL isolation phenomena per ANSI/PostgreSQL-style semantics.
 */
export function evaluateIsolationAnomaly(
  level: SqlIsolationLevel,
  scenario: ConcurrencyAnomaly,
): IsolationEvaluation {
  if (scenario === "dirty_read") {
    const anomalyOccurs = level === "read_uncommitted";
    return {
      level,
      scenario,
      anomalyOccurs,
      lockOverheadLevel:
        level === "read_uncommitted"
          ? "minimal"
          : level === "read_committed"
            ? "moderate"
            : level === "repeatable_read"
              ? "high"
              : "strict",
      explanation: anomalyOccurs
        ? "READ UNCOMMITTED allows Tx B to read uncommitted writes from Tx A before A rolls back."
        : `${level.toUpperCase().replace(/_/g, " ")} prevents Dirty Reads by exposing only committed data versions.`,
    };
  }

  if (scenario === "non_repeatable_read") {
    const anomalyOccurs = level === "read_uncommitted" || level === "read_committed";
    return {
      level,
      scenario,
      anomalyOccurs,
      lockOverheadLevel:
        level === "read_uncommitted"
          ? "minimal"
          : level === "read_committed"
            ? "moderate"
            : level === "repeatable_read"
              ? "high"
              : "strict",
      explanation: anomalyOccurs
        ? "Statement-level snapshots re-read newer committed updates between two SELECTs inside the same transaction."
        : "Transaction-scoped snapshot (REPEATABLE READ+) freezes reads at transaction start.",
    };
  }

  if (scenario === "phantom_read") {
    const anomalyOccurs = level === "read_uncommitted" || level === "read_committed";
    return {
      level,
      scenario,
      anomalyOccurs,
      lockOverheadLevel:
        level === "read_uncommitted"
          ? "minimal"
          : level === "read_committed"
            ? "moderate"
            : level === "repeatable_read"
              ? "high"
              : "strict",
      explanation:
        level === "serializable"
          ? "SERIALIZABLE prevents phantoms cleanly via predicate/SIREAD tracking."
          : level === "repeatable_read"
            ? "Under snapshot-based REPEATABLE READ (e.g. PostgreSQL MVCC), phantom reads are blocked by tx snapshot, though write skew still requires SERIALIZABLE."
            : "Concurrent committed INSERTs appear in repeated range predicates.",
    };
  }

  // lost_update / write skew
  const anomalyOccurs = level === "read_uncommitted" || level === "read_committed";
  return {
    level,
    scenario,
    anomalyOccurs,
    lockOverheadLevel: level === "serializable" ? "strict" : "high",
    explanation: anomalyOccurs
      ? "Without snapshot conflict detection or SELECT FOR UPDATE, two concurrent read-modify-write transactions overwrite each other."
      : level === "repeatable_read"
        ? "First-committer-wins aborts concurrent update to the same row, forcing caller retry."
        : "SERIALIZABLE aborts conflicting read-write dependency cycles cleanly.",
  };
}
