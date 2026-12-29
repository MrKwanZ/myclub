"use client";

import { AnnouncementModal } from "@/components/AnnouncementModal";
import { CreateAction } from "@/components/CreateAction";
import { NotificationCentre } from "@/components/NotificationCentre";
import { DashboardSkeleton } from "@/components/PageSkeletons";
import { MatchCard } from "@/components/PlayerEvent";
import { DashboardPlayersTable } from "@/components/DashboardPlayersTable";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import {
  dashboardGreeting,
  formatUsdInteger,
  injuryUpdateLabel,
  managesClub,
  last12MonthsIncomeExpense,
  monthlyBalances,
  recentSixMonths,
  scoreResultClass,
  type Dashboard,
  type Transaction,
} from "@myclub/shared";
import { Megaphone } from "lucide-react";
import { Card, Chip } from "@heroui/react";
import {
  DashboardIncomeExpenseBarChart,
  MonthlyBalanceLineChart,
} from "@/components/charts/BarCharts";
import { useEffect, useMemo, useState } from "react";

export default function DashboardPage() {
  const session = useSession();
  const [data, setData] = useState<Dashboard | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [announceOpen, setAnnounceOpen] = useState(false);

  useEffect(() => {
    if (
      session.status !== "in" ||
      !session.token ||
      !session.clubId ||
      !managesClub(session.role)
    )
      return;
    const token = session.token;
    const clubId = session.clubId;
    let cancelled = false;
    Promise.all([
      api.dashboard(token, clubId),
      api.transactions(token, clubId),
    ])
      .then(([dash, txResult]) => {
        if (cancelled) return;
        setData(dash);
        setTransactions(txResult.transactions);
      })
      .catch((err: unknown) => {
        if (!cancelled)
          setError(
            err instanceof Error
              ? err.message
              : "Could not load the dashboard.",
          );
      });
    return () => {
      cancelled = true;
    };
  }, [session.status, session.token, session.clubId, session.role]);

  const monthlyBalanceRows = useMemo(() => monthlyBalances(transactions), [transactions]);
  const incomeExpenseTrend = useMemo(
    () => recentSixMonths(last12MonthsIncomeExpense(transactions).months),
    [transactions],
  );

  return (
    <div className="dash">
      <div className="page-heading">
        <div className="page-title">
          <h1 className="dash-greeting">{dashboardGreeting(session.user?.name ?? "")}</h1>
        </div>
        <div className="page-actions">
          <NotificationCentre />
          {managesClub(session.role) ? (
            <CreateAction
              icon={Megaphone}
              label="New Announcement"
              tooltip="New Announcement"
              onPress={() => setAnnounceOpen(true)}
            />
          ) : null}
        </div>
      </div>
      {error ? <p className="banner">{error}</p> : null}
      <AnnouncementModal open={announceOpen} onClose={() => setAnnounceOpen(false)} />

      {data === null && !error ? (
        <DashboardSkeleton />
      ) : (
        <>
          <section className="dash-section" aria-labelledby="dash-finance-heading">
        <h2 id="dash-finance-heading">Finance</h2>
        <div className="dash-grid">
          <Card>
            <Card.Header>
              <Card.Title>Account balance</Card.Title>
            </Card.Header>
            <Card.Content>
              <p className="dash-figure">{data ? (formatUsdInteger(data.balance) ?? "–") : "–"}</p>
            </Card.Content>
          </Card>
          <Card>
            <Card.Header>
              <Card.Title>Income</Card.Title>
            </Card.Header>
            <Card.Content>
              <p className="dash-figure money-in">
                {data ? (formatUsdInteger(data.income) ?? "–") : "–"}
              </p>
            </Card.Content>
          </Card>
          <Card>
            <Card.Header>
              <Card.Title>Expense</Card.Title>
            </Card.Header>
            <Card.Content>
              <p className="dash-figure money-out">
                {data ? (formatUsdInteger(data.expense) ?? "–") : "–"}
              </p>
            </Card.Content>
          </Card>
        </div>

        <div className="dash-finance-split">
          <Card>
            <Card.Header>
              <Card.Title>Monthly balance</Card.Title>
            </Card.Header>
            <Card.Content>
              {monthlyBalanceRows.length === 0 ? (
                <p className="muted">No transactions yet.</p>
              ) : (
                <div className="dash-finance-chart" data-testid="monthly-balance-chart">
                  <MonthlyBalanceLineChart data={monthlyBalanceRows} />
                </div>
              )}
            </Card.Content>
          </Card>

          <Card>
            <Card.Header>
              <Card.Title>Income and expense</Card.Title>
            </Card.Header>
            <Card.Content>
              {monthlyBalanceRows.length === 0 ? (
                <p className="muted">No transactions yet.</p>
              ) : (
                <div className="dash-finance-chart" data-testid="income-expense-trend-chart">
                  <DashboardIncomeExpenseBarChart data={incomeExpenseTrend} />
                </div>
              )}
            </Card.Content>
          </Card>
        </div>
      </section>

      <section className="dash-section" aria-labelledby="dash-fixtures-heading">
        <h2 id="dash-fixtures-heading">Fixtures &amp; Results</h2>
        <div className="play-fixtures-split">
          <div className="event-list" aria-label="Next Match" role="group" data-testid="manager-next-match">
            {data?.incoming[0] ? (
              <MatchCard
                event={data.incoming[0]}
                clubName={session.user?.memberships.find((membership) => membership.clubId === session.clubId)?.club.name ?? "Our Team"}
                showLineup
              />
            ) : data ? (
              <p className="muted">Nothing scheduled.</p>
            ) : null}
          </div>

          <Card className="play-past-card" variant="transparent">
            <Card.Header>
              <Card.Title>Past Results</Card.Title>
            </Card.Header>
            <Card.Content>
              {data && data.pastResults.length === 0 ? (
                <p className="muted">No results yet.</p>
              ) : null}
              <ul className="play-past-list" data-testid="manager-past-results">
                {data?.pastResults.slice(0, 5).map((event) => (
                  <li key={event.id} className="play-past-item">
                    <div className="play-past-meta">
                      <strong>{event.opponent || event.name || "Match"}</strong>
                      <span className="muted">
                        {event.date}
                        {event.location ? ` · ${event.location}` : ""}
                      </span>
                    </div>
                    <span className={scoreResultClass(event.result)}>
                      {event.scoreFor}–{event.scoreAgainst}
                    </span>
                  </li>
                ))}
              </ul>
            </Card.Content>
          </Card>

        </div>
      </section>

      <section className="dash-section" aria-labelledby="dash-players-heading">
        <div className="dash-section-heading">
          <h2 id="dash-players-heading">Players</h2>
          <Chip data-testid="player-count-chip">{data?.playerCount ?? "–"}</Chip>
        </div>
        <div className="dash-grid">
          <Card>
            <Card.Header>
              <Card.Title>Top scorers</Card.Title>
              <Card.Description>
                The player with the most goals.
              </Card.Description>
            </Card.Header>
            <Card.Content>
              <StatList
                rows={(data?.topScorers ?? []).slice(0, 1)}
                empty="No goals recorded yet."
                unit="goals"
              />
            </Card.Content>
          </Card>
          <Card>
            <Card.Header>
              <Card.Title>Top assists</Card.Title>
              <Card.Description>
                The player with the most assists.
              </Card.Description>
            </Card.Header>
            <Card.Content>
              <StatList
                rows={(data?.topAssists ?? []).slice(0, 1)}
                empty="No assists recorded yet."
                unit="assists"
              />
            </Card.Content>
          </Card>
          <Card>
            <Card.Header>
              <Card.Title>Injury update</Card.Title>
            </Card.Header>
            <Card.Content>
              {data && data.injured.length === 0 ? (
                <p className="muted">No injured players.</p>
              ) : null}
              <ul className="dash-list">
                {data?.injured.map((player) => (
                  <li key={player.id}>{injuryUpdateLabel(player)}</li>
                ))}
              </ul>
            </Card.Content>
          </Card>
        </div>

        {session.status === "in" && session.token && session.clubId && managesClub(session.role) && (
          <DashboardPlayersTable key={session.user?.id} token={session.token} clubId={session.clubId} />
        )}
      </section>
        </>
      )}
    </div>
  );
}

function StatList({
  rows,
  empty,
  unit,
}: {
  rows: { id: string; name: string; total: number }[];
  empty: string;
  unit: string;
}) {
  if (rows.length === 0) return <p className="muted">{empty}</p>;
  return (
    <ol className="dash-list">
      {rows.map((row) => (
        <li key={row.id}>
          <strong>{row.name}</strong>
          <span className="muted">
            {row.total} {unit}
          </span>
        </li>
      ))}
    </ol>
  );
}
