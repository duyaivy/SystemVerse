import type { Metadata } from "next";
import { Geist, JetBrains_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/layout/ThemeProvider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "SystemVerse — Learn Systems. Build Systems. Break Systems.",
    template: "%s · SystemVerse",
  },
  description:
    "Interactive 3D educational platform for Backend Engineering, System Design, and Distributed Systems through deterministic simulations and real-world architecture labs.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): React.JSX.Element {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-background text-foreground antialiased selection:bg-accent-muted selection:text-accent">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
