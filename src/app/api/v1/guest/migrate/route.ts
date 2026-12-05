import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth";
import { handleRouteError } from "@/server/errors";
import {
  assertSameOriginRequest,
  PAYLOAD_LIMITS,
  parseJsonBodyWithLimit,
} from "@/server/http";
import { enforceRateLimit } from "@/server/rateLimit";
import { defaultGuestMigrationService } from "@/server/services/guestMigrationService";
import { GuestMigrationPayloadSchema } from "@/server/validation/guestMigration";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    assertSameOriginRequest(request);
    const user = await requireUser();
    enforceRateLimit(`guest:migrate:${user.id}`, 10, 60_000);
    const body = await parseJsonBodyWithLimit(
      request,
      GuestMigrationPayloadSchema,
      PAYLOAD_LIMITS.GUEST_MIGRATION_BYTES,
    );
    const summary = await defaultGuestMigrationService.migrateGuestData(
      user.id,
      body,
    );
    return NextResponse.json({ summary }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}
