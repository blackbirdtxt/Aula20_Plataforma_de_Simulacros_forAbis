import {
  BookOpen,
  ChevronDown,
  Grid2X2,
  LayoutGrid,
} from "lucide-react";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import type { Bloque } from "@/types/database";
import { ExamCountdownTimer } from "./ExamCountdownTimer";
import type { ExamViewTab } from "./examShared";

type ExamTopBarProps = {
  effectiveEndMs: number;
  isExamFinished: boolean;
  onTimeExpired: () => void;
  sortedBlocks: Bloque[];
  activeBlockId: string;
  blockStatsById: Map<string, { answered: number; total: number }>;
  currentBlockName: string;
  activeBlockStats: { answered: number; total: number };
  isBlockMenuOpen: boolean;
  onToggleBlockMenu: () => void;
  onJumpToBlock: (bloqueId: string) => void;
  activeView: ExamViewTab;
  onChangeView: (view: ExamViewTab) => void;
  preguntasCount: number;
  blancosCount: number;
};

export function ExamTopBar({
  effectiveEndMs,
  isExamFinished,
  onTimeExpired,
  sortedBlocks,
  activeBlockId,
  blockStatsById,
  currentBlockName,
  activeBlockStats,
  isBlockMenuOpen,
  onToggleBlockMenu,
  onJumpToBlock,
  activeView,
  onChangeView,
  preguntasCount,
  blancosCount,
}: ExamTopBarProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto w-full max-w-5xl px-3 py-2 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Izquierda: Reloj + Selector Retráctil de Curso/Bloque */}
          <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
            <ExamCountdownTimer
              endMs={effectiveEndMs}
              isExamFinished={isExamFinished}
              onTimeExpired={onTimeExpired}
            />

            {sortedBlocks.length > 0 ? (
              <div className="relative min-w-0 flex-1 sm:max-w-xs">
                <button
                  type="button"
                  onClick={onToggleBlockMenu}
                  aria-expanded={isBlockMenuOpen}
                  className="flex min-h-[40px] w-full items-center justify-between gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-1 text-left text-xs font-bold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <span className="truncate">
                    {currentBlockName} ({activeBlockStats.answered}/
                    {activeBlockStats.total})
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 transition-transform ${
                      isBlockMenuOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {isBlockMenuOpen ? (
                  <div className="absolute top-full left-0 z-30 mt-1.5 max-h-72 w-64 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg sm:w-72 dark:border-slate-700 dark:bg-slate-900">
                    {sortedBlocks.map((bloque) => {
                      const isSelected = bloque.id === activeBlockId;
                      const stats = blockStatsById.get(bloque.id) ?? {
                        answered: 0,
                        total: 0,
                      };
                      return (
                        <button
                          key={bloque.id}
                          type="button"
                          onClick={() => onJumpToBlock(bloque.id)}
                          className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-bold transition-colors ${
                            isSelected
                              ? "bg-brand text-white"
                              : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                          }`}
                        >
                          <span className="truncate">{bloque.nombre}</span>
                          <span
                            className={`shrink-0 font-mono text-[11px] ${
                              isSelected ? "text-white/90" : "text-slate-500"
                            }`}
                          >
                            {stats.answered}/{stats.total}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* Derecha: Pestañas Preguntas | Cartilla | Mapa + Tema */}
          <div className="flex items-center gap-1.5">
            <div
              role="tablist"
              aria-label="Vistas del examen"
              className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeView === "preguntas"}
                onClick={() => onChangeView("preguntas")}
                className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-bold transition-opacity ${
                  activeView === "preguntas"
                    ? "bg-brand text-white"
                    : "text-slate-700 hover:opacity-80 dark:text-slate-200"
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Preguntas</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeView === "cartilla"}
                onClick={() => onChangeView("cartilla")}
                className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-bold transition-opacity ${
                  activeView === "cartilla"
                    ? "bg-brand text-white"
                    : "text-slate-700 hover:opacity-80 dark:text-slate-200"
                }`}
              >
                <Grid2X2 className="h-3.5 w-3.5" />
                <span>Cartilla</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeView === "mapa"}
                onClick={() => onChangeView("mapa")}
                className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-bold transition-opacity ${
                  activeView === "mapa"
                    ? "bg-brand text-white"
                    : "text-slate-700 hover:opacity-80 dark:text-slate-200"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span className="whitespace-nowrap">
                  Mapa
                  <span className="hidden min-[420px]:inline">
                    {" "}
                    ({preguntasCount - blancosCount}/{preguntasCount})
                  </span>
                </span>
              </button>
            </div>

            <ThemeToggle className="min-h-[40px] px-2.5" />
          </div>
        </div>
      </div>
    </header>
  );
}
