import "server-only";
import type { z } from "zod";
import { PayloadTooLargeError, ValidationError } from "@/server/errors";

export const PAYLOAD_LIMITS = {
  DEFAULT_BYTES: 32_768, // 32 KB
  ARCHITECTURE_BYTES: 131_072, // 128 KB
  GUEST_MIGRATION_BYTES: 262_144, // 256 KB
} as const;

export async function parseJsonBodyWithLimit<TSchema extends z.ZodTypeAny>(
  request: Request,
  schema: TSchema,
  maxBytes: number = PAYLOAD_LIMITS.DEFAULT_BYTES,
): Promise<z.output<TSchema>> {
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
    rawText = await request.text();
  } catch {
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
