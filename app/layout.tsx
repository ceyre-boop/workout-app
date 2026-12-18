import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { AccountSync } from "@/components/account/account-sync";
import { OfflineIndicator } from "@/components/offline-indicator";
import { ServiceWorkerRegister } from "@/components/service-worker-register";
import { BRAND } from "@/lib/brand";
import "./globals.css";

// Fonts ship with the app (fontsource files) so the build never calls Google
// Fonts; Render's builder failed on that fetch.
const barlowCondensed = localFont({
  variable: "--font-barlow-condensed",
  display: "swap",
  src: [
    { path: "../node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-600-normal.woff2", weight: "600" },
    { path: "../node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2", weight: "700" },
    { path: "../node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-normal.woff2", weight: "800" },
  ],
});

const inter = localFont({
  variable: "--font-inter",
  display: "swap",
  weight: "100 900",
  src: "../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
});

export const metadata: Metadata = {
  title: `${BRAND.name} — ${BRAND.tagline}`,
  description: BRAND.description,
  applicationName: BRAND.name,
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: BRAND.shortName,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#000000",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${barlowCondensed.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-bg text-text">
        <OfflineIndicator />
        {children}
        <ServiceWorkerRegister />
        <AccountSync />
      </body>
    </html>
  );
}
