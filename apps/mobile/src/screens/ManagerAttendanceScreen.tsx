import {
  attendanceLabel,
  attendanceStatuses,
  eventSummary,
  formatEventWhen,
  recorderLabel,
  type AttendanceRow,
  type ClubEvent,
} from "@myclub/shared";
import { useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { ApiError, api } from "../api";
import { useSession } from "../session";
import { useTheme } from "../theme";
import { Banner, Card, EmptyState, LoadingView, Pill } from "../ui";

export function ManagerAttendanceScreen() {
  const session = useSession();
  const { colors } = useTheme();
  const [events, setEvents] = useState<ClubEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [rows, setRows] = useState<AttendanceRow[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [loadingRows, setLoadingRows] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [pendingPlayerId, setPendingPlayerId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadEvents = useCallback(async () => {
    if (!session.token || !session.clubId) return;
    const res = await api.events(session.token, session.clubId);
    const ordered = [...res.events].sort(
      (a, b) => b.date.localeCompare(a.date) || b.startTime.localeCompare(a.startTime),
    );
    setEvents(ordered);
    setSelectedEventId((curr) =>
      curr && ordered.some((e) => e.id === curr) ? curr : ordered[0]?.id ?? null,
    );
  }, [session.token, session.clubId]);

  const loadAttendance = useCallback(
    async (eventId: string) => {
      if (!session.token || !session.clubId) return;
      setLoadingRows(true);
      try {
        const res = await api.attendance(session.token, session.clubId, eventId);
        setRows(res.attendance);
      } finally {
        setLoadingRows(false);
      }
    },
    [session.token, session.clubId],
  );

  useEffect(() => {
    setLoadingEvents(true);
    setError(null);
    loadEvents()
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load events."))
      .finally(() => setLoadingEvents(false));
  }, [loadEvents]);

  useEffect(() => {
    if (!selectedEventId) {
      setRows([]);
      return;
    }
    loadAttendance(selectedEventId).catch((err) =>
      setError(err instanceof Error ? err.message : "Could not load attendance."),
    );
  }, [selectedEventId, loadAttendance]);

  async function updateStatus(playerId: string, status: string) {
    if (!session.token || !session.clubId || !selectedEventId) return;
    setPendingPlayerId(playerId);
    setError(null);
    try {
      const res = await api.setAttendance(session.token, session.clubId, selectedEventId, {
        playerId,
        status,
      });
      setRows((curr) =>
        curr.map((row) =>
          row.playerId === playerId
            ? { ...row, status: res.attendance.status, recordedBy: res.attendance.recordedBy }
            : row,
        ),
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not update attendance.");
    } finally {
      setPendingPlayerId(null);
    }
  }

  const selectedEvent = events.find((e) => e.id === selectedEventId) ?? null;
  const presentCount = rows.filter((r) => r.status === "present" || r.status === "late").length;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.canvasSoft }}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            Promise.all([
              loadEvents(),
              selectedEventId ? loadAttendance(selectedEventId) : Promise.resolve(),
            ]).finally(() => setRefreshing(false));
          }}
        />
      }
    >
      <Text style={[styles.title, { color: colors.ink }]}>Attendance</Text>
      {error ? <Banner text={error} /> : null}

      {loadingEvents ? (
        <LoadingView label="Loading events…" />
      ) : events.length === 0 ? (
        <EmptyState title="No events yet" subtitle="Create an event in Calendar to track attendance." />
      ) : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.eventStrip}>
            {events.map((ev) => {
              const active = ev.id === selectedEventId;
              return (
                <Pressable
                  key={ev.id}
                  accessibilityRole="button"
                  onPress={() => setSelectedEventId(ev.id)}
                  style={[
                    styles.eventChip,
                    {
                      backgroundColor: active ? colors.primary : colors.card,
                      borderColor: active ? colors.primary : colors.hairline,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? colors.onPrimary : colors.ink,
                      fontWeight: "700",
                      fontSize: 13,
                    }}
                    numberOfLines={1}
                  >
                    {ev.name || eventSummary(ev)}
                  </Text>
                  <Text style={{ color: active ? colors.onPrimary : colors.inkMuted, fontSize: 11 }}>
                    {formatEventWhen(ev.date, ev.startTime)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {selectedEvent ? (
            <Card>
              <View style={styles.spread}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.ink, fontSize: 16, fontWeight: "700" }}>
                    {selectedEvent.name || eventSummary(selectedEvent)}
                  </Text>
                  <Text style={{ color: colors.inkMuted, fontSize: 13 }}>
                    {formatEventWhen(selectedEvent.date, selectedEvent.startTime)} · {selectedEvent.location}
                  </Text>
                </View>
                <Pill text={`${presentCount}/${rows.length} Present`} tone="present" />
              </View>
            </Card>
          ) : null}

          {loadingRows ? (
            <LoadingView label="Loading roster attendance…" />
          ) : rows.length === 0 ? (
            <EmptyState title="No players on roster" subtitle="Add players in Roster to record attendance." />
          ) : (
            rows.map((row) => (
              <Card key={row.playerId}>
                <View style={styles.spread}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.ink, fontSize: 15, fontWeight: "700" }}>
                      {row.shirtNumber != null ? `#${row.shirtNumber} ` : ""}
                      {row.playerName}
                    </Text>
                    <Text style={{ color: colors.inkMuted, fontSize: 12 }}>
                      {recorderLabel(row.recordedBy, "manager")}
                    </Text>
                  </View>
                  <Pill text={attendanceLabel(row.status)} tone={row.status} />
                </View>
                <View style={styles.statusRow}>
                  {attendanceStatuses.map((status) => {
                    const active = row.status === status;
                    return (
                      <Pressable
                        key={status}
                        accessibilityRole="button"
                        disabled={pendingPlayerId === row.playerId}
                        onPress={() => void updateStatus(row.playerId, status)}
                        style={[
                          styles.statusChip,
                          {
                            backgroundColor: active ? colors.primary : colors.canvasSoft,
                            borderColor: active ? colors.primary : colors.hairline,
                            opacity: pendingPlayerId === row.playerId ? 0.5 : 1,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: active ? colors.onPrimary : colors.inkSecondary,
                            fontSize: 12,
                            fontWeight: active ? "700" : "500",
                          }}
                        >
                          {attendanceLabel(status)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </Card>
            ))
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 36 },
  title: { fontSize: 32, fontWeight: "700", letterSpacing: -0.96 },
  spread: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  eventStrip: { gap: 8, paddingVertical: 2 },
  eventChip: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxWidth: 210,
    gap: 2,
  },
  statusRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  statusChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
});
