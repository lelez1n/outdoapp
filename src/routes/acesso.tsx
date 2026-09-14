import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { OutdoMark } from "@/components/OutdoBrand";

export const Route = createFileRoute("/acesso")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Acesso — Outdo" },
      {
        name: "description",
        content: "Entre no Outdo ou crie sua senha usando o mesmo e-mail informado na compra.",
      },
      { name: "robots", content: "noindex,nofollow,noarchive" },
    ],
  }),
  component: AccessPage,
});

const phrases = ["OUTDO YOURSELF.", "SUPERE A SI MESMO."] as const;

function useTypeSequence() {
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [text, setText] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const target = phrases[phraseIndex]!;
    const complete = text === target;
    const empty = text.length === 0;
    const delay = complete && !deleting ? 1150 : deleting ? 35 : 58;

    const id = window.setTimeout(() => {
      if (!deleting && complete) {
        setDeleting(true);
        return;
      }
      if (deleting && empty) {
        setDeleting(false);
        setPhraseIndex((value) => (value + 1) % phrases.length);
        return;
      }
      setText((value) =>
        deleting ? value.slice(0, -1) : target.slice(0, Math.min(target.length, value.length + 1)),
      );
    }, delay);

    return () => window.clearTimeout(id);
  }, [deleting, phraseIndex, text]);

  return text;
}

function AccessPage() {
  const typed = useTypeSequence();
  const [mode, setMode] = useState<"login" | "first">("first");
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

  return (
    <main className="relative min-h-[100dvh] overflow-hidden bg-background px-4 py-6 text-foreground sm:px-6">
      <div className="pointer-events-none absolute inset-0 opacity-55 [background:radial-gradient(circle_at_25%_10%,color-mix(in_oklab,var(--color-primary)_15%,transparent),transparent_28rem)]" />

      <div className="relative mx-auto flex min-h-[calc(100dvh-3rem)] w-full max-w-5xl flex-col justify-between gap-10 lg:grid lg:grid-cols-[1.08fr_.92fr] lg:items-center">
        <section className="pt-2 lg:pr-14">
          <div className="flex items-center gap-3">
            <div className="outdo-mark-shell grid h-11 w-11 place-items-center text-primary">
              <img src={outdoLogo} alt="Logo Outdo" className="h-8 w-8 object-contain" />
            </div>
            <div>
              <p className="font-display text-sm font-extrabold tracking-[0.18em]">OUTDO</p>
              <p className="mt-1 font-mono text-[8px] tracking-[0.16em] text-muted-foreground">PRIVATE ACCESS / 01</p>
            </div>
          </div>

          <div className="mt-16 sm:mt-24 lg:mt-0">
            <p className="outdo-eyebrow">ACCESS / VERIFIED</p>
            <h1 className="mt-4 min-h-[88px] max-w-2xl font-display text-[clamp(2.55rem,8vw,5.4rem)] font-extrabold leading-[0.92] tracking-[-0.07em]">
              {typed}
              <span className="type-cursor ml-1 inline-block h-[0.82em] w-[3px] translate-y-[0.05em] bg-primary" />
            </h1>
            <p className="mt-6 max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base">
              Seu acesso começa pelo mesmo e-mail usado na compra. Na primeira entrada, você cria sua senha. Depois disso, é só executar.
            </p>
          </div>
        </section>

        <section className="card-surface w-full p-4 sm:p-6 lg:p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="outdo-eyebrow">IDENTITY / GATE</p>
              <h2 className="mt-2 font-display text-2xl font-extrabold">
                {mode === "first" ? "Primeiro acesso" : "Entrar"}
              </h2>
            </div>
            <span className="font-mono text-[8px] tracking-[0.08em] text-muted-foreground">SECURE / EMAIL</span>
          </div>

          <div className="mt-5 outdo-switch flex p-1">
            <button
              type="button"
              onClick={() => {
                setMode("first");
                setMessage(null);
              }}
              className={`flex-1 px-3 py-2.5 font-mono text-[9px] font-semibold uppercase ${mode === "first" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              Criar senha
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setMessage(null);
              }}
              className={`flex-1 px-3 py-2.5 font-mono text-[9px] font-semibold uppercase ${mode === "login" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              Já tenho acesso
            </button>
          </div>

          {mode === "first" ? (
            <p className="mt-4 rounded-[3px_12px_12px_12px] border border-primary/20 bg-primary/[0.045] p-3 text-xs leading-relaxed text-muted-foreground">
              Use exatamente o e-mail informado no checkout. Se ele estiver entre as compras liberadas, você poderá definir sua senha.
            </p>
          ) : null}

          <form
            className="mt-5 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (!valid) return;
              setMessage(
                "A interface está pronta. A validação real da compra será ativada junto ao webhook e ao banco de acessos antes de bloquear o app.",
              );
            }}
          >
            <label className="block">
              <span className="font-mono text-[8px] font-semibold tracking-[0.1em] text-muted-foreground uppercase">E-mail da compra</span>
              <span className="mt-1.5 flex items-center gap-3 rounded-[3px_12px_12px_12px] border border-border bg-input px-3.5 focus-within:border-primary/60">
                <Mail className="h-4 w-4 shrink-0 text-primary" />
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="voce@email.com"
                  className="h-12 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/60"
                />
              </span>
            </label>

            <label className="block">
              <span className="font-mono text-[8px] font-semibold tracking-[0.1em] text-muted-foreground uppercase">Senha</span>
              <span className="mt-1.5 flex items-center gap-3 rounded-[3px_12px_12px_12px] border border-border bg-input px-3.5 focus-within:border-primary/60">
                <LockKeyhole className="h-4 w-4 shrink-0 text-primary" />
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete={mode === "first" ? "new-password" : "current-password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={mode === "first" ? "Crie uma senha" : "Sua senha"}
                  className="h-12 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/60"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="text-muted-foreground"
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </span>
            </label>

            {mode === "first" ? (
              <label className="block">
                <span className="font-mono text-[8px] font-semibold tracking-[0.1em] text-muted-foreground uppercase">Confirmar senha</span>
                <span className="mt-1.5 flex items-center gap-3 rounded-[3px_12px_12px_12px] border border-border bg-input px-3.5 focus-within:border-primary/60">
                  <LockKeyhole className="h-4 w-4 shrink-0 text-primary" />
                  <input
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    placeholder="Repita a senha"
                    className="h-12 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/60"
                  />
                </span>
              </label>
            ) : null}

            <button
              type="submit"
              disabled={!valid}
              className="outdo-primary-button mt-2 flex w-full items-center justify-between px-4 py-3.5 text-sm disabled:cursor-not-allowed disabled:opacity-35"
            >
              <span>{mode === "first" ? "Validar compra e criar senha" : "Entrar no Outdo"}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {message ? (
            <p className="mt-4 border-l-2 border-primary pl-3 text-xs leading-relaxed text-muted-foreground">{message}</p>
          ) : null}

          <div className="outdo-divider mt-6" />
          <p className="mt-4 font-mono text-[8px] leading-relaxed tracking-[0.04em] text-muted-foreground uppercase">
            O acesso final será vinculado à compra confirmada. Reembolso ou chargeback revoga a permissão automaticamente quando o webhook estiver conectado.
          </p>
        </section>
      </div>
    </main>
  );
}
