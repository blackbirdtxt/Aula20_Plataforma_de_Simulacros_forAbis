"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Dispatch, SetStateAction } from "react";
import type { EntregaAlumno, Simulacro } from "@/types/database";

export function useEntregasRealtime(
  simulacroId: string,
  setEntregas: Dispatch<SetStateAction<EntregaAlumno[]>>,
  setSimulacro: Dispatch<SetStateAction<Simulacro | null>>
) {
  useEffect(() => {
    if (!simulacroId) return;
    const supabase = createClient();

    const channel = supabase
      .channel(`admin-resultados-live-${simulacroId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "entregas_alumnos",
          filter: `simulacro_id=eq.${simulacroId}`,
        },
        (payload) => {
          const inserted = payload.new as EntregaAlumno;
          if (!inserted?.id) return;
          setEntregas((prev) => {
            if (prev.some((e) => e.id === inserted.id)) {
              return prev.map((e) => (e.id === inserted.id ? inserted : e));
            }
            return [inserted, ...prev];
          });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "entregas_alumnos",
          filter: `simulacro_id=eq.${simulacroId}`,
        },
        (payload) => {
          const updated = payload.new as EntregaAlumno;
          if (!updated?.id) return;
          setEntregas((prev) =>
            prev.map((e) => (e.id === updated.id ? updated : e))
          );
        }
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "entregas_alumnos",
          filter: `simulacro_id=eq.${simulacroId}`,
        },
        (payload) => {
          const deletedId = (payload.old as { id?: string } | null)?.id;
          if (!deletedId) return;
          setEntregas((prev) => prev.filter((e) => e.id !== deletedId));
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "simulacros",
          filter: `id=eq.${simulacroId}`,
        },
        (payload) => {
          const updatedSim = payload.new as Simulacro;
          if (updatedSim?.id) {
            setSimulacro(updatedSim);
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [simulacroId, setEntregas, setSimulacro]);
}
