export type SortKey =
  | "puesto"
  | "nombre"
  | "puntaje"
  | "bloque1"
  | "bloque2"
  | "bloque3"
  | "buenas"
  | "malas"
  | "blancos"
  | "reinicios";

export type SortDirection = "asc" | "desc";

export type EditableBlockWeights = {
  id: string;
  nombre: string;
  puntos_favor: number;
  puntos_contra: number;
  puntos_blanco: number;
  penalidad_unac: boolean;
};

export type ResultadosKpis = {
  totalEntregados: number;
  promedio: number;
  maxima: number;
  totalReinicios: number;
  alumnosConAlerta: number;
};
