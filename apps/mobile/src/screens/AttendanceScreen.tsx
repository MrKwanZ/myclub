import {
  eventHasStarted,
  eventSummary,
  formatEventWhen,
  formatRepliedAt,
  playerHistoryLabel,
  type MyAttendanceRecord,
  type PlayerSummary,
} from "@myclub/shared";
import { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { api } from "../api";
import { useSession } from "../session";
import { useTheme } from "../theme";
import { Banner, Card, EmptyState, Pill } from "../ui";

export function AttendanceScreen() {
  const session = useSession();
  const { colors } = useTheme();
  const [records, setRecords] = useState<MyAttendanceRecord[]>([]);
  const [summary, setSummary] = useState<PlayerSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!session.token || !session.clubId || session.role !== "player") {
      setRecords([]);
      setSummary(null);
      return;
    }
    const [attRes, sumRes] = await Promise.all([
      api.myAttendance(session.token, session.clubId),
      api.mySummary(session.token, session.clubId),
    ]);
    setRecords(attRes.records);
    setSummary(sumRes);
  }, [session.token, session.clubId, session.role]);

  useEffect(() => {
    let cancelled = false;
    load().catch((err: unknown) => {
      if (!cancelled) setError(err instanceof Error ? err.message : "Could not load your attendance.");
    });
    return () => {
      cancelled = true;
    };
  }, [load]);

  const belowTarget =
    summary != null &&
    summary.totalEvents > 0 &&
    summary.attendanceAlertEnabled &&
    summary.attendanceAlertPercent != null &&
    summary.attendanceRate < summary.attendanceAlertPercent;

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
              .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not refresh."))
              .finally(() => setRefreshing(false));
          }}
        />
      }
    >
      <Text style={[styles.title, { color: colors.ink }]}>My Attendance</Text>
      <Text style={{ color: colors.inkMuted, fontSize: 14 }}>
        Your attendance rate and history for past sessions.
      </Text>
      {error ? <Banner text={error} /> : null}

      {summary && summary.playerLinked ? (
        <Card>
          <View style={styles.spread}>
            <View>
              <Text style={{ color: colors.inkMuted, fontSize: 12, fontWeight: "600" }}>
                OVERALL ATTENDANCE RATE
              </Text>
              <Text style={[styles.rate, { color: belowTarget ? colors.danger : colors.primary }]}>
                {summary.attendanceRate}%
              </Text>
            </View>
            <View style={{ alignItems: "flex-end", gap: 4 }}>
              <Text style={{ color: colors.inkSecondary, fontSize: 13 }}>
                {summary.totalEvents} club event(s)
              </Text>
              {summary.attendanceAlertEnabled && summary.attendanceAlertPercent != null ? (
                <Pill
                  text={`Target: ${summary.attendanceAlertPercent}%`}
                  tone={belowTarget ? "danger" : "success"}
                />
              ) : null}
            </View>
          </View>
        </Card>
      ) : null}

      {session.role === "player" && records.length === 0 ? (
        <EmptyState title="No past sessions yet" subtitle="Once club sessions take place, your attendance will show here." />
      ) : null}

      {records.map((record) => (
        <Card key={record.eventId}>
          <Text style={{ color: colors.ink, fontSize: 15, fontWeight: "700" }}>
            {formatEventWhen(record.date, record.startTime)}
          </Text>
          <Text style={{ color: colors.inkMuted, fontSize: 13 }}>
            {eventSummary(record)} · {record.location}
          </Text>
          <View style={styles.row}>
            <Pill
              text={playerHistoryLabel(record.status, eventHasStarted(record.date, record.startTime))}
              tone={record.status === "unanswered" || record.status === "maybe" ? "absent" : record.status}
            />
            <Text style={{ color: colors.inkMuted, fontSize: 12 }}>
              Replied {formatRepliedAt(record.repliedAt)}
            </Text>
          </View>
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 36 },
  title: { fontSize: 32, fontWeight: "700", letterSpacing: -0.96 },
  spread: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  rate: { fontSize: 32, fontWeight: "700" },
  row: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
});
