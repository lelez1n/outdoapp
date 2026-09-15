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
import { applyAppearance, getStoredAppearance } from "../lib/appearance";
import { BottomNav } from "../components/BottomNav";
import { enforceOfficialDomain } from "../lib/domain-guard";
import { getAccessState, useAccessState } from "../lib/access-guard";
import { supabase } from "../lib/supabase";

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
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Essa tela não carregou</h1>
        <p className="mt-2 text-sm text-muted-foreground">Algo deu errado. Tente novamente ou volte para o início.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button onClick={() => { router.invalidate(); reset(); }} className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
            Tentar novamente
          </button>
          <a href="/" className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground">
            Voltar ao início
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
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
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head><HeadContent /></head>
      <body>{children}<Scripts /></body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  const pathname = useLocation({ select: (location) => location.pathname });
  const access = useAccessState();
  const [freshAccessChecked, setFreshAccessChecked] = useState(false);

  useEffect(() => { enforceOfficialDomain(); }, []);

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
    let cancelled = false;
    let validating = false;
    let lastValidation = 0;

    const validate = async (force = false, markFresh = false) => {
      const now = Date.now();
      if (cancelled || validating || (!force && now - lastValidation < 15_000)) return;
      validating = true;
      try {
        await getAccessState();
        lastValidation = Date.now();
        if (!cancelled && markFresh) setFreshAccessChecked(true);
      } finally {
        validating = false;
      }
    };

    setFreshAccessChecked(false);
    void validate(true, true);

    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      // Token refreshes and session recovery should not blank an already-open app.
      // Only a real sign-out closes protected UI immediately.
      if (event === "SIGNED_OUT") setFreshAccessChecked(false);
      window.setTimeout(() => { void validate(true, true); }, 0);
    });

    const revalidateIfNeeded = () => { void validate(true, true); };
    const onVisibility = () => {
      if (document.visibilityState === "visible") void validate(true, true);
    };
    const onPageHide = (event: PageTransitionEvent) => {
      // Normal app backgrounding must keep the current screen mounted. Only a
      // back-forward-cache snapshot is closed until it is freshly revalidated.
      if (event.persisted) setFreshAccessChecked(false);
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      setFreshAccessChecked(false);
      void validate(true, true);
    };

    window.addEventListener("focus", revalidateIfNeeded);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
      window.removeEventListener("focus", revalidateIfNeeded);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  useEffect(() => {
    if (!freshAccessChecked || !access.ready) return;
    const publicScreen = pathname === "/acesso";

    if (!publicScreen && !access.app) {
      void router.navigate({ to: "/acesso", replace: true });
    } else if (publicScreen && access.app) {
      void router.navigate({ to: "/", replace: true });
    }
  }, [access.app, access.ready, freshAccessChecked, pathname, router]);

  useEffect(() => {
    if (!freshAccessChecked || !access.app) return;

    const primaryTimer = window.setTimeout(() => {
      (["/sono", "/treinos", "/foco"] as const).forEach((to) => {
        void router.preloadRoute({ to } as any);
      });
    }, 180);

    const secondaryTimer = window.setTimeout(() => {
      (["/tarefas", "/metas", "/financas", "/mapa", "/sugestoes", "/perfil", "/recompensas"] as const).forEach((to) => {
        void router.preloadRoute({ to } as any);
      });
    }, 750);

    return () => {
      window.clearTimeout(primaryTimer);
      window.clearTimeout(secondaryTimer);
    };
  }, [access.app, freshAccessChecked, router]);

  const publicScreen = pathname === "/acesso";
  const canRender = publicScreen || (freshAccessChecked && access.ready && access.app);

  return (
    <QueryClientProvider client={queryClient}>
      {canRender ? <Outlet /> : <div className="min-h-[100dvh] bg-background" />}
      {!publicScreen && freshAccessChecked && access.ready && access.app ? <BottomNav /> : null}
    </QueryClientProvider>
  );
}
