import type { Metadata } from "next";
import { getAuthStatus, getCurrentUser } from "@/server/auth";
import { SignInClient } from "@/components/auth/SignInClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Đăng nhập & Đồng bộ Tài khoản",
  description:
    "Đăng nhập bằng GitHub, Google hoặc tiếp tục với chế độ Khách trên SystemVerse.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function SignInPage(): Promise<React.JSX.Element> {
  const [currentUser, authStatus] = await Promise.all([
    getCurrentUser(),
    Promise.resolve(getAuthStatus()),
  ]);

  return <SignInClient currentUser={currentUser} authStatus={authStatus} />;
}
