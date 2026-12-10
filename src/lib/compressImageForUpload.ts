export type CompressImageOptions = {
  maxWidth?: number;
  maxBytes?: number;
  initialQuality?: number;
};

const DEFAULT_MAX_WIDTH = 1200;
const DEFAULT_MAX_BYTES = 300 * 1024;
const DEFAULT_QUALITY = 0.85;
const MIN_QUALITY = 0.4;
const SUPPORTED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
]);

function loadImageElement(source: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(source);
    const image = new window.Image();
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("No se pudo leer la imagen seleccionada."));
    };
    image.src = objectUrl;
  });
}

function detectOutputMime(): "image/webp" | "image/jpeg" {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const dataUrl = canvas.toDataURL("image/webp");
    return dataUrl.startsWith("data:image/webp")
      ? "image/webp"
      : "image/jpeg";
  } catch {
    return "image/jpeg";
  }
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("No se pudo comprimir la imagen."));
        }
      },
      mimeType,
      quality
    );
  });
}

function buildFileName(source: File | Blob, extension: string): string {
  const rawName =
    typeof File !== "undefined" && source instanceof File
      ? source.name
      : "pregunta";
  const baseName =
    rawName.replace(/\.[^.]+$/, "").trim().slice(0, 60) || "pregunta";
  return `${baseName}.${extension}`;
}

export async function compressImageForUpload(
  source: File | Blob,
  options: CompressImageOptions = {}
): Promise<File> {
  if (typeof document === "undefined") {
    throw new Error(
      "La compresión de imágenes solo está disponible en el navegador."
    );
  }

  const mimeType = (source.type || "").toLowerCase();
  if (!SUPPORTED_MIME_TYPES.has(mimeType)) {
    throw new Error("Formato no soportado. Usa PNG, JPG o WebP.");
  }

  const maxWidth = Math.max(320, options.maxWidth ?? DEFAULT_MAX_WIDTH);
  const maxBytes = Math.max(20 * 1024, options.maxBytes ?? DEFAULT_MAX_BYTES);
  const initialQuality = Math.min(
    1,
    Math.max(MIN_QUALITY, options.initialQuality ?? DEFAULT_QUALITY)
  );

  const image = await loadImageElement(source);
  const naturalWidth = image.naturalWidth || image.width;
  const naturalHeight = image.naturalHeight || image.height;

  if (!naturalWidth || !naturalHeight) {
    throw new Error("La imagen no tiene dimensiones válidas.");
  }

  const outputMime = detectOutputMime();
  const aspectRatio = naturalHeight / naturalWidth;

  let targetWidth = Math.min(naturalWidth, maxWidth);
  let compressedBlob: Blob | null = null;

  for (let resizeAttempt = 0; resizeAttempt < 5; resizeAttempt += 1) {
    const canvasWidth = Math.max(1, Math.round(targetWidth));
    const canvasHeight = Math.max(1, Math.round(canvasWidth * aspectRatio));

    const canvas = document.createElement("canvas");
    canvas.width = canvasWidth;
    canvas.height = canvasHeight;

    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("No se pudo preparar el lienzo de compresión.");
    }

    if (outputMime === "image/jpeg") {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvasWidth, canvasHeight);
    }

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, canvasWidth, canvasHeight);

    let quality = initialQuality;
    while (quality >= MIN_QUALITY - 0.001) {
      compressedBlob = await canvasToBlob(
        canvas,
        outputMime,
        Number(quality.toFixed(2))
      );
      if (compressedBlob.size <= maxBytes) break;
      quality -= 0.05;
    }

    if (compressedBlob && compressedBlob.size <= maxBytes) {
      break;
    }

    if (canvasWidth <= 320) {
      break;
    }

    targetWidth = Math.round(canvasWidth * 0.8);
  }

  if (!compressedBlob) {
    throw new Error("No se pudo comprimir la imagen.");
  }

  const extension = outputMime === "image/webp" ? "webp" : "jpg";

  return new File([compressedBlob], buildFileName(source, extension), {
    type: outputMime,
    lastModified: Date.now(),
  });
}
