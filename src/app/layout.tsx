import type { Metadata } from "next";
import { Geist, JetBrains_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/layout/ThemeProvider";
import { LocaleProvider } from "@/components/layout/LocaleProvider";
import { getSiteUrl } from "@/lib/siteConfig";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin", "vietnamese"],
  display: "swap",
});

const DEFAULT_TITLE = "SystemVerse — Học Hệ Thống. Xây Hệ Thống. Phá Hệ Thống.";
const DEFAULT_DESCRIPTION =
  "Nền tảng học tập 3D tương tác cho Backend Engineering, System Design và Distributed Systems thông qua mô phỏng sự kiện rời rạc tất định và các bài lab kiến trúc thực tế.";

export const metadata: Metadata = {
  metadataBase: getSiteUrl(),
  title: {
    default: DEFAULT_TITLE,
    template: "%s · SystemVerse",
  },
  description: DEFAULT_DESCRIPTION,
  keywords: [
    "SystemVerse",
    "System Design",
    "Distributed Systems",
    "Backend Engineering",
    "Discrete-Event Simulation",
    "Three.js",
    "Chaos Engineering",
    "Interactive 3D Labs",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "vi_VN",
    alternateLocale: ["en_US"],
    siteName: "SystemVerse",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): React.JSX.Element {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${geistSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-background text-foreground antialiased selection:bg-accent-muted selection:text-accent">
        <ThemeProvider>
          <LocaleProvider>{children}</LocaleProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
