import { CalendarClock } from "lucide-react";
import type {
  CarpetaSimulacro,
  ModalidadSimulacro,
} from "@/types/database";

type SimulacroGeneralDataSectionProps = {
  titulo: string;
  onTituloChange: (value: string) => void;
  slug: string;
  onSlugChange: (value: string) => void;
  area: string;
  onAreaChange: (value: string) => void;
  fechaInicioLocal: string;
  onFechaInicioChange: (value: string) => void;
  duracionMinutos: string;
  onDuracionChange: (value: string) => void;
  carpetaId: string;
  onCarpetaChange: (value: string) => void;
  carpetas: CarpetaSimulacro[];
  salon: string;
  onSalonChange: (value: string) => void;
  modalidad: ModalidadSimulacro;
  onModalidadChange: (value: ModalidadSimulacro) => void;
  restringirPadron: boolean;
  onRestringirPadronChange: (value: boolean) => void;
  mostrarResultadosAlumno: boolean;
  onMostrarResultadosAlumnoChange: (value: boolean) => void;
};

export function SimulacroGeneralDataSection({
  titulo,
  onTituloChange,
  slug,
  onSlugChange,
  area,
  onAreaChange,
  fechaInicioLocal,
  onFechaInicioChange,
  duracionMinutos,
  onDuracionChange,
  carpetaId,
  onCarpetaChange,
  carpetas,
  salon,
  onSalonChange,
  modalidad,
  onModalidadChange,
  restringirPadron,
  onRestringirPadronChange,
  mostrarResultadosAlumno,
  onMostrarResultadosAlumnoChange,
}: SimulacroGeneralDataSectionProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-app-surface p-5 shadow-sm sm:p-6">
      <h2 className="flex items-center gap-2 text-lg font-bold text-app-text">
        <CalendarClock className="h-5 w-5 text-brand" />
        <span>Datos Generales y Programación</span>
      </h2>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label
            htmlFor="sim-titulo"
            className="mb-1 block text-sm font-semibold text-slate-800"
          >
            Título del Simulacro *
          </label>
          <input
            id="sim-titulo"
            type="text"
            required
            value={titulo}
            onChange={(event) => onTituloChange(event.target.value)}
            placeholder="Ej. Simulacro General Área A — Semana 6"
            className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="sim-slug"
            className="mb-1 block text-sm font-semibold text-slate-800"
          >
            Enlace público (slug) *
          </label>
          <div className="flex items-center overflow-hidden rounded-xl border border-slate-300 bg-slate-50 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20">
            <span className="px-3 text-xs font-medium text-slate-500">
              /simulacro/
            </span>
            <input
              id="sim-slug"
              type="text"
              required
              value={slug}
              onChange={(event) => onSlugChange(event.target.value)}
              placeholder="simulacro-semana-6"
              className="min-h-[48px] w-full bg-white px-3 font-mono text-sm text-slate-900 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="sim-area"
            className="mb-1 block text-sm font-semibold text-slate-800"
          >
            Área / Proceso
          </label>
          <input
            id="sim-area"
            type="text"
            list="simulacro-areas"
            value={area}
            onChange={(event) => onAreaChange(event.target.value)}
            placeholder="GENERAL"
            className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
          />
          <datalist id="simulacro-areas">
            <option value="GENERAL" />
            <option value="UNAC — Multi-Bloque (Bloques I, II y III)" />
            <option value="UNMSM — Ordinario" />
            <option value="Área A — Ciencias de la Salud" />
            <option value="Área B — Ciencias Básicas" />
            <option value="Área C — Ingenierías" />
            <option value="Área D — Ciencias Económicas y de la Gestión" />
            <option value="Área E — Humanidades y Ciencias Jurídicas" />
            <option value="CEPREUNMSM" />
          </datalist>
        </div>

        <div>
          <label
            htmlFor="sim-inicio"
            className="mb-1 block text-sm font-semibold text-slate-800"
          >
            Fecha y hora de inicio *
          </label>
          <input
            id="sim-inicio"
            type="datetime-local"
            required
            value={fechaInicioLocal}
            onChange={(event) => onFechaInicioChange(event.target.value)}
            className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="sim-duracion"
            className="mb-1 block text-sm font-semibold text-slate-800"
          >
            Duración total (minutos) *
          </label>
          <input
            id="sim-duracion"
            type="number"
            min={1}
            required
            value={duracionMinutos}
            onChange={(event) => onDuracionChange(event.target.value)}
            className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="sim-carpeta"
            className="mb-1 block text-sm font-semibold text-slate-800"
          >
            Carpeta / Ciclo (Opcional)
          </label>
          <select
            id="sim-carpeta"
            value={carpetaId}
            onChange={(event) => onCarpetaChange(event.target.value)}
            className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
          >
            <option value="">Sin carpeta</option>
            {carpetas.map((carpeta) => (
              <option key={carpeta.id} value={carpeta.id}>
                {carpeta.nombre}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="sim-salon"
            className="mb-1 block text-sm font-semibold text-slate-800"
          >
            Salón / Aula (Opcional)
          </label>
          <input
            id="sim-salon"
            type="text"
            value={salon}
            onChange={(event) => onSalonChange(event.target.value)}
            placeholder="Ej. Salón A, Turno Mañana"
            className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2">
          <span className="mb-2 block text-sm font-semibold text-slate-800">
            Modalidad de Aplicación
          </span>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label
              className={`flex min-h-[48px] cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                modalidad === "presencial"
                  ? "border-brand bg-brand-soft/60 ring-1 ring-brand"
                  : "border-slate-200 bg-slate-50 hover:bg-slate-100"
              }`}
            >
              <input
                type="radio"
                name="sim-modalidad"
                value="presencial"
                checked={modalidad === "presencial"}
                onChange={() => onModalidadChange("presencial")}
                className="mt-1 h-4 w-4 accent-brand"
              />
              <div>
                <span className="block text-sm font-bold text-slate-900">
                  Presencial (Horario Estricto)
                </span>
                <span className="text-xs text-slate-600 break-words">
                  Todos comparten la misma ventana global (fecha de inicio +
                  duración).
                </span>
              </div>
            </label>

            <label
              className={`flex min-h-[48px] cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                modalidad === "virtual"
                  ? "border-brand bg-brand-soft/60 ring-1 ring-brand"
                  : "border-slate-200 bg-slate-50 hover:bg-slate-100"
              }`}
            >
              <input
                type="radio"
                name="sim-modalidad"
                value="virtual"
                checked={modalidad === "virtual"}
                onChange={() => onModalidadChange("virtual")}
                className="mt-1 h-4 w-4 accent-brand"
              />
              <div>
                <span className="block text-sm font-bold text-slate-900">
                  Virtual (Flexible al Ingresar)
                </span>
                <span className="text-xs text-slate-600 break-words">
                  Habilitado desde la hora de inicio; cada alumno recibe sus
                  minutos completos al entrar.
                </span>
              </div>
            </label>
          </div>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex min-h-[48px] cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 hover:bg-slate-100">
          <input
            type="checkbox"
            checked={restringirPadron}
            onChange={(event) =>
              onRestringirPadronChange(event.target.checked)
            }
            className="mt-1 h-4 w-4 accent-brand"
          />
          <div>
            <span className="block text-sm font-semibold text-slate-900">
              Restringir acceso por padrón de DNI/Código
            </span>
            <span className="text-xs text-slate-600 break-words">
              Solo ingresan alumnos previamente cargados en el padrón.
            </span>
          </div>
        </label>

        <label className="flex min-h-[48px] cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 hover:bg-slate-100">
          <input
            type="checkbox"
            checked={mostrarResultadosAlumno}
            onChange={(event) =>
              onMostrarResultadosAlumnoChange(event.target.checked)
            }
            className="mt-1 h-4 w-4 accent-brand"
          />
          <div>
            <span className="block text-sm font-semibold text-slate-900">
              Mostrar puntaje al alumno al finalizar
            </span>
            <span className="text-xs text-slate-600 break-words">
              Si está desactivado, oculta claves y notas para evitar
              filtraciones.
            </span>
          </div>
        </label>
      </div>
    </section>
  );
}
