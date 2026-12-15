/** DESIGN.md sticker colors for the dashboard income and expense trend. */
export const incomeExpenseTrendColors = {
  income: "#1aae39",
  expense: "#793400",
} as const;

export type IncomeExpenseTrendKey = keyof typeof incomeExpenseTrendColors;

export type IncomeExpenseTrendLine = {
  key: IncomeExpenseTrendKey;
  name: "Income" | "Expense";
  stroke: string;
};

/** Income uses accent-green and expense uses accent-orange-deep. */
export function incomeExpenseTrendLines(): IncomeExpenseTrendLine[] {
  return [
    { key: "income", name: "Income", stroke: incomeExpenseTrendColors.income },
    { key: "expense", name: "Expense", stroke: incomeExpenseTrendColors.expense },
  ];
}

/** Short month tick for a "Jan 2026" axis label so 12 months fit beside the bar chart. */
export function incomeExpenseTrendTick(label: string) {
  const month = label.trim().split(/\s+/)[0];
  return month || label;
}
