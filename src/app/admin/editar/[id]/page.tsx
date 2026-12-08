"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import { SimulacroEditorForm } from "@/components/admin/SimulacroEditorForm";

function AdminEditarSimulacroContent() {
  const params = useParams<{ id: string }>();
  const simulacroId = typeof params?.id === "string" ? params.id : "";

  return <SimulacroEditorForm mode="edit" simulacroId={simulacroId} />;
}

export default function AdminEditarSimulacroPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[100dvh] items-center justify-center bg-slate-100 text-sm font-semibold text-slate-700">
          Cargando editor de simulacro...
        </div>
      }
    >
      <AdminEditarSimulacroContent />
    </Suspense>
  );
}
