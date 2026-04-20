import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@philosykos/ui/components/ui/sonner";
import { cn } from "@philosykos/ui/lib/utils";
import { QueryProvider } from "@philosykos/core/provider";
import { AuthInitializer } from "@/features/auth";
import { WebWSProvider } from "@/platform/ws-provider";
import { WebNavigationProvider } from "@/platform/navigation";
import { LocaleSync } from "@/components/locale-sync";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#05070b" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL("https://www.philosykos.ai"),
  title: {
    default: "Philosykos | AIネイティブ開発管理",
    template: "%s | Philosykos",
  },
  description:
    "AIエージェントと人の協働を整理し、イシュー起票から進行確認、成果物の管理までを一つの画面で進められる開発管理基盤です。",
  openGraph: {
    type: "website",
    siteName: "Philosykos",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    site: "@philosykos_hq",
    creator: "@philosykos_hq",
  },
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn("antialiased font-sans h-full", geist.variable, geistMono.variable)}
    >
      <body className="h-full overflow-hidden">
        <LocaleSync />
        <ThemeProvider>
          <QueryProvider showDevtools={false}>
            <WebNavigationProvider>
              <AuthInitializer>
                <WebWSProvider>{children}</WebWSProvider>
              </AuthInitializer>
            </WebNavigationProvider>
            <Toaster />
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
