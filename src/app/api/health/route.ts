import { NextResponse } from "next/server";
import { getServerEnv } from "@/server/env";
import { getAuthStatus } from "@/server/auth";

export async function GET(): Promise<NextResponse> {
  const env = getServerEnv();
  const authStatus = getAuthStatus();

  return NextResponse.json(
    {
      status: "ok",
      service: "systemverse",
      phase: "09",
      environment: env.NODE_ENV,
      locale: env.NEXT_PUBLIC_DEFAULT_LOCALE,
      databaseConfigured: authStatus.databaseConfigured,
      authConfigured: authStatus.authReady,
    },
    { status: 200 },
  );
}
