import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "sonner";
import { BRAND } from "@/lib/brand";
import { AskDialogHost } from "@/components/app/confirm";
import "./globals.css";

/** Only for the logo's wordmark and the resume preview (the PDFs are set in Inter); everything else is Arial (globals.css). */
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  title: { default: `${BRAND.name} — ${BRAND.tagline}`, template: `%s · ${BRAND.name}` },
  description: BRAND.description,
  applicationName: BRAND.name,
  openGraph: { siteName: BRAND.name, type: "website", title: BRAND.name, description: BRAND.description },
};

export const viewport: Viewport = { themeColor: BRAND.colors.navy };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans`}>
        {children}
        {/* Styled in the theme in globals.css (Toasts). */}
        <Toaster position="top-right" closeButton />
        <AskDialogHost />
      </body>
    </html>
  );
}
