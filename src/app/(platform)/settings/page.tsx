import type { Metadata } from "next";
import { getAuthStatus, getCurrentUser } from "@/server/auth";
import { defaultAccountService } from "@/server/services/accountService";
import { defaultAchievementService } from "@/server/services/achievementService";
import { SettingsViewClient } from "@/components/platform/PlatformViewsClient";
import type { AchievementDto, UserPreferencesDto } from "@/lib/backendContracts";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cài đặt & Trạng thái Nền tảng",
  description:
    "Cấu hình giao diện, ngôn ngữ hiển thị, đồng bộ tài khoản PostgreSQL và kiểm tra trạng thái các phân hệ của SystemVerse.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function SettingsPage(): Promise<React.JSX.Element> {
  const [currentUser, authStatus] = await Promise.all([
    getCurrentUser(),
    Promise.resolve(getAuthStatus()),
  ]);

  let initialPreferences: UserPreferencesDto | null = null;
  let initialAchievements: ReadonlyArray<AchievementDto> = [];

  if (currentUser) {
    try {
      const [summary, achievements] = await Promise.all([
        defaultAccountService.getAccountSummary(currentUser.id),
        defaultAchievementService.listUserAchievements(currentUser.id),
      ]);
      initialPreferences = summary.preferences;
      initialAchievements = achievements;
    } catch {
      initialPreferences = null;
      initialAchievements = [];
    }
  }

  return (
    <SettingsViewClient
      currentUser={currentUser}
      authStatus={authStatus}
      initialPreferences={initialPreferences}
      initialAchievements={initialAchievements}
    />
  );
}
