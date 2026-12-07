import type {
  AlternativasPregunta,
  Bloque,
  ClaveAlternativa,
  DetalleBloqueEntrega,
  DetalleCursoEntrega,
  EntregaAlumno,
  PesosUnacMultiBloque,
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

export type UnacCourseSpec = {
  nombre: string;
  cantidad: number;
  b1: number;
  b2: number;
  b3: number;
};

export const UNAC_MULTIBLOQUE_COURSES: UnacCourseSpec[] = [
  { nombre: "Aritmética", cantidad: 4, b1: 1.33, b2: 0.67, b3: 0.67 },
  { nombre: "Estadística", cantidad: 3, b1: 1.33, b2: 0.67, b3: 0.67 },
  { nombre: "Álgebra", cantidad: 9, b1: 1.33, b2: 0.67, b3: 0.67 },
  { nombre: "Geometría", cantidad: 9, b1: 1.33, b2: 0.67, b3: 0.67 },
  { nombre: "Trigonometría", cantidad: 5, b1: 1.33, b2: 0.63, b3: 0.63 },
  { nombre: "Física", cantidad: 7, b1: 1.0, b2: 1.0, b3: 1.5 },
  { nombre: "Química", cantidad: 7, b1: 1.0, b2: 1.0, b3: 1.5 },
  { nombre: "Biología", cantidad: 6, b1: 1.0, b2: 1.0, b3: 1.5 },
  { nombre: "Lenguaje y Literatura", cantidad: 9, b1: 1.0, b2: 2.0, b3: 1.5 },
  { nombre: "Geografía y Economía", cantidad: 6, b1: 1.0, b2: 2.0, b3: 1.5 },
  { nombre: "Historia", cantidad: 5, b1: 1.0, b2: 2.0, b3: 1.5 },
  { nombre: "Lógico Matemática", cantidad: 10, b1: 0.67, b2: 0.67, b3: 0.67 },
  {
    nombre: "Comunicación Verbal/Escrita",
    cantidad: 10,
    b1: 0.67,
    b2: 0.67,
    b3: 0.67,
  },
  {
    nombre: "Comunicación de Valores",
    cantidad: 10,
    b1: 0.67,
    b2: 0.67,
    b3: 0.67,
  },
];

const UNAC_COURSE_ALIAS_GROUPS: Array<{
  canonical: string;
  aliases: string[];
}> = [
  { canonical: "Aritmética", aliases: ["aritmetica", "arit"] },
  { canonical: "Estadística", aliases: ["estadistica", "estad"] },
  { canonical: "Álgebra", aliases: ["algebra", "alg"] },
  { canonical: "Geometría", aliases: ["geometria", "geom"] },
  { canonical: "Trigonometría", aliases: ["trigonometria", "trig"] },
  { canonical: "Física", aliases: ["fisica", "fis"] },
  { canonical: "Química", aliases: ["quimica", "quim"] },
  { canonical: "Biología", aliases: ["biologia", "biol", "bio"] },
  {
    canonical: "Lenguaje y Literatura",
    aliases: [
      "lenguaje y literatura",
      "leng y lit",
      "lenguaje y lit",
      "lengua y lit",
      "lengua y literatura",
      "leng lit",
      "lenguaje",
      "literatura",
    ],
  },
  {
    canonical: "Geografía y Economía",
    aliases: [
      "geografia y economia",
      "geo y eco",
      "geog y eco",
      "geografia y eco",
      "geografia",
      "economia",
    ],
  },
  {
    canonical: "Historia",
    aliases: [
      "historia",
      "hist",
      "historia del peru",
      "historia universal",
      "h u",
      "h p",
    ],
  },
  {
    canonical: "Lógico Matemática",
    aliases: [
      "logico matematica",
      "logico matematico",
      "logico mat",
      "log mat",
      "razonamiento matematico",
      "raz mat",
      "rm",
    ],
  },
  {
    canonical: "Comunicación Verbal/Escrita",
    aliases: [
      "comunicacion verbal escrita",
      "comunicacion verbal",
      "com verbal",
      "verbal",
      "razonamiento verbal",
      "raz verbal",
      "comprension verbal",
      "rv",
    ],
  },
  {
    canonical: "Comunicación de Valores",
    aliases: [
      "comunicacion de valores",
      "com valores",
      "valores",
      "civica",
      "actitudinal",
    ],
  },
];

export function normalizeCourseKey(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function normalizeUnacCourseName(value: string): string | null {
  const norm = normalizeCourseKey(value);
  if (!norm) return null;

  for (const group of UNAC_COURSE_ALIAS_GROUPS) {
    if (normalizeCourseKey(group.canonical) === norm) {
      return group.canonical;
    }
    if (group.aliases.some((alias) => alias === norm)) {
      return group.canonical;
    }
  }

  for (const group of UNAC_COURSE_ALIAS_GROUPS) {
    if (
      group.aliases.some(
        (alias) =>
          alias.length >= 4 && (norm.includes(alias) || alias.includes(norm))
      )
    ) {
      return group.canonical;
    }
  }

  return null;
}

export function getUnacCourseWeights(
  courseName?: string | null
): PesosUnacMultiBloque | null {
  if (!courseName) return null;
  const canonical = normalizeUnacCourseName(courseName);
  if (!canonical) return null;
  const spec = UNAC_MULTIBLOQUE_COURSES.find((c) => c.nombre === canonical);
  if (!spec) return null;
  return { b1: spec.b1, b2: spec.b2, b3: spec.b3 };
}

export type UnacMultiBloqueScores = {
  puntaje_bloque_1: number;
  puntaje_bloque_2: number;
  puntaje_bloque_3: number;
};

export type ScoreCalculationResult = {
  detalle_bloques: DetalleBloqueEntrega[];
  puntaje_total: number;
  total_buenas: number;
  total_malas: number;
  total_blancos: number;
  es_unac_multibloque?: boolean;
  puntaje_bloque_1?: number;
  puntaje_bloque_2?: number;
  puntaje_bloque_3?: number;
};

export function roundScore(value: number): number {
  return Math.round((value + Number.EPSILON) * 1000) / 1000;
}

export function roundScore2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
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

export function isUnacMultiBloqueSimulacro(
  preguntas: Array<{ alternativas?: AlternativasPregunta | null }>,
  entregas?: Array<Pick<EntregaAlumno, "detalle_bloques">>
): boolean {
  if (preguntas.some((p) => Boolean(p.alternativas?._pesos_unac))) {
    return true;
  }
  if (
    entregas?.some((e) =>
      (e.detalle_bloques ?? []).some(
        (d) =>
          typeof d.puntaje_b1 === "number" &&
          typeof d.puntaje_b2 === "number" &&
          typeof d.puntaje_b3 === "number"
      )
    )
  ) {
    return true;
  }
  return false;
}

export function extractUnacScoresFromEntrega(
  entrega: Pick<EntregaAlumno, "detalle_bloques">
): UnacMultiBloqueScores | null {
  const detalles = entrega.detalle_bloques ?? [];
  const hasMulti = detalles.some(
    (d) =>
      typeof d.puntaje_b1 === "number" &&
      typeof d.puntaje_b2 === "number" &&
      typeof d.puntaje_b3 === "number"
  );
  if (!hasMulti) return null;

  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  for (const det of detalles) {
    b1 += Number(det.puntaje_b1 ?? det.puntaje ?? 0);
    b2 += Number(det.puntaje_b2 ?? 0);
    b3 += Number(det.puntaje_b3 ?? 0);
  }

  return {
    puntaje_bloque_1: roundScore2(b1),
    puntaje_bloque_2: roundScore2(b2),
    puntaje_bloque_3: roundScore2(b3),
  };
}

function resolveQuestionUnacWeights(
  alternativas: AlternativasPregunta | null | undefined,
  bloque: Bloque
): PesosUnacMultiBloque {
  const explicit = alternativas?._pesos_unac;
  if (
    explicit &&
    Number.isFinite(Number(explicit.b1)) &&
    Number.isFinite(Number(explicit.b2)) &&
    Number.isFinite(Number(explicit.b3))
  ) {
    return {
      b1: Number(explicit.b1),
      b2: Number(explicit.b2),
      b3: Number(explicit.b3),
    };
  }

  const fromCourse = getUnacCourseWeights(alternativas?._curso);
  if (fromCourse) return fromCourse;

  const fromBlock = getUnacCourseWeights(bloque.nombre);
  if (fromBlock) return fromBlock;

  const fallback = Number(bloque.puntos_favor);
  return { b1: fallback, b2: fallback, b3: fallback };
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

  const isMultiBloque = isUnacMultiBloqueSimulacro(preguntas);

  let totalBuenas = 0;
  let totalMalas = 0;
  let totalBlancos = 0;
  let puntajeTotalRaw = 0;
  let totalB1Raw = 0;
  let totalB2Raw = 0;
  let totalB3Raw = 0;

  const detalle_bloques: DetalleBloqueEntrega[] = sortedBlocks.map((bloque) => {
    const blockQuestions = questionsByBlock.get(bloque.id) ?? [];
    let buenas = 0;
    let malas = 0;
    let blancos = 0;
    let puntajeBloqueRaw = 0;
    let blockB1Raw = 0;
    let blockB2Raw = 0;
    let blockB3Raw = 0;

    const cursoStats = new Map<
      string,
      {
        buenas: number;
        malas: number;
        blancos: number;
        puntaje: number;
        b1: number;
        b2: number;
        b3: number;
      }
    >();

    for (const pregunta of blockQuestions) {
      const rawAnswer = respuestas[String(pregunta.numero_pregunta)];
      const alts = pregunta.alternativas;
      const rawCourse = alts?._curso?.trim();
      const cursoName = rawCourse
        ? (normalizeUnacCourseName(rawCourse) ?? rawCourse)
        : undefined;

      let qBuenas = 0;
      let qMalas = 0;
      let qBlancos = 0;
      let qPuntaje = 0;
      let qB1 = 0;
      let qB2 = 0;
      let qB3 = 0;

      if (isMultiBloque) {
        const weights = resolveQuestionUnacWeights(alts, bloque);
        if (!isValidClave(rawAnswer)) {
          qBlancos = 1;
        } else if (rawAnswer === pregunta.clave_correcta) {
          qBuenas = 1;
          qB1 = weights.b1;
          qB2 = weights.b2;
          qB3 = weights.b3;
        } else {
          qMalas = 1;
          qB1 = -(weights.b1 * 0.25);
          qB2 = -(weights.b2 * 0.25);
          qB3 = -(weights.b3 * 0.25);
        }
        qPuntaje = qB1;
      } else if (isActitudinalQuestion(alts)) {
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
      blockB1Raw += qB1;
      blockB2Raw += qB2;
      blockB3Raw += qB3;

      if (cursoName) {
        const prev = cursoStats.get(cursoName) ?? {
          buenas: 0,
          malas: 0,
          blancos: 0,
          puntaje: 0,
          b1: 0,
          b2: 0,
          b3: 0,
        };
        prev.buenas += qBuenas;
        prev.malas += qMalas;
        prev.blancos += qBlancos;
        prev.puntaje += qPuntaje;
        prev.b1 += qB1;
        prev.b2 += qB2;
        prev.b3 += qB3;
        cursoStats.set(cursoName, prev);
      }
    }

    const puntajeBloque = isMultiBloque
      ? roundScore2(blockB1Raw)
      : roundScore(puntajeBloqueRaw);
    totalBuenas += buenas;
    totalMalas += malas;
    totalBlancos += blancos;
    puntajeTotalRaw += isMultiBloque ? blockB1Raw : puntajeBloque;
    totalB1Raw += blockB1Raw;
    totalB2Raw += blockB2Raw;
    totalB3Raw += blockB3Raw;

    const cursos: DetalleCursoEntrega[] | undefined =
      cursoStats.size > 0
        ? Array.from(cursoStats.entries()).map(([curso, stats]) => ({
            curso,
            buenas: stats.buenas,
            malas: stats.malas,
            blancos: stats.blancos,
            puntaje: isMultiBloque
              ? roundScore2(stats.b1)
              : roundScore(stats.puntaje),
            ...(isMultiBloque
              ? {
                  aporte_b1: roundScore2(stats.b1),
                  aporte_b2: roundScore2(stats.b2),
                  aporte_b3: roundScore2(stats.b3),
                }
              : {}),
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
      ...(isMultiBloque
        ? {
            puntaje_b1: roundScore2(blockB1Raw),
            puntaje_b2: roundScore2(blockB2Raw),
            puntaje_b3: roundScore2(blockB3Raw),
          }
        : {}),
      ...(cursos ? { cursos } : {}),
    };
  });

  if (isMultiBloque) {
    const b1 = roundScore2(totalB1Raw);
    const b2 = roundScore2(totalB2Raw);
    const b3 = roundScore2(totalB3Raw);
    return {
      detalle_bloques,
      puntaje_total: b1,
      total_buenas: totalBuenas,
      total_malas: totalMalas,
      total_blancos: totalBlancos,
      es_unac_multibloque: true,
      puntaje_bloque_1: b1,
      puntaje_bloque_2: b2,
      puntaje_bloque_3: b3,
    };
  }

  return {
    detalle_bloques,
    puntaje_total: roundScore(puntajeTotalRaw),
    total_buenas: totalBuenas,
    total_malas: totalMalas,
    total_blancos: totalBlancos,
  };
}
