import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Bot,
  Check,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Eraser,
  LockKeyhole,
  Pencil,
  Plus,
  ReceiptText,
  Send,
  Trash2,
  TrendingDown,
  X,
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
        content: "Controle gastos, receitas, contas e saldo em um só lugar.",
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
  time?: string;
  source?: "chat" | "manual" | "bill";
  billId?: string;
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
  time: string;
};

type FinanceBill = {
  id: string;
  name: string;
  amount: number;
  valueType: "fixo" | "variavel";
  dueDay: number;
  paymentMethod: string;
  paidMonths: string[];
  order: number;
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

function currentTime() {
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date());
}

function inferTime(text: string) {
  const explicit = text.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (!explicit) return currentTime();
  return `${String(Number(explicit[1])).padStart(2, "0")}:${explicit[2]}`;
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
    time: inferTime(text),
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

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function transactionSortValue(tx: Tx) {
  return `${tx.date} ${tx.time ?? "00:00"}`;
}

function CashDonut({ income, expense, available }: { income: number; expense: number; available: number }) {
  const total = income + expense;
  const incomePct = total > 0 ? (income / total) * 100 : 0;
  const expensePct = total > 0 ? (expense / total) * 100 : 0;

  return (
    <div className="grid gap-4 sm:grid-cols-[170px_minmax(0,1fr)] sm:items-center">
      <div className="relative mx-auto h-[168px] w-[168px]">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" role="img" aria-label="Comparação entre entradas e gastos do mês">
          <circle cx="50" cy="50" r="40" fill="none" className="stroke-secondary" strokeWidth="10" />
          {total > 0 ? (
            <>
              <circle
                cx="50"
                cy="50"
                r="40"
                fill="none"
                pathLength="100"
                className="stroke-success"
                strokeWidth="10"
                strokeLinecap="butt"
                strokeDasharray={`${incomePct} ${100 - incomePct}`}
              />
              <circle
                cx="50"
                cy="50"
                r="40"
                fill="none"
                pathLength="100"
                className="stroke-destructive"
                strokeWidth="10"
                strokeLinecap="butt"
                strokeDasharray={`${expensePct} ${100 - expensePct}`}
                strokeDashoffset={-incomePct}
              />
            </>
          ) : null}
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-[9px] text-muted-foreground">Disponível</p>
            <p className={`mt-1 text-base font-extrabold ${available >= 0 ? "text-foreground" : "text-destructive"}`}>{currency(available)}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-1">
        <div className="rounded-xl border border-border bg-background/45 p-3">
          <div className="flex items-center gap-2 text-[9px] text-muted-foreground"><span className="h-2 w-2 rounded-full bg-success" /> Entradas</div>
          <p className="mt-1 text-sm font-bold text-success">{currency(income)}</p>
        </div>
        <div className="rounded-xl border border-border bg-background/45 p-3">
          <div className="flex items-center gap-2 text-[9px] text-muted-foreground"><span className="h-2 w-2 rounded-full bg-destructive" /> Gastos</div>
          <p className="mt-1 text-sm font-bold text-destructive">{currency(expense)}</p>
        </div>
      </div>
    </div>
  );
}



type ComparisonPeriod = "3" | "6" | "year";
type MonthComparison = ReturnType<typeof monthSummary> & { key: string; label: string };

function MonthlyComparisonChart({ months }: { months: MonthComparison[] }) {
  const series = [
    { key: "entrou", label: "Entradas", color: "bg-success" },
    { key: "saiu", label: "Gastos", color: "bg-destructive" },
    { key: "reservado", label: "Reservas", color: "bg-warning" },
    { key: "livre", label: "Livre", color: "bg-primary" },
  ] as const;
  const values = months.flatMap((month) => series.map((item) => month[item.key]));
  const maximum = Math.max(1, ...values);
  const minimum = Math.min(0, ...values);
  const position = (value: number) => ((maximum - value) / (maximum - minimum)) * 100;
  const zeroPosition = position(0);
  const hasData = values.some((value) => value !== 0);
  const ticks = hasData ? [maximum, maximum / 2, 0, ...(minimum < 0 ? [minimum] : [])] : [0];
  const compact = (value: number) => new Intl.NumberFormat("pt-BR", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);

  return (
    <div className="border-b border-border bg-background/25 px-4 pb-4 pt-5">
      <p className="mb-4 text-[9px] text-muted-foreground">Valores em R$</p>
      <div className="overflow-x-auto pb-2">
        <div
          role="img"
          aria-label={`Comparação financeira de ${months.length} meses. ${months.map((month) => `${month.label}: entradas ${currency(month.entrou)}, gastos ${currency(month.saiu)}, reservas ${currency(month.reservado)}, livre ${currency(month.livre)}`).join(". ")}`}
          className="relative grid grid-cols-[36px_minmax(0,1fr)] pt-2"
          style={months.length > 3 ? { minWidth: 36 + months.length * 76 } : undefined}
        >
          <div aria-hidden="true" className="relative h-48">
            {ticks.map((value) => (
              <span key={value} className="absolute right-2 -translate-y-1/2 whitespace-nowrap text-[9px] tabular-nums text-muted-foreground" style={{ top: `${position(value)}%` }}>{compact(value)}</span>
            ))}
          </div>
          <div aria-hidden="true" className="relative">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-48">
              {ticks.map((value) => (
                <div key={value} className={`absolute inset-x-0 border-t ${value === 0 ? "border-border" : "border-dashed border-border/40"}`} style={{ top: `${position(value)}%` }} />
              ))}
            </div>
            <div className="relative flex">
              {months.map((month) => (
                <div key={month.key} className="min-w-0 flex-1 px-1.5 sm:px-3">
                  <div className="mx-auto flex h-48 max-w-28 gap-1.5">
                    {series.map((item) => {
                      const value = month[item.key];
                      return (
                        <div key={item.key} className="relative h-full min-w-0 flex-1" title={`${month.label} · ${item.label}: ${currency(value)}`}>
                          <div
                            className={`absolute inset-x-0 ${value < 0 ? "rounded-b-md" : "rounded-t-md"} ${item.key === "livre" && value < 0 ? "bg-destructive/60" : item.color} transition-[height,top] duration-500 ease-out motion-reduce:transition-none`}
                            style={{
                              top: `${value >= 0 ? position(value) : zeroPosition}%`,
                              height: `${Math.abs(position(value) - zeroPosition)}%`,
                            }}
                          />
                          {value === 0 ? <div className={`absolute inset-x-0 h-px ${item.color} opacity-50`} style={{ top: `${zeroPosition}%` }} /> : null}
                        </div>
                      );
                    })}
                  </div>
                  <p className="mt-3 whitespace-nowrap text-center text-[10px] font-semibold text-muted-foreground">{month.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      {months.length > 3 ? <p className="mt-1 text-center text-[9px] text-muted-foreground">Deslize para comparar todos os meses.</p> : null}
      {!hasData ? <p className="mt-2 text-center text-[10px] text-muted-foreground">Registre movimentações para comparar seus meses.</p> : null}
      <div className="mt-4 flex flex-wrap gap-2 border-t border-border/60 pt-4">
        {series.map((item) => (
          <span key={item.key} className="flex items-center gap-1.5 rounded-full border border-border bg-secondary/45 px-2.5 py-1.5 text-[10px] font-semibold">
            <span className={`h-2 w-2 rounded-full ${item.color}`} />
            {item.label}
          </span>
        ))}
      </div>
    </div>
  );
}

function Financas() {
  const access = useAccessState();
  const locked = access.ready && !access.finance_ai;
  const [txs, setTxs] = useStored<Tx[]>("finance", []);
  const [chat, setChat] = useStored<ChatMessage[]>("financeChat", []);
  const [bills, setBills] = useStored<FinanceBill[]>("financeBills", []);
  const [ref, setRef] = useState(() => new Date());
  const [comparisonPeriod, setComparisonPeriod] = useState<ComparisonPeriod>("3");
  const [comparisonSelection, setComparisonSelection] = useState<{ scope: string; keys: string[] }>({ scope: "", keys: [] });
  const [form, setForm] = useState<TxKind | null>(null);
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Pix");
  const [input, setInput] = useState("");
  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  const [editAmount, setEditAmount] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editPaymentMethod, setEditPaymentMethod] = useState("Pix");
  const [billFormOpen, setBillFormOpen] = useState(false);
  const [editingBillId, setEditingBillId] = useState<string | null>(null);
  const [billName, setBillName] = useState("");
  const [billAmount, setBillAmount] = useState("");
  const [billValueType, setBillValueType] = useState<FinanceBill["valueType"]>("fixo");
  const [billDueDay, setBillDueDay] = useState("10");
  const [billPaymentMethod, setBillPaymentMethod] = useState("Pix");

  const demoDate = (day: number) =>
    `${ref.getFullYear()}-${String(ref.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  const demoTxs: Tx[] = [
    { id: "demo-1", kind: "receita", amount: 4200, category: "Salário", description: "Salário", paymentMethod: "—", date: demoDate(5), time: "08:15" },
    { id: "demo-2", kind: "gasto", amount: 629, category: "Moradia", description: "Aluguel", paymentMethod: "Pix", date: demoDate(7), time: "09:42" },
    { id: "demo-3", kind: "gasto", amount: 437, category: "Alimentação", description: "Mercado", paymentMethod: "Crédito", date: demoDate(11), time: "18:20" },
    { id: "demo-4", kind: "gasto", amount: 210, category: "Transporte", description: "Combustível", paymentMethod: "Débito", date: demoDate(15), time: "14:10" },
    { id: "demo-5", kind: "meta", amount: 500, category: "Reserva", description: "Reserva", paymentMethod: "—", date: demoDate(18), time: "10:00" },
  ];

  const demoBills: FinanceBill[] = [
    { id: "bill-demo-1", name: "Internet", amount: 110, valueType: "fixo", dueDay: 20, paymentMethod: "Pix", paidMonths: [monthKey(ref)], order: 0 },
    { id: "bill-demo-2", name: "Academia", amount: 180, valueType: "fixo", dueDay: 2, paymentMethod: "Pix", paidMonths: [], order: 1 },
    { id: "bill-demo-3", name: "Fatura", amount: 720, valueType: "variavel", dueDay: 10, paymentMethod: "Pix", paidMonths: [monthKey(ref)], order: 2 },
  ];

  const sourceTxs = locked ? demoTxs : txs;
  const sourceBills = locked ? demoBills : bills;
  const currentMonthKey = monthKey(ref);
  const monthTxs = sourceTxs.filter((tx) => txMonthMatches(tx, ref));
  const { entrou, saiu, reservado, livre } = monthSummary(monthTxs);
  const saldoTotal = sourceTxs.reduce((total, tx) => total + (tx.kind === "receita" ? tx.amount : tx.kind === "gasto" ? -tx.amount : 0), 0);
  const gastos = monthTxs.filter((tx) => tx.kind === "gasto").sort((a, b) => transactionSortValue(b).localeCompare(transactionSortValue(a)));
  const entradasEReservas = monthTxs.filter((tx) => tx.kind !== "gasto").sort((a, b) => transactionSortValue(b).localeCompare(transactionSortValue(a)));
  const orderedBills = [...sourceBills].sort((a, b) => a.order - b.order);
  const openBills = orderedBills.filter((bill) => !bill.paidMonths?.includes(currentMonthKey));
  const totalBills = orderedBills.reduce((sum, bill) => sum + bill.amount, 0);
  const openBillsValue = openBills.reduce((sum, bill) => sum + bill.amount, 0);

  const paymentBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    gastos.forEach((tx) => {
      const method = tx.paymentMethod || "Não informado";
      map.set(method, (map.get(method) ?? 0) + tx.amount);
    });
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [gastos]);

  const comparisonMonths = useMemo(() => {
    return Array.from({ length: 12 }, (_, index) => {
      const date = new Date(ref.getFullYear(), ref.getMonth() - (11 - index), 1);
      const summary = monthSummary(sourceTxs.filter((tx) => txMonthMatches(tx, date)));
      return {
        key: monthKey(date),
        label: `${(MONTHS[date.getMonth()] ?? "").slice(0, 3)}/${String(date.getFullYear()).slice(-2)}`,
        ...summary,
      };
    });
  }, [ref, sourceTxs]);

  const comparisonScope = `${monthKey(ref)}-${comparisonPeriod}`;
  const presetMonths = comparisonPeriod === "year"
    ? comparisonMonths.filter((month) => month.key.startsWith(`${ref.getFullYear()}-`))
    : comparisonMonths.slice(-Number(comparisonPeriod));
  const selectedMonthKeys = comparisonSelection.scope === comparisonScope
    ? comparisonSelection.keys
    : presetMonths.map((month) => month.key);
  const comparison = comparisonMonths.filter((month) => selectedMonthKeys.includes(month.key));

  const toggleComparisonMonth = (key: string) => {
    setComparisonSelection((current) => {
      const keys = current.scope === comparisonScope ? current.keys : presetMonths.map((month) => month.key);
      if (keys.includes(key) && keys.length === 1) return current;
      return { scope: comparisonScope, keys: keys.includes(key) ? keys.filter((item) => item !== key) : [...keys, key] };
    });
  };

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
      return paymentBreakdown.length
        ? `Seus gastos por pagamento neste mês: ${paymentBreakdown.slice(0, 3).map(([method, value]) => `${method} ${currency(value)}`).join(" · ")}.`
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
        time: parsed.time,
        source: "chat",
      };

      setTxs((current) => [...current, tx]);
      const sameMonth = txMonthMatches(tx, ref);
      const nextFree = sameMonth ? livre + (tx.kind === "receita" ? tx.amount : -tx.amount) : livre;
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
    if (editingTxId === id) setEditingTxId(null);
  };

  const beginEditTx = (tx: Tx) => {
    setEditingTxId(tx.id);
    setEditAmount(String(tx.amount).replace(".", ","));
    setEditDescription(tx.description || tx.category);
    setEditPaymentMethod(tx.paymentMethod || "Pix");
  };

  const saveEditTx = (tx: Tx) => {
    const value = parseMoneyToken(editAmount);
    if (!Number.isFinite(value) || value <= 0) return;
    const description = editDescription.trim() || tx.description || tx.category;
    setTxs((current) => current.map((item) => item.id === tx.id ? {
      ...item,
      amount: value,
      description,
      category: item.category === "Outros" ? description : item.category,
      ...(item.kind === "gasto" ? { paymentMethod: editPaymentMethod } : {}),
    } : item));
    setEditingTxId(null);
  };

  const resetBillForm = () => {
    setEditingBillId(null);
    setBillName("");
    setBillAmount("");
    setBillValueType("fixo");
    setBillDueDay("10");
    setBillPaymentMethod("Pix");
  };

  const openNewBill = () => {
    resetBillForm();
    setBillFormOpen(true);
  };

  const beginEditBill = (bill: FinanceBill) => {
    setEditingBillId(bill.id);
    setBillName(bill.name);
    setBillAmount(String(bill.amount).replace(".", ","));
    setBillValueType(bill.valueType);
    setBillDueDay(String(bill.dueDay));
    setBillPaymentMethod(bill.paymentMethod);
    setBillFormOpen(true);
  };

  const saveBill = () => {
    const value = parseMoneyToken(billAmount);
    const dueDay = Math.min(31, Math.max(1, Number(billDueDay)));
    if (!billName.trim() || !Number.isFinite(value) || value <= 0 || !Number.isFinite(dueDay)) return;

    if (editingBillId) {
      setBills((current) => current.map((bill) => bill.id === editingBillId ? {
        ...bill,
        name: billName.trim(),
        amount: value,
        valueType: billValueType,
        dueDay,
        paymentMethod: billPaymentMethod,
      } : bill));
      setTxs((current) => current.map((tx) => tx.billId === editingBillId && txMonthMatches(tx, ref) ? {
        ...tx,
        amount: value,
        description: billName.trim(),
        paymentMethod: billPaymentMethod,
      } : tx));
    } else {
      setBills((current) => [...current, {
        id: uid(),
        name: billName.trim(),
        amount: value,
        valueType: billValueType,
        dueDay,
        paymentMethod: billPaymentMethod,
        paidMonths: [],
        order: current.length,
      }]);
    }

    resetBillForm();
    setBillFormOpen(false);
  };

  const toggleBillPaid = (bill: FinanceBill) => {
    if (locked) return;
    const paid = bill.paidMonths?.includes(currentMonthKey) ?? false;

    setBills((current) => current.map((item) => item.id === bill.id ? {
      ...item,
      paidMonths: paid
        ? (item.paidMonths ?? []).filter((key) => key !== currentMonthKey)
        : [...(item.paidMonths ?? []), currentMonthKey],
    } : item));

    if (paid) {
      setTxs((current) => current.filter((tx) => !(tx.billId === bill.id && txMonthMatches(tx, ref))));
      return;
    }

    setTxs((current) => {
      const alreadyExists = current.some((tx) => tx.billId === bill.id && txMonthMatches(tx, ref));
      if (alreadyExists) return current;
      const now = new Date();
      const isCurrentMonth = now.getFullYear() === ref.getFullYear() && now.getMonth() === ref.getMonth();
      const day = isCurrentMonth ? now.getDate() : Math.min(bill.dueDay, new Date(ref.getFullYear(), ref.getMonth() + 1, 0).getDate());
      const date = `${ref.getFullYear()}-${String(ref.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      return [...current, {
        id: uid(),
        kind: "gasto",
        amount: bill.amount,
        category: "Conta",
        description: bill.name,
        paymentMethod: bill.paymentMethod,
        date,
        time: currentTime(),
        source: "bill",
        billId: bill.id,
      }];
    });
  };

  const removeBill = (bill: FinanceBill) => {
    if (locked) return;
    setBills((current) => current.filter((item) => item.id !== bill.id));
    setTxs((current) => current.filter((tx) => tx.billId !== bill.id));
  };

  const moveBill = (bill: FinanceBill, direction: -1 | 1) => {
    if (locked) return;
    const sorted = [...bills].sort((a, b) => a.order - b.order);
    const index = sorted.findIndex((item) => item.id === bill.id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= sorted.length) return;
    const other = sorted[target];
    if (!other) return;
    setBills((current) => current.map((item) => {
      if (item.id === bill.id) return { ...item, order: other.order };
      if (item.id === other.id) return { ...item, order: bill.order };
      return item;
    }));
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
          <div className="flex items-center gap-2">
            {!locked && chat.length ? (
              <button type="button" aria-label="Limpar chat financeiro" title="Limpar chat" onClick={() => setChat([])} className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-secondary text-muted-foreground hover:text-destructive">
                <Eraser className="h-4 w-4" />
              </button>
            ) : null}
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary"><Bot className="h-4 w-4" /></span>
          </div>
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
          <span className={`text-xs font-bold ${livre >= 0 ? "text-success" : "text-destructive"}`}>{livre >= 0 ? "Positivo" : "Negativo"}</span>
        </div>
        <div className="mt-4"><CashDonut income={entrou} expense={saiu} available={livre} /></div>
      </section>

      <section className="card-surface mt-6 p-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="outdo-eyebrow">CONTAS</p>
            <h2 className="mt-1 font-display text-lg font-extrabold">Contas do mês</h2>
          </div>
          {!locked ? (
            <button type="button" onClick={openNewBill} className="inline-flex items-center gap-1 rounded-xl bg-success px-3 py-2 text-[10px] font-bold text-black">
              <Plus className="h-3.5 w-3.5" /> Nova conta
            </button>
          ) : null}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-border bg-background/45 p-3">
            <p className="text-[9px] text-muted-foreground">Total do mês</p>
            <p className="mt-1 text-sm font-bold">{currency(totalBills)}</p>
          </div>
          <div className="rounded-xl border border-border bg-background/45 p-3">
            <p className="text-[9px] text-muted-foreground">Em aberto · {openBills.length} {openBills.length === 1 ? "conta" : "contas"}</p>
            <p className="mt-1 text-sm font-bold text-destructive">{currency(openBillsValue)}</p>
          </div>
        </div>

        {billFormOpen && !locked ? (
          <div className="mt-3 space-y-3 rounded-xl border border-border bg-background/55 p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold">{editingBillId ? "Editar conta" : "Nova conta"}</p>
              <button type="button" aria-label="Fechar" onClick={() => { resetBillForm(); setBillFormOpen(false); }} className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground"><X className="h-4 w-4" /></button>
            </div>
            <input value={billName} onChange={(event) => setBillName(event.target.value)} placeholder="Nome da conta" className="w-full rounded-xl bg-input px-4 py-3 text-sm outline-none" />
            <input value={billAmount} onChange={(event) => setBillAmount(event.target.value)} inputMode="decimal" placeholder="Valor (R$)" className="w-full rounded-xl bg-input px-4 py-3 text-sm outline-none" />
            <div className="grid grid-cols-2 gap-2">
              {(["fixo", "variavel"] as const).map((type) => (
                <button key={type} type="button" onClick={() => setBillValueType(type)} className={`rounded-xl border py-2.5 text-[10px] font-semibold ${billValueType === type ? "border-primary bg-primary/10 text-primary" : "border-border bg-secondary text-muted-foreground"}`}>
                  {type === "fixo" ? "Valor fixo" : "Valor variável"}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input value={billDueDay} onChange={(event) => setBillDueDay(event.target.value)} inputMode="numeric" placeholder="Dia vencimento" className="w-full rounded-xl bg-input px-4 py-3 text-sm outline-none" />
              <select value={billPaymentMethod} onChange={(event) => setBillPaymentMethod(event.target.value)} className="w-full rounded-xl bg-input px-3 py-3 text-sm text-foreground outline-none">
                {PAYMENT_METHODS.filter((method) => method !== "Não informado").map((method) => <option key={method} value={method}>{method}</option>)}
              </select>
            </div>
            <button type="button" onClick={saveBill} className="outdo-primary-button w-full rounded-xl py-3 text-sm">Salvar conta</button>
          </div>
        ) : null}

        {orderedBills.length ? (
          <ul className="mt-3 overflow-hidden rounded-xl border border-border bg-background/45">
            {orderedBills.map((bill, index) => {
              const paid = bill.paidMonths?.includes(currentMonthKey) ?? false;
              return (
                <li key={bill.id} className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-3 py-3 ${index ? "border-t border-border" : ""}`}>
                  <button type="button" disabled={locked} aria-label={paid ? `Marcar ${bill.name} como pendente` : `Marcar ${bill.name} como paga`} onClick={() => toggleBillPaid(bill)} className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border ${paid ? "border-success bg-success text-black" : "border-border text-muted-foreground"}`}>
                    {paid ? <Check className="h-4 w-4" /> : null}
                  </button>
                  <div className="min-w-0">
                    <p className={`truncate text-sm font-semibold ${paid ? "text-muted-foreground line-through" : ""}`}>{bill.name}</p>
                    <p className="mt-0.5 truncate text-[9px] text-muted-foreground">Vence dia {bill.dueDay} · {bill.paymentMethod} · {bill.valueType === "fixo" ? "Fixo" : "Variável"}</p>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <span className="mr-1 whitespace-nowrap text-xs font-bold">{currency(bill.amount)}</span>
                    {!locked ? (
                      <>
                        <button type="button" aria-label="Mover conta para cima" onClick={() => moveBill(bill, -1)} disabled={index === 0} className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground disabled:opacity-25"><ArrowUp className="h-3 w-3" /></button>
                        <button type="button" aria-label="Mover conta para baixo" onClick={() => moveBill(bill, 1)} disabled={index === orderedBills.length - 1} className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground disabled:opacity-25"><ArrowDown className="h-3 w-3" /></button>
                        <button type="button" aria-label={`Editar ${bill.name}`} onClick={() => beginEditBill(bill)} className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground hover:bg-secondary"><Pencil className="h-3 w-3" /></button>
                        <button type="button" aria-label={`Excluir ${bill.name}`} onClick={() => removeBill(bill)} className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-destructive"><Trash2 className="h-3 w-3" /></button>
                      </>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="mt-3 grid place-items-center rounded-xl border border-border bg-background/45 px-4 py-8 text-center">
            <ReceiptText className="h-5 w-5 text-primary" />
            <p className="mt-2 text-sm font-semibold">Nenhuma conta cadastrada.</p>
            <p className="mt-1 text-xs text-muted-foreground">Cadastre internet, academia, fatura e outras contas que se repetem.</p>
          </div>
        )}
      </section>

      <section className="card-surface mt-6 p-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="outdo-eyebrow">GASTOS</p>
            <h2 className="mt-1 font-display text-lg font-extrabold">Gastos do mês</h2>
          </div>
          <span className="text-[10px] text-muted-foreground">{gastos.length} registros</span>
        </div>

        <div className="mt-4 overflow-hidden rounded-xl border border-border bg-background/45">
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
              {gastos.map((tx, index) => (
                <li key={tx.id} className={index ? "border-t border-border" : ""}>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{tx.description || tx.category}</p>
                      <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{formatDate(tx.date)}{tx.time ? ` · ${tx.time}` : ""} · {tx.paymentMethod || "Não informado"}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="shrink-0 text-sm font-bold">{currency(tx.amount)}</span>
                      {!locked ? (
                        <>
                          <button type="button" aria-label={`Editar ${tx.description || tx.category}`} onClick={() => beginEditTx(tx)} className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"><Pencil className="h-3.5 w-3.5" /></button>
                          <button type="button" aria-label={`Excluir ${tx.description || tx.category}`} onClick={() => removeTx(tx.id)} className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>
                        </>
                      ) : null}
                    </div>
                  </div>
                  {editingTxId === tx.id ? (
                    <div className="border-t border-border bg-background/35 p-3">
                      <div className="grid grid-cols-2 gap-2">
                        <input value={editAmount} onChange={(event) => setEditAmount(event.target.value)} inputMode="decimal" placeholder="Valor" className="rounded-xl bg-input px-3 py-2.5 text-sm outline-none" />
                        <select value={editPaymentMethod} onChange={(event) => setEditPaymentMethod(event.target.value)} className="rounded-xl bg-input px-3 py-2.5 text-sm text-foreground outline-none">
                          {PAYMENT_METHODS.map((method) => <option key={method} value={method}>{method}</option>)}
                        </select>
                      </div>
                      <input value={editDescription} onChange={(event) => setEditDescription(event.target.value)} placeholder="Descrição" className="mt-2 w-full rounded-xl bg-input px-3 py-2.5 text-sm outline-none" />
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <button type="button" onClick={() => setEditingTxId(null)} className="rounded-xl border border-border py-2.5 text-xs font-semibold text-muted-foreground">Cancelar</button>
                        <button type="button" onClick={() => saveEditTx(tx)} className="rounded-xl bg-primary py-2.5 text-xs font-bold text-primary-foreground">Salvar</button>
                      </div>
                    </div>
                  ) : null}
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
                time: currentTime(),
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

      <section className="card-surface mt-6 p-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="outdo-eyebrow">ENTRADAS</p>
              <h2 className="mt-1 font-display text-lg font-extrabold">Rendas e reservas</h2>
            </div>
            <CreditCard className="h-5 w-5 text-primary" />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-border bg-background/45 p-3">
              <p className="text-[9px] text-muted-foreground">Entradas no mês</p>
              <p className="mt-1 text-sm font-bold text-success">{currency(entrou)}</p>
            </div>
            <div className="rounded-xl border border-border bg-background/45 p-3">
              <p className="text-[9px] text-muted-foreground">Em reservas</p>
              <p className="mt-1 text-sm font-bold text-warning">{currency(reservado)}</p>
            </div>
          </div>

          {entradasEReservas.length ? (
          <ul className="mt-3 overflow-hidden rounded-xl border border-border bg-background/45">
            {entradasEReservas.map((tx, index) => (
              <li key={tx.id} className={index ? "border-t border-border" : ""}>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{tx.description || tx.category}</p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">{formatDate(tx.date)}{tx.time ? ` · ${tx.time}` : ""} · {tx.kind === "receita" ? "Entrada" : "Reserva"}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className={`shrink-0 text-sm font-bold ${tx.kind === "receita" ? "text-success" : "text-warning"}`}>{tx.kind === "receita" ? "+" : "−"} {currency(tx.amount)}</span>
                    {!locked ? (
                      <>
                        <button type="button" aria-label={`Editar ${tx.description || tx.category}`} onClick={() => beginEditTx(tx)} className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"><Pencil className="h-3.5 w-3.5" /></button>
                        <button type="button" aria-label={`Excluir ${tx.description || tx.category}`} onClick={() => removeTx(tx.id)} className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>
                      </>
                    ) : null}
                  </div>
                </div>
                {editingTxId === tx.id ? (
                  <div className="border-t border-border bg-background/35 p-3">
                    <div className="grid grid-cols-1 gap-2">
                      <input value={editAmount} onChange={(event) => setEditAmount(event.target.value)} inputMode="decimal" placeholder="Valor" className="rounded-xl bg-input px-3 py-2.5 text-sm outline-none" />
                      <input value={editDescription} onChange={(event) => setEditDescription(event.target.value)} placeholder="Descrição" className="rounded-xl bg-input px-3 py-2.5 text-sm outline-none" />
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <button type="button" onClick={() => setEditingTxId(null)} className="rounded-xl border border-border py-2.5 text-xs font-semibold text-muted-foreground">Cancelar</button>
                      <button type="button" onClick={() => saveEditTx(tx)} className="rounded-xl bg-primary py-2.5 text-xs font-bold text-primary-foreground">Salvar</button>
                    </div>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
          ) : (
            <div className="mt-3 grid place-items-center rounded-xl border border-border bg-background/45 px-4 py-8 text-center">
              <CreditCard className="h-5 w-5 text-primary" />
              <p className="mt-2 text-sm font-semibold">Nenhuma renda ou reserva registrada.</p>
              <p className="mt-1 text-xs text-muted-foreground">Registre pelo chat ou use o lançamento manual.</p>
            </div>
          )}
        </section>

      <section className="mt-6">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="outdo-eyebrow">COMPARAR</p>
            <h2 className="mt-1 font-display text-lg font-extrabold">Últimos meses</h2>
          </div>
          <span className="text-[10px] text-muted-foreground">{comparison.length} {comparison.length === 1 ? "mês" : "meses"}</span>
        </div>
        <div className="card-surface mt-3 overflow-hidden">
          <div className="border-b border-border p-4">
            <p className="text-[10px] text-muted-foreground">Período</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(["3", "6", "year"] as const).map((period) => {
                const selected = comparisonPeriod === period && comparisonSelection.scope !== comparisonScope;
                return (
                  <button
                    key={period}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setComparisonPeriod(period);
                      setComparisonSelection({ scope: "", keys: [] });
                    }}
                    className={`rounded-full border px-3 py-2 text-[10px] font-semibold transition-colors ${selected ? "border-primary bg-primary/10 text-primary" : "border-border bg-secondary/45 text-muted-foreground hover:text-foreground"}`}
                  >
                    {period === "year" ? `Ano de ${ref.getFullYear()}` : `Últimos ${period} meses`}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1" aria-label="Meses da comparação">
              {[...comparisonMonths].reverse().map((month) => (
                <button
                  key={month.key}
                  type="button"
                  aria-label={`Comparar ${month.label}`}
                  aria-pressed={selectedMonthKeys.includes(month.key)}
                  onClick={() => toggleComparisonMonth(month.key)}
                  className={`shrink-0 rounded-full px-3 py-2 text-[10px] font-semibold transition-colors ${selectedMonthKeys.includes(month.key) ? "bg-primary text-primary-foreground" : "bg-secondary/60 text-muted-foreground hover:text-foreground"}`}
                >
                  {month.label}
                </button>
              ))}
            </div>
          </div>
          <MonthlyComparisonChart months={comparison} />
          {comparison.map((item, index) => (
            <div key={item.key} className={`grid grid-cols-[auto_1fr] gap-3 px-4 py-3 ${index ? "border-t border-border" : ""}`}>
              <div className="w-12 text-xs font-bold">{item.label}</div>
              <div className="grid min-w-0 grid-cols-2 gap-x-3 gap-y-2 text-right sm:grid-cols-4">
                <div className="min-w-0"><p className="text-[9px] text-muted-foreground">Entradas</p><p className="mt-0.5 break-words text-[11px] font-bold tabular-nums text-success">{currency(item.entrou)}</p></div>
                <div className="min-w-0"><p className="text-[9px] text-muted-foreground">Gastos</p><p className="mt-0.5 break-words text-[11px] font-bold tabular-nums text-destructive">{currency(item.saiu)}</p></div>
                <div className="min-w-0"><p className="text-[9px] text-muted-foreground">Reservas</p><p className="mt-0.5 break-words text-[11px] font-bold tabular-nums text-warning">{currency(item.reservado)}</p></div>
                <div className="min-w-0"><p className="text-[9px] text-muted-foreground">Livre</p><p className={`mt-0.5 break-words text-[11px] font-bold tabular-nums ${item.livre >= 0 ? "text-primary" : "text-destructive"}`}>{currency(item.livre)}</p></div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {locked ? (
        <section className="gold-card mt-7 p-5">
          <div className="flex items-start gap-3">
            <span className="outdo-glyph-box h-11 w-11 shrink-0 text-primary"><LockKeyhole className="h-5 w-5" /></span>
            <div>
              <p className="font-display text-lg font-extrabold">Libere Controle + IA Financeira</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Registre seus gastos conversando, acompanhe contas, formas de pagamento e a evolução do seu dinheiro.</p>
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

