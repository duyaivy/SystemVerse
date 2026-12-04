import type { Metadata } from "next";
import { ArchitecturePlaygroundClient } from "@/components/playground/ArchitecturePlaygroundClient";

export const metadata: Metadata = {
  title: "Playground Kiến trúc",
  description:
    "Không gian thiết kế, kiểm định và mô phỏng kiến trúc hệ thống phân tán tương tác 3D/2D.",
};

export default function PlaygroundPage(): React.JSX.Element {
  return <ArchitecturePlaygroundClient />;
}
