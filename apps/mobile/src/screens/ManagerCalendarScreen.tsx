import {
  eventPatchSchema,
  eventSummary,
  eventTypeLabel,
  eventTypes,
  eventWriteSchema,
  formatEventWhen,
  localISODate,
  monthBounds,
  monthGrid,
  monthTitle,
  shiftMonth,
  type ClubEvent,
  type EventType,
} from "@myclub/shared";
import { ChevronLeft, ChevronRight, Edit2, Plus, Upload, Users } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { ApiError, api } from "../api";
import { CsvImportModal } from "../components/CsvImportModal";
import { LineupPreviewModal } from "../components/LineupPitch";
import { useSession } from "../session";
import { useTheme } from "../theme";
import {
  Banner,
  Button,
  Card,
  EmptyState,
  Field,
  ModalSheet,
  OptionChips,
  Pill,
} from "../ui";

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function ManagerCalendarScreen({ initialDate }: { initialDate?: string }) {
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
  const [error, setError] = useState<string | null>(null);

  const [csvOpen, setCsvOpen] = useState(false);
  const [previewEvent, setPreviewEvent] = useState<ClubEvent | null>(null);

  // Create / Edit event modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ClubEvent | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<EventType>("training");
  const [date, setDate] = useState(selected);
  const [startTime, setStartTime] = useState("19:00");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [opponent, setOpponent] = useState("");
  const [scoreFor, setScoreFor] = useState("");
  const [scoreAgainst, setScoreAgainst] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate)) {
      const [y, m] = initialDate.split("-").map(Number);
      setCursor({ year: y, monthIndex: m - 1 });
      setSelected(initialDate);
    }
  }, [initialDate]);

  const load = useCallback(async () => {
    if (!session.token || !session.clubId) return;
    const bounds = monthBounds(cursor.year, cursor.monthIndex);
    const result = await api.events(session.token, session.clubId, { from: bounds.from, to: bounds.to });
    setEvents(result.events);
  }, [cursor, session.token, session.clubId]);

  useEffect(() => {
    setError(null);
    load().catch((err: unknown) => {
      setError(err instanceof Error ? err.message : "Could not load calendar.");
    });
  }, [load]);

  function move(delta: number) {
    const next = shiftMonth(cursor.year, cursor.monthIndex, delta);
    setCursor(next);
    setSelected(monthBounds(next.year, next.monthIndex).from);
  }

  function openCreate() {
    setEditing(null);
    setName("");
    setType("training");
    setDate(selected);
    setStartTime("19:00");
    setLocation("");
    setNotes("");
    setOpponent("");
    setScoreFor("");
    setScoreAgainst("");
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(event: ClubEvent) {
    setEditing(event);
    setName(event.name);
    setType(event.type);
    setDate(event.date);
    setStartTime(event.startTime);
    setLocation(event.location);
    setNotes(event.notes);
    setOpponent(event.opponent ?? "");
    setScoreFor(event.scoreFor != null ? String(event.scoreFor) : "");
    setScoreAgainst(event.scoreAgainst != null ? String(event.scoreAgainst) : "");
    setFormError(null);
    setModalOpen(true);
  }

  async function onSave() {
    if (!session.token || !session.clubId) return;
    setFormError(null);
    const isMatch = type === "match" || type === "friendly";
    const parsedFor = isMatch && scoreFor.trim() !== "" ? Number(scoreFor.trim()) : null;
    const parsedAgainst = isMatch && scoreAgainst.trim() !== "" ? Number(scoreAgainst.trim()) : null;

    const candidate = {
      name,
      type,
      date,
      startTime,
      location,
      notes,
      opponent: isMatch && opponent.trim() ? opponent.trim() : null,
      scoreFor: parsedFor,
      scoreAgainst: parsedAgainst,
    };

    const schema = editing ? eventPatchSchema : eventWriteSchema;
    const checked = schema.safeParse(candidate);
    if (!checked.success) {
      setFormError(checked.error.issues[0]?.message ?? "Check event details.");
      return;
    }

    setPending(true);
    try {
      if (editing) {
        await api.updateEvent(session.token, session.clubId, editing.id, checked.data);
      } else {
        await api.createEvent(session.token, session.clubId, eventWriteSchema.parse(candidate));
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Could not save event.");
    } finally {
      setPending(false);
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
  const showMatchFields = type === "match" || type === "friendly";

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.canvasSoft }} contentContainerStyle={styles.content}>
      <View style={styles.spread}>
        <Text style={[styles.title, { color: colors.ink }]}>Calendar</Text>
        <View style={styles.row}>
          <Button
            label="Import"
            kind="utility"
            compact
            icon={<Upload size={14} color={colors.ink} />}
            onPress={() => setCsvOpen(true)}
          />
          <Button
            label="Add"
            compact
            icon={<Plus size={15} color={colors.onPrimary} />}
            onPress={openCreate}
          />
        </View>
      </View>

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
                <Text style={[styles.num, { color: iso === today ? colors.primary : colors.ink }]}>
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
        <EmptyState title="No events on this day" subtitle="Tap Add to schedule training, match, friendly, or leisure." />
      ) : (
        dayEvents.map((event) => (
          <Card key={event.id}>
            <View style={styles.spread}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: colors.ink, fontSize: 16, fontWeight: "700" }}>
                  {event.name || eventSummary(event)}
                </Text>
                <Text style={{ color: colors.inkSecondary, fontSize: 13 }}>
                  {formatEventWhen(event.date, event.startTime)} · {event.location}
                </Text>
                {event.opponent ? (
                  <Text style={{ color: colors.inkMuted, fontSize: 13 }}>vs {event.opponent}</Text>
                ) : null}
              </View>
              <Pill text={eventTypeLabel(event.type)} tone={event.type} />
            </View>
            {event.notes ? <Text style={{ color: colors.inkMuted, fontSize: 13 }}>{event.notes}</Text> : null}
            {event.scoreFor != null && event.scoreAgainst != null ? (
              <View style={styles.row}>
                <Pill
                  text={`${event.scoreFor} – ${event.scoreAgainst}${event.result ? ` · ${event.result.toUpperCase()}` : ""}`}
                  tone={event.result ?? undefined}
                />
              </View>
            ) : null}
            <View style={styles.row}>
              <Button
                label="Edit / Score"
                kind="utility"
                compact
                icon={<Edit2 size={14} color={colors.ink} />}
                onPress={() => openEdit(event)}
              />
              {event.lineup ? (
                <Button
                  label="Lineup"
                  kind="ghost"
                  compact
                  icon={<Users size={14} color={colors.primary} />}
                  onPress={() => setPreviewEvent(event)}
                />
              ) : null}
            </View>
          </Card>
        ))
      )}

      <ModalSheet
        visible={modalOpen}
        title={editing ? "Edit Event" : "New Event"}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button label="Cancel" kind="utility" onPress={() => setModalOpen(false)} style={{ flex: 1 }} />
            <Button
              label={pending ? "Saving…" : "Save"}
              disabled={pending}
              onPress={() => void onSave()}
              style={{ flex: 1 }}
            />
          </>
        }
      >
        {formError ? <Banner text={formError} /> : null}
        <Field label="Event Name" value={name} onChangeText={setName} placeholder="Evening Training" />
        <OptionChips
          label="Type"
          value={type}
          onChange={setType}
          options={eventTypes.map((t) => ({ value: t, label: eventTypeLabel(t) }))}
        />
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Field label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} placeholder="2026-12-12" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Start Time (HH:mm)" value={startTime} onChangeText={setStartTime} placeholder="19:00" />
          </View>
        </View>
        <Field label="Location" value={location} onChangeText={setLocation} placeholder="City Pitch 2" />
        {showMatchFields ? (
          <>
            <Field label="Opponent (optional)" value={opponent} onChangeText={setOpponent} placeholder="Westside United" />
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Field label="Score For" value={scoreFor} onChangeText={setScoreFor} keyboardType="number-pad" placeholder="2" />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Score Against" value={scoreAgainst} onChangeText={setScoreAgainst} keyboardType="number-pad" placeholder="1" />
              </View>
            </View>
          </>
        ) : null}
        <Field label="Notes (optional)" value={notes} onChangeText={setNotes} multiline />
      </ModalSheet>

      <CsvImportModal
        visible={csvOpen}
        kind="events"
        onClose={() => setCsvOpen(false)}
        onImported={() => void load()}
      />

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
  spread: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  row: { flexDirection: "row", gap: 8, alignItems: "center" },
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
