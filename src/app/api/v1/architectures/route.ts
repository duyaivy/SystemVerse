import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth";
import { handleRouteError } from "@/server/errors";
import {
  assertSameOriginRequest,
  PAYLOAD_LIMITS,
  parseJsonBodyWithLimit,
} from "@/server/http";
import { enforceRateLimit } from "@/server/rateLimit";
import { defaultArchitectureService } from "@/server/services/architectureService";
import { CreateArchitectureSchema } from "@/server/validation/architecture";

export async function GET(): Promise<NextResponse> {
  try {
    const user = await requireUser();
    const architectures =
      await defaultArchitectureService.listUserArchitectures(user.id);
    return NextResponse.json({ architectures }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  try {
    assertSameOriginRequest(request);
    const user = await requireUser();
    enforceRateLimit(`architectures:post:${user.id}`, 30, 60_000);
    const body = await parseJsonBodyWithLimit(
      request,
      CreateArchitectureSchema,
      PAYLOAD_LIMITS.ARCHITECTURE_BYTES,
    );
    const result = await defaultArchitectureService.createArchitecture(
      user.id,
      body,
    );
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
