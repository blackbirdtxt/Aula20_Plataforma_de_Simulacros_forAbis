import type { ClaveAlternativa, RespuestasAlumno } from "@/types/database";

export const ALTERNATIVAS_KEYS: ClaveAlternativa[] = ["A", "B", "C", "D", "E"];

export type ExamViewTab = "preguntas" | "cartilla" | "mapa";

export type PersistedExamState = {
  respuestas: RespuestasAlumno;
  markedNumbers: number[];
  examStartTimestamp: number;
  reiniciosAntitrampa: number;
};

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}
