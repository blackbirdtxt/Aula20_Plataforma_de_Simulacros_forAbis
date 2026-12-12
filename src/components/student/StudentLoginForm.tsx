"use client";

import { FormEvent, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  Building2,
  CreditCard,
  ShieldAlert,
  User,
} from "lucide-react";
import { BeeMark } from "@/components/ui/BeeMark";
import { BRAND_EVAL } from "@/lib/brand";
import { createClient } from "@/lib/supabase/client";
import type { PadronHabilitado, Simulacro } from "@/types/database";

export type AuthenticatedStudent = {
  dni_codigo: string;
  nombre_completo: string;
  aula_turno: string;
};

interface StudentLoginFormProps {
  simulacro: Simulacro;
  onAuthenticated: (student: AuthenticatedStudent) => void;
}

export function StudentLoginForm({
  simulacro,
  onAuthenticated,
}: StudentLoginFormProps) {
  const [dniCodigo, setDniCodigo] = useState("");
  const [nombreCompleto, setNombreCompleto] = useState("");
  const [aulaTurno, setAulaTurno] = useState("");
  const [padronMatch, setPadronMatch] = useState<PadronHabilitado | null>(
    null
  );
  const [isChecking, setIsChecking] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function checkAlreadySubmitted(
    normalizedDni: string
  ): Promise<boolean> {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("entregas_alumnos")
      .select("id")
      .eq("simulacro_id", simulacro.id)
      .eq("dni_codigo", normalizedDni)
      .maybeSingle();

    if (error) {
      throw new Error(
        `No se pudo verificar tu registro previo: ${error.message}`
      );
    }

    return Boolean(data);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const normalizedDni = dniCodigo.trim().toUpperCase();
    if (!normalizedDni) {
      setErrorMessage("Ingresa tu DNI o código de alumno.");
      return;
    }

    setIsChecking(true);
    try {
      const supabase = createClient();

      const alreadySubmitted = await checkAlreadySubmitted(normalizedDni);
      if (alreadySubmitted) {
        setErrorMessage(
          "Ya registraste una entrega para este simulacro. No se permite un segundo intento."
        );
        return;
      }

      if (simulacro.restringir_padron) {
        const { data: padronRow, error: padronError } = await supabase
          .from("padron_habilitados")
          .select("*")
          .eq("simulacro_id", simulacro.id)
          .ilike("dni_codigo", normalizedDni)
          .maybeSingle();

        if (padronError) {
          setErrorMessage(
            `Error consultando el padrón habilitado: ${padronError.message}`
          );
          return;
        }

        if (!padronRow) {
          setPadronMatch(null);
          setErrorMessage(
            "Tu DNI o código no figura en el padrón habilitado para este simulacro. Comunícate con tu tutora."
          );
          return;
        }

        const resolvedName =
          padronRow.nombre_completo?.trim() || nombreCompleto.trim();
        const resolvedAula =
          padronRow.aula_turno?.trim() || aulaTurno.trim();

        if (!resolvedName || !resolvedAula) {
          setPadronMatch(padronRow);
          setNombreCompleto(resolvedName);
          setAulaTurno(resolvedAula);
          setErrorMessage(
            "DNI habilitado encontrado. Completa tu nombre y aula/turno para continuar."
          );
          return;
        }

        onAuthenticated({
          dni_codigo: padronRow.dni_codigo.trim().toUpperCase(),
          nombre_completo: resolvedName,
          aula_turno: resolvedAula,
        });
        return;
      }

      const trimmedName = nombreCompleto.trim();
      const trimmedAula = aulaTurno.trim();

      if (!trimmedName || !trimmedAula) {
        setErrorMessage(
          "Completa tus Nombres y Apellidos, DNI/Código y Aula/Turno."
        );
        return;
      }

      onAuthenticated({
        dni_codigo: normalizedDni,
        nombre_completo: trimmedName,
        aula_turno: trimmedAula,
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "No se pudo validar tu ingreso. Revisa tu conexión e intenta nuevamente.";
      setErrorMessage(msg);
    } finally {
      setIsChecking(false);
    }
  }

  const requiresExtraFields =
    !simulacro.restringir_padron || Boolean(padronMatch);

  return (
    <div className="flex flex-1 flex-col justify-center px-4 py-6">
      <div className="gpu-smooth animate-card-reveal rounded-2xl border border-slate-200 bg-app-surface p-5 shadow-sm">
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-100 to-violet-100 ring-1 ring-amber-200/70 dark:from-amber-500/15 dark:to-violet-500/15 dark:ring-amber-500/20">
            <BeeMark className="h-11 w-11" animatedWings />
          </div>
          <span className="inline-flex items-center rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand-soft-text">
            {BRAND_EVAL} · {simulacro.area || "GENERAL"}
          </span>
          <h1 className="mt-2 text-xl font-bold tracking-tight text-slate-900 break-words">
            {simulacro.titulo}
          </h1>
          <p className="mt-1 text-sm text-slate-600 break-words">
            {simulacro.restringir_padron
              ? "Ingresa tu DNI o código para validar tu habilitación en el padrón."
              : "Identifícate con tus datos completos antes de ingresar al simulacro."}
          </p>
        </div>

        {simulacro.restringir_padron ? (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <p className="break-words">
              Simulacro con padrón restringido. Solo pueden ingresar alumnos
              registrados previamente.
            </p>
          </div>
        ) : null}

        {padronMatch ? (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
            <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <p className="break-words">
              Habilitación confirmada para DNI/Código{" "}
              <strong>{padronMatch.dni_codigo}</strong>.
            </p>
          </div>
        ) : null}

        {errorMessage ? (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <p className="break-words">{errorMessage}</p>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          <div>
            <label
              htmlFor="student-dni"
              className="mb-1.5 block text-sm font-semibold text-slate-800"
            >
              DNI o Código de Alumno *
            </label>
            <div className="relative">
              <CreditCard className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                id="student-dni"
                type="text"
                inputMode="text"
                autoComplete="off"
                required
                value={dniCodigo}
                onChange={(event) => {
                  setDniCodigo(event.target.value);
                  if (padronMatch) setPadronMatch(null);
                }}
                placeholder="Ej. 72345678"
                disabled={isChecking}
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white pr-4 pl-11 text-base text-slate-900 placeholder:text-slate-400 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
              />
            </div>
          </div>

          {requiresExtraFields ? (
            <>
              <div>
                <label
                  htmlFor="student-name"
                  className="mb-1.5 block text-sm font-semibold text-slate-800"
                >
                  Nombres y Apellidos *
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400" />
                  <input
                    id="student-name"
                    type="text"
                    autoComplete="name"
                    required
                    value={nombreCompleto}
                    onChange={(event) => setNombreCompleto(event.target.value)}
                    placeholder="Ej. Ana Lucía Quispe Paredes"
                    disabled={isChecking}
                    className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white pr-4 pl-11 text-base text-slate-900 placeholder:text-slate-400 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="student-aula"
                  className="mb-1.5 block text-sm font-semibold text-slate-800"
                >
                  Aula / Turno *
                </label>
                <div className="relative">
                  <Building2 className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400" />
                  <input
                    id="student-aula"
                    type="text"
                    required
                    value={aulaTurno}
                    onChange={(event) => setAulaTurno(event.target.value)}
                    placeholder="Ej. Grupo A - Mañana"
                    disabled={isChecking}
                    className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white pr-4 pl-11 text-base text-slate-900 placeholder:text-slate-400 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
                  />
                </div>
              </div>
            </>
          ) : null}

          <button
            type="submit"
            disabled={isChecking}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-base font-bold text-white transition-[background-color,transform] duration-150 hover:bg-brand-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span>
              {isChecking ? "Validando acceso..." : "Continuar al Simulacro"}
            </span>
            <ArrowRight className="h-5 w-5" />
          </button>
        </form>
      </div>
    </div>
  );
}
