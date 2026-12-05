import type { Metadata } from "next";
import { defaultArchitectureService } from "@/server/services/architectureService";
import { SharedArchitectureViewClient } from "@/components/playground/SharedArchitectureViewClient";
import type { PublicSharedArchitectureDto } from "@/lib/backendContracts";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kiến trúc được Chia sẻ",
  description:
    "Xem bản thiết kế kiến trúc hệ thống chỉ đọc được chia sẻ trên SystemVerse.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function SharedArchitecturePage({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<React.JSX.Element> {
  const { token } = await params;
  let shared: PublicSharedArchitectureDto | null = null;
  try {
    shared = await defaultArchitectureService.resolveSharedArchitecture(token);
  } catch {
    shared = null;
  }

  return <SharedArchitectureViewClient shared={shared} />;
}
