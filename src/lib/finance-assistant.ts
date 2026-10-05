type Kind = "gasto" | "receita" | "meta";
export type FinanceEntry = {
  kind: Kind;
  amount: number;
  category: string;
  description?: string;
  paymentMethod?: string;
  date: string;
  time?: string;
};
export type FinanceTransaction = FinanceEntry & {
  description: string;
  paymentMethod: string;
  time: string;
};
type Interpretation =
  | { type: "transactions"; transactions: FinanceTransaction[] }
  | { type: "question" }
  | { type: "clarify"; message: string; context: string | null }
  | { type: "notice"; message: string };

const MONEY = String.raw`(?:\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+\.\d{1,2}|\d+(?:,\d{1,2})?)`;
const INCOME =
  /\b(recebi|recebido|recebimento|receita|entrada|entrou|ganhei|caiu|salario|renda|vendi|venda|me pagaram)\b/;
const EXPENSE = /\b(gastei|gasto|gastos|paguei|pago|comprei|saiu|saida|despesa|debitei)\b/;
const RESERVE = /\b(reservei|reserva|reservar|guardei|guardar|separei|poupei|investi|aportei)\b/;
const INCOME_ACTION = /\b(recebi|entrou|ganhei|caiu|vendi|me pagaram|recebido)\b/;
const EXPENSE_ACTION = /\b(gastei|paguei|comprei|saiu|debitei)\b/;
const RESERVE_ACTION = /\b(reservei|guardei|separei|poupei|investi|aportei)\b/;
const CATEGORIES: [RegExp, string][] = [
  [
    /\b(mercado|supermercado|ifood|restaurante|almoco|janta|lanche|cafe|comida|padaria|delivery|alimentacao)\b/,
    "Alimentação",
  ],
  [/\b(uber|99|gasolina|combustivel|onibus|transporte|estacionamento)\b/, "Transporte"],
  [/\b(aluguel|condominio|luz|energia|agua|internet|moradia)\b/, "Moradia"],
  [/\b(farmacia|remedio|medico|dentista|saude)\b/, "Saúde"],
  [/\b(academia|suplemento|treino|fitness)\b/, "Fitness"],
  [/\b(netflix|spotify|youtube|assinatura|assinaturas|streaming|iptv)\b/, "Assinaturas"],
  [/\b(cinema|bar|festa|lazer|show)\b/, "Lazer"],
  [/\b(roupa|tenis|calcado|shopping|renner|loja|compras)\b/, "Compras"],
];
const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
const money = (value: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
const dateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export function parseMoneyToken(token: string, multiplier = 1) {
  const compact = token.replace(/\s/g, "");
  const value =
    compact.includes(",") || /^\d{1,3}(?:\.\d{3})+$/.test(compact)
      ? Number(compact.replace(/\./g, "").replace(",", "."))
      : Number(compact);
  return value * multiplier;
}

export function currentTime() {
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date());
}

function withoutDates(text: string) {
  return text
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, " ")
    .replace(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/g, " ")
    .replace(/\b\d{1,2}(?::[0-5]\d|h(?:[0-5]\d)?)(?:\s*h)?\b/gi, " ")
    .replace(/\bdia\s+\d{1,2}\b/gi, " ")
    .replace(/\b(?:h[aá]|faz)\s+\d+\s+dias?\b/gi, " ")
    .replace(/\buber\s+99\b/gi, "Uber")
    .replace(/\d+(?:[.,]\d+)?\s*%/g, " ");
}

function amounts(text: string) {
  return [
    ...withoutDates(text).matchAll(new RegExp(`(?:r\\$\\s*)?(${MONEY})(?:\\s*(mil|k)\\b)?`, "gi")),
  ].map((match) => parseMoneyToken(match[1]!, match[2] ? 1000 : 1));
}

function kindOf(text: string): Kind | null {
  const q = normalize(text).replace(/−|–/g, "-");
  const signed = q.match(
    /^\s*(?:anot[ae]|registr[ae]|adicione|adicionar|lanc[ae])?\s*([+-])\s*(?:r\$\s*)?\d/,
  );
  if (signed) return signed[1] === "+" ? "receita" : "gasto";
  if (RESERVE_ACTION.test(q)) return "meta";
  if (INCOME_ACTION.test(q)) return "receita";
  if (EXPENSE_ACTION.test(q)) return "gasto";
  if (RESERVE.test(q)) return "meta";
  if (INCOME.test(q)) return "receita";
  if (EXPENSE.test(q) || /\bpix\b.*\b(para|pro|pra)\b/.test(q)) return "gasto";
  if (CATEGORIES.some(([pattern]) => pattern.test(q))) return "gasto";
  return null;
}

function paymentOf(text: string) {
  const q = normalize(text);
  if (/\bpix\b/.test(q)) return "Pix";
  if (/\bcredito\b/.test(q)) return "Crédito";
  if (/\bdebito\b/.test(q)) return "Débito";
  if (/\b(dinheiro|especie)\b/.test(q)) return "Dinheiro";
  if (/\bboleto\b/.test(q)) return "Boleto";
  if (/\b(transferencia|ted|doc)\b/.test(q)) return "Transferência";
  if (/\bcartao\b/.test(q)) return "Cartão";
  return "Não informado";
}

function categoryOf(text: string, kind: Kind) {
  const q = normalize(text);
  if (kind === "receita") {
    if (/\b(salario|holerite|ordenado)\b/.test(q)) return "Salário";
    if (/\b(freela|freelance|servico|cliente)\b/.test(q)) return "Trabalho extra";
    return /\b(vendi|venda)\b/.test(q) ? "Venda" : "Receita";
  }
  if (kind === "meta") return /\b(investi|aportei)\b/.test(q) ? "Investimento" : "Reserva";
  return CATEGORIES.find(([pattern]) => pattern.test(q))?.[1] ?? "Outros";
}

function descriptionOf(text: string, category: string, kind: Kind) {
  const cleaned = withoutDates(text)
    .replace(new RegExp(`(?:r\\$\\s*)?${MONEY}(?:\\s*(?:mil|k)\\b)?`, "gi"), " ")
    .replace(
      /\b(recebi|recebido|recebimento|receita|entrada|entrou|ganhei|caiu|vendi|venda|gastei|gasto|paguei|comprei|saida|saída|despesa|debitei|reservei|guardei|separei|poupei|investi|aportei|anota|anote|registra|registre|adiciona|adicione|adicionar|lanca|lança|lance|hoje|ontem|anteontem)\b/gi,
      " ",
    )
    .replace(
      /\b(pix|cr[eé]dito|d[eé]bito|dinheiro|boleto|transfer[eê]ncia|cart[aã]o|ted|doc)\b/gi,
      " ",
    )
    .replace(
      /\b(no|na|nos|nas|em|de|do|da|dos|das|para|pro|pra|pelo|pela|com|por|via|às|as|eu|um|uma|reais)\b/gi,
      " ",
    )
    .replace(/[+\-−–.,;:!?()[\]{}]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return kind === "gasto" && category === "Outros" ? "Gasto" : category;
  const label = cleaned.split(" ").slice(0, 6).join(" ");
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function dateOf(text: string, now: Date): string | null {
  const dayOnly = text.match(/\bdia\s+(\d{1,2})\b/i);
  const iso = text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  const explicit = text.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (iso || explicit || dayOnly) {
    const day = Number(iso ? iso[3] : explicit ? explicit[1] : dayOnly![1]),
      month = Number(iso ? iso[2] : explicit ? explicit[2] : now.getMonth() + 1);
    let year = Number(iso ? iso[1] : (explicit?.[3] ?? now.getFullYear()));
    if (year < 100) year += 2000;
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
      ? dateKey(date)
      : null;
  }
  const q = normalize(text),
    ago = q.match(/\b(?:ha|faz)\s+(\d+)\s+dias?\b/);
  const offset = ago ? Number(ago[1]) : /\banteontem\b/.test(q) ? 2 : /\bontem\b/.test(q) ? 1 : 0;
  const date = new Date(now);
  date.setDate(date.getDate() - offset);
  return dateKey(date);
}

function isQuestion(text: string) {
  const q = normalize(text);
  return (
    /\?$/.test(q) ||
    /^(quanto|qual|quais|como|onde|quando|posso|consigo|mostre|mostrar|me mostre|me mostra|me diga|resumo|saldo|balanco|extrato|relatorio|compare|comparar|ultimos lancamentos|contas pendentes|maiores gastos|total)\b/.test(
      q,
    ) ||
    /\b(economizar|economia|cortar gastos)\b/.test(q) ||
    /^(meus gastos|minhas receitas|minhas entradas|minhas reservas)\b/.test(q) ||
    /^(gastos|receitas|entradas|reservas)\s+(de|do|da|em|por|hoje|ontem|neste|este|ultimos)\b/.test(
      q,
    )
  );
}

export function interpretFinanceMessage(
  raw: string,
  pending: string | null = null,
  now = new Date(),
): Interpretation {
  const q = normalize(raw.trim());
  if (/^(cancelar|cancela|esquece|deixa pra la)$/.test(q))
    return { type: "notice", message: "Certo. Nenhuma movimentação foi registrada." };
  if (isQuestion(raw)) return { type: "question" };
  if (
    /\b(nao|nunca)\b/.test(q) ||
    /\b(vou|irei|pretendo|se eu|quero comprar|quero gastar|quero receber)\b/.test(q)
  )
    return {
      type: "notice",
      message:
        "Não registrei essa mensagem como movimentação realizada. Para lançar, diga o que aconteceu: “recebi 250” ou “gastei 80 no mercado”.",
    };
  if (/^(apague|apaga|exclua|excluir|remova|remover|corrija|corrigir|altere)\b/.test(q))
    return {
      type: "notice",
      message:
        "Para corrigir ou excluir um lançamento, use os botões de editar ou excluir ao lado dele. Não alterei seus registros.",
    };
  let text = raw.trim();
  if (pending && (!kindOf(text) || amounts(text).length === 0)) text = `${pending} ${text}`;
  const clauses = text
    .replace(/−|–/g, "-")
    .split(
      /[;\n]+|\s+e\s+(?=(?:recebi|entrou|ganhei|gastei|paguei|comprei|reservei|guardei|mercado|uber|aluguel)\b)|\s+(?=[+-]\s*(?:r\$\s*)?\d)/i,
    )
    .map((part) => part.trim())
    .filter(Boolean);
  const transactions: FinanceTransaction[] = [];
  for (const clause of clauses) {
    const clauseText = normalize(clause);
    const actionCount = [INCOME_ACTION, EXPENSE_ACTION, RESERVE_ACTION].filter((pattern) =>
      pattern.test(clauseText),
    ).length;
    const sign = clauseText.match(/^\s*([+-])/);
    if (
      actionCount > 1 ||
      (sign?.[1] === "+" && EXPENSE_ACTION.test(clauseText)) ||
      (sign?.[1] === "-" && INCOME_ACTION.test(clauseText))
    ) {
      return {
        type: "clarify",
        context: null,
        message:
          "Essa movimentação mistura entrada e saída. Não registrei nada. Separe os lançamentos ou confirme se o valor entrou, saiu ou foi reservado.",
      };
    }
    const kind = kindOf(clause),
      found = amounts(clause);
    if (found.length > 1 || /\b\d+\s*(?:parcelas|x)\b/i.test(clause))
      return {
        type: "clarify",
        context: null,
        message:
          "Há mais de um valor nessa movimentação. Envie cada lançamento separado por ponto e vírgula, por exemplo: “recebi 250; gastei 80 no mercado”. Para parcelas, informe o valor efetivamente pago.",
      };
    if (!kind || found.length === 0) {
      if (clauses.length > 1)
        return {
          type: "clarify",
          context: null,
          message:
            "Uma das movimentações ficou incompleta. Não salvei nenhuma. Informe o tipo e o valor de cada uma, separados por ponto e vírgula.",
        };
      if (kind)
        return {
          type: "clarify",
          context: text,
          message: "Qual foi o valor? Pode responder só o número, por exemplo: “250”.",
        };
      if (found.length === 1)
        return {
          type: "clarify",
          context: text,
          message: `Esse valor (${money(found[0]!)}) entrou, saiu ou foi reservado? Responda “receita”, “gasto” ou “reserva”.`,
        };
      return {
        type: "notice",
        message:
          "Pode escrever “+250”, “recebi 250”, “-80 mercado” ou “reservei 100”. Também respondo perguntas como “quanto gastei no mercado?” e “como foi o mês passado?”.",
      };
    }
    const amount = found[0]!;
    if (!Number.isFinite(amount) || amount <= 0)
      return {
        type: "clarify",
        context: null,
        message: "Informe um valor maior que zero para registrar a movimentação.",
      };
    const date = dateOf(clause, now);
    if (!date)
      return {
        type: "clarify",
        context: null,
        message:
          "Essa data não é válida. Confira o dia e o mês e envie novamente. Não registrei a movimentação.",
      };
    const category = categoryOf(clause, kind),
      time = clause.match(/\b([01]?\d|2[0-3])(?::|h)([0-5]\d)\b/);
    transactions.push({
      kind,
      amount: Math.round(amount * 100) / 100,
      category,
      description: descriptionOf(clause, category, kind),
      paymentMethod: kind === "gasto" ? paymentOf(clause) : "—",
      date,
      time: time ? `${time[1]!.padStart(2, "0")}:${time[2]}` : currentTime(),
    });
  }
  return transactions.length
    ? { type: "transactions", transactions }
    : { type: "notice", message: "Escreva uma movimentação ou uma pergunta sobre suas finanças." };
}

function totals(entries: FinanceEntry[]) {
  const sum = (kind: Kind) =>
    entries
      .filter((entry) => entry.kind === kind)
      .reduce((total, entry) => total + entry.amount, 0);
  const income = sum("receita"),
    expense = sum("gasto"),
    reserved = sum("meta");
  return { income, expense, reserved, available: income - expense - reserved };
}

export function answerFinanceQuestion(
  raw: string,
  entries: FinanceEntry[],
  bills: { name: string; amount: number; paidMonths: string[] }[],
  ref: Date,
  now = new Date(),
) {
  const q = normalize(raw);
  let start = new Date(ref.getFullYear(), ref.getMonth(), 1),
    end = new Date(ref.getFullYear(), ref.getMonth() + 1, 0);
  const names = [
    "janeiro",
    "fevereiro",
    "marco",
    "abril",
    "maio",
    "junho",
    "julho",
    "agosto",
    "setembro",
    "outubro",
    "novembro",
    "dezembro",
  ];
  const namedMonth = names.findIndex((name) => new RegExp(`\\b${name}\\b`).test(q));
  const lastDays = q.match(/\bultimos\s+(\d{1,3})\s+dias\b/);
  const dated = raw.match(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b|\b\d{4}-\d{2}-\d{2}\b/);
  if (namedMonth >= 0) {
    const year = Number(q.match(/\b(20\d{2})\b/)?.[1] ?? ref.getFullYear());
    start = new Date(year, namedMonth, 1);
    end = new Date(year, namedMonth + 1, 0);
  } else if (dated) {
    const date = dateOf(raw, now);
    if (!date)
      return "Essa data não é válida. Confira o dia e o mês para consultar seus registros.";
    start = new Date(`${date}T12:00:00`);
    end = new Date(start);
  } else if (/\b(mes passado|mes anterior)\b/.test(q)) {
    start = new Date(ref.getFullYear(), ref.getMonth() - 1, 1);
    end = new Date(ref.getFullYear(), ref.getMonth(), 0);
  } else if (/\b(hoje|ontem|anteontem)\b/.test(q)) {
    start = new Date(now);
    start.setDate(start.getDate() - (/\banteontem\b/.test(q) ? 2 : /\bontem\b/.test(q) ? 1 : 0));
    end = new Date(start);
  } else if (lastDays) {
    const days = Number(lastDays[1]);
    if (days < 1 || days > 365) return "Consulte um período entre 1 e 365 dias.";
    start = new Date(now);
    start.setDate(start.getDate() - (days - 1));
    end = new Date(now);
  } else if (/\bsemana\b/.test(q)) {
    start = new Date(now);
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    if (/\bsemana passada\b/.test(q)) {
      start.setDate(start.getDate() - 7);
      end = new Date(start);
      end.setDate(end.getDate() + 6);
    } else {
      end = new Date(now);
    }
  } else if (/\b(mes atual|este mes)\b/.test(q)) {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
    end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  }
  const period =
    dateKey(start) === dateKey(end)
      ? `no dia ${start.toLocaleDateString("pt-BR")}`
      : lastDays
        ? `nos últimos ${Number(lastDays[1])} dias`
        : /\bsemana\b/.test(q)
          ? `de ${start.toLocaleDateString("pt-BR")} a ${end.toLocaleDateString("pt-BR")}`
          : `em ${start.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}`;
  const filtered = entries.filter(
    (entry) => entry.date >= dateKey(start) && entry.date <= dateKey(end),
  );
  const summary = totals(filtered),
    expenses = filtered.filter((entry) => entry.kind === "gasto");
  if (/\b(compare|comparar|comparacao)\b/.test(q)) {
    const month = (offset: number) =>
      totals(
        entries.filter(
          (entry) =>
            entry.date >= dateKey(new Date(ref.getFullYear(), ref.getMonth() + offset, 1)) &&
            entry.date <= dateKey(new Date(ref.getFullYear(), ref.getMonth() + offset + 1, 0)),
        ),
      );
    const current = month(0),
      previous = month(-1),
      delta = current.expense - previous.expense;
    return `No mês selecionado, os gastos foram ${money(current.expense)}, contra ${money(previous.expense)} no mês anterior. ${delta === 0 ? "O valor gasto foi igual." : `Você gastou ${money(Math.abs(delta))} ${delta > 0 ? "a mais" : "a menos"}.`} Saldo livre: ${money(current.available)}.`;
  }
  if (/\b(contas|boletos|pendencias)\b/.test(q)) {
    const open = bills.filter((bill) => !bill.paidMonths?.includes(dateKey(start).slice(0, 7)));
    return open.length
      ? `Contas pendentes no mês de referência: ${open.map((bill) => `${bill.name} (${money(bill.amount)})`).join(" · ")}. Total: ${money(open.reduce((sum, bill) => sum + bill.amount, 0))}.`
      : "Não há contas pendentes no mês de referência.";
  }
  if (/\b(ultimos lancamentos|extrato)\b/.test(q)) {
    const recent = [...filtered]
      .sort((a, b) => `${b.date} ${b.time ?? ""}`.localeCompare(`${a.date} ${a.time ?? ""}`))
      .slice(0, 5);
    return recent.length
      ? `Últimos lançamentos ${period}: ${recent.map((entry) => `${entry.date.split("-").reverse().join("/")} · ${entry.description || entry.category} · ${entry.kind === "receita" ? "+" : "−"}${money(entry.amount)}`).join("; ")}.`
      : `Não há lançamentos ${period}.`;
  }
  if (/\b(economizar|economia|cortar|maior|maiores|onde)\b/.test(q)) {
    const categories = new Map<string, number>();
    expenses.forEach((entry) =>
      categories.set(entry.category, (categories.get(entry.category) ?? 0) + entry.amount),
    );
    const ranked = [...categories.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
    return ranked.length
      ? `Seus maiores gastos ${period}: ${ranked.map(([category, value]) => `${category}: ${money(value)} (${Math.round((value / summary.expense) * 100)}% dos gastos)`).join(" · ")}. Comece revisando essas categorias.`
      : `Não há gastos registrados ${period} para comparar.`;
  }
  if (/\b(recebi|entrou|receitas|entradas|ganhei|renda)\b/.test(q)) {
    const incomeCategory = /\bsalario\b/.test(q)
      ? "Salário"
      : /\b(freela|freelance|cliente)\b/.test(q)
        ? "Trabalho extra"
        : /\bvendas?\b/.test(q)
          ? "Venda"
          : null;
    const incoming = filtered.filter(
      (entry) => entry.kind === "receita" && (!incomeCategory || entry.category === incomeCategory),
    );
    return `Entrou ${money(incoming.reduce((sum, entry) => sum + entry.amount, 0))}${incomeCategory ? ` de ${incomeCategory.toLowerCase()}` : ""} ${period}.`;
  }
  if (/\b(reservas|reservado|reservei|guardei|separei|investido)\b/.test(q))
    return `Você reservou ${money(summary.reserved)} ${period}. Saldo livre: ${money(summary.available)}.`;
  const category = CATEGORIES.find(([pattern]) => pattern.test(q)),
    method = paymentOf(q);
  if (
    category ||
    (method !== "Não informado" && /\b(gastei|gasto|gastos|paguei|pagamento)\b/.test(q))
  ) {
    const term = category ? q.match(category[0])![0] : "";
    const selected = expenses.filter(
      (entry) =>
        (!category ||
          (term === normalize(category[1])
            ? entry.category === category[1]
            : category[0].test(normalize(entry.description ?? "")) &&
              normalize(entry.description ?? "").includes(term))) &&
        (method === "Não informado" ||
          (method === "Cartão"
            ? ["Cartão", "Crédito", "Débito"].includes(entry.paymentMethod ?? "")
            : entry.paymentMethod === method)),
    );
    return `Você gastou ${money(selected.reduce((sum, entry) => sum + entry.amount, 0))}${category ? ` em ${term}` : ""}${method !== "Não informado" ? ` por ${method}` : ""} ${period}, em ${selected.length} ${selected.length === 1 ? "lançamento" : "lançamentos"}.`;
  }
  if (/\b(gastei|gastos|total gasto|paguei)\b/.test(q))
    return `Você gastou ${money(summary.expense)} ${period}. Saldo livre: ${money(summary.available)}.`;
  if (/\bsaldo total\b/.test(q))
    return `Seu saldo total registrado é ${money(entries.reduce((sum, entry) => sum + (entry.kind === "receita" ? entry.amount : entry.kind === "gasto" ? -entry.amount : 0), 0))}. Esse saldo inclui o dinheiro reservado; o saldo livre desconta as reservas.`;
  if (/\b(forma|formas|pagamento|pix|credito|debito)\b/.test(q)) {
    const methods = new Map<string, number>();
    expenses.forEach((entry) => {
      const label = entry.paymentMethod || "Não informado";
      methods.set(label, (methods.get(label) ?? 0) + entry.amount);
    });
    return methods.size
      ? `Gastos por pagamento ${period}: ${[...methods.entries()]
          .sort((a, b) => b[1] - a[1])
          .map(([label, value]) => `${label}: ${money(value)}`)
          .join(" · ")}.`
      : `Não há gastos registrados ${period}.`;
  }
  return `Resumo ${period}: entrou ${money(summary.income)}, saiu ${money(summary.expense)} e você reservou ${money(summary.reserved)}. Saldo livre: ${money(summary.available)}.`;
}
