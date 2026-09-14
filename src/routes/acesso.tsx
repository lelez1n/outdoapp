import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, MessageCircle } from "lucide-react";
import outdoLogoAsset from "@/assets/outdo-logo.png.asset.json";
import { grantAccess } from "@/lib/access-guard";

const outdoLogo = outdoLogoAsset.url;
const SUPPORT_URL =
  "https://wa.me/5551994098614?text=Ol%C3%A1%2C%20preciso%20de%20ajuda%20com%20meu%20acesso%20ao%20Outdo.";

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
  const router = useRouter();
  const [mode, setMode] = useState<"first" | "login">("first");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    document.body.classList.add("overflow-hidden");
    return () => document.body.classList.remove("overflow-hidden");
  }, []);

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

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!valid) return;

    // Quando o backend real da LastLink estiver conectado, essa validação
    // será substituída pela verificação de e-mail + senha no servidor.
    // Por enquanto, o acesso é concedido localmente e a página de acesso
    // não pode ser pulada: __root.tsx redireciona quem tentar burlar.
    grantAccess();
    void router.navigate({ to: "/", replace: true });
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
              {mode === "first" ? "Crie seu acesso" : "Acesse sua conta"}
            </h1>
            <p className="mx-auto mt-3 max-w-sm text-[13px] leading-5 text-muted-foreground">
              {mode === "first"
                ? "Use o mesmo e-mail informado na compra para definir sua senha."
                : "Entre com o e-mail usado na compra e sua senha."}
            </p>
          </div>

          <div className="mt-6 flex rounded-2xl border border-border/70 bg-secondary/70 p-1">
            <button
              type="button"
              onClick={() => switchMode("first")}
              className={`flex-1 rounded-xl px-3 py-2.5 text-xs font-bold transition-[background-color,color,box-shadow] duration-100 ${mode === "first" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}
            >
              Primeiro acesso
            </button>
            <button
              type="button"
              onClick={() => switchMode("login")}
              className={`flex-1 rounded-xl px-3 py-2.5 text-xs font-bold transition-[background-color,color,box-shadow] duration-100 ${mode === "login" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}
            >
              Já tenho senha
            </button>
          </div>

          <form
            className="mt-5 space-y-3.5"
            onSubmit={(event) => {
              event.preventDefault();
              if (!valid) return;
              setMessage("A validação segura será concluída quando o banco de acessos da LastLink estiver conectado.");
            }}
          >
            <label className="block">
              <span className="mb-1.5 block text-[10px] font-bold tracking-[0.02em] text-muted-foreground">E-mail da compra</span>
              <span className="flex items-center gap-3 rounded-2xl border border-border bg-input px-3.5 transition-colors focus-within:border-primary/65">
                <Mail className="h-4 w-4 shrink-0 text-primary" />
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="seu@email.com"
                  className="h-12 min-w-0 flex-1 bg-transparent text-sm font-medium outline-none placeholder:font-normal placeholder:text-muted-foreground/50"
                />
              </span>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-[10px] font-bold tracking-[0.02em] text-muted-foreground">Senha</span>
              <span className="flex items-center gap-3 rounded-2xl border border-border bg-input px-3.5 transition-colors focus-within:border-primary/65">
                <LockKeyhole className="h-4 w-4 shrink-0 text-primary" />
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete={mode === "first" ? "new-password" : "current-password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={mode === "first" ? "Crie uma senha" : "Sua senha"}
                  className="h-12 min-w-0 flex-1 bg-transparent text-sm font-medium outline-none placeholder:font-normal placeholder:text-muted-foreground/50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="grid h-9 w-9 place-items-center rounded-xl text-muted-foreground active:bg-secondary"
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </span>
            </label>

            {mode === "first" ? (
              <label className="block">
                <span className="mb-1.5 block text-[10px] font-bold tracking-[0.02em] text-muted-foreground">Confirmar senha</span>
                <span className="flex items-center gap-3 rounded-2xl border border-border bg-input px-3.5 transition-colors focus-within:border-primary/65">
                  <LockKeyhole className="h-4 w-4 shrink-0 text-primary" />
                  <input
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    placeholder="Repita a senha"
                    className="h-12 min-w-0 flex-1 bg-transparent text-sm font-medium outline-none placeholder:font-normal placeholder:text-muted-foreground/50"
                  />
                </span>
              </label>
            ) : null}

            <button
              type="submit"
              disabled={!valid}
              className="outdo-primary-button mt-2 flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-sm disabled:cursor-not-allowed disabled:opacity-35"
            >
              <span>{mode === "first" ? "Validar acesso" : "Entrar"}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {message ? (
            <p aria-live="polite" className="mt-4 rounded-2xl border border-primary/15 bg-primary/[0.045] p-3 text-xs leading-relaxed text-muted-foreground">
              {message}
            </p>
          ) : null}

          <div className="mt-6 border-t border-border pt-4 text-center">
            <p className="text-[11px] text-muted-foreground">Comprou e não conseguiu entrar?</p>
            <a
              href={SUPPORT_URL}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-secondary/70 px-4 py-2.5 text-xs font-bold transition-colors hover:border-primary/35 hover:text-primary"
            >
              <MessageCircle className="h-4 w-4" />
              Fale com o suporte
            </a>
          </div>
        </section>
      </div>
    </main>
  );
}
