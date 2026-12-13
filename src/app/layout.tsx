import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { PlatformConfigProvider } from "@/components/shared/PlatformConfigProvider";
import { BRAND_EVAL, BRAND_STUDIOS } from "@/lib/brand";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://abibee-studios.vercel.app"),
  title: `${BRAND_EVAL} — Evaluación virtual`,
  description: `${BRAND_EVAL} de ${BRAND_STUDIOS}: simulacros cronometrados, evaluación virtual y analítica académica.`,
  applicationName: BRAND_STUDIOS,
  openGraph: {
    type: "website",
    siteName: `${BRAND_STUDIOS} · ${BRAND_EVAL}`,
    locale: "es_PE",
    title: `${BRAND_STUDIOS} · ${BRAND_EVAL}`,
    description:
      "Simulacros inteligentes, importación PDF con IA y actas en tiempo real",
  },
  twitter: {
    card: "summary_large_image",
    title: `${BRAND_STUDIOS} · ${BRAND_EVAL}`,
    description:
      "Simulacros inteligentes, importación PDF con IA y actas en tiempo real",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-app-bg text-app-text">
        <PlatformConfigProvider>{children}</PlatformConfigProvider>
      </body>
    </html>
  );
}
