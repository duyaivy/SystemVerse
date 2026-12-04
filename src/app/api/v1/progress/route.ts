import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth";
import { handleRouteError } from "@/server/errors";
import { defaultLearningService } from "@/server/services/learningService";

export async function GET(): Promise<NextResponse> {
  try {
    const user = await requireUser();
    const lessons = await defaultLearningService.listUserProgress(user.id);
    return NextResponse.json({ lessons }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}
