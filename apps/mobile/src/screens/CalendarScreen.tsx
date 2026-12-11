import {
  eventSummary,
  localISODate,
  monthBounds,
  monthGrid,
  monthTitle,
  shiftMonth,
  type ClubEvent,
} from "@myclub/shared";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { ApiError, api } from "../api";
import { LineupPreviewModal } from "../components/LineupPitch";
import { useSession } from "../session";
import { useTheme } from "../theme";
import { Banner, Button, EmptyState } from "../ui";
import { EventCard, type PlayerReply } from "./UpcomingScreen";

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function CalendarScreen({ initialDate }: { initialDate?: string }) {
  const session = useSession();
  const { colors } = useTheme();
  const now = new Date();
  const [today] = useState(localISODate(now));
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

  function move(delta: number) {
    const next = shiftMonth(cursor.year, cursor.monthIndex, delta);
    setCursor(next);
    setSelected(monthBounds(next.year, next.monthIndex).from);
  }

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

  const cells = monthGrid(cursor.year, cursor.monthIndex);
  const weeks: Array<Array<string | null>> = [];
  for (let index = 0; index < cells.length; index += 7) weeks.push(cells.slice(index, index + 7));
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
      <View style={styles.spread}>
        <Text style={[styles.month, { color: colors.ink }]}>{monthTitle(cursor.year, cursor.monthIndex)}</Text>
        <View style={styles.row}>
          <Button
            label="Prev"
            kind="utility"
            compact
            icon={<ChevronLeft size={15} color={colors.ink} />}
            onPress={() => move(-1)}
          />
          <Button
            label="Next"
            kind="utility"
            compact
            icon={<ChevronRight size={15} color={colors.ink} />}
            onPress={() => move(1)}
          />
        </View>
      </View>

      <View style={styles.week}>
        {weekdays.map((day) => (
          <Text key={day} style={[styles.weekday, { color: colors.inkMuted }]}>
            {day}
          </Text>
        ))}
      </View>
      {weeks.map((week, weekIndex) => (
        <View key={weekIndex} style={styles.weekRow}>
          {week.map((iso, dayIndex) => {
            if (!iso) return <View key={`empty-${weekIndex}-${dayIndex}`} style={styles.cell} />;
            const count = byDate.get(iso)?.length ?? 0;
            const active = iso === selected;
            return (
              <Pressable
                key={iso}
                accessibilityRole="button"
                onPress={() => setSelected(iso)}
                style={[
                  styles.cell,
                  styles.day,
                  {
                    backgroundColor: active ? colors.primarySoft : colors.card,
                    borderColor: active ? colors.primary : colors.hairline,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.num,
                    { color: iso === today ? colors.primary : colors.ink },
                  ]}
                >
                  {Number(iso.slice(-2))}
                </Text>
                {count > 0 ? <Text style={[styles.count, { color: colors.teal }]}>{count}</Text> : null}
              </Pressable>
            );
          })}
        </View>
      ))}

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
  month: { fontSize: 18, fontWeight: "700" },
  section: { fontSize: 17, fontWeight: "700", marginTop: 6 },
  spread: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  row: { flexDirection: "row", gap: 8 },
  week: { flexDirection: "row" },
  weekRow: { flexDirection: "row", gap: 4 },
  weekday: { flex: 1, textAlign: "center", fontSize: 12, fontWeight: "600" },
  cell: { flex: 1, minHeight: 50 },
  day: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 4,
    justifyContent: "space-between",
  },
  num: { fontSize: 13, fontWeight: "600" },
  count: { fontSize: 11, fontWeight: "700" },
});
