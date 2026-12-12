import type { ChangeEvent, ClipboardEvent } from "react";
import type { BloqueDraft } from "@/components/admin/BlockScoreEditor";
import type { ParsedQuestionDraft } from "@/lib/pdfParser";
import type { ClaveAlternativa } from "@/types/database";

export const CLAVE_OPTIONS: ClaveAlternativa[] = ["A", "B", "C", "D", "E"];

export interface QuestionEditorCardProps {
  question: ParsedQuestionDraft;
  index: number;
  isFirst: boolean;
  isLast: boolean;
  isExpanded: boolean;
  bloques: BloqueDraft[];
  defaultBlockId: string;
  isUploadingImage: boolean;
  imagePreviewUrl: string | null;
  imageError: string | null;
  onToggleExpand: (tempId: string) => void;
  onUpdateQuestion: (tempId: string, patch: Partial<ParsedQuestionDraft>) => void;
  onRemoveImage: (tempId: string) => void;
  onUpdateAlternative: (
    tempId: string,
    clave: ClaveAlternativa,
    value: string
  ) => void;
  onToggleActitudinal: (tempId: string, enabled: boolean) => void;
  onUpdateActitudinalScore: (
    tempId: string,
    clave: ClaveAlternativa,
    score: number
  ) => void;
  onMoveQuestion: (tempId: string, direction: -1 | 1) => void;
  onDeleteQuestion: (tempId: string) => void;
  onImagePaste: (tempId: string, event: ClipboardEvent<HTMLElement>) => void;
  onImageInputChange: (
    tempId: string,
    event: ChangeEvent<HTMLInputElement>
  ) => void;
}

export interface CropSelection {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PdfCropModalProps {
  file: File;
  questions: ParsedQuestionDraft[];
  onAssignImage: (tempId: string, source: File | Blob) => void;
  onClose: () => void;
}

export interface BatchImageUploaderProps {
  onUpload: (files: File[]) => void | Promise<void>;
}
