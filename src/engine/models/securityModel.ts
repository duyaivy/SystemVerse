/**
 * Pure TypeScript self-contained security & authentication simulation models:
 * - Session Authentication (Opaque Session IDs, Cookie Flags, Shared Store, Instant Revocation)
 * - JWT Authentication (Base64URL Cleartext vs Signature, exp/iss/aud, alg:none, Revocation Gap)
 * - Access & Refresh Tokens (Short vs Long TTL, Refresh Rotation & Reuse-Detection Family Revocation)
 * - OAuth 2.0 & OpenID Connect (Authorization vs Authentication, PKCE, state/nonce, id_token vs access_token)
 *
 * Strictly self-contained in-memory educational models — zero external network requests.
 */

import { fnv1a32 } from "./messagingModel";
import type { SimEventEntry } from "./distributedAlgorithmsModel";

const MAX_LOG_ENTRIES = 60;

function appendLog(
  logs: SimEventEntry[],
  nextId: number,
  timeMs: number,
  severity: SimEventEntry["severity"],
  summary: string,
  causeAndEffect: string,
): number {
  logs.push({ id: nextId, timeMs, severity, summary, causeAndEffect });
  if (logs.length > MAX_LOG_ENTRIES) {
    logs.splice(0, logs.length - MAX_LOG_ENTRIES);
  }
  return nextId + 1;
}

// ============================================================================
// 1. Session Authentication Model (Lesson 73)
// ============================================================================

export type SessionStoreMode = "in_memory_single" | "shared_redis";

export interface ActiveSessionRecord {
  readonly sessionId: string;
  readonly userId: string;
  readonly role: string;
  readonly issuedAtMs: number;
  readonly expiresAtMs: number;
  readonly revoked: boolean;
}

export interface SessionAuthSnapshot {
  readonly timeMs: number;
  readonly storeMode: SessionStoreMode;
  readonly cookieHttpOnly: boolean;
  readonly cookieSameSite: "Lax" | "Strict" | "None";
  readonly regenerateOnLogin: boolean;
  readonly activeSessions: ReadonlyArray<ActiveSessionRecord>;
  readonly currentClientCookieId: string | null;
  readonly preLoginSessionId: string | null;
  readonly lastServerInstance: "api-1" | "api-2";
  readonly lastAuthStatus: "authenticated" | "rejected_revoked" | "rejected_missing_store" | "unauthenticated";
  readonly logs: ReadonlyArray<SimEventEntry>;
}

export class SessionAuthModel {
  private timeMs = 0;
  private nextLogId = 1;
  private seq = 1;
  private storeMode: SessionStoreMode = "shared_redis";
  private cookieHttpOnly = true;
  private cookieSameSite: "Lax" | "Strict" | "None" = "Lax";
  private regenerateOnLogin = true;
  private sessions = new Map<string, ActiveSessionRecord>();
  private currentClientCookieId: string | null = null;
  private preLoginSessionId: string | null = null;
  private lastServerInstance: "api-1" | "api-2" = "api-1";
  private lastAuthStatus: SessionAuthSnapshot["lastAuthStatus"] = "unauthenticated";
  private logs: SimEventEntry[] = [];

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.timeMs = 0;
    this.nextLogId = 1;
    this.seq = 1;
    this.sessions.clear();
    this.currentClientCookieId = "sid-anon-0";
    this.preLoginSessionId = "sid-anon-0";
    this.lastServerInstance = "api-1";
    this.lastAuthStatus = "unauthenticated";
    this.logs = [];
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      0,
      "info",
      "Anonymous browser holds pre-login cookie sid-anon-0",
      "Opaque session cookies contain zero user claims—only an unguessable reference key to server-side state.",
    );
  }

  public setStoreMode(mode: SessionStoreMode): void {
    this.storeMode = mode;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.timeMs,
      mode === "shared_redis" ? "success" : "warn",
      `Session store switched to ${mode === "shared_redis" ? "Shared Redis Cluster" : "Local Node-1 Memory Only"}`,
      mode === "shared_redis"
        ? "Any stateless API instance (`api-1` or `api-2`) can validate and revoke sessions consistently."
        : "Sessions stored in `api-1` RAM fail when load balancers route the next request to `api-2`.",
    );
  }

  public setRegenerateOnLogin(enabled: boolean): void {
    this.regenerateOnLogin = enabled;
  }

  public setCookieSecurity(httpOnly: boolean, sameSite: "Lax" | "Strict" | "None"): void {
    this.cookieHttpOnly = httpOnly;
    this.cookieSameSite = sameSite;
  }

  public login(userId = "alice", role = "engineer"): void {
    this.timeMs += 30;
    const sid = this.regenerateOnLogin
      ? `sid-auth-${this.seq++}`
      : (this.currentClientCookieId ?? `sid-auth-${this.seq++}`);

    this.sessions.set(sid, {
      sessionId: sid,
      userId,
      role,
      issuedAtMs: this.timeMs,
      expiresAtMs: this.timeMs + 1800_000,
      revoked: false,
    });
    this.currentClientCookieId = sid;
    this.lastServerInstance = "api-1";
    this.lastAuthStatus = "authenticated";

    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.timeMs,
      this.regenerateOnLogin ? "success" : "warn",
      `User ${userId} logged in on api-1 -> cookie=${sid}`,
      this.regenerateOnLogin
        ? "Session ID rotated on privilege upgrade, neutralizing pre-login Session Fixation."
        : "Reused pre-login session ID—vulnerable if an attacker planted `sid-anon-0` beforehand!",
    );
  }

  public sendAuthenticatedRequest(targetNode: "api-1" | "api-2"): boolean {
    this.timeMs += 20;
    this.lastServerInstance = targetNode;
    const sid = this.currentClientCookieId;
    if (!sid) {
      this.lastAuthStatus = "unauthenticated";
      return false;
    }

    if (this.storeMode === "in_memory_single" && targetNode === "api-2") {
      this.lastAuthStatus = "rejected_missing_store";
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.timeMs,
        "error",
        `Request routed to api-2 REJECTED (401): session ${sid} lives only in api-1 RAM`,
        "Horizontal scaling without sticky sessions or a shared session store breaks in-memory sessions.",
      );
      return false;
    }

    const record = this.sessions.get(sid);
    if (!record || record.revoked) {
      this.lastAuthStatus = "rejected_revoked";
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.timeMs,
        "warn",
        `Request to ${targetNode} REJECTED (401): session ${sid} was revoked immediately server-side`,
        "Stateful server-side sessions allow instant logout and compromised-session termination.",
      );
      return false;
    }

    this.lastAuthStatus = "authenticated";
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.timeMs,
      "success",
      `Request to ${targetNode} ACCEPTED (200) for ${record.userId} [${record.role}]`,
      `Cookie ${sid} verified (${this.cookieHttpOnly ? "HttpOnly" : "JS-readable"}, SameSite=${this.cookieSameSite}).`,
    );
    return true;
  }

  public revokeCurrentSession(): void {
    this.timeMs += 15;
    const sid = this.currentClientCookieId;
    if (!sid) return;
    const existing = this.sessions.get(sid);
    if (existing) {
      this.sessions.set(sid, { ...existing, revoked: true });
      this.lastAuthStatus = "rejected_revoked";
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.timeMs,
        "warn",
        `Admin/Logout revoked session ${sid} in central store`,
        "Every subsequent request carrying that cookie fails immediately on the next server check.",
      );
    }
  }

  public getSnapshot(): SessionAuthSnapshot {
    return {
      timeMs: this.timeMs,
      storeMode: this.storeMode,
      cookieHttpOnly: this.cookieHttpOnly,
      cookieSameSite: this.cookieSameSite,
      regenerateOnLogin: this.regenerateOnLogin,
      activeSessions: Array.from(this.sessions.values()),
      currentClientCookieId: this.currentClientCookieId,
      preLoginSessionId: this.preLoginSessionId,
      lastServerInstance: this.lastServerInstance,
      lastAuthStatus: this.lastAuthStatus,
      logs: this.logs,
    };
  }
}

// ============================================================================
// 2. JWT Authentication Model (Lesson 74)
// ============================================================================

export interface JwtClaimsPayload {
  readonly sub: string;
  readonly role: "viewer" | "admin";
  readonly iss: string;
  readonly aud: string;
  readonly iat: number;
  readonly exp: number;
}

export interface JwtValidationReport {
  readonly valid: boolean;
  readonly signatureVerified: boolean;
  readonly reason: string;
  readonly isEncrypted: false;
}

export interface JwtAuthSnapshot {
  readonly nowSec: number;
  readonly alg: "HS256" | "none";
  readonly headerJson: string;
  readonly payload: JwtClaimsPayload;
  readonly expectedIssuer: string;
  readonly expectedAudience: string;
  readonly tokenCompact: string;
  readonly signatureTampered: boolean;
  readonly revokedSubNotice: boolean;
  readonly lastValidation: JwtValidationReport | null;
  readonly logs: ReadonlyArray<SimEventEntry>;
}

function encodeBase64UrlAscii(input: string): string {
  // Pure JS UTF-8/ASCII safe base64url encoding (works in Node + browser without DOM globals)
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "";
  let i = 0;
  while (i < input.length) {
    const c1 = input.charCodeAt(i++) & 0xff;
    const has2 = i < input.length;
    const c2 = has2 ? input.charCodeAt(i++) & 0xff : 0;
    const has3 = i < input.length;
    const c3 = has3 ? input.charCodeAt(i++) & 0xff : 0;
    const triple = (c1 << 16) | (c2 << 8) | c3;
    out += chars[(triple >> 18) & 63];
    out += chars[(triple >> 12) & 63];
    out += has2 ? chars[(triple >> 6) & 63] : "=";
    out += has3 ? chars[triple & 63] : "=";
  }
  return out.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export class JwtAuthModel {
  private nowSec = 1000;
  private alg: "HS256" | "none" = "HS256";
  private payload: JwtClaimsPayload = {
    sub: "user-42",
    role: "viewer",
    iss: "https://auth.systemverse.dev",
    aud: "api.systemverse.dev",
    iat: 1000,
    exp: 1300,
  };
  private expectedIssuer = "https://auth.systemverse.dev";
  private expectedAudience = "api.systemverse.dev";
  private signedSignature = "";
  private activeSignature = "";
  private revokedSubNotice = false;
  private lastValidation: JwtValidationReport | null = null;
  private logs: SimEventEntry[] = [];
  private nextLogId = 1;

  constructor() {
    this.reset();
  }

  private computeSimSignature(headerB64: string, payloadB64: string, alg: "HS256" | "none"): string {
    if (alg === "none") return "";
    // Deterministic educational MAC stub (NEVER use FNV-1a for real crypto; real apps use HMAC-SHA256 / RS256 / EdDSA)
    const digest = fnv1a32(`${headerB64}.${payloadB64}:sim-hmac-secret`);
    return `simsig_${digest.toString(16).padStart(8, "0")}`;
  }

  public reset(): void {
    this.nowSec = 1000;
    this.alg = "HS256";
    this.payload = {
      sub: "user-42",
      role: "viewer",
      iss: "https://auth.systemverse.dev",
      aud: "api.systemverse.dev",
      iat: 1000,
      exp: 1300,
    };
    this.expectedIssuer = "https://auth.systemverse.dev";
    this.expectedAudience = "api.systemverse.dev";
    this.revokedSubNotice = false;
    const h = encodeBase64UrlAscii(JSON.stringify({ alg: "HS256", typ: "JWT" }));
    const p = encodeBase64UrlAscii(JSON.stringify(this.payload));
    this.signedSignature = this.computeSimSignature(h, p, "HS256");
    this.activeSignature = this.signedSignature;
    this.lastValidation = null;
    this.logs = [];
    this.nextLogId = 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      0,
      "info",
      "Signed JWS issued (exp=1300s, role=viewer) — base64url encoded, NOT encrypted",
      "Anyone intercepting the JWT can base64url-decode the header and payload; integrity relies solely on verifying the signature.",
    );
  }

  public tamperPayloadRoleToAdmin(): void {
    this.payload = { ...this.payload, role: "admin" };
    // Keep old signature to demonstrate signature mismatch!
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.nowSec * 10,
      "warn",
      'Attacker modified payload claim role="admin" WITHOUT possessing signing secret',
      "Payload base64 changes while signature stays stale—signature verification will catch tampering unless alg:none is accepted.",
    );
  }

  public setAlgorithm(alg: "HS256" | "none"): void {
    this.alg = alg;
    if (alg === "none") {
      this.activeSignature = "";
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.nowSec * 10,
        "error",
        'Header rewritten to alg:"none" with empty signature!',
        "Servers must enforce an explicit allowed-algorithm whitelist (rejecting alg:none and RSA->HMAC confusion).",
      );
    } else {
      const h = encodeBase64UrlAscii(JSON.stringify({ alg: "HS256", typ: "JWT" }));
      const p = encodeBase64UrlAscii(JSON.stringify(this.payload));
      this.signedSignature = this.computeSimSignature(h, p, "HS256");
      this.activeSignature = this.signedSignature;
    }
  }

  public setAudienceClaim(aud: string): void {
    this.payload = { ...this.payload, aud };
    const h = encodeBase64UrlAscii(JSON.stringify({ alg: this.alg, typ: "JWT" }));
    const p = encodeBase64UrlAscii(JSON.stringify(this.payload));
    this.signedSignature = this.computeSimSignature(h, p, this.alg);
    this.activeSignature = this.signedSignature;
  }

  public advanceClockSec(deltaSec: number): void {
    this.nowSec += deltaSec;
  }

  public markUserCompromisedOnServer(): void {
    this.revokedSubNotice = true;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.nowSec * 10,
      "warn",
      "Admin clicked 'Logout Everywhere' — stateless verifier STILL accepts valid unexpired JWTs until exp!",
      "Because pure stateless JWTs are self-contained, instant revocation requires either short TTLs + refresh revocation or a stateful denylist.",
    );
  }

  public verifyOnResourceApi(): JwtValidationReport {
    const headerJson = JSON.stringify({ alg: this.alg, typ: "JWT" });
    const h = encodeBase64UrlAscii(headerJson);
    const p = encodeBase64UrlAscii(JSON.stringify(this.payload));

    if (this.alg === "none") {
      const rep: JwtValidationReport = {
        valid: false,
        signatureVerified: false,
        reason: 'Rejected: insecure alg="none" is forbidden by verifier algorithm allowlist.',
        isEncrypted: false,
      };
      this.lastValidation = rep;
      this.nextLogId = appendLog(this.logs, this.nextLogId, this.nowSec * 10, "success", rep.reason, "Explicit algorithm pinning defeats signature-stripping attacks.");
      return rep;
    }

    const expectedSig = this.computeSimSignature(h, p, "HS256");
    if (this.activeSignature !== expectedSig) {
      const rep: JwtValidationReport = {
        valid: false,
        signatureVerified: false,
        reason: "Rejected (401): signature verification failed — payload was tampered after signing.",
        isEncrypted: false,
      };
      this.lastValidation = rep;
      this.nextLogId = appendLog(this.logs, this.nextLogId, this.nowSec * 10, "success", rep.reason, "HMAC/RSA signature verification detects any modified claim bit.");
      return rep;
    }

    if (this.nowSec >= this.payload.exp) {
      const rep: JwtValidationReport = {
        valid: false,
        signatureVerified: true,
        reason: `Rejected (401): token expired (now=${this.nowSec}s >= exp=${this.payload.exp}s).`,
        isEncrypted: false,
      };
      this.lastValidation = rep;
      this.nextLogId = appendLog(this.logs, this.nextLogId, this.nowSec * 10, "warn", rep.reason, "Enforcing `exp` bounds the exposure window of leaked stateless tokens.");
      return rep;
    }

    if (this.payload.iss !== this.expectedIssuer) {
      const rep: JwtValidationReport = {
        valid: false,
        signatureVerified: true,
        reason: `Rejected (401): untrusted issuer "${this.payload.iss}".`,
        isEncrypted: false,
      };
      this.lastValidation = rep;
      return rep;
    }

    if (this.payload.aud !== this.expectedAudience) {
      const rep: JwtValidationReport = {
        valid: false,
        signatureVerified: true,
        reason: `Rejected (403): audience mismatch ("${this.payload.aud}" != "${this.expectedAudience}") — prevents confused-deputy token replay across services.`,
        isEncrypted: false,
      };
      this.lastValidation = rep;
      this.nextLogId = appendLog(this.logs, this.nextLogId, this.nowSec * 10, "success", rep.reason, "Always validate `aud` so tokens minted for Billing cannot be replayed against Admin.");
      return rep;
    }

    const rep: JwtValidationReport = {
      valid: true,
      signatureVerified: true,
      reason: this.revokedSubNotice
        ? "ACCEPTED (200) despite server logout notice — stateless JWT remains valid until exp! (JWT proves identity/claims, not automatic authorization.)"
        : `ACCEPTED (200): signature, exp, iss, and aud valid for ${this.payload.sub} (role=${this.payload.role}).`,
      isEncrypted: false,
    };
    this.lastValidation = rep;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.nowSec * 10,
      this.revokedSubNotice ? "warn" : "success",
      rep.reason,
      "Notice that an API must still run authorization checks (`role` / permissions) after validating authentication claims.",
    );
    return rep;
  }

  public getSnapshot(): JwtAuthSnapshot {
    const headerJson = JSON.stringify({ alg: this.alg, typ: "JWT" });
    const h = encodeBase64UrlAscii(headerJson);
    const p = encodeBase64UrlAscii(JSON.stringify(this.payload));
    const expectedSig = this.computeSimSignature(h, p, this.alg);
    return {
      nowSec: this.nowSec,
      alg: this.alg,
      headerJson,
      payload: this.payload,
      expectedIssuer: this.expectedIssuer,
      expectedAudience: this.expectedAudience,
      tokenCompact: `${h}.${p}.${this.activeSignature}`,
      signatureTampered: this.alg === "HS256" && this.activeSignature !== expectedSig,
      revokedSubNotice: this.revokedSubNotice,
      lastValidation: this.lastValidation,
      logs: this.logs,
    };
  }
}

// ============================================================================
// 3. Access & Refresh Tokens Model (Lesson 75)
// ============================================================================

export interface RefreshTokenRecord {
  readonly id: string;
  readonly familyId: string;
  readonly used: boolean;
  readonly revoked: boolean;
}

export interface TokenLifecycleSnapshot {
  readonly nowSec: number;
  readonly rotationEnabled: boolean;
  readonly familyRevoked: boolean;
  readonly accessTokenId: string;
  readonly accessExpSec: number;
  readonly currentRefreshId: string;
  readonly stolenRefreshId: string | null;
  readonly refreshHistory: ReadonlyArray<RefreshTokenRecord>;
  readonly logs: ReadonlyArray<SimEventEntry>;
}

export class TokenLifecycleModel {
  private nowSec = 0;
  private rotationEnabled = true;
  private familyRevoked = false;
  private accessSeq = 1;
  private refreshSeq = 1;
  private accessTokenId = "at-1";
  private accessExpSec = 60;
  private currentRefreshId = "rt-1";
  private stolenRefreshId: string | null = null;
  private refreshHistory: RefreshTokenRecord[] = [];
  private logs: SimEventEntry[] = [];
  private nextLogId = 1;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.nowSec = 0;
    this.familyRevoked = false;
    this.accessSeq = 1;
    this.refreshSeq = 1;
    this.accessTokenId = "at-1";
    this.accessExpSec = 60;
    this.currentRefreshId = "rt-1";
    this.stolenRefreshId = null;
    this.refreshHistory = [{ id: "rt-1", familyId: "fam-1", used: false, revoked: false }];
    this.logs = [];
    this.nextLogId = 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      0,
      "info",
      "Issued Access Token at-1 (TTL 60s) + Refresh Token rt-1 (TTL 600s, family fam-1)",
      "Short access TTL limits stateless exposure; refresh token is stored server-side for rotation and revocation.",
    );
  }

  public setRotationEnabled(enabled: boolean): void {
    this.rotationEnabled = enabled;
  }

  public advanceSec(sec: number): void {
    this.nowSec += sec;
  }

  public callApiWithAccessToken(): boolean {
    if (this.nowSec >= this.accessExpSec) {
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.nowSec * 10,
        "warn",
        `API rejected expired Access Token ${this.accessTokenId} (${this.nowSec}s >= ${this.accessExpSec}s)`,
        "Client must call /oauth/token with its Refresh Token to mint a fresh short-lived Access Token.",
      );
      return false;
    }
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.nowSec * 10,
      "success",
      `API accepted Access Token ${this.accessTokenId} (expires at ${this.accessExpSec}s)`,
      this.familyRevoked
        ? "Note: even after refresh family revocation, an already-minted stateless access token stays valid briefly until exp!"
        : "Short-lived JWT verified statelessly without hitting the token database.",
    );
    return true;
  }

  public copyRefreshTokenAsAttacker(): void {
    this.stolenRefreshId = this.currentRefreshId;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.nowSec * 10,
      "warn",
      `Attacker exfiltrated Refresh Token ${this.stolenRefreshId} (legitimate client also holds it)`,
      "Refresh Token Rotation catches theft as soon as one party rotates and the other replays the spent token.",
    );
  }

  public refreshWithToken(tokenId: string, actor: "client" | "attacker"): boolean {
    const rec = this.refreshHistory.find((r) => r.id === tokenId);
    if (!rec || this.familyRevoked || rec.revoked) {
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.nowSec * 10,
        "error",
        `${actor} refresh with ${tokenId} DENIED: token family fam-1 is revoked!`,
        "Re-authentication required; neither attacker nor stolen session can mint new access tokens.",
      );
      return false;
    }

    if (this.rotationEnabled && rec.used) {
      // Reuse detection! Revoke entire family
      this.familyRevoked = true;
      this.refreshHistory = this.refreshHistory.map((r) => ({ ...r, revoked: true }));
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.nowSec * 10,
        "error",
        `REUSE DETECTED on spent ${tokenId} by ${actor} -> REVOKED entire family fam-1!`,
        "Automatic reuse detection invalidated all refresh tokens in the family, terminating the attacker's persistence.",
      );
      return false;
    }

    this.accessSeq += 1;
    this.accessTokenId = `at-${this.accessSeq}`;
    this.accessExpSec = this.nowSec + 60;

    if (this.rotationEnabled) {
      this.refreshSeq += 1;
      const nextRt = `rt-${this.refreshSeq}`;
      this.refreshHistory = this.refreshHistory.map((r) =>
        r.id === tokenId ? { ...r, used: true } : r,
      );
      this.refreshHistory.push({ id: nextRt, familyId: "fam-1", used: false, revoked: false });
      if (actor === "client") {
        this.currentRefreshId = nextRt;
      }
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.nowSec * 10,
        "success",
        `${actor} rotated ${tokenId} -> new ${nextRt} + Access Token ${this.accessTokenId}`,
        `${tokenId} is now marked USED; any future replay will revoke family fam-1 immediately.`,
      );
    } else {
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.nowSec * 10,
        "warn",
        `${actor} minted ${this.accessTokenId} using static reusable ${tokenId} (Rotation OFF)`,
        "Without rotation, a stolen refresh token stays valid silently until full expiry!",
      );
    }
    return true;
  }

  public getSnapshot(): TokenLifecycleSnapshot {
    return {
      nowSec: this.nowSec,
      rotationEnabled: this.rotationEnabled,
      familyRevoked: this.familyRevoked,
      accessTokenId: this.accessTokenId,
      accessExpSec: this.accessExpSec,
      currentRefreshId: this.currentRefreshId,
      stolenRefreshId: this.stolenRefreshId,
      refreshHistory: [...this.refreshHistory],
      logs: this.logs,
    };
  }
}

// ============================================================================
// 4. OAuth 2.0 & OpenID Connect (OIDC) Model (Lesson 76)
// ============================================================================

export type OAuthProtocolMode = "oauth2_only" | "oidc_with_oauth2";

export interface OAuthStepInfo {
  readonly step: number;
  readonly from: string;
  readonly to: string;
  readonly label: string;
  readonly detail: string;
}

export interface OAuthOidcSnapshot {
  readonly mode: OAuthProtocolMode;
  readonly pkceEnabled: boolean;
  readonly stateCheckEnabled: boolean;
  readonly activeStep: number;
  readonly steps: ReadonlyArray<OAuthStepInfo>;
  readonly hasAccessToken: boolean;
  readonly hasIdToken: boolean;
  readonly clientKnowsUserIdentity: boolean;
  readonly codeInterceptionBlocked: boolean;
  readonly logs: ReadonlyArray<SimEventEntry>;
}

export class OAuthOidcFlowModel {
  private mode: OAuthProtocolMode = "oidc_with_oauth2";
  private pkceEnabled = true;
  private stateCheckEnabled = true;
  private activeStep = 0;
  private codeInterceptionBlocked = false;
  private logs: SimEventEntry[] = [];
  private nextLogId = 1;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.activeStep = 0;
    this.codeInterceptionBlocked = false;
    this.logs = [];
    this.nextLogId = 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      0,
      "info",
      "Ready to trace Authorization Code + PKCE flow",
      "OAuth 2.0 delegates API authorization (Access Token), while OIDC adds user authentication (ID Token + UserInfo).",
    );
  }

  public setConfig(opts: {
    readonly mode?: OAuthProtocolMode;
    readonly pkceEnabled?: boolean;
    readonly stateCheckEnabled?: boolean;
  }): void {
    if (opts.mode !== undefined) this.mode = opts.mode;
    if (opts.pkceEnabled !== undefined) this.pkceEnabled = opts.pkceEnabled;
    if (opts.stateCheckEnabled !== undefined) this.stateCheckEnabled = opts.stateCheckEnabled;
    this.activeStep = 0;
  }

  public getSteps(): ReadonlyArray<OAuthStepInfo> {
    const scope = this.mode === "oidc_with_oauth2" ? "openid profile email api.read" : "api.read";
    return [
      {
        step: 1,
        from: "Client App",
        to: "User Browser → IdP",
        label: `GET /authorize (scope="${scope}"${this.pkceEnabled ? ", code_challenge" : ""}${this.stateCheckEnabled ? ", state" : ""})`,
        detail: this.pkceEnabled
          ? "Client generates random code_verifier and sends SHA-256 code_challenge + CSRF state."
          : "Missing PKCE: authorization code interception is possible for public/SPA/mobile clients.",
      },
      {
        step: 2,
        from: "IdP / Auth Server",
        to: "User Browser → Client Callback",
        label: "User authenticates & consents → returns 302 ?code=ac_991" + (this.stateCheckEnabled ? "&state=st_77" : ""),
        detail: this.stateCheckEnabled
          ? "Client verifies returned state matches local session state before accepting code."
          : "No state validation: vulnerable to Login CSRF forcing victim into attacker's account.",
      },
      {
        step: 3,
        from: "Client App (Back-Channel)",
        to: "Token Endpoint (/token)",
        label: `POST /token (code=ac_991${this.pkceEnabled ? ", code_verifier" : ""})`,
        detail: this.pkceEnabled
          ? "Auth server hashes code_verifier and verifies it equals stored code_challenge."
          : "Without PKCE, any attacker who intercepted `ac_991` can exchange it directly.",
      },
      {
        step: 4,
        from: "Token Endpoint",
        to: "Client App",
        label:
          this.mode === "oidc_with_oauth2"
            ? "Returns access_token (for Resource API) + id_token JWT (for Client Authentication)"
            : "Returns ONLY opaque/scoped access_token (Client must NOT infer login identity from it!)",
        detail:
          this.mode === "oidc_with_oauth2"
            ? "OIDC `id_token` contains `sub`, `iss`, `aud=client_id`, `nonce`, and `exp` proving who logged in."
            : "OAuth 2.0 Access Token is meant for the Resource Server (`aud=api`), NOT for authenticating the user to the Client.",
      },
    ];
  }

  public stepForward(): void {
    const steps = this.getSteps();
    if (this.activeStep < steps.length) {
      this.activeStep += 1;
      const cur = steps[this.activeStep - 1];
      if (cur) {
        this.nextLogId = appendLog(
          this.logs,
          this.nextLogId,
          this.activeStep * 50,
          "info",
          `Step ${cur.step}: ${cur.label}`,
          cur.detail,
        );
      }
    }
  }

  public testInterceptedCodeAttack(): boolean {
    if (this.pkceEnabled) {
      this.codeInterceptionBlocked = true;
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        250,
        "success",
        "PKCE BLOCKED stolen code exchange: attacker lacked original `code_verifier`!",
        "Even though `code=ac_991` leaked in browser redirect, SHA256(attacker_guess) != code_challenge.",
      );
      return true;
    }
    this.codeInterceptionBlocked = false;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      250,
      "error",
      "EXPLOIT SUCCEEDED: Attacker exchanged intercepted auth code without PKCE!",
      "Always enable PKCE (`S256`) on Authorization Code flows (required in OAuth 2.1).",
    );
    return false;
  }

  public getSnapshot(): OAuthOidcSnapshot {
    const steps = this.getSteps();
    const completed = this.activeStep >= steps.length;
    return {
      mode: this.mode,
      pkceEnabled: this.pkceEnabled,
      stateCheckEnabled: this.stateCheckEnabled,
      activeStep: this.activeStep,
      steps,
      hasAccessToken: completed,
      hasIdToken: completed && this.mode === "oidc_with_oauth2",
      clientKnowsUserIdentity: completed && this.mode === "oidc_with_oauth2",
      codeInterceptionBlocked: this.codeInterceptionBlocked,
      logs: this.logs,
    };
  }
}

// ============================================================================
// 5. RBAC vs ABAC Policy Evaluation Model (Lesson 77)
// ============================================================================

export type AccessRole = "viewer" | "editor" | "admin";
export type AccessAction = "read" | "write" | "delete";
export type DepartmentName = "finance" | "marketing" | "engineering";

export interface AccessContextInput {
  readonly subjectRole: AccessRole;
  readonly subjectDept: DepartmentName;
  readonly subjectClearance: 1 | 2 | 3;
  readonly resourceDept: DepartmentName;
  readonly resourceClassification: 1 | 2 | 3;
  readonly action: AccessAction;
  readonly mfaVerified: boolean;
  readonly corporateIp: boolean;
}

export interface PolicyEvaluationOutcome {
  readonly rbacAllowed: boolean;
  readonly rbacReason: string;
  readonly abacAllowed: boolean;
  readonly abacFailedRules: ReadonlyArray<string>;
  readonly divergenceDetected: boolean;
}

export class AccessControlPolicyModel {
  private context: AccessContextInput = {
    subjectRole: "editor",
    subjectDept: "marketing",
    subjectClearance: 1,
    resourceDept: "finance",
    resourceClassification: 2,
    action: "read",
    mfaVerified: false,
    corporateIp: true,
  };
  private evaluationsRun = 0;
  private divergenceObserved = false;
  private logs: SimEventEntry[] = [];
  private nextLogId = 1;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.context = {
      subjectRole: "editor",
      subjectDept: "marketing",
      subjectClearance: 1,
      resourceDept: "finance",
      resourceClassification: 2,
      action: "read",
      mfaVerified: false,
      corporateIp: true,
    };
    this.evaluationsRun = 0;
    this.divergenceObserved = false;
    this.logs = [];
    this.nextLogId = 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      0,
      "info",
      "Policy evaluator initialized (Marketing Editor reading Finance Confidential doc)",
      "RBAC inspects only static role-action permissions; ABAC evaluates subject, resource, and environment attributes.",
    );
  }

  public setContext(patch: Partial<AccessContextInput>): void {
    this.context = { ...this.context, ...patch };
  }

  public evaluate(): PolicyEvaluationOutcome {
    this.evaluationsRun += 1;
    const c = this.context;

    const rbacMatrix: Record<AccessRole, ReadonlyArray<AccessAction>> = {
      viewer: ["read"],
      editor: ["read", "write"],
      admin: ["read", "write", "delete"],
    };
    const rbacAllowed = rbacMatrix[c.subjectRole].includes(c.action);
    const rbacReason = rbacAllowed
      ? `RBAC ALLOWS: role "${c.subjectRole}" grants "${c.action}" globally (ignores dept/clearance/MFA/IP).`
      : `RBAC DENIES: role "${c.subjectRole}" lacks "${c.action}" action.`;

    const failed: string[] = [];
    if (!rbacAllowed) {
      failed.push(`Role "${c.subjectRole}" lacks base action "${c.action}"`);
    }
    if (c.subjectDept !== c.resourceDept) {
      failed.push(`Department mismatch (${c.subjectDept} != ${c.resourceDept})`);
    }
    if (c.subjectClearance < c.resourceClassification) {
      failed.push(`Clearance ${c.subjectClearance} < doc classification ${c.resourceClassification}`);
    }
    if (c.resourceClassification >= 2 && !c.mfaVerified) {
      failed.push("MFA required for classification >= 2");
    }
    if (c.action === "delete" && !c.corporateIp) {
      failed.push("Delete requires corporate network IP");
    }

    const abacAllowed = failed.length === 0;
    const divergenceDetected = rbacAllowed !== abacAllowed;
    if (divergenceDetected) this.divergenceObserved = true;

    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.evaluationsRun * 20,
      divergenceDetected ? "warn" : abacAllowed ? "success" : "info",
      `Eval #${this.evaluationsRun}: RBAC=${rbacAllowed ? "ALLOW" : "DENY"} vs ABAC=${abacAllowed ? "ALLOW" : "DENY"}`,
      divergenceDetected
        ? `RBAC allowed solely by role "${c.subjectRole}", while ABAC caught contextual risk: ${failed.join("; ")}.`
        : abacAllowed
          ? "Both RBAC role and all ABAC contextual attributes satisfied."
          : `Both models denied (${failed[0] ?? rbacReason}).`,
    );

    return {
      rbacAllowed,
      rbacReason,
      abacAllowed,
      abacFailedRules: failed,
      divergenceDetected,
    };
  }

  public getSnapshot() {
    return {
      context: this.context,
      evaluationsRun: this.evaluationsRun,
      divergenceObserved: this.divergenceObserved,
      logs: this.logs,
    };
  }
}

// ============================================================================
// 6. CORS, CSRF & XSS Browser Sandbox Model (Lesson 78 — Self-Contained)
// ============================================================================

export type WebThreatMode = "cors" | "csrf" | "xss";

export interface WebSecuritySnapshot {
  readonly mode: WebThreatMode;
  readonly corsAllowOrigin: "*" | "https://app.bank.sim";
  readonly apiHasAuthCheck: boolean;
  readonly sameSitePolicy: "None" | "Lax";
  readonly csrfTokenChecked: boolean;
  readonly xssOutputEscaped: boolean;
  readonly cspEnabled: boolean;
  readonly cookieHttpOnly: boolean;
  readonly corsCurlBypassObserved: boolean;
  readonly csrfMitigatedObserved: boolean;
  readonly xssMitigatedObserved: boolean;
  readonly logs: ReadonlyArray<SimEventEntry>;
}

export class WebSecurityThreatModel {
  private mode: WebThreatMode = "cors";
  private corsAllowOrigin: "*" | "https://app.bank.sim" = "*";
  private apiHasAuthCheck = false;
  private sameSitePolicy: "None" | "Lax" = "None";
  private csrfTokenChecked = false;
  private xssOutputEscaped = false;
  private cspEnabled = false;
  private cookieHttpOnly = false;
  private corsCurlBypassObserved = false;
  private csrfMitigatedObserved = false;
  private xssMitigatedObserved = false;
  private logs: SimEventEntry[] = [];
  private nextLogId = 1;
  private seq = 1;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.corsAllowOrigin = "*";
    this.apiHasAuthCheck = false;
    this.sameSitePolicy = "None";
    this.csrfTokenChecked = false;
    this.xssOutputEscaped = false;
    this.cspEnabled = false;
    this.cookieHttpOnly = false;
    this.corsCurlBypassObserved = false;
    this.csrfMitigatedObserved = false;
    this.xssMitigatedObserved = false;
    this.logs = [];
    this.nextLogId = 1;
    this.seq = 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      0,
      "info",
      "Self-contained browser security sandbox ready (zero external traffic)",
      "Explore CORS (browser read-policy != auth), CSRF (forged cross-site cookie action), and XSS (script injection).",
    );
  }

  public setConfig(patch: Partial<{
    readonly mode: WebThreatMode;
    readonly corsAllowOrigin: "*" | "https://app.bank.sim";
    readonly apiHasAuthCheck: boolean;
    readonly sameSitePolicy: "None" | "Lax";
    readonly csrfTokenChecked: boolean;
    readonly xssOutputEscaped: boolean;
    readonly cspEnabled: boolean;
    readonly cookieHttpOnly: boolean;
  }>): void {
    Object.assign(this, patch);
  }

  public simulateCorsRequest(caller: "evil_browser" | "curl_cli"): { readonly allowed: boolean; readonly detail: string } {
    this.seq += 1;
    if (caller === "curl_cli") {
      if (!this.apiHasAuthCheck) {
        this.corsCurlBypassObserved = true;
        const detail = "curl CLI bypassed CORS headers completely and accessed API (no server auth check)!";
        this.nextLogId = appendLog(
          this.logs,
          this.nextLogId,
          this.seq * 10,
          "error",
          detail,
          "CORS is enforced ONLY by web browsers—never treat CORS as authentication or server-side access control.",
        );
        return { allowed: true, detail };
      }
      const detail = "curl CLI rejected (401 Unauthorized) by server-side auth token check.";
      this.nextLogId = appendLog(this.logs, this.nextLogId, this.seq * 10, "success", detail, "Real authorization lives on the server, not in browser CORS headers.");
      return { allowed: false, detail };
    }

    const browserReadable = this.corsAllowOrigin === "*";
    const detail = browserReadable
      ? "Browser on https://evil.sim READ response because Access-Control-Allow-Origin: *"
      : "Browser BLOCKED reading cross-origin response (Origin https://evil.sim != https://app.bank.sim).";
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 10,
      browserReadable ? "warn" : "success",
      detail,
      "Strict CORS stops cross-origin browser JS from reading data, yet still requires server-side auth & CSRF protection.",
    );
    return { allowed: browserReadable, detail };
  }

  public simulateCsrfAttack(): { readonly blocked: boolean; readonly detail: string } {
    this.seq += 1;
    const blockedBySameSite = this.sameSitePolicy === "Lax";
    const blockedByToken = this.csrfTokenChecked;
    const blocked = blockedBySameSite || blockedByToken;
    if (blocked) this.csrfMitigatedObserved = true;

    const detail = blocked
      ? `CSRF BLOCKED (${[blockedBySameSite ? "SameSite=Lax omitted cookie" : "", blockedByToken ? "missing anti-CSRF header/token" : ""].filter(Boolean).join(" + ")})`
      : "CSRF SUCCEEDED: evil.sim submitted hidden POST form; browser auto-attached cookie and transferred funds!";

    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 10,
      blocked ? "success" : "error",
      detail,
      blocked
        ? "SameSite=Lax + explicit anti-CSRF tokens ensure cross-site pages cannot trigger authenticated state mutations."
        : "Without SameSite or anti-CSRF tokens, browsers silently attach session cookies on cross-site form POSTs.",
    );
    return { blocked, detail };
  }

  public simulateXssInjection(): { readonly scriptExecuted: boolean; readonly cookieStolen: boolean; readonly detail: string } {
    this.seq += 1;
    const scriptExecuted = !this.xssOutputEscaped && !this.cspEnabled;
    const cookieStolen = scriptExecuted && !this.cookieHttpOnly;
    if (!scriptExecuted) this.xssMitigatedObserved = true;

    const detail = !scriptExecuted
      ? `XSS NEUTRALIZED (${[this.xssOutputEscaped ? "HTML output encoding escaped <script>" : "", this.cspEnabled ? "CSP blocked inline script" : ""].filter(Boolean).join(" + ")})`
      : cookieStolen
        ? "XSS EXECUTED & STOLE document.cookie! (Unescaped output + no CSP + non-HttpOnly cookie)"
        : "XSS EXECUTED in DOM! HttpOnly hid raw cookie string, yet malicious JS still fired authenticated fetch()!";

    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 10,
      !scriptExecuted ? "success" : "error",
      detail,
      !scriptExecuted
        ? "Context-aware output encoding + strict CSP stop script execution at the root."
        : "HttpOnly alone cannot prevent XSS scripts from forging same-origin requests—you must encode output and enforce CSP.",
    );
    return { scriptExecuted, cookieStolen, detail };
  }

  public getSnapshot(): WebSecuritySnapshot {
    return {
      mode: this.mode,
      corsAllowOrigin: this.corsAllowOrigin,
      apiHasAuthCheck: this.apiHasAuthCheck,
      sameSitePolicy: this.sameSitePolicy,
      csrfTokenChecked: this.csrfTokenChecked,
      xssOutputEscaped: this.xssOutputEscaped,
      cspEnabled: this.cspEnabled,
      cookieHttpOnly: this.cookieHttpOnly,
      corsCurlBypassObserved: this.corsCurlBypassObserved,
      csrfMitigatedObserved: this.csrfMitigatedObserved,
      xssMitigatedObserved: this.xssMitigatedObserved,
      logs: this.logs,
    };
  }
}

// ============================================================================
// 7. Zero Trust & Mutual TLS (mTLS) Model (Lesson 80)
// ============================================================================

export type ZeroTrustArchMode = "perimeter_trust" | "zero_trust_mtls";
export type ClientCertStatus = "valid_checkout" | "missing" | "expired" | "untrusted_ca" | "wrong_spiffe_analytics";

export interface ZeroTrustSnapshot {
  readonly archMode: ZeroTrustArchMode;
  readonly clientCert: ClientCertStatus;
  readonly lastHandshakeSuccess: boolean | null;
  readonly lastLateralBlocked: boolean;
  readonly perimeterBreachObserved: boolean;
  readonly mtlsVerifiedObserved: boolean;
  readonly trustAssumptions: ReadonlyArray<string>;
  readonly logs: ReadonlyArray<SimEventEntry>;
}

export const ZERO_TRUST_TRUST_ASSUMPTIONS: ReadonlyArray<string> = [
  "Root/Intermediate CA private keys remain uncompromised (compromised CA allows rogue SVID cert signing).",
  "Workload private keys are protected via hardware/TPM or short-lived automated SPIFFE rotation (hours, not years).",
  "Node clocks are reasonably synchronized so certificate NotBefore / NotAfter expiration checks remain accurate.",
  "Short cert TTLs or OCSP/CRL revocation handle compromised pods faster than manual static certs.",
];

export class ZeroTrustMtlsModel {
  private archMode: ZeroTrustArchMode = "perimeter_trust";
  private clientCert: ClientCertStatus = "valid_checkout";
  private lastHandshakeSuccess: boolean | null = null;
  private lastLateralBlocked = false;
  private perimeterBreachObserved = false;
  private mtlsVerifiedObserved = false;
  private logs: SimEventEntry[] = [];
  private nextLogId = 1;
  private seq = 1;

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.archMode = "perimeter_trust";
    this.clientCert = "valid_checkout";
    this.lastHandshakeSuccess = null;
    this.lastLateralBlocked = false;
    this.perimeterBreachObserved = false;
    this.mtlsVerifiedObserved = false;
    this.logs = [];
    this.nextLogId = 1;
    this.seq = 1;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      0,
      "info",
      "Service mesh sandbox ready (Perimeter Castle-and-Moat vs Zero Trust mTLS)",
      "Zero Trust replaces implicit internal-network trust with per-request mutual cryptographic identity and authorization.",
    );
  }

  public setConfig(patch: Partial<{ readonly archMode: ZeroTrustArchMode; readonly clientCert: ClientCertStatus }>): void {
    if (patch.archMode !== undefined) this.archMode = patch.archMode;
    if (patch.clientCert !== undefined) this.clientCert = patch.clientCert;
  }

  public attemptServiceCall(caller: "checkout-api" | "compromised-analytics-pod"): boolean {
    this.seq += 1;

    if (this.archMode === "perimeter_trust") {
      this.lastHandshakeSuccess = true;
      this.lastLateralBlocked = false;
      if (caller === "compromised-analytics-pod") {
        this.perimeterBreachObserved = true;
        this.nextLogId = appendLog(
          this.logs,
          this.nextLogId,
          this.seq * 20,
          "error",
          "LATERAL MOVEMENT BREACH: compromised-analytics-pod accessed payments-ledger inside VPC!",
          "Castle-and-Moat trusts every internal VPC IP implicitly—zero client cert or service policy blocked it.",
        );
      } else {
        this.nextLogId = appendLog(
          this.logs,
          this.nextLogId,
          this.seq * 20,
          "warn",
          "checkout-api called payments-ledger over implicit internal trust (no mutual authentication)",
          "Traffic works, but any compromised peer inside the same subnet has identical unverified access.",
        );
      }
      return true;
    }

    const effectiveCert: ClientCertStatus =
      caller === "compromised-analytics-pod" ? "wrong_spiffe_analytics" : this.clientCert;

    if (effectiveCert === "missing") {
      this.lastHandshakeSuccess = false;
      this.nextLogId = appendLog(this.logs, this.nextLogId, this.seq * 20, "success", "mTLS TLS Alert: client presented NO X.509 certificate -> connection aborted", "Mutual TLS requires both server AND client certificates during handshake.");
      return false;
    }
    if (effectiveCert === "expired") {
      this.lastHandshakeSuccess = false;
      this.nextLogId = appendLog(this.logs, this.nextLogId, this.seq * 20, "success", "mTLS rejected: client SVID certificate expired past NotAfter", "Short-lived automated workload certs limit stolen key lifetime.");
      return false;
    }
    if (effectiveCert === "untrusted_ca") {
      this.lastHandshakeSuccess = false;
      this.nextLogId = appendLog(this.logs, this.nextLogId, this.seq * 20, "success", "mTLS rejected: client cert chain not signed by trusted mesh Root CA", "Only workloads attested by the trusted SPIFFE/mesh CA pass TLS verification.");
      return false;
    }
    if (effectiveCert === "wrong_spiffe_analytics") {
      this.lastHandshakeSuccess = true;
      this.lastLateralBlocked = true;
      this.nextLogId = appendLog(
        this.logs,
        this.nextLogId,
        this.seq * 20,
        "success",
        "Zero Trust Policy DENIED lateral call: spiffe://mesh/analytics-pod is NOT authorized for payments-ledger!",
        "Authentication (valid mTLS cert) + fine-grained service authorization policy stopped lateral movement cleanly.",
      );
      return false;
    }

    this.lastHandshakeSuccess = true;
    this.mtlsVerifiedObserved = true;
    this.nextLogId = appendLog(
      this.logs,
      this.nextLogId,
      this.seq * 20,
      "success",
      "mTLS Handshake + Policy OK: spiffe://mesh/checkout-api authenticated & authorized for payments-ledger",
      "Both sides verified cryptographic identity, encrypted transit, and enforced explicit service-to-service policy.",
    );
    return true;
  }

  public getSnapshot(): ZeroTrustSnapshot {
    return {
      archMode: this.archMode,
      clientCert: this.clientCert,
      lastHandshakeSuccess: this.lastHandshakeSuccess,
      lastLateralBlocked: this.lastLateralBlocked,
      perimeterBreachObserved: this.perimeterBreachObserved,
      mtlsVerifiedObserved: this.mtlsVerifiedObserved,
      trustAssumptions: ZERO_TRUST_TRUST_ASSUMPTIONS,
      logs: this.logs,
    };
  }
}
