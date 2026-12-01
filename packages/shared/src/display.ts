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

/** Formats a balance or transaction amount as a whole-dollar USD value. */
export function formatUsdInteger(raw: string | number | null | undefined): string | null {
  if (raw == null || raw === "") return null;
  const amount = typeof raw === "number" ? raw : Number(String(raw).trim());
  if (!Number.isFinite(amount)) return null;
  return new Intl.NumberFormat("en-US", usdIntegerCurrencyFormat).format(amount);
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
