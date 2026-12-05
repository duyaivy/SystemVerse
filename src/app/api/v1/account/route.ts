import { NextResponse } from "next/server";
import { requireUser, signOut } from "@/server/auth";
import { handleRouteError } from "@/server/errors";
import {
  assertSameOriginRequest,
  PAYLOAD_LIMITS,
  parseJsonBodyWithLimit,
} from "@/server/http";
import { enforceRateLimit } from "@/server/rateLimit";
import { defaultAccountService } from "@/server/services/accountService";
import {
  DeleteAccountSchema,
  UpdateAccountRequestSchema,
} from "@/server/validation/account";

export async function GET(): Promise<NextResponse> {
  try {
    const user = await requireUser();
    const summary = await defaultAccountService.getAccountSummary(user.id);
    return NextResponse.json(summary, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PATCH(request: Request): Promise<NextResponse> {
  try {
    assertSameOriginRequest(request);
    const user = await requireUser();
    enforceRateLimit(`account:patch:${user.id}`, 60, 60_000);
    const body = await parseJsonBodyWithLimit(
      request,
      UpdateAccountRequestSchema,
      PAYLOAD_LIMITS.DEFAULT_BYTES,
    );

    const updatedUser = body.profile
      ? await defaultAccountService.updateProfile(user.id, body.profile)
      : undefined;
    const updatedPreferences = body.preferences
      ? await defaultAccountService.updatePreferences(user.id, body.preferences)
      : undefined;

    const current = await defaultAccountService.getAccountSummary(user.id);
    return NextResponse.json(
      {
        user: updatedUser ?? current.user,
        preferences: updatedPreferences ?? current.preferences,
      },
      { status: 200 },
    );
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: Request): Promise<NextResponse> {
  try {
    assertSameOriginRequest(request);
    const user = await requireUser();
    enforceRateLimit(`account:delete:${user.id}`, 5, 60_000);
    const body = await parseJsonBodyWithLimit(
      request,
      DeleteAccountSchema,
      PAYLOAD_LIMITS.DEFAULT_BYTES,
    );

    await defaultAccountService.deleteAccount(user.id, body);
    try {
      await signOut({ redirect: false });
    } catch {
      // Session already deleted via cascade
    }
    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}
