import {
  LEARNING_SCHEMA_VERSION,
  type LessonDefinition,
} from "@/content/schemas/lesson";

export const TRACK_10_LESSONS: ReadonlyArray<LessonDefinition> = [
  // =========================================================================
  // 73. Session Authentication
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t10-73-session-authentication",
    slug: "session-authentication",
    trackId: "track-10",
    trackSlug: "security-and-authentication",
    number: 73,
    order: 1,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 18,
    prerequisites: ["t1-05-http-request-lifecycle", "t1-06-https-and-tls"],
    tags: ["sessions", "cookies", "redis", "revocation", "security"],
    title: "Session Authentication",
    subtitle: "Opaque session identifiers, cookie security flags, shared stores, and instant revocation",
    summary:
      "Compare single-node in-memory sessions against a shared Redis session store across multiple API replicas, verify HttpOnly/SameSite cookie defenses, and test instant server-side session revocation.",
    learningObjectives: [
      "Explain why opaque server-side sessions reveal zero user attributes on the wire and allow instant server-side invalidation.",
      "Demonstrate how in-memory per-instance sessions fail under horizontal load balancing unless backed by a shared store (e.g., Redis) or sticky routing.",
      "Configure `HttpOnly`, `Secure`, `SameSite`, and login session-ID rotation to block XSS cookie theft and session fixation.",
    ],
    theorySections: [
      {
        id: "sess-stateful-architecture",
        heading: "Stateful Opaque Sessions & Horizontal Scaling",
        summary:
          "An opaque cookie maps to authoritative session state stored server-side—making logout and revocation immediate.",
        body: "In **Session Authentication**, after verifying credentials, the server generates a cryptographically random 128+ bit `sessionId`, saves `{ userId, role, issuedAt, expiresAt }` in a server-side store, and returns `Set-Cookie: sid=...; HttpOnly; Secure; SameSite=Lax`. The cookie carries **zero meaningful claims**—only an opaque lookup key. When scaling horizontally beyond one server (`api-1` + `api-2`), storing sessions in local process RAM breaks unless you add sticky LB sessions (which still lose logins on deploy/crash) or centralize sessions in an in-memory cluster like **Redis** or PostgreSQL.",
        keyPoints: [
          "Instant revocation: deleting or marking a session revoked in Redis blocks the attacker on the very next HTTP request.",
          "Always regenerate/rotate the session ID upon login or privilege elevation to defeat **Session Fixation**.",
          "Under load, session stores become a hot read dependency—keep session payloads tiny and cache/shard Redis safely.",
        ],
      },
      {
        id: "sess-cookie-flags",
        heading: "Cookie Security Flags & Browser Boundaries",
        summary:
          "Browser security depends on pairing HttpOnly, Secure, and SameSite cookie attributes cleanly.",
        body: "Browsers attach cookies automatically on matching origin requests, which brings both convenience and risk: **`HttpOnly`** blocks `document.cookie` JavaScript reads (mitigating casual XSS exfiltration, though XSS can still issue authenticated `fetch` calls from the page); **`Secure`** forbids plaintext HTTP transmission; **`SameSite=Lax`** (or `Strict`) blocks cross-site POST form submissions from attaching the session cookie, mitigating classic CSRF. Use stateful sessions for web apps behind a BFF/gateway where instant logout and small wire headers matter; avoid them when building decoupled cross-domain third-party APIs where shared store access isn't feasible.",
        keyPoints: [
          "Opaque cookies leak zero internal user IDs, roles, or email addresses to the browser.",
          "Stateful sessions require a fast network hop (e.g., <1 ms Redis lookup) on authenticated requests.",
          "Pair `SameSite=Lax` with explicit anti-CSRF tokens on state-changing routes for defense-in-depth.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "security_architecture",
      scenarioKey: "session-authentication",
      stepLabels: [
        "Compare Local RAM vs Shared Redis",
        "Login on api-1 (rotate session ID)",
        "Route request across api-2",
        "Revoke session instantaneously",
      ],
      challengeTargetSummary:
        "Switch to Shared Redis Store, login on api-1, verify api-2 accepts the session, then revoke it and confirm 401 rejection.",
      challengeValidationKey: "session-redis-revoke",
    },
    guidedSteps: [
      {
        id: "sess-step-1",
        title: "Observe Single-Node RAM Failure on api-2",
        instruction:
          "Select `Local api-1 RAM`, click `1. Login on api-1`, then click `2. Send Request -> api-2`.",
        recommendedAction: "Switch to `Local api-1 RAM`, Login, then Send Request -> api-2.",
        observationPrompt: "`api-2` rejects the valid session with 401 because `api-1`'s RAM is isolated.",
      },
      {
        id: "sess-step-2",
        title: "Enable Shared Redis Store Across Replicas",
        instruction:
          "Select `Shared Redis Store`, login on `api-1`, and send a request to `api-2`.",
        recommendedAction: "Click `Shared Redis Store`, `1. Login on api-1`, then `2. Send Request -> api-2`.",
        observationPrompt: "`api-2` reads Redis and accepts the request cleanly (`200`).",
      },
      {
        id: "sess-step-3",
        title: "Verify Instant Server-Side Revocation",
        instruction: "Click `3. Revoke Session & Re-test` to immediately invalidate the active session.",
        recommendedAction: "Click `3. Revoke Session & Re-test`.",
        observationPrompt: "The very next request fails (`401`) because revocation is authoritative server-side.",
      },
    ],
    experiments: [
      {
        id: "sess-exp-fixation",
        title: "Pre-Login Cookie Rotation Defeats Session Fixation",
        hypothesis:
          "Logging in replaces pre-login `sid-anon-0` with a freshly minted `sid-auth-1` so any pre-planted cookie cannot hijack the authenticated session.",
        controlsToAdjust: ["Reset", "Login on api-1", "Compare Pre-login ID vs Browser Cookie Jar"],
        expectedObservation:
          "Pre-login ID stays `sid-anon-0` while authenticated cookie becomes `sid-auth-1`.",
        takeaway:
          "Always call `session.regenerate()` when transitioning from anonymous to authenticated state.",
      },
      {
        id: "sess-exp-store-outage",
        title: "Trade-Off: Central Redis Dependency vs Horizontal Portability",
        hypothesis:
          "Moving sessions out of `api-1` RAM to Redis fixes multi-node routing at the cost of making Redis availability critical for authenticated routes.",
        controlsToAdjust: ["Compare Local api-1 RAM vs Shared Redis Store across api-2"],
        expectedObservation:
          "Shared store unifies `api-1` and `api-2`, requiring Redis HA (Sentinel/Cluster) in production.",
        takeaway:
          "Every stateful session architecture requires highly available session storage.",
      },
    ],
    failureScenarios: [
      {
        id: "sess-fail-sticky-restart",
        title: "Mass Logout During Rolling Deploy with Local-Memory Sessions",
        trigger: "API nodes store sessions in local process memory without Redis; autoscaling or rolling deploy replaces half the fleet.",
        impact: "Users routed to new pods abruptly lose authenticated sessions (`401`) mid-checkout.",
        mitigation: "Externalize session state to a replicated Redis cluster or encrypted/signed cookie store.",
      },
      {
        id: "sess-fail-fixation",
        title: "Session Fixation When Session ID Is Not Rotated on Login",
        trigger: "Attacker plants a known pre-login session ID in victim's browser and server upgrades that same ID upon login.",
        impact: "Attacker shares the victim's newly authenticated session without knowing their password.",
        mitigation: "Always issue a brand-new high-entropy session ID on login, MFA, or role change.",
      },
    ],
    challenge: {
      id: "sess-challenge",
      title: "Prove Shared Session Routing & Instant Revocation",
      prompt:
        "Use `Shared Redis Store` to log in on `api-1`, succeed on `api-2`, and then revoke the session so subsequent requests fail immediately.",
      hints: [
        "Click `Shared Redis Store` -> `1. Login on api-1` -> `2. Send Request -> api-2` -> `3. Revoke Session & Re-test`.",
      ],
      successMessage:
        "Session architecture verified! Multi-replica routing and instant revocation succeeded cleanly.",
    },
    nodeExplanations: [
      {
        nodeId: "browser",
        label: "Browser Cookie Jar",
        role: "Stores opaque `sid` cookie protected by `HttpOnly`, `Secure`, and `SameSite=Lax`.",
        healthyBehavior: "Automatically sends `sid` on same-site HTTPS requests without exposing it to JavaScript.",
        failureMode: "Missing `HttpOnly` exposes `sid` to XSS scripts; missing `SameSite` widens CSRF surface.",
        tuningTip: "Prefix sensitive cookies with `__Host-` to lock `Secure`, `Path=/`, and prevent subdomain cookie injection.",
      },
      {
        nodeId: "session-store",
        label: "Shared Session Store (Redis)",
        role: "Central low-latency lookup table mapping opaque `sid` keys to user identity and revocation state.",
        healthyBehavior: "Answers `GET sid` in <1 ms across all API replicas (`api-1`, `api-2`).",
        failureMode: "Single-node RAM store fails across replicas; un-replicated Redis becomes a single point of failure.",
        tuningTip: "Use TTL sliding expiration and store an index of `userId -> sessionIds` to support 'Logout All Devices'.",
      },
    ],
    quiz: [
      {
        id: "sess-q1",
        conceptTag: "revocation",
        question: "What is a major operational advantage of stateful server-side sessions over pure stateless JWTs?",
        options: [
          {
            id: "a",
            text: "Compromised sessions or logged-out users can be revoked instantaneously on the server store before natural expiry.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Stateful sessions require zero network or memory lookups on the server.",
            whyWrong: "Stateful sessions DO require a session store lookup per request.",
          },
          {
            id: "c",
            text: "Cookies work automatically across unrelated third-party mobile SDKs without HTTPS.",
            whyWrong: "Cookies are primarily browser primitives and require HTTPS (`Secure`).",
          },
          {
            id: "d",
            text: "Sessions store passwords in plaintext inside browser localStorage.",
            whyWrong: "Never store passwords in browser storage; cookies hold opaque IDs.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Because the server owns the session record, deleting it in Redis immediately invalidates every future request carrying that cookie.",
      },
      {
        id: "sess-q2",
        conceptTag: "httponly",
        question: "What does setting the `HttpOnly` flag on a session cookie protect against?",
        options: [
          {
            id: "a",
            text: "Reading the raw session cookie value via `document.cookie` from JavaScript (reducing XSS token theft).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Sending the cookie over unencrypted HTTP networks.",
            whyWrong: "That is the `Secure` flag, not `HttpOnly`.",
          },
          {
            id: "c",
            text: "All Cross-Site Request Forgery (CSRF) attacks automatically.",
            whyWrong: "Browsers still attach `HttpOnly` cookies on cross-site requests unless `SameSite` / CSRF tokens block them.",
          },
          {
            id: "d",
            text: "SQL injection in backend database queries.",
            whyWrong: "Parameterized queries prevent SQL injection, not cookie flags.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "`HttpOnly` hides the cookie from JavaScript (`document.cookie`), though XSS can still make same-origin authenticated requests on the user's behalf.",
      },
      {
        id: "sess-q3",
        conceptTag: "fixation",
        question: "How do servers prevent Session Fixation vulnerabilities during user login?",
        options: [
          {
            id: "a",
            text: "Generate a brand-new random session ID and invalidate the pre-login anonymous session ID immediately upon authentication.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Reuse the client's existing anonymous cookie ID forever.",
            whyWrong: "Reusing the pre-login ID is the exact root cause of session fixation.",
          },
          {
            id: "c",
            text: "Use sequential integers (`1, 2, 3`) for session IDs.",
            whyWrong: "Predictable sequential IDs allow trivial session enumeration/hijacking.",
          },
          {
            id: "d",
            text: "Put the session ID inside URL query strings (`?sid=...`).",
            whyWrong: "URL parameters leak in browser history, server logs, and `Referer` headers.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Regenerating the session identifier breaks any pre-login identifier an attacker may have planted.",
      },
      {
        id: "sess-q4",
        conceptTag: "scaling",
        question: "Why does storing sessions in `api-1`'s local process memory break behind a Round-Robin load balancer?",
        options: [
          {
            id: "a",
            text: "Subsequent requests routed to `api-2` do not find the session in `api-2`'s local RAM and return `401 Unauthorized`.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Round-Robin strips all `Cookie` headers from HTTP requests.",
            whyWrong: "Load balancers forward headers; the issue is unshared state across pods.",
          },
          {
            id: "c",
            text: "Cookies expire after 1 millisecond on `api-2`.",
            whyWrong: "Expiry is unchanged; the session record simply isn't there.",
          },
          {
            id: "d",
            text: "TLS prevents `api-2` from reading cookies.",
            whyWrong: "TLS terminates cleanly; `api-2` just lacks the in-memory map entry.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Externalizing sessions to Redis (or another shared store) keeps API containers stateless and horizontally scalable.",
      },
      {
        id: "sess-q5",
        conceptTag: "entropy",
        question: "Why must opaque session IDs have at least 128 bits of cryptographic randomness (CSPRNG)?",
        options: [
          {
            id: "a",
            text: "To make brute-force guessing across all active sessions computationally infeasible.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "So browsers can decrypt the user's password inside the cookie.",
            whyWrong: "Opaque IDs contain no encrypted user claims.",
          },
          {
            id: "c",
            text: "Because HTTP headers require every value to be exactly 128 bytes.",
            whyWrong: "128 bits = 16 bytes (~22–32 encoded characters); HTTP has no 128-byte mandate.",
          },
          {
            id: "d",
            text: "To disable Redis TTL expiration.",
            whyWrong: "Randomness prevents guessing; TTL bounds lifetime.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "OWASP recommends at least 64 bits of entropy (128-bit CSPRNG IDs standard) so active session guessing fails.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Backend-for-Frontend (BFF) Web Apps (Next.js / Rails / Django)",
        scenario:
          "Stores OAuth tokens or user identity in an encrypted/Redis-backed server session referenced only by an `__Host-session` HttpOnly cookie.",
        whyItFits:
          "Keeps sensitive credentials out of browser JavaScript/localStorage and supports instant session kill switches.",
      },
      {
        system: "Enterprise Admin Consoles & Banking Portals",
        scenario:
          "Needs immediate forced logout across active browsers when an employee leaves or suspicious IP activity occurs.",
        whyItFits:
          "Authoritative central session stores enforce zero-delay revocation.",
      },
    ],
    tradeOffs: {
      pros: [
        "Immediate server-side revocation (`logout`, security kills) and tiny opaque cookies exposing zero claims.",
        "Naturally protects tokens from browser JS theft when `HttpOnly` + `Secure` + `SameSite` are configured.",
      ],
      cons: [
        "Every authenticated API call incurs a state-store lookup (e.g., Redis) unless mitigated carefully.",
        "Cross-origin / mobile / third-party M2M integrations are less ergonomic with browser cookies than Bearer tokens.",
      ],
      useWhen:
        "Serving first-party web applications where immediate revocation, small cookies, and BFF isolation matter.",
      avoidWhen:
        "Decoupled third-party microservices or machine-to-machine APIs cannot share a central session store or operate outside browser cookie contexts.",
    },
    commonMisconceptions: [
      {
        misconception: "Stateful sessions don't scale horizontally.",
        reality: "With a sharded/replicated Redis session store, stateful sessions scale to millions of RPS while keeping API servers completely stateless.",
      },
      {
        misconception: "`HttpOnly` alone stops all XSS damage.",
        reality: "`HttpOnly` stops `document.cookie` theft, but an XSS payload running on your origin can still invoke authenticated API endpoints directly via `fetch()`.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Self-contained in-memory simulation modeling 2 API nodes (`api-1`, `api-2`) and a toggleable local vs shared Redis store.",
        "Cookie flags (`HttpOnly`, `SameSite`) are represented as metadata properties rather than full browser DOM execution.",
      ],
      limitations: [
        "Does not model Redis cluster failover latency, sliding TTL renewal races, or multi-region session replication lag.",
        "Zero real HTTP cookies or network packets are transmitted.",
      ],
      disclaimer:
        "Educational security sandbox; always follow OWASP Session Management guidelines and use framework-vetted CSPRNG session libraries.",
    },
    keyTakeaways: [
      "Opaque session cookies hold zero claims and rely on server-side state (e.g., Redis) for multi-instance scale and instant revocation.",
      "Pair `HttpOnly`, `Secure`, `SameSite=Lax/Strict`, and login ID regeneration to block cookie theft, sniffing, CSRF, and fixation.",
      "In interviews, highlight the BFF pattern: opaque HttpOnly cookie to browser, tokens/state held securely server-side.",
    ],
    glossaryTermIds: ["session-cookie", "idempotency"],
    references: [
      {
        id: "ref-owasp-session",
        title: "OWASP Session Management Cheat Sheet",
        source: "OWASP Foundation",
        url: "https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html",
        kind: "documentation",
        note: "Authoritative guidance on session ID entropy, cookie flags, regeneration on login, and revocation.",
      },
      {
        id: "ref-rfc6265",
        title: "RFC 6265: HTTP State Management Mechanism",
        source: "IETF",
        url: "https://www.rfc-editor.org/rfc/rfc6265",
        kind: "rfc",
        note: "Standard specification for HTTP `Set-Cookie` / `Cookie` semantics, `Secure`, and `HttpOnly`.",
      },
    ],
  },

  // =========================================================================
  // 74. JWT Authentication
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t10-74-jwt-authentication",
    slug: "jwt-authentication",
    trackId: "track-10",
    trackSlug: "security-and-authentication",
    number: 74,
    order: 2,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 20,
    prerequisites: ["t10-73-session-authentication"],
    tags: ["jwt", "jws", "claims", "signature", "stateless"],
    title: "JWT Authentication",
    subtitle: "Signed claims vs encryption, signature verification, exp/iss/aud checks, and revocation limits",
    summary:
      "Inspect a live JWT's base64url cleartext payload, tamper with claims, test `alg:none` and audience-mismatch attacks, and experience why stateless JWTs cannot be instantly revoked without extra state.",
    learningObjectives: [
      "Explain why a standard signed JWT (JWS) provides integrity and authenticity—NOT encryption/confidentiality or automatic authorization.",
      "Verify required validation checks: cryptographic signature + explicit algorithm allowlist, `exp`, `iss` (issuer), and `aud` (audience).",
      "Analyze the stateless revocation limitation and how short TTLs or denylists mitigate compromised JWTs.",
    ],
    theorySections: [
      {
        id: "jwt-anatomy-and-myths",
        heading: "JWS Anatomy: Signed Cleartext, Not Encryption or Authorization",
        summary:
          "Anyone holding a standard JWT (JWS) can base64url-decode its header and payload without any key.",
        body: "A **JSON Web Token** in JWS form consists of three dot-separated Base64URL segments: `header.payload.signature`. Crucially, **Base64URL is encoding, NOT encryption** (`JWE` is a separate encrypted format rarely needed for routine API auth). Never put passwords, PII secrets, or internal secret keys inside JWT claims. Furthermore, a valid JWT proves **authentication** (who signed which claims)—it is **NOT automatic authorization**! Your resource server must still check scopes/roles/resource ownership before mutating data.",
        keyPoints: [
          "JWS (`header.payload.signature`) guarantees tamper-evidence via HMAC (`HS256`) or asymmetric (`RS256`/`ES256`/`EdDSA`) signatures.",
          "Never trust `header.alg` blindly: enforce an explicit server-side algorithm allowlist so attackers cannot downgrade to `alg: none` or confuse `RS256` public keys as `HS256` secrets.",
          "Payload size bloats every HTTP request header—keep JWT claims minimal.",
        ],
      },
      {
        id: "jwt-claims-and-revocation",
        heading: "Validating `exp`, `iss`, `aud` & The Stateless Revocation Trade-Off",
        summary:
          "Verifying a signature alone is insecure without issuer/audience pinning and expiration checks.",
        body: "Signature verification proves *some* token from *some* trusted key is intact, but does not tell you *who* it was meant for or *when* it expired. Always validate: **`exp`** (expiration timestamp), **`nbf`** (not-before), **`iss`** (trusted issuer URL), and **`aud`** (intended resource audience—stopping confused-deputy replay of a Billing token against an Admin API). Finally, pure stateless JWTs carry an unavoidable trade-off: once signed, an unexpired JWT remains valid everywhere until `exp` passes—even if an admin clicks 'Logout Everywhere'—unless you either keep `exp` very short (e.g., 5 min) or re-introduce a stateful Redis revocation denylist.",
        keyPoints: [
          "Validating `aud` prevents tokens minted for one microservice from being replayed against another.",
          "Stateless verification shines across decoupled microservices using asymmetric public keys (JWKS), at the cost of non-instant revocation.",
          "Avoid 30-day stateless JWTs; pair short-lived JWTs with revocable Refresh Tokens (Lesson 75).",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "security_architecture",
      scenarioKey: "jwt-authentication",
      stepLabels: [
        "Inspect cleartext Base64URL claims",
        "Tamper role=admin & test alg:none",
        "Swap aud / advance clock past exp",
        "Test stateless revocation gap",
      ],
      challengeTargetSummary:
        "Catch both a signature/`alg:none` failure AND a claims failure (`aud` mismatch or `exp` expiry) via Verify on API.",
      challengeValidationKey: "jwt-validation-checks",
    },
    guidedSteps: [
      {
        id: "jwt-step-1",
        title: "Verify Cleartext Payload Decoding",
        instruction:
          "Inspect the `Decoded Claims` box showing `sub`, `role`, `iss`, `aud`, and `exp` readable without any secret key.",
        recommendedAction: "Click `Verify on API` once on the baseline token to see a valid `200` check.",
        observationPrompt:
          "The signature proves integrity, while the payload itself is plain JSON once Base64URL-decoded.",
      },
      {
        id: "jwt-step-2",
        title: "Catch Tampered Claims and `alg:none` Attacks",
        instruction:
          "Click `Tamper Payload (role=admin)` and `Verify on API`; then Reset, toggle `alg: none`, and `Verify on API`.",
        recommendedAction: "Tamper payload and verify rejection; test `alg:none` and verify rejection.",
        observationPrompt:
          "Signature verification rejects tampered `role=admin`, and the explicit algorithm allowlist blocks `alg:none`.",
      },
      {
        id: "jwt-step-3",
        title: "Catch Claims Failures (`aud`, `exp`) & Observe Revocation Gap",
        instruction:
          "Reset Token, click `Swap aud Claim` -> `Verify on API` (and test `+350s` expiry + `Simulate Logout Notice`).",
        recommendedAction: "Swap `aud` and verify `403`; reset and test `+350s` expiry + Logout Notice.",
        observationPrompt:
          "Notice that `Simulate Logout Notice` alone still leaves a valid unexpired stateless JWT accepted (`200`) until `exp`!",
      },
    ],
    experiments: [
      {
        id: "jwt-exp-logout-gap",
        title: "Stateless Logout Gap Before `exp`",
        hypothesis:
          "Clicking `Simulate Logout Notice` without adding a server-side denylist leaves the unexpired JWT accepted by `Verify on API`.",
        controlsToAdjust: ["Reset Token", "Simulate Logout Notice", "Verify on API"],
        expectedObservation:
          "API returns `ACCEPTED (200)` with a warning because pure stateless verification checks only crypto + claims.",
        takeaway:
          "Keep access JWT lifetimes short (minutes, not weeks) or maintain a `jti` denylist when instant revocation is required.",
      },
      {
        id: "jwt-exp-audience",
        title: "Confused-Deputy Prevention via `aud` Validation",
        hypothesis:
          "A validly signed JWT carrying `aud: billing.other.dev` passes signature validation yet fails `Verify on API` expecting `api.systemverse.dev`.",
        controlsToAdjust: ["Reset Token", "Swap aud Claim", "Verify on API"],
        expectedObservation:
          "API returns `403` audience mismatch even though `signatureVerified` is `true`.",
        takeaway:
          "Cryptographic signature validity never replaces explicit `iss` and `aud` claim checks.",
      },
    ],
    failureScenarios: [
      {
        id: "jwt-fail-alg-confusion",
        title: "Algorithm Confusion (`alg: none` or `RS256 -> HS256`)",
        trigger: "Server reads `alg` header directly from untrusted JWT input without pinning expected algorithms.",
        impact: "Attacker forges arbitrary `role=admin` JWTs signed with empty signature or public PEM key as HMAC secret.",
        mitigation: "Pin expected algorithms server-side (e.g., `algorithms: ['ES256']`) and reject `alg: none` unconditionally.",
      },
      {
        id: "jwt-fail-missing-aud",
        title: "Cross-Service Token Replay (Missing `aud` Check)",
        trigger: "Service B verifies Auth Server's signature and `exp`, but omits checking `aud`.",
        impact: "A low-privilege token intended for Service A is accepted by Service B.",
        mitigation: "Validate `iss`, `aud`, `exp`, and `nbf` strictly on every resource server per RFC 8725.",
      },
    ],
    challenge: {
      id: "jwt-challenge",
      title: "Enforce Full JWT Signature & Claims Verification",
      prompt:
        "Verify that the API catches BOTH a signature/`alg:none` failure AND a claims validation failure (`aud` mismatch or `exp` expiration).",
      hints: [
        "1) Click `Tamper Payload (role=admin)` -> `Verify on API`.",
        "2) Click `Reset Token` -> `Swap aud Claim` (or `Advance Clock +350s`) -> `Verify on API`.",
      ],
      successMessage:
        "JWT validation verified! Both cryptographic integrity and claims enforcement (`exp`/`iss`/`aud`) passed.",
    },
    nodeExplanations: [
      {
        nodeId: "jwt-token",
        label: "Signed JWS Token",
        role: "Carries Base64URL Header + Claims Payload + Signature.",
        healthyBehavior: "Verified statelessly using trusted public key/HMAC secret with pinned algorithm.",
        failureMode: "Treated as secret/encrypted or accepted without checking `alg`, `exp`, `iss`, or `aud`.",
        tuningTip: "Use asymmetric `ES256`/`EdDSA` with JWKS rotation for multi-service architectures so resource APIs never hold signing secrets.",
      },
      {
        nodeId: "resource-api",
        label: "Stateless Resource API Verifier",
        role: "Validates signature, allowed algorithms, `exp`, `iss`, and `aud`, then checks authorization policy.",
        healthyBehavior: "Rejects tampered, expired, or mis-targeted tokens before running business logic.",
        failureMode: "Cannot reject a leaked unexpired token immediately after logout without a `jti` denylist.",
        tuningTip: "Keep access JWT TTL short (5–15 minutes) and revoke via Refresh Token stores.",
      },
    ],
    quiz: [
      {
        id: "jwt-q1",
        conceptTag: "not-encrypted",
        question: "If you put `'ssn': '123-45-6789'` inside a standard signed JWT (`HS256` / `RS256` JWS), who can read it?",
        options: [
          {
            id: "a",
            text: "Anyone who sees the token—because JWS payloads are Base64URL-encoded cleartext, NOT encrypted.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Only holders of the `HS256` signing secret.",
            whyWrong: "Signing secrets verify integrity, not confidentiality; JWS payloads are unencrypted.",
          },
          {
            id: "c",
            text: "Only the server's PostgreSQL database.",
            whyWrong: "Any client, proxy, or log storing the token can decode Base64URL trivially.",
          },
          {
            id: "d",
            text: "No one, because Base64URL is AES-256 encryption.",
            whyWrong: "Base64URL is reversible encoding, not encryption.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "JWS provides tamper detection (integrity + authenticity), never confidentiality; use JWE or omit sensitive fields entirely.",
      },
      {
        id: "jwt-q2",
        conceptTag: "not-auto-authz",
        question: "Does verifying a valid JWT signature automatically authorize a user to delete another tenant's invoice?",
        options: [
          {
            id: "a",
            text: "No—JWT verification proves authentication/claims integrity; your API must still evaluate authorization rules (RBAC/ABAC/ownership).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Yes—any signed JWT grants global admin access.",
            whyWrong: "Authentication proves *who*; authorization decides *what they may do*.",
          },
          {
            id: "c",
            text: "Yes—if `alg` is set to `none`.",
            whyWrong: "`alg:none` disables signatures altogether and is an attack vector.",
          },
          {
            id: "d",
            text: "Only when `exp` is greater than 10 years.",
            whyWrong: "Long lifetimes worsen risk and have nothing to do with authorization logic.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Never conflate a valid `Authentication` token with permission to perform every API action.",
      },
      {
        id: "jwt-q3",
        conceptTag: "claims-validation",
        question: "Why must a Resource Server validate both `iss` and `aud` in addition to verifying the cryptographic signature?",
        options: [
          {
            id: "a",
            text: "To confirm the token came from the expected Identity Provider (`iss`) and was explicitly intended for this API (`aud`), stopping cross-service replay.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "To compress HTTP headers via gzip.",
            whyWrong: "`iss` and `aud` are security claims, not compression settings.",
          },
          {
            id: "c",
            text: "To force Redis to replicate asynchronously.",
            whyWrong: "JWT claim verification is independent of Redis replication.",
          },
          {
            id: "d",
            text: "To avoid validating `exp`.",
            whyWrong: "`exp` must ALWAYS be validated as well.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "RFC 8725 mandates validating `iss`, `aud`, `exp`, and pinned algorithms to block confused-deputy and cross-issuer token substitution.",
      },
      {
        id: "jwt-q4",
        conceptTag: "revocation-limitation",
        question: "What happens if an attacker steals a 24-hour stateless JWT and the user clicks 'Log out' on the web app?",
        options: [
          {
            id: "a",
            text: "Unless the server checks a stateful denylist/epoch or the token expires, the stolen JWT remains valid for up to 24 hours.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Deleting the cookie from the victim's browser cryptographically invalidates the copy on the attacker's laptop.",
            whyWrong: "Clearing local storage/cookies only removes the victim's copy, not an already-copied bearer token.",
          },
          {
            id: "c",
            text: "The JWT signature immediately mutates across the internet.",
            whyWrong: "Stateless tokens are immutable strings.",
          },
          {
            id: "d",
            text: "All other users' tokens also become invalid.",
            whyWrong: "Only rotating the global signing key invalidates *everyone*; pure stateless logout does nothing to copied tokens.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "This revocation gap is why access JWTs stay short-lived (e.g., 5–15 min) while revocable refresh tokens handle long sessions.",
      },
      {
        id: "jwt-q5",
        conceptTag: "alg-allowlist",
        question: "How do production JWT libraries prevent `alg: none` and RSA-to-HMAC key confusion attacks?",
        options: [
          {
            id: "a",
            text: "By requiring the server to specify an explicit allowlist of expected signing algorithms (ignoring untrusted header claims) and validating key types.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "By trusting whatever `alg` field the client submits in the JWT header.",
            whyWrong: "Blindly trusting `header.alg` is the exact vulnerability.",
          },
          {
            id: "c",
            text: "By disabling signature verification for admin users.",
            whyWrong: "Admin tokens need the strictest verification.",
          },
          {
            id: "d",
            text: "By storing the private key inside the JWT payload.",
            whyWrong: "Never expose private signing keys in tokens.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "RFC 8725 explicitly requires pinning allowed verification algorithms per key.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Microservice Internal Mesh & OIDC ID Tokens",
        scenario:
          "Auth service signs short-lived `ES256` JWTs; dozens of downstream microservices verify tokens locally via cached JWKS public keys.",
        whyItFits:
          "Eliminates central auth-DB round-trips on every internal hop while exposing clean `sub`/`iss`/`aud` claims.",
      },
      {
        system: "Short-Lived API Access Tokens + Gateway Validation",
        scenario:
          "API Gateway verifies JWT signature, `exp`, `iss`, and `aud` at the edge before forwarding verified identity headers downstream.",
        whyItFits:
          "Centralizes cryptographic verification and bounds stolen-token exposure to a few minutes.",
      },
    ],
    tradeOffs: {
      pros: [
        "Stateless local verification via public keys (JWKS) scales cleanly across distributed microservices without hitting a central DB.",
        "Standardized interoperable format (`RFC 7519`) across languages, gateways, and OIDC providers.",
      ],
      cons: [
        "Cannot be instantaneously revoked purely statelessly before `exp` without re-introducing a `jti` denylist or token version check.",
        "Larger wire overhead than opaque cookies, and misconfiguration (`alg:none`, missing `aud`, sensitive payload data) creates severe security bugs.",
      ],
      useWhen:
        "Issuing short-lived assertions (5–15 min) across decoupled services or OIDC federation where stateless verification adds real value.",
      avoidWhen:
        "Browser-only monoliths needing instant revocation and tiny cookies—opaque HttpOnly Redis sessions are simpler and safer.",
    },
    commonMisconceptions: [
      {
        misconception: "JWTs encrypt their payload so users can't see or decode what's inside.",
        reality: "Standard JWS tokens are just Base64URL-encoded JSON—anyone can decode them instantly without any key.",
      },
      {
        misconception: "Using JWTs means you don't need authorization checks or `aud`/`iss` validation.",
        reality: "JWTs only assert identity/claims; your API must still verify `iss`, `aud`, `exp`, pinned `alg`, AND authorization permissions.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Uses a deterministic in-memory FNV-1a signature tag (`simsig_...`) purely to illustrate tamper detection—never real cryptography.",
        "Models a single fixed clock and single expected `iss`/`aud` verifier.",
      ],
      limitations: [
        "Does not perform real HMAC-SHA256 / RSA / ECDSA cryptographic signing, JWKS key rotation (`kid`), or `nbf`/`jti` clock-skew leeway.",
        "Never use educational hash stubs in real security code; use audited WebCrypto / `jose` libraries.",
      ],
      disclaimer:
        "Educational JWT simulation only; production systems must use real `jose`/OIDC libraries with RFC 8725 verification rules.",
    },
    keyTakeaways: [
      "Standard JWTs (JWS) are Base64URL cleartext—signed for integrity, NOT encrypted, and NOT automatic authorization.",
      "Always validate pinned algorithms (reject `alg:none`), signature, `exp`, `iss`, and `aud`.",
      "Stateless JWTs cannot be revoked instantly before `exp` without external state, so keep access TTLs short.",
    ],
    glossaryTermIds: ["jwt", "session-cookie"],
    references: [
      {
        id: "ref-rfc7519",
        title: "RFC 7519: JSON Web Token (JWT)",
        source: "IETF",
        url: "https://www.rfc-editor.org/rfc/rfc7519",
        kind: "rfc",
        note: "Defines JWT structure, registered claims (`iss`, `sub`, `aud`, `exp`, `nbf`, `iat`, `jti`), and JWS/JWE distinction.",
      },
      {
        id: "ref-rfc8725",
        title: "RFC 8725: JSON Web Token Best Current Practices",
        source: "IETF",
        url: "https://www.rfc-editor.org/rfc/rfc8725",
        kind: "rfc",
        note: "Mandates explicit algorithm validation, `aud`/`iss` checks, and mitigation of `alg:none` and key-confusion flaws.",
      },
    ],
  },

  // =========================================================================
  // 75. Access and Refresh Tokens
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t10-75-access-and-refresh-tokens",
    slug: "access-and-refresh-tokens",
    trackId: "track-10",
    trackSlug: "security-and-authentication",
    number: 75,
    order: 3,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 18,
    prerequisites: ["t10-74-jwt-authentication"],
    tags: ["access-token", "refresh-token", "rotation", "reuse-detection", "revocation"],
    title: "Access and Refresh Tokens",
    subtitle: "Short-lived bearer credentials, refresh token rotation, and reuse-detection family revocation",
    summary:
      "Simulate short-lived access tokens paired with stateful refresh tokens, inject refresh-token theft, and watch Refresh Token Rotation with reuse detection revoke the entire compromised token family.",
    learningObjectives: [
      "Distinguish short-lived Access Tokens (stateless API authorization) from long-lived Refresh Tokens (stateful re-minting credentials).",
      "Demonstrate how Refresh Token Rotation issues single-use refresh tokens and catches theft via reuse detection.",
      "Explain the remaining revocation boundary: revoking a refresh family blocks future minting, while an already-issued access token survives briefly until `exp`.",
    ],
    theorySections: [
      {
        id: "art-two-token-split",
        heading: "Why Split Credentials into Access Tokens and Refresh Tokens?",
        summary:
          "Splitting short stateless API access from long revocable session continuity balances scale and security.",
        body: "Users dislike logging in every 5 minutes, yet issuing 30-day stateless JWTs leaves leaked tokens usable for a month. Splitting into two tokens solves both: (1) **Access Token** (short TTL, e.g., `5–15 min`, simulated as `60s` here) is sent on every API request and verified fast without central DB queries; (2) **Refresh Token** (long TTL, e.g., `7–30 days`) is sent *only* to the Auth Server's `/token` endpoint and tracked in server storage, enabling logout and anomaly revocation.",
        keyPoints: [
          "Access tokens go to Resource APIs (`Authorization: Bearer ...`); Refresh tokens go ONLY to the Authorization Server.",
          "Short access TTL shrinks the blast radius if an access token leaks in proxy logs or browser memory.",
          "Revoking a refresh token in the auth database stops silent session renewal immediately.",
        ],
      },
      {
        id: "art-rotation-reuse",
        heading: "Refresh Token Rotation, Reuse Detection & Revocation Limits",
        summary:
          "Rotating single-use refresh tokens turns silent token theft into a loud detectable event.",
        body: "With **static (non-rotating) refresh tokens**, an attacker who steals `rt-1` can silently mint new access tokens alongside the legitimate user for weeks. **Refresh Token Rotation** solves this: every `/token` call invalidates `rt-1` (marking it `USED`) and issues `rt-2` in the same **token family** (`fam-1`). If the attacker replays spent `rt-1` after the user rotated to `rt-2` (or vice versa), the Auth Server detects **token reuse** and immediately **revokes the entire `fam-1` family**, forcing re-login. Limitation: remember that revoking `fam-1` stops *new* access tokens, while an already-minted stateless `at-2` stays valid until its short `exp` unless checked against a denylist!",
        keyPoints: [
          "Rotation + reuse detection catches token theft even if both attacker and victim hold a copy.",
          "Grace windows (a few seconds) are sometimes added in mobile/multi-tab apps to avoid false-positive family revocations from concurrent refresh races.",
          "Never store refresh tokens in insecure `localStorage` in browsers—prefer `HttpOnly; Secure; SameSite=Strict` cookies or a BFF.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "security_architecture",
      scenarioKey: "access-refresh-tokens",
      stepLabels: [
        "Observe short Access Token expiry",
        "Steal active Refresh Token",
        "Rotate Refresh Token on client",
        "Trigger Reuse Detection family kill",
      ],
      challengeTargetSummary:
        "With Rotation ON, simulate theft -> legitimate client refresh -> attacker replay of spent token to revoke family fam-1.",
      challengeValidationKey: "refresh-rotation-reuse",
    },
    guidedSteps: [
      {
        id: "art-step-1",
        title: "Verify Short Access Token Expiration",
        instruction:
          "Click `Expire Access (+65s) & Call API` to watch `at-1` expire after its 60s TTL.",
        recommendedAction: "Click `Expire Access (+65s) & Call API`.",
        observationPrompt: "The Resource API rejects `at-1`, prompting the client to use its refresh token.",
      },
      {
        id: "art-step-2",
        title: "Simulate Refresh Token Theft & Client Rotation",
        instruction:
          "Ensure `Rotation: ON`, click `1. Steal Current Refresh Token`, then click `2. Legitimate Client Refresh`.",
        recommendedAction: "Click `1. Steal Current Refresh Token`, then `2. Legitimate Client Refresh`.",
        observationPrompt:
          "`rt-1` turns `USED`, client receives `rt-2` + `at-2`, and the attacker still holds spent `rt-1`.",
      },
      {
        id: "art-step-3",
        title: "Catch Attacker Replay via Reuse Detection",
        instruction: "Click `3. Attacker Replays Stolen rt-1` and inspect the token family status.",
        recommendedAction: "Click `3. Attacker Replays Stolen rt-1`.",
        observationPrompt:
          "The Auth Server flags `REUSE DETECTED` and flips the entire `fam-1` family (`rt-1` and `rt-2`) to `REVOKED`.",
      },
    ],
    experiments: [
      {
        id: "art-exp-rotation-off",
        title: "Silent Attacker Persistence When Rotation Is OFF",
        hypothesis:
          "Repeating theft + refresh with `Rotation: OFF` lets the attacker reuse `rt-1` indefinitely without detection.",
        controlsToAdjust: ["Reset", "Toggle Rotation: OFF", "1. Steal", "2. Client Refresh", "3. Attacker Replays"],
        expectedObservation:
          "Attacker successfully mints fresh access tokens alongside the victim with zero warnings.",
        takeaway:
          "Public SPAs and native apps should always enable Refresh Token Rotation (OAuth 2.1 requirement).",
      },
      {
        id: "art-exp-concurrent-race",
        title: "Why Multi-Tab Browser Apps Need Refresh Serialization",
        hypothesis:
          "If two browser tabs both send `rt-2` simultaneously when `at-2` expires, strict zero-grace reuse detection can mistake the second tab for an attacker.",
        controlsToAdjust: ["Inspect Refresh Family states in Rotation: ON"],
        expectedObservation:
          "Any second presentation of a `USED` token immediately revokes `fam-1`.",
        takeaway:
          "Coordinate client refreshes with a Web Locks / BroadcastChannel mutex—or handle tokens inside a BFF.",
      },
    ],
    failureScenarios: [
      {
        id: "art-fail-static-rt-leak",
        title: "Long-Lived Static Refresh Token Exfiltration",
        trigger: "XSS or device theft copies a non-rotating 30-day refresh token.",
        impact: "Attacker maintains silent persistent access until manual password reset or expiry.",
        mitigation: "Enable Refresh Token Rotation with reuse detection, bind confidential clients with secrets/mTLS, and store browser tokens in HttpOnly BFF sessions.",
      },
      {
        id: "art-fail-tab-race",
        title: "Multi-Tab Concurrent Refresh False Family Kill",
        trigger: "Two browser tabs wake up simultaneously after 15 minutes and both send the same single-use refresh token.",
        impact: "First tab rotates `rt-1 -> rt-2`; second tab's `rt-1` triggers reuse detection and unexpectedly logs the user out.",
        mitigation: "Serialize refresh calls via `navigator.locks` or short 5-second idempotent refresh grace windows.",
      },
    ],
    challenge: {
      id: "art-challenge",
      title: "Catch Stolen Refresh Replay via Family Revocation",
      prompt:
        "With `Rotation: ON`, simulate refresh token theft, perform a legitimate client refresh, and replay the stolen token as the attacker so `fam-1` is revoked.",
      hints: [
        "1) Click `1. Steal Current Refresh Token`.",
        "2) Click `2. Legitimate Client Refresh`.",
        "3) Click `3. Attacker Replays Stolen ...`.",
      ],
      successMessage:
        "Rotation defense verified! Reuse detection terminated the compromised refresh token family.",
    },
    nodeExplanations: [
      {
        nodeId: "access-token",
        label: "Access Token (Short TTL)",
        role: "Short-lived bearer credential (`60s` simulated) presented to Resource APIs.",
        healthyBehavior: "Verified quickly without hitting the auth database on every API call.",
        failureMode: "Remains accepted until `exp` even after refresh family revocation unless paired with a denylist.",
        tuningTip: "Keep Access Token TTL short (5–15 min) so worst-case exposure is tightly bounded.",
      },
      {
        nodeId: "refresh-family",
        label: "Refresh Token Family (Stateful)",
        role: "Server-tracked rotation lineage (`rt-1 -> rt-2`) used exclusively at `/token`.",
        healthyBehavior: "Rotates cleanly on each refresh while catching any duplicate replay of spent tokens.",
        failureMode: "Without rotation, stolen refresh tokens persist invisibly; without tab locking, concurrent refreshes can trigger false revocations.",
        tuningTip: "Hash refresh tokens with SHA-256 before storing in the auth database, just like API keys.",
      },
    ],
    quiz: [
      {
        id: "art-q1",
        conceptTag: "token-roles",
        question: "Why should a client NEVER send its Refresh Token to ordinary business Resource APIs (like `/api/orders`)?",
        options: [
          {
            id: "a",
            text: "Sending long-lived refresh tokens to every microservice widens exposure across logs and services; only the Authorization Server's `/token` endpoint should see them.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Refresh tokens are larger than HTTP's 1 KB limit.",
            whyWrong: "Opaque refresh tokens are compact; the constraint is least-privilege exposure.",
          },
          {
            id: "c",
            text: "Resource APIs automatically convert refresh tokens into `alg:none` JWTs.",
            whyWrong: "Resource APIs expect short-lived Access Tokens, not Refresh Tokens.",
          },
          {
            id: "d",
            text: "Refresh tokens do not work over HTTPS.",
            whyWrong: "Refresh tokens MUST only travel over HTTPS.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Least privilege isolates the high-value long-lived refresh credential strictly to the Authorization Server.",
      },
      {
        id: "art-q2",
        conceptTag: "reuse-detection",
        question: "Under Refresh Token Rotation, what should the Auth Server do if a previously `USED` refresh token `rt-1` is submitted again?",
        options: [
          {
            id: "a",
            text: "Treat it as probable token theft (reuse detection) and immediately revoke the entire refresh token family (`fam-1`).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Issue a fresh `rt-3` anyway so the user isn't bothered.",
            whyWrong: "Accepting spent refresh tokens lets attackers stay logged in silently.",
          },
          {
            id: "c",
            text: "Extend `rt-1`'s expiration by 10 years.",
            whyWrong: "Spent tokens must never be re-activated.",
          },
          {
            id: "d",
            text: "Delete the user's account permanently.",
            whyWrong: "Revoking the session family forces safe re-authentication without destroying the account.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "RFC 9700 recommends revoking the entire refresh token lineage/grant whenever reuse of a rotated token is detected.",
      },
      {
        id: "art-q3",
        conceptTag: "revocation-boundary",
        question: "If an Auth Server revokes refresh family `fam-1` right after minting a 10-minute stateless JWT Access Token `at-2`, what happens in the next 9 minutes?",
        options: [
          {
            id: "a",
            text: "`at-2` can still access stateless Resource APIs until its 10-minute `exp` passes (unless APIs also check a denylist), though no `at-3` can ever be minted.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Revoking the refresh token in the Auth DB magically erases `at-2` from the attacker's RAM.",
            whyWrong: "Stateless APIs don't call the Auth DB per request unless configured with introspection/denylists.",
          },
          {
            id: "c",
            text: "All other users lose their access tokens too.",
            whyWrong: "Revocation is scoped to `fam-1`.",
          },
          {
            id: "d",
            text: "`at-2` automatically turns into a new refresh token.",
            whyWrong: "Access tokens cannot refresh themselves.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Understanding this exact gap is critical in system design: short access TTLs bound the residual window unless immediate revocation requires BFF sessions or Redis denylists.",
      },
      {
        id: "art-q4",
        conceptTag: "storage-security",
        question: "Where is the safest place to keep refresh tokens for a modern browser web application?",
        options: [
          {
            id: "a",
            text: "Server-side inside a Backend-for-Frontend (BFF) session store, sending only an `HttpOnly; Secure; SameSite` cookie to the browser.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Inside `window.localStorage` as plaintext JSON.",
            whyWrong: "Any third-party script or XSS bug can read `localStorage` trivially.",
          },
          {
            id: "c",
            text: "In URL hash fragments across page reloads.",
            whyWrong: "URLs leak via history, analytics, and referrers.",
          },
          {
            id: "d",
            text: "Hardcoded in client JavaScript bundles.",
            whyWrong: "Client bundles are public to all users.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Keeping tokens out of browser-accessible storage eliminates direct XSS token exfiltration.",
      },
      {
        id: "art-q5",
        conceptTag: "sender-constraining",
        question: "Beyond rotation, which standard binds tokens cryptographically to a client's private key so stolen bearer tokens are useless even before expiry?",
        options: [
          {
            id: "a",
            text: "Sender-constrained tokens using DPoP (Demonstrating Proof-of-Possession) or OAuth mTLS (`RFC 8705`).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Base64URL encoding the token twice.",
            whyWrong: "Double encoding is still just cleartext.",
          },
          {
            id: "c",
            text: "Setting `Cache-Control: public` on `/token` responses.",
            whyWrong: "Caching `/token` responses leaks credentials! Always set `Cache-Control: no-store`.",
          },
          {
            id: "d",
            text: "Using `alg: none` for refresh tokens.",
            whyWrong: "Disabling signatures removes authenticity.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "DPoP and mTLS bind tokens to client key possession so stealing the token string alone is insufficient.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Auth0 / Okta / Cognito SPAs & Mobile Apps",
        scenario:
          "Issues 5–15 minute JWT access tokens paired with rotating single-use refresh tokens featuring automatic reuse detection.",
        whyItFits:
          "Maintains long mobile/web sessions without sacrificing rapid theft containment.",
      },
      {
        system: "OAuth 2.1 Confidential BFF Pattern",
        scenario:
          "Confidential backend exchanges and rotates refresh tokens securely server-side while issuing opaque HttpOnly cookies to the browser.",
        whyItFits:
          "Combines instant BFF session revocation with downstream OAuth API access.",
      },
    ],
    tradeOffs: {
      pros: [
        "Balances low-latency stateless API access with revocable long-lived user sessions.",
        "Rotation with reuse detection turns stealthy refresh theft into an immediately revocable security signal.",
      ],
      cons: [
        "Requires stateful Auth DB writes on every refresh call (harder to scale `/token` than pure reads) and tab-locking in browsers.",
        "Already-minted stateless access tokens still survive until `exp` unless checked against a denylist.",
      ],
      useWhen:
        "Supporting decoupled APIs, mobile apps, or SPAs where long user sessions must remain revocable and access tokens must stay short-lived.",
      avoidWhen:
        "Simple first-party server-rendered sites where a single Redis-backed HttpOnly session cookie avoids token-rotation complexity altogether.",
    },
    commonMisconceptions: [
      {
        misconception: "Revoking a refresh token immediately invalidates every active access JWT the user already received.",
        reality: "Stateless access JWTs stay valid until their `exp` timestamp unless Resource APIs check a denylist or introspect tokens.",
      },
      {
        misconception: "If you use HTTPS, Refresh Token Rotation is unnecessary.",
        reality: "Tokens can leak via XSS, browser extensions, device backups, or proxy logs—rotation detects post-TLS theft.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Models a 60s Access Token TTL and deterministic single-use Refresh Token Rotation within family `fam-1`.",
        "Assumes zero grace-window tolerance on spent refresh token replay.",
      ],
      limitations: [
        "Does not model multi-tab browser lock coordination or DPoP proof-of-possession signatures.",
        "All token IDs (`at-1`, `rt-1`) are human-readable educational identifiers.",
      ],
      disclaimer:
        "Educational token-lifecycle simulator; follow OAuth 2.0 Security Best Current Practice (RFC 9700) in production.",
    },
    keyTakeaways: [
      "Keep Access Tokens short-lived (minutes) and stateless; keep Refresh Tokens longer-lived, stateful, and isolated to `/token`.",
      "Refresh Token Rotation + reuse detection automatically revokes an entire token family on replay.",
      "Revoking refresh tokens blocks future minting, not already-minted stateless access tokens prior to `exp`.",
    ],
    glossaryTermIds: ["refresh-token-rotation", "jwt", "session-cookie"],
    references: [
      {
        id: "ref-rfc9700",
        title: "RFC 9700: Best Current Practice for OAuth 2.0 Security",
        source: "IETF",
        url: "https://www.rfc-editor.org/rfc/rfc9700",
        kind: "rfc",
        note: "Mandates PKCE, refresh token rotation or sender-constraining for public clients, and family revocation on reuse.",
      },
      {
        id: "ref-oauth-ietf-6749",
        title: "RFC 6749: The OAuth 2.0 Authorization Framework",
        source: "IETF",
        url: "https://www.rfc-editor.org/rfc/rfc6749",
        kind: "rfc",
        note: "Core specification defining access tokens, refresh tokens, and token endpoint exchanges.",
      },
    ],
  },

  // =========================================================================
  // 76. OAuth 2.0 and OpenID Connect
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t10-76-oauth2-and-openid-connect",
    slug: "oauth2-and-openid-connect",
    trackId: "track-10",
    trackSlug: "security-and-authentication",
    number: 76,
    order: 4,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 22,
    prerequisites: ["t10-75-access-and-refresh-tokens"],
    tags: ["oauth2", "oidc", "pkce", "id-token", "authorization-code"],
    title: "OAuth 2.0 and OpenID Connect",
    subtitle: "Delegated authorization vs authentication, Authorization Code + PKCE, and state/nonce defenses",
    summary:
      "Step through the Authorization Code + PKCE sequence comparing OAuth 2.0-only delegation against OpenID Connect authentication (`id_token`), and verify how PKCE blocks intercepted authorization-code theft.",
    learningObjectives: [
      "Distinguish OAuth 2.0 (delegated *authorization* granting scoped `access_token`s for APIs) from OpenID Connect (user *authentication* via signed `id_token`s).",
      "Trace every hop of the Authorization Code + PKCE flow (`code_verifier`, `code_challenge`, back-channel `/token` exchange).",
      "Explain why `state` prevents Login CSRF, `nonce` binds `id_token` replay, and why Implicit flow (`response_type=token`) is deprecated.",
    ],
    theorySections: [
      {
        id: "oauth-vs-oidc-boundary",
        heading: "Authorization (OAuth 2.0) vs. Authentication (OpenID Connect)",
        summary:
          "OAuth 2.0 gives an app permission to call an API; OpenID Connect tells an app who the user is.",
        body: "**OAuth 2.0** (`RFC 6749`) is strictly a **delegated authorization framework**: a user lets a third-party Client read their calendar or repos without handing over their password, receiving a scoped **`access_token`** intended for the Resource API (`aud=api`). OAuth 2.0 deliberately does NOT standardize user identity claims—treating an OAuth `access_token` as login proof creates security bugs (such as token substitution across apps!). **OpenID Connect (OIDC)** sits cleanly on top of OAuth 2.0 via the `openid` scope, returning a signed **`id_token` JWT** (`aud=client_id`, `sub`, `iss`, `exp`, `nonce`) that cryptographically authenticates the user to the Client App.",
        keyPoints: [
          "OAuth 2.0 = Authorization (`access_token` consumed by Resource Server).",
          "OpenID Connect = Authentication (`id_token` consumed and verified by Client App).",
          "Never use an opaque or API-scoped `access_token` directly as proof of user login inside the client.",
        ],
      },
      {
        id: "oauth-pkce-and-security",
        heading: "Authorization Code + PKCE, `state`, `nonce` & Deprecated Flows",
        summary:
          "Modern OAuth 2.1 standardizes on Authorization Code + PKCE (`S256`) and retires Implicit and ROPC flows.",
        body: "In the **Authorization Code + PKCE** flow: (1) Client creates a high-entropy random `code_verifier`, hashes it (`SHA-256`) into `code_challenge`, and redirects the browser to `/authorize` with `state` (anti-CSRF) and `nonce` (for OIDC `id_token` replay protection). (2) User authenticates at the IdP and browser redirects back to `/callback?code=...&state=...`. (3) Client validates `state`, then exchanges `code` + raw `code_verifier` over a direct back-channel `POST /token`. Even if malware intercepts `code` in a redirect URL, it cannot mint tokens without `code_verifier`. Legacy **Implicit Flow** (returning tokens directly in URL `#fragment`) and **Resource Owner Password Credentials (ROPC)** are deprecated under RFC 9700 / OAuth 2.1.",
        keyPoints: [
          "PKCE protects *both* public SPAs/mobile apps and confidential backend clients against authorization-code interception.",
          "`state` binds the `/authorize` request to the browser's session to defeat Login CSRF.",
          "Always validate exact `redirect_uri` matches on the Auth Server to stop open-redirect code leakage.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "security_architecture",
      scenarioKey: "oauth2-oidc",
      stepLabels: [
        "Send /authorize with PKCE challenge & state",
        "Receive callback code & verify state",
        "Back-channel /token exchange with code_verifier",
        "Compare access_token vs OIDC id_token",
      ],
      challengeTargetSummary:
        "Complete the OAuth 2.0 + OIDC sequence to receive both tokens, and verify PKCE blocks an intercepted auth code attack.",
      challengeValidationKey: "oauth-oidc-pkce",
    },
    guidedSteps: [
      {
        id: "oauth-step-1",
        title: "Compare OAuth 2.0 Only vs. OIDC Mode",
        instruction:
          "Select `OAuth 2.0 Only`, click `Next Sequence Step` 4 times, and observe the final Token Result cards.",
        recommendedAction: "Step through `OAuth 2.0 Only` to step 4.",
        observationPrompt:
          "`OAuth 2.0 Access Token` is issued for API calls, while `OIDC ID Token` remains `Absent (OAuth-only)`.",
      },
      {
        id: "oauth-step-2",
        title: "Run Full OAuth 2.0 + OIDC Flow with PKCE",
        instruction:
          "Switch to `OAuth 2.0 + OIDC (openid)` with `PKCE: ON` and step through all 4 sequence hops.",
        recommendedAction: "Select `OAuth 2.0 + OIDC (openid)`, ensure `PKCE: ON`, and step 1 -> 4.",
        observationPrompt:
          "Both `access_token` (API authorization) AND `id_token` (user authentication) are issued cleanly.",
      },
      {
        id: "oauth-step-3",
        title: "Verify PKCE Blocks Stolen Authorization Code",
        instruction: "Click `Test Intercepted Auth Code Attack` with `PKCE: ON`.",
        recommendedAction: "Click `Test Intercepted Auth Code Attack`.",
        observationPrompt:
          "PKCE rejects the attacker because they lack the original `code_verifier` matching `code_challenge`.",
      },
    ],
    experiments: [
      {
        id: "oauth-exp-no-pkce",
        title: "Code Interception Exploit When PKCE Is Disabled",
        hypothesis:
          "Toggling `PKCE: OFF` and running `Test Intercepted Auth Code Attack` allows an attacker who intercepted `code=ac_991` to exchange it for tokens.",
        controlsToAdjust: ["Toggle PKCE: OFF", "Test Intercepted Auth Code Attack"],
        expectedObservation:
          "Event log flags `EXPLOIT SUCCEEDED` because the Auth Server had no `code_challenge` binding.",
        takeaway:
          "Never skip PKCE—even on confidential server-side web apps (RFC 9700).",
      },
      {
        id: "oauth-exp-scope-separation",
        title: "Why `openid` Scope Changes Token Output",
        hypothesis:
          "Adding `openid` scope requests authentication (`id_token`), whereas pure `api.read` scope yields only delegated API authorization.",
        controlsToAdjust: ["Compare OAuth 2.0 Only vs OAuth 2.0 + OIDC (openid) at Step 4"],
        expectedObservation:
          "`id_token` appears only when `openid` scope is requested and verified.",
        takeaway:
          "Keep OAuth authorization scopes distinct from OIDC identity verification.",
      },
    ],
    failureScenarios: [
      {
        id: "oauth-fail-confused-deputy",
        title: "Using OAuth Access Token Directly as Login Proof (Token Substitution)",
        trigger: "Client app calls `/userinfo` or decodes an API `access_token` without validating an OIDC `id_token` (`aud=client_id`).",
        impact: "Attacker submits an access token issued to a *different* malicious app for the same user, logging into the victim's account.",
        mitigation: "Use OIDC `id_token` and strictly validate `aud === your_client_id`, `iss`, `exp`, and `nonce`.",
      },
      {
        id: "oauth-fail-login-csrf",
        title: "Login CSRF from Missing `state` Validation",
        trigger: "Client skips verifying `state` on `/callback`, allowing an attacker to feed their own auth `code` to a victim's browser.",
        impact: "Victim silently authenticates into the attacker's account and saves sensitive data/credit cards there.",
        mitigation: "Bind a cryptographically random `state` parameter to the user's browser session and verify exact equality on callback.",
      },
    ],
    challenge: {
      id: "oauth-challenge",
      title: "Verify OIDC Authentication & PKCE Code-Interception Defense",
      prompt:
        "Run `OAuth 2.0 + OIDC (openid)` with `PKCE: ON` through all 4 steps, then click `Test Intercepted Auth Code Attack` to prove PKCE blocks code theft.",
      hints: [
        "Select `OAuth 2.0 + OIDC (openid)` and ensure `PKCE: ON`.",
        "Click `Next Sequence Step` until `4/4`, then click `Test Intercepted Auth Code Attack`.",
      ],
      successMessage:
        "OAuth 2.0 + OIDC verified! You separated API authorization from identity authentication and blocked code theft via PKCE.",
    },
    nodeExplanations: [
      {
        nodeId: "idp",
        label: "Authorization Server / OIDC IdP",
        role: "Authenticates user, enforces `redirect_uri` & `code_challenge`, and mints scoped `access_token` + OIDC `id_token`.",
        healthyBehavior: "Validates `SHA256(code_verifier) == code_challenge` before issuing tokens.",
        failureMode: "Wildcard `redirect_uri` or missing PKCE lets attackers intercept authorization codes.",
        tuningTip: "Disable Implicit (`response_type=token`) and ROPC grants completely in modern IdP tenant policies.",
      },
      {
        nodeId: "client-app",
        label: "Client Application",
        role: "Initiates PKCE + `state` + `nonce`, verifies OIDC `id_token` for login, and attaches `access_token` to Resource API calls.",
        healthyBehavior: "Never forwards `access_token` as proof of user login without an `aud`-verified `id_token`.",
        failureMode: "Skipping `state` verification opens Login CSRF; storing tokens in `localStorage` widens XSS exposure.",
        tuningTip: "Use a confidential BFF backend when possible so `access_token` and `refresh_token` never enter browser JS.",
      },
    ],
    quiz: [
      {
        id: "oauth-q1",
        conceptTag: "oauth-vs-oidc",
        question: "What is the fundamental distinction between OAuth 2.0 and OpenID Connect (OIDC)?",
        options: [
          {
            id: "a",
            text: "OAuth 2.0 handles delegated *authorization* (`access_token` for APIs); OIDC layers *authentication* on top (`id_token` proving user identity to the Client).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "OAuth 2.0 encrypts passwords in DNS while OIDC uses UDP.",
            whyWrong: "Both run over HTTPS/HTTP; neither uses DNS for passwords.",
          },
          {
            id: "c",
            text: "OIDC replaces OAuth 2.0 completely and forbids `access_token`s.",
            whyWrong: "OIDC is built directly on top of OAuth 2.0 and commonly returns both `id_token` and `access_token`.",
          },
          {
            id: "d",
            text: "OAuth 2.0 is only for databases while OIDC is only for CSS styling.",
            whyWrong: "Both are web/API identity and authorization standards.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Never confuse API authorization (`access_token`) with user login authentication (`id_token`).",
      },
      {
        id: "oauth-q2",
        conceptTag: "pkce-mechanism",
        question: "How does PKCE stop an attacker who intercepts the OAuth `code` from a browser redirect URL?",
        options: [
          {
            id: "a",
            text: "Exchanging `code` at `/token` requires the original secret `code_verifier` whose hash matches the `code_challenge` sent in `/authorize`.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "PKCE disables HTTPS redirects completely.",
            whyWrong: "PKCE still uses standard `/authorize` redirects over HTTPS.",
          },
          {
            id: "c",
            text: "PKCE embeds the user's plaintext password inside the URL fragment.",
            whyWrong: "The client never sees the user's password in OAuth/OIDC.",
          },
          {
            id: "d",
            text: "PKCE runs a 5-node Raft consensus vote inside the browser.",
            whyWrong: "PKCE is a lightweight `SHA-256` challenge/verifier protocol.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Because `code_challenge = BASE64URL(SHA256(code_verifier))` is one-way, intercepting `code` and `code_challenge` does not reveal `code_verifier`.",
      },
      {
        id: "oauth-q3",
        conceptTag: "state-nonce",
        question: "What are the distinct security roles of `state` and `nonce` in an OIDC Authorization Code flow?",
        options: [
          {
            id: "a",
            text: "`state` protects the browser callback against Login CSRF; `nonce` binds the returned `id_token` to the originating client request to prevent ID token replay.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "`state` stores the database connection string and `nonce` stores the user's password.",
            whyWrong: "Neither ever holds secrets or database credentials.",
          },
          {
            id: "c",
            text: "Both are deprecated aliases for `alg: none`.",
            whyWrong: "Both are active security parameters recommended by OIDC Core and RFC 9700.",
          },
          {
            id: "d",
            text: "`nonce` disables `exp` checks on the `id_token`.",
            whyWrong: "`exp` must still be verified alongside `nonce`.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Verifying `state` on `/callback` and `nonce` inside the verified `id_token` closes CSRF and replay gaps.",
      },
      {
        id: "oauth-q4",
        conceptTag: "implicit-deprecated",
        question: "Why does OAuth 2.0 Security BCP (RFC 9700) / OAuth 2.1 deprecate the Implicit flow (`response_type=token`)?",
        options: [
          {
            id: "a",
            text: "Returning access tokens directly in browser URL `#fragments` exposes them in browser history, logs, and redirect leak vectors without sender/PKCE protection.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Implicit flow requires a 10-second `sleep()` on every packet.",
            whyWrong: "The deprecation is due to token leakage in URL redirects, not artificial delays.",
          },
          {
            id: "c",
            text: "Implicit flow cannot return JSON.",
            whyWrong: "Implicit flow returns tokens in URL query/fragment encodings.",
          },
          {
            id: "d",
            text: "Implicit flow only works on IPv6 networks.",
            whyWrong: "It is an HTTP-layer token delivery flaw, independent of IP version.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Authorization Code + PKCE keeps tokens off browser URL redirects entirely via back-channel `/token` exchange.",
      },
      {
        id: "oauth-q5",
        conceptTag: "id-token-aud",
        question: "When your Client App receives an OIDC `id_token`, what MUST its `aud` claim equal?",
        options: [
          {
            id: "a",
            text: "Your Client App's own `client_id` (proving the authentication assertion was issued specifically for your app).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Any random string as long as `sub` is non-empty.",
            whyWrong: "Accepting foreign `aud` enables confused-deputy login substitution.",
          },
          {
            id: "c",
            text: "The user's plaintext password hash.",
            whyWrong: "Audience identifies the target client application, never credentials.",
          },
          {
            id: "d",
            text: "A wildcard `*`.",
            whyWrong: "Wildcards defeat audience scoping.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "OIDC Core requires verifying `iss`, `aud === client_id`, `exp`, `nonce`, and signature before trusting user login.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Sign in with Google / GitHub / Okta (OIDC + OAuth 2.0)",
        scenario:
          "Authenticates users via `openid email profile` (`id_token`) while optionally requesting `calendar.readonly` (`access_token`) with PKCE.",
        whyItFits:
          "Separates identity verification (`id_token`) from delegated third-party API permissions (`access_token`).",
      },
      {
        system: "Enterprise SSO across Internal Tools",
        scenario:
          "Central corporate IdP authenticates engineers once and issues app-specific `id_token`s (`aud=grafana`, `aud=argocd`) via OIDC.",
        whyItFits:
          "Enforces MFA, centralized offboarding, and zero shared passwords across internal services.",
      },
    ],
    tradeOffs: {
      pros: [
        "Clean separation of delegated API authorization (OAuth 2.0) and portable identity authentication (OIDC).",
        "Authorization Code + PKCE keeps tokens out of browser URL redirects and blocks intercepted-code replay.",
      ],
      cons: [
        "Multi-hop redirect flow has subtle failure modes (`redirect_uri` matching, `state`/`nonce` session loss, token storage in SPAs).",
        "Adds external IdP availability dependency during login and token refresh flows.",
      ],
      useWhen:
        "Integrating third-party logins (SSO), delegated API access, or multi-app identity federation.",
      avoidWhen:
        "Inventing custom ad-hoc token exchanges—always use standard OIDC + Authorization Code + PKCE libraries.",
    },
    commonMisconceptions: [
      {
        misconception: "OAuth 2.0 is an authentication protocol—receiving an `access_token` means the user logged in to your app.",
        reality: "OAuth 2.0 is *authorization* for APIs; use OpenID Connect (`id_token` with `aud === client_id`) for *authentication*.",
      },
      {
        misconception: "PKCE is only needed for mobile/SPA public clients, not server-side web apps.",
        reality: "RFC 9700 and OAuth 2.1 recommend PKCE for *all* clients, including confidential backends, to prevent code injection/interception.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Self-contained 4-step sequence model demonstrating Authorization Code + PKCE and OAuth vs OIDC token outputs.",
        "Assumes exact `redirect_uri` validation and HTTPS transport at the Identity Provider.",
      ],
      limitations: [
        "Does not model dynamic client registration, JWKS rotation, back-channel logout, or device authorization grants.",
        "Zero external OAuth endpoints or network requests are contacted.",
      ],
      disclaimer:
        "Educational OAuth 2.0 / OIDC simulator; production integrations must use audited OIDC SDKs compliant with RFC 9700.",
    },
    keyTakeaways: [
      "OAuth 2.0 = delegated *authorization* (`access_token` for APIs); OIDC = *authentication* (`id_token` for Clients).",
      "Authorization Code + PKCE (`S256`) + `state` + `nonce` is the modern gold-standard browser/mobile flow.",
      "Never use Implicit flow or treat an API `access_token` as user authentication proof.",
    ],
    glossaryTermIds: ["oauth2-vs-oidc", "pkce", "jwt"],
    references: [
      {
        id: "ref-oidc-core",
        title: "OpenID Connect Core 1.0 Specification",
        source: "OpenID Foundation",
        url: "https://openid.net/specs/openid-connect-core-1_0.html",
        kind: "spec",
        note: "Canonical OIDC spec defining `openid` scope, `id_token` claims validation, `nonce`, and authentication flows.",
      },
      {
        id: "ref-rfc7636",
        title: "RFC 7636: Proof Key for Code Exchange (PKCE) by OAuth Public Clients",
        source: "IETF",
        url: "https://www.rfc-editor.org/rfc/rfc7636",
        kind: "rfc",
        note: "Defines `code_verifier` and `S256` `code_challenge` to block authorization-code interception.",
      },
    ],
  },

  // =========================================================================
  // 77. RBAC vs ABAC
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t10-77-rbac-vs-abac",
    slug: "rbac-vs-abac",
    trackId: "track-10",
    trackSlug: "security-and-authentication",
    number: 77,
    order: 5,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 18,
    prerequisites: ["t10-74-jwt-authentication", "t10-76-oauth2-and-openid-connect"],
    tags: ["rbac", "abac", "authorization", "policy", "least-privilege"],
    title: "RBAC vs ABAC",
    subtitle: "Static role matrices vs dynamic attribute-based contextual access policies",
    summary:
      "Evaluate authorization decisions side-by-side under RBAC and ABAC across subject department, clearance level, MFA verification, and corporate IP context—exposing role explosion vs fine-grained policy clarity.",
    learningObjectives: [
      "Compare Role-Based Access Control (RBAC) against Attribute-Based Access Control (ABAC) across expressiveness, auditability, and scale.",
      "Demonstrate how coarse RBAC roles miss contextual constraints (resource ownership, department, clearance, MFA, network posture).",
      "Design hybrid RBAC + ABAC / ReBAC policies that stay simple to audit without suffering role explosion.",
    ],
    theorySections: [
      {
        id: "authz-rbac-model",
        heading: "RBAC: Simple Role Matrices & The Role Explosion Problem",
        summary:
          "RBAC assigns permissions to named roles (`viewer`, `editor`, `admin`) and assigns roles to users—clean until context enters.",
        body: "**Role-Based Access Control (RBAC)** groups permissions into coarse organizational roles (`viewer`, `editor`, `admin`). It is fast to evaluate (`O(1)` set lookup), trivial to explain to auditors ('Who has `admin`?'), and ideal for flat SaaS permissions. However, once rules depend on resource ownership, tenant ID, department, clearance level, or environment posture (`mfaVerified`, `corporateIp`), pure RBAC suffers **role explosion**: you end up minting `finance-confidential-mfa-editor-us` and hundreds of bespoke roles that break down under dynamic multi-tenant workflows.",
        keyPoints: [
          "RBAC answers 'What role does this user hold?'—not 'Does this Marketing editor belong to Finance?'",
          "Fast and auditable for coarse system capabilities (`billing:read`, `org:admin`).",
          "Avoid cramming tenant IDs, ownership, or runtime IP/MFA posture into static role names.",
        ],
      },
      {
        id: "authz-abac-model",
        heading: "ABAC: Evaluating Subject, Resource, Action & Environment Attributes",
        summary:
          "ABAC evaluates declarative predicates across who, what, action, and runtime context at request time.",
        body: "**Attribute-Based Access Control (ABAC)** evaluates structured policy rules over four attribute bags: **Subject** (`role`, `department`, `clearanceLevel`), **Resource** (`ownerDept`, `classification`), **Action** (`read`, `write`, `delete`), and **Environment** (`mfaVerified`, `corporateIp`, `timeHour`). For example: `allow if subject.dept == resource.ownerDept && subject.clearance >= resource.classification && env.mfaVerified`. In production (OPA/Rego, AWS IAM conditions, Cedar), teams commonly pair **coarse RBAC** (base capability) with **ABAC conditions** (context/ownership guardrails), caching attribute lookups carefully so policy evaluation stays sub-millisecond.",
        keyPoints: [
          "ABAC prevents role explosion by keeping a few clean roles plus reusable contextual predicates.",
          "Trade-off: auditing 'Who can access Doc X?' is harder in pure ABAC than listing members of a static RBAC group.",
          "Under load, missing/stale attribute fetches (e.g., querying HR DB per request) hurt latency—embed signed context claims or use a local policy cache.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "security_architecture",
      scenarioKey: "rbac-vs-abac",
      stepLabels: [
        "Observe RBAC/ABAC divergence on cross-dept read",
        "Inspect failed ABAC attribute predicates",
        "Align subject dept, clearance & MFA",
        "Verify unified RBAC + ABAC allow",
      ],
      challengeTargetSummary:
        "Observe RBAC ALLOW vs ABAC DENY on cross-department unverified context, then configure Finance + Clearance >= 2 + MFA so both ALLOW.",
      challengeValidationKey: "rbac-abac-divergence",
    },
    guidedSteps: [
      {
        id: "authz-step-1",
        title: "Expose Coarse RBAC Over-Privilege",
        instruction:
          "Keep defaults (`editor`, `marketing`, Clearance `1`, `MFA: NO`) and click `Evaluate RBAC vs ABAC Policy`.",
        recommendedAction: "Click `Evaluate RBAC vs ABAC Policy`.",
        observationPrompt:
          "RBAC ALLOWS reading the Finance Ledger because the user is an `editor`, while ABAC DENIES due to department mismatch, insufficient clearance, and missing MFA.",
      },
      {
        id: "authz-step-2",
        title: "Test Environmental Context (`delete` without Corporate IP)",
        instruction:
          "Set Role to `admin`, Department `finance`, Clearance `2`, `MFA: YES`, Action `delete`, and toggle `Corporate IP: NO`, then evaluate.",
        recommendedAction: "Configure `admin` + `delete` + `Corporate IP: NO` and evaluate.",
        observationPrompt:
          "Even an `admin` is blocked from destructive deletion outside corporate IP under ABAC.",
      },
      {
        id: "authz-step-3",
        title: "Satisfy Full Contextual Policy",
        instruction:
          "Switch Action to `read` (or enable `Corporate IP: YES`), ensure Department `finance`, Clearance `>= 2`, and `MFA Verified: YES`, then evaluate.",
        recommendedAction: "Evaluate with Finance + Clearance >= 2 + MFA Verified: YES.",
        observationPrompt: "Both RBAC and ABAC return `ALLOW` simultaneously.",
      },
    ],
    experiments: [
      {
        id: "authz-exp-mfa-gate",
        title: "Step-Up MFA Enforcement via Environment Attributes",
        hypothesis:
          "Switching only `MFA Verified` from `NO` to `YES` for a Finance Editor with Clearance 2 flips ABAC from `DENY` to `ALLOW` while RBAC stays unchanged.",
        controlsToAdjust: ["Department -> finance", "Clearance -> 2", "Toggle MFA NO vs YES"],
        expectedObservation:
          "RBAC ignores MFA status completely; ABAC enforces step-up authentication strictly on Classification >= 2 resources.",
        takeaway:
          "Runtime environmental attributes (MFA, device posture, IP) belong in ABAC policies rather than static roles.",
      },
      {
        id: "authz-exp-viewer-write",
        title: "Defense-in-Depth: Base Role Still Required",
        hypothesis:
          "A Finance user with Clearance 3 and MFA verified still gets denied `write` when their base role is `viewer`.",
        controlsToAdjust: ["Role -> viewer", "Department -> finance", "Clearance -> 3", "MFA -> YES", "Action -> write"],
        expectedObservation:
          "Both RBAC and ABAC deny `write` because base role capabilities still bound maximum actions.",
        takeaway:
          "Combining RBAC base actions with ABAC contextual conditions yields clean defense-in-depth.",
      },
    ],
    failureScenarios: [
      {
        id: "authz-fail-idor",
        title: "Broken Object Level Authorization (BOLA / IDOR) Under Naive RBAC",
        trigger: "API middleware checks only `if (user.role === 'editor') next()` without verifying `resource.tenantId === user.tenantId`.",
        impact: "Any authenticated editor can read or overwrite another customer's records simply by changing `/invoices/101` to `/invoices/102`.",
        mitigation: "Pair role checks with ABAC/ReBAC ownership and tenant predicates enforced directly in data queries.",
      },
      {
        id: "authz-fail-stale-attributes",
        title: "Stale Attribute Claims Inside Long-Lived Tokens",
        trigger: "Department or clearance is embedded inside a 24-hour JWT; user transfers departments but retains old claims.",
        impact: "ABAC evaluates stale subject attributes until token expiry.",
        mitigation: "Keep access tokens short-lived or query fresh subject/resource attributes via a low-latency Policy Decision Point (PDP).",
      },
    ],
    challenge: {
      id: "authz-challenge",
      title: "Compare RBAC vs ABAC Decisions Across Context",
      prompt:
        "First evaluate a case where RBAC ALLOWS and ABAC DENIES (divergence), then update attributes (Department `finance`, Clearance `>= 2`, `MFA Verified: YES`) so both ALLOW.",
      hints: [
        "Click `Evaluate RBAC vs ABAC Policy` once on initial defaults to trigger divergence.",
        "Then set Department `finance`, Clearance `2`, `MFA Verified: YES`, and click `Evaluate RBAC vs ABAC Policy` again.",
      ],
      successMessage:
        "Authorization models verified! You observed coarse RBAC over-privilege and contextual ABAC enforcement.",
    },
    nodeExplanations: [
      {
        nodeId: "rbac-engine",
        label: "RBAC Matrix",
        role: "Maps `subjectRole` statically to allowed `action` verbs (`viewer`, `editor`, `admin`).",
        healthyBehavior: "Provides simple, auditable baseline action gates.",
        failureMode: "Cannot distinguish cross-department, cross-tenant, or unverified-MFA access without role explosion.",
        tuningTip: "Use RBAC for broad capability gates, never as a substitute for tenant/object ownership checks.",
      },
      {
        nodeId: "abac-pdp",
        label: "ABAC Policy Decision Point",
        role: "Evaluates subject, resource, and environment attributes together on every authorization check.",
        healthyBehavior: "Denies cross-department leaks and high-risk actions missing MFA or corporate IP.",
        failureMode: "Complex overlapping rules can become hard to audit without automated policy unit tests.",
        tuningTip: "Write declarative policies (OPA/Cedar) with explicit deny-by-default and automated test suites.",
      },
    ],
    quiz: [
      {
        id: "authz-q1",
        conceptTag: "rbac-vs-abac",
        question: "Why does pure RBAC often suffer from 'role explosion' in large multi-tenant or regulated enterprises?",
        options: [
          {
            id: "a",
            text: "Encoding combinations of department, region, clearance, and MFA context directly into static role names creates an exponential number of roles.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "RBAC limits databases to at most 3 tables.",
            whyWrong: "RBAC is an access-control model, unrelated to SQL table limits.",
          },
          {
            id: "c",
            text: "RBAC automatically creates one new role per HTTP request.",
            whyWrong: "Roles are statically configured by admins, which is why dynamic context explodes them.",
          },
          {
            id: "d",
            text: "ABAC forbids having more than 1 user.",
            whyWrong: "ABAC scales naturally to arbitrary user counts.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "ABAC factors dynamic attributes (`dept`, `tenant`, `clearance`, `mfa`) out of role names into clean predicates.",
      },
      {
        id: "authz-q2",
        conceptTag: "bola-idor",
        question: "An API route checks `requireRole('customer')` and then fetches `SELECT * FROM orders WHERE id = $1` without checking `user_id`. What vulnerability is this?",
        options: [
          {
            id: "a",
            text: "Broken Object Level Authorization (BOLA / IDOR)—RBAC checked role capability but omitted resource-ownership attribute validation.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "DNS cache poisoning.",
            whyWrong: "This is an API authorization flaw, not DNS.",
          },
          {
            id: "c",
            text: "Bloom filter false negative.",
            whyWrong: "Unrelated to probabilistic data structures.",
          },
          {
            id: "d",
            text: "TLS 1.3 handshake downgrade.",
            whyWrong: "Transport security does not fix missing object-level authorization.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "BOLA (OWASP API1) happens whenever endpoints verify only coarse RBAC roles instead of object/tenant ownership attributes.",
      },
      {
        id: "authz-q3",
        conceptTag: "abac-tradeoff",
        question: "What is a classic operational drawback of pure ABAC compared to simple RBAC?",
        options: [
          {
            id: "a",
            text: "Auditability and 'reverse lookup' ('list every user who can access File X right now') are harder because access depends on runtime attributes.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "ABAC cannot check MFA or IP address attributes.",
            whyWrong: "Checking runtime environment attributes is ABAC's primary strength.",
          },
          {
            id: "c",
            text: "ABAC disables HTTPS encryption.",
            whyWrong: "Authorization is orthogonal to TLS.",
          },
          {
            id: "d",
            text: "ABAC only works with XML files on Windows.",
            whyWrong: "Modern ABAC runs via JSON/Rego/Cedar across all platforms.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Hybrid architectures keep coarse RBAC for easy governance and layer ABAC conditions for fine-grained context.",
      },
      {
        id: "authz-q4",
        conceptTag: "default-deny",
        question: "What fundamental design rule should every Policy Enforcement Point (PEP) follow when an attribute source times out or no rule matches?",
        options: [
          {
            id: "a",
            text: "Fail closed (Deny by default).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Fail open (Allow by default) so requests never see 403.",
            whyWrong: "Failing open grants unauthorized access during outages.",
          },
          {
            id: "c",
            text: "Promote the caller to `admin` temporarily.",
            whyWrong: "Never escalate privileges on error.",
          },
          {
            id: "d",
            text: "Skip authentication too.",
            whyWrong: "Authn and authz must both fail closed.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Default-deny ensures unmodeled edge cases and dependency glitches never leak protected data.",
      },
      {
        id: "authz-q5",
        conceptTag: "policy-engines",
        question: "Which open-source/cloud tools exemplify modern ABAC / policy-as-code evaluation?",
        options: [
          {
            id: "a",
            text: "Open Policy Agent (OPA / Rego), AWS Cedar, and AWS IAM Condition keys.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "HTML `<meta>` tags and CSS media queries.",
            whyWrong: "Browser styling has nothing to do with backend authorization.",
          },
          {
            id: "c",
            text: "UDP checksums.",
            whyWrong: "Transport checksums detect bit errors, not access policies.",
          },
          {
            id: "d",
            text: "CORS `Access-Control-Allow-Origin` headers.",
            whyWrong: "CORS is a browser read policy, not backend authorization.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "OPA, Cedar, and IAM Conditions decouple authorization rules from application code and evaluate structured attributes deterministically.",
      },
    ],
    realWorldUseCases: [
      {
        system: "AWS IAM Policies & Cedar (Amazon Verified Permissions)",
        scenario:
          "Combines identity/role attachment with rich condition keys (`aws:SourceIp`, `aws:MultiFactorAuthPresent`, resource tags).",
        whyItFits:
          "Scales enterprise cloud governance across thousands of accounts without creating unique roles for every tag/IP combination.",
      },
      {
        system: "Open Policy Agent (OPA) in Kubernetes & Microservices",
        scenario:
          "Evaluates structured JSON input (`user`, `method`, `path`, `tenant`, `deviceTrust`) against versioned Rego policies.",
        whyItFits:
          "Centralizes policy logic with unit tests while executing evaluations locally in <1 ms.",
      },
    ],
    tradeOffs: {
      pros: [
        "RBAC offers unmatched simplicity and auditability for coarse organizational permissions.",
        "ABAC eliminates role explosion by enforcing ownership, clearance, MFA, and network context dynamically.",
      ],
      cons: [
        "Pure RBAC over-privileges users across departments/tenants unless roles proliferate exponentially.",
        "Pure ABAC complicates permission auditing and requires reliable, low-latency attribute delivery.",
      ],
      useWhen:
        "Use RBAC for coarse capability sets; layer ABAC (or ReBAC) whenever multi-tenancy, object ownership, classification, or runtime posture matters.",
      avoidWhen:
        "Encoding tenant IDs or object IDs into thousands of static RBAC role strings.",
    },
    commonMisconceptions: [
      {
        misconception: "If an API verifies a user's `editor` role in a JWT, authorization is finished.",
        reality: "Coarse role checks without object/tenant/attribute verification leave BOLA (IDOR) cross-tenant data leaks wide open.",
      },
      {
        misconception: "RBAC and ABAC are mutually exclusive.",
        reality: "Most production systems combine RBAC roles (`editor`) with ABAC conditions (`subject.dept === doc.dept && mfaVerified`).",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Evaluates a deterministic 5-rule policy engine combining base role action checks with department, clearance, MFA, and IP attributes.",
        "Assumes subject and resource attributes are trustworthy and freshly supplied.",
      ],
      limitations: [
        "Does not model Relationship-Based Access Control (ReBAC / Zanzibar graph traversal) or explicit Deny-overrides-Allow policy conflicts.",
        "Models single-resource evaluation rather than batched policy query pushdown into SQL/search indexes.",
      ],
      disclaimer:
        "Educational authorization policy comparator; always test production authorization rules with default-deny unit/integration tests.",
    },
    keyTakeaways: [
      "RBAC maps permissions to static roles; ABAC evaluates subject, resource, action, and environment attributes.",
      "Coarse RBAC without ownership/context predicates causes cross-tenant BOLA/IDOR vulnerabilities or role explosion.",
      "Hybrid RBAC + ABAC with fail-closed default-deny gives both clarity and fine-grained protection.",
    ],
    glossaryTermIds: ["rbac-vs-abac", "jwt"],
    references: [
      {
        id: "ref-nist-abac",
        title: "NIST SP 800-162: Guide to Attribute Based Access Control (ABAC) Definition and Considerations",
        source: "National Institute of Standards and Technology (NIST)",
        url: "https://csrc.nist.gov/publications/detail/sp/800-162/final",
        kind: "spec",
        note: "Authoritative NIST definition of ABAC subject, object, and environmental attributes and enterprise trade-offs.",
      },
      {
        id: "ref-owasp-api-top10",
        title: "OWASP API Security Top 10 — API1:2023 Broken Object Level Authorization",
        source: "OWASP Foundation",
        url: "https://owasp.org/API-Security/",
        kind: "documentation",
        note: "Explains why object-level and attribute-level checks are essential beyond role checks.",
      },
    ],
  },

  // =========================================================================
  // 78. CORS, CSRF and XSS
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t10-78-cors-csrf-and-xss",
    slug: "cors-csrf-and-xss",
    trackId: "track-10",
    trackSlug: "security-and-authentication",
    number: 78,
    order: 6,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 22,
    prerequisites: ["t10-73-session-authentication"],
    tags: ["cors", "csrf", "xss", "same-origin-policy", "csp"],
    title: "CORS, CSRF and XSS",
    subtitle: "Separating browser origin read rules, ambient-cookie request forgery, and script injection",
    summary:
      "Experiment inside a self-contained browser security sandbox to prove why CORS never replaces authentication, how SameSite + CSRF tokens stop forged cross-site POSTs, and how output encoding + CSP neutralize XSS.",
    learningObjectives: [
      "Clearly distinguish CORS (relaxing browser Same-Origin read restrictions), CSRF (abusing ambient cookies cross-site), and XSS (executing attacker script inside your origin).",
      "Prove why CORS provides zero protection against non-browser clients (`curl`, scripts) and must never replace server-side auth/authz.",
      "Select targeted defenses for each threat: explicit CORS origin allowlists, `SameSite=Lax` + CSRF tokens, and context-aware output encoding + strict CSP.",
    ],
    theorySections: [
      {
        id: "websec-cors-boundary",
        heading: "CORS Is a Browser Read Gate — NEVER Authentication or Authorization",
        summary:
          "CORS tells browsers which third-party origins may read responses via JS; `curl` and backend callers ignore CORS completely.",
        body: "By default, browsers enforce the **Same-Origin Policy (SOP)**: JavaScript on `https://evil.sim` cannot read HTTP responses from `https://api.bank.sim`. **CORS** (`Access-Control-Allow-Origin`) selectively relaxes SOP for approved frontend origins (and triggers `OPTIONS` preflight checks for non-simple requests). Two critical truths: (1) Non-browser tools (`curl`, Python scripts, attacker bots) never enforce CORS—so an API lacking authentication remains completely wide open even with strict CORS headers; (2) CORS does *not* stop state-changing simple cross-site requests (like hidden `<form>` POSTs) from executing on your server—that requires CSRF defense!",
        keyPoints: [
          "Never use `Access-Control-Allow-Origin: *` combined with `Access-Control-Allow-Credentials: true` (browsers reject it, and reflecting arbitrary `Origin` headers leaks user data).",
          "CORS enforces *client browser read policy*, never server-side authentication.",
          "Preflight `OPTIONS` checks reduce accidental cross-origin JSON writes, but HTML form POSTs bypass preflight unless blocked by CSRF defenses.",
        ],
      },
      {
        id: "websec-csrf-vs-xss",
        heading: "CSRF (Forged Cross-Site Actions) vs. XSS (In-Origin Script Execution)",
        summary:
          "CSRF tricks a browser into sending valid cookies from *another* site; XSS runs malicious JS *inside* your own site.",
        body: "In **CSRF**, a victim logged into `bank.sim` visits `evil.sim`, which submits an invisible `<form method=\"POST\" action=\"https://bank.sim/transfer\">`. Because cookies are ambient credentials, the browser automatically attaches the session cookie! Defend with **`SameSite=Lax` (or `Strict`)** cookies plus unguessable **anti-CSRF tokens** (or custom headers/Fetch Metadata). By contrast, **XSS** injects executable JavaScript (`<script>...</script>`) into `bank.sim` itself—completely bypassing SOP, CORS, and CSRF tokens! Defend XSS primarily via **context-aware output encoding** (React/auto-escaping templates, never raw `innerHTML` of untrusted HTML) and strict **Content Security Policy (CSP)**, plus `HttpOnly` cookies to slow credential exfiltration.",
        keyPoints: [
          "CSRF exploits **browser automatic cookie attachment**; XSS exploits **missing output encoding / unsafe DOM sinks**.",
          "If your site has XSS, attackers can read CSRF tokens from the DOM and fire authenticated `fetch()` calls—so preventing XSS is foundational.",
          "All experiments in this lab are 100% in-memory simulations; never send test payloads against external systems.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "security_architecture",
      scenarioKey: "cors-csrf-xss",
      stepLabels: [
        "Demonstrate non-browser curl bypassing CORS",
        "Harden CORS + Server Auth check",
        "Block CSRF with SameSite=Lax & CSRF token",
        "Neutralize XSS with encoding & strict CSP",
      ],
      challengeTargetSummary:
        "Observe curl bypassing CORS without server auth, mitigate CSRF via SameSite/token, and neutralize XSS via output encoding or CSP.",
      challengeValidationKey: "cors-csrf-xss-triad",
    },
    guidedSteps: [
      {
        id: "websec-step-1",
        title: "Prove CORS Never Stops Non-Browser Clients",
        instruction:
          "In the `CORS` tab with `Server Auth Check: OFF`, click `Test Non-Browser curl CLI`, then toggle `Server Auth Check: ON` and re-test.",
        recommendedAction: "Test `curl CLI` with Auth OFF, then turn Server Auth ON and test again.",
        observationPrompt:
          "With Server Auth OFF, `curl` ignores CORS completely and succeeds; only real server-side auth stops `curl`.",
      },
      {
        id: "websec-step-2",
        title: "Mitigate Cross-Site Request Forgery (CSRF)",
        instruction:
          "Switch to the `CSRF` tab, enable `Cookie SameSite: Lax` and `Anti-CSRF Token: ON`, and click `Simulate Cross-Site Form POST Attack`.",
        recommendedAction: "Enable SameSite=Lax + Anti-CSRF Token, then run the CSRF simulation.",
        observationPrompt:
          "Previously the attack succeeded silently; with `SameSite=Lax` + CSRF validation it is cleanly blocked.",
      },
      {
        id: "websec-step-3",
        title: "Neutralize XSS Beyond `HttpOnly`",
        instruction:
          "Switch to the `XSS` tab, test with only `HttpOnly: ON` first, then enable `Output Encoding: ON` and `Strict CSP: ON`.",
        recommendedAction: "Enable Output Encoding + Strict CSP and click `Simulate Untrusted Script Payload`.",
        observationPrompt:
          "`HttpOnly` alone still lets injected JS execute in-origin `fetch()` calls; Output Encoding + CSP neutralize script execution.",
      },
    ],
    experiments: [
      {
        id: "websec-exp-httponly-myth",
        title: "Why `HttpOnly` Alone Does Not Prevent XSS Impact",
        hypothesis:
          "Running `Simulate Untrusted Script Payload` with `HttpOnly: ON`, `Output Encoding: OFF`, and `CSP: OFF` still allows malicious JS to execute inside the DOM.",
        controlsToAdjust: ["XSS tab", "Output Encoding: OFF", "CSP: OFF", "HttpOnly: ON", "Simulate Payload"],
        expectedObservation:
          "Raw `document.cookie` string isn't read, yet JS executes in-origin and fires authenticated requests.",
        takeaway:
          "Output escaping + strict CSP stop XSS execution; `HttpOnly` is only a secondary containment layer.",
      },
      {
        id: "websec-exp-cors-wildcard",
        title: "Wildcard CORS vs Explicit Origin Allowlist",
        hypothesis:
          "Changing `Allow-Origin` from `*` to `https://app.bank.sim` blocks `https://evil.sim` browser JS from reading responses.",
        controlsToAdjust: ["CORS tab", "Compare Allow-Origin * vs https://app.bank.sim on Evil Browser Fetch"],
        expectedObservation:
          "Strict origin allowlist blocks untrusted cross-origin browser reads.",
        takeaway:
          "Always pin exact trusted origins in CORS rather than reflecting arbitrary `Origin` headers.",
      },
    ],
    failureScenarios: [
      {
        id: "websec-fail-cors-auth",
        title: "Treating CORS Origin Checks as API Authorization",
        trigger: "Team configures `Access-Control-Allow-Origin: https://app.company.com` on an internal admin endpoint but omits JWT/session checks.",
        impact: "Any attacker running `curl` or a backend script hits the endpoint directly with zero CORS friction.",
        mitigation: "Enforce strong authentication and authorization on every server endpoint independently of browser CORS headers.",
      },
      {
        id: "websec-fail-xss-bypasses-csrf",
        title: "Stored XSS Rendering CSRF Tokens Useless",
        trigger: "App checks CSRF tokens properly on every POST, but renders unsanitized user bios via `dangerouslySetInnerHTML`.",
        impact: "Injected script runs inside the app origin, reads the valid CSRF token from the DOM/meta tag, and submits forged actions.",
        mitigation: "Eliminate XSS via context-aware escaping, DOMPurify sanitization when HTML is required, and strict nonce-based CSP.",
      },
    ],
    challenge: {
      id: "websec-challenge",
      title: "Master the Web Security Triad (CORS, CSRF, XSS)",
      prompt:
        "Complete all three sandbox checks: (1) observe `curl` bypassing CORS when Server Auth is OFF, (2) block a CSRF attack with `SameSite=Lax` or anti-CSRF token, and (3) neutralize an XSS payload via Output Encoding or CSP.",
      hints: [
        "CORS tab: click `Test Non-Browser curl CLI` before enabling Server Auth.",
        "CSRF tab: toggle `Cookie SameSite: Lax` and click `Simulate Cross-Site Form POST Attack`.",
        "XSS tab: toggle `Output Encoding: ON` and click `Simulate Untrusted Script Payload`.",
      ],
      successMessage:
        "Web security triad verified! You cleanly separated CORS, CSRF, and XSS threat models and defenses.",
    },
    nodeExplanations: [
      {
        nodeId: "browser-sop",
        label: "Browser Security Boundary (SOP/CORS/CSP)",
        role: "Enforces Same-Origin Policy, CORS response visibility, SameSite cookie rules, and Content Security Policy.",
        healthyBehavior: "Blocks cross-origin JS reads (`CORS`), strips cross-site cookies (`SameSite=Lax`), and blocks inline scripts (`CSP`).",
        failureMode: "Cannot protect non-browser HTTP clients (`curl`) and fails if server returns `*` or omits CSP.",
        tuningTip: "Combine `SameSite=Lax`, strict origin allowlists, and nonce-based CSP (`script-src 'nonce-...'`).",
      },
      {
        nodeId: "origin-server",
        label: "Backend API Server",
        role: "Validates authentication tokens/sessions, anti-CSRF tokens, and HTML/JSON output encoding.",
        healthyBehavior: "Rejects unauthenticated `curl` calls (`401`), forged cross-site POSTs (`403`), and escapes untrusted user input.",
        failureMode: "Relying on CORS for security or rendering unescaped user input opens critical breaches.",
        tuningTip: "Set `X-Content-Type-Options: nosniff` and `Content-Type: application/json` on API endpoints.",
      },
    ],
    quiz: [
      {
        id: "websec-q1",
        conceptTag: "cors-not-auth",
        question: "Why does configuring `Access-Control-Allow-Origin: https://trusted.app` NOT protect an API endpoint from unauthorized access?",
        options: [
          {
            id: "a",
            text: "CORS is enforced solely by web browsers; attackers using `curl`, Python, or server scripts bypass CORS completely unless the API enforces authentication.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Browsers delete HTTPS encryption whenever CORS headers exist.",
            whyWrong: "TLS continues working normally with CORS.",
          },
          {
            id: "c",
            text: "CORS only applies to SQL databases, not HTTP APIs.",
            whyWrong: "CORS is strictly an HTTP browser header mechanism.",
          },
          {
            id: "d",
            text: "CORS automatically logs every user in as admin.",
            whyWrong: "CORS neither authenticates nor elevates roles.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "CORS relaxes Same-Origin Policy *reads* inside a browser; server authentication and authorization remain mandatory.",
      },
      {
        id: "websec-q2",
        conceptTag: "csrf-vs-xss",
        question: "What is the key difference between CSRF and XSS?",
        options: [
          {
            id: "a",
            text: "CSRF tricks a victim's browser on an *attacker* origin into firing requests that auto-attach ambient cookies; XSS executes attacker JavaScript *inside* the victim's own origin.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "CSRF only affects PostgreSQL while XSS only affects Redis.",
            whyWrong: "Both are web browser/application vulnerabilities.",
          },
          {
            id: "c",
            text: "XSS is blocked automatically by `SameSite=Lax` cookies.",
            whyWrong: "`SameSite` mitigates CSRF, NOT XSS.",
          },
          {
            id: "d",
            text: "CSRF allows reading any data from `document.cookie` cross-origin.",
            whyWrong: "CSRF is blind request forgery (write/action abuse); XSS runs JS inside the origin.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Because XSS executes inside your origin, it bypasses both SOP and CSRF tokens.",
      },
      {
        id: "websec-q3",
        conceptTag: "csrf-defense",
        question: "Which combination robustly defends cookie-authenticated state-changing endpoints against CSRF?",
        options: [
          {
            id: "a",
            text: "`SameSite=Lax` (or `Strict`) session cookies paired with unguessable per-session/per-request anti-CSRF tokens (or custom headers verified server-side).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Using `GET` requests for money transfers instead of `POST`.",
            whyWrong: "`GET` state changes are even easier to forge via `<img>` tags and violate HTTP safety.",
          },
          {
            id: "c",
            text: "Setting `Access-Control-Allow-Origin: *`.",
            whyWrong: "Wildcard CORS does not block cross-site HTML `<form>` POSTs.",
          },
          {
            id: "d",
            text: "Disabling TLS certificates.",
            whyWrong: "Disabling TLS breaks transport security.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Defense-in-depth pairs `SameSite=Lax` with synchronizer CSRF tokens and `Sec-Fetch-Site` checks.",
      },
      {
        id: "websec-q4",
        conceptTag: "xss-defense",
        question: "What is the primary root-cause defense against Cross-Site Scripting (XSS)?",
        options: [
          {
            id: "a",
            text: "Context-aware output encoding/escaping (e.g., React JSX escaping / safe DOM APIs rather than raw `innerHTML`) backed by a strict Content Security Policy (CSP).",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Setting `SameSite=None` on cookies.",
            whyWrong: "`SameSite=None` weakens CSRF protection and does not stop XSS.",
          },
          {
            id: "c",
            text: "Relying exclusively on `HttpOnly` while rendering raw unescaped `<script>` tags.",
            whyWrong: "XSS scripts can still call your API via `fetch()` in-origin even when `HttpOnly` hides the raw cookie string.",
          },
          {
            id: "d",
            text: "Adding a CORS preflight header.",
            whyWrong: "XSS executes same-origin, where CORS does not apply.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "OWASP XSS Prevention emphasizes strict context-aware encoding/sanitization plus CSP defense-in-depth.",
      },
      {
        id: "websec-q5",
        conceptTag: "cors-preflight",
        question: "Why do browsers send an `OPTIONS` preflight request before sending `Content-Type: application/json` with `Authorization: Bearer ...` cross-origin?",
        options: [
          {
            id: "a",
            text: "Non-simple headers/content-types require explicit server CORS permission (`Access-Control-Allow-*`) before the browser dispatches the actual request.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "To compress the JSON payload into binary Protobuf.",
            whyWrong: "Preflight is an authorization-policy handshake for the browser, not compression.",
          },
          {
            id: "c",
            text: "To bypass server authentication checks.",
            whyWrong: "Preflights never bypass server auth.",
          },
          {
            id: "d",
            text: "Because `OPTIONS` returns the database schema.",
            whyWrong: "`OPTIONS` returns only CORS capability headers.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Preflight protects legacy servers that were never designed to receive custom cross-origin headers or JSON bodies.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Modern SPA + Backend API (`SameSite=Lax` + CORS Allowlist + CSP)",
        scenario:
          "Enforces exact frontend origin allowlists in CORS, `SameSite=Lax` + CSRF headers for cookie routes, and nonce-based CSP + JSX auto-escaping.",
        whyItFits:
          "Separates cross-origin read control, CSRF immunity, and script-injection defense into clean orthogonal layers.",
      },
      {
        system: "OWASP ASVS Web Application Hardening",
        scenario:
          "Audits web APIs for missing server auth behind CORS, `Sec-Fetch-Site` / CSRF token validation, and unsafe DOM sinks.",
        whyItFits:
          "Directly catches the top three browser-boundary misconceptions in security reviews.",
      },
    ],
    tradeOffs: {
      pros: [
        "Clear separation of CORS, CSRF, and XSS prevents false confidence from misapplied headers.",
        "Defense-in-depth (`SameSite` + CSRF tokens, Output Encoding + CSP + `HttpOnly`) survives single-layer mistakes.",
      ],
      cons: [
        "Strict CSP (`script-src 'nonce-...'`) requires discipline with inline scripts, third-party embeds, and analytics widgets.",
        "`SameSite=Lax` / `Strict` cookies require careful design around cross-domain SSO or embedded iframe workflows.",
      ],
      useWhen:
        "Building any browser-facing web application, API gateway, or OAuth callback endpoint.",
      avoidWhen:
        "Never assume CORS protects server endpoints or that `HttpOnly` makes DOM XSS harmless.",
    },
    commonMisconceptions: [
      {
        misconception: "CORS protects my backend API from unauthorized callers.",
        reality: "CORS is enforced only by web browsers; `curl`, Postman, and attacker scripts ignore CORS headers completely.",
      },
      {
        misconception: "Adding `HttpOnly` to cookies makes XSS harmless.",
        reality: "XSS running inside your origin can still invoke authenticated API endpoints directly via `fetch()` without reading `document.cookie`.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "100% self-contained in-memory browser security model; zero real network requests or live DOM `eval` / script injection occurs.",
        "Assumes standard modern browser enforcement of Same-Origin Policy, `SameSite`, and CSP Level 2+ directives.",
      ],
      limitations: [
        "Simplifies CORS preflight caching (`Access-Control-Max-Age`), Fetch Metadata (`Sec-Fetch-Site`), and DOMPurify sanitization nuances.",
        "Does not simulate Subresource Integrity (SRI), Trusted Types, or DOM-based XSS sink parsing.",
      ],
      disclaimer:
        "Self-contained educational browser threat simulator; follow OWASP Cheat Sheets for production HTTP header and escaping configurations.",
    },
    keyTakeaways: [
      "CORS governs cross-origin browser JS reads—it is NOT authentication or authorization.",
      "CSRF abuses ambient cookies cross-site; defeat it with `SameSite=Lax/Strict` + anti-CSRF tokens.",
      "XSS executes JS inside your origin; defeat it with context-aware output encoding + strict CSP.",
    ],
    glossaryTermIds: ["cors", "csrf", "xss", "session-cookie"],
    references: [
      {
        id: "ref-owasp-csrf",
        title: "OWASP Cross-Site Request Forgery Prevention Cheat Sheet",
        source: "OWASP Foundation",
        url: "https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html",
        kind: "documentation",
        note: "Covers `SameSite`, synchronizer tokens, custom headers, and Fetch Metadata defenses.",
      },
      {
        id: "ref-mdn-cors",
        title: "MDN Web Docs: Cross-Origin Resource Sharing (CORS)",
        source: "Mozilla / WHATWG Fetch Standard",
        url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS",
        kind: "documentation",
        note: "Explains Same-Origin Policy, simple vs preflighted requests, and credentialed CORS rules.",
      },
    ],
  },

  // =========================================================================
  // 79. API Security and Rate Limiting
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t10-79-api-security-and-rate-limiting",
    slug: "api-security-and-rate-limiting",
    trackId: "track-10",
    trackSlug: "security-and-authentication",
    number: 79,
    order: 7,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 20,
    prerequisites: ["t8-57-rate-limiting", "t10-77-rbac-vs-abac"],
    tags: ["api-security", "rate-limiting", "brute-force", "load-shedding", "gateway"],
    title: "API Security and Rate Limiting",
    subtitle: "Defending auth & API origins from credential stuffing, burst floods, and resource exhaustion",
    summary:
      "Defend `auth-service` and `identity-db` against a 200 RPS bursty credential-stuffing surge in a live DES 3D topology by tuning gateway rate-limiting strategies (`sliding_window`) and adaptive load shedding.",
    learningObjectives: [
      "Explain how API rate limiting, schema/payload bounds, and load shedding mitigate brute-force login, credential stuffing, and denial-of-wallet/DoS floods.",
      "Compare edge admission throttling (`429`) against queue-based overload shedding (`503`) during sudden traffic bursts.",
      "Configure `sec-gateway` with `sliding_window` and Load Shedding ON so protected origin latency stays <= 60 ms p95 even under a 200 RPS surge.",
    ],
    theorySections: [
      {
        id: "apisec-abuse-vectors",
        heading: "Why Rate Limiting & Resource Quotas Are Core API Security Controls",
        summary:
          "OWASP API4 (Unrestricted Resource Consumption) turns missing quotas into brute-force breaches and availability outages.",
        body: "Authentication alone does not stop attackers from hammering `/login`, `/otp/verify`, or expensive search endpoints at thousands of RPS. Without per-IP, per-account, and per-tenant quotas (**OWASP API4:2023 Unrestricted Resource Consumption**), attackers run credential stuffing, enumeration, and asymmetric CPU exhaustion (e.g., triggering costly `bcrypt`/`argon2` password hashing on `auth-service` and exhausting `identity-db` connections). Placing a fast edge gateway (`sec-gateway`) in front of `auth-service` rejects excess calls in ~4 ms before expensive hashing or SQL queries execute.",
        keyPoints: [
          "Separate *identity/account* limits (e.g., 5 failed logins/min per email) from *IP/subnet* limits to avoid locking out shared corporate NATs easily.",
          "Combine rate limiting (quota per identity) with **load shedding** (global saturation backstop) so distributed botnets across thousands of IPs still cannot collapse `identity-db`.",
          "Always enforce strict request body size limits, pagination max bounds, and timeouts at the gateway.",
        ],
      },
      {
        id: "apisec-sliding-vs-fixed",
        heading: "Sliding Window Precision & Protecting Downstream Latency",
        summary:
          "Sliding Window counters eliminate Fixed Window 2x boundary bursts while Load Shedding bounds gateway queues.",
        body: "In the `sec-api-gateway-ratelimit` topology, `client-edge` emits bursty traffic averaging 200 RPS (spiking to 280 RPS every 900 ms) against a 130 req/s gateway limit. With `fixed_window`, boundary edges let up to 2x quota slip into `auth-service` and `identity-db` simultaneously; if `sec-gateway` queues excess spikes with `Load Shedding: OFF`, tail latency climbs as requests wait in line. Enabling **`sliding_window`** + **`Load Shedding: ON`** keeps `sec-gateway` queues shallow (`<= 12`) and holds end-to-end p95 latency below `60 ms` for admitted requests even during an active flood.",
        keyPoints: [
          "Return `429 Too Many Requests` with `Retry-After` cleanly; never leak stack traces or internal user-existence hints on auth throttling.",
          "Notice that intentional `429`/`503` rejections raise total rejected count—what matters during an attack surge is protecting admitted-request latency (`p95 <= 60 ms`) and preventing `identity-db` exhaustion!",
          "Pair edge rate limits with WAF rules, bot challenges, and exponential login lockouts/CAPTCHAs at real perimeter gateways.",
        ],
      },
    ],
    visualization: {
      kind: "des_topology",
      presetKey: "sec-api-gateway-ratelimit",
      defaultSeed: 6079,
      initialRps: 200,
      controls: {
        rpsRange: [80, 260, 20],
        presetsRps: [100, 160, 200, 240],
        allowRateLimitStrategy: true,
        allowLoadSheddingToggle: true,
      },
      challengeCriteria: {
        minSettledRequests: 35,
        maxP95LatencyMs: 60,
        maxQueueDepth: 12,
        requiredRateLimitStrategy: "sliding_window",
        requiredLoadSheddingEnabled: true,
      },
      accentMetricLabel: "Protected Origin Latency",
    },
    guidedSteps: [
      {
        id: "apisec-step-1",
        title: "Observe Baseline Surge Under Fixed Window",
        instruction:
          "Run the simulation at the default 200 RPS with `fixed_window` and `Load Shedding: OFF` until 35+ requests settle.",
        recommendedAction: "Click Play at default settings and monitor Queue Depth and p95 latency.",
        observationPrompt:
          "Periodic 1.4x bursts push through boundary edges, inflating gateway/service queueing.",
      },
      {
        id: "apisec-step-2",
        title: "Enable Sliding Window + Load Shedding Protection",
        instruction:
          "Switch Rate Limit Strategy to `sliding_window`, toggle `Load Shedding: ON`, reset metrics, and run 35+ requests.",
        recommendedAction:
          "Select `sliding_window`, enable `Load Shedding: ON`, click Reset, and Play.",
        observationPrompt:
          "`sec-gateway` absorbs the 200 RPS burst cleanly, keeping Queue Depth <= 12 and admitted p95 latency <= 60 ms.",
      },
    ],
    experiments: [
      {
        id: "apisec-exp-normal-vs-surge",
        title: "Legitimate Baseline (100 RPS) vs Attack Surge (240 RPS)",
        hypothesis:
          "At 100 RPS (below the 130/s cap), almost zero requests are rejected; at 240 RPS, `sec-gateway` sheds/throttles excess traffic while keeping `identity-db` queue depth near 0.",
        controlsToAdjust: ["RPS -> 100 vs 240", "Strategy -> sliding_window", "Load Shedding -> ON"],
        expectedObservation:
          "Origin p95 latency stays below 60 ms in both runs even though offered traffic more than doubled.",
        takeaway:
          "Well-configured edge rate limiting + load shedding preserves service SLOs for real users during abusive traffic floods.",
      },
      {
        id: "apisec-exp-leaky-smoothing",
        title: "Pacing Auth Hashing Downstream with Leaky Bucket",
        hypothesis:
          "Switching to `leaky_bucket` caps outflow to a steady 125 req/s stream regardless of burst arrivals.",
        controlsToAdjust: ["RPS -> 200", "Strategy -> leaky_bucket"],
        expectedObservation:
          "Downstream `auth-service` receives smoothed arrivals at the cost of slight queue buffering at `sec-gateway`.",
        takeaway:
          "Leaky Bucket protects CPU-bound hashing endpoints (`bcrypt`/`argon2`) from microburst spikes.",
      },
    ],
    failureScenarios: [
      {
        id: "apisec-fail-credential-stuffing",
        title: "Credential Stuffing Exhausting `bcrypt` CPU & `identity-db`",
        trigger: "Distributed botnet blasts `/api/login` with leaked username/password lists at 200+ RPS without rate limiting.",
        impact: "Every password check burns ~50–100 ms of CPU (`bcrypt`), starving legitimate logins and exhausting DB connections.",
        mitigation: "Enforce per-IP + per-account sliding-window rate limits at the edge gateway, add global load shedding, and monitor `429` spikes.",
      },
      {
        id: "apisec-fail-ip-spoof",
        title: "Rate-Limit Bypass via Untrusted `X-Forwarded-For` Spoofing",
        trigger: "Gateway keys rate limits on the leftmost `X-Forwarded-For` header supplied directly by clients.",
        impact: "Attacker rotates fake `X-Forwarded-For: 1.2.3.X` headers on every call and bypasses IP limits entirely.",
        mitigation: "Extract client IP strictly from the trusted reverse-proxy socket/rightmost trusted hop, and combine with API-key/account quotas.",
      },
    ],
    challenge: {
      id: "apisec-challenge",
      title: "Harden Security Gateway Against 200 RPS Surge",
      prompt:
        "Configure `sec-gateway` with `sliding_window` and `Load Shedding: ON` under the 200 RPS flood so >= 35 requests settle with `p95 <= 60 ms` and `Queue Depth <= 12`.",
      hints: [
        "Set Rate Limit Strategy to `sliding_window` and toggle `Load Shedding: ON`.",
        "Click Reset and Play until 35+ requests settle.",
      ],
      successMessage:
        "Gateway hardened! Sliding-window rate limiting + load shedding kept protected origin latency <= 60 ms under surge.",
    },
    nodeExplanations: [
      {
        nodeId: "sec-gateway",
        label: "Security API Gateway",
        role: "Enforces edge rate limits (`130/s`), request validation, and load shedding (`maxQueueRatio = 0.45`) before upstream execution.",
        healthyBehavior: "Rejects flood traffic in ~4 ms (`429`/`503`), shielding `auth-service` and `identity-db`.",
        failureMode: "With `fixed_window` and Load Shedding OFF, burst spikes queue up and inflate tail latency.",
        tuningTip: "Use Redis Lua atomic sliding-window counters across distributed gateway pods and never trust raw client `X-Forwarded-For`.",
      },
      {
        nodeId: "auth-service",
        label: "Auth & Orders API",
        role: "CPU-sensitive authentication & business service (10 slots, ~12 ms mean latency).",
        healthyBehavior: "Processes admitted requests fast without thread-pool starvation.",
        failureMode: "Unthrottled credential-stuffing or expensive query floods saturate all 10 slots quickly.",
        tuningTip: "Keep authentication checks isolated behind edge quotas and per-account backoff.",
      },
      {
        nodeId: "identity-db",
        label: "Identity DB",
        role: "Authoritative credential & session store (8 slots, 6 ms latency).",
        healthyBehavior: "Remains calm with minimal queue depth while the gateway absorbs bursts.",
        failureMode: "Direct exposure to unthrottled bursts causes connection-pool exhaustion.",
        tuningTip: "Never expose internal databases directly to public traffic; route strictly via gateway + pooled services.",
      },
    ],
    quiz: [
      {
        id: "apisec-q1",
        conceptTag: "owasp-api4",
        question: "Why is edge rate limiting essential even on endpoints that already require a valid password or API key?",
        options: [
          {
            id: "a",
            text: "To stop brute-force guessing, credential stuffing, and expensive CPU/DB resource exhaustion (OWASP API4) before downstream work runs.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Because rate limiting replaces password hashing completely.",
            whyWrong: "Strong adaptive password hashing (`argon2id`/`bcrypt`) is still mandatory.",
          },
          {
            id: "c",
            text: "Because TLS encryption stops working above 100 RPS.",
            whyWrong: "TLS scales far beyond 100 RPS; the bottleneck is application/DB abuse.",
          },
          {
            id: "d",
            text: "To allow unlimited scraping by automated bots.",
            whyWrong: "Rate limiting restricts scraping and abuse.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Password verification and database lookups are orders of magnitude costlier than rejecting excess calls at the gateway.",
      },
      {
        id: "apisec-q2",
        conceptTag: "xff-spoofing",
        question: "An attacker bypasses your IP rate limiter simply by sending `X-Forwarded-For: 10.0.0.<random>` on every request. Why did this succeed?",
        options: [
          {
            id: "a",
            text: "The gateway trusted an unstripped client-supplied `X-Forwarded-For` header instead of using the actual TCP peer IP from trusted proxy hops.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Sliding window algorithms ignore IPv4 addresses.",
            whyWrong: "The flaw is IP extraction trust, not the window algorithm.",
          },
          {
            id: "c",
            text: "HTTP `429` status codes allow unlimited retries automatically.",
            whyWrong: "429 is a rejection response.",
          },
          {
            id: "d",
            text: "JSON payloads override IP headers.",
            whyWrong: "Header trust misconfiguration caused the bypass.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Always strip/overwrite untrusted `X-Forwarded-For` at the edge load balancer and read only from known trusted proxy hops.",
      },
      {
        id: "apisec-q3",
        conceptTag: "rate-limit-vs-shedding",
        question: "How do API Rate Limiting and Adaptive Load Shedding complement each other during a distributed botnet attack?",
        options: [
          {
            id: "a",
            text: "Per-identity/IP rate limiting throttles individual abusive actors (`429`), while global load shedding caps total gateway saturation (`503`) if thousands of IPs attack simultaneously.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Load shedding grants admin tokens to fast callers.",
            whyWrong: "Load shedding sheds excess traffic when queues saturate.",
          },
          {
            id: "c",
            text: "Rate limiting runs only on the client browser via CSS.",
            whyWrong: "Rate limiting must be enforced server/gateway-side.",
          },
          {
            id: "d",
            text: "They are identical names for CORS headers.",
            whyWrong: "Neither is related to CORS.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "A distributed botnet stays under per-IP thresholds on each IP, so global load shedding is your essential last-resort safety valve.",
      },
      {
        id: "apisec-q4",
        conceptTag: "enumeration-leak",
        question: "On a `/login` endpoint, what security mistake occurs if throttling says 'Too many failed passwords for existing user alice@example.com' vs unknown emails?",
        options: [
          {
            id: "a",
            text: "Account enumeration: attackers can probe emails to discover which accounts exist on the platform.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Vector clock conflict.",
            whyWrong: "Unrelated to causality tracking.",
          },
          {
            id: "c",
            text: "LSM compaction write stall.",
            whyWrong: "Unrelated to storage compaction.",
          },
          {
            id: "d",
            text: "mTLS certificate pinning.",
            whyWrong: "Unrelated to TLS client certificates.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Return uniform error messages and apply consistent timing/rate limits regardless of whether an email exists.",
      },
      {
        id: "apisec-q5",
        conceptTag: "schema-bounds",
        question: "Beyond request rate (`RPS`), what additional input limits prevent API Resource Consumption attacks (OWASP API4)?",
        options: [
          {
            id: "a",
            text: "Max payload byte size, bounded `limit`/`pageSize` pagination caps, GraphQL query depth/cost limits, and strict upstream timeouts.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Allowing `pageSize=10000000` so clients need fewer requests.",
            whyWrong: "Unbounded pagination lets a single request OOM the server or lock the DB.",
          },
          {
            id: "c",
            text: "Disabling TLS timeouts.",
            whyWrong: "Missing timeouts invite Slowloris connection-exhaustion attacks.",
          },
          {
            id: "d",
            text: "Accepting arbitrary unvalidated nested JSON arrays.",
            whyWrong: "Deeply nested JSON can exhaust parser stack/CPU.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Cost-based and size-bounded controls prevent a single heavy request from bypassing RPS-only limits.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Cloudflare / Envoy / Kong Security Gateways",
        scenario:
          "Combines distributed sliding-window rate limits, payload size caps, WAF signatures, and adaptive concurrency shedding at edge PoPs.",
        whyItFits:
          "Terminates abusive surges milliseconds from the user before origin compute or databases feel pressure.",
      },
      {
        system: "GitHub & Stripe Public APIs",
        scenario:
          "Returns standardized `RateLimit-*` / `Retry-After` headers and separates unauthenticated IP quotas from authenticated token quotas.",
        whyItFits:
          "Communicates clear budgets to legitimate integrations while isolating abusive callers cleanly.",
      },
    ],
    tradeOffs: {
      pros: [
        "Protects origin CPU/DB pools from brute force, scraping, and DoS surges with low edge overhead.",
        "Pairing sliding-window rate limits with load shedding maintains healthy tail latency for admitted traffic.",
      ],
      cons: [
        "Overly strict IP limits can throttle legitimate users sharing corporate or mobile NAT gateways.",
        "Distributed exact sliding-window counters add Redis round-trip overhead unless using local approximate token buckets + async sync.",
      ],
      useWhen:
        "Exposing any public or partner API, especially auth, search, payment, or expensive AI/export endpoints.",
      avoidWhen:
        "Relying on client-side throttling alone or keying IP limits on unverified request headers.",
    },
    commonMisconceptions: [
      {
        misconception: "Rate limiting by IP alone stops distributed credential stuffing.",
        reality: "Botnets spread requests across thousands of residential IPs; combine IP limits with per-account limits, bot signals, and load shedding.",
      },
      {
        misconception: "High `429` counts mean the rate limiter is broken.",
        reality: "During an attack surge, `429` rejections prove the gateway is successfully protecting the origin!",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Self-contained DES traffic model simulating a 200 RPS bursty load against a `130 req/s` gateway cap and `auth-service` + `identity-db`.",
        "Does not issue real HTTP packets or attack traffic.",
      ],
      limitations: [
        "Models single aggregate gateway quota rather than per-IP vs per-account multi-key buckets or distributed Redis synchronization lag.",
        "Does not model TLS termination CPU, WAF regex inspection, or bot-challenge latency overhead.",
      ],
      disclaimer:
        "Educational DES security-gateway model; production APIs must pair edge rate limiting with auth/authz, schema validation, and WAF controls.",
    },
    keyTakeaways: [
      "Rate limiting and load shedding are vital security defenses against brute force, scraping, and OWASP API4 resource exhaustion.",
      "Combine per-identity/IP quotas with global load shedding and strict payload/pagination bounds.",
      "Never trust raw client `X-Forwarded-For` headers when extracting client IPs.",
    ],
    glossaryTermIds: ["rate-limiting", "api-gateway", "load-shedding"],
    references: [
      {
        id: "ref-owasp-api4",
        title: "OWASP API Security Top 10 — API4:2023 Unrestricted Resource Consumption",
        source: "OWASP Foundation",
        url: "https://owasp.org/API-Security/",
        kind: "documentation",
        note: "Details rate limiting, payload bounds, and execution cost protections for API security.",
      },
      {
        id: "ref-rfc6585",
        title: "RFC 6585: Additional HTTP Status Codes (429 Too Many Requests)",
        source: "IETF",
        url: "https://www.rfc-editor.org/rfc/rfc6585",
        kind: "rfc",
        note: "Standardizes HTTP `429 Too Many Requests` and `Retry-After` signaling.",
      },
    ],
  },

  // =========================================================================
  // 80. Zero Trust and mTLS
  // =========================================================================
  {
    schemaVersion: LEARNING_SCHEMA_VERSION,
    id: "t10-80-zero-trust-and-mtls",
    slug: "zero-trust-and-mtls",
    trackId: "track-10",
    trackSlug: "security-and-authentication",
    number: 80,
    order: 8,
    status: "published",
    difficulty: "advanced",
    estimatedMinutes: 22,
    prerequisites: ["t1-06-https-and-tls", "t10-77-rbac-vs-abac"],
    tags: ["zero-trust", "mtls", "spiffe", "service-mesh", "lateral-movement"],
    title: "Zero Trust and mTLS",
    subtitle: "Replacing implicit perimeter trust with mutual X.509 identity, service policy, and CA trust assumptions",
    summary:
      "Contrast Castle-and-Moat VPC trust against Zero Trust + Mutual TLS: watch a compromised analytics pod move laterally inside an unauthenticated perimeter, then stop it using mTLS workload certificates and explicit policy.",
    learningObjectives: [
      "Explain why Zero Trust assumes the internal network is already untrusted ('never trust, always verify') to contain lateral movement.",
      "Trace a Mutual TLS (mTLS) two-way X.509 handshake where both server and client workloads prove cryptographic identity (e.g., SPIFFE IDs).",
      "Identify the explicit trust assumptions of mTLS and Zero Trust (Root CA integrity, short-lived key rotation, clock accuracy, and revocation).",
    ],
    theorySections: [
      {
        id: "zt-perimeter-vs-zerotrust",
        heading: "Castle-and-Moat Perimeters vs. Zero Trust Architecture",
        summary:
          "Once an attacker breaches one internal pod in a perimeter model, flat subnet trust enables unrestricted lateral movement.",
        body: "Traditional **Castle-and-Moat** security defends the outer firewall/VPN while treating everything inside `10.0.0.0/8` as friendly—running plaintext HTTP or unauthenticated internal gRPC. If a single low-privilege service (`analytics-pod`) is compromised via SSRF or a dependency bug, it can reach `payments-ledger` directly inside the VPC. **Zero Trust Architecture** (`NIST SP 800-207`) eliminates implicit trust based on IP address or network location: every single request—east-west or north-south—must authenticate cryptographically, encrypt in transit, and pass explicit least-privilege authorization.",
        keyPoints: [
          "IP addresses are weak ephemeral identities in Kubernetes/cloud autoscaling; cryptographic workload identity (SPIFFE) travels with the service.",
          "Authentication alone (`mTLS`) isn't enough—an authenticated `analytics-pod` cert still needs an authorization policy denying access to `payments-ledger`.",
          "Zero Trust limits blast radius rather than assuming perimeter firewalls can stop 100% of initial breaches.",
        ],
      },
      {
        id: "zt-mtls-and-assumptions",
        heading: "Mutual TLS (mTLS) Handshake & Explicit Trust Assumptions",
        summary:
          "mTLS authenticates both endpoints via X.509 certificates, resting on CA security, automated rotation, and revocation.",
        body: "In standard HTTPS (1-way TLS), only the server presents a certificate; the client stays anonymous at the TLS layer. In **Mutual TLS (mTLS)**, during the TLS 1.3 handshake (`Certificate` + `CertificateVerify`), the server requests and verifies the **client's X.509 certificate** (e.g., SPIFFE SVID `spiffe://prod.mesh/ns/checkout/sa/api`) against a trusted mesh Root/Intermediate CA. Critically, mTLS is not magic—it relies on four explicit **trust assumptions**: (1) the Root/Intermediate CA signing key is strictly protected, (2) workload private keys are guarded and rotated automatically (e.g., 1–24 hour SVID TTLs via SPIRE/Istio), (3) node clocks are synced enough for `NotBefore`/`NotAfter` checks, and (4) compromised workloads are revoked via short TTLs or OCSP/CRL.",
        keyPoints: [
          "Short-lived automated certs (SPIFFE/SPIRE) eliminate manual certificate rotation outages and minimize key-theft impact.",
          "mTLS encrypts east-west traffic and proves workload identity, complementing (not replacing) end-user JWT/OIDC tokens.",
          "Expired or untrusted-CA certs abort at the TLS layer before application code parses a single HTTP byte.",
        ],
      },
    ],
    visualization: {
      kind: "step_visualizer",
      visualizerType: "security_architecture",
      scenarioKey: "zero-trust-mtls",
      stepLabels: [
        "Exploit flat Perimeter trust via lateral movement",
        "Enable Zero Trust + mTLS enforcement",
        "Inspect expired/untrusted cert rejections",
        "Verify legitimate SPIFFE identity + policy allow",
      ],
      challengeTargetSummary:
        "Observe lateral movement breach in Perimeter mode, then switch to Zero Trust + mTLS to block the compromised pod while allowing valid checkout-api.",
      challengeValidationKey: "zero-trust-mtls-policy",
    },
    guidedSteps: [
      {
        id: "zt-step-1",
        title: "Expose Perimeter Lateral Movement",
        instruction:
          "In `Perimeter Castle-and-Moat` mode, click `Simulate Lateral Move (from compromised-analytics-pod)`.",
        recommendedAction: "Click `Simulate Lateral Move (from compromised-analytics-pod)`.",
        observationPrompt:
          "Because internal VPC traffic trusts IP location implicitly, `compromised-analytics-pod` accesses `payments-ledger` unchallenged!",
      },
      {
        id: "zt-step-2",
        title: "Block Lateral Movement with Zero Trust + mTLS",
        instruction:
          "Switch to `Zero Trust + mTLS`, then click `Simulate Lateral Move (from compromised-analytics-pod)` again.",
        recommendedAction: "Select `Zero Trust + mTLS` and repeat `Simulate Lateral Move`.",
        observationPrompt:
          "Even though `analytics-pod` holds a valid mesh cert, the Zero Trust policy checks its SPIFFE identity and denies access to `payments-ledger`.",
      },
      {
        id: "zt-step-3",
        title: "Verify Legitimate mTLS Workload & Failure Cases",
        instruction:
          "Test `Expired Cert` or `Untrusted CA` on `checkout-api`, then select `Valid SPIFFE SVID` and call `payments-ledger`.",
        recommendedAction: "Select `Valid SPIFFE SVID` and click `Call payments-ledger (from checkout-api)`.",
        observationPrompt:
          "Mutual TLS handshake + SPIFFE authorization allow `checkout-api` cleanly while rejecting invalid certificates.",
      },
    ],
    experiments: [
      {
        id: "zt-exp-cert-failures",
        title: "Handshake Failures: Missing, Expired & Untrusted-CA Certs",
        hypothesis:
          "Under `Zero Trust + mTLS`, switching `checkout-api` cert to `No Client Cert`, `Expired Cert`, or `Untrusted CA` aborts the TLS handshake before reaching application logic.",
        controlsToAdjust: ["Zero Trust + mTLS", "Cycle checkout-api Cert options", "Call payments-ledger"],
        expectedObservation:
          "Every invalid certificate state fails immediately at the TLS verification step.",
        takeaway:
          "Automated short-lived cert rotation (e.g., SPIRE/cert-manager) is critical so expired certs don't cause self-inflicted production outages.",
      },
      {
        id: "zt-exp-authn-vs-authz",
        title: "Why Valid Mesh Cert != Authorized Access",
        hypothesis:
          "`compromised-analytics-pod` has a valid mesh-signed certificate, yet Zero Trust still blocks it because mTLS identity is evaluated against an explicit service allowlist.",
        controlsToAdjust: ["Zero Trust + mTLS", "Simulate Lateral Move"],
        expectedObservation:
          "Event log notes valid cert authentication followed by Zero Trust Policy denial.",
        takeaway:
          "Always pair mTLS workload authentication with least-privilege service-to-service authorization rules.",
      },
    ],
    failureScenarios: [
      {
        id: "zt-fail-expired-mesh-ca",
        title: "Mesh-Wide Outage from Expired Intermediate CA or Failed Cert Rotation",
        trigger: "Control plane cert-issuer crashes or clock skew hits nodes before 24-hour SVID certs renew.",
        impact: "All east-west mTLS handshakes fail simultaneously across microservices.",
        mitigation: "Monitor certificate expiry SLIs (renew at 50% TTL), alert well ahead of CA expiration, and run redundant HA CA signers.",
      },
      {
        id: "zt-fail-ca-compromise",
        title: "Root CA Compromise Undermining All mTLS Trust",
        trigger: "Attacker exfiltrates the cluster's Root/Intermediate CA private key.",
        impact: "Attacker can forge arbitrary `spiffe://mesh/checkout-api` certs, breaking Zero Trust identity guarantees.",
        mitigation: "Keep Root CA offline/HSM-backed, issue short-lived Intermediate CAs, and automate emergency CA rotation.",
      },
    ],
    challenge: {
      id: "zt-challenge",
      title: "Contain Lateral Movement with Zero Trust & mTLS",
      prompt:
        "Demonstrate a lateral movement breach in `Perimeter Castle-and-Moat`, then switch to `Zero Trust + mTLS` to block `compromised-analytics-pod` while allowing `checkout-api` with a `Valid SPIFFE SVID`.",
      hints: [
        "1) In `Perimeter Castle-and-Moat`, click `Simulate Lateral Move`.",
        "2) Switch to `Zero Trust + mTLS`, click `Simulate Lateral Move` (blocked), then with `Valid SPIFFE SVID` click `Call payments-ledger (from checkout-api)`.",
      ],
      successMessage:
        "Zero Trust verified! Mutual TLS identity + service authorization blocked lateral movement cleanly.",
    },
    nodeExplanations: [
      {
        nodeId: "checkout-api",
        label: "Authorized Workload (checkout-api)",
        role: "Legitimate service holding SPIFFE ID `spiffe://mesh/checkout-api` signed by the mesh CA.",
        healthyBehavior: "Completes 2-way mTLS handshake and passes service policy to reach `payments-ledger`.",
        failureMode: "Fails TLS handshake immediately if its SVID expires or comes from an untrusted CA.",
        tuningTip: "Automate SVID rotation well before `NotAfter` (e.g., renew at half-life) and reuse pooled HTTP/2/gRPC mTLS connections.",
      },
      {
        nodeId: "payments-ledger",
        label: "Protected Payments Ledger",
        role: "Sensitive backend enforcing mTLS peer verification and least-privilege workload allowlists.",
        healthyBehavior: "Accepts only CA-verified `checkout-api` connections and denies `analytics-pod`.",
        failureMode: "In Perimeter mode, trusts any internal VPC IP blindly, exposing itself to lateral movement.",
        tuningTip: "Combine workload mTLS with end-user JWT validation (layered identity) so compromised callers cannot forge arbitrary user actions.",
      },
    ],
    quiz: [
      {
        id: "zt-q1",
        conceptTag: "zero-trust-principle",
        question: "What core shift defines Zero Trust Architecture compared to traditional perimeter ('Castle-and-Moat') networking?",
        options: [
          {
            id: "a",
            text: "Never trust network location or internal VPC IPs implicitly; authenticate, encrypt, and authorize every request continuously.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "Remove all authentication checks once a packet passes the outer VPN firewall.",
            whyWrong: "That describes the legacy perimeter model Zero Trust replaces.",
          },
          {
            id: "c",
            text: "Disable TLS inside private data centers to save CPU.",
            whyWrong: "Zero Trust requires encryption in transit everywhere (e.g., mTLS).",
          },
          {
            id: "d",
            text: "Allow every pod to talk to every database over plaintext HTTP.",
            whyWrong: "Zero Trust enforces least-privilege east-west isolation.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "NIST SP 800-207 frames Zero Trust around assuming breach and verifying every transaction explicitly regardless of network origin.",
      },
      {
        id: "zt-q2",
        conceptTag: "mtls-handshake",
        question: "How does Mutual TLS (mTLS) differ from standard HTTPS (1-way TLS)?",
        options: [
          {
            id: "a",
            text: "Both the server AND the client present X.509 certificates signed by trusted CAs during the handshake, proving mutual cryptographic identity.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "mTLS skips server certificate checks completely.",
            whyWrong: "Both sides verify each other's certificate chains.",
          },
          {
            id: "c",
            text: "mTLS sends private keys in plaintext HTTP headers.",
            whyWrong: "Private keys never leave the workload; TLS uses asymmetric signatures (`CertificateVerify`).",
          },
          {
            id: "d",
            text: "mTLS replaces X.509 certificates with Base64URL passwords.",
            whyWrong: "mTLS uses X.509 PKI certificates.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Two-way authentication ensures `payments-ledger` knows cryptographically which microservice is calling it.",
      },
      {
        id: "zt-q3",
        conceptTag: "authn-vs-authz-mesh",
        question: "If `analytics-pod` holds a valid CA-signed mTLS certificate, why does a Zero Trust mesh still block it from calling `payments-ledger`?",
        options: [
          {
            id: "a",
            text: "mTLS only provides workload *authentication* (who you are); service *authorization* policy explicitly restricts `payments-ledger` to `spiffe://mesh/checkout-api`.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "TLS certificates expire after 1 millisecond.",
            whyWrong: "Short-lived SVIDs typically last hours.",
          },
          {
            id: "c",
            text: "mTLS blocks all JSON traffic.",
            whyWrong: "mTLS operates below HTTP/JSON at the transport layer.",
          },
          {
            id: "d",
            text: "Root CAs forbid two services from running in the same cluster.",
            whyWrong: "One CA signs certs for all services; policy engines separate privileges.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Never conflate valid cryptographic identity (mTLS) with permission to call sensitive services (authorization).",
      },
      {
        id: "zt-q4",
        conceptTag: "trust-assumptions",
        question: "Which critical trust assumption MUST hold for mTLS and Zero Trust workload identities to remain secure?",
        options: [
          {
            id: "a",
            text: "Mesh CA signing keys are protected, workload private keys are guarded/rotated rapidly, and clocks stay accurate for cert expiry checks.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "All pods share one permanent 10-year static private key checked into Git.",
            whyWrong: "Shared long-lived keys in Git break identity isolation completely.",
          },
          {
            id: "c",
            text: "Certificate expiration checks (`NotAfter`) are disabled in production.",
            whyWrong: "Short expiration windows are essential to bound stolen-key exposure.",
          },
          {
            id: "d",
            text: "No firewall or authorization rules exist anywhere.",
            whyWrong: "Zero Trust combines cryptographic identity with least-privilege policies.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "PKI security depends directly on CA key custody, workload key isolation, automated short-TTL rotation, and clock hygiene.",
      },
      {
        id: "zt-q5",
        conceptTag: "spiffe-svid",
        question: "Why do cloud-native service meshes use SPIFFE IDs (e.g., `spiffe://prod.mesh/ns/checkout/sa/api`) instead of IP addresses for service identity?",
        options: [
          {
            id: "a",
            text: "Container/pod IPs change constantly during autoscaling and restarts and can be reused across workloads, whereas SPIFFE URIs bind cryptographically to the attested service account.",
            whyWrong: undefined,
          },
          {
            id: "b",
            text: "IPv4 addresses cannot carry TCP traffic.",
            whyWrong: "IP handles routing, not stable workload identity.",
          },
          {
            id: "c",
            text: "SPIFFE IDs compress database indexes automatically.",
            whyWrong: "SPIFFE is an identity standard, not storage compression.",
          },
          {
            id: "d",
            text: "SPIFFE removes the need for TLS encryption.",
            whyWrong: "SPIFFE SVIDs are commonly X.509 certs used inside mTLS.",
          },
        ],
        correctOptionId: "a",
        explanation:
          "Decoupling identity from ephemeral network IPs makes Zero Trust policies resilient to dynamic cloud scheduling.",
      },
    ],
    realWorldUseCases: [
      {
        system: "Istio / Linkerd Service Mesh & SPIFFE/SPIRE",
        scenario:
          "Sidecar proxies or ambient meshes automatically issue short-lived X.509 SVIDs and enforce mTLS + `AuthorizationPolicy` across Kubernetes pods.",
        whyItFits:
          "Delivers Zero Trust encryption and identity without requiring every microservice team to manage TLS sockets manually.",
      },
      {
        system: "Google BeyondCorp / Zero Trust Enterprise Access",
        scenario:
          "Replaces legacy corporate VPN perimeter trust with per-request device-cert + user-identity verification at identity-aware proxies.",
        whyItFits:
          "Protects internal tools uniformly whether engineers connect from an office desk or a coffee shop.",
      },
    ],
    tradeOffs: {
      pros: [
        "Contains lateral movement blast radius even if one internal pod or perimeter control is breached.",
        "Encrypts and mutually authenticates all east-west microservice traffic independently of ephemeral IPs.",
      ],
      cons: [
        "Adds TLS handshake/proxy CPU overhead, operational PKI/CA lifecycle complexity, and risk of mesh-wide outage if cert rotation breaks.",
        "Requires thoughtful debugging tooling since internal traffic is encrypted on the wire.",
      ],
      useWhen:
        "Running multi-service architectures, regulated workloads (PCI/HIPAA/SOC2), or Kubernetes clusters where lateral movement risk matters.",
      avoidWhen:
        "Deploying a tiny single-process monolith—still use TLS at the edge, without adding full service-mesh PKI complexity prematurely.",
    },
    commonMisconceptions: [
      {
        misconception: "Enabling mTLS automatically means every service call is authorized safely.",
        reality: "mTLS proves *who* the caller is; you still need explicit service-to-service authorization policies (e.g., `checkout-api` yes, `analytics-pod` no).",
      },
      {
        misconception: "Once traffic is inside a private VPC subnet, encryption and auth aren't needed.",
        reality: "SSRF, supply-chain bugs, or one compromised pod turns a flat unauthenticated VPC into free lateral movement.",
      },
    ],
    assumptionsAndLimitations: {
      assumptions: [
        "Self-contained state model simulating 2-way X.509 handshake checks, CA chain trust, expiration, and SPIFFE policy enforcement.",
        "Explicitly documents CA custody, key protection, clock accuracy, and revocation assumptions.",
      ],
      limitations: [
        "Does not run real OpenSSL/X.509 ASN.1 parsing, sidecar Envoy proxy latency, or OCSP stapling.",
        "Models binary single-hop service authorization rather than multi-hop end-user JWT + workload mTLS delegation.",
      ],
      disclaimer:
        "Educational Zero Trust & mTLS simulator; production service meshes require HA CA rotation monitoring and layered user + workload authorization.",
    },
    keyTakeaways: [
      "Zero Trust replaces implicit internal-network trust with explicit per-request authentication, encryption, and least-privilege authorization.",
      "mTLS authenticates both client and server workloads cryptographically (e.g., SPIFFE X.509 SVIDs) before application bytes are processed.",
      "mTLS security relies on CA key integrity, automated short-lived cert rotation, accurate clocks, and explicit authorization policies.",
    ],
    glossaryTermIds: ["zero-trust", "mtls", "rbac-vs-abac"],
    references: [
      {
        id: "ref-nist-zt-800-207",
        title: "NIST SP 800-207: Zero Trust Architecture",
        source: "National Institute of Standards and Technology (NIST)",
        url: "https://csrc.nist.gov/publications/detail/sp/800-207/final",
        kind: "spec",
        note: "Canonical federal/industry architecture specification for Zero Trust tenets, PEPs, and policy engines.",
      },
      {
        id: "ref-spiffe-overview",
        title: "SPIFFE Architecture Overview — Workload Identity & X.509 SVIDs",
        source: "CNCF SPIFFE Project",
        url: "https://spiffe.io/docs/latest/spiffe-about/overview/",
        kind: "documentation",
        note: "Explains cryptographic workload identity independent of network IPs and automated short-lived SVID rotation.",
      },
    ],
  },
];

