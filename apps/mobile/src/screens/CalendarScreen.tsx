import {
  eventSummary,
  localISODate,
  monthBounds,
  type ClubEvent,
} from "@myclub/shared";
import { RectangleCircle } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text } from "react-native";
import { ApiError, api } from "../api";
import { LineupPreviewModal } from "../components/LineupPitch";
import { MonthCalendar } from "../heroui-adapt";
import { useSession } from "../session";
import { useTheme } from "../theme";
import { Banner, EmptyState } from "../ui";
import { useCalendarRefocus } from "./calendarFocus";
import { EventCard, type PlayerReply } from "./UpcomingScreen";

export function CalendarScreen({ initialDate }: { initialDate?: string }) {
  const session = useSession();
  const { colors } = useTheme();
  const now = new Date();
  const [cursor, setCursor] = useState(() => {
    if (initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate)) {
      const [y, m] = initialDate.split("-").map(Number);
      return { year: y, monthIndex: m - 1 };
    }
    return { year: now.getFullYear(), monthIndex: now.getMonth() };
  });
  const [selected, setSelected] = useState(initialDate ?? localISODate(now));
  const [events, setEvents] = useState<ClubEvent[]>([]);
  const [playerLinked, setPlayerLinked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [previewEvent, setPreviewEvent] = useState<ClubEvent | null>(null);

  const resetCalendar = useCallback(
    (selection: { year: number; monthIndex: number; selected: string }) => {
      setCursor({ year: selection.year, monthIndex: selection.monthIndex });
      setSelected(selection.selected);
    },
    [],
  );
  useCalendarRefocus(resetCalendar);

  useEffect(() => {
    if (initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate)) {
      const [y, m] = initialDate.split("-").map(Number);
      setCursor({ year: y, monthIndex: m - 1 });
      setSelected(initialDate);
    }
  }, [initialDate]);

  useEffect(() => {
    if (!session.token || !session.clubId) return;
    const token = session.token;
    const clubId = session.clubId;
    const bounds = monthBounds(cursor.year, cursor.monthIndex);
    let cancelled = false;
    api
      .events(token, clubId, { from: bounds.from, to: bounds.to })
      .then((result) => {
        if (cancelled) return;
        setEvents(result.events);
        setPlayerLinked(session.role === "player" ? result.playerLinked !== false : false);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load the calendar.");
      });
    return () => {
      cancelled = true;
    };
  }, [cursor, session.token, session.clubId, session.role]);

  async function reply(eventId: string, status: PlayerReply) {
    if (!session.token || !session.clubId) return;
    setPendingId(eventId);
    setError(null);
    try {
      const result = await api.setAttendance(session.token, session.clubId, eventId, { status });
      setEvents((current) =>
        current.map((event) =>
          event.id === eventId
            ? { ...event, myAttendance: { status: result.attendance.status, recordedBy: result.attendance.recordedBy } }
            : event,
        ),
      );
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

  const byDate = new Map<string, ClubEvent[]>();
  for (const event of events) {
    const list = byDate.get(event.date) ?? [];
    list.push(event);
    byDate.set(event.date, list);
  }
  const dayEvents = (byDate.get(selected) ?? []).sort((a, b) => a.startTime.localeCompare(b.startTime));
  const canReply = session.role === "player" && playerLinked;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.canvasSoft }} contentContainerStyle={styles.content}>
      <Text style={[styles.title, { color: colors.ink }]}>Calendar</Text>
      {error ? <Banner text={error} /> : null}
      <MonthCalendar
        accessibilityLabel="Club calendar"
        year={cursor.year}
        monthIndex={cursor.monthIndex}
        selected={selected}
        marked={events.map((event) => event.date)}
        onSelect={setSelected}
        onMonthChange={(next) => {
          setCursor(next);
          setSelected(monthBounds(next.year, next.monthIndex).from);
        }}
      />

      <Text style={[styles.section, { color: colors.ink }]}>{selected}</Text>
      {dayEvents.length === 0 ? (
        <EmptyState title="Nothing on this day" subtitle="Select another day on the calendar." />
      ) : (
        dayEvents.map((event) => (
          <EventCard
            key={event.id}
            event={event}
            canReply={canReply}
            pending={pendingId === event.id}
            onReply={(status) => void reply(event.id, status)}
            onPreviewLineup={event.lineup ? () => setPreviewEvent(event) : undefined}
            lineupIcon={<RectangleCircle size={14} color={colors.primary} />}
            colorScore
          />
        ))
      )}

      <LineupPreviewModal
        visible={Boolean(previewEvent)}
        title={previewEvent ? `Lineup · ${previewEvent.name || eventSummary(previewEvent)}` : "Matchday Lineup"}
        lineup={previewEvent?.lineup}
        onClose={() => setPreviewEvent(null)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 36 },
  title: { fontSize: 32, fontWeight: "700", letterSpacing: -0.96 },
  section: { fontSize: 17, fontWeight: "700", marginTop: 6 },
});
