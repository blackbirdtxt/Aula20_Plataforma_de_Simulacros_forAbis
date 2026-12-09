import type {
  AlternativasPregunta,
  ClaveAlternativa,
} from "@/types/database";

export type ParsedQuestionDraft = {
  tempId: string;
  numero_pregunta: number;
  origen_proceso: string;
  enunciado: string;
  imagen_url: string | null;
  alternativas: AlternativasPregunta;
  clave_correcta: ClaveAlternativa | null;
  bloque_temp_id: string;
};

export type ParsedExamPdfResult = {
  origenProceso: string;
  totalPages: number;
  questions: ParsedQuestionDraft[];
  rawTextPreview: string;
};

export type ParsedAnswerKeyResult = {
  totalPages: number;
  claves: Record<number, ClaveAlternativa>;
  cursos: Record<number, string>;
  totalDetected: number;
};

export type ParsedAnswerKeyDetails = {
  claves: Record<number, ClaveAlternativa>;
  cursos: Record<number, string>;
};

type PositionedTextItem = {
  str: string;
  x: number;
  y: number;
  width: number;
};

const CLAVE_KEYS: ClaveAlternativa[] = ["A", "B", "C", "D", "E"];

export const PREUNIVERSITARIO_CURSOS: string[] = [
  "ÁLGEBRA",
  "ARITMÉTICA",
  "GEOMETRÍA",
  "TRIGONOMETRÍA",
  "ESTADÍSTICA",
  "APTITUD LÓGICO MATEMÁTICO",
  "RAZONAMIENTO MATEMÁTICO",
  "COMUNICACIÓN VERBAL Y ESCRITA",
  "RAZONAMIENTO VERBAL",
  "COMUNICACIÓN DE VALORES",
  "CÍVICA",
  "PSICOLOGÍA",
  "FILOSOFÍA",
  "FÍSICA",
  "QUÍMICA",
  "BIOLOGÍA",
  "LENGUAJE Y LITERATURA",
  "LENGUAJE",
  "LITERATURA",
  "GEOGRAFÍA Y ECONOMÍA",
  "GEOGRAFÍA",
  "ECONOMÍA",
  "HISTORIA",
  "HISTORIA DEL PERÚ",
  "HISTORIA UNIVERSAL",
  "ACTITUDINAL",
  "INGLÉS",
];

const MACRO_COURSE_TITLES = [
  "APTITUD ACADÉMICA",
  "MATEMÁTICA",
  "MATEMÁTICAS",
  "CIENCIAS",
  "LETRAS",
  "HUMANIDADES",
  "CONOCIMIENTOS",
  "HABILIDADES",
];

export type CourseAliasEntry = {
  curso: string;
  bloqueSugerido: string;
};

export const ALIAS_CURSOS: Record<string, CourseAliasEntry> = {
  "ALGEBRA": { curso: "ÁLGEBRA", bloqueSugerido: "Conocimientos" },
  "ALG": { curso: "ÁLGEBRA", bloqueSugerido: "Conocimientos" },
  "ARITMETICA": { curso: "ARITMÉTICA", bloqueSugerido: "Conocimientos" },
  "ARIT": { curso: "ARITMÉTICA", bloqueSugerido: "Conocimientos" },
  "GEOMETRIA": { curso: "GEOMETRÍA", bloqueSugerido: "Conocimientos" },
  "GEOM": { curso: "GEOMETRÍA", bloqueSugerido: "Conocimientos" },
  "TRIGONOMETRIA": { curso: "TRIGONOMETRÍA", bloqueSugerido: "Conocimientos" },
  "TRIG": { curso: "TRIGONOMETRÍA", bloqueSugerido: "Conocimientos" },
  "ESTADISTICA": { curso: "ESTADÍSTICA", bloqueSugerido: "Conocimientos" },
  "APTITUD LOGICO MATEMATICO": { curso: "APTITUD LÓGICO MATEMÁTICO", bloqueSugerido: "Habilidades" },
  "APT LOGICO MAT": { curso: "APTITUD LÓGICO MATEMÁTICO", bloqueSugerido: "Habilidades" },
  "APT LOG MAT": { curso: "APTITUD LÓGICO MATEMÁTICO", bloqueSugerido: "Habilidades" },
  "LOGICO MATEMATICO": { curso: "APTITUD LÓGICO MATEMÁTICO", bloqueSugerido: "Habilidades" },
  "LOGICO MAT": { curso: "APTITUD LÓGICO MATEMÁTICO", bloqueSugerido: "Habilidades" },
  "LOG MAT": { curso: "APTITUD LÓGICO MATEMÁTICO", bloqueSugerido: "Habilidades" },
  "RAZONAMIENTO MATEMATICO": { curso: "RAZONAMIENTO MATEMÁTICO", bloqueSugerido: "Habilidades" },
  "RAZ MATEMATICO": { curso: "RAZONAMIENTO MATEMÁTICO", bloqueSugerido: "Habilidades" },
  "RAZ MAT": { curso: "RAZONAMIENTO MATEMÁTICO", bloqueSugerido: "Habilidades" },
  "HABILIDAD LOGICO MATEMATICA": { curso: "RAZONAMIENTO MATEMÁTICO", bloqueSugerido: "Habilidades" },
  "HAB LOGICO MAT": { curso: "RAZONAMIENTO MATEMÁTICO", bloqueSugerido: "Habilidades" },
  "RM": { curso: "RAZONAMIENTO MATEMÁTICO", bloqueSugerido: "Habilidades" },
  "COMUNICACION VERBAL Y ESCRITA": { curso: "COMUNICACIÓN VERBAL Y ESCRITA", bloqueSugerido: "Habilidades" },
  "COM VERBAL Y ESCRITA": { curso: "COMUNICACIÓN VERBAL Y ESCRITA", bloqueSugerido: "Habilidades" },
  "COM VERBAL": { curso: "COMUNICACIÓN VERBAL Y ESCRITA", bloqueSugerido: "Habilidades" },
  "COMUNICACION VERBAL": { curso: "COMUNICACIÓN VERBAL Y ESCRITA", bloqueSugerido: "Habilidades" },
  "RAZONAMIENTO VERBAL": { curso: "RAZONAMIENTO VERBAL", bloqueSugerido: "Habilidades" },
  "RAZ VERBAL": { curso: "RAZONAMIENTO VERBAL", bloqueSugerido: "Habilidades" },
  "HABILIDAD VERBAL": { curso: "RAZONAMIENTO VERBAL", bloqueSugerido: "Habilidades" },
  "HAB VERBAL": { curso: "RAZONAMIENTO VERBAL", bloqueSugerido: "Habilidades" },
  "COMPRENSION VERBAL": { curso: "RAZONAMIENTO VERBAL", bloqueSugerido: "Habilidades" },
  "RV": { curso: "RAZONAMIENTO VERBAL", bloqueSugerido: "Habilidades" },
  "COMUNICACION DE VALORES": { curso: "COMUNICACIÓN DE VALORES", bloqueSugerido: "Actitudinal" },
  "COM VALORES": { curso: "COMUNICACIÓN DE VALORES", bloqueSugerido: "Actitudinal" },
  "CIVICA": { curso: "CÍVICA", bloqueSugerido: "Conocimientos" },
  "EDUCACION CIVICA": { curso: "CÍVICA", bloqueSugerido: "Conocimientos" },
  "ED CIVICA": { curso: "CÍVICA", bloqueSugerido: "Conocimientos" },
  "PSICOLOGIA": { curso: "PSICOLOGÍA", bloqueSugerido: "Conocimientos" },
  "PSIC": { curso: "PSICOLOGÍA", bloqueSugerido: "Conocimientos" },
  "FILOSOFIA": { curso: "FILOSOFÍA", bloqueSugerido: "Conocimientos" },
  "FIL": { curso: "FILOSOFÍA", bloqueSugerido: "Conocimientos" },
  "FISICA": { curso: "FÍSICA", bloqueSugerido: "Conocimientos" },
  "FIS": { curso: "FÍSICA", bloqueSugerido: "Conocimientos" },
  "QUIMICA": { curso: "QUÍMICA", bloqueSugerido: "Conocimientos" },
  "QUIM": { curso: "QUÍMICA", bloqueSugerido: "Conocimientos" },
  "BIOLOGIA": { curso: "BIOLOGÍA", bloqueSugerido: "Conocimientos" },
  "BIOL": { curso: "BIOLOGÍA", bloqueSugerido: "Conocimientos" },
  "LENGUAJE Y LITERATURA": { curso: "LENGUAJE Y LITERATURA", bloqueSugerido: "Conocimientos" },
  "LENG Y LIT": { curso: "LENGUAJE Y LITERATURA", bloqueSugerido: "Conocimientos" },
  "LENGUA Y LIT": { curso: "LENGUAJE Y LITERATURA", bloqueSugerido: "Conocimientos" },
  "LENGUA Y LITERATURA": { curso: "LENGUAJE Y LITERATURA", bloqueSugerido: "Conocimientos" },
  "LENGUAJE": { curso: "LENGUAJE", bloqueSugerido: "Conocimientos" },
  "LENG": { curso: "LENGUAJE", bloqueSugerido: "Conocimientos" },
  "LITERATURA": { curso: "LITERATURA", bloqueSugerido: "Conocimientos" },
  "LIT": { curso: "LITERATURA", bloqueSugerido: "Conocimientos" },
  "GEOGRAFIA Y ECONOMIA": { curso: "GEOGRAFÍA Y ECONOMÍA", bloqueSugerido: "Conocimientos" },
  "GEOG Y ECO": { curso: "GEOGRAFÍA Y ECONOMÍA", bloqueSugerido: "Conocimientos" },
  "GEOGRAFIA": { curso: "GEOGRAFÍA", bloqueSugerido: "Conocimientos" },
  "GEOG": { curso: "GEOGRAFÍA", bloqueSugerido: "Conocimientos" },
  "ECONOMIA": { curso: "ECONOMÍA", bloqueSugerido: "Conocimientos" },
  "ECON": { curso: "ECONOMÍA", bloqueSugerido: "Conocimientos" },
  "HISTORIA": { curso: "HISTORIA", bloqueSugerido: "Conocimientos" },
  "HIST": { curso: "HISTORIA", bloqueSugerido: "Conocimientos" },
  "HISTORIA DEL PERU": { curso: "HISTORIA DEL PERÚ", bloqueSugerido: "Conocimientos" },
  "HIST DEL PERU": { curso: "HISTORIA DEL PERÚ", bloqueSugerido: "Conocimientos" },
  "HP": { curso: "HISTORIA DEL PERÚ", bloqueSugerido: "Conocimientos" },
  "HISTORIA UNIVERSAL": { curso: "HISTORIA UNIVERSAL", bloqueSugerido: "Conocimientos" },
  "HIST UNIVERSAL": { curso: "HISTORIA UNIVERSAL", bloqueSugerido: "Conocimientos" },
  "HU": { curso: "HISTORIA UNIVERSAL", bloqueSugerido: "Conocimientos" },
  "ACTITUDINAL": { curso: "ACTITUDINAL", bloqueSugerido: "Actitudinal" },
  "INGLES": { curso: "INGLÉS", bloqueSugerido: "Conocimientos" },
};

function normalizeCourseAliasKey(raw: string): string {
  return stripDiacritics(raw)
    .toUpperCase()
    .replace(/[.\-–—=*•·.:()\[\]/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function resolveCourseAlias(rawCourse: string): CourseAliasEntry | null {
  const key = normalizeCourseAliasKey(rawCourse);
  if (!key) return null;
  if (ALIAS_CURSOS[key]) {
    return ALIAS_CURSOS[key];
  }
  for (const course of PREUNIVERSITARIO_CURSOS) {
    if (normalizeCourseAliasKey(course) === key) {
      return { curso: course, bloqueSugerido: "Conocimientos" };
    }
  }
  return null;
}

function stripDiacritics(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function detectCourseHeader(
  rawLine: string
): { type: "macro" | "specific"; name: string } | null {
  const cleaned = rawLine
    .replace(/^[\s\-–—=*•·.:()\[\]I|IVX0-9]+(?=[A-ZÁÉÍÓÚÑ])/i, "")
    .replace(/[\s\-–—=*•·.:()\[\]]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned || cleaned.length > 60) return null;

  // Debe estar mayormente en mayúsculas para considerarse encabezado de curso
  const letters = cleaned.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ]/g, "");
  if (letters.length < 2) return null;
  const upperLetters = cleaned.replace(/[^A-ZÁÉÍÓÚÑ]/g, "");
  if (upperLetters.length / letters.length < 0.8) return null;

  const resolvedAlias = resolveCourseAlias(cleaned);
  if (resolvedAlias) {
    return { type: "specific", name: resolvedAlias.curso };
  }

  const normalized = stripDiacritics(cleaned).toUpperCase();

  for (const macro of MACRO_COURSE_TITLES) {
    const normMacro = stripDiacritics(macro).toUpperCase();
    if (normalized === normMacro) {
      return { type: "macro", name: macro };
    }
  }

  return null;
}

const KNOWN_COURSE_PATTERNS: Array<{
  pattern: RegExp;
  type: "macro" | "specific";
  name: string;
}> = (() => {
  const entries: Array<{
    raw: string;
    type: "macro" | "specific";
    name: string;
  }> = [];

  for (const [aliasKey, entry] of Object.entries(ALIAS_CURSOS)) {
    if (aliasKey.length >= 4) {
      entries.push({ raw: aliasKey, type: "specific", name: entry.curso });
    }
  }
  for (const course of PREUNIVERSITARIO_CURSOS) {
    entries.push({
      raw: stripDiacritics(course).toUpperCase(),
      type: "specific",
      name: course,
    });
  }
  for (const macro of MACRO_COURSE_TITLES) {
    entries.push({
      raw: stripDiacritics(macro).toUpperCase(),
      type: "macro",
      name: macro,
    });
  }

  // Ordenar de más largo a más corto para evitar coincidencias parciales
  entries.sort((a, b) => b.raw.length - a.raw.length);

  const seen = new Set<string>();
  const compiled: Array<{
    pattern: RegExp;
    type: "macro" | "specific";
    name: string;
  }> = [];

  for (const item of entries) {
    if (seen.has(item.raw)) continue;
    seen.add(item.raw);
    const escapedWords = item.raw
      .split(/\s+/)
      .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("[\\s.\\-]+");
    const regex = new RegExp(
      `(?:^|\\s)(?:\\d{1,3}[\\s.\\-)]+|[IVX]{1,4}[\\s.\\-)]+)?(${escapedWords})[\\s.\\-:]*$`,
      "i"
    );
    compiled.push({ pattern: regex, type: item.type, name: item.name });
  }
  return compiled;
})();

function extractTrailingCourseHeader(text: string): {
  cleanText: string;
  courseHeader: { type: "macro" | "specific"; name: string } | null;
} {
  const trimmed = text.trim();
  if (!trimmed) return { cleanText: trimmed, courseHeader: null };

  const normalized = stripDiacritics(trimmed);
  for (const entry of KNOWN_COURSE_PATTERNS) {
    const match = normalized.match(entry.pattern);
    if (!match || match.index === undefined) continue;

    // Verificar que el texto coincidente en el original esté mayormente en mayúsculas
    const matchedSegment = trimmed.slice(match.index).trim();
    const matchedLetters = matchedSegment.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ]/g, "");
    const matchedUpper = matchedSegment.replace(/[^A-ZÁÉÍÓÚÑ]/g, "");
    if (
      matchedLetters.length >= 4 &&
      matchedUpper.length / matchedLetters.length >= 0.8
    ) {
      const cleanText = trimmed.slice(0, match.index).trim();
      return {
        cleanText,
        courseHeader: { type: entry.type, name: entry.name },
      };
    }
  }

  return { cleanText: trimmed, courseHeader: null };
}

function createEmptyAlternativas(): AlternativasPregunta {
  return {
    A: "",
    B: "",
    C: "",
    D: "",
    E: "",
  };
}

function generateTempId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

async function getPdfJs() {
  const pdfjs = await import("pdfjs-dist");
  if (typeof window !== "undefined") {
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  }
  return pdfjs;
}

function groupItemsIntoLines(items: PositionedTextItem[]): string[] {
  if (items.length === 0) return [];

  const sorted = [...items].sort((a, b) => {
    if (Math.abs(b.y - a.y) > 3.5) {
      return b.y - a.y;
    }
    return a.x - b.x;
  });

  const rows: PositionedTextItem[][] = [];
  for (const item of sorted) {
    const lastRow = rows[rows.length - 1];
    if (!lastRow) {
      rows.push([item]);
      continue;
    }
    const avgY =
      lastRow.reduce((sum, entry) => sum + entry.y, 0) / lastRow.length;
    if (Math.abs(item.y - avgY) <= 4.5) {
      lastRow.push(item);
    } else {
      rows.push([item]);
    }
  }

  return rows
    .map((row) => {
      row.sort((a, b) => a.x - b.x);
      let line = "";
      let prevEndX: number | null = null;
      for (const item of row) {
        const text = item.str;
        if (!text) continue;
        if (prevEndX !== null && item.x - prevEndX > 2.5 && !line.endsWith(" ") && !text.startsWith(" ")) {
          line += " ";
        }
        line += text;
        prevEndX = item.x + item.width;
      }
      return line.replace(/\s+/g, " ").trim();
    })
    .filter((line) => line.length > 0);
}

function extractLinesFromPageItems(
  items: PositionedTextItem[],
  pageWidth: number
): string[] {
  if (items.length === 0) return [];

  const midX = pageWidth / 2;
  const crossingItems = items.filter(
    (item) => item.x < midX - 24 && item.x + item.width > midX + 24
  );
  const leftItems = items.filter((item) => item.x + item.width <= midX + 12);
  const rightItems = items.filter((item) => item.x >= midX - 12);

  const looksLikeTwoColumns =
    leftItems.length >= 12 &&
    rightItems.length >= 12 &&
    crossingItems.length <= Math.max(3, Math.floor(items.length * 0.04));

  if (looksLikeTwoColumns) {
    return [
      ...groupItemsIntoLines(leftItems),
      ...groupItemsIntoLines(rightItems),
    ];
  }

  return groupItemsIntoLines(items);
}

async function extractPdfLinesByPage(file: File): Promise<{
  totalPages: number;
  lines: string[];
}> {
  const pdfjs = await getPdfJs();
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
  });
  const pdfDocument = await loadingTask.promise;
  const totalPages = pdfDocument.numPages;

  const allLines: string[] = [];

  try {
    for (let pageNumber = 1; pageNumber <= totalPages; pageNumber += 1) {
      const page = await pdfDocument.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1 });
      const textContent = await page.getTextContent();

      const positionedItems: PositionedTextItem[] = [];
      for (const rawItem of textContent.items) {
        if ("str" in rawItem && typeof rawItem.str === "string") {
          const trimmed = rawItem.str.trim();
          if (!trimmed) continue;
          const transform = Array.isArray(rawItem.transform)
            ? rawItem.transform
            : [1, 0, 0, 1, 0, 0];
          positionedItems.push({
            str: rawItem.str,
            x: Number(transform[4] ?? 0),
            y: Number(transform[5] ?? 0),
            width: typeof rawItem.width === "number" ? rawItem.width : 0,
          });
        }
      }

      const pageLines = extractLinesFromPageItems(positionedItems, viewport.width);
      allLines.push(...pageLines);
    }
  } finally {
    await pdfDocument.cleanup();
    await loadingTask.destroy();
  }

  return {
    totalPages,
    lines: allLines,
  };
}

function splitInlineAlternatives(line: string): Array<{
  key: ClaveAlternativa;
  text: string;
}> {
  const matches = Array.from(
    line.matchAll(/(?:^|\s)([A-E])[\.\)]\s+/g)
  );
  if (matches.length === 0) return [];

  const result: Array<{ key: ClaveAlternativa; text: string }> = [];
  for (let i = 0; i < matches.length; i += 1) {
    const current = matches[i];
    const key = current[1] as ClaveAlternativa;
    const contentStart = (current.index ?? 0) + current[0].length;
    const contentEnd =
      i + 1 < matches.length ? (matches[i + 1].index ?? line.length) : line.length;
    const text = line.slice(contentStart, contentEnd).trim();
    result.push({ key, text });
  }
  return result;
}

export function deriveOriginLabelFromFileName(fileName: string): string {
  const withoutExt = fileName.replace(/\.pdf$/i, "").trim();
  return withoutExt || "GENERAL";
}

function hasAnyAlternative(question: ParsedQuestionDraft): boolean {
  return CLAVE_KEYS.some(
    (key) => question.alternativas[key].trim().length > 0
  );
}

function hasUpcomingAlternativesBeforeNewQuestion(
  lines: string[],
  startIndex: number,
  initialSubNum: number,
  questionStartRegex: RegExp,
  altStartRegex: RegExp
): boolean {
  let expectedMax = initialSubNum;
  const limit = Math.min(lines.length, startIndex + 25);

  for (let j = startIndex + 1; j < limit; j += 1) {
    const nextLine = lines[j]?.trim();
    if (!nextLine) continue;

    if (altStartRegex.test(nextLine)) {
      return true;
    }

    const qMatch = nextLine.match(questionStartRegex);
    if (qMatch) {
      const nextNum = Number.parseInt(qMatch[1], 10);
      if (
        Number.isFinite(nextNum) &&
        nextNum > expectedMax &&
        nextNum <= expectedMax + 2 &&
        nextNum <= 20
      ) {
        expectedMax = nextNum;
        continue;
      }
      return false;
    }
  }

  return false;
}

export function parseQuestionsFromLines(
  lines: string[],
  origenProceso: string,
  defaultBloqueTempId = ""
): ParsedQuestionDraft[] {
  const questionStartRegex =
    /^(\d{1,3})(?:[\.\)\-]\s+|\.(?=[A-Za-zÁÉÍÓÚÑáéíóúñ¿¡]))(.*)$/;
  const altStartRegex = /^([A-E])[\.\)]\s+(.*)$/;

  const questions: ParsedQuestionDraft[] = [];
  let current: ParsedQuestionDraft | null = null;
  let activeAlt: ClaveAlternativa | null = null;
  let inSubList = false;
  let lastSubListNum = 0;
  let activeCourse: string | null = null;
  let pendingMacroCourse: string | null = null;

  const applyCourseHeader = (header: {
    type: "macro" | "specific";
    name: string;
  }) => {
    if (header.type === "macro") {
      pendingMacroCourse = header.name;
      activeCourse = header.name;
    } else {
      activeCourse = header.name;
      pendingMacroCourse = null;
    }
  };

  const pushCurrent = () => {
    if (!current) return;
    current.enunciado = current.enunciado.trim();
    for (const key of CLAVE_KEYS) {
      const { cleanText, courseHeader } = extractTrailingCourseHeader(
        current.alternativas[key]
      );
      current.alternativas[key] = cleanText.trim();
      if (courseHeader) {
        applyCourseHeader(courseHeader);
      }
    }
    if (
      current.enunciado.length > 0 ||
      CLAVE_KEYS.some((key) => current?.alternativas[key].length)
    ) {
      questions.push(current);
    }
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line) continue;

    if (!questionStartRegex.test(line) && !altStartRegex.test(line)) {
      const courseHeader = detectCourseHeader(line);
      if (courseHeader) {
        if (current && hasAnyAlternative(current)) {
          pushCurrent();
          current = null;
          activeAlt = null;
          inSubList = false;
          lastSubListNum = 0;
        }
        if (courseHeader.type === "macro") {
          pendingMacroCourse = courseHeader.name;
          activeCourse = courseHeader.name;
        } else {
          activeCourse = courseHeader.name;
          pendingMacroCourse = null;
        }
        continue;
      }
    }

    const qMatch = line.match(questionStartRegex);
    if (qMatch) {
      const parsedNumber = Number.parseInt(qMatch[1], 10);

      // No cortar una pregunta si aparecen sub-listas numeradas (1., 2., 3., 4.)
      // dentro del enunciado antes de las alternativas A) a E).
      if (current && !hasAnyAlternative(current) && Number.isFinite(parsedNumber)) {
        const continuesSubList =
          inSubList &&
          parsedNumber > lastSubListNum &&
          parsedNumber <= lastSubListNum + 2 &&
          parsedNumber <= 20;

        const startsSubList =
          !inSubList &&
          (parsedNumber === 1 ||
            (parsedNumber < current.numero_pregunta && parsedNumber <= 10)) &&
          hasUpcomingAlternativesBeforeNewQuestion(
            lines,
            i,
            parsedNumber,
            questionStartRegex,
            altStartRegex
          );

        if (continuesSubList || startsSubList) {
          inSubList = true;
          lastSubListNum = parsedNumber;
          current.enunciado = current.enunciado
            ? `${current.enunciado}\n${line}`
            : line;
          continue;
        }
      }

      pushCurrent();
      const detectedCourse = activeCourse ?? pendingMacroCourse;
      const baseAlts = createEmptyAlternativas();
      if (detectedCourse) {
        baseAlts._curso = detectedCourse;
      }
      current = {
        tempId: generateTempId("q"),
        numero_pregunta: Number.isFinite(parsedNumber)
          ? parsedNumber
          : questions.length + 1,
        origen_proceso: origenProceso,
        enunciado: qMatch[2].trim(),
        imagen_url: null,
        alternativas: baseAlts,
        clave_correcta: null,
        bloque_temp_id: defaultBloqueTempId,
      };
      activeAlt = null;
      inSubList = false;
      lastSubListNum = 0;
      continue;
    }

    if (!current) {
      continue;
    }

    const altMatch = line.match(altStartRegex);
    if (altMatch) {
      inSubList = false;
      lastSubListNum = 0;
      let detectedTrailingHeader: {
        type: "macro" | "specific";
        name: string;
      } | null = null;
      const inlineParts = splitInlineAlternatives(line);
      if (inlineParts.length > 1) {
        for (const part of inlineParts) {
          const { cleanText, courseHeader } = extractTrailingCourseHeader(
            part.text
          );
          if (courseHeader) {
            detectedTrailingHeader = courseHeader;
          }
          current.alternativas[part.key] = current.alternativas[part.key]
            ? `${current.alternativas[part.key]} ${cleanText}`.trim()
            : cleanText;
          activeAlt = part.key;
        }
      } else {
        const key = altMatch[1] as ClaveAlternativa;
        const { cleanText, courseHeader } = extractTrailingCourseHeader(
          altMatch[2].trim()
        );
        if (courseHeader) {
          detectedTrailingHeader = courseHeader;
        }
        current.alternativas[key] = current.alternativas[key]
          ? `${current.alternativas[key]} ${cleanText}`.trim()
          : cleanText;
        activeAlt = key;
      }

      if (detectedTrailingHeader) {
        pushCurrent();
        current = null;
        activeAlt = null;
        applyCourseHeader(detectedTrailingHeader);
      }
      continue;
    }

    if (activeAlt) {
      const { cleanText, courseHeader } = extractTrailingCourseHeader(line);
      if (cleanText) {
        current.alternativas[activeAlt] = current.alternativas[activeAlt]
          ? `${current.alternativas[activeAlt]} ${cleanText}`.trim()
          : cleanText;
      }
      if (courseHeader) {
        pushCurrent();
        current = null;
        activeAlt = null;
        applyCourseHeader(courseHeader);
      }
    } else {
      current.enunciado = current.enunciado
        ? `${current.enunciado}${inSubList ? "\n" : " "}${line}`
        : line;
    }
  }

  pushCurrent();
  questions.sort((a, b) => a.numero_pregunta - b.numero_pregunta);
  return questions;
}

export function parseQuestionsFromText(
  text: string,
  options?: { origenProceso?: string; defaultBloqueTempId?: string }
): ParsedQuestionDraft[] {
  const origenProceso = options?.origenProceso?.trim() || "TEXTO";
  const lines = text.split(/\r?\n/);
  return parseQuestionsFromLines(
    lines,
    origenProceso,
    options?.defaultBloqueTempId ?? ""
  );
}

export async function parseExamPdf(
  file: File,
  options?: { origenProceso?: string; defaultBloqueTempId?: string }
): Promise<ParsedExamPdfResult> {
  const origenProceso =
    options?.origenProceso?.trim() || deriveOriginLabelFromFileName(file.name);
  const { totalPages, lines } = await extractPdfLinesByPage(file);
  const questions = parseQuestionsFromLines(
    lines,
    origenProceso,
    options?.defaultBloqueTempId ?? ""
  );

  return {
    origenProceso,
    totalPages,
    questions,
    rawTextPreview: lines.slice(0, 60).join("\n"),
  };
}

function cleanDetectedCourseName(raw: string): string {
  return raw
    .replace(/^[\s.\-:)|/]+|[\s\-:|/(]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseAnswerKeyDetailed(text: string): ParsedAnswerKeyDetails {
  const claves: Record<number, ClaveAlternativa> = {};
  const cursos: Record<number, string> = {};
  const lines = text.split(/\r?\n/);

  // Reconoce tanto formatos directos ("1. A", "4:B", "2-c") como filas
  // tabulares con curso/materia entre el número y la clave ("1 algebra B",
  // "31 Log. Mat A", "81 Lengua y Lit E"), incluso si hay varias por línea.
  const entryRegex =
    /(?:^|[\s,;|(\[])(\d{1,3})[\s.\-:)|/]+(?:([A-Ea-e])|([^\d\r\n]*?[^\d\s][^\d\r\n]*?)[\s.\-:)|/(]+([A-E]))(?=(?:[.,;)\]|]*\s*$|(?:[.,;)\]|]*\s+(?:[-|]\s+)?|[,;|]\s*)\d{1,3}[\s.\-:)|/]))/g;

  for (const line of lines) {
    for (const match of line.matchAll(entryRegex)) {
      const questionNumber = Number.parseInt(match[1], 10);
      const rawLetter = match[2] ?? match[4];
      if (!rawLetter) continue;
      const letter = rawLetter.toUpperCase() as ClaveAlternativa;
      if (
        Number.isFinite(questionNumber) &&
        questionNumber >= 1 &&
        questionNumber <= 500 &&
        CLAVE_KEYS.includes(letter)
      ) {
        claves[questionNumber] = letter;
        if (match[3]) {
          const courseName = cleanDetectedCourseName(match[3]);
          if (courseName.length > 0) {
            cursos[questionNumber] = courseName;
          }
        }
      }
    }
  }

  return { claves, cursos };
}

export function parseAnswerKeyText(
  text: string
): Record<number, ClaveAlternativa> {
  return parseAnswerKeyDetailed(text).claves;
}

export async function parseAnswerKeyPdf(
  file: File
): Promise<ParsedAnswerKeyResult> {
  const { totalPages, lines } = await extractPdfLinesByPage(file);
  const joinedText = lines.join("\n");
  const { claves, cursos } = parseAnswerKeyDetailed(joinedText);

  return {
    totalPages,
    claves,
    cursos,
    totalDetected: Object.keys(claves).length,
  };
}
