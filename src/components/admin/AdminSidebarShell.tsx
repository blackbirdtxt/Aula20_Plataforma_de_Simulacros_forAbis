"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Crown,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  MessageSquarePlus,
  Palette,
  PlusCircle,
  Users,
  X,
} from "lucide-react";
import {
  LoadingExperience,
  useMinimumLoading,
} from "@/components/shared/LoadingExperience";
import { usePlatformConfig } from "@/components/shared/PlatformConfigProvider";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import {
  ensureTutorConfigRow,
  SUPPORT_WHATSAPP_URL,
} from "@/lib/platformConfig";
import { createClient } from "@/lib/supabase/client";

const SIDEBAR_STORAGE_KEY = "admin_sidebar_collapsed";
const ADMIN_INTRO_SESSION_KEY = "aula20_admin_intro_seen";

export function AdminSidebarShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { config, refreshConfig } = usePlatformConfig();

  const isLoginRoute =
    pathname === "/admin/login" || pathname.startsWith("/admin/login/");

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [showFirstVisitIntro, setShowFirstVisitIntro] = useState(false);

  const minimumIntroPending = useMinimumLoading(showFirstVisitIntro, 850);

  useEffect(() => {
    if (isLoginRoute) return;
    try {
      const alreadySeen =
        window.sessionStorage.getItem(ADMIN_INTRO_SESSION_KEY) === "1";
      if (!alreadySeen) {
        window.sessionStorage.setItem(ADMIN_INTRO_SESSION_KEY, "1");
        const startTimer = window.setTimeout(() => {
          setShowFirstVisitIntro(true);
        }, 0);
        const endTimer = window.setTimeout(() => {
          setShowFirstVisitIntro(false);
        }, 850);
        return () => {
          window.clearTimeout(startTimer);
          window.clearTimeout(endTimer);
        };
      }
    } catch {
      // Ignore storage errors
    }
  }, [isLoginRoute]);

  const showInitialLoading = showFirstVisitIntro && minimumIntroPending;

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (saved === "true") {
        const t = window.setTimeout(() => setCollapsed(true), 0);
        return () => window.clearTimeout(t);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (isLoginRoute) return;

    let cancelled = false;
    async function initAuthAndConfig() {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (cancelled) return;
        setUserEmail(user?.email ?? null);
        if (user?.id) {
          await ensureTutorConfigRow({ id: user.id, email: user.email });
          await refreshConfig(user.id);
        }
      } catch {
        // Ignore auth init errors; middleware/pages handle redirects
      }
    }
    void initAuthAndConfig();
    return () => {
      cancelled = true;
    };
  }, [isLoginRoute, refreshConfig]);

  useEffect(() => {
    const t = window.setTimeout(() => setMobileOpen(false), 0);
    return () => window.clearTimeout(t);
  }, [pathname]);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  async function handleSignOut() {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } finally {
      router.replace("/admin/login");
      router.refresh();
    }
  }

  if (isLoginRoute) {
    return <>{children}</>;
  }

  if (showInitialLoading) {
    return <LoadingExperience fullScreen />;
  }

  const superadminEmail =
    process.env.NEXT_PUBLIC_SUPERADMIN_EMAIL?.trim().toLowerCase() ?? "";
  const isSuperadmin = Boolean(
    superadminEmail && userEmail && userEmail.toLowerCase() === superadminEmail
  );

  const navItems = [
    {
      href: "/admin",
      label: "Mis Simulacros",
      icon: LayoutDashboard,
      active: pathname === "/admin" || pathname.startsWith("/admin/resultados") || pathname.startsWith("/admin/editar"),
    },
    {
      href: "/admin/crear",
      label: "Nuevo Simulacro",
      icon: PlusCircle,
      active: pathname === "/admin/crear",
    },
    {
      href: "/admin/alumnos",
      label: "Alumnos y Evolución",
      icon: Users,
      active: pathname === "/admin/alumnos" || pathname.startsWith("/admin/alumnos/"),
    },
    {
      href: "/admin/personalizacion",
      label: "Personalización",
      icon: Palette,
      active: pathname === "/admin/personalizacion",
    },
    {
      href: "/admin/sugerencias",
      label: "Reportes y Mejoras",
      icon: MessageSquarePlus,
      active: pathname === "/admin/sugerencias",
    },
    ...(isSuperadmin
      ? [
          {
            href: "/superadmin",
            label: "Panel Superadmin",
            icon: Crown,
            active: pathname === "/superadmin",
          },
        ]
      : []),
  ];

  const renderSidebarContent = (isCollapsedDesktop: boolean) => (
    <div className="flex h-full flex-col justify-between">
      <div>
        {/* Cabecera de marca */}
        <div
          className={`flex items-center border-b border-slate-200 px-3 py-4 dark:border-slate-800 ${
            isCollapsedDesktop ? "justify-center" : "justify-between gap-2"
          }`}
        >
          <Link
            href="/admin"
            title={config.nombre_marca}
            className="flex min-w-0 items-center gap-2.5"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand text-white shadow-xs">
              <GraduationCap className="h-5 w-5" />
            </div>
            {!isCollapsedDesktop ? (
              <div className="min-w-0">
                <p className="line-clamp-2 text-sm leading-tight font-extrabold text-app-text break-words">
                  {config.nombre_marca}
                </p>
                <span
                  className={`mt-0.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    config.plan === "pro"
                      ? "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200"
                      : "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
                  }`}
                >
                  <Crown className="h-2.5 w-2.5" />
                  {config.plan === "pro" ? "Plan Pro" : "Plan Básico"}
                </span>
              </div>
            ) : null}
          </Link>

          <button
            type="button"
            onClick={toggleCollapsed}
            title={isCollapsedDesktop ? "Expandir menú" : "Colapsar menú"}
            aria-label={isCollapsedDesktop ? "Expandir menú" : "Colapsar menú"}
            className="hidden min-h-[42px] min-w-[42px] shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-opacity hover:opacity-80 lg:inline-flex dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {isCollapsedDesktop ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Navegación principal */}
        <nav className="space-y-1.5 px-2.5 py-4" aria-label="Menú lateral">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                title={isCollapsedDesktop ? item.label : undefined}
                className={`group flex min-h-[44px] items-center rounded-xl px-3 py-2 text-sm font-semibold transition-opacity ${
                  isCollapsedDesktop ? "justify-center" : "gap-3"
                } ${
                  item.active
                    ? "bg-brand text-white"
                    : "text-slate-700 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                }`}
              >
                <Icon className="h-5 w-5 shrink-0 transition-transform duration-150 group-hover:scale-105" />
                {!isCollapsedDesktop ? (
                  <span className="truncate">{item.label}</span>
                ) : null}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Pie del sidebar */}
      <div className="space-y-2 border-t border-slate-200 px-2.5 py-4 dark:border-slate-800">
        <div
          className={`flex ${
            isCollapsedDesktop ? "justify-center" : "justify-stretch"
          }`}
        >
          <ThemeToggle
            compact={isCollapsedDesktop}
            className={
              isCollapsedDesktop
                ? "w-11 px-0"
                : "w-full justify-start px-3"
            }
          />
        </div>

        <a
          href={SUPPORT_WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
          title={isCollapsedDesktop ? "Soporte WhatsApp" : undefined}
          className={`flex min-h-[44px] items-center rounded-xl bg-emerald-600 px-3 py-2 text-sm font-bold text-white transition-colors hover:bg-emerald-700 ${
            isCollapsedDesktop ? "justify-center" : "gap-2.5"
          }`}
        >
          <MessageCircle className="h-4 w-4 shrink-0" />
          {!isCollapsedDesktop ? (
            <span className="truncate">Soporte WhatsApp</span>
          ) : null}
        </a>

        <button
          type="button"
          onClick={() => void handleSignOut()}
          title={isCollapsedDesktop ? "Cerrar sesión" : undefined}
          className={`flex min-h-[44px] w-full items-center rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 ${
            isCollapsedDesktop ? "justify-center" : "gap-2.5"
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!isCollapsedDesktop ? (
            <span className="truncate">Cerrar sesión</span>
          ) : null}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-[100dvh] w-full bg-app-bg text-app-text">
      {/* Sidebar fijo en escritorio */}
      <aside
        className={`hidden shrink-0 border-r border-slate-200 bg-app-surface transition-[width] duration-200 lg:sticky lg:top-0 lg:block lg:h-[100dvh] dark:border-slate-800 ${
          collapsed ? "w-[76px]" : "w-64"
        }`}
      >
        {renderSidebarContent(collapsed)}
      </aside>

      {/* Drawer móvil */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-slate-200 bg-app-surface shadow-sm dark:border-slate-800">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Cerrar menú"
              className="absolute top-3 right-3 inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
            {renderSidebarContent(false)}
          </aside>
        </div>
      ) : null}

      {/* Área principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Barra superior móvil */}
        <div className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-app-surface px-4 py-2.5 lg:hidden dark:border-slate-800">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Abrir menú"
            className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="truncate text-sm font-extrabold text-app-text">
            {config.nombre_marca}
          </span>
          <ThemeToggle className="min-h-[40px] px-2.5" />
        </div>

        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
