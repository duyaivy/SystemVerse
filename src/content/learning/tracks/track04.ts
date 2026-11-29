import {
  LEARNING_SCHEMA_VERSION,
  type LessonDefinition,
} from "@/content/schemas/lesson";

export const TRACK_04_LESSONS: ReadonlyArray<LessonDefinition> = [
  // =========================================================================
  // 25. Relational vs NoSQL Databases
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t4-25-relational-vs-nosql-databases",
    slug: "relational-vs-nosql-databases",
    trackId: "track-04",
    trackSlug: "database-fundamentals",
    number: 25,
    order: 1,
    status: "published",
    difficulty: "beginner",
    estimatedMinutes: 16,
    prerequisites: ["t1-01-client-server-architecture"],
    tags: ["databases", "relational", "nosql", "normalization", "sharding"],
    title: "Relational vs NoSQL Databases",
    subtitle: "Normalized relational integrity vs. partition-key document aggregates",
    summary:
      "Compare normalized relational schemas with denormalized NoSQL document and key-value stores across join expressiveness, ACID invariants, schema evolution, and horizontal sharding boundaries.",
    learningObjectives: [
      "Contrast normalized multi-table relational modeling against self-contained document aggregates for high-throughput partition-key access.",
      "Explain why foreign-key joins complicate horizontal sharding whereas partition-key aggregates scale out across independent shards.",
      "Select the appropriate storage paradigm by analyzing read/write shapes, consistency requirements, and cross-entity query patterns.",
    ],
    theorySections: [
      {
        id: "rel-nosql-normalization-vs-aggregates",
        heading: "Normalized Tables vs. Self-Contained Aggregates",
        summary:
          "Relational databases eliminate redundancy via normalization and joins, while NoSQL document/KV stores co-locate related data for single-hop shard reads.",
        body: "Relational engines (such as PostgreSQL and MySQL) implement Codd's relational model: entities are split into normalized tables (`orders`, `line_items`, `accounts`) linked by foreign keys and enforced by strict DDL constraints (`NOT NULL`, `UNIQUE`, `CHECK`, `FOREIGN KEY`). Updating a customer address or product price happens in exactly one row, eliminating update anomalies, and an ad-hoc SQL planner resolves arbitrary joins across tables. By contrast, Document and Key-Value NoSQL systems (such as DynamoDB or sharded MongoDB) optimize around aggregate locality: all data needed for one request is embedded into a single document keyed by a partition key so reads and writes hit one shard in a single network hop.",
        keyPoints: [
          "Normalization optimizes write consistency and ad-hoc join flexibility at the cost of join assembly at read time.",
          "Denormalized aggregates optimize predictable single-key reads and writes, shifting join or fan-out responsibility to application code or pre-materialized views.",
          "Schema-on-write (SQL DDL) catches malformed records at storage boundaries; schema-on-read (NoSQL) shifts structural validation into application code.",
        ],
      },
      {
        id: "rel-nosql-sharding-and-access-patterns",
        heading: "Access Patterns, Multi-Entity Transactions, and Horizontal Sharding",
        summary:
          "Cross-table ACID transactions are natural on a single relational primary, while partition-key isolation lets NoSQL scale writes horizontally.",
        body: "When an application must debit one account, credit another, and insert an audit ledger row atomically, a single-node relational engine coordinates those tables inside one local ACID transaction. However, once write volume outgrows a single primary machine and must be partitioned across dozens of shards, distributed cross-shard joins and two-phase commits introduce steep latency and availability penalties. Partition-key NoSQL databases embrace this constraint from day one: every record carries an explicit shard/partition key (such as `device_id` or `user_id`), routing high-velocity telemetry or profile lookups straight to the owning shard without distributed joins.",
        keyPoints: [
          "Use relational storage when invariants span multiple entities (ledgers, order line items, billing) and query shapes evolve over time.",
          "Use key-value or document stores when traffic is dominated by high-write partition-key ingestion, session blobs, or predictable per-entity aggregates.",
          "Many production architectures are polyglot—pairing PostgreSQL for transactional core records with DynamoDB, Cassandra, or Redis for high-volume telemetry.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "storage_index",
      scenarioKey: "relational-vs-nosql",
      stepLabels: [
        "Compare Workload Access Patterns",
        "Normalized Relational Joins",
        "Sharded Document Aggregate",
      ],
      challengeTargetSummary:
        "Align High-Write Telemetry workload with NoSQL Document/KV shard lookup",
      challengeValidationKey: "relational-vs-nosql-fit",
    },
    guidedSteps: [
      {
        id: "rel-nosql-step-1",
        title: "Inspect Financial Orders With Relational Storage",
        instruction:
          "Keep Workload Shape set to 'Financial Orders (Multi-Table Joins + ACID)' and Database Engine Choice set to 'Relational (PostgreSQL · Normalized)'.",
        recommendedAction:
          "Review the Data Layout verdict and join/sharding trade-offs for normalized financial records.",
        observationPrompt:
          "Notice that normalized foreign keys enforce ACID invariants cleanly across Orders, LineItems, and Accounts using the native SQL planner.",
      },
      {
        id: "rel-nosql-step-2",
        title: "Observe Mismatch on High-Write Telemetry",
        instruction:
          "Switch Workload Shape to 'High-Write Telemetry / User Profiles (Sharded by Key)' while leaving the engine on 'Relational (PostgreSQL · Normalized)'.",
        recommendedAction:
          "Select the High-Write Telemetry workload and inspect the resulting Friction / Trade-off badge.",
        observationPrompt:
          "Notice the friction: strict cross-table foreign keys and single-primary coordination impede effortless horizontal sharding across partition keys.",
      },
      {
        id: "rel-nosql-step-3",
        title: "Align Telemetry With Sharded Document/KV",
        instruction:
          "Switch Database Engine Choice to 'NoSQL Document/KV (Sharded Aggregate)' to match the partition-keyed telemetry workload.",
        recommendedAction:
          "Click 'NoSQL Document/KV (Sharded Aggregate)' and verify the Optimal Fit badge.",
        observationPrompt:
          "Observe how co-locating each entity's fields by partition key enables 1-hop shard routing and built-in horizontal write scaling.",
      },
    ],
    experiments: [
      {
        id: "rel-nosql-exp-mismatch",
        title: "Cross-Entity Joins on a Document Store",
        hypothesis:
          "Pairing the Financial Orders (Multi-Table Joins + ACID) workload with a NoSQL Document/KV engine will expose manual join friction and application-enforced schema trade-offs.",
        controlsToAdjust: [
          "Workload Shape -> Financial Orders (Multi-Table Joins + ACID)",
          "Database Engine Choice -> NoSQL Document/KV (Sharded Aggregate)",
        ],
        expectedObservation:
          "The comparator flags 'Friction / Trade-off', noting that ad-hoc joins require manual application fan-out and schema constraints move into app code.",
        takeaway:
          "NoSQL does not eliminate data relationships—if your core queries join across many entities, you end up re-implementing joins poorly in application memory.",
      },
      {
        id: "rel-nosql-exp-polyglot",
        title: "Matching Engine Strengths to Access Patterns",
        hypothesis:
          "Aligning Financial Orders with Relational SQL and High-Write Telemetry with NoSQL Document/KV will yield 'Optimal Fit' for both workloads for opposite architectural reasons.",
        controlsToAdjust: [
          "Test Orders + Relational, then Telemetry + NoSQL Document/KV",
        ],
        expectedObservation:
          "Each pair matches its primary constraint: native SQL planner + strict DDL for Orders vs. built-in partition-key sharding for Telemetry.",
        takeaway:
          "Database selection is an access-pattern and consistency decision, not a popularity contest.",
      },
    ],
    challenge: {
      id: "rel-nosql-challenge",
      title: "Match High-Write Key Partitioning",
      prompt:
        "Select the High-Write Telemetry / User Profiles workload in the comparator and pair it with the NoSQL Document/KV engine for shard-local aggregate lookups.",
      hints: [
        "Set Workload Shape to 'High-Write Telemetry / User Profiles (Sharded by Key)'.",
        "Set Database Engine Choice to 'NoSQL Document/KV (Sharded Aggregate)'.",
      ],
      successMessage:
        "Optimal match confirmed! Partition-keyed document aggregates route telemetry reads and writes directly to their owning shard in a single hop.",
    },
    nodeExplanations: [
      {
        nodeId: "relational-engine",
        label: "Relational SQL Engine (PostgreSQL)",
        role: "Stores normalized rows in tables linked by foreign keys and executes multi-table joins and ACID transactions via a cost-based query planner.",
        healthyBehavior:
          "Enforces schema constraints at write time, avoids duplicate data anomalies, and supports rich ad-hoc SQL filters and aggregations.",
        failureMode:
          "Suffers write ceiling and cross-shard join penalties if forced to shard heavily normalized tables across many independent nodes.",
        tuningTip:
          "Keep hot transactional entities normalized on a well-indexed primary, and offload append-only telemetry or archival blobs to partitioned or external stores.",
      },
      {
        nodeId: "nosql-shard-router",
        label: "NoSQL Document / KV Shard",
        role: "Hashes or range-partitions self-contained aggregates by partition key so single-key reads and writes hit one owning storage node.",
        healthyBehavior:
          "Delivers predictable low-latency lookups and linear write throughput as shards are added horizontally.",
        failureMode:
          "Experiences hot-shard throttling when partition keys are skewed (e.g., celebrity IDs) or expensive scatter-gather scans for non-key queries.",
        tuningTip:
          "Design partition keys for high cardinality and even write distribution; pre-materialize secondary access views only where read patterns are known upfront.",
      },
    ],
    quiz: [
      {
        id: "rel-nosql-q1",
        conceptTag: "data-modeling",
        question:
          "Why does storing a denormalized order document inside a NoSQL store speed up single-order reads while complicating global reporting?",
        options: [
          {
            id: "a",
            text: "NoSQL databases do not persist data to disk and lose records on restart.",
            whyWrong: "Production NoSQL stores persist to disk with WAL/SSTables; durability is not the reason joins are harder.",
          },
          {
            id: "b",
            text: "Co-locating order and line-item fields enables 1-hop partition-key reads, but cross-document aggregations require scatter-gather or external ETL.",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "Relational databases cannot store JSON or nested data structures.",
            whyWrong: "Modern relational engines such as PostgreSQL support JSONB columns and indexes natively.",
          },
          {
            id: "d",
            text: "NoSQL engines automatically reject all queries that filter by primary key.",
            whyWrong: "Primary/partition-key lookups are precisely the fastest path in NoSQL stores.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Embedding related sub-entities inside one document avoids joins on the primary key path, but queries spanning arbitrary documents lack a global relational join planner and must fan out across shards or run through an analytics pipeline.",
      },
      {
        id: "rel-nosql-q2",
        conceptTag: "normalization",
        question:
          "In a normalized relational schema, what primary problem do foreign keys and separate lookup tables prevent?",
        options: [
          {
            id: "a",
            text: "Update anomalies where changing a shared attribute (such as a merchant name) leaves stale copies in thousands of duplicated rows.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Network packet loss between the client browser and the DNS resolver.",
            whyWrong: "Normalization governs logical table structure inside the database, not DNS transport.",
          },
          {
            id: "c",
            text: "The need for database indexes on large tables.",
            whyWrong: "Normalized tables still require indexes on foreign keys and filter predicates to avoid sequential scans.",
          },
          {
            id: "d",
            text: "Replication lag between primary and read replicas.",
            whyWrong: "Replication lag depends on WAL shipping and apply speed, not table normalization.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Storing canonical attributes once and referencing them via foreign keys guarantees a single source of truth so updates never leave inconsistent copies.",
      },
      {
        id: "rel-nosql-q3",
        conceptTag: "sharding",
        question:
          "An IoT fleet ingests 150,000 sensor telemetry payloads per second, queried strictly by `(device_id, timestamp)`. Which storage model fits most naturally?",
        options: [
          {
            id: "a",
            text: "A single unsharded relational node performing multi-table joins on every write.",
            whyWrong: "A single node faces severe write I/O bottlenecks at 150k writes/sec, and unnecessary joins add overhead.",
          },
          {
            id: "b",
            text: "A horizontally partitioned NoSQL / wide-column store sharded by `device_id` (or time-bucketed device key).",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "An in-memory-only HTTP session cookie stored on client browsers.",
            whyWrong: "Sensor fleets cannot store shared telemetry history inside browser cookies.",
          },
          {
            id: "d",
            text: "A relational schema with `READ UNCOMMITTED` isolation and zero indexes.",
            whyWrong: "Lowering isolation does not horizontally partition write capacity across nodes.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "High-velocity time-series or telemetry keyed cleanly by `(device_id, timestamp)` partitions naturally across shards with zero cross-shard joins.",
      },
      {
        id: "rel-nosql-q4",
        conceptTag: "schema-evolution",
        question:
          "How does 'schema-on-write' (SQL DDL) differ from 'schema-on-read' (schemaless Document stores) during rapid product iteration?",
        options: [
          {
            id: "a",
            text: "Schema-on-write refuses invalid types or missing required fields at insert time, whereas schema-on-read lets varied shapes be written and pushes parsing defensively into readers.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Schema-on-read automatically converts every document into Third Normal Form.",
            whyWrong: "Document stores retain nested, denormalized shapes rather than normalizing into 3NF.",
          },
          {
            id: "c",
            text: "Schema-on-write forbids adding new columns after a table is created.",
            whyWrong: "SQL tables support `ALTER TABLE` migrations; validation is enforced on writes, not frozen forever.",
          },
          {
            id: "d",
            text: "Schema-on-read guarantees zero application bugs when fields are renamed.",
            whyWrong: "Old documents with legacy field names persist unless migrated or handled by defensive reader code.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Even 'schemaless' NoSQL databases have an implicit schema—it just lives in application deserializers rather than database DDL constraints.",
      },
      {
        id: "rel-nosql-q5",
        conceptTag: "workload-fit",
        question:
          "A double-entry accounting ledger must atomically debit account A, credit account B, enforce non-negative balances, and support ad-hoc auditor queries across accounts. Which choice is strongest?",
        options: [
          {
            id: "a",
            text: "A relational ACID database (e.g., PostgreSQL) with normalized ledger tables and explicit constraints.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "An eventually consistent key-value store with no multi-key transactions.",
            whyWrong: "Without atomic multi-row commits, a crash between debit and credit corrupts the ledger invariant.",
          },
          {
            id: "c",
            text: "Write-back caching without a durable backing store.",
            whyWrong: "Volatile write-back buffers can lose committed financial transfers on power loss.",
          },
          {
            id: "d",
            text: "Storing ledger rows in unindexed CSV files on each stateless app server.",
            whyWrong: "Stateless app servers cannot share consistent local CSV state or enforce transactional locks.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Multi-row invariants, strict constraints, and flexible audit queries are the core sweet spot of relational ACID databases.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Stripe Ledger & Core Payments (Relational / Sharded SQL)",
        scenario:
          "Financial balances, invoices, and double-entry ledger lines demand strict foreign-key integrity and multi-row ACID transactions.",
        whyItFits:
          "Normalized relational schemas enforce invariants at the storage boundary so money is never duplicated or half-transferred.",
      },
      {
        system: "Discord Message Storage (Cassandra / ScyllaDB Wide-Column NoSQL)",
        scenario:
          "Trillions of chat messages are partitioned by `(channel_id, bucket)` so reading recent channel history hits a single partition sequentially.",
        whyItFits:
          "Predictable partition-key access and massive append-heavy write volume scale horizontally far more easily than cross-node relational joins.",
      },
    ],
    tradeOffs: {
      pros: [
        "Relational models enforce strong schemas, ACID multi-row transactions, and flexible ad-hoc SQL joins.",
        "NoSQL document/KV engines provide built-in partition-key sharding, horizontal write scaling, and low-latency aggregate reads.",
      ],
      cons: [
        "Relational schemas face horizontal sharding complexity once write traffic exceeds a single primary server.",
        "NoSQL aggregate stores push join orchestration, referential integrity, and schema versioning into application code.",
      ],
      useWhen:
        "Selecting a primary data store: choose Relational for interconnected transactional entities and evolving queries; choose NoSQL for high-write partition-key workloads.",
      avoidWhen:
        "Adopting NoSQL solely to 'avoid schemas' when your domain actually relies heavily on multi-entity joins and relational invariants.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Comparator abstracts typical single-primary PostgreSQL vs. partition-keyed NoSQL Document/KV engines without distributed NewSQL (e.g., Spanner/CockroachDB) hybrids.",
        "Assumes partition keys in the NoSQL scenario are well-distributed without extreme hot-key skew.",
      ],
      limitations: [
        "Modern relational databases support JSONB and logical sharding extensions, while many NoSQL systems now offer limited multi-document transactions—real boundaries are a spectrum.",
        "Does not quantify network serialization cost or secondary index write amplification in bytes.",
      ],
      disclaimer:
        "Use the comparator as a structural decision model; always benchmark your exact query mix, skew, and transaction size on target engines.",
    },
    glossaryTermIds: ["acid", "horizontal-scaling"],
    references: [
      {
        id: "ref-codd-1970",
        title: "A Relational Model of Data for Large Shared Data Banks",
        source: "E. F. Codd, Communications of the ACM 13(6):377–387 (1970)",
        kind: "paper",
        note: "Foundational paper defining relations, normalization, and declarative data independence.",
      },
      {
        id: "ref-ddia-ch2",
        title: "Designing Data-Intensive Applications — Chapter 2: Data Models and Query Languages",
        source: "Martin Kleppmann, O'Reilly Media (2017)",
        kind: "book",
        note: "Detailed engineering comparison of relational, document, and graph models under impedance mismatch and locality trade-offs.",
      },
    ],
  },

  // =========================================================================
  // 26. Database Indexing
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t4-26-database-indexing",
    slug: "database-indexing",
    trackId: "track-04",
    trackSlug: "database-fundamentals",
    number: 26,
    order: 2,
    status: "published",
    difficulty: "beginner",
    estimatedMinutes: 16,
    prerequisites: ["t4-25-relational-vs-nosql-databases"],
    tags: ["indexing", "btree", "seq-scan", "covering-index", "storage-io"],
    title: "Database Indexing",
    subtitle: "Eliminating O(N) table scans with B-Tree lookups and covering index-only scans",
    summary:
      "Measure how 8KB storage pages accumulate during an O(N) full table scan versus an O(log N) B-Tree lookup, and see when a Covering Index eliminates the final heap fetch completely.",
    learningObjectives: [
      "Contrast the 8KB page I/O cost of an O(N) Sequential Scan against an O(log N) B-Tree index traversal as tables grow from 10k to 10M rows.",
      "Distinguish a secondary index lookup (index traversal plus random heap page fetch) from a Covering Index-Only Scan.",
      "Evaluate write-amplification and storage trade-offs introduced by maintaining redundant secondary indexes on write-heavy tables.",
    ],
    theorySections: [
      {
        id: "idx-pages-and-seq-scan",
        heading: "8KB Pages and the Cost of Full Table Sequential Scans",
        summary:
          "Databases read storage in fixed-size blocks (e.g., 8KB pages); without an index, finding one row forces scanning every heap page.",
        body: "Relational engines such as PostgreSQL organize table rows (tuples) inside fixed-size 8KB heap pages (roughly ~100 medium-width rows per page). On a tiny 10,000-row table, reading all 100 heap pages sequentially takes only a few milliseconds—often matching or beating an index lookup. At 1,000,000 rows (10,000 pages) or 10,000,000 rows (100,000 pages), however, an unindexed `WHERE id = 42` query must pull tens of thousands of pages through the buffer pool or off disk (`O(N)` I/O), burning CPU, evicting hot cache pages, and spiking query latency.",
        keyPoints: [
          "Query latency is dominated by how many 8KB pages must be inspected, not merely row count in the abstract.",
          "At 1M rows (~100 rows/page), a Sequential Scan reads 10,000 pages; at 10M rows it reads 100,000 pages.",
          "On very small tables, a query planner legitimately prefers a Sequential Scan because sequential reads avoid random pointer chasing.",
        ],
      },
      {
        id: "idx-secondary-vs-covering",
        heading: "Secondary Indexes, Heap Fetches, and Covering Index-Only Scans",
        summary:
          "A B-Tree index narrows 10M rows down to 3–4 tree hops, and a Covering Index avoids touching the main table heap altogether.",
        body: "A B-Tree index stores sorted `(key -> tuple_pointer)` entries across high-fanout internal pages (~200+ children per 8KB page). Even across 10,000,000 rows, tree depth stays around 3–4 levels (`ceil(log_200(10M)) = 3`), so finding a matching pointer takes only 3 index pages plus 1 heap page fetch (`4` pages total—over 20,000x fewer pages than a 10M-row full scan!). Better yet, if every column requested by `SELECT` and `WHERE` lives inside the index itself (for example `CREATE INDEX idx_users_email_status ON users(email) INCLUDE (status)`), the engine performs a Covering Index-Only Scan with zero heap fetches—as long as the visibility map confirms the page is visible to all snapshots.",
        keyPoints: [
          "High B-Tree fanout keeps tree height logarithmic (typically 2–4 hops even for tens of millions of rows).",
          "Secondary index lookups still incur random heap I/O unless the query columns are covered by the index (`INCLUDE` / composite keys).",
          "Every additional index must be updated on `INSERT`, `UPDATE`, and `DELETE`, trading write amplification and RAM for faster reads.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "storage_index",
      scenarioKey: "database-indexing",
      stepLabels: [
        "Full Table Seq Scan O(N)",
        "Secondary Index + Heap Fetch",
        "Covering Index-Only Scan",
      ],
      challengeTargetSummary: "Eliminate 1M-row full scan via B-Tree or Covering index",
      challengeValidationKey: "index-1m-scan",
    },
    guidedSteps: [
      {
        id: "idx-step-1",
        title: "Measure a 1M-Row Full Table Scan",
        instruction:
          "Ensure Rows is set to '1M', Query is 'WHERE id = 42', and Index is 'None (Seq Scan)', then inspect 8KB Pages Read and Est. Lookup Time.",
        recommendedAction:
          "Observe the baseline page count (10,000 pages) and latency (~800 ms) for an unindexed scan.",
        observationPrompt:
          "Notice that scanning 1,000,000 rows without an index forces the engine to read every single 8KB heap page linearly.",
      },
      {
        id: "idx-step-2",
        title: "Add a B-Tree Index (Index + Heap Fetch)",
        instruction:
          "Switch Index from 'None (Seq Scan)' to 'B-Tree' while keeping Rows at 1M (and also test 10M).",
        recommendedAction:
          "Click 'B-Tree' and compare 8KB Pages Read and Speedup against the Sequential Scan.",
        observationPrompt:
          "See how tree traversal drops pages read from 10,000 (or 100,000 at 10M rows) down to just 4 pages (3 B-Tree hops + 1 heap fetch).",
      },
      {
        id: "idx-step-3",
        title: "Eliminate the Heap Fetch With a Covering B-Tree",
        instruction:
          "Switch Index to 'Covering B-Tree' and compare both equality and range (`WHERE created_at BETWEEN`) page counts.",
        recommendedAction:
          "Select 'Covering B-Tree' and toggle between equality and range queries.",
        observationPrompt:
          "Notice that heap fetches drop to 0—especially impactful on range queries where fetching 25 scattered heap pages otherwise dominates I/O.",
      },
    ],
    experiments: [
      {
        id: "idx-exp-scale-growth",
        title: "Linear O(N) vs. Logarithmic O(log N) Growth",
        hypothesis:
          "Scaling table size 1000x from 10k rows to 10M rows will multiply Sequential Scan pages by 1000x while increasing B-Tree pages by only 1–2 hops.",
        controlsToAdjust: [
          "Index -> None (Seq Scan), sweep Rows: 10k -> 1M -> 10M",
          "Index -> B-Tree, sweep Rows: 10k -> 1M -> 10M",
        ],
        expectedObservation:
          "Seq Scan jumps from 100 pages to 10,000 to 100,000 pages, whereas B-Tree equality stays at 3–4 pages across the entire range.",
        takeaway:
          "Missing indexes often pass local tests on 10k seed rows and blow up production SLAs months later when tables hit millions of rows.",
      },
      {
        id: "idx-exp-covering-range",
        title: "Heap Fetch Cost on Range Scans",
        hypothesis:
          "On a `WHERE created_at BETWEEN` query over 1M rows, switching from standard B-Tree to Covering B-Tree will slash scanned pages from ~32 down to ~7 by skipping 25 random heap fetches.",
        controlsToAdjust: [
          "Rows -> 1M",
          "Query -> WHERE created_at BETWEEN",
          "Compare B-Tree vs. Covering B-Tree",
        ],
        expectedObservation:
          "Standard B-Tree reads 32 pages (3 tree + 4 leaf + 25 heap fetches), whereas Covering B-Tree reads only 7 index pages with 0 heap fetches.",
        takeaway:
          "Covering indexes (`INCLUDE`) shine on high-frequency range or lookup queries that only project a small subset of columns.",
      },
    ],
    challenge: {
      id: "idx-challenge-1m",
      title: "Eliminate the 1M-Row Sequential Scan",
      prompt:
        "Configure the explorer for at least 1M rows and select either a B-Tree or Covering B-Tree index to collapse scanned 8KB pages from 10,000+ down to single digits.",
      hints: [
        "Set Rows to '1M' or '10M'.",
        "Choose 'B-Tree' or 'Covering B-Tree' under Index.",
      ],
      successMessage:
        "Full scan eliminated! Logarithmic B-Tree traversal cut 8KB page reads by more than 2,500x.",
    },
    nodeExplanations: [
      {
        nodeId: "btree-index-pages",
        label: "B-Tree Index Pages",
        role: "Balanced multi-way sorted index structure storing separator keys in internal nodes and key->TID pointers (plus optional INCLUDE columns) in leaf pages.",
        healthyBehavior:
          "Pinning hot upper tree levels in shared buffer RAM resolves lookups in 2–4 page reads.",
        failureMode:
          "Bloats over heavy updates/deletes if autovacuum lags, or slows writes if too many redundant indexes are attached to one table.",
        tuningTip:
          "Order composite index columns with equality predicates first and range/sort columns second, and drop unused indexes via `pg_stat_user_indexes`.",
      },
      {
        nodeId: "table-heap-pages",
        label: "Table Heap Storage (8KB Pages)",
        role: "Unordered collection of 8KB data pages holding full row tuples and MVCC visibility metadata.",
        healthyBehavior:
          "Accessed selectively via TID pointers from an index or sequentially for small tables and bulk analytics.",
        failureMode:
          "Thrashing buffer pool cache when missing indexes trigger concurrent `O(N)` sequential scans on multi-million-row tables.",
        tuningTip:
          "Use `EXPLAIN (ANALYZE, BUFFERS)` in PostgreSQL to spot high shared-block reads and verify when Covering Index-Only Scans skip heap fetches.",
      },
    ],
    quiz: [
      {
        id: "idx-q1",
        conceptTag: "btree-complexity",
        question:
          "Why does a B-Tree index on a 10,000,000-row table still require only ~3–4 tree-level hops for an equality lookup?",
        options: [
          {
            id: "a",
            text: "Each 8KB internal page holds hundreds of sorted separator keys (high fanout ~200+), so depth grows as log_200(N).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "B-Tree indexes compress all 10M rows into a single 8KB page.",
            whyWrong: "10M row keys cannot fit in one 8KB page; high fanout keeps tree height shallow across many leaf pages.",
          },
          {
            id: "c",
            text: "B-Trees bypass disk pages by storing only a single global hash bucket.",
            whyWrong: "Hashing uses buckets, not sorted B-Tree internal pages.",
          },
          {
            id: "d",
            text: "The database deletes old rows automatically once a table passes 1M rows.",
            whyWrong: "Tables retain all inserted rows unless explicitly deleted or archived.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "With a branching factor (fanout) around 200 keys per 8KB page, a 3-level B-Tree already addresses 200^3 = 8,000,000+ entries, keeping lookup depth tiny.",
      },
      {
        id: "idx-q2",
        conceptTag: "covering-index",
        question:
          "What makes a Covering Index (`Index-Only Scan`) faster than a standard secondary B-Tree index lookup?",
        options: [
          {
            id: "a",
            text: "It stores all columns needed by the query directly inside the index leaf pages, avoiding extra random fetches to the table heap.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "It skips ACID durability and never writes to the WAL.",
            whyWrong: "Covering indexes are fully WAL-logged and durable just like regular indexes.",
          },
          {
            id: "c",
            text: "It disables MVCC snapshot isolation for all transactions.",
            whyWrong: "Index-only scans still check the visibility map and fall back to heap visibility checks if pages aren't all-visible.",
          },
          {
            id: "d",
            text: "It converts every `BETWEEN` query into an unsorted sequential scan.",
            whyWrong: "Covering B-Trees preserve sorted leaf order and excel at range scans.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Standard secondary indexes return pointers to heap rows, requiring additional random heap page reads; including projected columns in the index lets the engine answer straight from index leaves.",
      },
      {
        id: "idx-q3",
        conceptTag: "write-amplification",
        question:
          "If indexes speed up `SELECT` queries dramatically, why shouldn't you create an index on every column of a write-heavy table?",
        options: [
          {
            id: "a",
            text: "Every `INSERT`, `UPDATE`, and `DELETE` must also update each matching index structure, amplifying write I/O, WAL volume, and buffer pool RAM pressure.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "PostgreSQL refuses to execute `SELECT` queries if a table has more than two indexes.",
            whyWrong: "Databases support many indexes per table; the penalty is write/storage overhead, not a hard 2-index limit.",
          },
          {
            id: "c",
            text: "Adding indexes disables foreign key constraints.",
            whyWrong: "Foreign keys actually rely on indexes on referenced columns for efficiency.",
          },
          {
            id: "d",
            text: "Indexes force all read queries to become full table scans.",
            whyWrong: "Unused indexes waste write work, though they don't force reads to ignore useful indexes.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Indexes are redundant derived data structures. Maintaining 10 indexes turns a single row insert into 11 page mutations (1 heap + 10 indexes) plus extra WAL bytes.",
      },
      {
        id: "idx-q4",
        conceptTag: "planner-selectivity",
        question:
          "When might a cost-based query planner intentionally choose a Sequential Scan even though a B-Tree index exists on the filtered column?",
        options: [
          {
            id: "a",
            text: "When the table is very small or the predicate matches a large fraction (e.g., 40%+) of rows, making sequential I/O cheaper than random index-plus-heap hops.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Whenever the table has more than 10,000,000 rows.",
            whyWrong: "Large tables benefit most from indexes on selective queries.",
          },
          {
            id: "c",
            text: "Only when the database is running under `SERIALIZABLE` isolation.",
            whyWrong: "Scan choice depends on selectivity and page cost statistics, not isolation level.",
          },
          {
            id: "d",
            text: "Because B-Tree indexes cannot answer `WHERE col = value` equality filters.",
            whyWrong: "B-Trees handle equality filters directly in O(log N).",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Randomly hopping between index leaves and scattered heap pages costs more per page than streaming sequential heap blocks when selectivity is low (many matching rows) or the table fits in a handful of pages.",
      },
      {
        id: "idx-q5",
        conceptTag: "composite-index-order",
        question:
          "You frequently run `SELECT total FROM orders WHERE tenant_id = $1 AND created_at >= $2`. Which composite B-Tree column order is best?",
        options: [
          {
            id: "a",
            text: "`(created_at, tenant_id)` because dates change faster than tenant IDs.",
            whyWrong: "Leading with a range (`created_at >= $2`) scans across every tenant in that date range rather than narrowing to one tenant first.",
          },
          {
            id: "b",
            text: "`(tenant_id, created_at)` (optionally `INCLUDE (total)`) so equality narrows to one tenant prefix before scanning sorted timestamps.",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "Two separate Hash indexes on `tenant_id` and `created_at`.",
            whyWrong: "Hash indexes cannot evaluate `created_at >= $2` range predicates.",
          },
          {
            id: "d",
            text: "No index at all, relying on `pg-replica` lag to reduce load.",
            whyWrong: "Read replicas still suffer full table scans if the underlying query lacks an index.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Equality-before-range (`(tenant_id, created_at)`) narrows the B-Tree immediately to the single `tenant_id` subtree and scans contiguous sorted `created_at` leaf entries.",
      },
    ],
    realWorldUseCases: [
      {
        system: "PostgreSQL `CREATE INDEX ... INCLUDE (...)` in Multi-Tenant SaaS",
        scenario:
          "High-QPS dashboard queries filter by `(org_id, created_at)` and project only `status` and `amount_cents`.",
        whyItFits:
          "Adding `INCLUDE (status, amount_cents)` turns hot queries into Index-Only Scans, cutting heap buffer reads and IOPS dramatically.",
      },
      {
        system: "E-Commerce Order Lookup by `order_number` vs. `user_id`",
        scenario:
          "Tables have a primary B-Tree on `id` plus selective secondary B-Trees on `order_number` and `(user_id, created_at DESC)`.",
        whyItFits:
          "Supports sub-5 ms lookups across millions of historical orders without scanning unrelated customer rows.",
      },
    ],
    tradeOffs: {
      pros: [
        "Collapses read complexity from O(N) full scans to O(log N) page hops, cutting p95 latency by orders of magnitude.",
        "Covering indexes remove random heap fetches and keep hot working sets compact in RAM.",
      ],
      cons: [
        "Amplifies write I/O, lock contention, and WAL generation because every mutation must update affected indexes.",
        "Indexes consume significant disk space and buffer-pool memory; bloated or unused indexes degrade overall cache hit rates.",
      ],
      useWhen:
        "Tables exceed a few thousand rows and queries run selective filters, joins, foreign-key lookups, or ordered pagination.",
      avoidWhen:
        "Indexing low-cardinality boolean flags on write-saturated staging tables where bulk sequential loads matter more than selective reads.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Cost estimator assumes uniform ~100 rows per 8KB heap page and B-Tree fanout of ~200 keys per internal page.",
        "Assumes selective queries returning 1 row (equality) or ~25 matching rows (range) rather than whole-table aggregations.",
      ],
      limitations: [
        "Does not model buffer-pool cache warmth (RAM hits vs. cold NVMe reads) or PostgreSQL visibility-map dirty bits on Index-Only Scans.",
        "Does not include bitmap heap scans or write-amplification latency penalties on `INSERT`/`UPDATE`.",
      ],
      disclaimer:
        "Page counts are clean educational estimates; always verify real execution plans using `EXPLAIN (ANALYZE, BUFFERS)` on production-shaped data.",
    },
    glossaryTermIds: ["btree-index", "tail-latency"],
    references: [
      {
        id: "ref-pg-index-only",
        title: "PostgreSQL Documentation: Index-Only Scans and Covering Indexes",
        source: "PostgreSQL Global Development Group",
        url: "https://www.postgresql.org/docs/current/indexes-index-only-scans.html",
        kind: "documentation",
        note: "Authoritative explanation of heap fetch elimination, INCLUDE columns, and visibility map checks.",
      },
      {
        id: "ref-ddia-ch3",
        title: "Designing Data-Intensive Applications — Chapter 3: Storage and Retrieval",
        source: "Martin Kleppmann, O'Reilly Media (2017)",
        kind: "book",
        note: "Covers B-Trees, page layouts, LSM-trees, and covering/clustered index trade-offs.",
      },
    ],
  },

  // =========================================================================
  // 27. B-Tree vs Hash Index
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t4-27-btree-vs-hash-index",
    slug: "btree-vs-hash-index",
    trackId: "track-04",
    trackSlug: "database-fundamentals",
    number: 27,
    order: 3,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 15,
    prerequisites: ["t4-26-database-indexing"],
    tags: ["btree", "hash-index", "range-queries", "query-planner", "indexing"],
    title: "B-Tree vs Hash Index",
    subtitle: "O(1) equality buckets vs. sorted leaf chains for range and prefix queries",
    summary:
      "Compare Hash indexes against B-Tree indexes across equality (`=`) and range (`BETWEEN`, `>`, `ORDER BY`) workloads, and observe why Hash indexes silently fall back to O(N) full scans on range predicates.",
    learningObjectives: [
      "Explain why a Hash index achieves O(1) bucket lookup on exact equality predicates (`WHERE id = 42`) regardless of table size.",
      "Demonstrate why destroying sort order makes Hash indexes unusable for range (`BETWEEN`), inequality (`<`, `>`), and prefix (`LIKE 'abc%'`) queries.",
      "Justify why B-Tree is the default general-purpose index in relational databases despite slightly deeper O(log N) point lookups.",
    ],
    theorySections: [
      {
        id: "bh-hash-equality-mechanics",
        heading: "Hash Indexes: O(1) Equality Without Sort Order",
        summary:
          "Hash indexes apply a deterministic hash function to keys and store pointers in unordered buckets, trading ordering for constant-time equality lookups.",
        body: "A Hash index computes `bucket = hash(key) mod M` and stores `(hash_code, tuple_pointer)` inside that bucket page. For exact equality lookups (`WHERE token = 'abc'` or `WHERE id = 42`), the engine jumps straight to the target bucket in O(1) time—just 1 bucket read plus 1 heap page fetch (2 pages total), completely independent of whether the table holds 10k or 100M rows. However, hashing intentionally scrambles key order so adjacent values like `2026-01-01` and `2026-01-02` land in unrelated buckets. Consequently, a Hash index cannot answer `<`, `>`, `BETWEEN`, `ORDER BY`, or `LIKE 'prefix%'` queries.",
        keyPoints: [
          "Hash indexes support only exact equality (`=`) predicates.",
          "Because key ordering is destroyed by hashing, any range query forces the planner to ignore the Hash index and fall back to an O(N) Sequential Scan.",
          "Most Hash indexes also cannot support uniqueness constraints or multi-column partial-prefix matches as flexibly as B-Trees.",
        ],
      },
      {
        id: "bh-btree-sorted-leaves",
        heading: "B-Tree Sorted Leaves: Why One Structure Rules Almost Everything",
        summary:
          "B-Trees maintain sorted keys in doubly linked leaf pages, serving both point lookups and contiguous range scans efficiently.",
        body: "In a B-Tree, internal pages guide search down to a sorted leaf page in 2–4 hops (`O(log N)`), and leaf pages are linked sequentially to their left and right neighbors. To answer `WHERE created_at BETWEEN t1 AND t2`, the engine descends the tree once to locate the lower bound `t1` and then walks forward along the linked leaf pages until passing `t2`—scanning only the matching contiguous slice instead of the entire table. While a B-Tree takes 3–4 pages for an equality lookup versus 2 pages for a Hash index, upper B-Tree levels stay pinned hot in RAM, making real-world equality latency nearly indistinguishable while preserving full support for ranges, sorting, uniqueness, and composite prefixes.",
        keyPoints: [
          "Linked sorted leaves let B-Trees handle `=`, `<`, `<=`, `>`, `>=`, `BETWEEN`, `ORDER BY`, and anchored prefix `LIKE 'foo%'`.",
          "B-Tree upper internal nodes stay cached in the buffer pool, minimizing real I/O difference vs. Hash indexes on equality lookups.",
          "Reserve Hash indexes for specialized, ultra-wide exact-equality keys (such as long URLs or cryptographic digests) where index size matters and range queries never occur.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "storage_index",
      scenarioKey: "btree-vs-hash",
      stepLabels: [
        "Hash Equality O(1)",
        "Hash Range Query Fallback O(N)",
        "B-Tree Sorted Leaf Range Scan",
      ],
      challengeTargetSummary:
        "Demonstrate Hash range fallback and switch to B-Tree for BETWEEN queries",
      challengeValidationKey: "btree-range-query",
    },
    guidedSteps: [
      {
        id: "bh-step-1",
        title: "Verify Hash O(1) on Equality Lookup",
        instruction:
          "Switch Query to 'WHERE id = 42' while Index is set to 'Hash Index' and compare 8KB Pages Read across 10k, 1M, and 10M rows.",
        recommendedAction:
          "Select 'WHERE id = 42' with 'Hash Index' and note 2 pages read (0.45 ms) at every scale.",
        observationPrompt:
          "Notice Index Usable = YES and constant 2-page O(1) cost—even at 10M rows.",
      },
      {
        id: "bh-step-2",
        title: "Trigger Hash Range Fallback on BETWEEN",
        instruction:
          "Keep Index on 'Hash Index' and switch Query back to 'WHERE created_at BETWEEN' at 1M rows.",
        recommendedAction:
          "Click 'WHERE created_at BETWEEN' while Hash Index is active and inspect Index Usable? and Pages Read.",
        observationPrompt:
          "Index Usable flips to NO (Fallback)! Hash buckets have no sort order, forcing a 10,000-page O(N) full table scan.",
      },
      {
        id: "bh-step-3",
        title: "Switch to B-Tree for Sorted Leaf Range Scan",
        instruction:
          "Select 'B-Tree' (or 'Covering B-Tree') while Query remains 'WHERE created_at BETWEEN' to restore indexed range traversal.",
        recommendedAction:
          "Click 'B-Tree' and verify Index Usable = YES with < 35 pages read.",
        observationPrompt:
          "Observe how sorted B-Tree leaves eliminate the fallback and yield >300x speedup over the Hash range fallback.",
      },
    ],
    experiments: [
      {
        id: "bh-exp-equality-delta",
        title: "Equality Cost Gap: Hash vs. B-Tree at 10M Rows",
        hypothesis:
          "On `WHERE id = 42` at 10M rows, Hash Index saves ~3 page hops compared to B-Tree (2 pages vs. 5 pages).",
        controlsToAdjust: [
          "Rows -> 10M",
          "Query -> WHERE id = 42",
          "Toggle Hash Index vs. B-Tree",
        ],
        expectedObservation:
          "Hash reads 2 pages (0.45 ms) while B-Tree reads 5 pages (1.25 ms)—both tens of thousands of times faster than 100,000-page Seq Scan.",
        takeaway:
          "Hash's theoretical O(1) edge over B-Tree's O(log N) is tiny in practice because high-fanout B-Trees are only 3–4 levels deep.",
      },
      {
        id: "bh-exp-range-cliff",
        title: "Range-Query Catastrophe on Hash Indexes",
        hypothesis:
          "Changing query shape from equality to `BETWEEN` on a 10M-row Hash-indexed table will cause a 50,000x explosion in pages scanned.",
        controlsToAdjust: [
          "Rows -> 10M",
          "Index -> Hash Index",
          "Query: WHERE id = 42 -> WHERE created_at BETWEEN",
        ],
        expectedObservation:
          "Pages scanned jumps from 2 pages to 100,000 pages (~8,000 ms) because the query planner cannot use a Hash index for range scans.",
        takeaway:
          "Never deploy a Hash index unless you are certain every query on that column uses strict `=` equality.",
      },
    ],
    challenge: {
      id: "bh-challenge-range",
      title: "Fix the Hash Range Fallback With B-Tree",
      prompt:
        "Ensure the Query is set to a range predicate (`WHERE created_at BETWEEN`), observe the Hash Index fallback, and switch to B-Tree or Covering B-Tree to restore indexed range execution.",
      hints: [
        "Set Query to 'WHERE created_at BETWEEN'.",
        "Select 'B-Tree' or 'Covering B-Tree' under Index.",
      ],
      successMessage:
        "Range query optimized! B-Tree sorted leaf traversal eliminated the O(N) Hash fallback.",
    },
    nodeExplanations: [
      {
        nodeId: "hash-bucket-directory",
        label: "Hash Index Buckets",
        role: "Maps `hash(key)` uniformly across unordered bucket pages containing pointers to matching heap tuples.",
        healthyBehavior:
          "Resolves exact equality predicates (`=`) in O(1) constant hops regardless of row count.",
        failureMode:
          "Completely ignored by the query planner on `<`, `>`, `BETWEEN`, `ORDER BY`, or prefix `LIKE` queries, triggering full table scans.",
        tuningTip:
          "Use Hash indexes sparingly—mainly on huge, un-ordered equality keys (e.g., SHA-256 hashes or long URLs) where B-Tree key size causes bloat.",
      },
      {
        nodeId: "btree-leaf-chain",
        label: "B-Tree Sorted Leaf Chain",
        role: "Maintains keys in sorted order across doubly linked leaf pages so range bounds scan contiguously.",
        healthyBehavior:
          "Locates range start in O(log N) hops and streams matching sorted keys without touching unrelated pages.",
        failureMode:
          "Degrades only if queries apply non-sargable expressions to the indexed column (e.g., `WHERE DATE(created_at) = ...`), defeating sorted key lookup.",
        tuningTip:
          "Write sargable range predicates (`created_at >= '2026-01-01' AND created_at < '2026-01-02'`) so B-Tree leaves remain usable.",
      },
    ],
    quiz: [
      {
        id: "bh-q1",
        conceptTag: "hash-limitations",
        question:
          "Why does a database query planner ignore a Hash index when executing `SELECT * FROM events WHERE created_at BETWEEN '2026-01-01' AND '2026-01-07'`?",
        options: [
          {
            id: "a",
            text: "Hashing scatters adjacent timestamps into arbitrary buckets, destroying sort order needed to scan a contiguous range.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Hash indexes only work on integer columns and crash on timestamps.",
            whyWrong: "Hash functions work on timestamps too, but they cannot preserve ordering.",
          },
          {
            id: "c",
            text: "Hash indexes cannot point to 8KB heap pages.",
            whyWrong: "Hash buckets store heap tuple pointers just like B-Tree leaves.",
          },
          {
            id: "d",
            text: "Range queries always require `SERIALIZABLE` isolation.",
            whyWrong: "Range index compatibility is a data-structure property, unrelated to isolation level.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "A hash function intentionally distributes nearby inputs pseudo-randomly across buckets, making it impossible to find 'all keys between A and B' without hashing every possible value or scanning the table.",
      },
      {
        id: "bh-q2",
        conceptTag: "btree-vs-hash",
        question:
          "Why do PostgreSQL, MySQL (InnoDB), and SQLite default to B-Tree indexes when you run `CREATE INDEX` without specifying an index method?",
        options: [
          {
            id: "a",
            text: "B-Trees support equality, range, sorting (`ORDER BY`), uniqueness, and prefix queries in 2–4 hops, covering almost all SQL workloads.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "B-Trees use O(1) buckets that never require tree traversal.",
            whyWrong: "B-Trees are O(log N) balanced trees, not O(1) hash tables.",
          },
          {
            id: "c",
            text: "Hash indexes cannot be stored on SSDs.",
            whyWrong: "Modern PostgreSQL (v10+) persists WAL-logged Hash indexes to disk cleanly.",
          },
          {
            id: "d",
            text: "B-Trees have zero write amplification on inserts.",
            whyWrong: "B-Trees incur page splits and WAL writes on inserts just like other indexes.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Because a 3–4 level B-Tree with cached upper nodes rivals Hash speed on equality while also handling ranges, ordering, and composite prefixes, it is far more versatile.",
      },
      {
        id: "bh-q3",
        conceptTag: "sargable-queries",
        question:
          "A table has a B-Tree index on `email` (`VARCHAR`). Which query can use the B-Tree index's sorted leaf order directly?",
        options: [
          {
            id: "a",
            text: "`WHERE email LIKE '%@gmail.com'` (leading wildcard)",
            whyWrong: "A leading `%` matches arbitrary prefixes, forcing a full index or table scan since entries are sorted from the first character.",
          },
          {
            id: "b",
            text: "`WHERE LOWER(email) = 'ada@example.com'` (without an expression index)",
            whyWrong: "Wrapping the column in `LOWER()` prevents matching the raw sorted keys unless an expression index on `LOWER(email)` exists.",
          },
          {
            id: "c",
            text: "`WHERE email >= 'ada@' AND email < 'adb'` (anchored prefix range)",
            whyWrong: undefined,
          },
          {
            id: "d",
            text: "`WHERE email <> 'ada@example.com'` (negation matching 99.9% of rows)",
            whyWrong: "Negation matches almost the entire table, so the planner prefers a Sequential Scan.",
          },
        ],
        correctOptionId: "c",
        explanation:
          "Anchored prefix comparisons (`>= 'ada@' AND < 'adb'`, or `LIKE 'ada%'` under binary/C collation) map to a contiguous slice of sorted B-Tree leaves.",
      },
      {
        id: "bh-q4",
        conceptTag: "hash-use-case",
        question:
          "When can a PostgreSQL Hash index outperform a B-Tree index meaningfully?",
        options: [
          {
            id: "a",
            text: "Indexing very long strings (e.g., 2KB URLs or SHA-512 tokens) queried strictly by `=` equality, because Hash stores fixed-size 32-bit hashes instead of full keys.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Paginating leaderboards with `ORDER BY score DESC LIMIT 20`.",
            whyWrong: "Hash indexes have no sort order and cannot accelerate `ORDER BY`.",
          },
          {
            id: "c",
            text: "Enforcing a `PRIMARY KEY` uniqueness constraint in PostgreSQL.",
            whyWrong: "PostgreSQL requires B-Tree indexes to enforce `UNIQUE` and `PRIMARY KEY` constraints.",
          },
          {
            id: "d",
            text: "Running `WHERE amount > 100` analytical filters.",
            whyWrong: "Inequality `>` is a range predicate unsupported by Hash indexes.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Storing only 4-byte hash codes instead of huge raw keys keeps the index much smaller on disk/RAM when queries are 100% strict equality.",
      },
      {
        id: "bh-q5",
        conceptTag: "order-by-optimization",
        question:
          "A query runs `SELECT id, score FROM players ORDER BY score DESC LIMIT 10` on a 10M-row table with a B-Tree index on `score`. How does the B-Tree help?",
        options: [
          {
            id: "a",
            text: "The engine jumps directly to the rightmost B-Tree leaf and reads 10 entries backward without sorting all 10M rows.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The engine hashes all 10M scores into buckets and sorts them in memory.",
            whyWrong: "Sorting 10M rows in memory is precisely what the sorted B-Tree avoids.",
          },
          {
            id: "c",
            text: "B-Trees only support ascending `ASC` order and fail on `DESC`.",
            whyWrong: "B-Tree leaf pages are doubly linked, supporting both forward (`ASC`) and backward (`DESC`) scans.",
          },
          {
            id: "d",
            text: "The engine must perform a full table scan because there is no `WHERE` clause.",
            whyWrong: "`ORDER BY ... LIMIT 10` can terminate after reading just 10 sorted index entries.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Doubly linked sorted leaves let B-Trees answer top-K `ORDER BY ... LIMIT` queries in O(log N + K) time instead of O(N log N) sorting.",
      },
    ],
    realWorldUseCases: [
      {
        system: "PostgreSQL Default B-Tree Indexes",
        scenario:
          "Primary keys, timestamps (`created_at`), foreign keys, and sorted pagination (`ORDER BY id DESC LIMIT 50`) across OLTP applications.",
        whyItFits:
          "Handles point lookups, range bounds, uniqueness, and pre-sorted limits with one unified, crash-safe structure.",
      },
      {
        system: "URL Shortener / Content-Addressable Blob Hash Index",
        scenario:
          "Mapping massive tables of long canonical URLs (`TEXT`) queried strictly via `WHERE url = $1` for deduplication checks.",
        whyItFits:
          "Storing compact hash codes shrinks index footprint compared to full-string B-Tree internal nodes when range queries never run.",
      },
    ],
    tradeOffs: {
      pros: [
        "B-Trees handle equality, range (`BETWEEN`, `<`, `>`), sorting (`ORDER BY`), uniqueness, and prefix matching with shallow O(log N) height.",
        "Hash indexes achieve O(1) constant-hop equality lookups and compact fixed-width index entries for long keys.",
      ],
      cons: [
        "B-Trees store full keys in internal/leaf nodes and take slightly more hops (3–4 vs. 2) than Hash on pure equality.",
        "Hash indexes cannot accelerate range queries, sorting, or partial prefixes, silently falling back to full table scans on `<` / `BETWEEN`.",
      ],
      useWhen:
        "Use B-Tree by default for almost every relational index; consider Hash only for large keys queried exclusively with `=`.",
      avoidWhen:
        "Creating Hash indexes on timestamps, prices, counters, or any column that might ever appear in `BETWEEN`, `>`, `<`, or `ORDER BY`.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Cost model treats Hash equality as 2 pages (1 bucket + 1 heap fetch) without modeling hash collision overflow chains.",
        "Assumes B-Tree range queries read 4 extra leaf pages and 25 heap fetches unless covered.",
      ],
      limitations: [
        "Does not model PostgreSQL pre-v10 unlogged hash indexes (modern PostgreSQL v10+ Hash indexes are WAL-logged and crash-safe).",
        "Does not cover specialized PostgreSQL indexes such as GIN (inverted arrays/JSONB), GiST (geo/ranges), or BRIN (append-only block ranges).",
      ],
      disclaimer:
        "Real query planners weigh table histogram statistics, correlation, and buffer-pool cache state before selecting an index scan.",
    },
    glossaryTermIds: ["btree-index", "tail-latency"],
    references: [
      {
        id: "ref-pg-index-types",
        title: "PostgreSQL Documentation: Index Types (B-Tree, Hash, GiST, GIN, BRIN)",
        source: "PostgreSQL Global Development Group",
        url: "https://www.postgresql.org/docs/current/indexes-types.html",
        kind: "documentation",
        note: "Compares supported operators (`=`, `<`, `<=`, `>`, `>=`) across PostgreSQL B-Tree and Hash index types.",
      },
      {
        id: "ref-ddia-ch3-btree",
        title: "Designing Data-Intensive Applications — Chapter 3: B-Trees & Hash Indexes",
        source: "Martin Kleppmann, O'Reilly Media (2017)",
        kind: "book",
        note: "Explains why hash-indexed structures struggle with range queries while B-Trees keep keys sorted on disk.",
      },
    ],
  },

  // =========================================================================
  // 28. ACID Transactions
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t4-28-acid-transactions",
    slug: "acid-transactions",
    trackId: "track-04",
    trackSlug: "database-fundamentals",
    number: 28,
    order: 4,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 18,
    prerequisites: ["t4-25-relational-vs-nosql-databases"],
    tags: ["acid", "wal", "crash-recovery", "aries", "durability"],
    title: "ACID Transactions",
    subtitle: "Write-Ahead Logging, UNDO rollback, and ARIES REDO crash recovery",
    summary:
      "Dissect how Atomicity, Consistency, Isolation, and Durability protect multi-step state mutations against mid-flight power loss using sequential Write-Ahead Logging (WAL) and ARIES UNDO/REDO recovery.",
    learningObjectives: [
      "Define Atomicity, Consistency, Isolation, and Durability in concrete storage-engine terms rather than abstract slogans.",
      "Trace how sequential Write-Ahead Log (`WAL`) appends and `fsync` before `COMMIT` enable fast commits without random in-place heap flushes.",
      "Distinguish crash-before-commit (`ARIES UNDO` rollback) from crash-after-commit (`ARIES REDO` replay) in preserving ledger invariants.",
    ],
    theorySections: [
      {
        id: "acid-four-guarantees",
        heading: "What ACID Guarantees Under Failures and Concurrency",
        summary:
          "ACID turns multi-statement operations (like debiting A and crediting B) into an all-or-nothing durable transition.",
        body: "Consider transferring $200 from Account A ($500) to Account B ($500) where the global invariant is `A + B = $1,000`. Atomicity guarantees that either both the debit (-$200) and credit (+$200) take effect or neither does—even if power fails halfway through. Consistency means transactions move the database from one valid invariant state (satisfying constraints, triggers, and ledger sums) to another. Isolation ensures concurrent transactions do not corrupt each other's intermediate states. Durability guarantees that once the engine returns `COMMIT` to the client, the mutation survives power loss or process crashes.",
        keyPoints: [
          "Atomicity is about abortability/crash rollback (all-or-nothing), not concurrency isolation.",
          "Consistency depends on both database constraints (`CHECK`, `FOREIGN KEY`) and valid application transaction logic.",
          "Durability requires flushing transaction log records to non-volatile storage (`fsync`) before acknowledging `COMMIT`.",
        ],
      },
      {
        id: "acid-wal-and-aries",
        heading: "Write-Ahead Logging (WAL) and ARIES Crash Recovery",
        summary:
          "Appending sequentially to the WAL before modifying dirty buffer pages makes commits fast and crash recovery deterministic.",
        body: "Flushing scattered B-Tree and heap pages across disk on every `COMMIT` would wreck OLTP throughput with random I/O. Instead, relational engines use Write-Ahead Logging (WAL): before a dirty page can be written to the heap—and before `COMMIT` succeeds—the engine appends log records (`DEBIT A -$200`, `CREDIT B +$200`, `COMMIT`) sequentially to the WAL and calls `fsync()`. If power dies before `COMMIT` hits the WAL, recovery runs **ARIES UNDO** on restart, rolling back partial changes (`$500 / $500`). If power dies after `WAL fsync + COMMIT` but before dirty RAM buffer pages reached the heap, recovery runs **ARIES REDO**, replaying the committed WAL records onto the heap (`$300 / $700`).",
        keyPoints: [
          "WAL rule: log records describing a change must reach stable storage before the corresponding dirty data page is flushed, and `COMMIT` records must `fsync` before returning success.",
          "Crash before `COMMIT`: UNDO reverses uncommitted writes so partial transfers vanish.",
          "Crash after `WAL fsync + COMMIT`: REDO replays committed mutations so acknowledged data is never lost.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "transaction_concurrency",
      scenarioKey: "acid-transactions",
      stepLabels: [
        "Write-Ahead Log Append",
        "Crash Before Commit (UNDO)",
        "Crash After WAL fsync + COMMIT (REDO)",
      ],
      challengeTargetSummary:
        "Verify ARIES REDO crash recovery preserves committed $1,000 ledger invariant",
      challengeValidationKey: "acid-wal-redo",
    },
    guidedSteps: [
      {
        id: "acid-step-1",
        title: "Observe Clean Normal Commit",
        instruction:
          "Click 'Normal Commit' to see the healthy WAL sequence for TX-77 transferring $200 from Account A to Account B.",
        recommendedAction:
          "Click 'Normal Commit' and verify WAL Record State and Final Balances.",
        observationPrompt:
          "Notice that WAL records DEBIT A -$200, CREDIT B +$200, and COMMIT sequentially, leaving A = $300 and B = $700 (Sum $1,000).",
      },
      {
        id: "acid-step-2",
        title: "Inject Crash Before COMMIT (Atomicity / UNDO)",
        instruction:
          "Click 'Crash Before COMMIT (Debit Only)' to simulate power failure after debiting Account A but before Account B or COMMIT hit the WAL.",
        recommendedAction:
          "Select 'Crash Before COMMIT (Debit Only)' and inspect Recovery Engine Action.",
        observationPrompt:
          "Because no COMMIT record exists in the WAL, ARIES UNDO rolls back the partial debit, restoring $500 / $500 and preserving the $1,000 sum.",
      },
      {
        id: "acid-step-3",
        title: "Inject Crash After WAL fsync + COMMIT (Durability / REDO)",
        instruction:
          "Click 'Crash After WAL fsync + COMMIT' to simulate losing dirty RAM heap pages after the client already received a COMMIT confirmation.",
        recommendedAction:
          "Select 'Crash After WAL fsync + COMMIT' and verify ARIES REDO recovery.",
        observationPrompt:
          "Even though dirty heap pages vanished on power loss, the fsynced WAL COMMIT lets ARIES REDO replay both operations to $300 / $700.",
      },
    ],
    experiments: [
      {
        id: "acid-exp-atomicity-undo",
        title: "Partial Failure Preservation via UNDO",
        hypothesis:
          "Crashing mid-transaction after `DEBIT A -$200` without a `COMMIT` record will roll back Account A rather than leaving $300 / $500 ($800 total).",
        controlsToAdjust: ["Inject Power Crash -> Crash Before COMMIT (Debit Only)"],
        expectedObservation:
          "Recovery Engine Action reports 'ARIES UNDO Rollback' and balances return to $500 / $500 (Sum $1,000).",
        takeaway:
          "Atomicity prevents half-applied financial transfers from surviving an unexpected reboot.",
      },
      {
        id: "acid-exp-durability-redo",
        title: "Zero Data Loss After COMMIT via REDO",
        hypothesis:
          "Crashing after `WAL fsync + COMMIT` while heap pages are still dirty in RAM will still preserve the $300 / $700 final state after restart.",
        controlsToAdjust: ["Inject Power Crash -> Crash After WAL fsync + COMMIT"],
        expectedObservation:
          "Recovery Engine Action reports 'ARIES REDO Replay to Heap' and final balances settle at $300 / $700 (Sum $1,000).",
        takeaway:
          "Sequential `WAL fsync` gives databases both durability and high commit throughput without forcing synchronous random heap writes.",
      },
    ],
    challenge: {
      id: "acid-challenge-redo",
      title: "Verify ARIES REDO Durability",
      prompt:
        "Simulate a power crash AFTER `WAL fsync + COMMIT` to verify that ARIES REDO recovery replays the committed transfer onto the heap and preserves the $1,000 ledger invariant ($300 / $700).",
      hints: [
        "Locate the 'Inject Power Crash' controls in the ACID Transfer explorer.",
        "Click 'Crash After WAL fsync + COMMIT'.",
      ],
      successMessage:
        "Durability verified! ARIES REDO replayed the fsynced WAL COMMIT record onto the heap, preserving $300 / $700 and the $1,000 invariant.",
    },
    nodeExplanations: [
      {
        nodeId: "wal-append-log",
        label: "Write-Ahead Log (Sequential Disk)",
        role: "Append-only sequential log recording before/after mutation images and `COMMIT` / `ABORT` markers flushed with `fsync`.",
        healthyBehavior:
          "Absorbs sequential appends quickly via group commit, acting as the single source of truth for crash recovery and replication.",
        failureMode:
          "Disabling `synchronous_commit` or `fsync` risks losing recently acknowledged commits on sudden power loss; WAL disk exhaustion halts all database writes.",
        tuningTip:
          "Place WAL on fast, dedicated low-latency NVMe storage and tune `checkpoint_timeout` / `max_wal_size` to bound REDO recovery time.",
      },
      {
        nodeId: "buffer-pool-heap",
        label: "Buffer Pool & Heap Pages",
        role: "Volatile RAM cache of 8KB table/index pages modified in-place and flushed lazily to disk at checkpoints.",
        healthyBehavior:
          "Serves reads/writes from RAM at microsecond speed while checkpoints periodically persist dirty pages.",
        failureMode:
          "Unflushed dirty RAM pages vanish on crash—which is why WAL REDO is mandatory to reconstruct committed state.",
        tuningTip:
          "Size `shared_buffers` (~25% of host RAM in PostgreSQL) and monitor checkpoint write spikes so background flushes do not stall query latency.",
      },
    ],
    quiz: [
      {
        id: "acid-q1",
        conceptTag: "wal-purpose",
        question:
          "Why does a database write mutations sequentially to a Write-Ahead Log (WAL) before modifying random heap pages on disk?",
        options: [
          {
            id: "a",
            text: "Sequential log appends with `fsync` are far faster than flushing scattered random B-Tree and heap pages on every `COMMIT`, while still guaranteeing crash durability.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Because heap pages cannot be stored on SSDs or NVMe drives.",
            whyWrong: "Heap pages are stored on SSD/NVMe; random in-place flushes on every commit are simply much slower than sequential WAL appends.",
          },
          {
            id: "c",
            text: "WAL replaces the need for indexes on primary keys.",
            whyWrong: "WAL provides durability and recovery, not O(log N) query indexing.",
          },
          {
            id: "d",
            text: "WAL skips `fsync` completely so commits stay purely in volatile RAM.",
            whyWrong: "Durability requires `fsync`ing the WAL `COMMIT` record to non-volatile storage.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "WAL decouples commit latency from random heap page flushing: one sequential WAL append makes a transaction durable, and dirty RAM heap pages flush asynchronously during checkpoints.",
      },
      {
        id: "acid-q2",
        conceptTag: "aries-recovery",
        question:
          "Suppose TX-77 writes `DEBIT A -$200` to the WAL and dirties Account A's buffer page, then power fails BEFORE `CREDIT B +$200` or `COMMIT` occurs. What must recovery do on reboot?",
        options: [
          {
            id: "a",
            text: "Run ARIES REDO to force Account B to receive +$200 anyway.",
            whyWrong: "The transaction never committed, so REDO must not invent an uncommitted commit.",
          },
          {
            id: "b",
            text: "Run ARIES UNDO to roll back `DEBIT A -$200`, restoring Account A to $500.",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "Leave Account A at $300 and Account B at $500.",
            whyWrong: "Leaving a partial debit violates Atomicity and breaks the $1,000 ledger invariant.",
          },
          {
            id: "d",
            text: "Drop the table and rebuild it from client browser caches.",
            whyWrong: "Databases recover deterministically from their own WAL without contacting clients.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Uncommitted transactions present in the WAL at crash time are rolled back via UNDO so partial work never persists.",
      },
      {
        id: "acid-q3",
        conceptTag: "durability",
        question:
          "A database returns `COMMIT OK` after `fsync`ing the WAL, then crashes 5 ms later before the checkpoint flushes dirty heap pages. What happens on restart?",
        options: [
          {
            id: "a",
            text: "The committed transaction is permanently lost because heap pages were still in RAM.",
            whyWrong: "Committed transactions are recorded in the fsynced WAL and are recovered on startup.",
          },
          {
            id: "b",
            text: "ARIES REDO replays the committed WAL records from the last checkpoint onto the heap, preserving the transaction.",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "The client must automatically re-send the SQL `COMMIT` packet.",
            whyWrong: "Once `COMMIT` is acknowledged, Durability forbids losing that transaction.",
          },
          {
            id: "d",
            text: "The transaction is treated as a dirty read and rolled back.",
            whyWrong: "A committed transaction in the WAL is durable and must be redone, not rolled back.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Replaying the WAL forward from the last checkpoint (REDO) brings heap pages up to date with all committed transactions.",
      },
      {
        id: "acid-q4",
        conceptTag: "acid-definitions",
        question:
          "Which ACID property is specifically violated if a `CHECK (balance >= 0)` constraint is bypassed or a foreign key points to a nonexistent parent row?",
        options: [
          {
            id: "a",
            text: "Durability",
            whyWrong: "Durability concerns surviving crashes after commit, not invariant validity.",
          },
          {
            id: "b",
            text: "Consistency",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "Connection Pooling",
            whyWrong: "Connection pooling is an operational multiplexing pattern, not an ACID property.",
          },
          {
            id: "d",
            text: "Replication Lag",
            whyWrong: "Replication lag is an asynchronous standby delay, not an ACID property.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Consistency means every committed transaction preserves all defined database invariants, constraints, and application-level rules.",
      },
      {
        id: "acid-q5",
        conceptTag: "fsync-tradeoff",
        question:
          "Why does setting `synchronous_commit = off` (or disabling `fsync`) raise TPS in benchmarks while endangering strict ACID Durability?",
        options: [
          {
            id: "a",
            text: "It returns `COMMIT OK` to clients before the WAL record is safely flushed to non-volatile disk, creating a crash window where acknowledged commits disappear.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "It forces every transaction to acquire a table-wide lock.",
            whyWrong: "Disabling synchronous flush reduces wait time rather than adding table-wide locks.",
          },
          {
            id: "c",
            text: "It converts B-Tree indexes into Hash indexes automatically.",
            whyWrong: "WAL flush settings do not change index structures.",
          },
          {
            id: "d",
            text: "It eliminates the need for `BEGIN` and `COMMIT` statements.",
            whyWrong: "Transactions still execute `BEGIN`/`COMMIT`; only the synchronous disk flush wait changes.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Skipping synchronous WAL disk flush cuts commit latency but breaks the Durability contract if the OS or power dies before the kernel buffer hits disk.",
      },
    ],
    realWorldUseCases: [
      {
        system: "PostgreSQL WAL & Checkpointer",
        scenario:
          "Appends redo records to `pg_wal` segments and flushes them via `fsync` before confirming OLTP transactions, while `checkpointer` bounds crash recovery replay window.",
        whyItFits:
          "Sustains thousands of durable commits per second while guaranteeing zero lost committed rows across unexpected host restarts.",
      },
      {
        system: "Core Banking / Payment Settlement Ledgers",
        scenario:
          "Multi-row debit, credit, fee, and idempotency-key inserts execute inside a single ACID transaction.",
        whyItFits:
          "Crash recovery either rolls back incomplete transfers via UNDO or replays committed transfers via REDO, keeping ledger balances exact.",
      },
    ],
    tradeOffs: {
      pros: [
        "Guarantees strict all-or-nothing atomicity and crash-resilient durability for critical multi-row state.",
        "Sequential WAL appends plus group commit keep durable commits fast compared to random disk page flushes.",
      ],
      cons: [
        "Synchronous `WAL fsync` imposes physical disk/NVMe flush latency floor on every commit unless batched via group commit.",
        "Distributed ACID across independent shards requires expensive two-phase commit (2PC) or consensus round trips.",
      ],
      useWhen:
        "Managing financial balances, inventory counts, user entitlements, or any state where partial updates or lost commits are unacceptable.",
      avoidWhen:
        "High-volume ephemeral telemetry, clickstreams, or disposable caches where occasional loss is acceptable in exchange for higher throughput.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Visualizer models single-node ARIES-style UNDO/REDO semantics using a classic $1,000 two-account transfer invariant.",
        "Assumes underlying storage honors `fsync` barriers (no lying volatile write caches without battery backup).",
      ],
      limitations: [
        "Does not depict PostgreSQL's specific MVCC non-overwriting heap design (where old tuple versions reduce traditional UNDO work, relying on `CLOG`/transaction status + REDO WAL).",
        "Does not simulate distributed two-phase commit (2PC) or Raft/Paxos multi-region consensus.",
      ],
      disclaimer:
        "Real engines differ in physical undo implementation (InnoDB rollback segments vs. PostgreSQL MVCC tuple visibility), though the logical Atomicity and Durability guarantees match.",
    },
    glossaryTermIds: ["acid", "wal"],
    references: [
      {
        id: "ref-mohan-aries",
        title: "ARIES: A Transaction Recovery Method Supporting Fine-Granularity Locking and Partial Rollbacks Using Write-Ahead Logging",
        source: "C. Mohan et al., ACM TODS 17(1):94–162 (1992)",
        kind: "paper",
        note: "Classic paper specifying WAL-driven physiological REDO and logical UNDO crash recovery.",
      },
      {
        id: "ref-pg-wal",
        title: "PostgreSQL Documentation: Write-Ahead Logging (WAL)",
        source: "PostgreSQL Global Development Group",
        url: "https://www.postgresql.org/docs/current/wal-intro.html",
        kind: "documentation",
        note: "Explains PostgreSQL WAL guarantees, checkpoints, and crash recovery mechanics.",
      },
    ],
  },

  // =========================================================================
  // 29. Transaction Isolation Levels
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t4-29-transaction-isolation-levels",
    slug: "transaction-isolation-levels",
    trackId: "track-04",
    trackSlug: "database-fundamentals",
    number: 29,
    order: 5,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 18,
    prerequisites: ["t4-28-acid-transactions"],
    tags: ["isolation-levels", "mvcc", "snapshot-isolation", "anomalies", "serializable"],
    title: "Transaction Isolation Levels",
    subtitle: "Preventing Dirty Reads, Non-Repeatable Reads, Phantoms, and Lost Updates",
    summary:
      "Explore the four standard SQL isolation levels (Read Uncommitted, Read Committed, Repeatable Read, and Serializable) and inspect how MVCC snapshots and conflict detection trade concurrency overhead for anomaly protection.",
    learningObjectives: [
      "Differentiate Dirty Read, Non-Repeatable Read, Phantom Read, and Lost Update / Write Skew concurrency anomalies.",
      "Contrast statement-level snapshots (`READ COMMITTED`) against transaction-start snapshots (`REPEATABLE READ` / Snapshot Isolation).",
      "Explain why `SERIALIZABLE` (via SSI or strict 2PL) is required to eliminate subtle multi-row Write Skew anomalies and why callers must retry serialization failures.",
    ],
    theorySections: [
      {
        id: "iso-anomalies-spectrum",
        heading: "Concurrency Anomalies Across the Isolation Spectrum",
        summary:
          "Lower isolation levels boost throughput by taking fewer locks or fresher snapshots, but expose transactions to subtle interleaving bugs.",
        body: "When concurrent transactions read and modify overlapping data, interleaving creates four classic anomalies. A **Dirty Read** (`READ UNCOMMITTED`) happens when Tx B reads uncommitted writes from Tx A that later roll back. A **Non-Repeatable Read** (`READ COMMITTED`) happens when Tx A runs `SELECT balance` twice and sees a different committed value the second time because Tx B committed an update in between. A **Phantom Read** occurs when a repeated range query returns newly committed `INSERT` rows. Finally, **Lost Update / Write Skew** happens when two transactions read the same baseline state, compute conflicting updates without mutual row locks, and overwrite or invalidate an invariant.",
        keyPoints: [
          "`READ COMMITTED` (the default in PostgreSQL) blocks Dirty Reads via statement-level snapshots, but allows Non-Repeatable Reads, Phantoms, and Read-Modify-Write Lost Updates.",
          "`REPEATABLE READ` freezes a transaction-wide MVCC snapshot at the first query, blocking Non-Repeatable Reads and (in PostgreSQL MVCC) Phantom Reads while catching same-row Lost Updates via first-committer-wins.",
          "`SERIALIZABLE` guarantees execution produces the exact same outcome as running transactions one-at-a-time sequentially, blocking even multi-row Write Skew.",
        ],
      },
      {
        id: "iso-mvcc-and-ssi",
        heading: "MVCC Snapshots, First-Committer-Wins, and Serialization Retries",
        summary:
          "Modern MVCC engines avoid blocking readers behind writers, instead detecting read-write dependency cycles and aborting conflicting commits for retry.",
        body: "Unlike naive Two-Phase Locking (where writers block readers with shared/exclusive locks), Multi-Version Concurrency Control (MVCC) keeps older row versions stamped with transaction IDs so readers never block writers and writers never block readers. Under PostgreSQL `REPEATABLE READ` (Snapshot Isolation), if two transactions both update the exact same row concurrently, the second committer fails with `ERROR: could not serialize access due to concurrent update` (first-committer-wins). Under `SERIALIZABLE` (Serializable Snapshot Isolation, SSI), the engine additionally tracks `SIREAD` predicate locks across disjoint rows to abort dangerous read-write cycles such as two doctors simultaneously going off-call when at least one must remain on duty.",
        keyPoints: [
          "Higher isolation under MVCC trades lock-wait stalls for serialization abort errors (`SQLSTATE 40001`).",
          "Applications using `REPEATABLE READ` or `SERIALIZABLE` MUST implement bounded retry loops for serialization errors.",
          "Write Skew across two *different* rows can slip past Snapshot Isolation (`REPEATABLE READ`) and requires `SERIALIZABLE` or explicit row locking.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "transaction_concurrency",
      scenarioKey: "isolation-levels",
      stepLabels: [
        "Dirty Read (Read Uncommitted)",
        "Non-Repeatable Read (Read Committed)",
        "Snapshot Isolation (Repeatable Read+)",
      ],
      challengeTargetSummary:
        "Prevent Non-Repeatable Read anomaly using REPEATABLE READ or SERIALIZABLE",
      challengeValidationKey: "isolation-repeatable-read",
    },
    guidedSteps: [
      {
        id: "iso-step-1",
        title: "Observe Dirty Read Under Read Uncommitted",
        instruction:
          "Set Isolation Level to 'READ UNCOMMITTED' and Concurrent Anomaly Probe to 'Dirty Read'.",
        recommendedAction:
          "Select 'READ UNCOMMITTED' + 'Dirty Read' and inspect the red 'Anomaly Occurs!' badge.",
        observationPrompt:
          "Notice that Tx B can observe uncommitted writes from Tx A before Tx A even commits—if A rolls back, B acted on phantom money.",
      },
      {
        id: "iso-step-2",
        title: "See Non-Repeatable Read Under Read Committed",
        instruction:
          "Raise Isolation Level to 'READ COMMITTED' and switch Concurrent Anomaly Probe to 'Non Repeatable Read'.",
        recommendedAction:
          "Click 'READ COMMITTED' and 'Non Repeatable Read' and read the explanation.",
        observationPrompt:
          "Dirty Reads are gone, but statement-level snapshots still re-read newer committed updates between two SELECTs in the same transaction.",
      },
      {
        id: "iso-step-3",
        title: "Block Non-Repeatable Read With Repeatable Read",
        instruction:
          "Raise Isolation Level to 'REPEATABLE READ' (or 'SERIALIZABLE') while keeping 'Non Repeatable Read' selected.",
        recommendedAction:
          "Click 'REPEATABLE READ' and verify the green 'Anomaly Prevented' badge.",
        observationPrompt:
          "Notice how transaction-scoped snapshots freeze reads at transaction start so repeated SELECTs inside the transaction stay consistent.",
      },
    ],
    experiments: [
      {
        id: "iso-exp-read-committed-gap",
        title: "What PostgreSQL's Default Read Committed Allows",
        hypothesis:
          "Under `READ COMMITTED`, `dirty_read` will be blocked, whereas `non_repeatable_read`, `phantom_read`, and `lost_update` will still occur.",
        controlsToAdjust: [
          "Isolation Level -> READ COMMITTED",
          "Cycle through all 4 Anomaly Probes",
        ],
        expectedObservation:
          "Only `dirty_read` shows 'Anomaly Prevented'; the other three probes flag 'Anomaly Occurs!' with moderate coordination overhead.",
        takeaway:
          "Default `READ COMMITTED` is unsafe for multi-step read-modify-write balance checks unless paired with atomic SQL updates or stronger isolation.",
      },
      {
        id: "iso-exp-repeatable-vs-serializable",
        title: "Snapshot Isolation vs. Serializable Overhead",
        hypothesis:
          "Raising isolation from `REPEATABLE READ` to `SERIALIZABLE` preserves protection across all four probes while shifting overhead from 'high' to 'strict'.",
        controlsToAdjust: [
          "Compare REPEATABLE READ vs. SERIALIZABLE across Phantom Read and Lost Update",
        ],
        expectedObservation:
          "Both block the listed single-row/range anomalies under MVCC, with `SERIALIZABLE` adding strict predicate/SIREAD cycle tracking.",
        takeaway:
          "Choose `REPEATABLE READ` for consistent multi-query reports and `SERIALIZABLE` when cross-row invariants cannot be safely locked individually.",
      },
    ],
    challenge: {
      id: "iso-challenge-nr",
      title: "Block the Non-Repeatable Read Anomaly",
      prompt:
        "Select the 'Non Repeatable Read' concurrent anomaly probe and raise the SQL Isolation Level to `REPEATABLE READ` or `SERIALIZABLE` so the transaction sees a consistent snapshot.",
      hints: [
        "Set Concurrent Anomaly Probe to 'Non Repeatable Read'.",
        "Set Isolation Level to 'REPEATABLE READ' or 'SERIALIZABLE'.",
      ],
      successMessage:
        "Anomaly blocked! Transaction-scoped snapshot isolation ensures both SELECTs inside the transaction read the exact same committed baseline.",
    },
    nodeExplanations: [
      {
        nodeId: "mvcc-snapshot-manager",
        label: "MVCC Snapshot Coordinator",
        role: "Assigns either per-statement snapshots (`READ COMMITTED`) or transaction-start snapshots (`REPEATABLE READ+`) using active transaction ID watermarks.",
        healthyBehavior:
          "Allows concurrent readers and writers to proceed without blocking each other while hiding uncommitted mutations.",
        failureMode:
          "Long-running idle transactions pin old snapshot horizons, blocking `VACUUM` cleanup and causing table bloat.",
        tuningTip:
          "Set `idle_in_transaction_session_timeout` to abort abandoned transactions that hold open snapshots.",
      },
      {
        nodeId: "conflict-detector",
        label: "SSI / First-Committer Conflict Detector",
        role: "Tracks write-write and `SIREAD` predicate read-write conflicts to abort unsafe concurrent commits under `REPEATABLE READ` and `SERIALIZABLE`.",
        healthyBehavior:
          "Rejects conflicting commits cleanly with `SQLSTATE 40001` so retrying callers maintain strict invariants.",
        failureMode:
          "Without application-side retry handling, serialization failures surface as unexpected 500 errors to end users.",
        tuningTip:
          "Wrap `REPEATABLE READ` / `SERIALIZABLE` transactions in an exponential-backoff retry helper exclusively for `40001` serialization failures.",
      },
    ],
    quiz: [
      {
        id: "iso-q1",
        conceptTag: "read-committed",
        question:
          "Under `READ COMMITTED`, Transaction A runs `SELECT balance FROM accounts WHERE id = 1` (sees $500), Transaction B updates id=1 to $300 and commits, then A runs the exact same `SELECT` again inside the same transaction. What does A see?",
        options: [
          {
            id: "a",
            text: "$500, because `READ COMMITTED` freezes a single snapshot for the entire transaction.",
            whyWrong: "Freezing one snapshot for the entire transaction is `REPEATABLE READ`, not `READ COMMITTED`.",
          },
          {
            id: "b",
            text: "$300, because `READ COMMITTED` takes a fresh snapshot at the start of each SQL statement (a Non-Repeatable Read).",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "A deadlock error immediately kills Transaction A.",
            whyWrong: "Simple concurrent reads and writes under MVCC `READ COMMITTED` do not deadlock.",
          },
          {
            id: "d",
            text: "An uncommitted dirty value before Transaction B commits.",
            whyWrong: "`READ COMMITTED` only exposes committed versions; here B already committed.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "In `READ COMMITTED`, each statement receives a fresh committed snapshot, so a committed update by another transaction becomes visible mid-transaction.",
      },
      {
        id: "iso-q2",
        conceptTag: "lost-update",
        question:
          "Two concurrent checkout requests under `READ COMMITTED` each run `SELECT stock` (reads `1`), compute `1 - 1 = 0` in app code, and execute `UPDATE items SET stock = 0`. Both succeed, selling 2 items from 1 in stock. What anomaly occurred?",
        options: [
          {
            id: "a",
            text: "Dirty Read",
            whyWrong: "Neither transaction read uncommitted changes; both read the committed value `1`.",
          },
          {
            id: "b",
            text: "Lost Update (read-modify-write race)",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "WAL Corruption",
            whyWrong: "The storage engine persisted both valid SQL updates cleanly; the bug is concurrency isolation.",
          },
          {
            id: "d",
            text: "Cache Penetration",
            whyWrong: "Cache penetration involves repeated lookups for nonexistent keys bypassing a cache.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Reading a stale value into app memory and writing back `stock = 0` blindly loses the concurrent decrement. Fixes include `UPDATE items SET stock = stock - 1 WHERE stock >= 1`, `REPEATABLE READ` (aborts second writer), or `SELECT ... FOR UPDATE`.",
      },
      {
        id: "iso-q3",
        conceptTag: "write-skew",
        question:
          "Hospital policy requires at least 1 doctor on call. Two doctors simultaneously query `SELECT count(*) FROM duty WHERE on_call = true` (both see `2`), then each updates *their own distinct row* (`UPDATE duty SET on_call = false WHERE doctor_id = X`). Under Snapshot Isolation (`REPEATABLE READ`), why can both commit and leave 0 doctors on call?",
        options: [
          {
            id: "a",
            text: "Because they updated two *different* rows, first-committer-wins sees zero write-write row overlap; preventing this Write Skew requires `SERIALIZABLE` (or locking the shared predicate/counter).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Because `REPEATABLE READ` allows Dirty Reads of uncommitted rows.",
            whyWrong: "`REPEATABLE READ` strictly prevents Dirty Reads.",
          },
          {
            id: "c",
            text: "Because PostgreSQL ignores `WHERE` clauses inside transactions.",
            whyWrong: "Both updates modified the intended distinct doctor rows.",
          },
          {
            id: "d",
            text: "Because `WAL fsync` was disabled automatically.",
            whyWrong: "Write skew occurs even with full durability enabled.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Snapshot Isolation detects write-write conflicts on the *same* row, not disjoint rows whose validity depends on a shared read predicate—this classic Write Skew anomaly requires `SERIALIZABLE` (SSI).",
      },
      {
        id: "iso-q4",
        conceptTag: "serialization-retry",
        question:
          "When using PostgreSQL `SERIALIZABLE` or `REPEATABLE READ`, what must your application do if the database raises `SQLSTATE 40001` (`could not serialize access`)?",
        options: [
          {
            id: "a",
            text: "Ignore the error and assume the transaction committed.",
            whyWrong: "A `40001` error means the transaction was aborted and rolled back by the engine.",
          },
          {
            id: "b",
            text: "Rollback cleanly and retry the entire transaction from `BEGIN` with bounded jittered backoff.",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "Downgrade the database to `READ UNCOMMITTED`.",
            whyWrong: "Downgrading isolation breaks the safety invariants you opted into.",
          },
          {
            id: "d",
            text: "Retry only the final `COMMIT` statement without re-running the `SELECT`s.",
            whyWrong: "Re-running `COMMIT` on an aborted transaction is a no-op/rollback; you must re-read fresh state from `BEGIN`.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Optimistic/MVCC conflict detection aborts unsafe interleavings cleanly so retrying from `BEGIN` reads the new committed state and succeeds.",
      },
      {
        id: "iso-q5",
        conceptTag: "ansi-critique",
        question:
          "Why does PostgreSQL's MVCC `REPEATABLE READ` actually prevent Phantom Reads even though the classic 1992 ANSI SQL table said `REPEATABLE READ` might allow them?",
        options: [
          {
            id: "a",
            text: "PostgreSQL implements `REPEATABLE READ` via transaction-wide Snapshot Isolation, hiding all concurrent inserts committed after the snapshot began.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "PostgreSQL forbids `INSERT` statements whenever any `REPEATABLE READ` transaction is open.",
            whyWrong: "Writers proceed freely under MVCC; their newly inserted rows simply aren't visible to older snapshots.",
          },
          {
            id: "c",
            text: "PostgreSQL maps `REPEATABLE READ` silently to `READ UNCOMMITTED`.",
            whyWrong: "PostgreSQL upgrades `READ UNCOMMITTED` to `READ COMMITTED`, not the reverse.",
          },
          {
            id: "d",
            text: "PostgreSQL stores all tables in single-threaded Hash indexes.",
            whyWrong: "MVCC visibility rules, not Hash indexes, control snapshot visibility.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "As analyzed by Berenson et al. (1995), lock-based ANSI definitions didn't cleanly model MVCC Snapshot Isolation, which naturally blocks phantoms while still permitting Write Skew.",
      },
    ],
    realWorldUseCases: [
      {
        system: "PostgreSQL `REPEATABLE READ` for Financial Month-End Reports",
        scenario:
          "Generating consistent multi-query balance sheets while live payments continue inserting and updating rows.",
        whyItFits:
          "Transaction-start Snapshot Isolation ensures every query in the report sees the exact same point-in-time freeze without blocking live writes.",
      },
      {
        system: "CockroachDB / PostgreSQL SSI `SERIALIZABLE` for Double-Booking Prevention",
        scenario:
          "Scheduling rooms, doctors on call, or multi-account credit limits where constraints span multiple rows.",
        whyItFits:
          "Serializable Snapshot Isolation aborts cross-row Write Skew cycles automatically when paired with idempotent caller retries.",
      },
    ],
    tradeOffs: {
      pros: [
        "`READ COMMITTED` maximizes concurrency with minimal retry rates for independent single-statement operations.",
        "`REPEATABLE READ` and `SERIALIZABLE` eliminate subtle multi-step read/write race conditions and cross-row Write Skew.",
      ],
      cons: [
        "Weaker isolation levels force engineers to reason manually about lost updates and inconsistent multi-query reads.",
        "Stronger isolation (`REPEATABLE READ` / `SERIALIZABLE`) introduces `40001` serialization aborts that require application retry loops.",
      ],
      useWhen:
        "Use `READ COMMITTED` for simple atomic statements; use `REPEATABLE READ` for multi-query snapshot consistency; use `SERIALIZABLE` for multi-row invariants.",
      avoidWhen:
        "Enabling `SERIALIZABLE` blindly without implementing caller-side `40001` retry logic or bounding transaction duration.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Isolation matrix models PostgreSQL-style MVCC Snapshot Isolation semantics (where `REPEATABLE READ` blocks phantoms via snapshot, and `READ UNCOMMITTED` is shown conceptually as allowing dirty reads).",
        "Assumes short-lived transactions without interactive user pauses inside `BEGIN ... COMMIT`.",
      ],
      limitations: [
        "Does not contrast MySQL InnoDB's gap-locking `REPEATABLE READ` implementation against PostgreSQL's MVCC Snapshot Isolation.",
        "Visualizer pairs `lost_update` and `write_skew` conceptual behavior without displaying raw `SIREAD` lock graphs.",
      ],
      disclaimer:
        "Always check your specific database engine's exact isolation guarantees—especially MySQL InnoDB vs. PostgreSQL vs. SQLite.",
    },
    glossaryTermIds: ["isolation-level", "acid"],
    references: [
      {
        id: "ref-berenson-iso",
        title: "A Critique of ANSI SQL Isolation Levels",
        source: "H. Berenson, P. Bernstein, J. Gray et al., ACM SIGMOD (1995)",
        kind: "paper",
        note: "Seminal paper exposing ambiguities in ANSI SQL-92 isolation definitions and formalizing Snapshot Isolation and Write Skew.",
      },
      {
        id: "ref-pg-iso",
        title: "PostgreSQL Documentation: Transaction Isolation",
        source: "PostgreSQL Global Development Group",
        url: "https://www.postgresql.org/docs/current/transaction-iso.html",
        kind: "documentation",
        note: "Exact specification of Read Committed, Repeatable Read (SI), and Serializable (SSI) behavior in PostgreSQL.",
      },
    ],
  },

  // =========================================================================
  // 30. Database Connection Pooling
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t4-30-database-connection-pooling",
    slug: "database-connection-pooling",
    trackId: "track-04",
    trackSlug: "database-fundamentals",
    number: 30,
    order: 6,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 17,
    prerequisites: ["t4-28-acid-transactions"],
    tags: ["connection-pooling", "pgbouncer", "postgres", "concurrency", "tail-latency"],
    title: "Database Connection Pooling",
    subtitle: "Bounded multiplexed sockets, connection storms, and queueing under burst load",
    summary:
      "Simulate how an app-tier connection pool sits between stateless workers and `pg-primary`, and discover why both under-sized pools (queue starvation) and unbounded direct connections (DB CPU/RAM collapse) destroy p95 latency.",
    learningObjectives: [
      "Calculate the throughput ceiling of a bounded database pool using Little's Law (`Max RPS ≈ Pool Concurrency / Mean Query Time`).",
      "Explain why opening one TCP/TLS/authenticated backend process per app worker or serverless function causes connection-storm exhaustion.",
      "Compare PgBouncer transaction pooling against session pooling and diagnose queue saturation vs. backend failure in a live DES topology.",
    ],
    theorySections: [
      {
        id: "pool-cost-of-connections",
        heading: "Why Raw Database Connections Are Expensive",
        summary:
          "Each database connection consumes handshake RTTs, authentication overhead, and dedicated backend memory/process slots.",
        body: "Opening a fresh database connection on every HTTP request costs a TCP 3-way handshake, TLS negotiation, and SCRAM/password authentication before a single SQL query runs. Worse, engines like PostgreSQL fork a dedicated OS backend process per active connection—each holding megabytes of memory, snapshot arrays (`ProcArray`), and lock-table entries. When 500 autoscaled API pods or serverless workers each open 20 direct connections (10,000 sockets!), context switching and lock contention crush database throughput even while queries themselves are short.",
        keyPoints: [
          "Reusing warm persistent sockets eliminates per-request TCP + TLS + DB auth startup latency.",
          "PostgreSQL performs best with a relatively small, bounded count of active executing connections (often near `2 × CPU cores + disk spindles`), not thousands of idle/competing backends.",
          "A connection pooler (such as PgBouncer or an in-process pool like HikariCP) queues excess app requests cleanly instead of crashing the database.",
        ],
      },
      {
        id: "pool-sizing-and-littles-law",
        heading: "Pool Sizing, Queueing Knees, and Transaction vs. Session Pooling",
        summary:
          "Under-sizing a pool creates artificial queueing bottlenecks; transaction pooling maximizes socket reuse across workers.",
        body: "In this DES topology, `app-pool` supports up to 32 concurrent app workers (4 ms processing), while `pg-primary` runs with a default pool concurrency of 4 and ~32 ms mean query latency. By Little's Law, 4 active DB connections saturate at `4 / 0.032s = 125 RPS`. At the default `140 RPS` arrival rate, requests arrive faster than 4 DB slots can drain them: `pg-primary`'s 24-slot queue fills up, pushing p95 latency well above 85 ms and risking drops. Scaling pool concurrency appropriately (for example to 8–12 connections when the DB CPU can handle it) raises capacity to 250–375 RPS and drops p95 smoothly below 85 ms—whereas at 260 RPS, even larger pools show why transaction pooling and query tuning matter.",
        keyPoints: [
          "Session pooling holds a DB connection for the client's entire lifetime; Transaction pooling returns the DB connection to the pool immediately at `COMMIT`/`ROLLBACK`.",
          "In transaction pooling mode, avoid session-scoped state (`SET LOCAL` works, while `SET` / `PREPARE` / `LISTEN` require care).",
          "Always pair connection pools with `acquireTimeout` and bounded wait queues so downstream DB stalls fail fast rather than hanging every app worker.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "db-connection-pooling",
      defaultSeed: 4030,
      initialRps: 140,
      controls: {
        rpsRange: [40, 360, 20],
        presetsRps: [80, 140, 260],
        allowPoolSizing: true,
        allowNodeCrash: true,
      },
      challengeCriteria: {
        minSettledRequests: 25,
        maxP95LatencyMs: 85,
        maxErrorRate: 0.02,
      },
      accentMetricLabel: "Pooled p95 <= 85ms",
    },
    guidedSteps: [
      {
        id: "pool-step-1",
        title: "Diagnose Under-Sized Pool Saturation at 140 RPS",
        instruction:
          "Start the simulation at the default 140 RPS with `pg-primary` pool concurrency = 4 and watch queue depth and p95 latency climb.",
        recommendedAction:
          "Run 25+ requests at 140 RPS with pool concurrency = 4 and inspect `pg-primary` utilization.",
        observationPrompt:
          "Notice that `app-pool` (32 workers) easily accepts traffic, but 4 DB slots (~125 RPS max) saturate under 140 RPS, driving p95 past 85 ms.",
      },
      {
        id: "pool-step-2",
        title: "Right-Size DB Pool Concurrency",
        instruction:
          "Increase Pool Concurrency (e.g., to 8 or 12) at 140 RPS so `pg-primary` capacity exceeds arrival rate without starving workers.",
        recommendedAction:
          "Raise Pool Concurrency above 4, reset metrics if needed, and verify p95 <= 85 ms with error rate <= 2%.",
        observationPrompt:
          "See how matching pool concurrency to steady query demand clears the queue and pulls p95 down into the ~45–60 ms range.",
      },
      {
        id: "pool-step-3",
        title: "Test Burst Overload at 260 RPS and Crash Recovery",
        instruction:
          "Switch traffic to 260 RPS to observe pool saturation under high load, then test crashing and recovering `pg-primary`.",
        recommendedAction:
          "Test 260 RPS and toggle Node Crash on `pg-primary`, then restore healthy settings to pass the challenge.",
        observationPrompt:
          "Observe that crashing `pg-primary` breaks all pooled queries immediately, confirming why pools protect resource limits but do not add HA redundancy.",
      },
    ],
    experiments: [
      {
        id: "pool-exp-undersized-knee",
        title: "Little's Law Ceiling at Pool Size 4",
        hypothesis:
          "At 80 RPS (< 125 RPS capacity), pool size 4 will maintain p95 <= 85 ms, whereas 140 RPS (> 125 RPS capacity) will saturate the queue and violate the 85 ms SLA.",
        controlsToAdjust: [
          "Pool Concurrency -> 4",
          "Compare RPS -> 80 vs. RPS -> 140",
        ],
        expectedObservation:
          "80 RPS stays smooth with shallow queueing; 140 RPS fills `pg-primary`'s queue and pushes p95 sharply upward.",
        takeaway:
          "Under-sizing a connection pool creates artificial latency and drops even when the underlying database CPU still has headroom.",
      },
      {
        id: "pool-exp-headroom-260",
        title: "Scaling Pool Concurrency for 260 RPS Burst",
        hypothesis:
          "At 260 RPS (~32 ms DB service time requires > 8.3 active slots), raising Pool Concurrency to 12+ will absorb the burst within the 85 ms p95 SLA.",
        controlsToAdjust: [
          "RPS -> 260",
          "Raise Pool Concurrency from 4 -> 12",
        ],
        expectedObservation:
          "Error rate drops from queue-overflow saturation back toward 0% and p95 stabilizes below 85 ms.",
        takeaway:
          "Target pool concurrency slightly above `RPS × Mean_Query_Time` plus burst margin—while remembering real DB hardware eventually hits a CPU/IOPS wall if scaled endlessly.",
      },
    ],
    challenge: {
      id: "pool-challenge-sla",
      title: "Hold Pooled p95 <= 85 ms Under Load",
      prompt:
        "Tune DB connection pool concurrency and/or request rate with all nodes healthy so at least 25 requests settle with p95 latency <= 85 ms and error rate <= 2%.",
      hints: [
        "At the default 140 RPS, a pool size of 4 tops out near 125 RPS—increase Pool Concurrency to 8 or higher.",
        "Ensure neither `app-pool` nor `pg-primary` is crashed and reset metrics after re-sizing so old queue-saturated latencies clear.",
      ],
      successMessage:
        "Pool SLA achieved! Multiplexed persistent connections absorbed query demand smoothly with p95 <= 85 ms and <= 2% errors.",
    },
    nodeExplanations: [
      {
        nodeId: "client-edge",
        label: "App Traffic",
        role: "Generates steady concurrent API requests at the configured RPS with a 1400 ms client timeout.",
        healthyBehavior:
          "Receives sub-85 ms p95 responses when pooled DB concurrency exceeds `RPS × query_time`.",
        failureMode:
          "Experiences 503 queue drops or 1400 ms timeouts when the connection pool backs up or `pg-primary` crashes.",
        tuningTip:
          "Enforce short client and pool-acquire timeouts so a saturated database sheds load early instead of stalling edge threads.",
      },
      {
        nodeId: "app-pool",
        label: "App Workers + Pooler",
        role: "Multiplexes up to 32 concurrent application workers onto a bounded set of persistent pre-authenticated database connections.",
        healthyBehavior:
          "Reuses warm DB sockets in ~4 ms without paying TCP/TLS/auth handshakes per query, buffering brief microbursts smoothly.",
        failureMode:
          "If pool acquire queues grow unbounded without timeouts, all 32 app workers freeze waiting on DB sockets (thread starvation).",
        tuningTip:
          "Use PgBouncer in `transaction` pooling mode in front of PostgreSQL when hundreds of stateless pods or serverless functions share one DB.",
      },
      {
        nodeId: "pg-primary",
        label: "PostgreSQL Primary",
        role: "Executes SQL queries across its active connection slots (~32 ms mean service time) backed by a 24-slot wait queue.",
        healthyBehavior:
          "Processes queries smoothly when active connection concurrency matches CPU core / NVMe IOPS capacity.",
        failureMode:
          "Too few pool slots cause artificial queueing; in real PostgreSQL, too many direct slots (hundreds/thousands) cause context-switch and `ProcArray` lock collapse.",
        tuningTip:
          "Keep PostgreSQL's direct `max_connections` bounded and use a pooler rather than letting app autoscaling multiply DB backends unchecked.",
      },
    ],
    quiz: [
      {
        id: "pool-q1",
        conceptTag: "connection-storm",
        question:
          "An API scales from 10 to 120 Kubernetes pods, and each pod configures a local pool of 25 direct PostgreSQL connections (`3,000` connections total). What happens during a traffic spike?",
        options: [
          {
            id: "a",
            text: "PostgreSQL runs 3,000x faster because every connection gets its own core.",
            whyWrong: "Databases have finite CPU cores (e.g., 16–64); 3,000 active processes thrash the OS scheduler and lock tables.",
          },
          {
            id: "b",
            text: "PostgreSQL hits `max_connections` refusals or collapses under heavy per-process RAM, context-switching, and lock contention.",
            whyWrong: undefined,
          },
          {
            id: "c",
            text: "PostgreSQL automatically converts local pod pools into read replicas.",
            whyWrong: "Client pools open client sessions; they never provision read replicas.",
          },
          {
            id: "d",
            text: "Connections bypass WAL logging automatically when >1,000 sockets connect.",
            whyWrong: "Connection count does not disable WAL durability.",
          },
        ],
        correctOptionId: "b",
        explanation:
          "Each PostgreSQL connection spawns a backend process with memory and lock overhead; placing a centralized transaction pooler (PgBouncer) between the 120 pods and Postgres multiplexes thousands of idle client sockets onto ~50–100 active server sockets.",
      },
      {
        id: "pool-q2",
        conceptTag: "pooling-modes",
        question:
          "How does PgBouncer **Transaction Pooling** differ from **Session Pooling**?",
        options: [
          {
            id: "a",
            text: "Session pooling assigns a server socket for the client's entire TCP lifetime, whereas Transaction pooling returns the server socket to the pool immediately upon `COMMIT`/`ROLLBACK`.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Transaction pooling opens a brand-new TCP + TLS handshake for every `SELECT` statement.",
            whyWrong: "Both modes reuse persistent pre-authenticated server connections.",
          },
          {
            id: "c",
            text: "Session pooling disables ACID atomicity across multi-statement transactions.",
            whyWrong: "Both modes preserve ACID transactions; transaction pooling simply keeps the server slot bound only while a transaction is active.",
          },
          {
            id: "d",
            text: "Transaction pooling works only with NoSQL stores.",
            whyWrong: "PgBouncer is built specifically for PostgreSQL.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Because web apps spend much of a TCP session idle between HTTP requests or between app-tier computations, returning the DB socket at `COMMIT` lets 50 active DB connections serve thousands of client connections.",
      },
      {
        id: "pool-q3",
        conceptTag: "littles-law",
        question:
          "Your average SQL query takes `25 ms` (0.025 s) and your connection pool has `10` server connections. Roughly what maximum sustained QPS can the pool serve before queueing unboundedly?",
        options: [
          {
            id: "a",
            text: "40 QPS",
            whyWrong: "10 / 0.025 = 400 QPS, not 40 QPS.",
          },
          {
            id: "b",
            text: "250 QPS",
            whyWrong: "10 × 25 = 250 confuses multiplication with division by 0.025 seconds.",
          },
          {
            id: "c",
            text: "400 QPS",
            whyWrong: undefined,
          },
          {
            id: "d",
            text: "4,000 QPS",
            whyWrong: "4,000 QPS would require 100 concurrent slots at 25 ms query time.",
          },
        ],
        correctOptionId: "c",
        explanation:
          "By Little's Law (`Capacity = Concurrency / Mean_Service_Time`), `10 / 0.025s = 400 QPS`. Staying below ~75–80% utilization (~300 QPS) keeps queueing tail latency low.",
      },
      {
        id: "pool-q4",
        conceptTag: "transaction-pooling-gotcha",
        question:
          "Which SQL pattern can break silently when you switch PgBouncer from Session Pooling to Transaction Pooling?",
        options: [
          {
            id: "a",
            text: "Relying on session-persistent state such as `SET search_path`, temporary tables, or `LISTEN/NOTIFY` across separate transactions.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Running `BEGIN; UPDATE ...; INSERT ...; COMMIT;`.",
            whyWrong: "A single transaction stays pinned to the same server connection from `BEGIN` to `COMMIT`.",
          },
          {
            id: "c",
            text: "Using B-Tree indexes inside `WHERE` clauses.",
            whyWrong: "Indexes are server-side table structures independent of pooling mode.",
          },
          {
            id: "d",
            text: "Passing `SELECT ... FOR UPDATE` inside an explicit transaction block.",
            whyWrong: "Row locks live inside a single transaction, which remains bound to one server connection until `COMMIT`/`ROLLBACK`.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Under Transaction Pooling, consecutive transactions from the same client may run on different backend sockets, so session-level settings or temp tables leak or vanish unless scoped with `SET LOCAL`.",
      },
      {
        id: "pool-q5",
        conceptTag: "pool-timeouts",
        question:
          "Why must an application configure a strict `pool_acquire_timeout` (e.g., 500 ms) on its connection pool?",
        options: [
          {
            id: "a",
            text: "To fail fast with a controlled 503 error during DB overload instead of trapping all app worker threads indefinitely until memory/liveness probes collapse.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "To force PostgreSQL to skip WAL `fsync` when queues exceed 500 ms.",
            whyWrong: "Client pool timeouts do not alter server WAL durability settings.",
          },
          {
            id: "c",
            text: "To convert `SERIALIZABLE` isolation into `READ UNCOMMITTED`.",
            whyWrong: "Timeouts abort waiting callers; they never downgrade isolation.",
          },
          {
            id: "d",
            text: "To eliminate the need for database indexes.",
            whyWrong: "Indexes keep query times fast; timeouts bound failure blast radius.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Bounded queues + bounded wait timeouts isolate slow database stalls so healthy endpoints or circuit breakers can shed excess load gracefully.",
      },
    ],
    realWorldUseCases: [
      {
        system: "PgBouncer in Front of PostgreSQL (Supabase, Heroku, GitLab)",
        scenario:
          "Thousands of stateless API containers and serverless edge functions issue bursty short SQL transactions.",
        whyItFits:
          "Transaction pooling multiplexes thousands of client TCP sockets onto a compact, CPU-matched pool of warm PostgreSQL backends.",
      },
      {
        system: "HikariCP / pgxpool In-Process Pools in Microservices",
        scenario:
          "Long-lived JVM or Go service pods maintain bounded warm pools per instance to avoid 3-hop TCP+TLS+auth latency on every request.",
        whyItFits:
          "Eliminates connection setup overhead while capping maximum per-pod DB concurrency.",
      },
    ],
    tradeOffs: {
      pros: [
        "Eliminates per-query TCP, TLS, and database authentication handshake overhead.",
        "Protects database CPU and memory from connection-storm exhaustion while absorbing brief traffic spikes in a bounded queue.",
      ],
      cons: [
        "Transaction pooling breaks session-scoped features (`TEMP TABLE`, session `SET`, `LISTEN/NOTIFY`, older prepared-statement protocols without protocol support).",
        "Improper pool sizing either starves throughput (too small) or overwhelms DB CPU cores (too large).",
      ],
      useWhen:
        "Running any persistent backend API, microservice fleet, or serverless workload against a connection-heavy relational database.",
      avoidWhen:
        "Never skip pooling in high-concurrency web apps—only bypass transaction pooling for specific long-lived session workers (`LISTEN/NOTIFY` or bulk `COPY` jobs) via a dedicated session-mode pool.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "DES model treats `pg-primary` mean processing latency (~32 ms) as invariant across pool sizes 1..N up to the control range.",
        "Assumes short-lived queries without long idle-in-transaction holds.",
      ],
      limitations: [
        "In real PostgreSQL, increasing `poolConcurrency` far beyond CPU/IOPS saturation eventually *degrades* per-query latency due to context switching and lock contention—a U-shaped curve not modeled as negative slowdown in this simplified slider.",
        "Does not separate TCP/TLS handshake cost explicitly from `app-pool` processing.",
      ],
      disclaimer:
        "Use the DES model to internalize Little's Law and pool queueing; in production, benchmark with real query durations and monitor `wait_time` vs. DB CPU utilization.",
    },
    glossaryTermIds: ["connection-pool", "tail-latency"],
    references: [
      {
        id: "ref-pgbouncer-features",
        title: "PgBouncer Documentation: Features & Pooling Modes",
        source: "PgBouncer Project",
        url: "https://www.pgbouncer.org/features.html",
        kind: "documentation",
        note: "Defines Session, Transaction, and Statement pooling semantics and SQL feature compatibility.",
      },
      {
        id: "ref-pg-connections",
        title: "PostgreSQL Documentation: Resource Consumption & Connection Settings",
        source: "PostgreSQL Global Development Group",
        url: "https://www.postgresql.org/docs/current/runtime-config-connection.html",
        kind: "documentation",
        note: "Documents `max_connections` and backend process overhead.",
      },
    ],
  },

  // =========================================================================
  // 31. Optimistic vs Pessimistic Locking
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t4-31-optimistic-vs-pessimistic-locking",
    slug: "optimistic-vs-pessimistic-locking",
    trackId: "track-04",
    trackSlug: "database-fundamentals",
    number: 31,
    order: 7,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 18,
    prerequisites: ["t4-29-transaction-isolation-levels"],
    tags: ["concurrency-control", "optimistic-locking", "pessimistic-locking", "cas", "deadlocks"],
    title: "Optimistic vs Pessimistic Locking",
    subtitle: "Compare-and-Swap version checks vs. serialized SELECT FOR UPDATE queues",
    summary:
      "Contrast lock-free Optimistic Concurrency Control (`WHERE version = expected`) against Pessimistic Row Locking (`SELECT ... FOR UPDATE`), and see why hot-row contention flips which strategy achieves higher throughput.",
    learningObjectives: [
      "Implement Optimistic Concurrency Control using monotonic version columns or ETags (`UPDATE ... SET qty = qty - 1, version = version + 1 WHERE id = $1 AND version = $2`).",
      "Explain why Optimistic CAS excels under low contention (zero reader blocking, multi-step user workflows) but collapses into retry thrashing on hot rows.",
      "Apply Pessimistic `SELECT ... FOR UPDATE` (plus consistent lock ordering and `SKIP LOCKED`) to serialize high-contention updates without wasted retry work.",
    ],
    theorySections: [
      {
        id: "lock-optimistic-cas",
        heading: "Optimistic Concurrency Control (Version Compare-and-Swap)",
        summary:
          "Optimistic locking acquires zero row locks during reads, checking at commit time whether another writer bumped the row's version.",
        body: "Optimistic Concurrency Control (OCC) assumes conflicts are rare. A worker reads a row along with its `version` integer (`SELECT qty, version FROM inventory WHERE sku = 'A1'`), performs business logic or even pauses for user confirmation, and then executes a conditional update: `UPDATE inventory SET qty = qty - 1, version = version + 1 WHERE sku = 'A1' AND version = $expected`. If `rows_affected = 1`, the commit succeeded with zero lock waits for concurrent readers. If `rows_affected = 0`, another writer modified the row first, so the caller rolls back and retries with the fresh version. When conflicts are rare (~2% retry rate), throughput is high and deadlocks are impossible.",
        keyPoints: [
          "Reads never block writers and writers never block readers—ideal for collaborative forms, HTTP ETags, and low-contention updates.",
          "Never hold an open database transaction across user think-time; optimistic version tokens work cleanly across stateless HTTP requests.",
          "Under high hot-row contention (flash sales, single-counter rows), 50–80% of optimistic commits fail and retry, burning DB CPU on wasted work (retry thrash).",
        ],
      },
      {
        id: "lock-pessimistic-2pl",
        heading: "Pessimistic Locking (`SELECT ... FOR UPDATE`) and Deadlock Avoidance",
        summary:
          "Under heavy hot-row contention, acquiring an exclusive row lock upfront serializes writers cleanly into a 0%-abort queue.",
        body: "Pessimistic locking assumes conflicts are likely and prevents them upfront via Two-Phase Locking (`BEGIN; SELECT qty FROM inventory WHERE sku = 'A1' FOR UPDATE; ... UPDATE ...; COMMIT;`). The first writer acquires an exclusive row lock; subsequent writers queue briefly inside the database lock manager rather than executing speculative work only to abort. Once the lock holder commits, the next waiter proceeds immediately with `0%` CAS retry waste! However, pessimistic locks require keeping transactions short, risk deadlocks if two transactions lock multiple rows in opposite orders (`A -> B` vs. `B -> A`), and can be tuned with `NOWAIT` or `SKIP LOCKED` for job queues.",
        keyPoints: [
          "High hot-row contention favors Pessimistic `FOR UPDATE`: queuing once beats repeating failed reads and retries.",
          "Always lock multi-row targets in a deterministic canonical order (e.g., sorted by `account_id ASC`) to prevent AB–BA deadlocks.",
          "Use `FOR UPDATE SKIP LOCKED` to build high-throughput PostgreSQL worker queues where workers grab the next unlocked row without waiting.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "transaction_concurrency",
      scenarioKey: "optimistic-vs-pessimistic",
      stepLabels: [
        "Low-Contention Optimistic CAS",
        "High-Contention Retry Thrash",
        "Pessimistic FOR UPDATE Queue",
      ],
      challengeTargetSummary:
        "Switch to Pessimistic FOR UPDATE locking under high hot-row contention",
      challengeValidationKey: "pessimistic-high-contention",
    },
    guidedSteps: [
      {
        id: "lock-step-1",
        title: "Observe Optimistic Thrashing Under High Contention",
        instruction:
          "Start at the default state: Lock Strategy = 'Optimistic (version CAS)' and Hot-Row Contention = 'High'.",
        recommendedAction:
          "Inspect Conflict / Abort Rate (68% CAS Retries) and Throughput Verdict.",
        observationPrompt:
          "Notice that 68% of optimistic transactions fail their version CAS check and waste work retrying, yielding 'Suboptimal Strategy'.",
      },
      {
        id: "lock-step-2",
        title: "Compare Low-Contention Optimistic Efficiency",
        instruction:
          "Switch Hot-Row Contention to 'Low' while keeping 'Optimistic (version CAS)' selected.",
        recommendedAction:
          "Click 'Low' contention and observe Retry Rate and Reader Blocking.",
        observationPrompt:
          "At low contention, optimistic CAS drops to ~2% retries with zero reader blocking—marking it 'Optimal Match'.",
      },
      {
        id: "lock-step-3",
        title: "Switch to Pessimistic FOR UPDATE Under High Contention",
        instruction:
          "Set Hot-Row Contention back to 'High' and switch Lock Strategy to 'Pessimistic (SELECT ... FOR UPDATE)'.",
        recommendedAction:
          "Select 'High' contention and click 'Pessimistic (SELECT ... FOR UPDATE)'.",
        observationPrompt:
          "Conflict / Abort Rate drops to 0% (Serialized Lock Queue) and Throughput Verdict flips to 'Optimal Match'.",
      },
    ],
    experiments: [
      {
        id: "lock-exp-crossover",
        title: "Contention Crossover Between OCC and 2PL",
        hypothesis:
          "Optimistic locking will register 'Optimal Match' at Low contention and degrade to 'Suboptimal Strategy' (68% CAS retries) at High contention, while Pessimistic locking flips the pattern.",
        controlsToAdjust: [
          "Test all 4 combinations of Lock Strategy (Optimistic / Pessimistic) × Contention (Low / High)",
        ],
        expectedObservation:
          "Low contention favors Optimistic (lock-free reads, 2% retries); High contention favors Pessimistic (0% retries, serialized row queue).",
        takeaway:
          "Contention probability—not ideological preference—dictates whether Optimistic CAS or Pessimistic `FOR UPDATE` wins.",
      },
      {
        id: "lock-exp-reset-baseline",
        title: "Verifying Default Flash-Sale Contention",
        hypothesis:
          "Resetting the explorer restores the high-contention flash-sale default where Optimistic CAS suffers 68% retry thrashing.",
        controlsToAdjust: ["Click Reset button"],
        expectedObservation:
          "Strategy resets to Optimistic + High contention (68% CAS Retries), ready for testing mitigation.",
        takeaway:
          "During flash sales or hot-SKU drops, uncoordinated optimistic retries can turn a 1x load spike into a 3x DB amplification storm.",
      },
    ],
    challenge: {
      id: "lock-challenge-high-contention",
      title: "Stop Optimistic Retry Thrashing on Hot Rows",
      prompt:
        "Under High hot-row contention, switch the concurrency strategy from Optimistic CAS to Pessimistic `SELECT ... FOR UPDATE` locking to eliminate wasted CAS retries.",
      hints: [
        "Ensure Hot-Row Contention is set to 'High'.",
        "Select 'Pessimistic (SELECT ... FOR UPDATE)' under Lock Strategy.",
      ],
      successMessage:
        "Contention stabilized! Pessimistic `FOR UPDATE` serialized hot-row updates into a zero-abort lock queue.",
    },
    nodeExplanations: [
      {
        nodeId: "optimistic-cas-handler",
        label: "Optimistic Version CAS Path",
        role: "Reads row state without locks and enforces `WHERE version = expected` on write, retrying on zero-row updates.",
        healthyBehavior:
          "Zero lock waits and high read parallelism whenever concurrent writes rarely touch the same row.",
        failureMode:
          "Enters livelock / retry amplification storms when dozens of workers race to update a single hot row simultaneously.",
        tuningTip:
          "Add jittered exponential backoff and a strict max-retry cap on optimistic loops—or shard/counter-split hot rows.",
      },
      {
        nodeId: "pessimistic-lock-manager",
        label: "Pessimistic Row Lock Queue (`FOR UPDATE`)",
        role: "Acquires exclusive row locks upfront inside `BEGIN ... COMMIT` so conflicting writers wait in a FIFO queue instead of aborting.",
        healthyBehavior:
          "Delivers predictable progress with 0% CAS retries on hot inventory SKUs or account rows when transactions are short.",
        failureMode:
          "Deadlocks if transactions acquire multiple row locks in inconsistent order, or starves the connection pool if locks are held across slow external HTTP calls.",
        tuningTip:
          "Keep external network calls *outside* `FOR UPDATE` transactions, sort multi-row IDs consistently before locking, and set `lock_timeout`.",
      },
    ],
    quiz: [
      {
        id: "lock-q1",
        conceptTag: "optimistic-sql",
        question:
          "Which SQL pattern correctly implements Optimistic Concurrency Control on a `documents` table with an integer `version` column?",
        options: [
          {
            id: "a",
            text: "`UPDATE documents SET body = $1, version = version + 1 WHERE id = $2 AND version = $3`, checking that 1 row was updated.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "`SELECT * FROM documents WHERE id = $1 FOR UPDATE` followed by `SLEEP(5)` for user editing.",
            whyWrong: "`FOR UPDATE` is pessimistic locking, and holding a DB row lock during user think-time exhausts connection pools.",
          },
          {
            id: "c",
            text: "`UPDATE documents SET body = $1 WHERE id = $2` without checking `version`.",
            whyWrong: "Omitting `AND version = $3` silently overwrites concurrent edits (Lost Update).",
          },
          {
            id: "d",
            text: "Dropping all indexes and switching to `READ UNCOMMITTED`.",
            whyWrong: "Neither action provides versioned optimistic conflict detection.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Checking `WHERE id = $2 AND version = $3` atomically ensures the update succeeds if and only if no other writer bumped `version` since the read.",
      },
      {
        id: "lock-q2",
        conceptTag: "contention-tradeoff",
        question:
          "During a sneaker flash sale, 500 buyers per second try to decrement `stock` on the *same* single SKU row. Why does Pessimistic `SELECT ... FOR UPDATE` (or direct atomic `UPDATE ... WHERE stock > 0`) beat Optimistic CAS?",
        options: [
          {
            id: "a",
            text: "Optimistic CAS causes 499 out of 500 concurrent readers to fail version checks and retry repeatedly, multiplying DB work, whereas row locking queues writers cleanly with zero wasted retries.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Optimistic CAS only works on NoSQL databases and throws syntax errors in SQL.",
            whyWrong: "Versioned `UPDATE ... WHERE version = ?` is standard SQL.",
          },
          {
            id: "c",
            text: "Pessimistic `FOR UPDATE` runs completely in client browser memory without touching the DB.",
            whyWrong: "`FOR UPDATE` acquires locks inside the database lock manager.",
          },
          {
            id: "d",
            text: "Pessimistic locking eliminates the need for `COMMIT`.",
            whyWrong: "Row locks are released specifically at `COMMIT` or `ROLLBACK`.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "On a single hot row under extreme write contention, optimistic retry loops create massive wasted read+write amplification; serializing via a row lock or atomic SQL decrement avoids wasted retries.",
      },
      {
        id: "lock-q3",
        conceptTag: "deadlock-prevention",
        question:
          "Transfer 1 locks Account `10` (`FOR UPDATE`) then tries to lock Account `20`. Simultaneously, Transfer 2 locks Account `20` then tries to lock Account `10`. What happens, and how do you prevent it?",
        options: [
          {
            id: "a",
            text: "An AB–BA deadlock occurs (the DB aborts one victim); prevent it by always locking accounts in canonical ascending ID order (`min(id)` before `max(id)`).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Both transfers succeed twice as fast due to parallel lock sharing.",
            whyWrong: "Exclusive `FOR UPDATE` locks block each other in a cycle rather than running in parallel.",
          },
          {
            id: "c",
            text: "Switching the column from B-Tree to Hash index eliminates lock ordering deadlocks.",
            whyWrong: "Index structure does not change circular multi-row lock acquisition order.",
          },
          {
            id: "d",
            text: "Raising `max_connections` to 5,000 stops circular lock waits.",
            whyWrong: "Adding connections worsens lock wait queues without breaking circular dependencies.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Consistent global lock ordering (`SELECT ... WHERE id IN ($1, $2) ORDER BY id FOR UPDATE`) makes cyclic lock dependencies mathematically impossible.",
      },
      {
        id: "lock-q4",
        conceptTag: "skip-locked",
        question:
          "You are building a PostgreSQL-backed background job queue where 20 workers poll a `jobs` table concurrently. Which pessimistic locking clause prevents workers from blocking on or double-claiming the same pending row?",
        options: [
          {
            id: "a",
            text: "`SELECT * FROM jobs WHERE status = 'pending' ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED`",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "`SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED`",
            whyWrong: "Multiple workers would still pick the same uncommitted/pending row.",
          },
          {
            id: "c",
            text: "`SELECT * FROM jobs WHERE status = 'pending' LIMIT 1` with no locking clause.",
            whyWrong: "All 20 workers would read the exact same top pending row concurrently.",
          },
          {
            id: "d",
            text: "`LOCK TABLE jobs IN ACCESS EXCLUSIVE MODE` on every poll.",
            whyWrong: "Locking the entire table serializes all 20 workers to 1 active worker at a time.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "`FOR UPDATE SKIP LOCKED` atomically locks the first available unlocked row and lets concurrent workers skip past locked rows to claim the next job immediately.",
      },
      {
        id: "lock-q5",
        conceptTag: "anti-pattern",
        question:
          "Why is calling an external payment gateway HTTP API (taking 400–2,000 ms) *inside* a `BEGIN ... SELECT FOR UPDATE ... COMMIT` block a critical production anti-pattern?",
        options: [
          {
            id: "a",
            text: "It holds both the row lock and a precious DB connection slot hostage across slow unpredictable network I/O, starving other traffic and risking pool exhaustion.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "HTTP APIs cannot be called from languages that support SQL.",
            whyWrong: "App code can call HTTP APIs—the mistake is holding open DB locks and transactions while waiting on them.",
          },
          {
            id: "c",
            text: "External HTTP calls automatically convert pessimistic locks into optimistic ETags.",
            whyWrong: "The DB keeps holding the pessimistic row lock until `COMMIT` or `ROLLBACK`.",
          },
          {
            id: "d",
            text: "It causes `WAL` files to compress into Hash indexes.",
            whyWrong: "WAL files do not compress into Hash indexes.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Keep DB transactions strictly local and fast; use an idempotent state machine (`PENDING -> AUTHORIZED -> CAPTURED` via optimistic version checks or short transactions) around external HTTP calls.",
      },
    ],
    realWorldUseCases: [
      {
        system: "GitHub / CMS Document Editing (Optimistic ETags & Version Columns)",
        scenario:
          "Multiple editors load an issue or wiki page, edit for minutes over stateless HTTP, and submit updates carrying the original `version` / ETag.",
        whyItFits:
          "Conflicts are rare and holding DB locks across human think-time is impossible, making versioned CAS ideal.",
      },
      {
        system: "Ticketmaster / Banking Hot-Account Transfers (`FOR UPDATE` + Ordered Locks)",
        scenario:
          "Concurrent writes target popular merchant payout accounts or limited seat inventory during high-traffic drops.",
        whyItFits:
          "Pessimistic row locking serializes updates cleanly with zero retry storms when transactions stay sub-10 ms and lock IDs in ascending order.",
      },
    ],
    tradeOffs: {
      pros: [
        "Optimistic locking provides lock-free reads, zero deadlocks, and safe multi-step HTTP workflows under low contention.",
        "Pessimistic locking eliminates retry thrashing and wasted CPU under heavy hot-row contention.",
      ],
      cons: [
        "Optimistic locking wastes work and risks retry storms/livelock when many writers update the same row concurrently.",
        "Pessimistic locking introduces lock wait latency, deadlock risk on multi-row updates, and connection-hold danger if transactions perform slow external I/O.",
      ],
      useWhen:
        "Use Optimistic CAS for low-contention updates and multi-request human workflows; use Pessimistic `FOR UPDATE` for short, high-contention transactions or `SKIP LOCKED` job queues.",
      avoidWhen:
        "Never hold pessimistic `FOR UPDATE` locks across external HTTP calls, and never deploy un-throttled optimistic retry loops on flash-sale hot rows.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "Visualizer contrasts fixed representative conflict outcomes (2% low-contention vs. 68% high-contention CAS retries; 0% serialized lock retries).",
        "Assumes short local DB transactions without external network I/O inside `FOR UPDATE` blocks.",
      ],
      limitations: [
        "Does not explicitly simulate multi-row AB–BA deadlocks or PostgreSQL lock-wait timeout (`lock_timeout`) cancellation.",
        "In practice, hybrid patterns (e.g., direct conditional SQL `UPDATE ... SET balance = balance - $1 WHERE balance >= $1`) often outperform both read-then-CAS and explicit `SELECT FOR UPDATE` for single-row counters.",
      ],
      disclaimer:
        "Measure actual row conflict rates (`deadlocks`, retry counters, and lock-wait durations) in staging load tests before choosing a locking pattern.",
    },
    glossaryTermIds: ["optimistic-locking", "isolation-level"],
    references: [
      {
        id: "ref-kung-robinson-occ",
        title: "On Optimistic Methods for Concurrency Control",
        source: "H. T. Kung & John T. Robinson, ACM TODS 6(2):213–226 (1981)",
        kind: "paper",
        note: "Foundational paper defining read, validation, and write phases of Optimistic Concurrency Control.",
      },
      {
        id: "ref-pg-explicit-locking",
        title: "PostgreSQL Documentation: Explicit Locking (Row-Level Locks, FOR UPDATE, SKIP LOCKED)",
        source: "PostgreSQL Global Development Group",
        url: "https://www.postgresql.org/docs/current/explicit-locking.html",
        kind: "documentation",
        note: "Authoritative reference on PostgreSQL row locking, deadlock detection, `NOWAIT`, and `SKIP LOCKED`.",
      },
    ],
  },

  // =========================================================================
  // 32. Read Replicas
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t4-32-read-replicas",
    slug: "read-replicas",
    trackId: "track-04",
    trackSlug: "database-fundamentals",
    number: 32,
    order: 8,
    status: "published",
    difficulty: "intermediate",
    estimatedMinutes: 18,
    prerequisites: ["t4-28-acid-transactions", "t2-10-horizontal-scaling"],
    tags: ["replication", "read-replicas", "wal", "replica-lag", "eventual-consistency"],
    title: "Read Replicas",
    subtitle: "Scaling read throughput via async WAL streaming and managing replication lag",
    summary:
      "Scale read-heavy database traffic by routing reads to WAL-streamed replicas in a live DES topology, and evaluate the consistency trade-offs of asynchronous replication lag, stale reads, and read-your-own-writes routing.",
    learningObjectives: [
      "Explain how primary-to-replica WAL shipping scales read capacity horizontally while leaving single-primary write capacity bounded.",
      "Measure how asynchronous `replicaLagMs` drives stale read probability on `pg-replica` versus zero-lag `pg-primary` reads.",
      "Design mitigation strategies—read-your-own-writes session pinning, LSN wait barriers, and primary-fallback routing—to protect user correctness.",
    ],
    theorySections: [
      {
        id: "rep-wal-streaming-scaling",
        heading: "Scaling Reads With Asynchronous WAL Streaming",
        summary:
          "Read replicas replay the primary's Write-Ahead Log continuously so read queries offload `pg-primary` without violating single-writer ordering.",
        body: "Most web workloads are heavily read-skewed (often 80–95% `SELECT` vs. 5–20% writes). Rather than vertically upgrading one giant primary machine indefinitely, databases stream committed WAL records from `pg-primary` to one or more `pg-replica` nodes. Writes (`INSERT`, `UPDATE`, `DELETE`) must still go exclusively to `pg-primary` to maintain a single total commit order, while `lb-db` routes most read traffic across fast replicas (in this preset, `pg-replica` carries weight 3 with 8 concurrent slots and ~14 ms query latency vs. `pg-primary`'s weight 1 and 4 slots). Note the key ceiling: read replicas multiply *read* throughput, not *write* throughput—every replica must still apply all primary WAL writes.",
        keyPoints: [
          "Writes always target `pg-primary`; read replicas accept read-only queries (`Hot Standby` in PostgreSQL).",
          "Weighted routing (`weight 3` on `pg-replica`, `weight 1` on `pg-primary`) shifts most read IOPS off the primary.",
          "Adding 10 read replicas does not increase write capacity—in fact, replication slot overhead and long replica queries (`hot_standby_feedback`) can slightly tax the primary.",
        ],
      },
      {
        id: "rep-lag-and-consistency",
        heading: "Replication Lag, Stale Reads, and Read-Your-Own-Writes",
        summary:
          "Asynchronous replication gives fast primary commits, at the cost of temporary replication lag and stale reads on replicas.",
        body: "Requiring `pg-primary` to wait for every replica to flush WAL before returning `COMMIT` (strict synchronous replication across all replicas) adds network RTT to every write and hurts availability if a replica goes offline. Most production systems therefore use **asynchronous replication**, committing on `pg-primary` immediately and streaming WAL milliseconds later. During network congestion, bursty bulk `UPDATE`s, or heavy replica `SELECT` load, `replicaLagMs` rises (for example, from 20 ms to 240 ms or 1,000+ ms). A user who updates their profile on `pg-primary` and refreshes onto a lagging `pg-replica` may momentarily see old data (violating **read-your-own-writes**).",
        keyPoints: [
          "In this DES model, stale-read probability grows directly with `pg-replica`'s effective replication lag (`lagMs / 1000`, capped at 95%).",
          "Read-your-own-writes mitigation: route a user's reads to `pg-primary` for a brief sticky window (e.g., 2–5 seconds) after they perform a write, or pass the write's WAL LSN so the replica waits until replayed.",
          "Never run critical financial balance checks or idempotency checks against an asynchronously lagging read replica.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "db-read-replicas-lag",
      defaultSeed: 4032,
      initialRps: 180,
      controls: {
        rpsRange: [40, 420, 20],
        presetsRps: [90, 180, 320],
        allowReplicaLagControl: true,
        allowRoutingStrategy: true,
        allowNodeCrash: true,
      },
      challengeCriteria: {
        minSettledRequests: 30,
        maxP95LatencyMs: 65,
        maxStaleReads: 10,
      },
      accentMetricLabel: "Stale Reads <= 10",
    },
    guidedSteps: [
      {
        id: "rep-step-1",
        title: "Observe Weighted Offload and 240 ms Default Lag",
        instruction:
          "Run the simulation at the default 180 RPS with `weighted_round_robin` routing and default `240 ms` replica lag, letting 30+ requests settle.",
        recommendedAction:
          "Start the simulation and watch `pg-replica` absorb 75% of reads while `staleReads` climbs steadily.",
        observationPrompt:
          "Notice that p95 stays low (~40–55 ms) because `pg-replica` has 8 fast slots, yet 240 ms lag triggers frequent `REPLICA_LAG_STALE_READ` events (~24% of replica reads).",
      },
      {
        id: "rep-step-2",
        title: "Reduce Replica Lag to Bound Stale Reads",
        instruction:
          "Lower Replica Lag Control from 240 ms down to <= 60 ms (e.g., 20–40 ms) and reset metrics to observe stale reads drop sharply.",
        recommendedAction:
          "Reduce Replica Lag, click Reset, and let 30+ requests settle while monitoring p95 <= 65 ms and Stale Reads <= 10.",
        observationPrompt:
          "Observe how keeping WAL replication lag tight preserves sub-65 ms p95 read scalability while keeping stale reads comfortably <= 10.",
      },
      {
        id: "rep-step-3",
        title: "Crash the Replica and Watch Primary Saturation",
        instruction:
          "Toggle Node Crash on `pg-replica` at 180 RPS (or test 320 RPS) to see what happens when all read traffic falls back onto `pg-primary`.",
        recommendedAction:
          "Crash `pg-replica`, observe `pg-primary` queue/p95 spike, then recover `pg-replica`.",
        observationPrompt:
          "Because `pg-primary` only has 4 slots (~180 RPS raw ceiling at 22 ms), losing the replica pushes `pg-primary` straight to its saturation knee.",
      },
    ],
    experiments: [
      {
        id: "rep-exp-lag-stale-rate",
        title: "Replication Lag vs. Stale-Read Rate",
        hypothesis:
          "Raising replica lag from 40 ms to 400+ ms will multiply observed `staleReads` by roughly 10x over the same 50 settled requests while keeping query latency fast.",
        controlsToAdjust: [
          "RPS -> 180",
          "Compare Replica Lag -> 40 ms vs. 400+ ms",
        ],
        expectedObservation:
          "Response p95 stays fast on `pg-replica` regardless of lag, illustrating that replication lag causes *silent data staleness* rather than slow HTTP responses.",
        takeaway:
          "Never infer replica health from query latency alone—always alert on WAL replay lag in milliseconds and bytes.",
      },
      {
        id: "rep-exp-routing-strategy",
        title: "Routing Strategy: Weighted Offload vs. Round Robin",
        hypothesis:
          "Switching `lb-db` from `weighted_round_robin` (3:1 replica bias) to `round_robin` (1:1 split) at 320 RPS will overload the smaller 4-slot `pg-primary`.",
        controlsToAdjust: [
          "RPS -> 320",
          "Compare Routing Strategy -> weighted_round_robin vs. round_robin",
        ],
        expectedObservation:
          "Under `round_robin`, `pg-primary` receives 160 RPS (~88% of its 181 RPS ceiling), driving queueing and p95 latency higher than 3:1 weighted routing.",
        takeaway:
          "Weight read/write routers toward higher-capacity replicas while reserving `pg-primary` slots for writes and strict-consistency reads.",
      },
    ],
    challenge: {
      id: "rep-challenge-lag",
      title: "Scale Reads With Bounded Stale Reads",
      prompt:
        "Keep both `pg-primary` and `pg-replica` healthy and tune replication lag and routing so at least 30 requests settle with p95 latency <= 65 ms and Stale Reads <= 10.",
      hints: [
        "Use the Replica Lag control to bring `pg-replica` lag down below ~80 ms (default 240 ms causes ~24% stale reads).",
        "Keep `weighted_round_robin` or `least_connections` active and reset metrics after adjusting lag so prior stale reads clear.",
      ],
      successMessage:
        "Replica scaling mastered! Low-lag WAL streaming offloaded read traffic at p95 <= 65 ms while keeping stale reads <= 10.",
    },
    nodeExplanations: [
      {
        nodeId: "client-edge",
        label: "Read/Write Mix",
        role: "Issues application database requests at the configured RPS with a 1600 ms request timeout.",
        healthyBehavior:
          "Receives sub-65 ms p95 responses with minimal stale-read anomalies when replica lag is tightly bounded.",
        failureMode:
          "Sees stale UI state right after writes (broken read-your-own-writes) when lag spikes, or timeouts if `pg-primary` saturates.",
        tuningTip:
          "Tag user sessions with a short post-write primary-pinning cookie (`read_from_primary_until`) to guarantee read-your-own-writes.",
      },
      {
        nodeId: "lb-db",
        label: "Read/Write Router",
        role: "Distributes incoming query traffic across `pg-primary` (weight 1) and `pg-replica` (weight 3) using the active routing strategy.",
        healthyBehavior:
          "Directs the majority of read load to `pg-replica` while protecting `pg-primary` for writes and strongly consistent reads.",
        failureMode:
          "Equal `round_robin` at high RPS sends too much read load onto `pg-primary`, reducing headroom for writes.",
        tuningTip:
          "Route writes and critical reads (`SELECT ... FOR UPDATE`, auth/balance checks) strictly to `pg-primary`, and only lag-tolerant reads to replicas.",
      },
      {
        nodeId: "pg-primary",
        label: "Primary DB (R/W)",
        role: "Authoritative read-write node (4 slots, ~22 ms mean latency, 0 ms lag) that commits transactions and streams WAL to replicas.",
        healthyBehavior:
          "Maintains zero replication lag (authoritative latest state) and serves writes cleanly when replicas absorb read spikes.",
        failureMode:
          "Becomes a single write bottleneck or saturates on reads if `pg-replica` crashes and all traffic falls back to primary.",
        tuningTip:
          "Monitor primary CPU, WAL generation rate, and replication slot retention so runaway queries on replicas never stall primary vacuum.",
      },
      {
        nodeId: "pg-replica",
        label: "Read Replica",
        role: "Read-only standby (8 slots, ~14 ms mean latency) continuously replaying WAL from `pg-primary` with configurable `replicaLagMs`.",
        healthyBehavior:
          "Absorbs 75% of read volume rapidly with low lag (<50 ms) and minimal stale reads.",
        failureMode:
          "High replication lag (>200 ms) serves outdated rows silently; crashing the replica dumps full read load onto `pg-primary`.",
        tuningTip:
          "Fail fast or temporarily route lag-sensitive reads back to primary whenever replica lag exceeds your SLA threshold (e.g., >100 ms).",
      },
    ],
    quiz: [
      {
        id: "rep-q1",
        conceptTag: "write-scaling-myth",
        question:
          "Your application suffers from slow, CPU-saturated `INSERT` and `UPDATE` throughput on `pg-primary`. Will adding three asynchronous read replicas solve the write bottleneck?",
        options: [
          {
            id: "a",
            text: "No—writes still go only to `pg-primary`, and every replica must also replay the full WAL write stream; scaling writes requires vertical capacity, write batching, or horizontal sharding.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Yes—each read replica accepts 25% of incoming `INSERT` statements automatically.",
            whyWrong: "Single-leader read replicas are read-only; multi-leader writes introduce complex conflict resolution.",
          },
          {
            id: "c",
            text: "Yes—replicas double the speed of `WAL fsync` on `pg-primary`.",
            whyWrong: "Replicas stream from `pg-primary`; they never speed up primary disk `fsync`.",
          },
          {
            id: "d",
            text: "Yes—because read replicas convert SQL writes into NoSQL hash buckets.",
            whyWrong: "Replicas replay identical WAL records for the same relational schema.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Read replicas scale *read* QPS horizontally. The only write relief they provide is indirect: offloading `SELECT` CPU from `pg-primary` so more primary CPU remains available for writes.",
      },
      {
        id: "rep-q2",
        conceptTag: "read-your-own-writes",
        question:
          "A user updates their bio on `pg-primary`, gets redirected to their profile page, and sees their *old* bio served from `pg-replica` 150 ms later. What is the cleanest architectural fix?",
        options: [
          {
            id: "a",
            text: "Track the user's write timestamp or WAL LSN and route their own reads to `pg-primary` (or wait for replica LSN catch-up) for a short window after they write.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Switch the database isolation level on `pg-replica` to `READ UNCOMMITTED`.",
            whyWrong: "If the WAL record hasn't arrived at `pg-replica` yet, changing isolation level cannot read data the replica doesn't have.",
          },
          {
            id: "c",
            text: "Remove all B-Tree indexes from `pg-primary`.",
            whyWrong: "Removing indexes slows down both primary and replica queries.",
          },
          {
            id: "d",
            text: "Require all 10 million daily users to wait synchronously for every analytics replica worldwide.",
            whyWrong: "Global synchronous commit across all replicas ruins write latency and availability.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Read-your-own-writes consistency pins only the *writing user's* immediate subsequent reads to `pg-primary` (or an LSN-caught-up replica), keeping 99% of other traffic on fast replicas.",
      },
      {
        id: "rep-q3",
        conceptTag: "sync-vs-async",
        question:
          "What is the primary operational risk of configuring strict synchronous replication (`synchronous_commit = remote_apply`) across a single primary and a single read replica?",
        options: [
          {
            id: "a",
            text: "If the replica crashes or loses network connectivity, `pg-primary` blocks all write commits indefinitely until the replica returns (sacrificing write availability).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Stale reads on the replica increase to 100%.",
            whyWrong: "Synchronous `remote_apply` eliminates stale reads on that replica at the cost of latency and availability.",
          },
          {
            id: "c",
            text: "The replica stops accepting `SELECT` queries.",
            whyWrong: "A hot-standby synchronous replica still serves `SELECT` queries.",
          },
          {
            id: "d",
            text: "The database deletes the primary's WAL files immediately.",
            whyWrong: "Both primary and synchronous standby persist WAL safely.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Strict synchronous replication pairs strong consistency/zero RPO with a CAP availability trade-off: requiring an unreachable standby ACK stalls primary writes unless you have quorum (`ANY 1 (r1, r2)`).",
      },
      {
        id: "rep-q4",
        conceptTag: "replication-lag-causes",
        question:
          "Which sudden event commonly causes `replicaLagMs` to spike even when the network link between primary and replica is fast?",
        options: [
          {
            id: "a",
            text: "A huge bulk `UPDATE`/`DELETE` on `pg-primary` or a long-running analytical `SELECT` on `pg-replica` holding replay conflicts.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Adding a Covering B-Tree index for read queries on `pg-primary`.",
            whyWrong: "Covering indexes accelerate reads without causing sustained replay stalls once built.",
          },
          {
            id: "c",
            text: "Lowering DNS TTL from 300s to 60s.",
            whyWrong: "DNS TTL does not affect WAL stream replay.",
          },
          {
            id: "d",
            text: "Enabling PgBouncer transaction pooling on app servers.",
            whyWrong: "Connection pooling reduces DB overhead and does not induce WAL replay lag.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Single-threaded or heavily contending WAL apply on a replica lags behind parallel primary writes during bulk updates or vacuum/replay conflicts (`max_standby_streaming_delay`).",
      },
      {
        id: "rep-q5",
        conceptTag: "failover-risk",
        question:
          "In a 1-primary + 1-replica topology, `pg-replica` currently serves 75% of read traffic while `pg-primary` runs at 50% capacity. What happens if `pg-replica` crashes unexpectedly?",
        options: [
          {
            id: "a",
            text: "All read traffic shifts to `pg-primary`, pushing it past 100% capacity and causing cascading latency spikes or 503 drops unless capacity headroom or caches absorb the surge.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "The load balancer automatically promotes the crashed replica into a second primary.",
            whyWrong: "A crashed node cannot serve traffic or be promoted.",
          },
          {
            id: "c",
            text: "Primary latency automatically improves by 75%.",
            whyWrong: "Receiving 4x more read queries increases primary utilization and queueing.",
          },
          {
            id: "d",
            text: "Client requests wait silently inside the WAL until a new replica is provisioned.",
            whyWrong: "The WAL records storage mutations, not queued incoming HTTP/SQL queries.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Never rely on a single read replica with zero primary/cache headroom—provision at least N+1 replicas or pair with Redis caching so losing one replica doesn't crush the primary.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Amazon RDS / Aurora PostgreSQL Read Replicas",
        scenario:
          "E-commerce storefronts route catalog browsing and order-history reads to multiple replicas while checkout writes stay on the primary.",
        whyItFits:
          "Offloads 80–90% of read IOPS cleanly while isolating critical inventory and payment mutations on a single primary.",
      },
      {
        system: "GitHub / Shopify Read-Your-Own-Writes Proxy (`pg_lsn` / Trilogy)",
        scenario:
          "Users posting a comment or updating repo settings see their own mutation immediately despite asynchronous replication.",
        whyItFits:
          "Recording the primary's write timestamp/LSN in the user session lets subsequent reads verify replica freshness or pin briefly to the primary.",
      },
    ],
    tradeOffs: {
      pros: [
        "Scales read-heavy workloads horizontally without complex multi-primary write conflict resolution.",
        "Isolates heavy reporting/analytics reads from impacting OLTP primary query latency, and provides a warm standby for failover.",
      ],
      cons: [
        "Asynchronous replication introduces replication lag and stale reads (violating read-your-own-writes without session pinning).",
        "Does not scale write throughput and adds operational failover complexity (promoting a replica, fencing the old primary against split-brain).",
      ],
      useWhen:
        "Read QPS dominates writes (>70% reads) and most queries can tolerate tens of milliseconds of eventual consistency—or can pin recent writers to primary.",
      avoidWhen:
        "Write throughput itself exceeds single-primary capacity (use sharding/partitioning) or every read requires strict linearizability without primary routing capacity.",
    },
    assumptionsAndLimitations: {
      assumptions: [
        "DES model computes stale-read probability on `pg-replica` as `min(0.95, effectiveLagMs / 1000)` and models `pg-primary` with `0 ms` lag.",
        "Assumes read-only queries can be split by `lb-db` without modeling explicit write-vs-read SQL parser routing.",
      ],
      limitations: [
        "Does not simulate physical WAL byte backlog, `hot_standby_feedback` vacuum bloat, or automated primary promotion (Patroni/Raft failover).",
        "Does not model multi-region cross-continent RTTs where async replica lag sits at 70–200 ms physically.",
      ],
      disclaimer:
        "Simulated stale-read counts reflect stochastic lag probability in the DES model; real applications experience deterministic staleness strictly between write commit and replica WAL apply.",
    },
    glossaryTermIds: ["replica-lag", "wal", "horizontal-scaling"],
    references: [
      {
        id: "ref-pg-hot-standby",
        title: "PostgreSQL Documentation: Log-Shipping Standby Servers & Hot Standby",
        source: "PostgreSQL Global Development Group",
        url: "https://www.postgresql.org/docs/current/warm-standby.html",
        kind: "documentation",
        note: "Covers asynchronous/synchronous WAL streaming, hot standby read queries, and replication conflict mechanics.",
      },
      {
        id: "ref-ddia-ch5",
        title: "Designing Data-Intensive Applications — Chapter 5: Replication",
        source: "Martin Kleppmann, O'Reilly Media (2017)",
        kind: "book",
        note: "Deep analysis of single-leader replication lag, read-your-own-writes, monotonic reads, and synchronous vs. asynchronous trade-offs.",
      },
    ],
  },
];
