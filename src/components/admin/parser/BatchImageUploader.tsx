"use client";

import { useRef } from "react";
import { Upload } from "lucide-react";
import type { BatchImageUploaderProps } from "@/components/admin/parser/parserTypes";

export function BatchImageUploader({ onUpload }: BatchImageUploaderProps) {
  const batchUploadRef = useRef<HTMLInputElement | null>(null);

  return (
    <>
      <button
        type="button"
        onClick={() => batchUploadRef.current?.click()}
        className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-brand-border bg-white px-3.5 text-xs font-semibold text-brand-soft-text hover:bg-brand-soft dark:bg-slate-800 dark:hover:bg-slate-700"
      >
        <Upload className="h-4 w-4" />
        <span>Subir imágenes en lote</span>
      </button>

      <input
        ref={batchUploadRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        className="hidden"
        onChange={(event) => {
          if (event.target.files?.length) {
            void onUpload(Array.from(event.target.files));
          }
          event.target.value = "";
        }}
      />
    </>
  );
}
