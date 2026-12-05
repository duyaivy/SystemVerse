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
import { UpdateArchitectureSchema } from "@/server/validation/architecture";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const architecture = await defaultArchitectureService.getArchitecture(
      user.id,
      id,
    );
    return NextResponse.json({ architecture }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  try {
    assertSameOriginRequest(request);
    const user = await requireUser();
    enforceRateLimit(`architectures:patch:${user.id}`, 60, 60_000);
    const { id } = await context.params;
    const body = await parseJsonBodyWithLimit(
      request,
      UpdateArchitectureSchema,
      PAYLOAD_LIMITS.ARCHITECTURE_BYTES,
    );
    const architecture = await defaultArchitectureService.updateArchitecture(
      user.id,
      id,
      body,
    );
    return NextResponse.json({ architecture }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  try {
    assertSameOriginRequest(request);
    const user = await requireUser();
    enforceRateLimit(`architectures:delete:${user.id}`, 30, 60_000);
    const { id } = await context.params;
    await defaultArchitectureService.deleteArchitecture(user.id, id);
    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}
