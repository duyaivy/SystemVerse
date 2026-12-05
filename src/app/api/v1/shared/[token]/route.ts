import { NextResponse } from "next/server";
import { handleRouteError } from "@/server/errors";
import { enforceRateLimit } from "@/server/rateLimit";
import { defaultArchitectureService } from "@/server/services/architectureService";

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> },
): Promise<NextResponse> {
  try {
    const { token } = await context.params;
    enforceRateLimit(`shared:get:${token}`, 60, 60_000);
    const shared =
      await defaultArchitectureService.resolveSharedArchitecture(token);
    return NextResponse.json({ shared }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}
