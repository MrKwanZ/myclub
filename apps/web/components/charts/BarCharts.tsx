"use client";

import {
  Bar,
  BarChart,
  Cell,
  Pie,
  Legend,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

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

const resultColors = ["#1aae39", "#8a8a8a", "#d31515"] as const;

export function YearResultsPieChart({
  wins,
  draws,
  losses,
}: {
  wins: number;
  draws: number;
  losses: number;
}) {
  const data = [
    { name: "Wins", value: wins },
    { name: "Draws", value: draws },
    { name: "Losses", value: losses },
  ].filter((row) => row.value > 0);

  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          innerRadius="55%"
          outerRadius="85%"
          paddingAngle={0}
          isAnimationActive={false}
        >
          {data.map((entry, index) => (
            <Cell key={entry.name} fill={resultColors[index % resultColors.length]} />
          ))}
        </Pie>
        <Tooltip />
        <Legend verticalAlign="bottom" align="center" />
      </PieChart>
    </ResponsiveContainer>
  );
}