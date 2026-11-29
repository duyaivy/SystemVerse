import { NextResponse } from "next/server";
import { getServerEnv } from "@/server/env";

export async function GET(): Promise<NextResponse> {
  const env = getServerEnv();

  return NextResponse.json(
    {
      status: "ok",
      service: "systemverse",
      phase: "01",
      environment: env.NODE_ENV,
      locale: env.NEXT_PUBLIC_DEFAULT_LOCALE,
      databaseConfigured: Boolean(env.DATABASE_URL),
    },
    { status: 200 },
  );
}
