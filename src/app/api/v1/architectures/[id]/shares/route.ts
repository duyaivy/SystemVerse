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
import { CreateShareSchema } from "@/server/validation/architecture";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const shares = await defaultArchitectureService.listShares(user.id, id);
    return NextResponse.json({ shares }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  try {
    assertSameOriginRequest(request);
    const user = await requireUser();
    enforceRateLimit(`architectures:share:${user.id}`, 30, 60_000);
    const { id } = await context.params;
    const body = await parseJsonBodyWithLimit(
      request,
      CreateShareSchema,
      PAYLOAD_LIMITS.DEFAULT_BYTES,
    );
    const result = await defaultArchitectureService.createShare(user.id, id, body);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
