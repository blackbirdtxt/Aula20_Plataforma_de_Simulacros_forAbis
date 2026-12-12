import type { BloqueDraft } from "@/components/admin/BlockScoreEditor";

export type EditableBloqueDraft = BloqueDraft & {
  persistedId?: string;
};
