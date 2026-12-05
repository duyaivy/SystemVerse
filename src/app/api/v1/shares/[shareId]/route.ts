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
import { UpdateShareSchema } from "@/server/validation/architecture";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ shareId: string }> },
): Promise<NextResponse> {
  try {
    assertSameOriginRequest(request);
    const user = await requireUser();
    enforceRateLimit(`shares:patch:${user.id}`, 30, 60_000);
    const { shareId } = await context.params;
    const body = await parseJsonBodyWithLimit(
      request,
      UpdateShareSchema,
      PAYLOAD_LIMITS.DEFAULT_BYTES,
    );
    const share = await defaultArchitectureService.updateShare(
      user.id,
      shareId,
      body,
    );
    return NextResponse.json({ share }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ shareId: string }> },
): Promise<NextResponse> {
  try {
    assertSameOriginRequest(request);
    const user = await requireUser();
    enforceRateLimit(`shares:delete:${user.id}`, 30, 60_000);
    const { shareId } = await context.params;
    await defaultArchitectureService.deleteShare(user.id, shareId);
    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}
