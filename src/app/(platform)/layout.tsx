import { AppShell } from "@/components/layout/AppShell";

export default function PlatformLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): React.JSX.Element {
  return <AppShell>{children}</AppShell>;
}
