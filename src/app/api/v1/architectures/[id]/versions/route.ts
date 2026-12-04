import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth";
import { handleRouteError } from "@/server/errors";
import { defaultArchitectureService } from "@/server/services/architectureService";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const versions = await defaultArchitectureService.listVersions(user.id, id);
    return NextResponse.json({ versions }, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}
