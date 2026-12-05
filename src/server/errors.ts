import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";
import type { ApiErrorBody } from "@/lib/backendContracts";
import { reportServerError } from "@/server/errorMonitoring";

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: ReadonlyArray<string>;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: ReadonlyArray<string>,
  ) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required.") {
    super(401, "UNAUTHORIZED", message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You do not have permission to access this resource.") {
    super(403, "FORBIDDEN", message);
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Requested resource was not found.") {
    super(404, "NOT_FOUND", message);
  }
}

export class ValidationError extends AppError {
  constructor(message = "Invalid request payload.", details?: ReadonlyArray<string>) {
    super(400, "VALIDATION_ERROR", message, details);
  }
}

export class ConflictError extends AppError {
  constructor(
    message = "Resource already exists or conflicts with existing state.",
    details?: ReadonlyArray<string>,
  ) {
    super(409, "CONFLICT", message, details);
  }
}

export class PayloadTooLargeError extends AppError {
  constructor(message = "Request payload exceeds maximum allowed size.") {
    super(413, "PAYLOAD_TOO_LARGE", message);
  }
}

export class RateLimitError extends AppError {
  readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds = 60) {
    super(429, "RATE_LIMITED", "Too many requests. Please try again shortly.");
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message = "Persistence backend is not configured or unavailable.") {
    super(503, "SERVICE_UNAVAILABLE", message);
  }
}

export function formatZodIssues(error: ZodError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.length > 0 ? issue.path.join(".") : "body";
    return `${path}: ${issue.message}`;
  });
}

export function handleRouteError(
  error: unknown,
  context?: { readonly route?: string; readonly requestId?: string },
): NextResponse<ApiErrorBody> {
  if (error instanceof AppError) {
    const headers: Record<string, string> = {};
    if (error instanceof RateLimitError) {
      headers["Retry-After"] = String(error.retryAfterSeconds);
    }
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
        },
      },
      { status: error.statusCode, headers },
    );
  }

  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Request validation failed.",
          details: formatZodIssues(error),
        },
      },
      { status: 400 },
    );
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return NextResponse.json(
        {
          error: {
            code: "CONFLICT",
            message: "A conflicting record with this identifier already exists.",
          },
        },
        { status: 409 },
      );
    }
    if (error.code === "P2025") {
      return NextResponse.json(
        {
          error: {
            code: "NOT_FOUND",
            message: "Target record does not exist.",
          },
        },
        { status: 404 },
      );
    }
  }

  reportServerError(error, {
    route: context?.route,
    requestId: context?.requestId,
    component: "api-route-handler",
  });

  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected server error occurred.",
      },
    },
    { status: 500 },
  );
}

/**
 * Returns a safe, client-facing error message for Server Actions without leaking
 * internal Prisma, PostgreSQL, or runtime stack details.
 */
export function sanitizeActionError(
  error: unknown,
  fallbackMessage: string,
): string {
  if (error instanceof AppError) {
    return error.message;
  }
  if (error instanceof ZodError) {
    const issues = formatZodIssues(error);
    return issues.length > 0 ? issues.join("; ") : "Request validation failed.";
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return "A conflicting record with this identifier already exists.";
    }
    if (error.code === "P2025") {
      return "Target record does not exist.";
    }
    return fallbackMessage;
  }
  return fallbackMessage;
}
