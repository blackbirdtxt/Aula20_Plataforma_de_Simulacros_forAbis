import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { PlatformConfigProvider } from "@/components/shared/PlatformConfigProvider";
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
  title: "Aula 20 — Plataforma de Simulacros",
  description:
    "Plataforma de simulacros tipo admisión UNMSM / CEPREUNMSM para Aula 20.",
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
