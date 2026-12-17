import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";

import "./globals.css";

import { ToastProvider } from "@/components/Toaster";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "WorkHop — Your skills. Your location. Your next opportunity.",
    template: "%s · WorkHop",
  },
  description:
    "WorkHop is an AI-powered, map-based employment platform: explore opportunities on the map, match them to your profile, apply, and run AI-assisted preliminary interviews.",
  applicationName: "WorkHop",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#f3ebdd",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-dvh antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
