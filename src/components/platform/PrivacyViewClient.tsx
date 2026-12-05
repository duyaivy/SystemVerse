"use client";

import Link from "next/link";
import { ArrowRight, Database, Lock, ShieldCheck, Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";

export function PrivacyViewClient(): React.JSX.Element {
  const locale = useLocale();

  const sections = [
    {
      id: "guest-mode",
      icon: Lock,
      title: tBi(
        locale,
        "1. Chế độ Khách (Guest Mode) & Dữ liệu Cục bộ",
        "1. Guest Mode & Local-Only Browser Storage",
      ),
      body: tBi(
        locale,
        "Mọi bài học (96 bài lab), 12 case study, 12 kịch bản Chaos, 20 bài tập phỏng vấn và Playground đều hoạt động không cần đăng nhập. Khi ở chế độ Khách, tiến độ và bản nháp kiến trúc chỉ được lưu cục bộ trong localStorage trên trình duyệt của bạn. SystemVerse không sử dụng cookie quảng cáo hay bộ theo dõi phân tích bên thứ ba.",
        "All 96 interactive labs, 12 case studies, 12 chaos scenarios, 20 interview exercises, and the Playground work without signing in. In Guest Mode, progress and architecture drafts stay strictly inside your browser's localStorage. SystemVerse uses zero advertising cookies or third-party behavioral trackers.",
      ),
    },
    {
      id: "simulations",
      icon: ShieldCheck,
      title: tBi(
        locale,
        "2. Mô phỏng Trong Bộ nhớ (Không gửi Lưu lượng Mạng Ra ngoài)",
        "2. In-Memory Simulations (Zero Outbound Network Traffic)",
      ),
      body: tBi(
        locale,
        "Engine mô phỏng sự kiện rời rạc (DES) chạy hoàn toàn trong bộ nhớ trên Web Worker của trình duyệt. Các thử nghiệm mô phỏng lưu lượng hoặc tiêm lỗi không phát sinh kết nối HTTP/TCP/WebSocket thật tới máy chủ bên ngoài.",
        "The discrete-event simulation (DES) engine executes strictly in memory inside your browser's Web Worker. Traffic spikes and fault injections never generate real HTTP, TCP, or WebSocket requests to external targets.",
      ),
    },
    {
      id: "cloud-account",
      icon: Database,
      title: tBi(
        locale,
        "3. Tài khoản Đám mây Tùy chọn (PostgreSQL & Auth.js)",
        "3. Optional Cloud Sync Account (PostgreSQL & Auth.js)",
      ),
      body: tBi(
        locale,
        "Nếu bạn chọn đăng nhập qua GitHub hoặc Google OAuth để đồng bộ tiến độ và kiến trúc giữa các thiết bị, SystemVerse chỉ lưu thông tin hồ sơ tối thiểu do nhà cung cấp OAuth cấp (tên, email, ảnh đại diện), tùy chọn giao diện, tiến độ bài học, kết quả quiz/thử thách và bản thiết kế đã lưu trong PostgreSQL.",
        "If you choose to sign in via GitHub or Google OAuth to sync progress and architectures across devices, SystemVerse stores only minimal OAuth profile fields (name, email, avatar), display preferences, learning progress, quiz/challenge records, and your saved architectures in PostgreSQL.",
      ),
    },
    {
      id: "deletion",
      icon: Trash2,
      title: tBi(
        locale,
        "4. Quyền Kiểm soát & Xóa Tài khoản Vĩnh viễn",
        "4. User Control & Permanent Account Deletion",
      ),
      body: tBi(
        locale,
        "Bạn có thể xóa toàn bộ dữ liệu trình duyệt bất cứ lúc nào bằng cách xóa bộ nhớ trang web. Với tài khoản đã đồng bộ, trang Cài đặt cung cấp nút Xóa Tài khoản Vĩnh viễn (yêu cầu xác nhận DELETE_MY_ACCOUNT) để xóa cascade ngay lập tức hồ sơ người dùng, phiên đăng nhập, tiến độ, kiến trúc và mọi liên kết chia sẻ.",
        "You can clear local guest data anytime via browser site storage controls. For signed-in accounts, Settings provides self-service Permanent Account Deletion (requiring DELETE_MY_ACCOUNT confirmation), which immediately cascade-deletes your user record, sessions, progress, saved architectures, and share links.",
      ),
    },
  ] as const;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">
          {tBi(
            locale,
            "Quyền riêng tư & Xử lý Dữ liệu",
            "Privacy & Data Handling",
          )}
        </h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {tBi(
            locale,
            "Minh bạch về dữ liệu cục bộ, mô phỏng trong bộ nhớ, đồng bộ PostgreSQL tùy chọn và quyền xóa tài khoản trên SystemVerse.",
            "Transparent documentation of local storage, in-memory simulations, optional PostgreSQL sync, and account deletion on SystemVerse.",
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {sections.map((sec) => {
          const Icon = sec.icon;
          return (
            <Card key={sec.id}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Icon className="h-4 w-4 text-accent" aria-hidden="true" />
                  <span>{sec.title}</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {sec.body}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">
            {tBi(locale, "Quản lý Tài khoản & Dữ liệu", "Manage Account & Data")}
          </CardTitle>
          <CardDescription>
            {tBi(
              locale,
              "Mở trang Cài đặt để hợp nhất tiến độ khách, đổi ngôn ngữ hoặc xóa vĩnh viễn tài khoản của bạn.",
              "Open Settings to merge guest progress, change display preferences, or permanently delete your account.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2">
          <Link
            href="/settings"
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-semibold text-accent-foreground hover:opacity-90"
          >
            {tBi(locale, "Mở Cài đặt Tài khoản", "Open Account Settings")}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex h-8 items-center rounded-md border border-border px-3 text-xs font-medium text-foreground hover:bg-surface-elevated"
          >
            {tBi(locale, "Về Tổng quan", "Back to Dashboard")}
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
