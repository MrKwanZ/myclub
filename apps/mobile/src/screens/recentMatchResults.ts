import type { ClubEvent, MatchResult } from "@myclub/shared";

export type ResultMark = {
  letter: "W" | "D" | "L";
  color: "success" | "default" | "danger";
  name: "Win" | "Draw" | "Loss";
};

/** Chip label for a finished match: green W, grey D, or red L. */
export function matchResultMark(result: MatchResult): ResultMark {
  if (result === "win") return { letter: "W", color: "success", name: "Win" };
  if (result === "loss") return { letter: "L", color: "danger", name: "Loss" };
  return { letter: "D", color: "default", name: "Draw" };
}

/** Newest finished matches first, capped at the five most recent. */
export function recentMatchResults(
  events: readonly ClubEvent[],
  limit = 5,
): Array<ClubEvent & { result: MatchResult }> {
  return [...events]
    .filter((event): event is ClubEvent & { result: MatchResult } => event.type === "match" && event.result != null)
    .sort((a, b) => b.date.localeCompare(a.date) || b.startTime.localeCompare(a.startTime))
    .slice(0, limit);
}
