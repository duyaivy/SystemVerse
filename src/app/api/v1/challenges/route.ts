import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth";
import { handleRouteError } from "@/server/errors";
import {
  assertSameOriginRequest,
  PAYLOAD_LIMITS,
  parseJsonBodyWithLimit,
} from "@/server/http";
import { enforceRateLimit } from "@/server/rateLimit";
import { defaultChallengeService } from "@/server/services/challengeService";
import { SubmitChallengeAttemptSchema } from "@/server/validation/challenge";

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(request.url);
    const lessonId = searchParams.get("lessonId") ?? undefined;
    const attempts = await defaultChallengeService.listUserChallengeAttempts(
      user.id,
      lessonId,
    );
    return NextResponse.json({ attempts }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  try {
    assertSameOriginRequest(request);
    const user = await requireUser();
    enforceRateLimit(`challenges:post:${user.id}`, 15, 60_000);
    const body = await parseJsonBodyWithLimit(
      request,
      SubmitChallengeAttemptSchema,
      PAYLOAD_LIMITS.DEFAULT_BYTES,
    );
    const result = await defaultChallengeService.submitChallengeAttempt(
      user.id,
      body,
      "LIVE",
    );
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
