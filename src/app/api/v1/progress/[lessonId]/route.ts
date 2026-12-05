import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth";
import { handleRouteError } from "@/server/errors";
import {
  assertSameOriginRequest,
  PAYLOAD_LIMITS,
  parseJsonBodyWithLimit,
} from "@/server/http";
import { enforceRateLimit } from "@/server/rateLimit";
import { defaultLearningService } from "@/server/services/learningService";
import { UpsertLessonProgressSchema } from "@/server/validation/learning";

export async function PUT(
  request: Request,
  context: { params: Promise<{ lessonId: string }> },
): Promise<NextResponse> {
  try {
    assertSameOriginRequest(request);
    const user = await requireUser();
    enforceRateLimit(`progress:put:${user.id}`, 120, 60_000);
    const { lessonId } = await context.params;
    const body = await parseJsonBodyWithLimit(
      request,
      UpsertLessonProgressSchema,
      PAYLOAD_LIMITS.DEFAULT_BYTES,
    );
    const result = await defaultLearningService.upsertLessonProgress(
      user.id,
      lessonId,
      body,
    );
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}
