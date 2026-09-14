import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, CreditCard, LockKeyhole, Send, Settings, Sparkles } from "lucide-react";
import { Screen } from "@/components/Screen";
import { useAccessState } from "@/lib/access-guard";
import { MONTHS, currency, todayKey, uid, useStored } from "@/lib/store";

export const Route = createFileRoute("/financas")({
  head: () => ({
    meta: [
      { title: "Finanças — Outdo" },
      {
        name: "description",
        content: "Entradas, saídas e saldo livre do mês. Sem enfeite, só número.",
      },
      { property: "og:title", content: "Finanças — Outdo" },
      {
        property: "og:description",
        content: "Controle gastos, receitas e reservas em metas.",
      },
    ],
  }),
  component: Financas,
});

type Tx = {
  id: string;
  kind: "gasto" | "receita" | "meta";
  amount: number;
  category: string;
  date: string;
};

const CHIPS = [
  "Resumo do mês",
  "Onde posso economizar?",
  "Registrar gasto de R$ 50 em Alimentação",
];

const FINANCE_UPGRADE_URL = (import.meta.env.VITE_FINANCE_UPGRADE_URL as string | undefined)?.trim();

function Financas() {
  const access = useAccessState();
  const locked = access.ready && !access.finance_ai;
  const [txs, setTxs] = useStored<Tx[]>("finance", []);
  const [ref, setRef] = useState(() => new Date());
  const [form, setForm] = useState<Tx["kind"] | null>(null);
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [chat, setChat] = useState<{ role: "user" | "ai"; text: string }[]>([]);
  const [input, setInput] = useState("");

  const demoDate = (day: number) =>
    `${ref.getFullYear()}-${String(ref.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  const demoTxs: Tx[] = [
    { id: "demo-1", kind: "receita", amount: 4200, category: "Salário", date: demoDate(5) },
    { id: "demo-2", kind: "gasto", amount: 629, category: "Moradia", date: demoDate(7) },
    { id: "demo-3", kind: "gasto", amount: 437, category: "Alimentação", date: demoDate(11) },
    { id: "demo-4", kind: "gasto", amount: 210, category: "Transporte", date: demoDate(15) },
    { id: "demo-5", kind: "meta", amount: 500, category: "Reserva", date: demoDate(18) },
  ];

  const sourceTxs = locked ? demoTxs : txs;
  const monthTxs = sourceTxs.filter((t) => {
    const d = new Date(`${t.date}T12:00:00`);
    return d.getMonth() === ref.getMonth() && d.getFullYear() === ref.getFullYear();
  });
  const sum = (k: Tx["kind"]) =>
    monthTxs.filter((t) => t.kind === k).reduce((a, t) => a + t.amount, 0);
  const entrou = sum("receita");
  const saiu = sum("gasto");
  const reservado = sourceTxs.filter((t) => t.kind === "meta").reduce((a, t) => a + t.amount, 0);
  const total =
    sourceTxs.reduce((a, t) => a + (t.kind === "receita" ? t.amount : -t.amount), 0) + reservado;
  const livre = entrou - saiu - reservado;

  const answer = (q: string) => {
    if (locked) return "Libere o módulo para usar a análise nas suas próprias finanças.";
    const money = q.match(/(\d+[.,]?\d*)/);
    if (/registrar gasto/i.test(q) && money) {
      const value = Number((money[1] ?? "0").replace(",", "."));
      const cat = q.split(" em ")[1]?.trim() || "Outros";
      setTxs((prev) => [
        ...prev,
        { id: uid(), kind: "gasto", amount: value, category: cat, date: todayKey() },
      ]);
      return `Registrado: ${currency(value)} em ${cat}. Anotado, sem drama.`;
    }
    if (/economizar/i.test(q)) {
      const byCat = new Map<string, number>();
      monthTxs
        .filter((t) => t.kind === "gasto")
        .forEach((t) => byCat.set(t.category, (byCat.get(t.category) ?? 0) + t.amount));
      const top = [...byCat.entries()].sort((a, b) => b[1] - a[1])[0];
      return top
        ? `Seu maior ralo é ${top[0]}: ${currency(top[1])} neste mês. Corta 20% e pronto.`
        : "Sem gastos registrados. Registre primeiro, depois cobramos.";
    }
    return `Entrou ${currency(entrou)}, saiu ${currency(saiu)}, livre ${currency(livre)}. Decide o que fazer com isso.`;
  };

  const ask = (q: string) => {
    if (!q.trim() || locked) return;
    const a = answer(q);
    setChat((prev) => [...prev, { role: "user", text: q }, { role: "ai", text: a }]);
    setInput("");
  };

  return (
    <Screen>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="screen-title truncate">Finanças</h1>
            {locked ? (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-primary/25 bg-primary/[0.07] px-2 py-1 font-mono text-[8px] font-bold uppercase tracking-[0.08em] text-primary">
                <LockKeyhole className="h-3 w-3" /> Prévia
              </span>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-secondary">
            <CreditCard className="h-5 w-5" />
          </span>
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-secondary">
            <Settings className="h-5 w-5" />
          </span>
        </div>
      </div>

      {locked ? (
        <div className="mt-4 rounded-[4px_16px_16px_16px] border border-primary/20 bg-primary/[0.05] p-4">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[3px_11px_11px_11px] bg-primary/10 text-primary">
              <LockKeyhole className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-bold">Explore antes de liberar</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Você pode ver como o módulo funciona. Os números abaixo são uma demonstração e as ações ficam bloqueadas até liberar Controle + IA Financeira.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      <div className="mt-4 flex items-center justify-center gap-4">
        <button
          type="button"
          aria-label="Mês anterior"
          disabled={locked}
          onClick={() => setRef(new Date(ref.getFullYear(), ref.getMonth() - 1, 1))}
          className="disabled:cursor-not-allowed disabled:opacity-35"
        >
          <ChevronLeft className="h-5 w-5 text-muted-foreground" />
        </button>
        <span className="font-semibold">
          {MONTHS[ref.getMonth()]} {ref.getFullYear()}
        </span>
        <button
          type="button"
          aria-label="Próximo mês"
          disabled={locked}
          onClick={() => setRef(new Date(ref.getFullYear(), ref.getMonth() + 1, 1))}
          className="disabled:cursor-not-allowed disabled:opacity-35"
        >
          <ChevronRight className="h-5 w-5 text-muted-foreground" />
        </button>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <div className="card-surface p-3 text-center">
          <p className="text-[10px] tracking-widest uppercase text-muted-foreground">Entrou</p>
          <p className="mt-1 text-sm font-bold text-success">{currency(entrou)}</p>
        </div>
        <div className="card-surface p-3 text-center">
          <p className="text-[10px] tracking-widest uppercase text-muted-foreground">Saiu</p>
          <p className="mt-1 text-sm font-bold text-destructive">{currency(saiu)}</p>
        </div>
        <div className="card-surface border-warning p-3 text-center">
          <p className="text-[10px] tracking-widest uppercase text-warning">Saldo livre</p>
          <p className="mt-1 text-sm font-bold text-warning">{currency(livre)}</p>
        </div>
      </div>

      <p className="mt-3 text-center text-xs text-muted-foreground">
        Saldo total: {currency(total)} • Reservado em metas: {currency(reservado)}
      </p>

      <div className="mt-4 grid grid-cols-3 gap-2">
        {(["gasto", "receita", "meta"] as const).map((k) => (
          <button
            key={k}
            type="button"
            disabled={locked}
            onClick={() => setForm(form === k ? null : k)}
            className="rounded-xl bg-secondary py-3 text-sm font-medium capitalize disabled:cursor-not-allowed disabled:opacity-40"
          >
            {k === "gasto" ? "− Gasto" : k === "receita" ? "+ Receita" : "Meta"}
          </button>
        ))}
      </div>

      {form && !locked ? (
        <form
          className="card-surface mt-3 space-y-3 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            const value = Number(amount.replace(",", "."));
            if (!value) return;
            setTxs((prev) => [
              ...prev,
              {
                id: uid(),
                kind: form,
                amount: value,
                category: category || "Outros",
                date: todayKey(),
              },
            ]);
            setAmount("");
            setCategory("");
            setForm(null);
          }}
        >
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            inputMode="decimal"
            placeholder="Valor (R$)"
            className="w-full rounded-xl bg-input px-4 py-3 text-sm outline-none"
          />
          <input
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Categoria"
            className="w-full rounded-xl bg-input px-4 py-3 text-sm outline-none"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground"
          >
            Registrar
          </button>
        </form>
      ) : null}

      <section className="mt-6">
        <h2 className="flex items-center gap-2 text-xs font-semibold tracking-[0.2em] uppercase">
          <Sparkles className="h-4 w-4" /> Chat IA
        </h2>
        <div className="card-surface mt-3 p-3">
          <div className="flex flex-wrap gap-2">
            {CHIPS.map((c) => (
              <button
                key={c}
                type="button"
                disabled={locked}
                onClick={() => ask(c)}
                className="rounded-full bg-secondary px-3 py-1.5 text-xs text-muted-foreground disabled:cursor-not-allowed disabled:opacity-45"
              >
                {c}
              </button>
            ))}
          </div>

          {locked ? (
            <ul className="mt-3 space-y-2">
              <li className="rounded-xl bg-secondary px-3 py-2 text-sm text-foreground">Onde posso economizar?</li>
              <li className="rounded-xl bg-accent px-3 py-2 text-sm text-foreground">
                Alimentação é o gasto que mais cresceu neste recorte. Reduzindo cerca de 15%, você preservaria aproximadamente R$ 65 no mês sem mexer na sua reserva.
              </li>
            </ul>
          ) : chat.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {chat.map((m, i) => (
                <li
                  key={i}
                  className={`rounded-xl px-3 py-2 text-sm ${
                    m.role === "user" ? "bg-secondary text-foreground" : "bg-accent text-foreground"
                  }`}
                >
                  {m.text}
                </li>
              ))}
            </ul>
          ) : null}

          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              ask(input);
            }}
          >
            <input
              value={input}
              disabled={locked}
              onChange={(e) => setInput(e.target.value)}
              placeholder={locked ? "Libere o módulo para conversar com a IA" : "Pergunte algo sobre suas finanças..."}
              className="min-w-0 flex-1 rounded-xl bg-input px-4 py-3 text-sm outline-none disabled:cursor-not-allowed disabled:opacity-45"
            />
            <button
              type="submit"
              aria-label="Enviar"
              disabled={locked}
              className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-secondary disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </section>

      <section className="mt-6">
        <h2 className="text-xs font-semibold tracking-[0.2em] uppercase">Movimentações</h2>
        {monthTxs.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Nenhuma movimentação neste mês.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {[...monthTxs].reverse().map((t) => (
              <li
                key={t.id}
                className="card-surface grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{t.category}</p>
                  <p className="text-xs text-muted-foreground capitalize">
                    {t.kind} · {t.date.split("-").reverse().join("/")}
                  </p>
                </div>
                <span className={`shrink-0 text-sm font-bold ${t.kind === "receita" ? "text-success" : "text-destructive"}`}>
                  {t.kind === "receita" ? "+" : "−"} {currency(t.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {locked ? (
        <section className="gold-card mt-7 p-5">
          <div className="flex items-start gap-3">
            <span className="outdo-glyph-box h-11 w-11 shrink-0 text-primary">
              <LockKeyhole className="h-5 w-5" />
            </span>
            <div>
              <p className="font-display text-lg font-extrabold">Libere Controle + IA Financeira</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Registre seus gastos, acompanhe seu saldo e use o módulo completo nas suas próprias finanças.
              </p>
            </div>
          </div>

          {FINANCE_UPGRADE_URL ? (
            <a
              href={FINANCE_UPGRADE_URL}
              className="outdo-primary-button mt-4 flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-sm"
            >
              <span>Liberar módulo</span>
              <ArrowRight className="h-4 w-4" />
            </a>
          ) : (
            <div className="mt-4 rounded-2xl border border-border bg-secondary/70 px-4 py-3 text-center text-xs font-bold text-muted-foreground">
              Compra dentro do app em breve
            </div>
          )}
        </section>
      ) : null}
    </Screen>
  );
}
