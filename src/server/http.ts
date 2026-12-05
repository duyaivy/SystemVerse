import "server-only";
import type { z } from "zod";
import {
  ForbiddenError,
  PayloadTooLargeError,
  ValidationError,
} from "@/server/errors";

export const PAYLOAD_LIMITS = {
  DEFAULT_BYTES: 32_768, // 32 KB
  ARCHITECTURE_BYTES: 131_072, // 128 KB
  GUEST_MIGRATION_BYTES: 262_144, // 256 KB
} as const;

/**
 * Defense-in-depth CSRF check validating Origin/Sec-Fetch-Site against the
 * incoming Host header on state-changing API requests.
 */
export function assertSameOriginRequest(request: Request): void {
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite === "cross-site") {
    throw new ForbiddenError("Cross-site state-changing request rejected.");
  }

  const originHeader = request.headers.get("origin");
  if (!originHeader || originHeader === "null") {
    if (originHeader === "null") {
      throw new ForbiddenError("Null origin state-changing request rejected.");
    }
    return;
  }

  let originHost: string;
  try {
    originHost = new URL(originHeader).host.toLowerCase();
  } catch {
    throw new ForbiddenError("Malformed Origin header.");
  }

  const hostHeader =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!hostHeader) {
    return;
  }
  const normalizedHost = hostHeader.split(",")[0]?.trim().toLowerCase();
  if (normalizedHost && originHost !== normalizedHost) {
    throw new ForbiddenError("Cross-origin state-changing request rejected.");
  }
}

async function readRequestTextWithinLimit(
  request: Request,
  maxBytes: number,
): Promise<string> {
  if (!request.body) {
    const text = await request.text();
    const byteLength = Buffer.byteLength(text, "utf8");
    if (byteLength > maxBytes) {
      throw new PayloadTooLargeError(
        `Request body (${byteLength} bytes) exceeds limit (${maxBytes} bytes).`,
      );
    }
    return text;
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new PayloadTooLargeError(
        `Request body exceeds limit (${maxBytes} bytes).`,
      );
    }
    chunks.push(value);
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(merged);
}

export async function parseJsonBodyWithLimit<TSchema extends z.ZodTypeAny>(
  request: Request,
  schema: TSchema,
  maxBytes: number = PAYLOAD_LIMITS.DEFAULT_BYTES,
): Promise<z.output<TSchema>> {
  const contentType = request.headers.get("content-type");
  if (contentType !== null) {
    const normalizedType = contentType.split(";")[0]?.trim().toLowerCase() ?? "";
    if (normalizedType && normalizedType !== "application/json") {
      throw new ValidationError("Content-Type must be application/json.");
    }
  }

  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null) {
    const parsedLength = Number(declaredLength);
    if (Number.isFinite(parsedLength) && parsedLength > maxBytes) {
      throw new PayloadTooLargeError(
        `Request Content-Length (${parsedLength} bytes) exceeds limit (${maxBytes} bytes).`,
      );
    }
  }

  let rawText: string;
  try {
    rawText = await readRequestTextWithinLimit(request, maxBytes);
  } catch (error) {
    if (error instanceof PayloadTooLargeError) {
      throw error;
    }
    throw new ValidationError("Unable to read request body.");
  }

  const byteLength = Buffer.byteLength(rawText, "utf8");
  if (byteLength > maxBytes) {
    throw new PayloadTooLargeError(
      `Request body (${byteLength} bytes) exceeds limit (${maxBytes} bytes).`,
    );
  }

  if (rawText.trim().length === 0) {
    throw new ValidationError("Request body cannot be empty.");
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    throw new ValidationError("Malformed JSON payload.");
  }

  return schema.parse(parsedJson);
}
