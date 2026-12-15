"use client";

import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { yearResultPieData, yearResultSlices, type YearResultSlice } from "./yearResults";

type MonthlyBalanceDatum = { label: string; balance: number };

export function MonthlyBalanceBarChart({ data }: { data: MonthlyBalanceDatum[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <XAxis dataKey="label" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
        <YAxis tick={{ fontSize: 12 }} tickLine={false} axisLine={false} width={48} />
        <Tooltip />
        <Bar dataKey="balance" fill="#1aae39" radius={[6, 6, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

type FlowDatum = { label: string; income: number; expense: number };

export function IncomeExpenseBarChart({ data }: { data: FlowDatum[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <XAxis dataKey="label" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
        <YAxis tick={{ fontSize: 12 }} tickLine={false} axisLine={false} width={48} />
        <Tooltip />
        <Bar dataKey="income" name="Income" fill="#1aae39" radius={[4, 4, 0, 0]} isAnimationActive={false} />
        <Bar dataKey="expense" name="Expense" fill="#d31515" radius={[4, 4, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

function YearResultTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload?: YearResultSlice }>;
}) {
  const slice = payload?.[0]?.payload;
  if (!active || !slice) return null;
  return <div className="year-result-tooltip">{slice.gamesLabel}</div>;
}

export function YearResultsPieChart({
  wins,
  draws,
  losses,
}: {
  wins: number;
  draws: number;
  losses: number;
}) {
  const slices = yearResultSlices(wins, draws, losses);
  const pieData = yearResultPieData(slices);

  return (
    <div className="year-result" data-testid="year-results-chart">
      <div className="year-result-pie">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={pieData}
              dataKey="value"
              nameKey="name"
              innerRadius="55%"
              outerRadius="85%"
              paddingAngle={0}
              isAnimationActive={false}
            >
              {pieData.map((entry) => (
                <Cell key={entry.name} fill={entry.fill} />
              ))}
            </Pie>
            <Tooltip content={<YearResultTooltip />} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="year-result-legend" aria-label="Yearly result legend">
        {slices.map((slice) => (
          <li key={slice.name}>
            <span className="year-result-swatch" style={{ background: slice.fill }} />
            {slice.name}
          </li>
        ))}
      </ul>
    </div>
  );
}