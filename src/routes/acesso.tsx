import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail, MessageCircle } from "lucide-react";
import outdoLogoAsset from "@/assets/outdo-logo.png.asset.json";
import { getAccessState } from "@/lib/access-guard";
import { supabase } from "@/lib/supabase";

const outdoLogo = outdoLogoAsset.url;
const SUPPORT_URL = "https://wa.me/5551994098614?text=Ol%C3%A1%2C%20preciso%20de%20ajuda%20com%20meu%20acesso%20ao%20Outdo.";

export const Route = createFileRoute("/acesso")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Acesso — Outdo" },
      { name: "description", content: "Entre no Outdo usando o mesmo e-mail informado na compra." },
      { name: "robots", content: "noindex,nofollow,noarchive" },
    ],
  }),
  component: AccessPage,
});

function AccessPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"first" | "login">("first");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);

  useEffect(() => {
    document.body.classList.add("overflow-hidden");
    return () => document.body.classList.remove("overflow-hidden");
  }, []);

  const valid = useMemo(() => {
    if (!email.includes("@") || password.length < 8) return false;
    if (mode === "first" && password !== confirmPassword) return false;
    return true;
  }, [confirmPassword, email, mode, password]);

  const switchMode = (next: "first" | "login") => {
    setMode(next);
    setPassword("");
    setConfirmPassword("");
    setAwaitingConfirmation(false);
    setMessage(null);
    setErrorMessage(null);
  };

  const finishAuthenticatedAccess = async () => {
    const access = await getAccessState();
    if (!access.app) {
      await supabase.auth.signOut();
      setErrorMessage("Não encontramos uma compra ativa do Outdo para este e-mail.");
      return false;
    }
    await router.navigate({ to: "/", replace: true });
    return true;
  };

  const tryConfirmedLogin = async (silent = false) => {
    if (loading || !email || !password) return;
    setLoading(true);
    if (!silent) {
      setMessage(null);
      setErrorMessage(null);
    }

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error) {
        if (/email not confirmed/i.test(error.message)) {
          if (!silent) setMessage("Ainda não apareceu como confirmado. Clique no link que chegou no seu e-mail e tente novamente.");
          return;
        }
        if (!silent) setErrorMessage("Não foi possível concluir o acesso. Tente novamente.");
        return;
      }

      await finishAuthenticatedAccess();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!awaitingConfirmation) return;

    const tryOnReturn = () => {
      if (document.visibilityState === "visible") void tryConfirmedLogin(true);
    };

    window.addEventListener("focus", tryOnReturn);
    document.addEventListener("visibilitychange", tryOnReturn);
    return () => {
      window.removeEventListener("focus", tryOnReturn);
      document.removeEventListener("visibilitychange", tryOnReturn);
    };
  }, [awaitingConfirmation, email, password, loading]);

  const handleFirstAccess = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: { emailRedirectTo: "https://outdoapp.site" },
    });

    if (error) {
      if (/compra ativa|not allowed|forbidden/i.test(error.message)) {
        throw new Error("Não encontramos uma compra ativa com este e-mail. Use exatamente o mesmo e-mail informado na LastLink.");
      }
      throw error;
    }

    if (data.session) {
      await finishAuthenticatedAccess();
      return;
    }

    setAwaitingConfirmation(true);
    setMessage("Compra reconhecida. Confirme o e-mail uma única vez para proteger seu acesso. Ao voltar, o Outdo tenta entrar automaticamente.");
    setErrorMessage(null);
  };

  const handleLogin = async () => {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) throw new Error("E-mail ou senha incorretos.");
    await finishAuthenticatedAccess();
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!valid || loading) return;
    setLoading(true);
    setMessage(null);
    setErrorMessage(null);
    try {
      if (mode === "first") await handleFirstAccess();
      else await handleLogin();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Não foi possível concluir o acesso.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative min-h-[100dvh] overflow-hidden bg-background px-4 py-6 text-foreground sm:px-6">
      <div className="pointer-events-none absolute inset-0 opacity-75 [background:radial-gradient(circle_at_50%_16%,color-mix(in_oklab,var(--color-primary)_13%,transparent),transparent_22rem)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/45 to-transparent" />
      <div className="relative mx-auto flex min-h-[calc(100dvh-3rem)] w-full max-w-md flex-col justify-center">
        <div className="mb-5 flex justify-center">
          <img src={outdoLogo} alt="Logo Outdo" className="h-20 w-20 object-contain drop-shadow-[0_10px_28px_rgba(0,0,0,0.28)]" />
        </div>
        <section className="relative overflow-hidden rounded-[30px] border border-border bg-card/96 p-5 shadow-[0_22px_70px_rgba(0,0,0,0.26)] sm:p-6">
          <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-primary/70 to-transparent" />
          <div className="text-center">
            <h1 className="font-display text-[2.15rem] font-black leading-[0.98] tracking-[-0.065em] sm:text-[2.35rem]">
              {awaitingConfirmation ? "Só falta confirmar" : mode === "first" ? "Crie seu acesso" : "Acesse sua conta"}
            </h1>
            <p className="mx-auto mt-3 max-w-sm text-[13px] leading-5 text-muted-foreground">
              {awaitingConfirmation
                ? "Abra o e-mail que enviamos, confirme e volte para cá. Você não precisa criar a senha de novo."
                : mode === "first"
                  ? "Use o mesmo e-mail informado na compra para definir sua senha."
                  : "Entre com o e-mail usado na compra e sua senha."}
            </p>
          </div>

          {awaitingConfirmation ? (
            <div className="mt-6">
              <div className="rounded-2xl border border-primary/20 bg-primary/[0.045] p-4">
                <div className="flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                    <CheckCircle2 className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold">Compra reconhecida</p>
                    <p className="mt-1 truncate text-xs text-muted-foreground">{email.trim().toLowerCase()}</p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => { void tryConfirmedLogin(false); }}
                disabled={loading}
                className="outdo-primary-button mt-4 flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-sm disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span>{loading ? "Conferindo..." : "Já confirmei, entrar"}</span>
                {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={() => switchMode("first")}
                disabled={loading}
                className="mt-2 w-full rounded-2xl border border-border bg-secondary/70 px-4 py-3 text-xs font-bold text-muted-foreground disabled:opacity-50"
              >
                Usar outro e-mail
              </button>
            </div>
          ) : (
            <>
              <div className="mt-6 flex rounded-2xl border border-border/70 bg-secondary/70 p-1">
                <button type="button" onClick={() => switchMode("first")} className={`flex-1 rounded-xl px-3 py-2.5 text-xs font-bold ${mode === "first" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}>Primeiro acesso</button>
                <button type="button" onClick={() => switchMode("login")} className={`flex-1 rounded-xl px-3 py-2.5 text-xs font-bold ${mode === "login" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}>Já tenho senha</button>
              </div>
              <form className="mt-5 space-y-3.5" onSubmit={handleSubmit}>
                <label className="block">
                  <span className="mb-1.5 block text-[10px] font-bold text-muted-foreground">E-mail da compra</span>
                  <span className="flex items-center gap-3 rounded-2xl border border-border bg-input px-3.5 focus-within:border-primary/65">
                    <Mail className="h-4 w-4 shrink-0 text-primary" />
                    <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="seu@email.com" className="h-12 min-w-0 flex-1 bg-transparent text-sm font-medium outline-none placeholder:text-muted-foreground/50" />
                  </span>
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-[10px] font-bold text-muted-foreground">Senha</span>
                  <span className="flex items-center gap-3 rounded-2xl border border-border bg-input px-3.5 focus-within:border-primary/65">
                    <LockKeyhole className="h-4 w-4 shrink-0 text-primary" />
                    <input type={showPassword ? "text" : "password"} autoComplete={mode === "first" ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={mode === "first" ? "Crie uma senha com 8+ caracteres" : "Sua senha"} className="h-12 min-w-0 flex-1 bg-transparent text-sm font-medium outline-none placeholder:text-muted-foreground/50" />
                    <button type="button" onClick={() => setShowPassword((value) => !value)} className="grid h-9 w-9 place-items-center rounded-xl text-muted-foreground" aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}>{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                  </span>
                </label>
                {mode === "first" ? (
                  <label className="block">
                    <span className="mb-1.5 block text-[10px] font-bold text-muted-foreground">Confirmar senha</span>
                    <span className="flex items-center gap-3 rounded-2xl border border-border bg-input px-3.5 focus-within:border-primary/65">
                      <LockKeyhole className="h-4 w-4 shrink-0 text-primary" />
                      <input type={showPassword ? "text" : "password"} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Repita a senha" className="h-12 min-w-0 flex-1 bg-transparent text-sm font-medium outline-none placeholder:text-muted-foreground/50" />
                    </span>
                  </label>
                ) : null}
                <button type="submit" disabled={!valid || loading} className="outdo-primary-button mt-2 flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-sm disabled:cursor-not-allowed disabled:opacity-35">
                  <span>{loading ? "Validando..." : mode === "first" ? "Validar acesso" : "Entrar"}</span>
                  {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                </button>
              </form>
            </>
          )}

          {message ? <p aria-live="polite" className="mt-4 rounded-2xl border border-primary/15 bg-primary/[0.045] p-3 text-xs leading-relaxed text-muted-foreground">{message}</p> : null}
          {errorMessage ? <p aria-live="polite" className="mt-4 rounded-2xl border border-destructive/25 bg-destructive/[0.06] p-3 text-xs leading-relaxed text-destructive">{errorMessage}</p> : null}
          <div className="mt-6 border-t border-border pt-4 text-center">
            <p className="text-[11px] text-muted-foreground">Comprou e não conseguiu entrar?</p>
            <a href={SUPPORT_URL} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-secondary/70 px-4 py-2.5 text-xs font-bold hover:border-primary/35 hover:text-primary"><MessageCircle className="h-4 w-4" />Fale com o suporte</a>
          </div>
        </section>
      </div>
    </main>
  );
}
