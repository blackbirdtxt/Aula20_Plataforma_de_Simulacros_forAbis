import type {
  AlternativasPregunta,
  Bloque,
  ClaveAlternativa,
  DetalleBloqueEntrega,
  DetalleCursoEntrega,
  Pregunta,
  PuntajesActitudinales,
  RespuestasAlumno,
} from "@/types/database";

export const DEFAULT_ACTITUDINAL_PUNTAJES: PuntajesActitudinales = {
  A: 20,
  B: 16,
  C: 12,
  D: 8,
  E: 4,
};

export type ScoreCalculationResult = {
  detalle_bloques: DetalleBloqueEntrega[];
  puntaje_total: number;
  total_buenas: number;
  total_malas: number;
  total_blancos: number;
};

export function roundScore(value: number): number {
  return Math.round((value + Number.EPSILON) * 1000) / 1000;
}

export function calculateUnacPenalty(puntosFavor: number): number {
  if (!Number.isFinite(puntosFavor) || puntosFavor === 0) return 0;
  return Math.round((-(puntosFavor * 0.25) + Number.EPSILON) * 10000) / 10000;
}

export function isValidClave(value: unknown): value is ClaveAlternativa {
  return (
    value === "A" ||
    value === "B" ||
    value === "C" ||
    value === "D" ||
    value === "E"
  );
}

export function isActitudinalQuestion(
  alternativas?: AlternativasPregunta | null
): boolean {
  return Boolean(alternativas?._actitudinal && alternativas?._puntajes);
}

export function getActitudinalPuntajes(
  alternativas?: AlternativasPregunta | null
): PuntajesActitudinales {
  const raw = alternativas?._puntajes;
  return {
    A: Number.isFinite(Number(raw?.A))
      ? Number(raw?.A)
      : DEFAULT_ACTITUDINAL_PUNTAJES.A,
    B: Number.isFinite(Number(raw?.B))
      ? Number(raw?.B)
      : DEFAULT_ACTITUDINAL_PUNTAJES.B,
    C: Number.isFinite(Number(raw?.C))
      ? Number(raw?.C)
      : DEFAULT_ACTITUDINAL_PUNTAJES.C,
    D: Number.isFinite(Number(raw?.D))
      ? Number(raw?.D)
      : DEFAULT_ACTITUDINAL_PUNTAJES.D,
    E: Number.isFinite(Number(raw?.E))
      ? Number(raw?.E)
      : DEFAULT_ACTITUDINAL_PUNTAJES.E,
  };
}

export function calculateExamScore(params: {
  bloques: Bloque[];
  preguntas: Array<
    Pick<Pregunta, "bloque_id" | "numero_pregunta" | "clave_correcta"> & {
      alternativas?: AlternativasPregunta | null;
    }
  >;
  respuestas: RespuestasAlumno;
}): ScoreCalculationResult {
  const { bloques, preguntas, respuestas } = params;

  const sortedBlocks = [...bloques].sort((a, b) => a.orden - b.orden);
  const questionsByBlock = new Map<
    string,
    Array<
      Pick<Pregunta, "bloque_id" | "numero_pregunta" | "clave_correcta"> & {
        alternativas?: AlternativasPregunta | null;
      }
    >
  >();

  for (const pregunta of preguntas) {
    const list = questionsByBlock.get(pregunta.bloque_id) ?? [];
    list.push(pregunta);
    questionsByBlock.set(pregunta.bloque_id, list);
  }

  let totalBuenas = 0;
  let totalMalas = 0;
  let totalBlancos = 0;
  let puntajeTotalRaw = 0;

  const detalle_bloques: DetalleBloqueEntrega[] = sortedBlocks.map((bloque) => {
    const blockQuestions = questionsByBlock.get(bloque.id) ?? [];
    let buenas = 0;
    let malas = 0;
    let blancos = 0;
    let puntajeBloqueRaw = 0;

    const cursoStats = new Map<
      string,
      { buenas: number; malas: number; blancos: number; puntaje: number }
    >();

    for (const pregunta of blockQuestions) {
      const rawAnswer = respuestas[String(pregunta.numero_pregunta)];
      const alts = pregunta.alternativas;
      const cursoName = alts?._curso?.trim();

      let qBuenas = 0;
      let qMalas = 0;
      let qBlancos = 0;
      let qPuntaje = 0;

      if (isActitudinalQuestion(alts)) {
        const puntajes = getActitudinalPuntajes(alts);
        const ptsBlanco = Number.isFinite(Number(alts?._puntos_blanco))
          ? Number(alts?._puntos_blanco)
          : Number(bloque.puntos_blanco);

        if (!isValidClave(rawAnswer)) {
          qBlancos = 1;
          qPuntaje = ptsBlanco;
        } else {
          const altScore = Number(puntajes[rawAnswer] ?? 0);
          qPuntaje = altScore;
          if (altScore < 0) {
            qMalas = 1;
          } else {
            qBuenas = 1;
          }
        }
      } else {
        const ptsFavor = Number.isFinite(Number(alts?._puntos_favor))
          ? Number(alts?._puntos_favor)
          : Number(bloque.puntos_favor);
        const ptsContra = Number.isFinite(Number(alts?._puntos_contra))
          ? Number(alts?._puntos_contra)
          : Number(bloque.puntos_contra);
        const ptsBlanco = Number.isFinite(Number(alts?._puntos_blanco))
          ? Number(alts?._puntos_blanco)
          : Number(bloque.puntos_blanco);

        if (!isValidClave(rawAnswer)) {
          qBlancos = 1;
          qPuntaje = ptsBlanco;
        } else if (rawAnswer === pregunta.clave_correcta) {
          qBuenas = 1;
          qPuntaje = ptsFavor;
        } else {
          qMalas = 1;
          qPuntaje = ptsContra;
        }
      }

      buenas += qBuenas;
      malas += qMalas;
      blancos += qBlancos;
      puntajeBloqueRaw += qPuntaje;

      if (cursoName) {
        const prev = cursoStats.get(cursoName) ?? {
          buenas: 0,
          malas: 0,
          blancos: 0,
          puntaje: 0,
        };
        prev.buenas += qBuenas;
        prev.malas += qMalas;
        prev.blancos += qBlancos;
        prev.puntaje += qPuntaje;
        cursoStats.set(cursoName, prev);
      }
    }

    const puntajeBloque = roundScore(puntajeBloqueRaw);
    totalBuenas += buenas;
    totalMalas += malas;
    totalBlancos += blancos;
    puntajeTotalRaw += puntajeBloque;

    const cursos: DetalleCursoEntrega[] | undefined =
      cursoStats.size > 0
        ? Array.from(cursoStats.entries()).map(([curso, stats]) => ({
            curso,
            buenas: stats.buenas,
            malas: stats.malas,
            blancos: stats.blancos,
            puntaje: roundScore(stats.puntaje),
          }))
        : undefined;

    return {
      bloque_id: bloque.id,
      nombre: bloque.nombre,
      orden: bloque.orden,
      buenas,
      malas,
      blancos,
      puntaje: puntajeBloque,
      ...(cursos ? { cursos } : {}),
    };
  });

  return {
    detalle_bloques,
    puntaje_total: roundScore(puntajeTotalRaw),
    total_buenas: totalBuenas,
    total_malas: totalMalas,
    total_blancos: totalBlancos,
  };
}
