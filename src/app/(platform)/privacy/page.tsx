import type { Metadata } from "next";
import { PrivacyViewClient } from "@/components/platform/PrivacyViewClient";

export const metadata: Metadata = {
  title: "Quyền riêng tư & Dữ liệu",
  description:
    "Chính sách xử lý dữ liệu cục bộ, chế độ Khách, mô phỏng không kết nối ngoài và xóa tài khoản vĩnh viễn trên SystemVerse.",
};

export default function PrivacyPage(): React.JSX.Element {
  return <PrivacyViewClient />;
}
