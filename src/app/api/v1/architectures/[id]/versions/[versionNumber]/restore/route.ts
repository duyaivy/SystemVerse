import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth";
import { handleRouteError, ValidationError } from "@/server/errors";
import { assertSameOriginRequest } from "@/server/http";
import { enforceRateLimit } from "@/server/rateLimit";
import { defaultArchitectureService } from "@/server/services/architectureService";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; versionNumber: string }> },
): Promise<NextResponse> {
  try {
    assertSameOriginRequest(request);
    const user = await requireUser();
    enforceRateLimit(`architectures:restore:${user.id}`, 30, 60_000);
    const { id, versionNumber } = await context.params;
    const parsedVersion = Number(versionNumber);
    if (!Number.isInteger(parsedVersion) || parsedVersion <= 0) {
      throw new ValidationError("versionNumber must be a positive integer.");
    }
    const architecture = await defaultArchitectureService.restoreVersion(
      user.id,
      id,
      parsedVersion,
    );
    return NextResponse.json({ architecture }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}
