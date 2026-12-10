"use client";
/* eslint-disable @next/next/no-img-element */

import { useState } from "react";
import { ImageOff, RefreshCw } from "lucide-react";

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackClassName?: string;
  fallbackText?: string;
}

export function ResilientImage({
  src,
  alt,
  className,
  fallbackClassName,
  fallbackText = "No se pudo cargar la imagen",
}: ResilientImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const hasFailed = failedSrc === src;

  if (hasFailed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-red-300 bg-red-50 p-3 text-center text-red-700 ${fallbackClassName ?? ""}`}
      >
        <ImageOff className="h-5 w-5 shrink-0" />
        <p className="text-xs font-semibold break-words">{fallbackText}</p>
        <button
          type="button"
          onClick={() => {
            setFailedSrc(null);
            setRetryNonce((value) => value + 1);
          }}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-red-300 bg-white px-2.5 text-xs font-semibold text-red-700 hover:bg-red-100"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Reintentar</span>
        </button>
      </div>
    );
  }

  const resolvedSrc =
    retryNonce > 0
      ? `${src}${src.includes("?") ? "&" : "?"}retry=${retryNonce}`
      : src;

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      className={className}
      loading="lazy"
      decoding="async"
      onError={() => setFailedSrc(src)}
    />
  );
}
