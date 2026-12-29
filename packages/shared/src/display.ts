import { formatLongDate } from "./dates";

/** Dashboard heading from the viewer's local time, for example "Good morning, Alex". */
export function dashboardGreeting(name: string, now = new Date()) {
  const hour = now.getHours();
  const period = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  const who = name.trim();
  return who ? `Good ${period}, ${who}` : `Good ${period}`;
}

/** Score color on a finished match: green for a win, red for a loss, default for a draw. */
export function scoreResultClass(result: string | null | undefined) {
  if (result === "win") return "score-win";
  if (result === "loss") return "score-loss";
  return undefined;
}

export const incomingEventTitle = "Incoming Event";

/** Toast body for the next club event. Players who have not replied get a reminder on the end. */
export function incomingEventMessage(
  event: { name: string; date: string; startTime: string },
  remindReply = false,
) {
  const name = event.name.trim() || "the event";
  const when = `${formatLongDate(event.date)}, ${event.startTime}`;
  let message = `Incoming ${name} on ${when}.`;
  if (remindReply) message += " Please reply your availability";
  return message;
}

/** Whole-dollar USD with a dollar sign, for example "$1,000". */
export const usdIntegerCurrencyFormat: Intl.NumberFormatOptions = {
  style: "currency",
  currency: "USD",
  currencyDisplay: "narrowSymbol",
  currencySign: "standard",
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
};

/** Whole-dollar USD with accounting sign (negative values bracketed, e.g. "($1,000)"). */
export const usdAccountingCurrencyFormat: Intl.NumberFormatOptions = {
  ...usdIntegerCurrencyFormat,
  currencySign: "accounting",
};

/** Formats a balance or transaction amount as a whole-dollar USD value. */
export function formatUsdInteger(raw: string | number | null | undefined): string | null {
  if (raw == null || raw === "") return null;
  const amount = typeof raw === "number" ? raw : Number(String(raw).trim());
  if (!Number.isFinite(amount)) return null;
  return new Intl.NumberFormat("en-US", usdIntegerCurrencyFormat).format(amount);
}

/** Formats a balance as whole-dollar USD with negative values bracketed in parentheses. */
export function formatUsdAccounting(raw: string | number | null | undefined): string | null {
  if (raw == null || raw === "") return null;
  const amount = typeof raw === "number" ? raw : Number(String(raw).trim());
  if (!Number.isFinite(amount)) return null;
  const normalized = Math.round(amount) === 0 ? 0 : amount;
  return new Intl.NumberFormat("en-US", usdAccountingCurrencyFormat).format(normalized);
}

/** True when a linked player still owes an RSVP for the event. */
export function shouldRemindEventReply(
  role: string | null,
  playerLinked: boolean,
  status: string | null | undefined,
) {
  const unanswered = !status || status === "unanswered";
  return role === "player" && playerLinked && unanswered;
}

export interface MonthlyBalancePoint {
  month: string;
  label: string;
  balance: number;
}

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function nextMonthKey(month: string) {
  const [year, monthNum] = month.split("-").map(Number);
  return monthKey(new Date(year, monthNum, 1));
}

function monthlyBalancePoint(month: string, balance: number): MonthlyBalancePoint {
  const [year, monthNum] = month.split("-").map(Number);
  const label = new Date(year, monthNum - 1, 1).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });
  return { month, label, balance };
}

/** Monthly bars: each month carries the previous balance and adds income minus expense, through the current month. */
export function monthlyBalances(
  transactions: { date: string; type: "income" | "expense"; amount: string }[],
  now = new Date(),
): MonthlyBalancePoint[] {
  const netByMonth = new Map<string, number>();
  for (const tx of transactions) {
    if (!/^\d{4}-\d{2}/.test(tx.date)) continue;
    const month = tx.date.slice(0, 7);
    const amount = Number(tx.amount);
    if (!Number.isFinite(amount)) continue;
    const cents = Math.round(amount * 100);
    const delta = tx.type === "income" ? cents : -cents;
    netByMonth.set(month, (netByMonth.get(month) ?? 0) + delta);
  }
  if (netByMonth.size === 0) return [];

  const recorded = Array.from(netByMonth.keys()).sort((a, b) => a.localeCompare(b));
  const first = recorded[0];
  const lastRecorded = recorded[recorded.length - 1];
  const current = monthKey(now);
  const last = current > lastRecorded ? current : lastRecorded;

  const points: MonthlyBalancePoint[] = [];
  let carriedCents = 0;
  for (let month = first; month <= last; month = nextMonthKey(month)) {
    carriedCents += netByMonth.get(month) ?? 0;
    points.push(monthlyBalancePoint(month, carriedCents / 100));
  }
  return points;
}

export interface Last12MonthFlowPoint {
  month: string;
  label: string;
  income: number;
  expense: number;
}

export interface Last12MonthsOverview {
  months: Last12MonthFlowPoint[];
  balance: number;
}

/** Income and expense per month over the last 12 months ending at `now`, plus the 12-month net balance. */
export function last12MonthsIncomeExpense(
  transactions: { date: string; type: "income" | "expense"; amount: string }[],
  now = new Date(),
): Last12MonthsOverview {
  const anchorYear = now.getFullYear();
  const anchorMonth = now.getMonth();
  const buckets = new Map<string, { incomeCents: number; expenseCents: number }>();
  const months: Last12MonthFlowPoint[] = [];

  for (let offset = 11; offset >= 0; offset -= 1) {
    const date = new Date(anchorYear, anchorMonth - offset, 1);
    const year = date.getFullYear();
    const monthNum = date.getMonth() + 1;
    const month = `${year}-${String(monthNum).padStart(2, "0")}`;
    const label = date.toLocaleDateString("en-US", {
      month: "short",
      year: "numeric",
    });
    const bucket = { incomeCents: 0, expenseCents: 0 };
    buckets.set(month, bucket);
    months.push({ month, label, income: 0, expense: 0 });
  }

  for (const tx of transactions) {
    if (!/^\d{4}-\d{2}/.test(tx.date)) continue;
    const bucket = buckets.get(tx.date.slice(0, 7));
    if (!bucket) continue;
    const amount = Number(tx.amount);
    if (!Number.isFinite(amount)) continue;
    const cents = Math.round(amount * 100);
    if (tx.type === "income") bucket.incomeCents += cents;
    else bucket.expenseCents += cents;
  }

  let balanceCents = 0;
  for (const point of months) {
    const bucket = buckets.get(point.month)!;
    point.income = bucket.incomeCents / 100;
    point.expense = bucket.expenseCents / 100;
    balanceCents += bucket.incomeCents - bucket.expenseCents;
  }

  return { months, balance: balanceCents / 100 };
}

/** Keep the most recent six months of a chronological monthly series. */
export function recentSixMonths<T>(months: T[]): T[] {
  return months.slice(-6);
}

/** Returns the most recent transactions sorted by date descending, then id descending. */
export function recentTransactions<T extends { date: string; id: string }>(
  transactions: T[],
  limit = 5,
): T[] {
  return [...transactions]
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
    .slice(0, limit);
}
