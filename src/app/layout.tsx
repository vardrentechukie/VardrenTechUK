import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { Toaster } from "@/components/ui/toast";
import { PwaProvider } from "@/components/providers/pwa";
import { BrandRuntime } from "@/components/brand/brand-runtime";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.VARDREN_MARKETING_URL ?? process.env.BETTER_AUTH_URL ?? "http://localhost:3000"),
  title: { default: "Vardren · Security. Connected.", template: "%s · Vardren" },
  manifest: "/manifest.webmanifest",
  applicationName: "Vardren",
  appleWebApp: { capable: true, title: "Vardren", statusBarStyle: "default" },
  icons: { icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }, { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" }], apple: "/icons/apple-touch-icon.png" },
  description: "Vardren Technologies. Security. Connected. Connected software for physical security, frontline operations and public safety.",
  openGraph: { siteName: "Vardren", type: "website", locale: "en_GB", title: "Vardren · Security. Connected.", description: "One secure platform for incidents, the occurrence book, notebooks, intelligence and tracked communications." },
};

export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#19191D" }],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const themeScript = `try{var q=new URLSearchParams(location.search).get('theme');if(q==='dark'||q==='light')localStorage.setItem('vardren-theme',q);var t=localStorage.getItem('vardren-theme');document.documentElement.dataset.theme=(t==='light'?'light':'dark')}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB" data-theme="dark" suppressHydrationWarning className="h-full">
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full">
        <ThemeProvider>
          <PwaProvider>
            <BrandRuntime />
            {children}
            <Toaster />
          </PwaProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
