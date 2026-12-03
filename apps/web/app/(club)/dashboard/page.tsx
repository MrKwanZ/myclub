"use client";

import { AnnouncementModal } from "@/components/AnnouncementModal";
import { CreateAction } from "@/components/CreateAction";
import { NotificationCentre } from "@/components/NotificationCentre";
import { DashboardSkeleton } from "@/components/PageSkeletons";
import { onTableSort, SortableColumn } from "@/components/TableControls";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import {
  canonicalPosition,
  dashboardGreeting,
  formatEventWhen,
  formatUsdInteger,
  injuryUpdateLabel,
  managesClub,
  monthlyBalances,
  playerStatusLabel,
  queryFinanceRows,
  queryRosterRows,
  recentTransactions,
  scoreResultClass,
  type ColumnSort,
  type Dashboard,
  type FinanceFilters,
  type Player,
  type RosterFilters,
  type Transaction,
} from "@myclub/shared";
import { Megaphone } from "lucide-react";
import { Card, Chip, Link, Table } from "@heroui/react";
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from "chart.js";
import { useEffect, useMemo, useState } from "react";
import { Bar, Doughnut } from "react-chartjs-2";

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

function statusColor(status: string): "success" | "warning" | "danger" {
  if (status === "injured") return "warning";
  if (status === "left") return "danger";
  return "success";
}

const dashboardRosterFilters: RosterFilters = {
  search: "",
  name: "",
  positions: [],
  shirtNumber: "",
  statuses: [],
};

const dashboardFinanceFilters: FinanceFilters = {
  search: "",
  start: null,
  end: null,
  item: "",
  type: null,
  minAmount: null,
  notes: "",
};

export default function DashboardPage() {
  const session = useSession();
  const [data, setData] = useState<Dashboard | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [announceOpen, setAnnounceOpen] = useState(false);
  const [playerSort, setPlayerSort] = useState<ColumnSort>({ column: "shirtNumber", direction: "ascending" });
  const [transactionSort, setTransactionSort] = useState<ColumnSort>({ column: "date", direction: "descending" });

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
      api.players(token, clubId),
    ])
      .then(([dash, txResult, playerResult]) => {
        if (cancelled) return;
        setData(dash);
        setTransactions(txResult.transactions);
        setPlayers(playerResult.players);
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
  const recentTxRows = useMemo(
    () => queryFinanceRows(recentTransactions(transactions, 5), dashboardFinanceFilters, transactionSort),
    [transactions, transactionSort],
  );
  const orderedPlayers = useMemo(
    () => queryRosterRows(players, dashboardRosterFilters, playerSort),
    [players, playerSort],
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
                <div className="dash-bar-chart" data-testid="monthly-balance-chart">
                  <Bar
                    data={{
                      labels: monthlyBalanceRows.map((row) => row.label),
                      datasets: [
                        {
                          label: "Balance",
                          data: monthlyBalanceRows.map((row) => row.balance),
                          backgroundColor: "#1aae39",
                          borderRadius: 6,
                        },
                      ],
                    }}
                    options={{
                      maintainAspectRatio: false,
                      plugins: {
                        legend: { display: false },
                      },
                    }}
                  />
                </div>
              )}
            </Card.Content>
          </Card>

          <Table>
            <Table.ScrollContainer>
              <Table.Content
                aria-label="Recent transactions"
                sortDescriptor={transactionSort}
                onSortChange={(descriptor) => onTableSort(descriptor, setTransactionSort)}
              >
                <Table.Header>
                  <SortableColumn id="date" label="Date" isRowHeader />
                  <SortableColumn id="item" label="Item" />
                  <SortableColumn id="type" label="Type" />
                  <SortableColumn id="amount" label="Amount" />
                  <SortableColumn id="notes" label="Notes" />
                </Table.Header>
                <Table.Body>
                  {recentTxRows.length === 0 ? (
                    <Table.Row>
                      <Table.Cell>No transactions yet.</Table.Cell>
                      <Table.Cell />
                      <Table.Cell />
                      <Table.Cell />
                      <Table.Cell />
                    </Table.Row>
                  ) : (
                    recentTxRows.map((row) => (
                      <Table.Row key={row.id}>
                        <Table.Cell>{row.date}</Table.Cell>
                        <Table.Cell>{row.item}</Table.Cell>
                        <Table.Cell>
                          <Chip color={row.type === "income" ? "success" : "danger"} size="sm" variant="soft">
                            {row.type === "income" ? "Income" : "Expense"}
                          </Chip>
                        </Table.Cell>
                        <Table.Cell>{formatUsdInteger(row.amount) ?? row.amount}</Table.Cell>
                        <Table.Cell>{row.notes || "–"}</Table.Cell>
                      </Table.Row>
                    ))
                  )}
                </Table.Body>
              </Table.Content>
            </Table.ScrollContainer>
          </Table>
        </div>
      </section>

      <section className="dash-section" aria-labelledby="dash-fixtures-heading">
        <h2 id="dash-fixtures-heading">Fixtures &amp; Results</h2>
        <div className="dash-grid">
          <Card>
            <Card.Header>
              <div className="incoming-title">
                <Card.Title>Next Match</Card.Title>
                {data && data.incoming.length > 0 ? (
                  <img
                    className="incoming-alert"
                    src="/incoming-alert.gif"
                    alt=""
                  />
                ) : null}
              </div>
            </Card.Header>
            <Card.Content>
              {data && data.incoming.length === 0 ? (
                <p className="muted">Nothing scheduled.</p>
              ) : null}
              <ul className="dash-list">
                {data?.incoming.map((event) => (
                  <li key={event.id}>
                    <strong>{formatEventWhen(event.date, event.startTime)}</strong>
                    <span className="muted">
                      {event.opponent ? `vs ${event.opponent}` : event.name || "Match"}
                    </span>
                  </li>
                ))}
              </ul>
            </Card.Content>
          </Card>

          <Card>
            <Card.Header>
              <Card.Title>Past results</Card.Title>
            </Card.Header>
            <Card.Content>
              {data && data.pastResults.length === 0 ? (
                <p className="muted">No results yet.</p>
              ) : null}
              <ul className="dash-list">
                {data?.pastResults.slice(0, 1).map((event) => (
                  <li key={event.id}>
                    <strong>{event.name || event.opponent || "Match"}</strong>
                    {event.opponent && event.opponent !== event.name ? (
                      <span className="muted">{event.opponent}</span>
                    ) : null}
                    <span className={scoreResultClass(event.result)}>
                      {event.scoreFor}–{event.scoreAgainst}
                    </span>
                  </li>
                ))}
              </ul>
            </Card.Content>
          </Card>

          <Card>
            <Card.Header>
              <Card.Title>Year Results</Card.Title>
            </Card.Header>
            <Card.Content>
              <YearResultsChart
                wins={data?.wins ?? 0}
                draws={data?.draws ?? 0}
                losses={data?.losses ?? 0}
              />
            </Card.Content>
          </Card>
        </div>
      </section>

      <section className="dash-section" aria-labelledby="dash-players-heading">
        <div className="dash-section-heading">
          <h2 id="dash-players-heading">Players</h2>
          <Chip data-testid="player-count-chip">{data?.playerCount ?? players.length}</Chip>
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

        <Table>
          <Table.ScrollContainer>
            <Table.Content
              aria-label="Players"
              sortDescriptor={playerSort}
              onSortChange={(descriptor) => onTableSort(descriptor, setPlayerSort)}
            >
              <Table.Header>
                <SortableColumn id="name" label="Player" isRowHeader />
                <SortableColumn id="position" label="Position" />
                <SortableColumn id="shirtNumber" label="No." />
                <SortableColumn id="status" label="Status" />
                <SortableColumn id="attendance" label="Attendance" />
              </Table.Header>
              <Table.Body>
                {orderedPlayers.length === 0 ? (
                  <Table.Row>
                    <Table.Cell>No players yet.</Table.Cell>
                    <Table.Cell />
                    <Table.Cell />
                    <Table.Cell />
                    <Table.Cell />
                  </Table.Row>
                ) : (
                  orderedPlayers.map((player) => (
                    <Table.Row key={player.id}>
                      <Table.Cell>
                        <Link href={`/roster/${player.id}`}>{player.name}</Link>
                      </Table.Cell>
                      <Table.Cell>{canonicalPosition(player.position) || "–"}</Table.Cell>
                      <Table.Cell>{player.shirtNumber ?? "–"}</Table.Cell>
                      <Table.Cell>
                        <Chip color={statusColor(player.status)} size="sm" variant="soft">
                          {playerStatusLabel(player.status)}
                        </Chip>
                      </Table.Cell>
                      <Table.Cell>
                        <div className="row">
                          {(player.recentAttendance ?? []).length === 0 ? (
                            <span className="muted">–</span>
                          ) : (
                            player.recentAttendance?.map((mark, index) => (
                              <Chip
                                key={`${player.id}-${index}`}
                                aria-label={mark === "S" ? "Present" : "Absent"}
                                color={mark === "S" ? "success" : "danger"}
                                size="sm"
                                variant="primary"
                              >
                                {mark}
                              </Chip>
                            ))
                          )}
                        </div>
                      </Table.Cell>
                    </Table.Row>
                  ))
                )}
              </Table.Body>
            </Table.Content>
          </Table.ScrollContainer>
        </Table>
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

function YearResultsChart({
  wins,
  draws,
  losses,
}: {
  wins: number;
  draws: number;
  losses: number;
}) {
  if (wins + draws + losses === 0)
    return <p className="muted">No results this year.</p>;
  return (
    <div className="dash-chart" data-testid="year-results-chart">
      <Doughnut
        data={{
          labels: ["Wins", "Draws", "Losses"],
          datasets: [
            {
              data: [wins, draws, losses],
              backgroundColor: ["#1aae39", "#8a8a8a", "#d31515"],
              borderWidth: 0,
            },
          ],
        }}
        options={{
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: "bottom",
              align: "center",
            },
          },
        }}
      />
    </div>
  );
}
