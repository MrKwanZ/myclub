import {
  attendanceLabel,
  dashboardGreeting,
  eventSummary,
  eventTypeLabel,
  formatEventCardDate,
  formatEventWhen,
  isWithinHoursOfStart,
  localISODate,
  playerStatusReportSchema,
  recorderLabel,
  type ClubEvent,
  type PlayerSummary,
} from "@myclub/shared";
import { Activity, Shield, Users } from "lucide-react-native";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { ApiError, api } from "../api";
import { LineupPreviewModal } from "../components/LineupPitch";
import { DatePickerField, DateRangeField } from "../heroui-adapt";
import { useSession } from "../session";
import { useTheme } from "../theme";
import { dashboardResultColor } from "./ManagerDashboardScreen";
import {
  Banner,
  Button,
  Card,
  EmptyState,
  Field,
  ModalSheet,
  Pill,
  SectionHeader,
  SegmentedControl,
  SkeletonBlock,
} from "../ui";

export type PlayerReply = "present" | "maybe" | "absent";

export function PlayDashboardScreen() {
  const session = useSession();
  const { colors } = useTheme();
  const [events, setEvents] = useState<ClubEvent[]>([]);
  const [matches, setMatches] = useState<ClubEvent[]>([]);
  const [summary, setSummary] = useState<PlayerSummary | null>(null);
  const [playerLinked, setPlayerLinked] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [previewEvent, setPreviewEvent] = useState<ClubEvent | null>(null);
  const [statusOpen, setStatusOpen] = useState(false);
  const [statusKind, setStatusKind] = useState<"injury" | "leave">("injury");
  const [injuryArea, setInjuryArea] = useState("");
  const [expectedReturnDate, setExpectedReturnDate] = useState(localISODate());
  const [remarks, setRemarks] = useState("");
  const [leaveStart, setLeaveStart] = useState(localISODate());
  const [leaveEnd, setLeaveEnd] = useState(localISODate());
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusPending, setStatusPending] = useState(false);

  const load = useCallback(async () => {
    if (!session.token || !session.clubId) return;
    const [upcoming, finished, nextSummary] = await Promise.all([
      api.events(session.token, session.clubId, { upcoming: "1" }),
      api.events(session.token, session.clubId, { finished: "1" }),
      session.role === "player"
        ? api.mySummary(session.token, session.clubId)
        : Promise.resolve(null),
    ]);
    setEvents(upcoming.events);
    setPlayerLinked(session.role === "player" ? upcoming.playerLinked !== false : false);
    setMatches(finished.events);
    setSummary(nextSummary);
    setLoaded(true);
  }, [session.token, session.clubId, session.role]);

  useEffect(() => {
    let cancelled = false;
    load().catch((err: unknown) => {
      if (!cancelled) {
        setLoaded(true);
        setError(err instanceof Error ? err.message : "Could not load your dashboard.");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [load]);

  async function reply(eventId: string, status: PlayerReply) {
    if (!session.token || !session.clubId) return;
    setPendingId(eventId);
    setError(null);
    setNotice(null);
    try {
      const result = await api.setAttendance(session.token, session.clubId, eventId, { status });
      setEvents((current) =>
        current.map((event) =>
          event.id === eventId
            ? { ...event, myAttendance: { status: result.attendance.status, recordedBy: result.attendance.recordedBy } }
            : event,
        ),
      );
      setNotice(`RSVP saved as ${attendanceLabel(status)}.`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        await session.signOut();
        return;
      }
      setError(err instanceof Error ? err.message : "Could not save your reply.");
    } finally {
      setPendingId(null);
    }
  }

  async function submitStatus() {
    if (!session.token || !session.clubId) return;
    setStatusError(null);
    const body =
      statusKind === "injury"
        ? { kind: "injury" as const, injuryArea, expectedReturnDate, remarks }
        : { kind: "leave" as const, leaveStart, leaveEnd };
    const checked = playerStatusReportSchema.safeParse(body);
    if (!checked.success) {
      setStatusError(checked.error.issues[0]?.message ?? "Check your status details.");
      return;
    }
    setStatusPending(true);
    try {
      await api.reportStatus(
        session.token,
        session.clubId,
        statusKind === "injury"
          ? {
              kind: "injury",
              injuryArea: checked.data.injuryArea,
              expectedReturnDate: checked.data.expectedReturnDate ?? "",
              remarks: checked.data.remarks,
            }
          : {
              kind: "leave",
              leaveStart: checked.data.leaveStart ?? "",
              leaveEnd: checked.data.leaveEnd ?? "",
            },
      );
      setStatusOpen(false);
      setInjuryArea("");
      setRemarks("");
      setNotice(statusKind === "injury" ? "Injury report sent to club managers." : "Leave request sent to club managers.");
    } catch (err) {
      setStatusError(err instanceof ApiError ? err.message : "Could not submit status report.");
    } finally {
      setStatusPending(false);
    }
  }

  const canReply = session.role === "player" && playerLinked;
  const recentMatches = matches.slice(0, 5);
  const belowThreshold =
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
      <View style={styles.greetingRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.ink }]}>
            {dashboardGreeting(session.user?.name ?? "")}
          </Text>
          <Text style={{ color: colors.inkMuted, fontSize: 14 }}>
            {session.activeClub?.name ?? "MyClub"}
          </Text>
        </View>
        {canReply ? (
          <Button
            label="Update Status"
            kind="utility"
            compact
            icon={<Activity size={15} color={colors.ink} />}
            onPress={() => {
              setStatusError(null);
              setStatusOpen(true);
            }}
          />
        ) : null}
      </View>

      {error ? <Banner text={error} /> : null}
      {notice ? <Banner text={notice} ok /> : null}
      {belowThreshold ? (
        <Banner
          tone="warning"
          text={`Your attendance (${summary.attendanceRate}%) is below the ${summary.attendanceAlertPercent}% club target.`}
        />
      ) : null}

      <SectionHeader title="Upcoming Fixtures" subtitle="RSVP closes 12 hours before kickoff" />
      {!loaded ? (
        <>
          <SkeletonBlock height={110} />
          <SkeletonBlock height={110} />
        </>
      ) : events.length === 0 ? (
        <EmptyState title="Nothing scheduled" subtitle="No upcoming training or matches yet." />
      ) : (
        events.map((event) => (
          <EventCard
            key={event.id}
            event={event}
            canReply={canReply}
            pending={pendingId === event.id}
            onReply={(status) => void reply(event.id, status)}
            onPreviewLineup={event.lineup ? () => setPreviewEvent(event) : undefined}
          />
        ))
      )}

      {summary && summary.playerLinked ? (
        <>
          <SectionHeader title="My Club Data" subtitle="Personal season performance" />
          <View style={styles.statsGrid}>
            <Card style={styles.statCard}>
              <Text style={[styles.statLabel, { color: colors.inkMuted }]}>Attendance</Text>
              <Text style={[styles.statValue, { color: belowThreshold ? colors.danger : colors.ink }]}>
                {summary.attendanceRate}%
              </Text>
            </Card>
            <Card style={styles.statCard}>
              <Text style={[styles.statLabel, { color: colors.inkMuted }]}>Goals</Text>
              <Text style={[styles.statValue, { color: colors.ink }]}>{summary.goals}</Text>
            </Card>
            <Card style={styles.statCard}>
              <Text style={[styles.statLabel, { color: colors.inkMuted }]}>Assists</Text>
              <Text style={[styles.statValue, { color: colors.ink }]}>{summary.assists}</Text>
            </Card>
            {summary.isGoalkeeper ? (
              <Card style={styles.statCard}>
                <Text style={[styles.statLabel, { color: colors.inkMuted }]}>Save %</Text>
                <Text style={[styles.statValue, { color: colors.primary }]}>{summary.savePercentage}%</Text>
              </Card>
            ) : null}
          </View>
          {summary.performanceGoals || summary.comments ? (
            <Card>
              {summary.performanceGoals ? (
                <View style={{ gap: 4 }}>
                  <Text style={{ color: colors.inkSecondary, fontSize: 13, fontWeight: "700" }}>
                    Performance Goals
                  </Text>
                  <Text style={{ color: colors.ink, fontSize: 14, lineHeight: 20 }}>
                    {summary.performanceGoals}
                  </Text>
                </View>
              ) : null}
              {summary.comments ? (
                <View style={{ gap: 4 }}>
                  <Text style={{ color: colors.inkSecondary, fontSize: 13, fontWeight: "700" }}>
                    Coach Comments
                  </Text>
                  <Text style={{ color: colors.inkMuted, fontSize: 14, lineHeight: 20 }}>
                    {summary.comments}
                  </Text>
                </View>
              ) : null}
            </Card>
          ) : null}
        </>
      ) : null}

      <SectionHeader title="Recent Results" subtitle="Latest finished matches" />
      {recentMatches.length === 0 ? (
        <EmptyState title="No match results yet" subtitle="Completed matches will appear here." />
      ) : (
        recentMatches.map((match) => (
          <Card key={match.id}>
            <View style={styles.spread}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: colors.ink, fontSize: 15, fontWeight: "700" }}>
                  {match.name || eventSummary(match)}
                </Text>
                <Text style={{ color: colors.inkMuted, fontSize: 13 }}>
                  {formatEventCardDate(match.date)} · {match.location}
                </Text>
              </View>
              {match.scoreFor != null && match.scoreAgainst != null ? (
                <Pill
                  text={`${match.scoreFor} – ${match.scoreAgainst}${match.result ? ` · ${match.result.toUpperCase()}` : ""}`}
                  tone={match.result ?? undefined}
                />
              ) : (
                <Pill text={eventTypeLabel(match.type)} tone={match.type} />
              )}
            </View>
            {match.lineup ? (
              <Button
                label="View Lineup"
                kind="utility"
                compact
                icon={<Users size={14} color={colors.ink} />}
                onPress={() => setPreviewEvent(match)}
              />
            ) : null}
          </Card>
        ))
      )}

      <LineupPreviewModal
        visible={Boolean(previewEvent)}
        title={previewEvent ? `Lineup · ${previewEvent.name || eventSummary(previewEvent)}` : "Matchday Lineup"}
        lineup={previewEvent?.lineup}
        onClose={() => setPreviewEvent(null)}
      />

      <ModalSheet
        visible={statusOpen}
        title="Update Player Status"
        onClose={() => setStatusOpen(false)}
        footer={
          <>
            <Button label="Cancel" kind="utility" onPress={() => setStatusOpen(false)} style={{ flex: 1 }} />
            <Button
              label={statusPending ? "Submitting…" : "Submit"}
              disabled={statusPending}
              onPress={() => void submitStatus()}
              style={{ flex: 1 }}
            />
          </>
        }
      >
        <SegmentedControl
          value={statusKind}
          onChange={setStatusKind}
          options={[
            { value: "injury", label: "Injury Report" },
            { value: "leave", label: "Leave Request" },
          ]}
        />
        {statusError ? <Banner text={statusError} /> : null}
        {statusKind === "injury" ? (
          <>
            <Field
              label="Injury Area"
              value={injuryArea}
              onChangeText={setInjuryArea}
              placeholder="Right hamstring"
            />
            <DatePickerField label="Expected Return Date" value={expectedReturnDate} onChange={setExpectedReturnDate} />
            <Field
              label="Remarks (optional)"
              value={remarks}
              onChangeText={setRemarks}
              multiline
              placeholder="Seeing physio this week"
            />
          </>
        ) : (
          <>
            <DateRangeField
              label="Leave"
              start={leaveStart}
              end={leaveEnd}
              onChange={({ start, end }) => {
                setLeaveStart(start);
                setLeaveEnd(end);
              }}
            />
          </>
        )}
      </ModalSheet>
    </ScrollView>
  );
}

// Keep export name UpcomingScreen for compatibility
export const UpcomingScreen = PlayDashboardScreen;

export function EventCard({
  event,
  canReply,
  pending,
  onReply,
  onPreviewLineup,
  lineupIcon,
  colorScore = false,
}: {
  event: ClubEvent;
  canReply: boolean;
  pending: boolean;
  onReply: (status: PlayerReply) => void;
  onPreviewLineup?: () => void;
  lineupIcon?: ReactNode;
  colorScore?: boolean;
}) {
  const { colors } = useTheme();
  const status = event.myAttendance?.status ?? "unanswered";
  const locked = isWithinHoursOfStart(event.date, event.startTime, 12);

  return (
    <Card>
      <View style={styles.spread}>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={{ color: colors.ink, fontSize: 16, fontWeight: "700" }}>
            {event.name || eventSummary(event)}
          </Text>
          <Text style={{ color: colors.inkSecondary, fontSize: 13, fontWeight: "500" }}>
            {formatEventWhen(event.date, event.startTime)} · {event.location}
          </Text>
          {event.opponent ? (
            <Text style={{ color: colors.inkMuted, fontSize: 13 }}>vs {event.opponent}</Text>
          ) : null}
        </View>
        <Pill text={eventTypeLabel(event.type)} tone={event.type} />
      </View>

      {event.notes ? <Text style={{ color: colors.inkSecondary, fontSize: 13 }}>{event.notes}</Text> : null}

      {event.scoreFor != null && event.scoreAgainst != null ? (
        colorScore ? (
          <Text style={{ color: dashboardResultColor(event.result, colors), fontSize: 16, fontWeight: "700" }}>
            {event.scoreFor} – {event.scoreAgainst}
          </Text>
        ) : (
          <Text style={{ color: colors.inkMuted, fontSize: 13, fontWeight: "600" }}>
            Score: {event.scoreFor}–{event.scoreAgainst} {event.result ? `(${event.result})` : ""}
          </Text>
        )
      ) : null}

      {canReply ? (
        locked ? (
          <View style={styles.lockedRow}>
            <Shield size={14} color={colors.inkMuted} />
            <Text style={{ color: colors.inkMuted, fontSize: 12 }}>
              RSVP locked within 12 hours of kickoff.
            </Text>
          </View>
        ) : (
          <View style={styles.row}>
            <Button
              label="Present"
              kind="utility"
              compact
              selected={status === "present"}
              disabled={pending}
              onPress={() => onReply("present")}
              style={{ flex: 1 }}
            />
            <Button
              label="Maybe"
              kind="utility"
              compact
              selected={status === "maybe"}
              disabled={pending}
              onPress={() => onReply("maybe")}
              style={{ flex: 1 }}
            />
            <Button
              label="Absent"
              kind="utility"
              compact
              selected={status === "absent"}
              disabled={pending}
              onPress={() => onReply("absent")}
              style={{ flex: 1 }}
            />
          </View>
        )
      ) : null}

      <View style={styles.spread}>
        {event.myAttendance ? (
          <Text style={{ color: colors.inkMuted, fontSize: 12 }}>
            {attendanceLabel(status)} · {recorderLabel(event.myAttendance.recordedBy, "player")}
          </Text>
        ) : (
          <View />
        )}
        {onPreviewLineup ? (
          <Button
            label="Lineup"
            kind="ghost"
            compact
            icon={lineupIcon ?? <Users size={14} color={colors.primary} />}
            onPress={onPreviewLineup}
          />
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 36 },
  greetingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  title: { fontSize: 32, fontWeight: "700", letterSpacing: -0.96 },
  spread: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  row: { flexDirection: "row", gap: 8 },
  lockedRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  statCard: { flexGrow: 1, flexBasis: "45%", gap: 4 },
  statLabel: { fontSize: 12, fontWeight: "600" },
  statValue: { fontSize: 24, fontWeight: "700" },
});
