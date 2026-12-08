"use client";

import { MessageCircle } from "lucide-react";
import { SUPPORT_WHATSAPP_URL } from "@/lib/platformConfig";

export function WhatsappSupportButton({
  floating = false,
  className = "",
  label = "Soporte Técnico (WhatsApp)",
}: {
  floating?: boolean;
  className?: string;
  label?: string;
}) {
  if (floating) {
    return (
      <a
        href={SUPPORT_WHATSAPP_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={label}
        className={`fixed right-4 bottom-4 z-40 inline-flex min-h-[48px] items-center gap-2 rounded-full bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-lg transition-transform hover:scale-[1.02] hover:bg-emerald-700 ${className}`}
      >
        <MessageCircle className="h-5 w-5 shrink-0" />
        <span>{label}</span>
      </a>
    );
  }

  return (
    <a
      href={SUPPORT_WHATSAPP_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 ${className}`}
    >
      <MessageCircle className="h-4 w-4 shrink-0" />
      <span>{label}</span>
    </a>
  );
}
