import type { ClubEvent, MatchResult } from "@myclub/shared";
import { matchResultMark, recentMatchResults } from "../screens/recentMatchResults";

function match(date: string, result: MatchResult | null, startTime = "15:00", type: ClubEvent["type"] = "match"): ClubEvent {
  return {
    id: `${date}-${startTime}-${result ?? "open"}`,
    name: "Fixture",
    type,
    date,
    startTime,
    location: "Pitch",
    notes: "",
    opponent: "Rivals",
    scoreFor: result ? 1 : null,
    scoreAgainst: result === "loss" ? 2 : result ? 0 : null,
    result,
  };
}

describe("recentMatchResults", () => {
  it("keeps the five newest finished matches and drops open or non-match events", () => {
    const events = [
      match("2026-07-01", "loss"),
      match("2026-12-01", "win", "10:00"),
      match("2026-12-01", "draw", "18:00"),
      match("2026-11-01", null),
      match("2026-10-01", "win", "12:00", "training"),
      match("2026-09-01", "loss"),
      match("2026-08-01", "draw"),
      match("2026-08-20", "win"),
    ];

    expect(recentMatchResults(events).map((event) => event.id)).toEqual([
      "2026-12-01-18:00-draw",
      "2026-12-01-10:00-win",
      "2026-09-01-15:00-loss",
      "2026-08-20-15:00-win",
      "2026-08-01-15:00-draw",
    ]);
  });

  it("maps a result to a win, draw, or loss chip", () => {
    expect(matchResultMark("win")).toEqual({ letter: "W", color: "success", name: "Win" });
    expect(matchResultMark("draw")).toEqual({ letter: "D", color: "default", name: "Draw" });
    expect(matchResultMark("loss")).toEqual({ letter: "L", color: "danger", name: "Loss" });
  });
});
