type ClubStatPlayer = { id: string; name: string; total: number };

export type FinishedMatch = {
  result: string | null;
  scoreFor: number | null;
  scoreAgainst: number | null;
};

export type ClubPerformance = {
  matchesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  winRatio: number;
  goalsScored: number;
  goalsConceded: number;
  averageScoringRatio: number;
  averageConcededRatio: number;
};

export interface ClubStats extends ClubPerformance {
  period: string;
  topScorers: ClubStatPlayer[];
  topAssists: ClubStatPlayer[];
}

function round1(value: number) {
  return Math.round(value * 10) / 10;
}

/** Club results for a finished-match list. Ratios are 0 when no matches have been played. */
export function clubPerformance(matches: FinishedMatch[]): ClubPerformance {
  const finished = matches.filter(
    (match) => match.result === "win" || match.result === "draw" || match.result === "loss",
  );
  const matchesPlayed = finished.length;
  const wins = finished.filter((match) => match.result === "win").length;
  const draws = finished.filter((match) => match.result === "draw").length;
  const losses = finished.filter((match) => match.result === "loss").length;
  const goalsScored = finished.reduce((sum, match) => sum + (match.scoreFor ?? 0), 0);
  const goalsConceded = finished.reduce((sum, match) => sum + (match.scoreAgainst ?? 0), 0);
  return {
    matchesPlayed,
    wins,
    draws,
    losses,
    winRatio: matchesPlayed === 0 ? 0 : round1((wins / matchesPlayed) * 100),
    goalsScored,
    goalsConceded,
    averageScoringRatio: matchesPlayed === 0 ? 0 : round1(goalsScored / matchesPlayed),
    averageConcededRatio: matchesPlayed === 0 ? 0 : round1(goalsConceded / matchesPlayed),
  };
}
