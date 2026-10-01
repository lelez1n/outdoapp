import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useLocation,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import {
  DEFAULT_ACCENT,
  applyAppearance,
  applyFontScale,
  getStoredAppearance,
  type AppearanceMode,
} from "../lib/appearance";
import { BottomNav } from "../components/BottomNav";
import { enforceOfficialDomain } from "../lib/domain-guard";
import { getAccessState, useAccessState } from "../lib/access-guard";
import { supabase } from "../lib/supabase";
import { setStoredSessionUserId, useStored } from "../lib/store";

const CHECKOUTS = [
  { id: "CA05E47C4", entitlement: "finance_ai" as const, pendingKey: "outdo-finance-checkout-pending" },
  { id: "C5BC54C29", entitlement: "challenge" as const, pendingKey: "outdo-challenge-checkout-pending" },
] as const;

function setBootShield(visible: boolean) {
  if (typeof document === "undefined") return;
  const shield = document.getElementById("outdo-access-shield");
  if (!shield) return;
  shield.style.opacity = visible ? "1" : "0";
  shield.style.visibility = visible ? "visible" : "hidden";
  shield.style.pointerEvents = visible ? "auto" : "none";
}

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Página não encontrada</h2>
        <p className="mt-2 text-sm text-muted-foreground">Essa página não existe ou foi movida.</p>
        <div className="mt-6">
          <Link to="/" className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
            Voltar ao início
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();

  useEffect(() => {
    setBootShield(false);
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="card-surface w-full max-w-md p-5 text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Essa tela não carregou</h1>
        <p className="mt-2 text-sm text-muted-foreground">Pode acontecer em uma falha de conexão ou ao retomar o app. Seus dados salvos continuam na sua conta.</p>
        <div className="mt-6 grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="outdo-primary-button inline-flex items-center justify-center px-4 py-3 text-sm"
          >
            Recarregar app
          </button>
          <button
            type="button"
            onClick={() => { router.invalidate(); reset(); }}
            className="inline-flex items-center justify-center rounded-xl border border-input bg-background px-4 py-3 text-sm font-medium text-foreground"
          >
            Tentar novamente
          </button>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" },
      { name: "theme-color", content: "#000000" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "Outdo" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon-v3.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent as any,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head><HeadContent /></head>
      <body>
        <div id="outdo-access-shield" aria-hidden="true" />
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const pathname = useLocation({ select: (location) => location.pathname });
  const access = useAccessState();
  const [freshAccessChecked, setFreshAccessChecked] = useState(false);
  const [accessTakingLong, setAccessTakingLong] = useState(false);
  const [appearanceMode, , appearanceModeLoaded] = useStored<AppearanceMode>("appearanceMode", "dark");
  const [accentColor, , accentColorLoaded] = useStored("accentColor", DEFAULT_ACCENT);
  const [fontScaleStep, , fontScaleLoaded] = useStored<number>("fontScaleStep", 0);

  useEffect(() => { enforceOfficialDomain(); }, []);

  useEffect(() => {
    const preventGesture = (event: Event) => event.preventDefault();
    const preventPinch = (event: TouchEvent) => {
      if (event.touches.length > 1) event.preventDefault();
    };

    document.addEventListener("gesturestart", preventGesture, { passive: false });
    document.addEventListener("gesturechange", preventGesture, { passive: false });
    document.addEventListener("gestureend", preventGesture, { passive: false });
    document.addEventListener("touchmove", preventPinch, { passive: false });

    return () => {
      document.removeEventListener("gesturestart", preventGesture);
      document.removeEventListener("gesturechange", preventGesture);
      document.removeEventListener("gestureend", preventGesture);
      document.removeEventListener("touchmove", preventPinch);
    };
  }, []);

  useEffect(() => {
    const syncAppearance = () => {
      const { mode, accent } = getStoredAppearance();
      applyAppearance(mode, accent);
    };
    syncAppearance();
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const onSystemModeChange = () => {
      const { mode } = getStoredAppearance();
      if (mode === "system") syncAppearance();
    };
    window.addEventListener("storage", syncAppearance);
    media.addEventListener?.("change", onSystemModeChange);
    return () => {
      window.removeEventListener("storage", syncAppearance);
      media.removeEventListener?.("change", onSystemModeChange);
    };
  }, []);

  useEffect(() => {
    if (!appearanceModeLoaded || !accentColorLoaded) return;
    applyAppearance(appearanceMode, accentColor);
  }, [accentColor, accentColorLoaded, appearanceMode, appearanceModeLoaded]);

  useEffect(() => {
    if (!fontScaleLoaded) return;
    applyFontScale(fontScaleStep);
  }, [fontScaleLoaded, fontScaleStep]);

  useEffect(() => {
    let cancelled = false;
    let validating = false;
    let lastValidation = 0;
    const checkoutRetryTimers = new Set<number>();

    const checkoutPending = (pendingKey: string) => {
      try { return sessionStorage.getItem(pendingKey) === "1"; }
      catch { return false; }
    };

    const clearCheckoutPending = (pendingKey: string) => {
      try { sessionStorage.removeItem(pendingKey); }
      catch { /* session storage is best effort */ }
    };

    const validate = async (force = false, markFresh = false) => {
      const now = Date.now();
      if (cancelled || validating || (!force && now - lastValidation < 15_000)) return;
      validating = true;
      try {
        const nextAccess = await getAccessState();
        lastValidation = Date.now();
        CHECKOUTS.forEach(({ entitlement, pendingKey }) => {
          if (nextAccess[entitlement]) clearCheckoutPending(pendingKey);
        });
        if (!cancelled && markFresh) setFreshAccessChecked(true);
      } finally {
        validating = false;
      }
    };

    const clearCheckoutRetries = () => {
      checkoutRetryTimers.forEach((timer) => window.clearTimeout(timer));
      checkoutRetryTimers.clear();
    };

    const scheduleCheckoutRefresh = () => {
      if (!CHECKOUTS.some(({ pendingKey }) => checkoutPending(pendingKey))) return;
      clearCheckoutRetries();
      [450, 1300, 2800, 5200, 9000].forEach((delay) => {
        const timer = window.setTimeout(() => {
          checkoutRetryTimers.delete(timer);
          void validate(true, true);
        }, delay);
        checkoutRetryTimers.add(timer);
      });
    };

    const onExternalCheckoutClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      const checkout = CHECKOUTS.find(({ id }) => anchor.href.includes(id));
      if (!checkout) return;
      try { sessionStorage.setItem(checkout.pendingKey, "1"); }
      catch { /* session storage is best effort */ }
    };

    setBootShield(true);
    setFreshAccessChecked(false);
    void validate(true, true);

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      setStoredSessionUserId(session?.user.id ?? null);
      if (event === "INITIAL_SESSION") return;
      setBootShield(true);
      setFreshAccessChecked(false);
      window.setTimeout(() => { void validate(true, true); }, 0);
    });

    const revalidateIfNeeded = () => {
      void validate(false, true);
      scheduleCheckoutRefresh();
    };
    const onVisibility = () => {
      if (document.visibilityState !== "visible") return;
      void validate(false, true);
      scheduleCheckoutRefresh();
    };
    const onPageHide = () => {
      setBootShield(true);
      setFreshAccessChecked(false);
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      setBootShield(true);
      setFreshAccessChecked(false);
      void validate(true, true);
      scheduleCheckoutRefresh();
    };

    document.addEventListener("click", onExternalCheckoutClick, true);
    window.addEventListener("focus", revalidateIfNeeded);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisibility);
    scheduleCheckoutRefresh();

    return () => {
      cancelled = true;
      clearCheckoutRetries();
      listener.subscription.unsubscribe();
      document.removeEventListener("click", onExternalCheckoutClick, true);
      window.removeEventListener("focus", revalidateIfNeeded);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  useEffect(() => {
    if (!freshAccessChecked || !access.ready) {
      setBootShield(true);
      return;
    }

    const publicScreen = pathname === "/acesso";
    if (!publicScreen && !access.app) {
      setBootShield(true);
      void router.navigate({ to: "/acesso", replace: true });
      return;
    }

    if (publicScreen && access.app) {
      setBootShield(true);
      void router.navigate({ to: "/", replace: true });
      return;
    }

    setBootShield(false);
  }, [access.app, access.ready, freshAccessChecked, pathname, router]);

  useEffect(() => {
    const ready = freshAccessChecked && access.ready;
    if (ready) {
      setAccessTakingLong(false);
      return;
    }

    const timer = window.setTimeout(() => setAccessTakingLong(true), 5000);
    return () => window.clearTimeout(timer);
  }, [access.ready, freshAccessChecked]);

  useEffect(() => {
    if (!freshAccessChecked || !access.app) return;

    const preload = (routes: readonly string[]) => {
      routes.forEach((to) => { void router.preloadRoute({ to } as any); });
    };
    const scheduleIdle = (callback: () => void, timeout: number) => {
      if ("requestIdleCallback" in window) return window.requestIdleCallback(callback, { timeout });
      return globalThis.setTimeout(callback, Math.min(timeout, 1800)) as unknown as number;
    };
    const cancelIdle = (id: number) => {
      if ("cancelIdleCallback" in window) window.cancelIdleCallback(id);
      else globalThis.clearTimeout(id);
    };

    const primaryTimer = scheduleIdle(() => preload(["/tarefas", "/sono", "/foco", "/metas", "/desafio"]), 1800);
    const secondaryTimer = scheduleIdle(() => preload(["/treinos", "/financas", "/mapa", "/diario", "/temas", "/sugestoes", "/perfil", "/recompensas"]), 4500);

    return () => {
      cancelIdle(primaryTimer);
      cancelIdle(secondaryTimer);
    };
  }, [access.app, freshAccessChecked, router]);

  const publicScreen = pathname === "/acesso";
  const canRender = publicScreen || (freshAccessChecked && access.ready && access.app);

  return (
    <QueryClientProvider client={queryClient}>
      {canRender ? (
        <Outlet />
      ) : (
        <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4">
          {accessTakingLong ? (
            <div className="card-surface w-full max-w-sm p-5 text-center">
              <p className="font-display text-lg font-extrabold">O Outdo demorou para carregar</p>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">Sua conexão ou a retomada do app pode ter travado. Recarregar não apaga seus dados.</p>
              <button type="button" onClick={() => window.location.reload()} className="outdo-primary-button mt-4 w-full py-3 text-sm">
                Recarregar app
              </button>
            </div>
          ) : null}
        </div>
      )}
      {!publicScreen && freshAccessChecked && access.ready && access.app ? <BottomNav /> : null}
    </QueryClientProvider>
  );
}
