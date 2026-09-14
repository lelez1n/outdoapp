import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import outdoLogoAsset from "@/assets/outdo-logo.png.asset.json";
const outdoLogo = outdoLogoAsset.url;

export const Route = createFileRoute("/acesso")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Acesso — Outdo" },
      {
        name: "description",
        content: "Entre no Outdo usando o mesmo e-mail informado na compra.",
      },
      { name: "robots", content: "noindex,nofollow,noarchive" },
    ],
  }),
  component: AccessPage,
});

function AccessPage() {
  const [mode, setMode] = useState<"first" | "login">("first");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const valid = useMemo(() => {
    if (!email.includes("@") || password.length < 6) return false;
    if (mode === "first" && password !== confirmPassword) return false;
    return true;
  }, [confirmPassword, email, mode, password]);

  const switchMode = (next: "first" | "login") => {
    setMode(next);
    setPassword("");
    setConfirmPassword("");
    setMessage(null);
  };

  return (
    <main className="relative min-h-[100dvh] overflow-hidden bg-background px-4 py-6 text-foreground">
      <div className="pointer-events-none absolute inset-0 opacity-70 [background:radial-gradient(circle_at_50%_18%,color-mix(in_oklab,var(--color-primary)_11%,transparent),transparent_24rem)]" />

      <div className="relative mx-auto flex min-h-[calc(100dvh-3rem)] w-full max-w-md flex-col justify-center">
        <div className="mb-9 flex flex-col items-center text-center">
          <img src={outdoLogo} alt="Logo Outdo" className="h-20 w-20 object-contain" />
          <p className="mt-3 font-display text-sm font-extrabold tracking-[0.18em]">OUTDO</p>
          <p className="mt-1 font-mono text-[8px] tracking-[0.16em] text-muted-foreground">PRIVATE ACCESS</p>
        </div>

        <section className="rounded-3xl border border-border bg-card/95 p-5 shadow-[0_18px_55px_rgba(0,0,0,0.22)] sm:p-6">
          <div className="text-center">
            <p className="outdo-eyebrow">ACCESS / VERIFIED</p>
            <h1 className="mt-3 font-display text-3xl font-extrabold tracking-[-0.04em]">
              {mode === "first" ? "Crie seu acesso" : "Acesse sua conta"}
            </h1>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
              {mode === "first"
                ? "Use o mesmo e-mail informado na compra para definir sua senha."
                : "Entre com o e-mail usado na compra e sua senha."}
            </p>
          </div>

          <div className="mt-5 flex rounded-2xl bg-secondary/75 p-1">
            <button
              type="button"
              onClick={() => switchMode("first")}
              className={`flex-1 rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors ${mode === "first" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}
            >
              Primeiro acesso
            </button>
            <button
              type="button"
              onClick={() => switchMode("login")}
              className={`flex-1 rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors ${mode === "login" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}
            >
              Já tenho senha
            </button>
          </div>

          <form
            className="mt-5 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (!valid) return;
              setMessage("A validação segura da compra será concluída quando conectarmos a LastLink ao banco de acessos.");
            }}
          >
            <label className="block">
              <span className="mb-1.5 block text-[10px] font-semibold text-muted-foreground">E-mail da compra</span>
              <span className="flex items-center gap-3 rounded-2xl border border-border bg-input px-3.5 focus-within:border-primary/60">
                <Mail className="h-4 w-4 shrink-0 text-primary" />
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="seu@email.com"
                  className="h-12 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/55"
                />
              </span>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-[10px] font-semibold text-muted-foreground">Senha</span>
              <span className="flex items-center gap-3 rounded-2xl border border-border bg-input px-3.5 focus-within:border-primary/60">
                <LockKeyhole className="h-4 w-4 shrink-0 text-primary" />
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete={mode === "first" ? "new-password" : "current-password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={mode === "first" ? "Crie uma senha" : "Sua senha"}
                  className="h-12 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/55"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="grid h-9 w-9 place-items-center rounded-xl text-muted-foreground"
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </span>
            </label>

            {mode === "first" ? (
              <label className="block">
                <span className="mb-1.5 block text-[10px] font-semibold text-muted-foreground">Confirmar senha</span>
                <span className="flex items-center gap-3 rounded-2xl border border-border bg-input px-3.5 focus-within:border-primary/60">
                  <LockKeyhole className="h-4 w-4 shrink-0 text-primary" />
                  <input
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    placeholder="Repita a senha"
                    className="h-12 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/55"
                  />
                </span>
              </label>
            ) : null}

            <button
              type="submit"
              disabled={!valid}
              className="outdo-primary-button mt-2 flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-sm disabled:cursor-not-allowed disabled:opacity-35"
            >
              <span>{mode === "first" ? "Validar compra e criar acesso" : "Entrar"}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {message ? (
            <p className="mt-4 rounded-2xl border border-primary/15 bg-primary/[0.045] p-3 text-xs leading-relaxed text-muted-foreground">
              {message}
            </p>
          ) : null}

          <div className="mt-6 border-t border-border pt-4 text-center">
            <p className="text-[11px] font-semibold">Acesso exclusivo para clientes Outdo</p>
            <p className="mt-1 text-[10px] text-muted-foreground">Seu e-mail precisa estar vinculado a uma compra confirmada.</p>
          </div>
        </section>

        <p className="mt-5 text-center text-[10px] text-muted-foreground">
          Comprou e não conseguiu entrar? Fale com o suporte.
        </p>
      </div>
    </main>
  );
}
