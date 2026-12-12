import type { EditableBloqueDraft } from "./types";

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function getDefaultDateTimeLocal(): string {
  const date = new Date(Date.now() + 60 * 60_000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function toDateTimeLocalValue(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return getDefaultDateTimeLocal();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function createInitialBlocks(): EditableBloqueDraft[] {
  return [
    {
      tempId: "blk-initial-1",
      nombre: "Habilidades (Verbal y Lógico-Matemática)",
      orden: 1,
      puntos_favor: 20,
      puntos_contra: 0,
      puntos_blanco: 0,
    },
    {
      tempId: "blk-initial-2",
      nombre: "Conocimientos",
      orden: 2,
      puntos_favor: 20,
      puntos_contra: 0,
      puntos_blanco: 0,
    },
  ];
}
