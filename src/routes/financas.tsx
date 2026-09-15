import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  Bot,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  LockKeyhole,
  Plus,
  Send,
  Trash2,
  TrendingDown,
} from "lucide-react";
import { Screen } from "@/components/Screen";
import { useAccessState } from "@/lib/access-guard";
import { MONTHS, currency, todayKey, uid, useStored } from "@/lib/store";

export const Route = createFileRoute("/financas")({
  head: () => ({
    meta: [
      { title: "Finanças — Outdo" },
      {
        name: "description",
        content: "Registre receitas e gastos conversando com o assistente financeiro do Outdo.",
      },
      { property: "og:title", content: "Finanças — Outdo" },
      {
        property: "og:description",
        content: "Controle gastos, receitas, formas de pagamento e saldo em um só lugar.",
      },
    ],
  }),
  component: Financas,
});

type TxKind = "gasto" | "receita" | "meta";
type Tx = {
  id: string;
  kind: TxKind;
  amount: number;
  category: string;
  description?: string;
  paymentMethod?: string;
  date: string;
  source?: "chat" | "manual";
};

type ChatMessage = {
  id: string;
  role: "user" | "ai";
  text: string;
};

type ParsedTransaction = {
  kind: TxKind;
  amount: number;
  category: string;
  description: string;
  paymentMethod: string;
  date: string;
};

const CHIPS = [
  "Recebi R$ 1.200 de salário",
  "Gastei R$ 300 no mercado, Pix",
  "Resumo do mês",
];

const PAYMENT_METHODS = ["Pix", "Crédito", "Débito", "Dinheiro", "Boleto", "Transferência", "Não informado"];
const FINANCE_UPGRADE_URL = "https://lastlink.com/p/CA05E47C4/checkout-payment/";
const MONEY_VALUE_SOURCE = "(?:\\d{1,3}(?:\\.\\d{3})+(?:,\\d{1,2})?|\\d+\\.\\d{1,2}|\\d+(?:,\\d{1,2})?)";

function normalizeText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function titleCase(value: string) {
  return value
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

function parseMoneyToken(token: string, multiplier = 1) {
  const compact = token.replace(/\s/g, "");
  let value: number;

  if (compact.includes(".") && compact.includes(",")) {
    value = Number(compact.replace(/\./g, "").replace(",", "."));
  } else if (/^\d{1,3}(?:\.\d{3})+$/.test(compact)) {
    value = Number(compact.replace(/\./g, ""));
  } else if (/^\d+\.\d{1,2}$/.test(compact)) {
    value = Number(compact);
  } else {
    value = Number(compact.replace(",", "."));
  }

  return value * multiplier;
}

function extractAmount(text: string) {
  const withoutDates = text.replace(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/g, " ");
  const currencyPattern = new RegExp(`r\\$\\s*(${MONEY_VALUE_SOURCE})(?:\\s*(mil|k))?`, "i");
  const genericPattern = new RegExp(`(${MONEY_VALUE_SOURCE})(?:\\s*(mil|k))?`, "i");
  const match = withoutDates.match(currencyPattern) ?? withoutDates.match(genericPattern);
  if (!match?.[1]) return null;

  const multiplier = match[2] ? 1000 : 1;
  const amount = parseMoneyToken(match[1], multiplier);
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

function inferPaymentMethod(text: string) {
  const q = normalizeText(text);
  if (/\bpix\b/.test(q)) return "Pix";
  if (/credito|cartao de credito/.test(q)) return "Crédito";
  if (/debito|cartao de debito/.test(q)) return "Débito";
  if (/dinheiro|especie/.test(q)) return "Dinheiro";
  if (/boleto/.test(q)) return "Boleto";
  if (/transferencia|ted|doc/.test(q)) return "Transferência";
  if (/cartao/.test(q)) return "Cartão";
  return "Não informado";
}

function inferCategory(text: string, kind: TxKind) {
  const q = normalizeText(text);

  if (kind === "receita") {
    if (/salario|pagamento|holerite|ordenado/.test(q)) return "Salário";
    if (/freela|freelance|servico|cliente/.test(q)) return "Trabalho extra";
    if (/venda|vendi/.test(q)) return "Venda";
    return "Receita";
  }

  if (kind === "meta") return /reserva|emergencia/.test(q) ? "Reserva" : "Meta";
  if (/mercado|supermercado|ifood|restaurante|almoco|janta|lanche|cafe|comida/.test(q)) return "Alimentação";
  if (/uber|\b99\b|gasolina|combustivel|onibus|transporte|estacionamento/.test(q)) return "Transporte";
  if (/aluguel|condominio|luz|energia|agua|internet|moradia/.test(q)) return "Moradia";
  if (/farmacia|remedio|medico|dentista|saude/.test(q)) return "Saúde";
  if (/academia|suplemento|treino/.test(q)) return "Fitness";
  if (/netflix|spotify|youtube|assinatura|streaming|iptv/.test(q)) return "Assinaturas";
  if (/cinema|bar|festa|lazer|show/.test(q)) return "Lazer";
  if (/roupa|tenis|calcado|shopping|renner|loja/.test(q)) return "Compras";
  return "Outros";
}

function inferDescription(text: string, category: string, kind: TxKind) {
  const q = normalizeText(text);
  const descriptions: [RegExp, string][] = [
    [/salario|ordenado|holerite/, "Salário"],
    [/supermercado|mercado/, "Mercado"],
    [/ifood/, "iFood"],
    [/restaurante/, "Restaurante"],
    [/\bcafe\b/, "Café"],
    [/\balmoco\b/, "Almoço"],
    [/\blanche\b/, "Lanche"],
    [/uber/, "Uber"],
    [/gasolina|combustivel/, "Combustível"],
    [/aluguel/, "Aluguel"],
    [/condominio/, "Condomínio"],
    [/internet/, "Internet"],
    [/academia/, "Academia"],
    [/farmacia/, "Farmácia"],
    [/netflix/, "Netflix"],
    [/spotify/, "Spotify"],
    [/youtube/, "YouTube"],
    [/iptv/, "IPTV"],
  ];
  const known = descriptions.find(([pattern]) => pattern.test(q));
  if (known) return known[1];

  const moneyPattern = new RegExp(`(?:r\\$\\s*)?${MONEY_VALUE_SOURCE}(?:\\s*(?:mil|k))?`, "gi");
  const cleaned = text
    .replace(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/g, " ")
    .replace(moneyPattern, " ")
    .replace(/\b(recebi|recebeu|entrou|ganhei|ganhou|salario|gastei|gastou|paguei|pagou|comprei|comprou|reservei|guardei|separei)\b/gi, " ")
    .replace(/\b(pix|credito|d[eé]bito|dinheiro|boleto|transfer[eê]ncia|cart[aã]o|ted|doc)\b/gi, " ")
    .replace(/\b(no|na|nos|nas|em|de|do|da|dos|das|para|pro|pra|pelo|pela|com)\b/gi, " ")
    .replace(/[.,;:!?()[\]{}]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned) return titleCase(cleaned.split(" ").slice(0, 4).join(" "));
  if (kind === "receita" || kind === "meta") return category;
  return category === "Outros" ? "Gasto" : category;
}

function inferKind(text: string): TxKind | null {
  const q = normalizeText(text);
  if (/reservei|guardei|guardar|separei.*reserva|meta/.test(q)) return "meta";
  if (/recebi|entrou|ganhei|caiu.*conta|salario|renda|vendi|venda|pagamento.*cliente/.test(q)) return "receita";
  if (/gastei|paguei|comprei|saiu|debitei|mercado|supermercado|restaurante|cafe|uber|gasolina|aluguel|condominio|academia|farmacia|boleto|pix.*(?:para|pro|pra)/.test(q)) return "gasto";
  return null;
}

function inferDate(text: string) {
  const q = normalizeText(text);
  if (/\bontem\b/.test(q)) {
    const date = new Date();
    date.setDate(date.getDate() - 1);
    return todayKey(date);
  }

  const explicit = text.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (explicit) {
    const day = Number(explicit[1]);
    const month = Number(explicit[2]);
    const rawYear = explicit[3] ? Number(explicit[3]) : new Date().getFullYear();
    const year = rawYear < 100 ? 2000 + rawYear : rawYear;
    const candidate = new Date(year, month - 1, day);
    if (candidate.getFullYear() === year && candidate.getMonth() === month - 1 && candidate.getDate() === day) {
      return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
  }

  return todayKey();
}

function parseTransaction(text: string): ParsedTransaction | null {
  const kind = inferKind(text);
  const amount = extractAmount(text);
  if (!kind || !amount) return null;

  const category = inferCategory(text, kind);
  return {
    kind,
    amount,
    category,
    description: inferDescription(text, category, kind),
    paymentMethod: kind === "gasto" ? inferPaymentMethod(text) : "—",
    date: inferDate(text),
  };
}

function txMonthMatches(tx: Tx, ref: Date) {
  const d = new Date(`${tx.date}T12:00:00`);
  return d.getMonth() === ref.getMonth() && d.getFullYear() === ref.getFullYear();
}

function monthSummary(txs: Tx[]) {
  const sum = (kind: TxKind) => txs.filter((tx) => tx.kind === kind).reduce((total, tx) => total + tx.amount, 0);
  const entrou = sum("receita");
  const saiu = sum("gasto");
  const reservado = sum("meta");
  return { entrou, saiu, reservado, livre: entrou - saiu - reservado };
}

function formatDate(date: string) {
  return date.split("-").reverse().join("/");
}

function WeeklyFlowChart({ txs }: { txs: Tx[] }) {
  const weeks = useMemo(() => {
    const buckets = [
      { label: "1–7", start: 1, end: 7, income: 0, expense: 0 },
      { label: "8–14", start: 8, end: 14, income: 0, expense: 0 },
      { label: "15–21", start: 15, end: 21, income: 0, expense: 0 },
      { label: "22–fim", start: 22, end: 31, income: 0, expense: 0 },
    ];

    txs.forEach((tx) => {
      const day = Number(tx.date.slice(-2));
      const bucket = buckets.find((item) => day >= item.start && day <= item.end);
      if (!bucket) return;
      if (tx.kind === "receita") bucket.income += tx.amount;
      if (tx.kind === "gasto") bucket.expense += tx.amount;
    });

    return buckets;
  }, [txs]);

  const maxValue = Math.max(0, ...weeks.flatMap((week) => [week.income, week.expense]));
  if (maxValue <= 0) {
    return (
      <div className="grid h-36 place-items-center rounded-xl border border-dashed border-border px-4 text-center text-xs text-muted-foreground">
        O gráfico aparece conforme você registra entradas e gastos.
      </div>
    );
  }

  const height = (value: number) => value <= 0 ? 0 : Math.max(8, Math.round((value / maxValue) * 100));

  return (
    <div className="rounded-xl border border-border bg-background/45 px-3 pb-3 pt-4">
      <div className="grid h-36 grid-cols-4 items-end gap-3">
        {weeks.map((week) => (
          <div key={week.label} className="flex h-full flex-col justify-end">
            <div className="flex h-[108px] items-end justify-center gap-1.5">
              <div className="w-3 rounded-t-md bg-success/85 transition-[height]" style={{ height: `${height(week.income)}%` }} title={`Entradas ${currency(week.income)}`} />
              <div className="w-3 rounded-t-md bg-destructive/85 transition-[height]" style={{ height: `${height(week.expense)}%` }} title={`Gastos ${currency(week.expense)}`} />
            </div>
            <p className="mt-2 text-center text-[9px] text-muted-foreground">{week.label}</p>
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-center gap-4 border-t border-border pt-3 text-[9px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-success" /> Entradas</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-destructive" /> Gastos</span>
      </div>
    </div>
  );
}

function Financas() {
  const access = useAccessState();
  const locked = access.ready && !access.finance_ai;
  const [txs, setTxs] = useStored<Tx[]>("finance", []);
  const [chat, setChat] = useStored<ChatMessage[]>("financeChat", []);
  const [ref, setRef] = useState(() => new Date());
  const [form, setForm] = useState<TxKind | null>(null);
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Pix");
  const [input, setInput] = useState("");

  const demoDate = (day: number) =>
    `${ref.getFullYear()}-${String(ref.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  const demoTxs: Tx[] = [
    { id: "demo-1", kind: "receita", amount: 4200, category: "Salário", description: "Salário", paymentMethod: "—", date: demoDate(5) },
    { id: "demo-2", kind: "gasto", amount: 629, category: "Moradia", description: "Aluguel", paymentMethod: "Pix", date: demoDate(7) },
    { id: "demo-3", kind: "gasto", amount: 437, category: "Alimentação", description: "Mercado", paymentMethod: "Crédito", date: demoDate(11) },
    { id: "demo-4", kind: "gasto", amount: 210, category: "Transporte", description: "Combustível", paymentMethod: "Débito", date: demoDate(15) },
    { id: "demo-5", kind: "meta", amount: 500, category: "Reserva", description: "Reserva", paymentMethod: "—", date: demoDate(18) },
  ];

  const sourceTxs = locked ? demoTxs : txs;
  const monthTxs = sourceTxs.filter((tx) => txMonthMatches(tx, ref));
  const { entrou, saiu, reservado, livre } = monthSummary(monthTxs);
  const saldoTotal = sourceTxs.reduce((total, tx) => total + (tx.kind === "receita" ? tx.amount : tx.kind === "gasto" ? -tx.amount : 0), 0);
  const gastos = monthTxs.filter((tx) => tx.kind === "gasto");
  const entradasEReservas = monthTxs.filter((tx) => tx.kind !== "gasto");

  const paymentBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    gastos.forEach((tx) => {
      const method = tx.paymentMethod || "Não informado";
      map.set(method, (map.get(method) ?? 0) + tx.amount);
    });
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [gastos]);

  const appendChat = (messages: ChatMessage[]) => {
    setChat((current) => [...current, ...messages].slice(-80));
  };

  const answerQuestion = (q: string) => {
    const normalized = normalizeText(q);
    const summary = monthSummary(monthTxs);

    if (/economizar|economia|cortar|maior gasto|onde.*gasto/.test(normalized)) {
      const byCategory = new Map<string, number>();
      gastos.forEach((tx) => byCategory.set(tx.category, (byCategory.get(tx.category) ?? 0) + tx.amount));
      const top = [...byCategory.entries()].sort((a, b) => b[1] - a[1])[0];
      if (!top) return "Ainda não há gastos suficientes para eu encontrar um padrão. Pode me dizer algo como “gastei R$ 80 no mercado, Pix”.";
      const saving = top[1] * 0.15;
      return `${top[0]} é sua maior categoria de gasto neste mês, com ${currency(top[1])}. Reduzindo cerca de 15%, você preservaria aproximadamente ${currency(saving)}.`;
    }

    if (/quanto.*gastei|total.*gasto|gastos.*mes/.test(normalized)) {
      return `Você gastou ${currency(summary.saiu)} neste mês. Seu saldo livre está em ${currency(summary.livre)}.`;
    }

    if (/saldo|quanto.*tenho|quanto.*sobrou|resumo|mes/.test(normalized)) {
      return `Neste mês entrou ${currency(summary.entrou)}, saiu ${currency(summary.saiu)} e você separou ${currency(summary.reservado)}. Seu saldo livre do mês está em ${currency(summary.livre)}.`;
    }

    if (/pix|credito|debito|dinheiro|forma.*pagamento/.test(normalized)) {
      const ranking = paymentBreakdown;
      return ranking.length
        ? `Seus gastos por pagamento neste mês: ${ranking.slice(0, 3).map(([method, value]) => `${method} ${currency(value)}`).join(" · ")}.`
        : "Ainda não há gastos registrados neste mês.";
    }

    return "Posso registrar suas movimentações automaticamente e analisar o seu mês. Escreva do seu jeito, por exemplo: “recebi R$ 1.200 de salário” ou “gastei R$ 300 no mercado, Pix”.";
  };

  const ask = (raw: string) => {
    const q = raw.trim();
    if (!q || locked) return;

    const userMessage: ChatMessage = { id: uid(), role: "user", text: q };
    const parsed = parseTransaction(q);

    if (parsed) {
      const tx: Tx = {
        id: uid(),
        kind: parsed.kind,
        amount: parsed.amount,
        category: parsed.category,
        description: parsed.description,
        paymentMethod: parsed.paymentMethod,
        date: parsed.date,
        source: "chat",
      };

      setTxs((current) => [...current, tx]);
      const sameMonth = txMonthMatches(tx, ref);
      const nextFree = sameMonth
        ? livre + (tx.kind === "receita" ? tx.amount : -tx.amount)
        : livre;
      const methodText = tx.kind === "gasto" ? ` · ${tx.paymentMethod || "Não informado"}` : "";
      const action = tx.kind === "receita" ? "Receita registrada" : tx.kind === "meta" ? "Valor reservado" : "Gasto registrado";
      const extra = sameMonth ? ` Saldo livre do mês: ${currency(nextFree)}.` : " A movimentação foi salva na data informada.";

      appendChat([
        userMessage,
        {
          id: uid(),
          role: "ai",
          text: `${action}: ${currency(tx.amount)} em ${tx.description || tx.category}${methodText}.${extra}`,
        },
      ]);
      setInput("");
      return;
    }

    const amountFound = extractAmount(q);
    const looksTransactional = /recebi|entrou|ganhei|salario|gastei|paguei|comprei|reservei|guardei|mercado|uber|aluguel/i.test(normalizeText(q));
    const response = looksTransactional && !amountFound
      ? "Entendi a movimentação, mas faltou o valor. Me diga, por exemplo: “gastei R$ 80 no mercado, Pix”."
      : answerQuestion(q);

    appendChat([userMessage, { id: uid(), role: "ai", text: response }]);
    setInput("");
  };

  const removeTx = (id: string) => {
    if (locked) return;
    setTxs((current) => current.filter((tx) => tx.id !== id));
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
          <p className="mt-1 text-xs text-muted-foreground">Fale o que entrou ou saiu. O Outdo organiza o resto.</p>
        </div>
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary/10 text-primary">
          <CreditCard className="h-5 w-5" />
        </span>
      </div>

      {locked ? (
        <div className="mt-4 rounded-[4px_16px_16px_16px] border border-primary/20 bg-primary/[0.05] p-4">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[3px_11px_11px_11px] bg-primary/10 text-primary">
              <LockKeyhole className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-bold">Explore antes de liberar</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Os números abaixo são uma demonstração. O chat e os seus próprios registros ficam disponíveis ao liberar Controle + IA Financeira.</p>
            </div>
          </div>
        </div>
      ) : null}

      <div className="mt-4 flex items-center justify-center gap-4">
        <button type="button" aria-label="Mês anterior" disabled={locked} onClick={() => setRef(new Date(ref.getFullYear(), ref.getMonth() - 1, 1))} className="disabled:cursor-not-allowed disabled:opacity-35">
          <ChevronLeft className="h-5 w-5 text-muted-foreground" />
        </button>
        <span className="font-semibold">{MONTHS[ref.getMonth()]} {ref.getFullYear()}</span>
        <button type="button" aria-label="Próximo mês" disabled={locked} onClick={() => setRef(new Date(ref.getFullYear(), ref.getMonth() + 1, 1))} className="disabled:cursor-not-allowed disabled:opacity-35">
          <ChevronRight className="h-5 w-5 text-muted-foreground" />
        </button>
      </div>

      <section className="gold-card mt-4 p-4">
        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Disponível no mês</p>
        <div className="mt-1 flex items-end justify-between gap-3">
          <p className="font-display text-3xl font-extrabold">{currency(livre)}</p>
          <p className="pb-1 text-[10px] text-muted-foreground">Saldo total {currency(saldoTotal)}</p>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-border pt-4">
          <div>
            <p className="text-[9px] text-muted-foreground">Entradas</p>
            <p className="mt-1 text-xs font-bold text-success">{currency(entrou)}</p>
          </div>
          <div>
            <p className="text-[9px] text-muted-foreground">Saídas</p>
            <p className="mt-1 text-xs font-bold text-destructive">{currency(saiu)}</p>
          </div>
          <div>
            <p className="text-[9px] text-muted-foreground">Reservado</p>
            <p className="mt-1 text-xs font-bold text-warning">{currency(reservado)}</p>
          </div>
        </div>
      </section>

      <section className="mt-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="outdo-eyebrow">FINANCE / ASSISTANT</p>
            <h2 className="mt-1 font-display text-xl font-extrabold">Chat financeiro</h2>
          </div>
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary"><Bot className="h-4 w-4" /></span>
        </div>

        <div className="gold-card mt-3 p-3.5">
          <p className="text-xs leading-relaxed text-muted-foreground">Digite como você fala. Ex.: <span className="font-semibold text-foreground">“gastei R$ 300 no mercado, Pix”</span>. O valor entra automaticamente no seu controle.</p>

          <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1">
            {CHIPS.map((chip) => (
              <button key={chip} type="button" disabled={locked} onClick={() => ask(chip)} className="shrink-0 rounded-full border border-primary/15 bg-background/55 px-3 py-1.5 text-[10px] text-muted-foreground disabled:cursor-not-allowed disabled:opacity-45">
                {chip}
              </button>
            ))}
          </div>

          {locked ? (
            <ul className="mt-3 space-y-2">
              <li className="ml-auto max-w-[86%] rounded-[14px_14px_3px_14px] bg-secondary px-3 py-2 text-sm">Gastei R$ 300 no mercado, Pix</li>
              <li className="max-w-[92%] rounded-[14px_14px_14px_3px] border border-primary/20 bg-primary/[0.08] px-3 py-2 text-sm">Gasto registrado: R$ 300,00 em Mercado · Pix. Saldo atualizado.</li>
            </ul>
          ) : chat.length ? (
            <ul className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
              {chat.map((message) => (
                <li key={message.id} className={`text-sm leading-relaxed ${message.role === "user" ? "ml-auto max-w-[86%] rounded-[14px_14px_3px_14px] bg-secondary px-3 py-2" : "max-w-[92%] rounded-[14px_14px_14px_3px] border border-primary/20 bg-primary/[0.08] px-3 py-2"}`}>
                  {message.text}
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-3 rounded-xl border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">Seu chat começa aqui. Você não precisa preencher planilha.</div>
          )}

          <form className="mt-3 flex gap-2" onSubmit={(event) => { event.preventDefault(); ask(input); }}>
            <input value={input} disabled={locked} onChange={(event) => setInput(event.target.value)} placeholder={locked ? "Libere o módulo para usar o chat" : "Ex.: recebi R$ 1.200 de salário"} className="min-w-0 flex-1 rounded-xl border border-border bg-input px-4 py-3 text-sm outline-none focus:border-primary/50 disabled:cursor-not-allowed disabled:opacity-45" />
            <button type="submit" aria-label="Enviar" disabled={locked || !input.trim()} className="outdo-primary-button grid h-12 w-12 shrink-0 place-items-center rounded-xl disabled:opacity-35">
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </section>

      <section className="card-surface mt-6 p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="outdo-eyebrow">MÊS</p>
            <h2 className="mt-1 font-display text-lg font-extrabold">Entradas x gastos</h2>
          </div>
          <span className={`text-xs font-bold ${livre >= 0 ? "text-success" : "text-destructive"}`}>{currency(livre)}</span>
        </div>
        <div className="mt-4"><WeeklyFlowChart txs={monthTxs} /></div>
      </section>

      <section className="mt-6">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="outdo-eyebrow">GASTOS</p>
            <h2 className="mt-1 font-display text-lg font-extrabold">Gastos do mês</h2>
          </div>
          <span className="text-[10px] text-muted-foreground">{gastos.length} registros</span>
        </div>

        <div className="card-surface mt-3 overflow-hidden">
          <div className="border-b border-border p-4">
            <p className="text-[10px] text-muted-foreground">Total gasto no mês</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-destructive">{currency(saiu)}</p>
            {paymentBreakdown.length ? (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {paymentBreakdown.slice(0, 4).map(([method, value]) => (
                  <span key={method} className="rounded-full bg-secondary px-2.5 py-1 text-[9px] text-muted-foreground">{method} · {currency(value)}</span>
                ))}
              </div>
            ) : null}
          </div>

          {gastos.length === 0 ? (
            <div className="grid place-items-center px-4 py-10 text-center">
              <TrendingDown className="h-5 w-5 text-primary" />
              <p className="mt-2 text-sm font-semibold">Nenhum gasto registrado.</p>
              <p className="mt-1 text-xs text-muted-foreground">Conte para o chat quando gastar e ele aparece aqui.</p>
            </div>
          ) : (
            <ul>
              {[...gastos].reverse().map((tx, index) => (
                <li key={tx.id} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 ${index ? "border-t border-border" : ""}`}>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{tx.description || tx.category}</p>
                    <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{formatDate(tx.date)} · {tx.paymentMethod || "Não informado"}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="shrink-0 text-sm font-bold">{currency(tx.amount)}</span>
                    {!locked ? (
                      <button type="button" aria-label={`Excluir ${tx.description || tx.category}`} onClick={() => removeTx(tx.id)} className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-destructive">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {!locked ? (
        <section className="mt-5">
          <button type="button" onClick={() => setForm(form ? null : "gasto")} className="flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-secondary py-3 text-xs font-semibold text-muted-foreground">
            <Plus className="h-3.5 w-3.5" /> Registrar manualmente
          </button>

          {form ? (
            <form className="card-surface mt-3 space-y-3 p-4" onSubmit={(event) => {
              event.preventDefault();
              const value = parseMoneyToken(amount);
              if (!Number.isFinite(value) || value <= 0) return;
              setTxs((current) => [...current, {
                id: uid(),
                kind: form,
                amount: value,
                category: category.trim() || (form === "receita" ? "Receita" : form === "meta" ? "Reserva" : "Outros"),
                description: category.trim() || (form === "receita" ? "Receita" : form === "meta" ? "Reserva" : "Gasto"),
                paymentMethod: form === "gasto" ? paymentMethod : "—",
                date: todayKey(),
                source: "manual",
              }]);
              setAmount("");
              setCategory("");
              setPaymentMethod("Pix");
              setForm(null);
            }}>
              <div className="grid grid-cols-3 gap-2">
                {(["gasto", "receita", "meta"] as const).map((kind) => (
                  <button key={kind} type="button" onClick={() => setForm(kind)} className={`rounded-xl border py-2.5 text-[10px] font-semibold ${form === kind ? "border-primary bg-primary/10 text-primary" : "border-border bg-secondary text-muted-foreground"}`}>
                    {kind === "gasto" ? "Gasto" : kind === "receita" ? "Receita" : "Reserva"}
                  </button>
                ))}
              </div>
              <input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" placeholder="Valor (R$)" className="w-full rounded-xl bg-input px-4 py-3 text-sm outline-none" />
              <input value={category} onChange={(event) => setCategory(event.target.value)} placeholder={form === "receita" ? "Ex.: Salário" : form === "meta" ? "Ex.: Reserva de emergência" : "Ex.: Mercado"} className="w-full rounded-xl bg-input px-4 py-3 text-sm outline-none" />
              {form === "gasto" ? (
                <select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)} className="w-full rounded-xl bg-input px-4 py-3 text-sm text-foreground outline-none">
                  {PAYMENT_METHODS.map((method) => <option key={method} value={method}>{method}</option>)}
                </select>
              ) : null}
              <button type="submit" className="outdo-primary-button w-full rounded-xl py-3 text-sm">Registrar</button>
            </form>
          ) : null}
        </section>
      ) : null}

      {entradasEReservas.length ? (
        <section className="mt-6">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="outdo-eyebrow">ENTRADAS</p>
              <h2 className="mt-1 font-display text-lg font-extrabold">Renda e reservas</h2>
            </div>
            <span className="text-xs font-bold text-success">{currency(entrou)}</span>
          </div>
          <ul className="card-surface mt-3 overflow-hidden">
            {[...entradasEReservas].reverse().map((tx, index) => (
              <li key={tx.id} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 ${index ? "border-t border-border" : ""}`}>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{tx.description || tx.category}</p>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">{formatDate(tx.date)} · {tx.kind === "receita" ? "Entrada" : "Reserva"}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className={`shrink-0 text-sm font-bold ${tx.kind === "receita" ? "text-success" : "text-warning"}`}>{tx.kind === "receita" ? "+" : "−"} {currency(tx.amount)}</span>
                  {!locked ? (
                    <button type="button" aria-label={`Excluir ${tx.description || tx.category}`} onClick={() => removeTx(tx.id)} className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-destructive">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {locked ? (
        <section className="gold-card mt-7 p-5">
          <div className="flex items-start gap-3">
            <span className="outdo-glyph-box h-11 w-11 shrink-0 text-primary"><LockKeyhole className="h-5 w-5" /></span>
            <div>
              <p className="font-display text-lg font-extrabold">Libere Controle + IA Financeira</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Registre seus gastos conversando, veja a forma de pagamento, acompanhe o gráfico e receba análises do seu mês.</p>
            </div>
          </div>
          <a href={FINANCE_UPGRADE_URL} className="outdo-primary-button mt-4 flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-sm">
            <span>Liberar módulo</span>
            <ArrowRight className="h-4 w-4" />
          </a>
        </section>
      ) : null}
    </Screen>
  );
}
