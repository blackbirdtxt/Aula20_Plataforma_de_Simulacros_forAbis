import type {
  Bloque,
  ClaveAlternativa,
  DetalleBloqueEntrega,
  Pregunta,
  RespuestasAlumno,
} from "@/types/database";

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

export function isValidClave(value: unknown): value is ClaveAlternativa {
  return (
    value === "A" ||
    value === "B" ||
    value === "C" ||
    value === "D" ||
    value === "E"
  );
}

export function calculateExamScore(params: {
  bloques: Bloque[];
  preguntas: Array<
    Pick<Pregunta, "bloque_id" | "numero_pregunta" | "clave_correcta">
  >;
  respuestas: RespuestasAlumno;
}): ScoreCalculationResult {
  const { bloques, preguntas, respuestas } = params;

  const sortedBlocks = [...bloques].sort((a, b) => a.orden - b.orden);
  const questionsByBlock = new Map<
    string,
    Array<Pick<Pregunta, "bloque_id" | "numero_pregunta" | "clave_correcta">>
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

    for (const pregunta of blockQuestions) {
      const rawAnswer = respuestas[String(pregunta.numero_pregunta)];
      if (!isValidClave(rawAnswer)) {
        blancos += 1;
      } else if (rawAnswer === pregunta.clave_correcta) {
        buenas += 1;
      } else {
        malas += 1;
      }
    }

    const puntajeBloque = roundScore(
      buenas * Number(bloque.puntos_favor) +
        malas * Number(bloque.puntos_contra) +
        blancos * Number(bloque.puntos_blanco)
    );

    totalBuenas += buenas;
    totalMalas += malas;
    totalBlancos += blancos;
    puntajeTotalRaw += puntajeBloque;

    return {
      bloque_id: bloque.id,
      nombre: bloque.nombre,
      orden: bloque.orden,
      buenas,
      malas,
      blancos,
      puntaje: puntajeBloque,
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
