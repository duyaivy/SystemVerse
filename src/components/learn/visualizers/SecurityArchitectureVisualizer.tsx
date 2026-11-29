"use client";

import * as React from "react";
import {
  ArrowRight,
  Clock,
  Globe,
  KeyRound,
  Lock,
  Network,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import {
  AccessControlPolicyModel,
  JwtAuthModel,
  OAuthOidcFlowModel,
  SessionAuthModel,
  TokenLifecycleModel,
  WebSecurityThreatModel,
  ZeroTrustMtlsModel,
  type AccessAction,
  type AccessRole,
  type ClientCertStatus,
  type DepartmentName,
  type PolicyEvaluationOutcome,
  type WebThreatMode,
} from "@/engine";
import type { StepScenarioKey } from "@/content/schemas/lesson";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  SimulationEventLogPanel,
  VisualizerChallengeBanner,
} from "./SharedSimulationControls";

export interface SecurityArchitectureVisualizerProps {
  readonly scenarioKey: StepScenarioKey;
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}

// ============================================================================
// 1. Session Authentication Panel (Lesson 73)
// ============================================================================

function SessionAuthPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const modelRef = React.useRef<SessionAuthModel | null>(null);
  if (!modelRef.current) modelRef.current = new SessionAuthModel();

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const [testedApi2Success, setTestedApi2Success] = React.useState(false);
  const [testedRevocation, setTestedRevocation] = React.useState(false);

  const sync = React.useCallback(() => {
    setSnap(modelRef.current!.getSnapshot());
  }, []);

  React.useEffect(() => {
    if (testedApi2Success && testedRevocation && !challengePassed) {
      onChallengePassed();
    }
  }, [testedApi2Success, testedRevocation, challengePassed, onChallengePassed]);

  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-elevated/50 px-3 py-2">
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold text-foreground">
            Stateful Server Session &amp; Cookie Security Lab
          </span>
          <Badge
            variant={snap.lastAuthStatus === "authenticated" ? "success" : "muted"}
            className="text-[10px]"
          >
            {snap.lastAuthStatus}
          </Badge>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={snap.storeMode === "in_memory_single" ? "default" : "outline"}
            onClick={() => {
              modelRef.current!.setStoreMode("in_memory_single");
              sync();
            }}
            className="h-6 text-[10px]"
          >
            Local api-1 RAM
          </Button>
          <Button
            type="button"
            size="sm"
            variant={snap.storeMode === "shared_redis" ? "default" : "outline"}
            onClick={() => {
              modelRef.current!.setStoreMode("shared_redis");
              sync();
            }}
            className="h-6 text-[10px]"
          >
            Shared Redis Store
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.reset();
              setTestedApi2Success(false);
              setTestedRevocation(false);
              sync();
            }}
            className="h-6 text-[10px]"
          >
            Reset
          </Button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => {
              modelRef.current!.login("alice", "engineer");
              sync();
            }}
            className="h-7 text-xs"
          >
            1. Login on api-1
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => {
              const ok = modelRef.current!.sendAuthenticatedRequest("api-2");
              if (ok) setTestedApi2Success(true);
              sync();
            }}
            className="h-7 text-xs"
          >
            2. Send Request → api-2
          </Button>
          <Button
            type="button"
            size="sm"
            variant="danger"
            onClick={() => {
              modelRef.current!.revokeCurrentSession();
              const ok = modelRef.current!.sendAuthenticatedRequest("api-1");
              if (!ok) setTestedRevocation(true);
              sync();
            }}
            className="h-7 text-xs"
          >
            3. Revoke Session &amp; Re-test
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 text-xs">
          <div className="rounded border border-border bg-background/60 p-3 space-y-1">
            <div className="font-semibold text-foreground">Browser Cookie Jar</div>
            <div className="font-mono-tabular text-[11px] text-accent">
              sid={snap.currentClientCookieId}
            </div>
            <div className="text-[10px] text-muted-foreground">
              Flags: HttpOnly={String(snap.cookieHttpOnly)} · Secure · SameSite={snap.cookieSameSite}
            </div>
          </div>

          <div className="rounded border border-border bg-background/60 p-3 space-y-1">
            <div className="font-semibold text-foreground">Session Store ({snap.storeMode})</div>
            <div className="text-[11px] text-muted-foreground">
              Stored sessions: {snap.activeSessions.length}
            </div>
            {snap.activeSessions.slice(-2).map((s) => (
              <div key={s.sessionId} className="font-mono-tabular text-[10px]">
                {s.sessionId}: {s.userId} [{s.revoked ? "REVOKED" : "ACTIVE"}]
              </div>
            ))}
          </div>

          <div className="rounded border border-border bg-background/60 p-3 space-y-1">
            <div className="font-semibold text-foreground">Fixation Defense</div>
            <div className="text-[11px] text-muted-foreground">
              Pre-login ID: <span className="font-mono-tabular">{snap.preLoginSessionId}</span>
            </div>
            <div className="text-[10px] text-success">
              Rotated on login: {String(snap.regenerateOnLogin)}
            </div>
          </div>
        </div>

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle="Session Scalability & Instant Revocation Challenge Passed"
          pendingTitle="Challenge: Verify Multi-Node Shared Session + Instant Revocation"
          description="1) Select Shared Redis Store, Login on api-1, and send a request routed to api-2 (accepted). 2) Click 'Revoke Session & Re-test' to confirm instant server-side invalidation."
        />
      </div>
    </div>
  );
}

// ============================================================================
// 2. JWT Authentication Panel (Lesson 74)
// ============================================================================

function JwtAuthPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const modelRef = React.useRef<JwtAuthModel | null>(null);
  if (!modelRef.current) modelRef.current = new JwtAuthModel();

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const [caughtTamperOrAlgNone, setCaughtTamperOrAlgNone] = React.useState(false);
  const [caughtAudienceOrExp, setCaughtAudienceOrExp] = React.useState(false);

  const sync = React.useCallback(() => {
    setSnap(modelRef.current!.getSnapshot());
  }, []);

  React.useEffect(() => {
    if (caughtTamperOrAlgNone && caughtAudienceOrExp && !challengePassed) {
      onChallengePassed();
    }
  }, [caughtTamperOrAlgNone, caughtAudienceOrExp, challengePassed, onChallengePassed]);

  const verifyAndTrack = (): void => {
    const rep = modelRef.current!.verifyOnResourceApi();
    if (!rep.valid && !rep.signatureVerified) {
      setCaughtTamperOrAlgNone(true);
    }
    if (!rep.valid && rep.signatureVerified) {
      setCaughtAudienceOrExp(true);
    }
    sync();
  };

  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-elevated/50 px-3 py-2">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold text-foreground">
            JWT Structure, Claims &amp; Verification Lab (Simulated JWS)
          </span>
          <Badge variant="muted" className="font-mono-tabular text-[10px]">
            Clock: {snap.nowSec}s / exp={snap.payload.exp}s
          </Badge>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            modelRef.current!.reset();
            setCaughtTamperOrAlgNone(false);
            setCaughtAudienceOrExp(false);
            sync();
          }}
          className="h-6 text-[10px]"
        >
          Reset Token
        </Button>
      </div>

      <div className="p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.tamperPayloadRoleToAdmin();
              sync();
            }}
            className="h-7 text-xs"
          >
            Tamper Payload (role=admin)
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.setAlgorithm(snap.alg === "HS256" ? "none" : "HS256");
              sync();
            }}
            className="h-7 text-xs"
          >
            Toggle alg: {snap.alg}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.setAudienceClaim(
                snap.payload.aud === "api.systemverse.dev"
                  ? "billing.other.dev"
                  : "api.systemverse.dev",
              );
              sync();
            }}
            className="h-7 text-xs"
          >
            Swap aud Claim
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.advanceClockSec(350);
              sync();
            }}
            className="h-7 gap-1 text-xs"
          >
            <Clock className="h-3 w-3" />
            Advance Clock +350s
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.markUserCompromisedOnServer();
              sync();
            }}
            className="h-7 text-xs"
          >
            Simulate Logout Notice
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={verifyAndTrack}
            className="h-7 text-xs"
          >
            Verify on API
          </Button>
        </div>

        {/* Decoded Cleartext Reminder */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
          <div className="rounded border border-border bg-background/60 p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">Decoded Claims (Cleartext Base64URL)</span>
              <Badge variant="warning" className="text-[9px]">NOT ENCRYPTED</Badge>
            </div>
            <pre className="overflow-x-auto rounded bg-surface p-2 font-mono-tabular text-[10px] text-muted-foreground">
              {JSON.stringify(snap.payload, null, 2)}
            </pre>
          </div>

          <div className="rounded border border-border bg-background/60 p-3 space-y-2">
            <div className="font-semibold text-foreground">API Verification Result</div>
            <div className="font-mono-tabular break-all text-[10px] text-accent">
              {snap.tokenCompact.slice(0, 96)}...
            </div>
            {snap.lastValidation ? (
              <div
                className={cn(
                  "rounded border p-2 text-[11px]",
                  snap.lastValidation.valid
                    ? "border-success/40 bg-success-muted/10 text-success"
                    : "border-danger/40 bg-danger-muted/10 text-danger",
                )}
              >
                {snap.lastValidation.reason}
              </div>
            ) : (
              <p className="text-[11px] text-muted-foreground">
                Click &quot;Verify on API&quot; to validate signature, `exp`, `iss`, and `aud`.
              </p>
            )}
          </div>
        </div>

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle="JWT Verification & Claims Challenge Passed"
          pendingTitle="Challenge: Catch Both Signature/alg Failure AND Claims Failure (aud/exp)"
          description="1) Tamper payload or switch alg to 'none', then click 'Verify on API' to reject unsigned/modified tokens. 2) Reset, swap aud claim or advance clock +350s, and click 'Verify on API' to catch claims mismatch/expiry."
        />
      </div>
    </div>
  );
}

// ============================================================================
// 3. Access & Refresh Tokens Panel (Lesson 75)
// ============================================================================

function AccessRefreshTokensPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const modelRef = React.useRef<TokenLifecycleModel | null>(null);
  if (!modelRef.current) modelRef.current = new TokenLifecycleModel();

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const sync = React.useCallback(() => setSnap(modelRef.current!.getSnapshot()), []);

  React.useEffect(() => {
    if (snap.rotationEnabled && snap.familyRevoked && !challengePassed) {
      onChallengePassed();
    }
  }, [snap.rotationEnabled, snap.familyRevoked, challengePassed, onChallengePassed]);

  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-elevated/50 px-3 py-2">
        <div className="flex items-center gap-2">
          <RefreshCw className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold text-foreground">
            Access vs Refresh Tokens &amp; Rotation Reuse Detection
          </span>
          <Badge variant={snap.familyRevoked ? "danger" : "success"} className="text-[10px]">
            {snap.familyRevoked ? "FAMILY REVOKED" : `Active (${snap.nowSec}s)`}
          </Badge>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={snap.rotationEnabled ? "default" : "danger"}
            onClick={() => {
              modelRef.current!.setRotationEnabled(!snap.rotationEnabled);
              sync();
            }}
            className="h-6 text-[10px]"
          >
            Rotation: {snap.rotationEnabled ? "ON" : "OFF"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.reset();
              sync();
            }}
            className="h-6 text-[10px]"
          >
            Reset
          </Button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.advanceSec(65);
              modelRef.current!.callApiWithAccessToken();
              sync();
            }}
            className="h-7 text-xs"
          >
            Expire Access (+65s) &amp; Call API
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => {
              modelRef.current!.copyRefreshTokenAsAttacker();
              sync();
            }}
            className="h-7 text-xs"
          >
            1. Steal Current Refresh Token
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              modelRef.current!.refreshWithToken(snap.currentRefreshId, "client");
              sync();
            }}
            className="h-7 text-xs"
          >
            2. Legitimate Client Refresh
          </Button>
          <Button
            type="button"
            size="sm"
            variant="danger"
            disabled={!snap.stolenRefreshId}
            onClick={() => {
              if (snap.stolenRefreshId) {
                modelRef.current!.refreshWithToken(snap.stolenRefreshId, "attacker");
                sync();
              }
            }}
            className="h-7 text-xs"
          >
            3. Attacker Replays Stolen {snap.stolenRefreshId ?? "rt"}
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
          <div className="rounded border border-border bg-background/60 p-3 space-y-1.5">
            <div className="font-semibold text-foreground">Current Token State</div>
            <div className="font-mono-tabular text-[11px]">
              Access Token: <span className="text-accent">{snap.accessTokenId}</span> (exp={snap.accessExpSec}s)
            </div>
            <div className="font-mono-tabular text-[11px]">
              Client Refresh: <span className="text-foreground">{snap.currentRefreshId}</span>
            </div>
            <div className="font-mono-tabular text-[11px]">
              Stolen Copy: <span className="text-warning">{snap.stolenRefreshId ?? "none"}</span>
            </div>
          </div>

          <div className="rounded border border-border bg-background/60 p-3 space-y-1.5">
            <div className="font-semibold text-foreground">Server Refresh Family (fam-1)</div>
            <div className="flex flex-wrap gap-1.5">
              {snap.refreshHistory.map((r) => (
                <Badge
                  key={r.id}
                  variant={r.revoked ? "danger" : r.used ? "warning" : "success"}
                  className="font-mono-tabular text-[10px]"
                >
                  {r.id}: {r.revoked ? "REVOKED" : r.used ? "USED" : "VALID"}
                </Badge>
              ))}
            </div>
          </div>
        </div>

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle="Refresh Token Rotation & Reuse Detection Passed"
          pendingTitle="Challenge: Trigger Family Revocation via Refresh Token Reuse"
          description="Keep Rotation: ON -> 1) Steal Current Refresh Token, 2) Legitimate Client Refresh (rotates rt-1 to rt-2), 3) Attacker Replays Stolen rt-1 so the server detects reuse and revokes the entire family."
        />
      </div>
    </div>
  );
}

// ============================================================================
// 4. OAuth 2.0 & OpenID Connect Panel (Lesson 76)
// ============================================================================

function OAuthOidcPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const modelRef = React.useRef<OAuthOidcFlowModel | null>(null);
  if (!modelRef.current) modelRef.current = new OAuthOidcFlowModel();

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const sync = React.useCallback(() => setSnap(modelRef.current!.getSnapshot()), []);

  React.useEffect(() => {
    if (
      snap.mode === "oidc_with_oauth2" &&
      snap.hasIdToken &&
      snap.codeInterceptionBlocked &&
      !challengePassed
    ) {
      onChallengePassed();
    }
  }, [snap.mode, snap.hasIdToken, snap.codeInterceptionBlocked, challengePassed, onChallengePassed]);

  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-elevated/50 px-3 py-2">
        <div className="flex items-center gap-2">
          <UserCheck className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold text-foreground">
            OAuth 2.0 (Authorization) vs OpenID Connect (Authentication) + PKCE
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={snap.mode === "oauth2_only" ? "default" : "outline"}
            onClick={() => {
              modelRef.current!.setConfig({ mode: "oauth2_only" });
              sync();
            }}
            className="h-6 text-[10px]"
          >
            OAuth 2.0 Only
          </Button>
          <Button
            type="button"
            size="sm"
            variant={snap.mode === "oidc_with_oauth2" ? "default" : "outline"}
            onClick={() => {
              modelRef.current!.setConfig({ mode: "oidc_with_oauth2" });
              sync();
            }}
            className="h-6 text-[10px]"
          >
            OAuth 2.0 + OIDC (openid)
          </Button>
          <Button
            type="button"
            size="sm"
            variant={snap.pkceEnabled ? "secondary" : "danger"}
            onClick={() => {
              modelRef.current!.setConfig({ pkceEnabled: !snap.pkceEnabled });
              sync();
            }}
            className="h-6 text-[10px]"
          >
            PKCE: {snap.pkceEnabled ? "ON" : "OFF"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.reset();
              sync();
            }}
            className="h-6 text-[10px]"
          >
            Reset
          </Button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => {
              modelRef.current!.stepForward();
              sync();
            }}
            className="h-7 gap-1 text-xs"
          >
            <ArrowRight className="h-3 w-3" />
            Next Sequence Step ({snap.activeStep}/{snap.steps.length})
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.testInterceptedCodeAttack();
              sync();
            }}
            className="h-7 gap-1 text-xs"
          >
            <ShieldAlert className="h-3 w-3 text-warning" />
            Test Intercepted Auth Code Attack
          </Button>
        </div>

        {/* Protocol Sequence Steps */}
        <div className="space-y-2">
          {snap.steps.map((s) => {
            const reached = snap.activeStep >= s.step;
            return (
              <div
                key={s.step}
                className={cn(
                  "rounded border p-2.5 text-xs transition-colors",
                  reached
                    ? "border-accent/50 bg-accent-muted/15"
                    : "border-border bg-background/40 opacity-65",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">
                    Step {s.step}: {s.from} → {s.to}
                  </span>
                  <Badge variant={reached ? "accent" : "muted"} className="text-[10px]">
                    {reached ? "Executed" : "Pending"}
                  </Badge>
                </div>
                <div className="mt-1 font-mono-tabular text-[11px] text-accent">{s.label}</div>
                <p className="mt-0.5 text-[11px] text-muted-foreground">{s.detail}</p>
              </div>
            );
          })}
        </div>

        {/* Token Result Comparison */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
          <div className="rounded border border-border bg-background/60 p-2.5">
            <div className="text-[10px] text-muted-foreground">OAuth 2.0 Access Token</div>
            <div className="mt-0.5 font-semibold text-foreground">
              {snap.hasAccessToken ? "Issued (API Authorization)" : "Pending"}
            </div>
          </div>
          <div className="rounded border border-border bg-background/60 p-2.5">
            <div className="text-[10px] text-muted-foreground">OIDC ID Token (id_token)</div>
            <div className="mt-0.5 font-semibold text-foreground">
              {snap.hasIdToken
                ? "Issued (User Authentication)"
                : snap.mode === "oauth2_only"
                  ? "Absent (OAuth-only)"
                  : "Pending"}
            </div>
          </div>
          <div className="rounded border border-border bg-background/60 p-2.5">
            <div className="text-[10px] text-muted-foreground">PKCE Code Interception Defense</div>
            <div className="mt-0.5 font-semibold text-foreground">
              {snap.codeInterceptionBlocked ? (
                <span className="inline-flex items-center gap-1 text-success">
                  <ShieldCheck className="h-3.5 w-3.5" /> Blocked
                </span>
              ) : (
                "Not tested yet"
              )}
            </div>
          </div>
        </div>

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle="OAuth 2.0 + OIDC & PKCE Challenge Passed"
          pendingTitle="Challenge: Complete OIDC Flow (id_token + access_token) and Block Code Interception with PKCE"
          description="Select 'OAuth 2.0 + OIDC (openid)' with PKCE ON, advance through all 4 sequence steps, and click 'Test Intercepted Auth Code Attack' to verify PKCE blocks stolen code redemption."
        />
      </div>
    </div>
  );
}

// ============================================================================
// 5. RBAC vs ABAC Policy Panel (Lesson 77)
// ============================================================================

function RbacVsAbacPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const modelRef = React.useRef<AccessControlPolicyModel | null>(null);
  if (!modelRef.current) modelRef.current = new AccessControlPolicyModel();

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const [lastOutcome, setLastOutcome] = React.useState<PolicyEvaluationOutcome | null>(null);
  const [sawBothAllow, setSawBothAllow] = React.useState(false);

  const runEval = React.useCallback(() => {
    const out = modelRef.current!.evaluate();
    setLastOutcome(out);
    if (out.rbacAllowed && out.abacAllowed) {
      setSawBothAllow(true);
    }
    setSnap(modelRef.current!.getSnapshot());
  }, []);

  React.useEffect(() => {
    if (snap.divergenceObserved && sawBothAllow && !challengePassed) {
      onChallengePassed();
    }
  }, [snap.divergenceObserved, sawBothAllow, challengePassed, onChallengePassed]);

  const c = snap.context;

  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-elevated/50 px-3 py-2">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold text-foreground">
            RBAC vs ABAC Policy Evaluation Comparator
          </span>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            modelRef.current!.reset();
            setLastOutcome(null);
            setSawBothAllow(false);
            setSnap(modelRef.current!.getSnapshot());
          }}
          className="h-6 text-[10px]"
        >
          Reset
        </Button>
      </div>

      <div className="p-4 space-y-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 text-xs">
          <div className="rounded border border-border bg-background/60 p-3 space-y-2">
            <div className="font-semibold text-foreground">Subject Attributes</div>
            <label className="block space-y-1 text-[11px]">
              <span className="text-muted-foreground">Role:</span>
              <select
                value={c.subjectRole}
                onChange={(e) => {
                  modelRef.current!.setContext({ subjectRole: e.target.value as AccessRole });
                  setSnap(modelRef.current!.getSnapshot());
                }}
                className="w-full rounded border border-border bg-surface px-2 py-1 text-xs"
              >
                <option value="viewer">viewer</option>
                <option value="editor">editor</option>
                <option value="admin">admin</option>
              </select>
            </label>
            <label className="block space-y-1 text-[11px]">
              <span className="text-muted-foreground">Department:</span>
              <select
                value={c.subjectDept}
                onChange={(e) => {
                  modelRef.current!.setContext({ subjectDept: e.target.value as DepartmentName });
                  setSnap(modelRef.current!.getSnapshot());
                }}
                className="w-full rounded border border-border bg-surface px-2 py-1 text-xs"
              >
                <option value="marketing">marketing</option>
                <option value="finance">finance</option>
                <option value="engineering">engineering</option>
              </select>
            </label>
            <div className="flex gap-1">
              {([1, 2, 3] as const).map((lvl) => (
                <Button
                  key={lvl}
                  type="button"
                  size="sm"
                  variant={c.subjectClearance === lvl ? "default" : "outline"}
                  onClick={() => {
                    modelRef.current!.setContext({ subjectClearance: lvl });
                    setSnap(modelRef.current!.getSnapshot());
                  }}
                  className="h-6 flex-1 text-[10px]"
                >
                  Clearance {lvl}
                </Button>
              ))}
            </div>
          </div>

          <div className="rounded border border-border bg-background/60 p-3 space-y-2">
            <div className="font-semibold text-foreground">Resource &amp; Action</div>
            <div className="text-[11px] text-muted-foreground">
              Target Doc: <span className="text-foreground font-semibold">Finance Ledger (Class 2)</span>
            </div>
            <div className="flex gap-1">
              {(["read", "write", "delete"] as const).map((act: AccessAction) => (
                <Button
                  key={act}
                  type="button"
                  size="sm"
                  variant={c.action === act ? "default" : "outline"}
                  onClick={() => {
                    modelRef.current!.setContext({ action: act });
                    setSnap(modelRef.current!.getSnapshot());
                  }}
                  className="h-6 flex-1 text-[10px] uppercase"
                >
                  {act}
                </Button>
              ))}
            </div>
          </div>

          <div className="rounded border border-border bg-background/60 p-3 space-y-2">
            <div className="font-semibold text-foreground">Environment Context</div>
            <Button
              type="button"
              size="sm"
              variant={c.mfaVerified ? "secondary" : "outline"}
              onClick={() => {
                modelRef.current!.setContext({ mfaVerified: !c.mfaVerified });
                setSnap(modelRef.current!.getSnapshot());
              }}
              className="h-7 w-full text-[11px]"
            >
              MFA Verified: {c.mfaVerified ? "YES" : "NO"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={c.corporateIp ? "secondary" : "outline"}
              onClick={() => {
                modelRef.current!.setContext({ corporateIp: !c.corporateIp });
                setSnap(modelRef.current!.getSnapshot());
              }}
              className="h-7 w-full text-[11px]"
            >
              Corporate IP: {c.corporateIp ? "YES" : "NO"}
            </Button>
          </div>
        </div>

        <Button type="button" size="sm" onClick={runEval} className="h-7 text-xs">
          Evaluate RBAC vs ABAC Policy
        </Button>

        {lastOutcome && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
            <div
              className={cn(
                "rounded border p-3 space-y-1",
                lastOutcome.rbacAllowed
                  ? "border-warning/40 bg-warning-muted/10"
                  : "border-border bg-background/60",
              )}
            >
              <div className="font-semibold">
                RBAC Decision: {lastOutcome.rbacAllowed ? "ALLOW" : "DENY"}
              </div>
              <p className="text-[11px] text-muted-foreground">{lastOutcome.rbacReason}</p>
            </div>
            <div
              className={cn(
                "rounded border p-3 space-y-1",
                lastOutcome.abacAllowed
                  ? "border-success/40 bg-success-muted/10"
                  : "border-danger/40 bg-danger-muted/10",
              )}
            >
              <div className="font-semibold">
                ABAC Decision: {lastOutcome.abacAllowed ? "ALLOW" : "DENY"}
              </div>
              <p className="text-[11px] text-muted-foreground">
                {lastOutcome.abacAllowed
                  ? "All subject, resource, and environment attribute rules satisfied."
                  : lastOutcome.abacFailedRules.join(" · ")}
              </p>
            </div>
          </div>
        )}

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle="RBAC vs ABAC Policy Divergence Challenge Passed"
          pendingTitle="Challenge: Trigger RBAC/ABAC Divergence, Then Satisfy Full ABAC Context"
          description="1) Evaluate default (Marketing Editor without MFA -> RBAC ALLOWS, ABAC DENIES). 2) Change Department to Finance, Clearance >= 2, and MFA Verified: YES, then re-evaluate so both RBAC and ABAC ALLOW."
        />
      </div>
    </div>
  );
}

// ============================================================================
// 6. CORS, CSRF & XSS Self-Contained Sandbox Panel (Lesson 78)
// ============================================================================

function CorsCsrfXssPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const modelRef = React.useRef<WebSecurityThreatModel | null>(null);
  if (!modelRef.current) modelRef.current = new WebSecurityThreatModel();

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const sync = React.useCallback(() => setSnap(modelRef.current!.getSnapshot()), []);

  React.useEffect(() => {
    if (
      snap.corsCurlBypassObserved &&
      snap.csrfMitigatedObserved &&
      snap.xssMitigatedObserved &&
      !challengePassed
    ) {
      onChallengePassed();
    }
  }, [
    snap.corsCurlBypassObserved,
    snap.csrfMitigatedObserved,
    snap.xssMitigatedObserved,
    challengePassed,
    onChallengePassed,
  ]);

  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-elevated/50 px-3 py-2">
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold text-foreground">
            Self-Contained Web Threat Sandbox: CORS vs CSRF vs XSS
          </span>
          <Badge variant="muted" className="text-[10px]">In-Memory Only</Badge>
        </div>
        <div className="flex items-center gap-1.5">
          {(["cors", "csrf", "xss"] as const).map((m: WebThreatMode) => (
            <Button
              key={m}
              type="button"
              size="sm"
              variant={snap.mode === m ? "default" : "outline"}
              onClick={() => {
                modelRef.current!.setConfig({ mode: m });
                sync();
              }}
              className="h-6 text-[10px] uppercase"
            >
              {m}
            </Button>
          ))}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.reset();
              sync();
            }}
            className="h-6 text-[10px]"
          >
            Reset
          </Button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {snap.mode === "cors" && (
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant={snap.corsAllowOrigin === "https://app.bank.sim" ? "default" : "outline"}
                onClick={() => {
                  modelRef.current!.setConfig({
                    corsAllowOrigin: snap.corsAllowOrigin === "*" ? "https://app.bank.sim" : "*",
                  });
                  sync();
                }}
                className="h-7 text-xs"
              >
                Allow-Origin: {snap.corsAllowOrigin}
              </Button>
              <Button
                type="button"
                size="sm"
                variant={snap.apiHasAuthCheck ? "default" : "danger"}
                onClick={() => {
                  modelRef.current!.setConfig({ apiHasAuthCheck: !snap.apiHasAuthCheck });
                  sync();
                }}
                className="h-7 text-xs"
              >
                Server Auth Check: {snap.apiHasAuthCheck ? "ON" : "OFF"}
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  modelRef.current!.simulateCorsRequest("evil_browser");
                  sync();
                }}
                className="h-7 text-xs"
              >
                Test Evil Browser Fetch
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  modelRef.current!.simulateCorsRequest("curl_cli");
                  sync();
                }}
                className="h-7 text-xs"
              >
                Test Non-Browser curl CLI
              </Button>
            </div>
          </div>
        )}

        {snap.mode === "csrf" && (
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant={snap.sameSitePolicy === "Lax" ? "default" : "danger"}
                onClick={() => {
                  modelRef.current!.setConfig({
                    sameSitePolicy: snap.sameSitePolicy === "None" ? "Lax" : "None",
                  });
                  sync();
                }}
                className="h-7 text-xs"
              >
                Cookie SameSite: {snap.sameSitePolicy}
              </Button>
              <Button
                type="button"
                size="sm"
                variant={snap.csrfTokenChecked ? "default" : "outline"}
                onClick={() => {
                  modelRef.current!.setConfig({ csrfTokenChecked: !snap.csrfTokenChecked });
                  sync();
                }}
                className="h-7 text-xs"
              >
                Anti-CSRF Token: {snap.csrfTokenChecked ? "ON" : "OFF"}
              </Button>
            </div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                modelRef.current!.simulateCsrfAttack();
                sync();
              }}
              className="h-7 text-xs"
            >
              Simulate Cross-Site Form POST Attack
            </Button>
          </div>
        )}

        {snap.mode === "xss" && (
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant={snap.xssOutputEscaped ? "default" : "danger"}
                onClick={() => {
                  modelRef.current!.setConfig({ xssOutputEscaped: !snap.xssOutputEscaped });
                  sync();
                }}
                className="h-7 text-xs"
              >
                Output Encoding: {snap.xssOutputEscaped ? "ON" : "OFF"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant={snap.cspEnabled ? "default" : "outline"}
                onClick={() => {
                  modelRef.current!.setConfig({ cspEnabled: !snap.cspEnabled });
                  sync();
                }}
                className="h-7 text-xs"
              >
                Strict CSP: {snap.cspEnabled ? "ON" : "OFF"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant={snap.cookieHttpOnly ? "secondary" : "outline"}
                onClick={() => {
                  modelRef.current!.setConfig({ cookieHttpOnly: !snap.cookieHttpOnly });
                  sync();
                }}
                className="h-7 text-xs"
              >
                HttpOnly: {snap.cookieHttpOnly ? "ON" : "OFF"}
              </Button>
            </div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                modelRef.current!.simulateXssInjection();
                sync();
              }}
              className="h-7 text-xs"
            >
              Simulate Untrusted Script Payload
            </Button>
          </div>
        )}

        <div className="grid grid-cols-3 gap-2 text-[11px]">
          <Badge variant={snap.corsCurlBypassObserved ? "success" : "muted"} className="justify-center py-1">
            CORS curl demo: {snap.corsCurlBypassObserved ? "Done" : "Pending"}
          </Badge>
          <Badge variant={snap.csrfMitigatedObserved ? "success" : "muted"} className="justify-center py-1">
            CSRF blocked: {snap.csrfMitigatedObserved ? "Done" : "Pending"}
          </Badge>
          <Badge variant={snap.xssMitigatedObserved ? "success" : "muted"} className="justify-center py-1">
            XSS neutralized: {snap.xssMitigatedObserved ? "Done" : "Pending"}
          </Badge>
        </div>

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle="Web Security Triad (CORS, CSRF, XSS) Challenge Passed"
          pendingTitle="Challenge: Test CORS curl Bypass, Mitigate CSRF, and Neutralize XSS"
          description="1) In CORS tab (with Server Auth OFF), click 'Test Non-Browser curl CLI' to see CORS bypassed. 2) In CSRF tab, enable SameSite=Lax or Anti-CSRF Token and test attack. 3) In XSS tab, enable Output Encoding or CSP and test payload."
        />
      </div>
    </div>
  );
}

// ============================================================================
// 7. Zero Trust & mTLS Panel (Lesson 80)
// ============================================================================

function ZeroTrustMtlsPanel({
  challengePassed,
  onChallengePassed,
}: {
  readonly challengePassed: boolean;
  readonly onChallengePassed: () => void;
}): React.JSX.Element {
  const modelRef = React.useRef<ZeroTrustMtlsModel | null>(null);
  if (!modelRef.current) modelRef.current = new ZeroTrustMtlsModel();

  const [snap, setSnap] = React.useState(() => modelRef.current!.getSnapshot());
  const sync = React.useCallback(() => setSnap(modelRef.current!.getSnapshot()), []);

  React.useEffect(() => {
    if (
      snap.perimeterBreachObserved &&
      snap.lastLateralBlocked &&
      snap.mtlsVerifiedObserved &&
      !challengePassed
    ) {
      onChallengePassed();
    }
  }, [
    snap.perimeterBreachObserved,
    snap.lastLateralBlocked,
    snap.mtlsVerifiedObserved,
    challengePassed,
    onChallengePassed,
  ]);

  return (
    <div className="rounded-lg border border-border bg-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-elevated/50 px-3 py-2">
        <div className="flex items-center gap-2">
          <Network className="h-4 w-4 text-accent" />
          <span className="text-xs font-semibold text-foreground">
            Zero Trust Service Mesh &amp; Mutual TLS (mTLS) Simulator
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={snap.archMode === "perimeter_trust" ? "danger" : "outline"}
            onClick={() => {
              modelRef.current!.setConfig({ archMode: "perimeter_trust" });
              sync();
            }}
            className="h-6 text-[10px]"
          >
            Perimeter Castle-and-Moat
          </Button>
          <Button
            type="button"
            size="sm"
            variant={snap.archMode === "zero_trust_mtls" ? "default" : "outline"}
            onClick={() => {
              modelRef.current!.setConfig({ archMode: "zero_trust_mtls" });
              sync();
            }}
            className="h-6 text-[10px]"
          >
            Zero Trust + mTLS
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              modelRef.current!.reset();
              sync();
            }}
            className="h-6 text-[10px]"
          >
            Reset
          </Button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted-foreground">checkout-api Cert:</span>
          {(
            [
              { id: "valid_checkout", label: "Valid SPIFFE SVID" },
              { id: "missing", label: "No Client Cert" },
              { id: "expired", label: "Expired Cert" },
              { id: "untrusted_ca", label: "Untrusted CA" },
            ] as const
          ).map((opt) => (
            <Button
              key={opt.id}
              type="button"
              size="sm"
              variant={snap.clientCert === opt.id ? "secondary" : "outline"}
              onClick={() => {
                modelRef.current!.setConfig({ clientCert: opt.id as ClientCertStatus });
                sync();
              }}
              className="h-6 text-[10px]"
            >
              {opt.label}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => {
              modelRef.current!.attemptServiceCall("checkout-api");
              sync();
            }}
            className="h-7 text-xs"
          >
            Call payments-ledger (from checkout-api)
          </Button>
          <Button
            type="button"
            size="sm"
            variant="danger"
            onClick={() => {
              modelRef.current!.attemptServiceCall("compromised-analytics-pod");
              sync();
            }}
            className="h-7 text-xs"
          >
            Simulate Lateral Move (from compromised-analytics-pod)
          </Button>
        </div>

        <div className="rounded border border-border bg-background/50 p-2.5 text-[11px] space-y-1">
          <div className="font-semibold text-foreground">Zero Trust &amp; mTLS Trust Assumptions:</div>
          <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2 text-muted-foreground text-[10px]">
            {snap.trustAssumptions.map((t) => (
              <li key={t}>• {t}</li>
            ))}
          </ul>
        </div>

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle="Zero Trust & mTLS Verification Challenge Passed"
          pendingTitle="Challenge: Expose Perimeter Breach, Then Block Lateral Movement with Zero Trust mTLS"
          description="1) In Perimeter Castle-and-Moat mode, click 'Simulate Lateral Move' to observe internal VPC breach. 2) Switch to 'Zero Trust + mTLS', repeat 'Simulate Lateral Move' (blocked by policy), and verify legitimate 'checkout-api' call with Valid SPIFFE SVID."
        />
      </div>
    </div>
  );
}

// ============================================================================
// Host Export
// ============================================================================

export function SecurityArchitectureVisualizer({
  scenarioKey,
  challengePassed,
  onChallengePassed,
}: SecurityArchitectureVisualizerProps): React.JSX.Element {
  switch (scenarioKey) {
    case "session-authentication":
      return (
        <SessionAuthPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "jwt-authentication":
      return (
        <JwtAuthPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "access-refresh-tokens":
      return (
        <AccessRefreshTokensPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "oauth2-oidc":
      return (
        <OAuthOidcPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "rbac-vs-abac":
      return (
        <RbacVsAbacPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "cors-csrf-xss":
      return (
        <CorsCsrfXssPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    case "zero-trust-mtls":
      return (
        <ZeroTrustMtlsPanel
          challengePassed={challengePassed}
          onChallengePassed={onChallengePassed}
        />
      );
    default:
      return (
        <div className="rounded border border-border bg-surface p-4 text-xs text-muted-foreground">
          Unsupported security scenario key: {scenarioKey}
        </div>
      );
  }
}
