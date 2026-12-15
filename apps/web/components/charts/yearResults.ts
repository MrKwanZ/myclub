export const yearResultFills = {
  Wins: "#1aae39",
  Draws: "#8a8a8a",
  Losses: "#d31515",
} as const;

export type YearResultName = keyof typeof yearResultFills;

export type YearResultSlice = {
  name: YearResultName;
  value: number;
  fill: string;
  gamesLabel: string;
};

function gamesLabel(kind: "win" | "draw" | "loss", count: number) {
  const noun = count === 1 ? "game" : "games";
  return `${count} ${kind} ${noun}`;
}

function nonNegative(value: number) {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

export function yearResultSlices(wins: number, draws: number, losses: number): YearResultSlice[] {
  const counts = {
    Wins: nonNegative(wins),
    Draws: nonNegative(draws),
    Losses: nonNegative(losses),
  } as const;
  return [
    { name: "Wins", value: counts.Wins, fill: yearResultFills.Wins, gamesLabel: gamesLabel("win", counts.Wins) },
    { name: "Draws", value: counts.Draws, fill: yearResultFills.Draws, gamesLabel: gamesLabel("draw", counts.Draws) },
    {
      name: "Losses",
      value: counts.Losses,
      fill: yearResultFills.Losses,
      gamesLabel: gamesLabel("loss", counts.Losses),
    },
  ];
}

/** Slices with a count can be drawn. Zero counts stay in the legend only. */
export function yearResultPieData(slices: YearResultSlice[]) {
  return slices.filter((slice) => slice.value > 0);
}
