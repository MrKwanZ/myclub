import {
  announcementWriteSchema,
  dashboardGreeting,
  eventSummary,
  formatEventWhen,
  formatUsdAccounting,
  formatUsdInteger,
  injuryUpdateLabel,
  monthlyBalances,
  recentTransactions,
  type Dashboard,
  type Transaction,
} from "@myclub/shared";
import { Megaphone } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { ApiError, api } from "../api";
import { DoughnutChart, SingleBarChart } from "../components/Charts";
import { useSession } from "../session";
import { useTheme } from "../theme";
import {
  Banner,
  Button,
  Card,
  Field,
  ModalSheet,
  Pill,
  SectionHeader,
  SkeletonBlock,
} from "../ui";

export function ManagerDashboardScreen() {
  const session = useSession();
  const { colors } = useTheme();
  const [data, setData] = useState<Dashboard | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [announceOpen, setAnnounceOpen] = useState(false);
  const [annTitle, setAnnTitle] = useState("");
  const [annContent, setAnnContent] = useState("");
  const [annError, setAnnError] = useState<string | null>(null);
  const [annPending, setAnnPending] = useState(false);

  const load = useCallback(async () => {
    if (!session.token || !session.clubId) return;
    const [dash, txRes] = await Promise.all([
      api.dashboard(session.token, session.clubId),
      api.transactions(session.token, session.clubId),
    ]);
    setData(dash);
    setTransactions(txRes.transactions);
  }, [session.token, session.clubId]);

  useEffect(() => {
    setLoading(true);
    setError(null);
    load()
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load dashboard."))
      .finally(() => setLoading(false));
  }, [load]);

  async function publishAnnouncement() {
    if (!session.token || !session.clubId) return;
    setAnnError(null);
    const checked = announcementWriteSchema.safeParse({ title: annTitle, content: annContent });
    if (!checked.success) {
      setAnnError(checked.error.issues[0]?.message ?? "Check your announcement.");
      return;
    }
    setAnnPending(true);
    try {
      await api.createAnnouncement(session.token, session.clubId, checked.data);
      setAnnTitle("");
      setAnnContent("");
      setAnnounceOpen(false);
      setNotice("Announcement published to club members.");
    } catch (err) {
      setAnnError(err instanceof ApiError ? err.message : "Could not publish announcement.");
    } finally {
      setAnnPending(false);
    }
  }

  const balanceBars = useMemo(
    () => monthlyBalances(transactions).map((p) => ({ label: p.label, value: p.balance })),
    [transactions],
  );
  const recentTx = useMemo(() => recentTransactions(transactions, 5), [transactions]);

  const nextMatch = data?.incoming?.[0] ?? data?.upcoming?.[0] ?? null;
  const latestResult = data?.pastResults?.[0] ?? null;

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
      <View style={styles.spread}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.ink }]}>
            {dashboardGreeting(session.user?.name ?? "")}
          </Text>
          <Text style={{ color: colors.inkMuted, fontSize: 14 }}>
            {session.activeClub?.name ?? "Club Overview"}
          </Text>
        </View>
        <Button
          label="Announce"
          kind="primary"
          compact
          icon={<Megaphone size={15} color={colors.onPrimary} />}
          onPress={() => {
            setAnnError(null);
            setAnnounceOpen(true);
          }}
        />
      </View>

      {error ? <Banner text={error} /> : null}
      {notice ? <Banner text={notice} ok /> : null}

      {loading && !data ? (
        <>
          <SkeletonBlock height={90} />
          <SkeletonBlock height={170} />
          <SkeletonBlock height={150} />
        </>
      ) : data ? (
        <>
          <SectionHeader title="Club Finances" subtitle="Balance & monthly trend" />
          <View style={styles.grid}>
            <Card style={styles.metricCard}>
              <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>Balance</Text>
              <Text style={[styles.metricValue, { color: colors.ink }]}>
                {formatUsdAccounting(data.balance) ?? "$0"}
              </Text>
            </Card>
            <Card style={styles.metricCard}>
              <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>Income</Text>
              <Text style={[styles.metricValue, { color: colors.green }]}>
                {formatUsdInteger(data.income) ?? "$0"}
              </Text>
            </Card>
            <Card style={styles.metricCard}>
              <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>Expense</Text>
              <Text style={[styles.metricValue, { color: colors.danger }]}>
                {formatUsdInteger(data.expense) ?? "$0"}
              </Text>
            </Card>
          </View>

          <Card>
            <Text style={[styles.cardTitle, { color: colors.ink }]}>Monthly Balance</Text>
            <SingleBarChart data={balanceBars} />
          </Card>

          {recentTx.length > 0 ? (
            <Card>
              <Text style={[styles.cardTitle, { color: colors.ink }]}>Recent Transactions</Text>
              {recentTx.map((tx) => (
                <View key={tx.id} style={[styles.listRow, { borderBottomColor: colors.hairline }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.ink, fontSize: 14, fontWeight: "600" }}>{tx.item}</Text>
                    <Text style={{ color: colors.inkMuted, fontSize: 12 }}>{tx.date}</Text>
                  </View>
                  <Text
                    style={{
                      color: tx.type === "income" ? colors.green : colors.danger,
                      fontWeight: "700",
                      fontSize: 14,
                    }}
                  >
                    {tx.type === "income" ? "+" : "-"}
                    {formatUsdInteger(tx.amount) ?? tx.amount}
                  </Text>
                </View>
              ))}
            </Card>
          ) : null}

          <SectionHeader title="Fixtures & Results" />
          <View style={styles.grid}>
            <Card style={styles.halfCard}>
              <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>Next Event</Text>
              {nextMatch ? (
                <>
                  <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 15 }}>
                    {nextMatch.name || eventSummary(nextMatch)}
                  </Text>
                  <Text style={{ color: colors.inkMuted, fontSize: 12 }}>
                    {formatEventWhen(nextMatch.date, nextMatch.startTime)}
                  </Text>
                  <Text style={{ color: colors.inkMuted, fontSize: 12 }}>{nextMatch.location}</Text>
                </>
              ) : (
                <Text style={{ color: colors.inkMuted, fontSize: 13 }}>No upcoming events</Text>
              )}
            </Card>
            <Card style={styles.halfCard}>
              <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>Latest Result</Text>
              {latestResult ? (
                <>
                  <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 15 }}>
                    {latestResult.name || eventSummary(latestResult)}
                  </Text>
                  <Text style={{ color: colors.inkSecondary, fontWeight: "700", fontSize: 18 }}>
                    {latestResult.scoreFor ?? "-"} – {latestResult.scoreAgainst ?? "-"}
                  </Text>
                  {latestResult.result ? (
                    <Pill text={latestResult.result.toUpperCase()} tone={latestResult.result} />
                  ) : null}
                </>
              ) : (
                <Text style={{ color: colors.inkMuted, fontSize: 13 }}>No results yet</Text>
              )}
            </Card>
          </View>

          <Card>
            <Text style={[styles.cardTitle, { color: colors.ink }]}>Yearly Match Record (W / D / L)</Text>
            <DoughnutChart
              centerLabel="Matches"
              segments={[
                { label: "Wins", value: data.wins, color: colors.green },
                { label: "Draws", value: data.draws, color: colors.warning },
                { label: "Losses", value: data.losses, color: colors.danger },
              ]}
            />
          </Card>

          <SectionHeader title="Squad Highlights" />
          <View style={styles.grid}>
            <Card style={styles.halfCard}>
              <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>Roster Size</Text>
              <Text style={[styles.metricValue, { color: colors.ink }]}>{data.playerCount}</Text>
            </Card>
            <Card style={styles.halfCard}>
              <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>
                Attendance ({data.attendanceWindowDays}d)
              </Text>
              <Text style={[styles.metricValue, { color: colors.primary }]}>
                {data.attendanceRate != null ? `${data.attendanceRate}%` : "—"}
              </Text>
            </Card>
          </View>

          {data.topScorers.length > 0 || data.topAssists.length > 0 ? (
            <View style={styles.grid}>
              <Card style={styles.halfCard}>
                <Text style={[styles.cardTitle, { color: colors.ink }]}>Top Scorers</Text>
                {data.topScorers.length === 0 ? (
                  <Text style={{ color: colors.inkMuted, fontSize: 13 }}>None yet</Text>
                ) : (
                  data.topScorers.map((p) => (
                    <View key={p.id} style={styles.spread}>
                      <Text style={{ color: colors.inkSecondary, fontSize: 13 }} numberOfLines={1}>
                        {p.name}
                      </Text>
                      <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 13 }}>{p.total}</Text>
                    </View>
                  ))
                )}
              </Card>
              <Card style={styles.halfCard}>
                <Text style={[styles.cardTitle, { color: colors.ink }]}>Top Assists</Text>
                {data.topAssists.length === 0 ? (
                  <Text style={{ color: colors.inkMuted, fontSize: 13 }}>None yet</Text>
                ) : (
                  data.topAssists.map((p) => (
                    <View key={p.id} style={styles.spread}>
                      <Text style={{ color: colors.inkSecondary, fontSize: 13 }} numberOfLines={1}>
                        {p.name}
                      </Text>
                      <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 13 }}>{p.total}</Text>
                    </View>
                  ))
                )}
              </Card>
            </View>
          ) : null}

          {data.injured.length > 0 ? (
            <Card>
              <Text style={[styles.cardTitle, { color: colors.ink }]}>Injury Updates</Text>
              {data.injured.map((item) => (
                <Text key={item.id} style={{ color: colors.warning, fontSize: 13, fontWeight: "500" }}>
                  • {injuryUpdateLabel(item)}
                </Text>
              ))}
            </Card>
          ) : null}
        </>
      ) : null}

      <ModalSheet
        visible={announceOpen}
        title="Publish Announcement"
        onClose={() => setAnnounceOpen(false)}
        footer={
          <>
            <Button label="Cancel" kind="utility" onPress={() => setAnnounceOpen(false)} style={{ flex: 1 }} />
            <Button
              label={annPending ? "Publishing…" : "Publish"}
              disabled={annPending}
              onPress={() => void publishAnnouncement()}
              style={{ flex: 1 }}
            />
          </>
        }
      >
        {annError ? <Banner text={annError} /> : null}
        <Field label="Title" value={annTitle} onChangeText={setAnnTitle} placeholder="Matchday Reminder" />
        <Field
          label="Message"
          value={annContent}
          onChangeText={setAnnContent}
          multiline
          placeholder="Arrive 30 minutes before kickoff with home kit."
        />
      </ModalSheet>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 36 },
  spread: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  title: { fontSize: 32, fontWeight: "700", letterSpacing: -0.96 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  metricCard: { flexGrow: 1, flexBasis: "30%", gap: 4 },
  halfCard: { flexGrow: 1, flexBasis: "46%", gap: 6 },
  metricLabel: { fontSize: 12, fontWeight: "600" },
  metricValue: { fontSize: 20, fontWeight: "700" },
  cardTitle: { fontSize: 15, fontWeight: "700" },
  listRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    gap: 8,
  },
});
