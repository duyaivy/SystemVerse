import type { Metadata } from "next";
import { ChaosLabCatalogClient } from "@/components/chaos/ChaosLabCatalogClient";

export const metadata: Metadata = {
  title: "Phòng thí nghiệm Chaos Engineering (12 Kịch bản)",
  description:
    "Diễn tập 17 chế độ tiêm lỗi tất định trong bộ nhớ DES qua quy trình 8 bước và kiểm chứng replay.",
};

export default function ChaosPage(): React.JSX.Element {
  return <ChaosLabCatalogClient />;
}
