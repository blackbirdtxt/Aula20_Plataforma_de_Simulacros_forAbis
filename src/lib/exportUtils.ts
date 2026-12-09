import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import {
  DEFAULT_PLATFORM_CONFIG,
  type PlatformConfig,
} from "@/lib/platformConfig";
import {
  calculateExamScore,
  extractUnacScoresFromEntrega,
  isUnacMultiBloqueSimulacro,
  isValidClave,
  type UnacMultiBloqueScores,
} from "@/lib/scoreCalculator";
import type {
  Bloque,
  EntregaAlumno,
  Pregunta,
  Simulacro,
} from "@/types/database";

export type RankedEntrega = {
  puesto: number;
  entrega: EntregaAlumno;
};

export function rankEntregas(entregas: EntregaAlumno[]): RankedEntrega[] {
  const sorted = [...entregas].sort((a, b) => {
    const scoreDiff = Number(b.puntaje_total) - Number(a.puntaje_total);
    if (scoreDiff !== 0) return scoreDiff;
    const buenasDiff = b.total_buenas - a.total_buenas;
    if (buenasDiff !== 0) return buenasDiff;
    return (
      new Date(a.enviado_at).getTime() - new Date(b.enviado_at).getTime()
    );
  });

  return sorted.map((entrega, index) => ({
    puesto: index + 1,
    entrega,
  }));
}

function formatDateTimeExport(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("es-PE", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

function buildSafeFileName(slugOrTitle: string, suffix: string): string {
  const safe =
    slugOrTitle
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9-_]+/g, "-")
      .replace(/^-+|-+$/g, "") || "simulacro-resultados";
  return `${safe}-${suffix}`;
}

function computeColWidths(rows: Array<Array<string | number>>) {
  if (rows.length === 0) return [];
  const colCount = rows[0].length;
  const widths: Array<{ wch: number }> = [];
  for (let col = 0; col < colCount; col += 1) {
    let maxLen = 8;
    for (const row of rows) {
      const cellStr = String(row[col] ?? "");
      if (cellStr.length > maxLen) maxLen = cellStr.length;
    }
    widths.push({ wch: Math.min(42, maxLen + 3) });
  }
  return widths;
}

function resolveEntregaUnacScores(params: {
  entrega: EntregaAlumno;
  bloques: Bloque[];
  preguntas?: Pregunta[];
}): UnacMultiBloqueScores {
  const extracted = extractUnacScoresFromEntrega(params.entrega);
  if (extracted) return extracted;

  if (params.preguntas && params.preguntas.length > 0) {
    const computed = calculateExamScore({
      bloques: params.bloques,
      preguntas: params.preguntas,
      respuestas: params.entrega.respuestas ?? {},
    });
    return {
      puntaje_bloque_1:
        computed.puntaje_bloque_1 ?? Number(params.entrega.puntaje_total),
      puntaje_bloque_2: computed.puntaje_bloque_2 ?? 0,
      puntaje_bloque_3: computed.puntaje_bloque_3 ?? 0,
    };
  }

  return {
    puntaje_bloque_1: Number(params.entrega.puntaje_total),
    puntaje_bloque_2: 0,
    puntaje_bloque_3: 0,
  };
}

export function exportResultsToExcel(params: {
  simulacro: Simulacro;
  bloques: Bloque[];
  preguntas: Pregunta[];
  entregas: EntregaAlumno[];
  platformConfig?: Pick<PlatformConfig, "nombre_marca" | "subtitulo_marca">;
}): void {
  const { simulacro, bloques, preguntas, entregas, platformConfig } = params;
  const brandName =
    platformConfig?.nombre_marca?.trim() ||
    DEFAULT_PLATFORM_CONFIG.nombre_marca;
  const ranked = rankEntregas(entregas);
  const sortedBlocks = [...bloques].sort((a, b) => a.orden - b.orden);
  const sortedQuestions = [...preguntas].sort(
    (a, b) => a.numero_pregunta - b.numero_pregunta
  );
  const isMultiBloque = isUnacMultiBloqueSimulacro(preguntas, entregas);

  const scoresByEntregaId = new Map<string, UnacMultiBloqueScores>();
  if (isMultiBloque) {
    for (const { entrega } of ranked) {
      scoresByEntregaId.set(
        entrega.id,
        resolveEntregaUnacScores({ entrega, bloques, preguntas })
      );
    }
  }

  // Hoja 1: Ranking General
  const sheet1Header = isMultiBloque
    ? [
        "Puesto",
        "DNI/Código",
        "Nombre Completo",
        "Aula/Turno",
        "Bloque I (Ing./Cienc.)",
        "Bloque II (Empresariales)",
        "Bloque III (Salud/Educ.)",
        "Buenas",
        "Malas",
        "Blancos",
        "Reinicios Anti-Trampa",
        "Estado de Ingreso",
        "Fecha/Hora Envío",
      ]
    : [
        "Puesto",
        "DNI/Código",
        "Nombre Completo",
        "Aula/Turno",
        "Puntaje Total",
        "Buenas",
        "Malas",
        "Blancos",
        "Reinicios Anti-Trampa",
        "Estado de Ingreso",
        "Fecha/Hora Envío",
      ];
  const sheet1Rows = ranked.map(({ puesto, entrega }) => {
    const multi = isMultiBloque ? scoresByEntregaId.get(entrega.id) : undefined;
    const estadoIngreso = entrega.ingreso_tardio
      ? `A deshora (+${entrega.minutos_retraso ?? 0} min)`
      : "Puntual";
    return isMultiBloque && multi
      ? [
          puesto,
          entrega.dni_codigo,
          entrega.nombre_completo,
          entrega.aula_turno,
          Number(multi.puntaje_bloque_1.toFixed(2)),
          Number(multi.puntaje_bloque_2.toFixed(2)),
          Number(multi.puntaje_bloque_3.toFixed(2)),
          entrega.total_buenas,
          entrega.total_malas,
          entrega.total_blancos,
          entrega.reinicios_antitrampa,
          estadoIngreso,
          formatDateTimeExport(entrega.enviado_at),
        ]
      : [
          puesto,
          entrega.dni_codigo,
          entrega.nombre_completo,
          entrega.aula_turno,
          Number(Number(entrega.puntaje_total).toFixed(3)),
          entrega.total_buenas,
          entrega.total_malas,
          entrega.total_blancos,
          entrega.reinicios_antitrampa,
          estadoIngreso,
          formatDateTimeExport(entrega.enviado_at),
        ];
  });
  const sheet1AoA = [sheet1Header, ...sheet1Rows];
  const ws1 = XLSX.utils.aoa_to_sheet(sheet1AoA);
  ws1["!cols"] = computeColWidths(sheet1AoA);

  // Hoja 2: Detalle por Bloques
  const sheet2Header: string[] = isMultiBloque
    ? [
        "Puesto",
        "DNI/Código",
        "Nombre Completo",
        "Aula/Turno",
        "Bloque I (Ing./Cienc.)",
        "Bloque II (Empresariales)",
        "Bloque III (Salud/Educ.)",
      ]
    : [
        "Puesto",
        "DNI/Código",
        "Nombre Completo",
        "Aula/Turno",
        "Puntaje Total",
      ];
  for (const bloque of sortedBlocks) {
    if (isMultiBloque) {
      sheet2Header.push(
        `${bloque.nombre} - Buenas`,
        `${bloque.nombre} - Malas`,
        `${bloque.nombre} - B1`,
        `${bloque.nombre} - B2`,
        `${bloque.nombre} - B3`
      );
    } else {
      sheet2Header.push(
        `${bloque.nombre} - Buenas`,
        `${bloque.nombre} - Malas`,
        `${bloque.nombre} - Puntaje`
      );
    }
  }
  const sheet2Rows = ranked.map(({ puesto, entrega }) => {
    const detalleMap = new Map(
      (entrega.detalle_bloques ?? []).map((d) => [d.bloque_id, d])
    );
    const multi = isMultiBloque ? scoresByEntregaId.get(entrega.id) : undefined;
    const row: Array<string | number> =
      isMultiBloque && multi
        ? [
            puesto,
            entrega.dni_codigo,
            entrega.nombre_completo,
            entrega.aula_turno,
            Number(multi.puntaje_bloque_1.toFixed(2)),
            Number(multi.puntaje_bloque_2.toFixed(2)),
            Number(multi.puntaje_bloque_3.toFixed(2)),
          ]
        : [
            puesto,
            entrega.dni_codigo,
            entrega.nombre_completo,
            entrega.aula_turno,
            Number(Number(entrega.puntaje_total).toFixed(3)),
          ];
    for (const bloque of sortedBlocks) {
      const det = detalleMap.get(bloque.id);
      if (isMultiBloque) {
        row.push(
          det?.buenas ?? 0,
          det?.malas ?? 0,
          det ? Number(Number(det.puntaje_b1 ?? det.puntaje).toFixed(2)) : 0,
          det ? Number(Number(det.puntaje_b2 ?? 0).toFixed(2)) : 0,
          det ? Number(Number(det.puntaje_b3 ?? 0).toFixed(2)) : 0
        );
      } else {
        row.push(
          det?.buenas ?? 0,
          det?.malas ?? 0,
          det ? Number(Number(det.puntaje).toFixed(3)) : 0
        );
      }
    }
    return row;
  });
  const sheet2AoA = [sheet2Header, ...sheet2Rows];
  const ws2 = XLSX.utils.aoa_to_sheet(sheet2AoA);
  ws2["!cols"] = computeColWidths(sheet2AoA);

  // Hoja 3: Sabana de Respuestas
  const sheet3Header: string[] = [
    "Puesto",
    "DNI/Código",
    "Nombre Completo",
    ...sortedQuestions.map((q) => `P${q.numero_pregunta}`),
  ];
  const sheet3Rows = ranked.map(({ puesto, entrega }) => {
    const respuestas = entrega.respuestas ?? {};
    const answersRow = sortedQuestions.map((q) => {
      const val = respuestas[String(q.numero_pregunta)];
      return isValidClave(val) ? val : "-";
    });
    return [
      puesto,
      entrega.dni_codigo,
      entrega.nombre_completo,
      ...answersRow,
    ];
  });
  const sheet3AoA = [sheet3Header, ...sheet3Rows];
  const ws3 = XLSX.utils.aoa_to_sheet(sheet3AoA);
  ws3["!cols"] = computeColWidths(sheet3AoA);

  const workbook = XLSX.utils.book_new();
  workbook.Props = {
    Title: `${simulacro.titulo} — Resultados`,
    Author: brandName,
    Subject: platformConfig?.subtitulo_marca ?? DEFAULT_PLATFORM_CONFIG.subtitulo_marca,
  };
  XLSX.utils.book_append_sheet(workbook, ws1, "Ranking General");
  XLSX.utils.book_append_sheet(workbook, ws2, "Detalle por Bloques");
  XLSX.utils.book_append_sheet(workbook, ws3, "Sabana de Respuestas");

  // Hoja 4 opcional: Detalle por Cursos (cuando hay sub-desglose por _curso)
  const cursoNamesSet = new Set<string>();
  for (const q of sortedQuestions) {
    const c = q.alternativas?._curso?.trim();
    if (c) cursoNamesSet.add(c);
  }
  for (const { entrega } of ranked) {
    for (const det of entrega.detalle_bloques ?? []) {
      for (const c of det.cursos ?? []) {
        cursoNamesSet.add(c.curso);
      }
    }
  }

  if (cursoNamesSet.size > 0) {
    const cursoNames = Array.from(cursoNamesSet);
    const sheet4Header: string[] = isMultiBloque
      ? [
          "Puesto",
          "DNI/Código",
          "Nombre Completo",
          "Bloque I (Ing./Cienc.)",
          "Bloque II (Empresariales)",
          "Bloque III (Salud/Educ.)",
        ]
      : ["Puesto", "DNI/Código", "Nombre Completo", "Puntaje Total"];
    for (const curso of cursoNames) {
      if (isMultiBloque) {
        sheet4Header.push(
          `${curso} - Buenas`,
          `${curso} - Malas`,
          `${curso} - B1`,
          `${curso} - B2`,
          `${curso} - B3`
        );
      } else {
        sheet4Header.push(
          `${curso} - Buenas`,
          `${curso} - Malas`,
          `${curso} - Puntaje`
        );
      }
    }

    const sheet4Rows = ranked.map(({ puesto, entrega }) => {
      const agg = new Map<
        string,
        {
          buenas: number;
          malas: number;
          puntaje: number;
          b1: number;
          b2: number;
          b3: number;
        }
      >();
      for (const det of entrega.detalle_bloques ?? []) {
        for (const c of det.cursos ?? []) {
          const prev = agg.get(c.curso) ?? {
            buenas: 0,
            malas: 0,
            puntaje: 0,
            b1: 0,
            b2: 0,
            b3: 0,
          };
          prev.buenas += c.buenas;
          prev.malas += c.malas;
          prev.puntaje += Number(c.puntaje);
          prev.b1 += Number(c.aporte_b1 ?? c.puntaje);
          prev.b2 += Number(c.aporte_b2 ?? 0);
          prev.b3 += Number(c.aporte_b3 ?? 0);
          agg.set(c.curso, prev);
        }
      }

      if (agg.size === 0) {
        const blockById = new Map(bloques.map((b) => [b.id, b]));
        for (const q of sortedQuestions) {
          const curso = q.alternativas?._curso?.trim();
          if (!curso) continue;
          const prev = agg.get(curso) ?? {
            buenas: 0,
            malas: 0,
            puntaje: 0,
            b1: 0,
            b2: 0,
            b3: 0,
          };
          const marked = entrega.respuestas?.[String(q.numero_pregunta)] ?? null;
          const block = blockById.get(q.bloque_id);
          const favor = Number(block?.puntos_favor ?? 1);
          const contra = Number(block?.puntos_contra ?? 0);
          const blanco = Number(block?.puntos_blanco ?? 0);
          if (marked === null) {
            prev.puntaje += blanco;
          } else if (marked === q.clave_correcta) {
            prev.buenas += 1;
            prev.puntaje += favor;
          } else {
            prev.malas += 1;
            prev.puntaje -= contra;
          }
          agg.set(curso, prev);
        }
      }

      const multi = isMultiBloque
        ? scoresByEntregaId.get(entrega.id)
        : undefined;
      const row: Array<string | number> =
        isMultiBloque && multi
          ? [
              puesto,
              entrega.dni_codigo,
              entrega.nombre_completo,
              Number(multi.puntaje_bloque_1.toFixed(2)),
              Number(multi.puntaje_bloque_2.toFixed(2)),
              Number(multi.puntaje_bloque_3.toFixed(2)),
            ]
          : [
              puesto,
              entrega.dni_codigo,
              entrega.nombre_completo,
              Number(Number(entrega.puntaje_total).toFixed(3)),
            ];
      for (const curso of cursoNames) {
        const stats = agg.get(curso);
        if (isMultiBloque) {
          row.push(
            stats?.buenas ?? 0,
            stats?.malas ?? 0,
            stats ? Number(stats.b1.toFixed(2)) : 0,
            stats ? Number(stats.b2.toFixed(2)) : 0,
            stats ? Number(stats.b3.toFixed(2)) : 0
          );
        } else {
          row.push(
            stats?.buenas ?? 0,
            stats?.malas ?? 0,
            stats ? Number(stats.puntaje.toFixed(3)) : 0
          );
        }
      }
      return row;
    });

    const sheet4AoA = [sheet4Header, ...sheet4Rows];
    const ws4 = XLSX.utils.aoa_to_sheet(sheet4AoA);
    ws4["!cols"] = computeColWidths(sheet4AoA);
    XLSX.utils.book_append_sheet(workbook, ws4, "Detalle por Cursos");
  }

  const fileName = buildSafeFileName(
    simulacro.slug || simulacro.titulo,
    "resultados.xlsx"
  );
  XLSX.writeFile(workbook, fileName);
}

export function exportResultsToPdf(params: {
  simulacro: Simulacro;
  bloques: Bloque[];
  preguntas?: Pregunta[];
  entregas: EntregaAlumno[];
  platformConfig?: Pick<PlatformConfig, "nombre_marca" | "subtitulo_marca">;
}): void {
  const {
    simulacro,
    bloques,
    preguntas = [],
    entregas,
    platformConfig,
  } = params;
  const brandName =
    platformConfig?.nombre_marca?.trim() ||
    DEFAULT_PLATFORM_CONFIG.nombre_marca;
  const brandSubtitle =
    platformConfig?.subtitulo_marca?.trim() ||
    DEFAULT_PLATFORM_CONFIG.subtitulo_marca;
  const ranked = rankEntregas(entregas);
  const sortedBlocks = [...bloques].sort((a, b) => a.orden - b.orden);
  const isMultiBloque = isUnacMultiBloqueSimulacro(preguntas, entregas);

  const totalEntregados = entregas.length;
  const promedio =
    totalEntregados > 0
      ? entregas.reduce((acc, e) => acc + Number(e.puntaje_total), 0) /
        totalEntregados
      : 0;
  const notaMaxima =
    totalEntregados > 0
      ? Math.max(...entregas.map((e) => Number(e.puntaje_total)))
      : 0;
  const totalAlertas = entregas.reduce(
    (acc, e) => acc + Number(e.reinicios_antitrampa || 0),
    0
  );

  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(30, 27, 75);
  doc.text(
    `${brandName.toUpperCase()} — ACTA DE RESULTADOS OFICIAL`,
    14,
    16
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  doc.text(`Simulacro: ${simulacro.titulo}   (${brandSubtitle})`, 14, 23);
  doc.text(
    `Área: ${simulacro.area || "GENERAL"}   |   Fecha: ${formatDateTimeExport(
      simulacro.fecha_inicio
    )}   |   Duración: ${simulacro.duracion_minutos} min`,
    14,
    29
  );
  doc.text(
    isMultiBloque
      ? `Entregados: ${totalEntregados}   |   Promedio (Bloque I): ${promedio.toFixed(
          2
        )}   |   Nota Máxima (Bloque I): ${notaMaxima.toFixed(
          2
        )}   |   Reinicios Anti-Trampa: ${totalAlertas}`
      : `Entregados: ${totalEntregados}   |   Promedio: ${promedio.toFixed(
          3
        )}   |   Nota Máxima: ${notaMaxima.toFixed(
          3
        )}   |   Reinicios Anti-Trampa: ${totalAlertas}`,
    14,
    35
  );

  const headRow = isMultiBloque
    ? [
        "Puesto",
        "DNI/Código",
        "Nombre Completo",
        "Aula/Turno",
        "Buenas",
        "Malas",
        "Blancos",
        "Bloque I (Ing./Cienc.)",
        "Bloque II (Empresariales)",
        "Bloque III (Salud/Educ.)",
        "Reinicios",
      ]
    : [
        "Puesto",
        "DNI/Código",
        "Nombre Completo",
        "Aula/Turno",
        "Buenas",
        "Malas",
        "Blancos",
        ...sortedBlocks.map((b) => b.nombre),
        "Puntaje Total",
        "Reinicios",
      ];

  const bodyRows = ranked.map(({ puesto, entrega }) => {
    if (isMultiBloque) {
      const multi = resolveEntregaUnacScores({ entrega, bloques, preguntas });
      return [
        String(puesto),
        entrega.dni_codigo,
        entrega.nombre_completo,
        entrega.aula_turno,
        String(entrega.total_buenas),
        String(entrega.total_malas),
        String(entrega.total_blancos),
        multi.puntaje_bloque_1.toFixed(2),
        multi.puntaje_bloque_2.toFixed(2),
        multi.puntaje_bloque_3.toFixed(2),
        String(entrega.reinicios_antitrampa),
      ];
    }

    const detalleMap = new Map(
      (entrega.detalle_bloques ?? []).map((d) => [d.bloque_id, d])
    );
    return [
      String(puesto),
      entrega.dni_codigo,
      entrega.nombre_completo,
      entrega.aula_turno,
      String(entrega.total_buenas),
      String(entrega.total_malas),
      String(entrega.total_blancos),
      ...sortedBlocks.map((bloque) => {
        const det = detalleMap.get(bloque.id);
        return det ? Number(det.puntaje).toFixed(3) : "0.000";
      }),
      Number(entrega.puntaje_total).toFixed(3),
      String(entrega.reinicios_antitrampa),
    ];
  });

  const compactTable = !isMultiBloque && sortedBlocks.length > 6;

  autoTable(doc, {
    startY: 41,
    head: [headRow],
    body: bodyRows,
    styles: {
      fontSize: compactTable ? 6 : 8,
      cellPadding: compactTable ? 1.2 : 2,
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: [49, 46, 129],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    didParseCell: (data) => {
      if (
        isMultiBloque &&
        data.section === "body" &&
        (data.column.index === 7 ||
          data.column.index === 8 ||
          data.column.index === 9)
      ) {
        const num = Number.parseFloat(String(data.cell.raw ?? ""));
        if (Number.isFinite(num) && num >= 50) {
          data.cell.styles.fillColor = [209, 250, 229];
          data.cell.styles.textColor = [6, 95, 70];
          data.cell.styles.fontStyle = "bold";
        }
      }
    },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Página ${data.pageNumber} de ${pageCount}`,
        doc.internal.pageSize.getWidth() - 32,
        doc.internal.pageSize.getHeight() - 8
      );
    },
  });

  const fileName = buildSafeFileName(
    simulacro.slug || simulacro.titulo,
    "acta-oficial.pdf"
  );
  doc.save(fileName);
}

export type StudentReportExamRow = {
  fechaIso: string;
  simulacroTitulo: string;
  carpetaNombre: string;
  salonNombre: string;
  buenas: number;
  malas: number;
  blancos: number;
  puntaje: number;
};

export function exportStudentReportToPdf(params: {
  studentName: string;
  studentDni: string;
  salones: string[];
  ciclos: string[];
  promedio: number;
  puntajeMaximo: number;
  exams: StudentReportExamRow[];
  platformConfig?: Pick<PlatformConfig, "nombre_marca" | "subtitulo_marca">;
}): void {
  const {
    studentName,
    studentDni,
    salones,
    ciclos,
    promedio,
    puntajeMaximo,
    exams,
    platformConfig,
  } = params;

  const brandName =
    platformConfig?.nombre_marca?.trim() ||
    DEFAULT_PLATFORM_CONFIG.nombre_marca;
  const brandSubtitle =
    platformConfig?.subtitulo_marca?.trim() ||
    DEFAULT_PLATFORM_CONFIG.subtitulo_marca;

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  // Cabecera de marca
  doc.setFillColor(67, 56, 202);
  doc.rect(0, 0, pageWidth, 24, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  doc.text(brandName.toUpperCase(), 14, 11);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(
    `BOLETA DE EVOLUCIÓN ACADÉMICA — ${brandSubtitle}`,
    14,
    18
  );

  // Datos del alumno
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(`Alumno: ${studentName}`, 14, 34);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `DNI / Código: ${studentDni || "No registrado"}   |   Salón: ${
      salones.length > 0 ? salones.join(", ") : "General"
    }`,
    14,
    40
  );
  doc.text(
    `Ciclo / Carpeta: ${
      ciclos.length > 0 ? ciclos.join(", ") : "Sin carpeta"
    }   |   Evaluaciones: ${exams.length}`,
    14,
    46
  );
  doc.text(
    `Promedio General: ${promedio.toFixed(2)} pts   |   Puntaje Máximo: ${puntajeMaximo.toFixed(
      2
    )} pts`,
    14,
    52
  );

  let nextSectionY = 60;

  // Curva de evolución en vector (si hay al menos 1 examen)
  if (exams.length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(30, 27, 75);
    doc.text("Curva de Evolución de Puntajes", 14, nextSectionY);

    const chartX = 22;
    const chartY = nextSectionY + 5;
    const chartW = pageWidth - 36;
    const chartH = 44;

    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(14, chartY - 2, pageWidth - 28, chartH + 14, 2, 2, "FD");

    const scores = exams.map((e) => e.puntaje);
    const minScore = Math.min(...scores, 0);
    const maxScore = Math.max(...scores, minScore + 10);
    const range = maxScore - minScore || 1;

    // Líneas guía horizontales
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.2);
    for (let i = 0; i <= 2; i += 1) {
      const gy = chartY + (chartH * i) / 2;
      doc.line(chartX, gy, chartX + chartW, gy);
      const labelVal = maxScore - (range * i) / 2;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      doc.text(labelVal.toFixed(0), 15, gy + 1.5);
    }

    const points = exams.map((exam, idx) => {
      const px =
        exams.length === 1
          ? chartX + chartW / 2
          : chartX + (idx / (exams.length - 1)) * chartW;
      const py =
        chartY + chartH - ((exam.puntaje - minScore) / range) * (chartH - 6) - 3;
      return { x: px, y: py, exam };
    });

    // Línea de evolución
    doc.setDrawColor(67, 56, 202);
    doc.setLineWidth(0.8);
    for (let i = 0; i < points.length - 1; i += 1) {
      doc.line(points[i].x, points[i].y, points[i + 1].x, points[i + 1].y);
    }

    // Puntos y etiquetas
    for (const pt of points) {
      doc.setFillColor(67, 56, 202);
      doc.circle(pt.x, pt.y, 1.4, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(30, 27, 75);
      doc.text(pt.exam.puntaje.toFixed(1), pt.x, pt.y - 2.5, {
        align: "center",
      });

      const shortDate = new Date(pt.exam.fechaIso);
      const dateStr = Number.isNaN(shortDate.getTime())
        ? ""
        : new Intl.DateTimeFormat("es-PE", {
            day: "2-digit",
            month: "2-digit",
          }).format(shortDate);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.5);
      doc.setTextColor(100, 116, 139);
      doc.text(dateStr, pt.x, chartY + chartH + 7, { align: "center" });
    }

    nextSectionY = chartY + chartH + 18;
  }

  // Tabla cronológica
  autoTable(doc, {
    startY: nextSectionY,
    head: [
      [
        "Fecha",
        "Simulacro",
        "Carpeta / Ciclo",
        "Salón",
        "Buenas",
        "Malas",
        "Blancos",
        "Puntaje",
      ],
    ],
    body: exams.map((e) => [
      formatDateTimeExport(e.fechaIso),
      e.simulacroTitulo,
      e.carpetaNombre,
      e.salonNombre,
      String(e.buenas),
      String(e.malas),
      String(e.blancos),
      e.puntaje.toFixed(2),
    ]),
    styles: {
      fontSize: 8,
      cellPadding: 2.2,
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: [67, 56, 202],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Generado por ${brandName} — Página ${data.pageNumber} de ${pageCount}`,
        14,
        doc.internal.pageSize.getHeight() - 8
      );
    },
  });

  const fileName = buildSafeFileName(
    studentDni ? `${studentName}-${studentDni}` : studentName,
    "boleta-evolucion.pdf"
  );
  doc.save(fileName);
}
