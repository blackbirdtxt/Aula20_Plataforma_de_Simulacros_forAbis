import type { Simulacro } from "@/types/database";

export const FOLDER_COLORS = [
  { label: "Índigo", value: "#4338ca" },
  { label: "Esmeralda", value: "#059669" },
  { label: "Ámbar", value: "#d97706" },
  { label: "Rosa", value: "#e11d48" },
  { label: "Cielo", value: "#0284c7" },
  { label: "Violeta", value: "#7c3aed" },
];

export type SimulacroWithStats = Simulacro & {
  entregas_alumnos?: Array<{ count: number }>;
};

export function getEntregasCount(simulacro: SimulacroWithStats): number {
  const raw = simulacro.entregas_alumnos?.[0]?.count;
  return typeof raw === "number" && Number.isFinite(raw) ? raw : 0;
}

export function getScoringSystemLabel(area: string | null): string {
  const normalized = (area ?? "").toUpperCase();
  if (normalized.includes("UNAC") || normalized.includes("MULTI-BLOQUE")) {
    return "UNAC — Multi-Bloque";
  }
  if (
    normalized.includes("UNMSM") ||
    normalized.includes("CEPREUNMSM") ||
    normalized.includes("ÁREA ")
  ) {
    return "UNMSM";
  }
  return "Libre";
}

export type SimulacroStatus = "PROGRAMADO" | "EN CURSO" | "FINALIZADO";

export function getSimulacroStatus(
  fechaInicioIso: string,
  duracionMinutos: number,
  nowMs: number,
  modalidad?: "presencial" | "virtual" | null
): SimulacroStatus {
  const startMs = new Date(fechaInicioIso).getTime();
  const endMs = startMs + duracionMinutos * 60_000;
  if (nowMs < startMs) return "PROGRAMADO";
  if (modalidad === "virtual") return "EN CURSO";
  if (nowMs <= endMs) return "EN CURSO";
  return "FINALIZADO";
}

export function getStatusBadgeClass(status: SimulacroStatus): string {
  if (status === "EN CURSO") {
    return "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800";
  }
  if (status === "PROGRAMADO") {
    return "bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800";
  }
  return "bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
}

export function formatDateTimePeru(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat("es-PE", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function toLocalDateKey(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}`;
}

export function toLocalDateTimeInputValue(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}
