"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { incomeExpenseTrendLines, incomeExpenseTrendTick } from "./incomeExpenseTrend";
import { yearResultPieData, yearResultSlices, type YearResultSlice } from "./yearResults";

type MonthlyBalanceDatum = { label: string; balance: number };

const compactAmount = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumSignificantDigits: 3,
});
const financeMargin = { top: 12, right: 14, left: 0, bottom: 0 };
const balanceSeries = [{ key: "balance", name: "Balance", stroke: "#1aae39" }];
const flowSeries = incomeExpenseTrendLines();

function FinanceAxes() {
  return (
    <>
      <CartesianGrid stroke="var(--hairline)" strokeDasharray="3 3" />
      <XAxis
        dataKey="label"
        tick={{ fontSize: 11 }}
        tickFormatter={incomeExpenseTrendTick}
        tickLine={false}
        axisLine={false}
        interval={0}
      />
      <YAxis
        width={60}
        tick={{ fontSize: 11 }}
        tickFormatter={(value: number) =>
          Math.abs(value) >= 1e15 ? value.toExponential(1) : compactAmount.format(value)
        }
        tickLine={false}
        axisLine={false}
      />
      <Tooltip />
    </>
  );
}

function FinanceLegend({ label, series }: { label: string; series: typeof balanceSeries }) {
  return (
    <ul className="dash-finance-legend" aria-label={label}>
      {series.map(({ key, stroke, name }) => (
        <li key={key}>
          <span style={{ background: stroke }} />
          {name}
        </li>
      ))}
    </ul>
  );
}

export function MonthlyBalanceLineChart({ data }: { data: MonthlyBalanceDatum[] }) {
  return (
    <>
      <div className="dash-finance-plot">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={financeMargin}>
            <FinanceAxes />
            <Line
              dataKey="balance"
              name="Balance"
              stroke={balanceSeries[0].stroke}
              strokeWidth={2}
              dot={{ r: 4, fill: balanceSeries[0].stroke }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <FinanceLegend label="Monthly balance legend" series={balanceSeries} />
    </>
  );
}

type FlowDatum = { label: string; income: number; expense: number };

export function DashboardIncomeExpenseBarChart({ data }: { data: FlowDatum[] }) {
  return (
    <>
      <div className="dash-finance-plot">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={financeMargin}>
            <FinanceAxes />
            {flowSeries.map(({ key, name, stroke }) => (
              <Bar
                key={key}
                dataKey={key}
                name={name}
                fill={stroke}
                radius={[4, 4, 0, 0]}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <FinanceLegend label="Income and expense legend" series={flowSeries} />
    </>
  );
}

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