import { Calendar, Folder, FolderPlus, Search, X } from "lucide-react";
import type { CarpetaSimulacro } from "@/types/database";

interface FolderFilterBarProps {
  carpetas: CarpetaSimulacro[];
  folderCounts: {
    counts: Map<string, number>;
    sinCarpeta: number;
  };
  simulacrosCount: number;
  selectedFolderFilter: string;
  onSelectFolder: (folderId: string) => void;
  onRequestDeleteFolder: (carpeta: CarpetaSimulacro) => void;
  onOpenCreateFolder: () => void;
  searchQuery: string;
  onChangeSearchQuery: (value: string) => void;
  selectedSalonFilter: string;
  onChangeSalonFilter: (value: string) => void;
  availableSalones: string[];
  selectedDateFilter: string;
  onChangeDateFilter: (value: string) => void;
  hasActiveFilters: boolean;
  filteredCount: number;
  onClearFilters: () => void;
}

export function FolderFilterBar({
  carpetas,
  folderCounts,
  simulacrosCount,
  selectedFolderFilter,
  onSelectFolder,
  onRequestDeleteFolder,
  onOpenCreateFolder,
  searchQuery,
  onChangeSearchQuery,
  selectedSalonFilter,
  onChangeSalonFilter,
  availableSalones,
  selectedDateFilter,
  onChangeDateFilter,
  hasActiveFilters,
  filteredCount,
  onClearFilters,
}: FolderFilterBarProps) {
  return (
    <section
      data-tour="folder-bar"
      aria-label="Carpetas de simulacros"
      className="animate-stagger-4 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onSelectFolder("all")}
          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-opacity ${
            selectedFolderFilter === "all"
              ? "border-brand bg-brand text-white"
              : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          }`}
        >
          <Folder className="h-3.5 w-3.5" />
          <span>Todas</span>
          <span className="rounded-full bg-black/10 px-1.5 py-0.5 font-mono text-[11px] dark:bg-white/10">
            {simulacrosCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectFolder("none")}
          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-opacity ${
            selectedFolderFilter === "none"
              ? "border-brand bg-brand text-white"
              : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          }`}
        >
          <span>Sin carpeta</span>
          <span className="rounded-full bg-black/10 px-1.5 py-0.5 font-mono text-[11px] dark:bg-white/10">
            {folderCounts.sinCarpeta}
          </span>
        </button>

        {carpetas.map((carpeta) => {
          const isActive = selectedFolderFilter === carpeta.id;
          const count = folderCounts.counts.get(carpeta.id) ?? 0;
          return (
            <div
              key={carpeta.id}
              className={`inline-flex min-h-[38px] items-center rounded-full border pl-3 pr-1.5 text-xs font-bold transition-opacity ${
                isActive
                  ? "border-brand bg-brand text-white"
                  : "border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectFolder(carpeta.id)}
                className="inline-flex items-center gap-1.5 py-1 pr-1.5"
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/50"
                  style={{ backgroundColor: carpeta.color || "#4338ca" }}
                />
                <span className="max-w-[140px] truncate">
                  {carpeta.nombre}
                </span>
                <span className="rounded-full bg-black/10 px-1.5 py-0.5 font-mono text-[11px] dark:bg-white/10">
                  {count}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onRequestDeleteFolder(carpeta)}
                title={`Eliminar carpeta ${carpeta.nombre}`}
                aria-label={`Eliminar carpeta ${carpeta.nombre}`}
                className={`ml-0.5 inline-flex h-6 w-6 items-center justify-center rounded-full transition-colors ${
                  isActive
                    ? "text-white/80 hover:bg-white/20 hover:text-white"
                    : "text-slate-400 hover:bg-red-100 hover:text-red-700 dark:hover:bg-red-950/60 dark:hover:text-red-300"
                }`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}

        <button
          type="button"
          onClick={onOpenCreateFolder}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-dashed border-brand-border bg-brand-soft px-3.5 text-xs font-bold text-brand-soft-text transition-opacity hover:opacity-85"
        >
          <FolderPlus className="h-3.5 w-3.5" />
          <span>+ Nueva Carpeta</span>
        </button>
      </div>

      {/* Indexador Instantáneo de Exámenes en memoria */}
      <div className="mt-3 grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-3 sm:grid-cols-12 dark:border-slate-800">
        <div className="relative sm:col-span-5">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onChangeSearchQuery(e.target.value)}
            placeholder="Buscar por título, carpeta o salón..."
            aria-label="Buscar simulacros"
            className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-slate-50 pr-3 pl-9 text-sm text-slate-900 focus:border-brand focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div className="sm:col-span-3">
          <select
            value={selectedSalonFilter}
            onChange={(e) => onChangeSalonFilter(e.target.value)}
            aria-label="Filtrar por salón"
            className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900 focus:border-brand focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="all">Todos los salones</option>
            {availableSalones.map((salonName) => (
              <option key={salonName} value={salonName}>
                {salonName}
              </option>
            ))}
          </select>
        </div>

        <div className="relative sm:col-span-2">
          <Calendar className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400 sm:hidden" />
          <input
            type="date"
            value={selectedDateFilter}
            onChange={(e) => onChangeDateFilter(e.target.value)}
            aria-label="Filtrar por fecha"
            className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900 focus:border-brand focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div className="flex items-center sm:col-span-2">
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={onClearFilters}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
              <span>Limpiar filtros</span>
            </button>
          ) : (
            <span className="w-full text-center font-mono text-xs text-slate-500 dark:text-slate-400">
              {filteredCount} {filteredCount === 1 ? "examen" : "exámenes"}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
