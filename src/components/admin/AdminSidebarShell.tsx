"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronLeft,
  Crown,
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
import { LogoutOverlay } from "@/components/shared/LogoutOverlay";
import { BeeMark } from "@/components/ui/BeeMark";
import { usePlatformConfig } from "@/components/shared/PlatformConfigProvider";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import {
  DemoSpotlightTour,
  DemoTopBadge,
  DemoWelcomeCard,
} from "@/components/admin/DemoSpotlightTour";
import {
  isDemoUser,
  isDemoWelcomeShown,
  markDemoWelcomeShown,
  resetDemoWelcomeShown,
  TOUR_EXPAND_SIDEBAR_EVENT,
} from "@/lib/demoMode";
import {
  resetLogoutTransitionState,
  setLogoutOverlayActive,
} from "@/lib/authTransition";
import {
  ensureTutorConfigRow,
  SUPPORT_WHATSAPP_URL,
} from "@/lib/platformConfig";
import { BRAND_STUDIOS } from "@/lib/brand";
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
  const [isDemo, setIsDemo] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [showFirstVisitIntro, setShowFirstVisitIntro] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const minimumIntroPending = useMinimumLoading(showFirstVisitIntro, 1400);

  // El estado del logout es estrictamente efímero: al montar el shell
  // (incluido /admin/login) se resetea y se purga cualquier resto almacenado.
  useEffect(() => {
    resetLogoutTransitionState();
  }, []);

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
        }, 1500);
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
        setIsDemo(isDemoUser(user));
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

  // Cierre de sesión a prueba de residuos: cualquier SIGNED_IN resetea
  // el overlay efímero (login tras logout, reingreso, multi-pestaña) y
  // prepara la bienvenida Demo para el nuevo inicio de sesión.
  useEffect(() => {
    try {
      const supabase = createClient();
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((event) => {
        if (event === "SIGNED_IN") {
          resetLogoutTransitionState();
          resetDemoWelcomeShown();
        }
        if (event === "SIGNED_OUT") {
          resetLogoutTransitionState();
          resetDemoWelcomeShown();
        }
      });
      return () => {
        subscription.unsubscribe();
      };
    } catch {
      // Cliente Supabase no disponible (SSR/hot-reload): el reset en
      // montaje y en el overlay sigue garantizando el estado limpio.
    }
  }, []);

  // Modo Demo: bienvenida con arranque automático del tour en CADA inicio
  // de sesión (sessionStorage, nunca localStorage permanente).
  useEffect(() => {
    if (!isDemo || isLoginRoute || welcomeOpen || tourOpen) return;
    if (isDemoWelcomeShown()) return;
    if (showInitialLoading) return;
    if (!pathname.startsWith("/admin")) return;
    const timer = window.setTimeout(() => {
      markDemoWelcomeShown();
      setWelcomeOpen(true);
    }, 800);
    return () => window.clearTimeout(timer);
  }, [
    isDemo,
    isLoginRoute,
    welcomeOpen,
    tourOpen,
    showInitialLoading,
    pathname,
  ]);

  // La bienvenida lanza automáticamente el Spotlight Walkthrough tras 1.5 s
  // (o de inmediato con "Comenzar Tour"; "Omitir" cancela el auto-arranque).
  useEffect(() => {
    if (!welcomeOpen) return;
    const timer = window.setTimeout(() => {
      setWelcomeOpen(false);
      setTourOpen(true);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [welcomeOpen]);

  // El tour puede necesitar expandir el menú lateral si está colapsado.
  useEffect(() => {
    const handler = () => {
      if (typeof window !== "undefined" && window.innerWidth < 1024) {
        setMobileOpen(true);
      } else {
        setCollapsed(false);
      }
    };
    window.addEventListener(TOUR_EXPAND_SIDEBAR_EVENT, handler);
    return () => {
      window.removeEventListener(TOUR_EXPAND_SIDEBAR_EVENT, handler);
    };
  }, []);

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

  function handleSignOut() {
    setLogoutOverlayActive(true);
    setIsLoggingOut(true);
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
      tourId: undefined as string | undefined,
    },
    {
      href: "/admin/crear",
      label: "Nuevo Simulacro",
      icon: PlusCircle,
      active: pathname === "/admin/crear",
      tourId: undefined,
    },
    {
      href: "/admin/alumnos",
      label: "Alumnos y Evolución",
      icon: Users,
      active: pathname === "/admin/alumnos" || pathname.startsWith("/admin/alumnos/"),
      tourId: undefined,
    },
    {
      href: "/admin/personalizacion",
      label: "Personalización",
      icon: Palette,
      active: pathname === "/admin/personalizacion",
      tourId: "sidebar-branding",
    },
    {
      href: "/admin/sugerencias",
      label: "Reportes y Mejoras",
      icon: MessageSquarePlus,
      active: pathname === "/admin/sugerencias",
      tourId: undefined,
    },
    ...(isSuperadmin
      ? [
          {
            href: "/superadmin",
            label: "Panel Superadmin",
            icon: Crown,
            active: pathname === "/superadmin",
            tourId: undefined,
          },
        ]
      : []),
  ];

  const renderSidebarContent = (
    isCollapsedDesktop: boolean,
    isDrawer = false
  ) => {
    const labelBase =
      "min-w-0 truncate whitespace-nowrap transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]";
    const labelState = isCollapsedDesktop
      ? "pointer-events-none w-0 -translate-x-2 opacity-0"
      : "w-auto translate-x-0 opacity-100";
    const labelClass = `${labelBase} ${labelState}`;
    const rowGap = isCollapsedDesktop ? "gap-0" : "gap-2.5";

    return (
      <div className="flex h-full flex-col justify-between">
        <div>
          {/* Cabecera de marca */}
          <div
            className={`flex items-center border-b border-slate-200 px-3 py-4 transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] dark:border-slate-800 ${
              isCollapsedDesktop ? "justify-center" : "justify-between gap-2"
            }`}
          >
            <Link
              href="/admin"
              title={BRAND_STUDIOS}
              className={`flex min-w-0 items-center transition-[gap] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${rowGap}`}
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-100 to-violet-100 ring-1 ring-amber-200/70 dark:from-amber-500/15 dark:to-violet-500/15 dark:ring-amber-500/20">
                <BeeMark className="h-7 w-7" />
              </div>
              <div className={`${labelClass}`}>
                <p className="text-sm leading-tight font-extrabold text-app-text">
                  {BRAND_STUDIOS}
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
            </Link>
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
                  data-tour={item.tourId}
                  className={`group relative flex min-h-[44px] items-center rounded-xl px-3 py-2 text-sm font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.98] ${
                    isCollapsedDesktop ? "justify-center gap-0" : "gap-3"
                  } ${
                    item.active
                      ? "bg-brand text-white"
                      : "text-slate-700 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0 transition-transform duration-150 group-hover:scale-105" />
                  <span className={labelClass}>{item.label}</span>
                  {isCollapsedDesktop ? (
                    <span
                      role="tooltip"
                      className="pointer-events-none absolute top-1/2 left-full z-50 ml-2 -translate-y-1/2 translate-x-1 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-white opacity-0 shadow-lg transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100 dark:bg-slate-700"
                    >
                      {item.label}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Pie del sidebar */}
        <div className="space-y-2 border-t border-slate-200 px-2.5 py-4 dark:border-slate-800">
          <button
            type="button"
            onClick={toggleCollapsed}
            title={isCollapsedDesktop ? "Expandir menú" : "Colapsar menú"}
            aria-label={isCollapsedDesktop ? "Expandir menú" : "Colapsar menú"}
            className={`hidden min-h-[44px] w-full items-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition-[background-color,transform] duration-150 hover:bg-slate-100 active:scale-[0.98] lg:flex dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 ${
              isCollapsedDesktop ? "justify-center gap-0" : "gap-2.5"
            }`}
          >
            <ChevronLeft
              className={`h-4 w-4 shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isCollapsedDesktop ? "rotate-180" : "rotate-0"
              }`}
            />
            <span className={labelClass}>
              {isCollapsedDesktop ? "Expandir menú" : "Colapsar menú"}
            </span>
          </button>

          <div
            className={`flex ${
              isCollapsedDesktop ? "justify-center" : "justify-stretch"
            }`}
          >
            <ThemeToggle
              compact={isCollapsedDesktop}
              alwaysShowLabel={isDrawer}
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
            className={`group relative flex min-h-[44px] items-center rounded-xl bg-emerald-600 px-3 py-2 text-sm font-bold text-white transition-[background-color,transform] duration-150 hover:bg-emerald-700 active:scale-[0.98] ${
              isCollapsedDesktop ? "justify-center gap-0" : "gap-2.5"
            }`}
          >
            <MessageCircle className="h-4 w-4 shrink-0" />
            <span className={labelClass}>Soporte WhatsApp</span>
            {isCollapsedDesktop ? (
              <span
                role="tooltip"
                className="pointer-events-none absolute top-1/2 left-full z-50 ml-2 -translate-y-1/2 translate-x-1 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-white opacity-0 shadow-lg transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100 dark:bg-slate-700"
              >
                Soporte WhatsApp
              </span>
            ) : null}
          </a>

          <button
            type="button"
            onClick={handleSignOut}
            title={isCollapsedDesktop ? "Cerrar sesión" : undefined}
            className={`group relative flex min-h-[44px] w-full items-center rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 transition-[background-color,transform] duration-150 hover:bg-slate-100 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 ${
              isCollapsedDesktop ? "justify-center gap-0" : "gap-2.5"
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span className={labelClass}>Cerrar sesión</span>
            {isCollapsedDesktop ? (
              <span
                role="tooltip"
                className="pointer-events-none absolute top-1/2 left-full z-50 ml-2 -translate-y-1/2 translate-x-1 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-white opacity-0 shadow-lg transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100 dark:bg-slate-700"
              >
                Cerrar sesión
              </span>
            ) : null}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-[100dvh] w-full bg-app-bg text-app-text">
      {/* Sidebar fijo en escritorio */}
      <aside
        className={`gpu-smooth hidden shrink-0 border-r border-slate-200 bg-app-surface transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:sticky lg:top-0 lg:block lg:h-[100dvh] dark:border-slate-800 ${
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
            {renderSidebarContent(false, true)}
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
            data-tour="mobile-menu-btn"
            className="inline-flex min-h-[42px] min-w-[42px] shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="min-w-0 truncate text-sm font-extrabold text-app-text">
            {BRAND_STUDIOS}
          </span>
          <ThemeToggle className="shrink-0" />
        </div>

        {/* Insignia Demo + Repetir Tour (barra superior del panel) */}
        {isDemo && !showInitialLoading ? (
          <div className="flex items-center justify-center border-b border-amber-200/70 bg-gradient-to-r from-amber-50/90 via-white to-violet-50/90 px-4 py-2 dark:border-amber-500/20 dark:via-slate-900 dark:from-amber-500/5 dark:to-violet-500/5">
            <DemoTopBadge onStartTour={() => setTourOpen(true)} />
          </div>
        ) : null}

        <div className="min-w-0 flex-1">{children}</div>
      </div>

      <DemoWelcomeCard
        open={welcomeOpen}
        onStart={() => {
          setWelcomeOpen(false);
          setTourOpen(true);
        }}
        onSkip={() => setWelcomeOpen(false)}
      />

      <DemoSpotlightTour
        key={tourOpen ? "tour-open" : "tour-closed"}
        open={tourOpen}
        onFinish={() => setTourOpen(false)}
      />

      <LogoutOverlay
        open={isLoggingOut}
        onFinished={() => {
          setIsLoggingOut(false);
          resetLogoutTransitionState();
          router.replace("/login");
          router.refresh();
        }}
      />
    </div>
  );
}
