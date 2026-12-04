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
import { tBi, type Locale } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";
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

function formatAuthStatus(status: string, locale: Locale): string {
  switch (status) {
    case "authenticated":
      return tBi(locale, "Đã xác thực", "authenticated");
    case "rejected_revoked":
      return tBi(locale, "Bị từ chối (đã thu hồi)", "rejected_revoked");
    case "rejected_missing_store":
      return tBi(locale, "Bị từ chối (thiếu kho session)", "rejected_missing_store");
    case "unauthenticated":
      return tBi(locale, "Chưa xác thực", "unauthenticated");
    default:
      return status;
  }
}

function localizeJwtReason(reason: string, locale: Locale): string {
  if (locale !== "vi") return reason;
  if (reason.startsWith('Rejected: insecure alg="none"')) {
    return 'Bị từ chối: alg="none" không an toàn bị cấm bởi danh sách thuật toán cho phép (allowlist) của bộ xác minh.';
  }
  if (reason.startsWith("Rejected (401): signature verification failed")) {
    return "Bị từ chối (401): xác minh chữ ký thất bại — payload đã bị chỉnh sửa sau khi ký.";
  }
  if (reason.startsWith("Rejected (401): token expired")) {
    return reason.replace("Rejected (401): token expired", "Bị từ chối (401): token đã hết hạn");
  }
  if (reason.startsWith("Rejected (401): untrusted issuer")) {
    return reason.replace("Rejected (401): untrusted issuer", "Bị từ chối (401): issuer không đáng tin cậy");
  }
  if (reason.startsWith("Rejected (403): audience mismatch")) {
    return reason
      .replace("Rejected (403): audience mismatch", "Bị từ chối (403): sai audience (`aud`)")
      .replace(
        "prevents confused-deputy token replay across services.",
        "ngăn chặn phát lại token nhầm dịch vụ (confused-deputy).",
      );
  }
  if (reason.startsWith("Accepted (200):")) {
    return reason
      .replace("Accepted (200):", "Chấp nhận (200):")
      .replace("valid signature, active exp, trusted iss & aud", "chữ ký hợp lệ, còn hạn exp, iss & aud tin cậy");
  }
  return reason;
}

function localizeOAuthStepLabel(label: string, locale: Locale): string {
  if (locale !== "vi") return label;
  if (label.startsWith("User authenticates & consents")) {
    return label.replace(
      "User authenticates & consents → returns 302",
      "Người dùng xác thực & cấp quyền → trả về 302",
    );
  }
  if (label.startsWith("Returns access_token")) {
    return "Trả về access_token (cho Resource API) + id_token JWT (để Client xác thực người dùng)";
  }
  if (label.startsWith("Returns ONLY opaque/scoped access_token")) {
    return "CHỈ trả về access_token theo phạm vi (Client KHÔNG được suy diễn danh tính đăng nhập từ token này!)";
  }
  return label;
}

function localizeOAuthStepDetail(detail: string, locale: Locale): string {
  if (locale !== "vi") return detail;
  const map: Record<string, string> = {
    "Client generates random code_verifier and sends SHA-256 code_challenge + CSRF state.":
      "Client tạo ngẫu nhiên `code_verifier` và gửi `code_challenge` (SHA-256) + `state` chống CSRF.",
    "Missing PKCE: authorization code interception is possible for public/SPA/mobile clients.":
      "Thiếu PKCE: mã ủy quyền có thể bị đánh cắp trên các client công khai/SPA/mobile.",
    "Client verifies returned state matches local session state before accepting code.":
      "Client kiểm tra `state` trả về khớp với state phiên cục bộ trước khi nhận `code`.",
    "No state validation: vulnerable to Login CSRF forcing victim into attacker's account.":
      "Không kiểm tra `state`: dễ bị Login CSRF ép nạn nhân đăng nhập vào tài khoản kẻ tấn công.",
    "Auth server hashes code_verifier and verifies it equals stored code_challenge.":
      "Auth server băm `code_verifier` và kiểm tra khớp với `code_challenge` đã lưu.",
    "Without PKCE, any attacker who intercepted `ac_991` can exchange it directly.":
      "Không có PKCE, bất kỳ kẻ tấn công nào chặn được `ac_991` đều có thể đổi trực tiếp lấy token.",
    "OIDC `id_token` contains `sub`, `iss`, `aud=client_id`, `nonce`, and `exp` proving who logged in.":
      "OIDC `id_token` chứa `sub`, `iss`, `aud=client_id`, `nonce` và `exp` chứng minh ai đã đăng nhập.",
    "OAuth 2.0 Access Token is meant for the Resource Server (`aud=api`), NOT for authenticating the user to the Client.":
      "OAuth 2.0 Access Token dành cho Resource Server (`aud=api`), KHÔNG dùng để xác thực người dùng với Client.",
  };
  return map[detail] ?? detail;
}

function localizeRbacReason(reason: string, locale: Locale): string {
  if (locale !== "vi") return reason;
  if (reason.startsWith("RBAC ALLOWS:")) {
    return reason
      .replace("RBAC ALLOWS: role", "RBAC CHO PHÉP (ALLOW): vai trò")
      .replace("grants", "cấp quyền")
      .replace(
        "globally (ignores dept/clearance/MFA/IP).",
        "trên toàn hệ thống (bỏ qua phòng ban/mức bảo mật/MFA/IP).",
      );
  }
  if (reason.startsWith("RBAC DENIES:")) {
    return reason
      .replace("RBAC DENIES: role", "RBAC TỪ CHỐI (DENY): vai trò")
      .replace("lacks", "không có quyền thực hiện hành động")
      .replace("action.", ".");
  }
  return reason;
}

function localizeAbacRule(rule: string, locale: Locale): string {
  if (locale !== "vi") return rule;
  if (rule.startsWith("Role ")) {
    return rule
      .replace("Role ", "Vai trò ")
      .replace(" lacks base action ", " thiếu quyền cơ bản ");
  }
  if (rule.startsWith("Department mismatch")) {
    return rule.replace("Department mismatch", "Không khớp phòng ban");
  }
  if (rule.startsWith("Clearance ")) {
    return rule
      .replace("Clearance ", "Mức bảo mật ")
      .replace("< doc classification ", "< phân loại tài liệu ");
  }
  if (rule === "MFA required for classification >= 2") {
    return "Yêu cầu MFA cho tài liệu phân loại >= 2";
  }
  if (rule === "Delete requires corporate network IP") {
    return "Hành động Delete yêu cầu IP mạng nội bộ công ty";
  }
  return rule;
}

const ZERO_TRUST_ASSUMPTIONS_VI_MAP: Record<string, string> = {
  "Root/Intermediate CA private keys remain uncompromised (compromised CA allows rogue SVID cert signing).":
    "Khóa bí mật của Root/Intermediate CA không bị lộ (lộ CA cho phép ký chứng chỉ SVID giả mạo).",
  "Workload private keys are protected via hardware/TPM or short-lived automated SPIFFE rotation (hours, not years).":
    "Khóa bí mật của workload được bảo vệ qua phần cứng/TPM hoặc xoay vòng SPIFFE tự động ngắn hạn (tính theo giờ, không phải năm).",
  "Node clocks are reasonably synchronized so certificate NotBefore / NotAfter expiration checks remain accurate.":
    "Đồng hồ các node được đồng bộ hợp lý để kiểm tra hạn NotBefore / NotAfter của chứng chỉ luôn chính xác.",
  "Short cert TTLs or OCSP/CRL revocation handle compromised pods faster than manual static certs.":
    "TTL chứng chỉ ngắn hoặc thu hồi OCSP/CRL xử lý pod bị xâm nhập nhanh hơn nhiều so với chứng chỉ tĩnh thủ công.",
};

function localizeZeroTrustAssumption(item: string, locale: Locale): string {
  if (locale === "vi") {
    return ZERO_TRUST_ASSUMPTIONS_VI_MAP[item] ?? item;
  }
  return item;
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
  const locale = useLocale();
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
            {tBi(
              locale,
              "Lab Phiên Stateful trên Server & Bảo mật Cookie",
              "Stateful Server Session & Cookie Security Lab",
            )}
          </span>
          <Badge
            variant={snap.lastAuthStatus === "authenticated" ? "success" : "muted"}
            className="text-[10px]"
          >
            {formatAuthStatus(snap.lastAuthStatus, locale)}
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
            {tBi(locale, "RAM cục bộ api-1", "Local api-1 RAM")}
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
            {tBi(locale, "Kho Redis dùng chung", "Shared Redis Store")}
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
            {tBi(locale, "Đặt lại", "Reset")}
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
            {tBi(locale, "1. Đăng nhập trên api-1", "1. Login on api-1")}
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
            {tBi(locale, "2. Gửi Request → api-2", "2. Send Request → api-2")}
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
            {tBi(locale, "3. Thu hồi Session & Kiểm tra lại", "3. Revoke Session & Re-test")}
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 text-xs">
          <div className="rounded border border-border bg-background/60 p-3 space-y-1">
            <div className="font-semibold text-foreground">
              {tBi(locale, "Kho Cookie Trình duyệt", "Browser Cookie Jar")}
            </div>
            <div className="font-mono-tabular text-[11px] text-accent">
              sid={snap.currentClientCookieId}
            </div>
            <div className="text-[10px] text-muted-foreground">
              {tBi(locale, "Cờ:", "Flags:")} HttpOnly={String(snap.cookieHttpOnly)} · Secure · SameSite=
              {snap.cookieSameSite}
            </div>
          </div>

          <div className="rounded border border-border bg-background/60 p-3 space-y-1">
            <div className="font-semibold text-foreground">
              {tBi(locale, "Kho Session", "Session Store")} (
              {snap.storeMode === "shared_redis"
                ? tBi(locale, "Redis dùng chung", "shared_redis")
                : tBi(locale, "RAM api-1", "in_memory_single")}
              )
            </div>
            <div className="text-[11px] text-muted-foreground">
              {tBi(locale, "Số session đang lưu:", "Stored sessions:")} {snap.activeSessions.length}
            </div>
            {snap.activeSessions.slice(-2).map((s) => (
              <div key={s.sessionId} className="font-mono-tabular text-[10px]">
                {s.sessionId}: {s.userId} [
                {s.revoked ? tBi(locale, "ĐÃ THU HỒI", "REVOKED") : tBi(locale, "HOẠT ĐỘNG", "ACTIVE")}]
              </div>
            ))}
          </div>

          <div className="rounded border border-border bg-background/60 p-3 space-y-1">
            <div className="font-semibold text-foreground">
              {tBi(locale, "Chống Session Fixation", "Fixation Defense")}
            </div>
            <div className="text-[11px] text-muted-foreground">
              {tBi(locale, "ID trước đăng nhập:", "Pre-login ID:")}{" "}
              <span className="font-mono-tabular">{snap.preLoginSessionId}</span>
            </div>
            <div className="text-[10px] text-success">
              {tBi(locale, "Đổi ID khi đăng nhập:", "Rotated on login:")}{" "}
              {snap.regenerateOnLogin ? tBi(locale, "Có", "true") : tBi(locale, "Không", "false")}
            </div>
          </div>
        </div>

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle={tBi(
            locale,
            "Đã vượt qua thử thách Mở rộng Session & Thu hồi tức thì",
            "Session Scalability & Instant Revocation Challenge Passed",
          )}
          pendingTitle={tBi(
            locale,
            "Thử thách: Kiểm chứng Session dùng chung đa node + Thu hồi tức thì",
            "Challenge: Verify Multi-Node Shared Session + Instant Revocation",
          )}
          description={tBi(
            locale,
            "1) Chọn 'Kho Redis dùng chung', Đăng nhập trên api-1, rồi gửi request định tuyến sang api-2 (được chấp nhận). 2) Nhấn '3. Thu hồi Session & Kiểm tra lại' để xác nhận vô hiệu hóa tức thì phía server.",
            "1) Select Shared Redis Store, Login on api-1, and send a request routed to api-2 (accepted). 2) Click 'Revoke Session & Re-test' to confirm instant server-side invalidation.",
          )}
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
  const locale = useLocale();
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
            {tBi(
              locale,
              "Lab Cấu trúc JWT, Claims & Xác minh (JWS mô phỏng)",
              "JWT Structure, Claims & Verification Lab (Simulated JWS)",
            )}
          </span>
          <Badge variant="muted" className="font-mono-tabular text-[10px]">
            {tBi(locale, "Đồng hồ:", "Clock:")} {snap.nowSec}s / exp={snap.payload.exp}s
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
          {tBi(locale, "Đặt lại Token", "Reset Token")}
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
            {tBi(locale, "Sửa Payload (role=admin)", "Tamper Payload (role=admin)")}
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
            {tBi(locale, `Chuyển alg: ${snap.alg}`, `Toggle alg: ${snap.alg}`)}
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
            {tBi(locale, "Đổi aud Claim", "Swap aud Claim")}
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
            {tBi(locale, "Tua đồng hồ +350s", "Advance Clock +350s")}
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
            {tBi(locale, "Mô phỏng thông báo Đăng xuất", "Simulate Logout Notice")}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={verifyAndTrack}
            className="h-7 text-xs"
          >
            {tBi(locale, "Xác minh trên API", "Verify on API")}
          </Button>
        </div>

        {/* Decoded Cleartext Reminder */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
          <div className="rounded border border-border bg-background/60 p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">
                {tBi(
                  locale,
                  "Claims đã giải mã (Văn bản rõ Base64URL)",
                  "Decoded Claims (Cleartext Base64URL)",
                )}
              </span>
              <Badge variant="warning" className="text-[9px]">
                {tBi(locale, "KHÔNG MÃ HÓA", "NOT ENCRYPTED")}
              </Badge>
            </div>
            <pre className="overflow-x-auto rounded bg-surface p-2 font-mono-tabular text-[10px] text-muted-foreground">
              {JSON.stringify(snap.payload, null, 2)}
            </pre>
          </div>

          <div className="rounded border border-border bg-background/60 p-3 space-y-2">
            <div className="font-semibold text-foreground">
              {tBi(locale, "Kết quả xác minh API", "API Verification Result")}
            </div>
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
                {localizeJwtReason(snap.lastValidation.reason, locale)}
              </div>
            ) : (
              <p className="text-[11px] text-muted-foreground">
                {tBi(
                  locale,
                  'Nhấn "Xác minh trên API" để kiểm tra chữ ký, `exp`, `iss` và `aud`.',
                  'Click "Verify on API" to validate signature, `exp`, `iss`, and `aud`.',
                )}
              </p>
            )}
          </div>
        </div>

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle={tBi(
            locale,
            "Đã vượt qua thử thách Xác minh JWT & Claims",
            "JWT Verification & Claims Challenge Passed",
          )}
          pendingTitle={tBi(
            locale,
            "Thử thách: Bắt cả lỗi Chữ ký/alg VÀ lỗi Claims (aud/exp)",
            "Challenge: Catch Both Signature/alg Failure AND Claims Failure (aud/exp)",
          )}
          description={tBi(
            locale,
            "1) Sửa Payload hoặc chuyển alg sang 'none', rồi nhấn 'Xác minh trên API' để từ chối token bị sửa/chưa ký. 2) Đặt lại, đổi aud Claim hoặc tua đồng hồ +350s, rồi nhấn 'Xác minh trên API' để bắt lỗi sai aud/hết hạn.",
            "1) Tamper payload or switch alg to 'none', then click 'Verify on API' to reject unsigned/modified tokens. 2) Reset, swap aud claim or advance clock +350s, and click 'Verify on API' to catch claims mismatch/expiry.",
          )}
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
  const locale = useLocale();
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
            {tBi(
              locale,
              "Access Token vs Refresh Token & Phát hiện tái sử dụng khi Rotation",
              "Access vs Refresh Tokens & Rotation Reuse Detection",
            )}
          </span>
          <Badge variant={snap.familyRevoked ? "danger" : "success"} className="text-[10px]">
            {snap.familyRevoked
              ? tBi(locale, "ĐÃ THU HỒI TOÀN BỘ FAMILY", "FAMILY REVOKED")
              : tBi(locale, `Đang hoạt động (${snap.nowSec}s)`, `Active (${snap.nowSec}s)`)}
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
            Rotation: {snap.rotationEnabled ? tBi(locale, "BẬT", "ON") : tBi(locale, "TẮT", "OFF")}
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
            {tBi(locale, "Đặt lại", "Reset")}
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
            {tBi(
              locale,
              "Làm hết hạn Access (+65s) & Gọi API",
              "Expire Access (+65s) & Call API",
            )}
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
            {tBi(locale, "1. Đánh cắp Refresh Token hiện tại", "1. Steal Current Refresh Token")}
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
            {tBi(locale, "2. Client hợp lệ làm mới (Refresh)", "2. Legitimate Client Refresh")}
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
            {tBi(
              locale,
              `3. Kẻ tấn công phát lại ${snap.stolenRefreshId ?? "rt"} đã trộm`,
              `3. Attacker Replays Stolen ${snap.stolenRefreshId ?? "rt"}`,
            )}
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-xs">
          <div className="rounded border border-border bg-background/60 p-3 space-y-1.5">
            <div className="font-semibold text-foreground">
              {tBi(locale, "Trạng thái Token hiện tại", "Current Token State")}
            </div>
            <div className="font-mono-tabular text-[11px]">
              Access Token: <span className="text-accent">{snap.accessTokenId}</span> (exp=
              {snap.accessExpSec}s)
            </div>
            <div className="font-mono-tabular text-[11px]">
              {tBi(locale, "Refresh của Client:", "Client Refresh:")}{" "}
              <span className="text-foreground">{snap.currentRefreshId}</span>
            </div>
            <div className="font-mono-tabular text-[11px]">
              {tBi(locale, "Bản sao bị trộm:", "Stolen Copy:")}{" "}
              <span className="text-warning">
                {snap.stolenRefreshId ?? tBi(locale, "chưa có", "none")}
              </span>
            </div>
          </div>

          <div className="rounded border border-border bg-background/60 p-3 space-y-1.5">
            <div className="font-semibold text-foreground">
              {tBi(
                locale,
                "Chuỗi Refresh Family trên Server (fam-1)",
                "Server Refresh Family (fam-1)",
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {snap.refreshHistory.map((r) => (
                <Badge
                  key={r.id}
                  variant={r.revoked ? "danger" : r.used ? "warning" : "success"}
                  className="font-mono-tabular text-[10px]"
                >
                  {r.id}:{" "}
                  {r.revoked
                    ? tBi(locale, "ĐÃ THU HỒI", "REVOKED")
                    : r.used
                      ? tBi(locale, "ĐÃ DÙNG", "USED")
                      : tBi(locale, "HỢP LỆ", "VALID")}
                </Badge>
              ))}
            </div>
          </div>
        </div>

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle={tBi(
            locale,
            "Đã vượt qua thử thách Refresh Token Rotation & Phát hiện tái sử dụng",
            "Refresh Token Rotation & Reuse Detection Passed",
          )}
          pendingTitle={tBi(
            locale,
            "Thử thách: Kích hoạt thu hồi cả Family qua hành vi tái sử dụng Refresh Token",
            "Challenge: Trigger Family Revocation via Refresh Token Reuse",
          )}
          description={tBi(
            locale,
            "Giữ Rotation: BẬT -> 1) Đánh cắp Refresh Token hiện tại, 2) Client hợp lệ làm mới (xoay rt-1 sang rt-2), 3) Kẻ tấn công phát lại rt-1 đã trộm để server phát hiện tái sử dụng và thu hồi toàn bộ family.",
            "Keep Rotation: ON -> 1) Steal Current Refresh Token, 2) Legitimate Client Refresh (rotates rt-1 to rt-2), 3) Attacker Replays Stolen rt-1 so the server detects reuse and revokes the entire family.",
          )}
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
  const locale = useLocale();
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
            {tBi(
              locale,
              "OAuth 2.0 (Ủy quyền) vs OpenID Connect (Xác thực) + PKCE",
              "OAuth 2.0 (Authorization) vs OpenID Connect (Authentication) + PKCE",
            )}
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
            {tBi(locale, "Chỉ OAuth 2.0", "OAuth 2.0 Only")}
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
            PKCE: {snap.pkceEnabled ? tBi(locale, "BẬT", "ON") : tBi(locale, "TẮT", "OFF")}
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
            {tBi(locale, "Đặt lại", "Reset")}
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
            {tBi(
              locale,
              `Bước tiếp theo (${snap.activeStep}/${snap.steps.length})`,
              `Next Sequence Step (${snap.activeStep}/${snap.steps.length})`,
            )}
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
            {tBi(locale, "Thử tấn công chặn Auth Code", "Test Intercepted Auth Code Attack")}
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
                    {tBi(locale, "Bước", "Step")} {s.step}: {s.from} → {s.to}
                  </span>
                  <Badge variant={reached ? "accent" : "muted"} className="text-[10px]">
                    {reached ? tBi(locale, "Đã thực thi", "Executed") : tBi(locale, "Đang chờ", "Pending")}
                  </Badge>
                </div>
                <div className="mt-1 font-mono-tabular text-[11px] text-accent">
                  {localizeOAuthStepLabel(s.label, locale)}
                </div>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {localizeOAuthStepDetail(s.detail, locale)}
                </p>
              </div>
            );
          })}
        </div>

        {/* Token Result Comparison */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
          <div className="rounded border border-border bg-background/60 p-2.5">
            <div className="text-[10px] text-muted-foreground">OAuth 2.0 Access Token</div>
            <div className="mt-0.5 font-semibold text-foreground">
              {snap.hasAccessToken
                ? tBi(locale, "Đã cấp (Ủy quyền API)", "Issued (API Authorization)")
                : tBi(locale, "Đang chờ", "Pending")}
            </div>
          </div>
          <div className="rounded border border-border bg-background/60 p-2.5">
            <div className="text-[10px] text-muted-foreground">OIDC ID Token (id_token)</div>
            <div className="mt-0.5 font-semibold text-foreground">
              {snap.hasIdToken
                ? tBi(locale, "Đã cấp (Xác thực người dùng)", "Issued (User Authentication)")
                : snap.mode === "oauth2_only"
                  ? tBi(locale, "Không có (Chỉ OAuth)", "Absent (OAuth-only)")
                  : tBi(locale, "Đang chờ", "Pending")}
            </div>
          </div>
          <div className="rounded border border-border bg-background/60 p-2.5">
            <div className="text-[10px] text-muted-foreground">
              {tBi(locale, "Chống đánh cắp mã qua PKCE", "PKCE Code Interception Defense")}
            </div>
            <div className="mt-0.5 font-semibold text-foreground">
              {snap.codeInterceptionBlocked ? (
                <span className="inline-flex items-center gap-1 text-success">
                  <ShieldCheck className="h-3.5 w-3.5" /> {tBi(locale, "Đã chặn", "Blocked")}
                </span>
              ) : (
                tBi(locale, "Chưa kiểm thử", "Not tested yet")
              )}
            </div>
          </div>
        </div>

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle={tBi(
            locale,
            "Đã vượt qua thử thách OAuth 2.0 + OIDC & PKCE",
            "OAuth 2.0 + OIDC & PKCE Challenge Passed",
          )}
          pendingTitle={tBi(
            locale,
            "Thử thách: Hoàn tất luồng OIDC (id_token + access_token) và chặn đánh cắp Code bằng PKCE",
            "Challenge: Complete OIDC Flow (id_token + access_token) and Block Code Interception with PKCE",
          )}
          description={tBi(
            locale,
            "Chọn 'OAuth 2.0 + OIDC (openid)' với PKCE BẬT, đi qua cả 4 bước tuần tự, rồi nhấn 'Thử tấn công chặn Auth Code' để xác nhận PKCE chặn đổi mã bị trộm.",
            "Select 'OAuth 2.0 + OIDC (openid)' with PKCE ON, advance through all 4 sequence steps, and click 'Test Intercepted Auth Code Attack' to verify PKCE blocks stolen code redemption.",
          )}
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
  const locale = useLocale();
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
            {tBi(
              locale,
              "Bộ so sánh đánh giá chính sách RBAC vs ABAC",
              "RBAC vs ABAC Policy Evaluation Comparator",
            )}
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
          {tBi(locale, "Đặt lại", "Reset")}
        </Button>
      </div>

      <div className="p-4 space-y-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 text-xs">
          <div className="rounded border border-border bg-background/60 p-3 space-y-2">
            <div className="font-semibold text-foreground">
              {tBi(locale, "Thuộc tính chủ thể (Subject)", "Subject Attributes")}
            </div>
            <label className="block space-y-1 text-[11px]">
              <span className="text-muted-foreground">{tBi(locale, "Vai trò (Role):", "Role:")}</span>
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
              <span className="text-muted-foreground">
                {tBi(locale, "Phòng ban (Department):", "Department:")}
              </span>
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
                  {tBi(locale, `Mức bảo mật ${lvl}`, `Clearance ${lvl}`)}
                </Button>
              ))}
            </div>
          </div>

          <div className="rounded border border-border bg-background/60 p-3 space-y-2">
            <div className="font-semibold text-foreground">
              {tBi(locale, "Tài nguyên & Hành động", "Resource & Action")}
            </div>
            <div className="text-[11px] text-muted-foreground">
              {tBi(locale, "Tài liệu đích:", "Target Doc:")}{" "}
              <span className="text-foreground font-semibold">
                {tBi(locale, "Sổ cái Tài chính (Cấp 2)", "Finance Ledger (Class 2)")}
              </span>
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
            <div className="font-semibold text-foreground">
              {tBi(locale, "Ngữ cảnh môi trường", "Environment Context")}
            </div>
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
              {tBi(locale, "Đã xác thực MFA:", "MFA Verified:")}{" "}
              {c.mfaVerified ? tBi(locale, "CÓ", "YES") : tBi(locale, "KHÔNG", "NO")}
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
              {tBi(locale, "IP nội bộ công ty:", "Corporate IP:")}{" "}
              {c.corporateIp ? tBi(locale, "CÓ", "YES") : tBi(locale, "KHÔNG", "NO")}
            </Button>
          </div>
        </div>

        <Button type="button" size="sm" onClick={runEval} className="h-7 text-xs">
          {tBi(locale, "Đánh giá chính sách RBAC vs ABAC", "Evaluate RBAC vs ABAC Policy")}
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
                {tBi(locale, "Quyết định RBAC:", "RBAC Decision:")}{" "}
                {lastOutcome.rbacAllowed ? "ALLOW" : "DENY"}
              </div>
              <p className="text-[11px] text-muted-foreground">
                {localizeRbacReason(lastOutcome.rbacReason, locale)}
              </p>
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
                {tBi(locale, "Quyết định ABAC:", "ABAC Decision:")}{" "}
                {lastOutcome.abacAllowed ? "ALLOW" : "DENY"}
              </div>
              <p className="text-[11px] text-muted-foreground">
                {lastOutcome.abacAllowed
                  ? tBi(
                      locale,
                      "Mọi quy tắc về thuộc tính chủ thể, tài nguyên và môi trường đều thỏa mãn.",
                      "All subject, resource, and environment attribute rules satisfied.",
                    )
                  : lastOutcome.abacFailedRules
                      .map((r) => localizeAbacRule(r, locale))
                      .join(" · ")}
              </p>
            </div>
          </div>
        )}

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle={tBi(
            locale,
            "Đã vượt qua thử thách Phân kỳ chính sách RBAC vs ABAC",
            "RBAC vs ABAC Policy Divergence Challenge Passed",
          )}
          pendingTitle={tBi(
            locale,
            "Thử thách: Tạo sự phân kỳ RBAC/ABAC, sau đó đáp ứng đủ ngữ cảnh ABAC",
            "Challenge: Trigger RBAC/ABAC Divergence, Then Satisfy Full ABAC Context",
          )}
          description={tBi(
            locale,
            "1) Đánh giá cấu hình mặc định (Marketing Editor chưa có MFA -> RBAC ALLOW, ABAC DENY). 2) Đổi Phòng ban thành finance, Mức bảo mật >= 2, và Đã xác thực MFA: CÓ, rồi đánh giá lại để cả RBAC và ABAC cùng ALLOW.",
            "1) Evaluate default (Marketing Editor without MFA -> RBAC ALLOWS, ABAC DENIES). 2) Change Department to Finance, Clearance >= 2, and MFA Verified: YES, then re-evaluate so both RBAC and ABAC ALLOW.",
          )}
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
  const locale = useLocale();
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
            {tBi(
              locale,
              "Sandbox mối đe dọa Web khép kín: CORS vs CSRF vs XSS",
              "Self-Contained Web Threat Sandbox: CORS vs CSRF vs XSS",
            )}
          </span>
          <Badge variant="muted" className="text-[10px]">
            {tBi(locale, "Chỉ trong bộ nhớ", "In-Memory Only")}
          </Badge>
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
            {tBi(locale, "Đặt lại", "Reset")}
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
                {tBi(locale, "Kiểm tra Auth trên Server:", "Server Auth Check:")}{" "}
                {snap.apiHasAuthCheck ? tBi(locale, "BẬT", "ON") : tBi(locale, "TẮT", "OFF")}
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
                {tBi(locale, "Thử Fetch từ trình duyệt độc hại", "Test Evil Browser Fetch")}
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
                {tBi(locale, "Thử curl CLI ngoài trình duyệt", "Test Non-Browser curl CLI")}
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
                {tBi(locale, "Token chống CSRF:", "Anti-CSRF Token:")}{" "}
                {snap.csrfTokenChecked ? tBi(locale, "BẬT", "ON") : tBi(locale, "TẮT", "OFF")}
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
              {tBi(
                locale,
                "Mô phỏng tấn công Form POST chéo site",
                "Simulate Cross-Site Form POST Attack",
              )}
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
                {tBi(locale, "Mã hóa đầu ra (Output Encoding):", "Output Encoding:")}{" "}
                {snap.xssOutputEscaped ? tBi(locale, "BẬT", "ON") : tBi(locale, "TẮT", "OFF")}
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
                {tBi(locale, "CSP nghiêm ngặt:", "Strict CSP:")}{" "}
                {snap.cspEnabled ? tBi(locale, "BẬT", "ON") : tBi(locale, "TẮT", "OFF")}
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
                HttpOnly: {snap.cookieHttpOnly ? tBi(locale, "BẬT", "ON") : tBi(locale, "TẮT", "OFF")}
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
              {tBi(
                locale,
                "Mô phỏng chèn Payload Script không tin cậy",
                "Simulate Untrusted Script Payload",
              )}
            </Button>
          </div>
        )}

        <div className="grid grid-cols-3 gap-2 text-[11px]">
          <Badge variant={snap.corsCurlBypassObserved ? "success" : "muted"} className="justify-center py-1">
            {tBi(locale, "Demo CORS qua curl:", "CORS curl demo:")}{" "}
            {snap.corsCurlBypassObserved ? tBi(locale, "Xong", "Done") : tBi(locale, "Đang chờ", "Pending")}
          </Badge>
          <Badge variant={snap.csrfMitigatedObserved ? "success" : "muted"} className="justify-center py-1">
            {tBi(locale, "Đã chặn CSRF:", "CSRF blocked:")}{" "}
            {snap.csrfMitigatedObserved ? tBi(locale, "Xong", "Done") : tBi(locale, "Đang chờ", "Pending")}
          </Badge>
          <Badge variant={snap.xssMitigatedObserved ? "success" : "muted"} className="justify-center py-1">
            {tBi(locale, "Đã vô hiệu hóa XSS:", "XSS neutralized:")}{" "}
            {snap.xssMitigatedObserved ? tBi(locale, "Xong", "Done") : tBi(locale, "Đang chờ", "Pending")}
          </Badge>
        </div>

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle={tBi(
            locale,
            "Đã vượt qua thử thách Bộ ba Bảo mật Web (CORS, CSRF, XSS)",
            "Web Security Triad (CORS, CSRF, XSS) Challenge Passed",
          )}
          pendingTitle={tBi(
            locale,
            "Thử thách: Kiểm chứng vượt qua CORS bằng curl, chặn CSRF và vô hiệu hóa XSS",
            "Challenge: Test CORS curl Bypass, Mitigate CSRF, and Neutralize XSS",
          )}
          description={tBi(
            locale,
            "1) Ở tab CORS (với Auth trên Server TẮT), nhấn 'Thử curl CLI ngoài trình duyệt' để thấy CORS bị vượt qua. 2) Ở tab CSRF, bật SameSite=Lax hoặc Token chống CSRF và thử tấn công. 3) Ở tab XSS, bật Mã hóa đầu ra hoặc CSP và thử payload.",
            "1) In CORS tab (with Server Auth OFF), click 'Test Non-Browser curl CLI' to see CORS bypassed. 2) In CSRF tab, enable SameSite=Lax or Anti-CSRF Token and test attack. 3) In XSS tab, enable Output Encoding or CSP and test payload.",
          )}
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
  const locale = useLocale();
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
            {tBi(
              locale,
              "Mô phỏng Service Mesh Zero Trust & Mutual TLS (mTLS)",
              "Zero Trust Service Mesh & Mutual TLS (mTLS) Simulator",
            )}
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
            {tBi(locale, "Vành đai Castle-and-Moat", "Perimeter Castle-and-Moat")}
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
            {tBi(locale, "Đặt lại", "Reset")}
          </Button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted-foreground">
            {tBi(locale, "Chứng chỉ checkout-api:", "checkout-api Cert:")}
          </span>
          {(
            [
              {
                id: "valid_checkout",
                label: tBi(locale, "SPIFFE SVID hợp lệ", "Valid SPIFFE SVID"),
              },
              {
                id: "missing",
                label: tBi(locale, "Không có Client Cert", "No Client Cert"),
              },
              {
                id: "expired",
                label: tBi(locale, "Chứng chỉ hết hạn", "Expired Cert"),
              },
              {
                id: "untrusted_ca",
                label: tBi(locale, "CA không tin cậy", "Untrusted CA"),
              },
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
            {tBi(
              locale,
              "Gọi payments-ledger (từ checkout-api)",
              "Call payments-ledger (from checkout-api)",
            )}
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
            {tBi(
              locale,
              "Mô phỏng di chuyển ngang (từ compromised-analytics-pod)",
              "Simulate Lateral Move (from compromised-analytics-pod)",
            )}
          </Button>
        </div>

        <div className="rounded border border-border bg-background/50 p-2.5 text-[11px] space-y-1">
          <div className="font-semibold text-foreground">
            {tBi(
              locale,
              "Giả định tin cậy của Zero Trust & mTLS:",
              "Zero Trust & mTLS Trust Assumptions:",
            )}
          </div>
          <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2 text-muted-foreground text-[10px]">
            {snap.trustAssumptions.map((t) => (
              <li key={t}>• {localizeZeroTrustAssumption(t, locale)}</li>
            ))}
          </ul>
        </div>

        <SimulationEventLogPanel logs={snap.logs} />

        <VisualizerChallengeBanner
          passed={challengePassed}
          passedTitle={tBi(
            locale,
            "Đã vượt qua thử thách Xác minh Zero Trust & mTLS",
            "Zero Trust & mTLS Verification Challenge Passed",
          )}
          pendingTitle={tBi(
            locale,
            "Thử thách: Phơi bày lỗ hổng vành đai, rồi chặn di chuyển ngang bằng Zero Trust mTLS",
            "Challenge: Expose Perimeter Breach, Then Block Lateral Movement with Zero Trust mTLS",
          )}
          description={tBi(
            locale,
            "1) Ở chế độ Vành đai Castle-and-Moat, nhấn 'Mô phỏng di chuyển ngang' để quan sát xâm nhập nội bộ VPC. 2) Chuyển sang 'Zero Trust + mTLS', lặp lại 'Mô phỏng di chuyển ngang' (bị chính sách chặn), và xác minh lệnh gọi hợp lệ từ 'checkout-api' với SPIFFE SVID hợp lệ.",
            "1) In Perimeter Castle-and-Moat mode, click 'Simulate Lateral Move' to observe internal VPC breach. 2) Switch to 'Zero Trust + mTLS', repeat 'Simulate Lateral Move' (blocked by policy), and verify legitimate 'checkout-api' call with Valid SPIFFE SVID.",
          )}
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
  const locale = useLocale();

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
          {tBi(
            locale,
            "Mã kịch bản bảo mật không được hỗ trợ:",
            "Unsupported security scenario key:",
          )}{" "}
          {scenarioKey}
        </div>
      );
  }
}
