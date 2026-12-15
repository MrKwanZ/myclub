import {
  canonicalPosition,
  dashboardGreeting,
  effectivePlayerStatus,
  eventSummary,
  formatEventWhen,
  formatUsdAccounting,
  formatUsdInteger,
  injuryUpdateLabel,
  monthlyBalances,
  playerStatusLabel,
  queryRosterRows,
  recentTransactions,
  type Dashboard,
  type Player,
  type RosterFilters,
  type Transaction,
} from "@myclub/shared";
import { Card as HeroCard } from "heroui-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { api } from "../api";
import { DoughnutChart, SingleBarChart } from "../components/Charts";
import { DataTable } from "../heroui-adapt";
import { useSession } from "../session";
import { useTheme, type ThemeColors as AppColors } from "../theme";
import { Banner, Card, Pill, SegmentedControl, SkeletonBlock } from "../ui";

type DashboardTab = "finance" | "fixtures" | "players";

const rosterFilters: RosterFilters = {
  search: "",
  name: "",
  positions: [],
  shirtNumber: "",
  statuses: [],
};

/** Short month for a `YYYY-MM` key, for example "Dec". */
export function monthAxisLabel(month: string) {
  const [year, monthNum] = month.split("-").map(Number);
  if (!year || !monthNum) return month;
  return new Date(year, monthNum - 1, 1).toLocaleDateString("en-US", { month: "short" });
}

/** Green for a win, grey for a draw, red for a loss. */
export function dashboardResultColor(
  result: string | null | undefined,
  palette: Pick<AppColors, "green" | "danger" | "inkMuted">,
) {
  if (result === "win") return palette.green;
  if (result === "loss") return palette.danger;
  return palette.inkMuted;
}

export function ManagerDashboardScreen() {
  const session = useSession();
  const { colors } = useTheme();
  const [data, setData] = useState<Dashboard | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [tab, setTab] = useState<DashboardTab>("finance");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session.token || !session.clubId) return;
    const [dash, txRes, playerRes] = await Promise.all([
      api.dashboard(session.token, session.clubId),
      api.transactions(session.token, session.clubId),
      api.players(session.token, session.clubId),
    ]);
    setData(dash);
    setTransactions(txRes.transactions);
    setPlayers(playerRes.players);
  }, [session.token, session.clubId]);

  useEffect(() => {
    setLoading(true);
    setError(null);
    load()
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load dashboard."))
      .finally(() => setLoading(false));
  }, [load]);

  const balanceBars = useMemo(
    () => monthlyBalances(transactions).map((point) => ({ label: monthAxisLabel(point.month), value: point.balance })),
    [transactions],
  );
  const recentTx = useMemo(() => recentTransactions(transactions, 5), [transactions]);
  const rosterRows = useMemo(() => {
    const rows = players.map((player) => ({ ...player, status: effectivePlayerStatus(player) }));
    return queryRosterRows(rows, rosterFilters, { column: "shirtNumber", direction: "ascending" });
  }, [players]);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.canvasSoft }}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            load()
              .catch((err) => setError(err instanceof Error ? err.message : "Could not refresh."))
              .finally(() => setRefreshing(false));
          }}
        />
      }
    >
      <View>
        <Text style={[styles.title, { color: colors.ink }]}>{dashboardGreeting(session.user?.name ?? "")}</Text>
        <Text style={{ color: colors.inkMuted, fontSize: 14 }}>{session.activeClub?.name ?? "Club Overview"}</Text>
      </View>

      {error ? <Banner text={error} /> : null}

      {loading && !data ? (
        <>
          <SkeletonBlock height={44} />
          <SkeletonBlock height={90} />
          <SkeletonBlock height={170} />
        </>
      ) : data ? (
        <>
          <SegmentedControl
            options={[
              { value: "finance", label: "Finance" },
              { value: "fixtures", label: "Fixtures" },
              { value: "players", label: "Players" },
            ]}
            value={tab}
            onChange={setTab}
          />
          {tab === "finance" ? (
            <FinanceTab colors={colors} data={data} balanceBars={balanceBars} recentTx={recentTx} />
          ) : null}
          {tab === "fixtures" ? <FixturesTab colors={colors} data={data} /> : null}
          {tab === "players" ? <PlayersTab colors={colors} data={data} rosterRows={rosterRows} /> : null}
        </>
      ) : null}
    </ScrollView>
  );
}

function FinanceTab({
  colors,
  data,
  balanceBars,
  recentTx,
}: {
  colors: AppColors;
  data: Dashboard;
  balanceBars: Array<{ label: string; value: number }>;
  recentTx: Transaction[];
}) {
  return (
    <View style={styles.stack}>
      <MetricCard label="Balance" value={formatUsdAccounting(data.balance) ?? "$0"} valueColor={colors.ink} />
      <MetricCard label="Income" value={formatUsdInteger(data.income) ?? "$0"} valueColor={colors.green} />
      <MetricCard label="Expense" value={formatUsdInteger(data.expense) ?? "$0"} valueColor={colors.danger} />
      <Card>
        <HeroCard.Title style={{ color: colors.ink }}>Monthly Balance</HeroCard.Title>
        <SingleBarChart data={balanceBars} />
      </Card>
      <DataTable
        label="Recent transactions"
        empty="No transactions yet."
        columns={[
          { key: "date", label: "Date", width: 120 },
          { key: "item", label: "Item", width: 140 },
          { key: "type", label: "Type", width: 110 },
          { key: "amount", label: "Amount", width: 100 },
          { key: "notes", label: "Notes", width: 160 },
        ]}
        rows={recentTx.map((tx) => ({
          key: tx.id,
          cells: [
            tx.date,
            tx.item,
            <Pill key="type" text={tx.type === "income" ? "Income" : "Expense"} tone={tx.type} />,
            formatUsdInteger(tx.amount) ?? tx.amount,
            tx.notes || "–",
          ],
        }))}
      />
    </View>
  );
}

function FixturesTab({ colors, data }: { colors: AppColors; data: Dashboard }) {
  const nextMatch = data.incoming[0] ?? data.upcoming[0] ?? null;
  const latestResult = data.pastResults[0] ?? null;
  const scoreColor = latestResult ? dashboardResultColor(latestResult.result, colors) : colors.inkMuted;

  return (
    <View style={styles.stack}>
      <Card>
        <HeroCard.Title style={{ color: colors.ink }}>Incoming event</HeroCard.Title>
        {nextMatch ? (
          <>
            <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 15 }}>
              {nextMatch.name || eventSummary(nextMatch)}
            </Text>
            <Text style={{ color: colors.inkMuted, fontSize: 13 }}>
              {formatEventWhen(nextMatch.date, nextMatch.startTime)}
            </Text>
            <Text style={{ color: colors.inkMuted, fontSize: 13 }}>{nextMatch.location}</Text>
          </>
        ) : (
          <Text style={{ color: colors.inkMuted, fontSize: 13 }}>No upcoming events</Text>
        )}
      </Card>
      <Card>
        <HeroCard.Title style={{ color: colors.ink }}>Latest result</HeroCard.Title>
        {latestResult ? (
          <>
            <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 15 }}>
              {latestResult.name || eventSummary(latestResult)}
            </Text>
            <Text
              accessibilityLabel={`Score ${latestResult.scoreFor ?? "-"} to ${latestResult.scoreAgainst ?? "-"}, ${latestResult.result ?? "draw"}`}
              style={{ color: scoreColor, fontWeight: "700", fontSize: 22 }}
            >
              {latestResult.scoreFor ?? "-"} – {latestResult.scoreAgainst ?? "-"}
            </Text>
          </>
        ) : (
          <Text style={{ color: colors.inkMuted, fontSize: 13 }}>No results yet</Text>
        )}
      </Card>
      <Card>
        <HeroCard.Title style={{ color: colors.ink }}>Yearly result</HeroCard.Title>
        <DoughnutChart
          centerLabel="Matches"
          segments={[
            { label: "Wins", value: data.wins, color: colors.green },
            { label: "Draws", value: data.draws, color: colors.warning },
            { label: "Losses", value: data.losses, color: colors.danger },
          ]}
        />
      </Card>
    </View>
  );
}

function PlayersTab({
  colors,
  data,
  rosterRows,
}: {
  colors: AppColors;
  data: Dashboard;
  rosterRows: Player[];
}) {
  return (
    <View style={styles.stack}>
      <DataTable
        label="Roster"
        empty="No players yet."
        columns={[
          { key: "name", label: "Player", width: 150 },
          { key: "position", label: "Position", width: 120 },
          { key: "shirt", label: "No.", width: 72 },
          { key: "status", label: "Status", width: 110 },
          { key: "attendance", label: "Attendance", width: 140 },
        ]}
        rows={rosterRows.map((player) => ({
          key: player.id,
          cells: [
            player.name,
            canonicalPosition(player.position) || "–",
            player.shirtNumber ?? "–",
            <Pill key="status" text={playerStatusLabel(player.status)} tone={player.status} />,
            player.recentAttendance && player.recentAttendance.length > 0 ? (
              <View key="marks" style={styles.formRow}>
                {player.recentAttendance.map((mark, index) => (
                  <Pill key={index} text={mark} tone={mark === "S" ? "success" : "danger"} />
                ))}
              </View>
            ) : (
              "–"
            ),
          ],
        }))}
      />
      <StatCard
        title="Top scorers"
        empty="No goals recorded yet."
        rows={data.topScorers}
        unit="goals"
        colors={colors}
      />
      <StatCard
        title="Top assists"
        empty="No assists recorded yet."
        rows={data.topAssists}
        unit="assists"
        colors={colors}
      />
      <Card>
        <HeroCard.Title style={{ color: colors.ink }}>Injury updates</HeroCard.Title>
        {data.injured.length === 0 ? (
          <Text style={{ color: colors.inkMuted, fontSize: 13 }}>No injured players.</Text>
        ) : (
          data.injured.map((item) => (
            <Text key={item.id} style={{ color: colors.inkSecondary, fontSize: 14 }}>
              {injuryUpdateLabel(item)}
            </Text>
          ))
        )}
      </Card>
    </View>
  );
}

function MetricCard({ label, value, valueColor }: { label: string; value: string; valueColor: string }) {
  const { colors } = useTheme();
  return (
    <Card>
      <HeroCard.Description style={{ color: colors.inkMuted }}>{label}</HeroCard.Description>
      <HeroCard.Title style={{ color: valueColor, fontSize: 22 }}>{value}</HeroCard.Title>
    </Card>
  );
}

function StatCard({
  title,
  empty,
  rows,
  unit,
  colors,
}: {
  title: string;
  empty: string;
  rows: Array<{ id: string; name: string; total: number }>;
  unit: string;
  colors: AppColors;
}) {
  return (
    <Card>
      <HeroCard.Title style={{ color: colors.ink }}>{title}</HeroCard.Title>
      {rows.length === 0 ? (
        <Text style={{ color: colors.inkMuted, fontSize: 13 }}>{empty}</Text>
      ) : (
        rows.map((row) => (
          <View key={row.id} style={styles.spread}>
            <Text style={{ color: colors.inkSecondary, fontSize: 15, flex: 1 }} numberOfLines={1}>
              {row.name}
            </Text>
            <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 15 }}>
              {row.total} {unit}
            </Text>
          </View>
        ))
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 16, paddingBottom: 36 },
  stack: { gap: 12 },
  spread: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  title: { fontSize: 32, fontWeight: "700", letterSpacing: -0.96 },
  formRow: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
});
