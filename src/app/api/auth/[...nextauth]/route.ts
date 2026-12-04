import { NextRequest, NextResponse } from "next/server";
import { getAuthStatus, handlers } from "@/server/auth";

function unconfiguredResponse(): NextResponse {
  return NextResponse.json(
    {
      error: {
        code: "AUTH_NOT_CONFIGURED",
        message:
          "Authentication requires DATABASE_URL, AUTH_SECRET, and at least one enabled provider in environment variables.",
      },
    },
    { status: 503 },
  );
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ nextauth: string[] }> },
): Promise<Response> {
  void context;
  const status = getAuthStatus();
  if (!status.databaseConfigured || !status.authSecretConfigured) {
    return unconfiguredResponse();
  }
  return handlers.GET(request);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ nextauth: string[] }> },
): Promise<Response> {
  void context;
  const status = getAuthStatus();
  if (!status.databaseConfigured || !status.authSecretConfigured) {
    return unconfiguredResponse();
  }
  return handlers.POST(request);
}
