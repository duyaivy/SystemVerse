import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth";
import { handleRouteError } from "@/server/errors";
import { defaultAchievementService } from "@/server/services/achievementService";

export async function GET(): Promise<NextResponse> {
  try {
    const user = await requireUser();
    const achievements = await defaultAchievementService.listUserAchievements(
      user.id,
    );
    return NextResponse.json({ achievements }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}
