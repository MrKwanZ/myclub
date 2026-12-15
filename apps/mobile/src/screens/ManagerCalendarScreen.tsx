import {
  eventPatchSchema,
  eventSummary,
  eventTypeLabel,
  eventTypes,
  eventWriteSchema,
  formatEventWhen,
  localISODate,
  monthBounds,
  type ClubEvent,
  type EventType,
} from "@myclub/shared";
import { FieldError } from "heroui-native";
import { Edit2, RectangleCircle, Trash2, Upload } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { ApiError, api } from "../api";
import { useCreateActions } from "../createActions";
import { CsvImportModal } from "../components/CsvImportModal";
import { LineupPreviewModal } from "../components/LineupPitch";
import { DatePickerField, MonthCalendar, NumberField } from "../heroui-adapt";
import { useSession } from "../session";
import { useTheme } from "../theme";
import { useCalendarRefocus } from "./calendarFocus";
import { dashboardResultColor } from "./ManagerDashboardScreen";
import {
  Banner,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  ModalSheet,
  OptionChips,
  Pill,
} from "../ui";

function fieldMessages(issues: { path: PropertyKey[]; message: string }[]) {
  const messages: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "");
    if (key && !messages[key]) messages[key] = issue.message;
  }
  return messages;
}

export function missingEventFields(input: {
  name: string;
  type: string;
  date: string;
  startTime: string;
  location: string;
  opponent: string;
  isMatch: boolean;
}) {
  const messages: Record<string, string> = {};
  if (!input.name.trim()) messages.name = "Event name is required.";
  if (!input.type) messages.type = "Choose an event type.";
  if (!input.date.trim()) messages.date = "Date is required.";
  if (!input.startTime.trim()) messages.startTime = "Start time is required.";
  if (!input.location.trim()) messages.location = "Location is required.";
  if (input.isMatch && !input.opponent.trim()) messages.opponent = "Opponent is required.";
  return messages;
}

export function ManagerCalendarScreen({ initialDate }: { initialDate?: string }) {
  const session = useSession();
  const { revision } = useCreateActions();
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
  const [error, setError] = useState<string | null>(null);

  const [csvOpen, setCsvOpen] = useState(false);
  const [previewEvent, setPreviewEvent] = useState<ClubEvent | null>(null);

  // Create / Edit event modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ClubEvent | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<EventType | "">("");
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [opponent, setOpponent] = useState("");
  const [scoreFor, setScoreFor] = useState("");
  const [scoreAgainst, setScoreAgainst] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [deleting, setDeleting] = useState<ClubEvent | null>(null);
  const [deletePending, setDeletePending] = useState(false);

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
  }, [load, revision]);

  async function onDelete() {
    if (!session.token || !session.clubId || !deleting) return;
    setDeletePending(true);
    setError(null);
    try {
      await api.deleteEvent(session.token, session.clubId, deleting.id);
      setDeleting(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete the event.");
    } finally {
      setDeletePending(false);
    }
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
    setFieldErrors({});
    setModalOpen(true);
  }

  async function onSave() {
    if (!session.token || !session.clubId) return;
    setFormError(null);
    const isMatch = type === "match" || type === "friendly";
    const missing = missingEventFields({ name, type, date, startTime, location, opponent, isMatch });
    if (!type || Object.keys(missing).length > 0) {
      setFieldErrors(missing);
      return;
    }
    const parsedFor = isMatch && scoreFor.trim() !== "" ? Number(scoreFor.trim()) : null;
    const parsedAgainst = isMatch && scoreAgainst.trim() !== "" ? Number(scoreAgainst.trim()) : null;

    const candidate = {
      name,
      type,
      date,
      startTime,
      location,
      notes,
      opponent: isMatch ? opponent.trim() : null,
      scoreFor: parsedFor,
      scoreAgainst: parsedAgainst,
    };

    const schema = editing ? eventPatchSchema : eventWriteSchema;
    const checked = schema.safeParse(candidate);
    if (!checked.success) {
      setFieldErrors(fieldMessages(checked.error.issues));
      return;
    }

    setFieldErrors({});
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
        <Text style={[styles.title, { color: colors.ink }]}>Events</Text>
        <Button
          label="Import"
          kind="utility"
          compact
          icon={<Upload size={14} color={colors.ink} />}
          onPress={() => setCsvOpen(true)}
        />
      </View>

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
        <EmptyState title="No events on this day" subtitle="Nothing is scheduled for this day." />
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
              <Text
                style={{ color: dashboardResultColor(event.result, colors), fontSize: 16, fontWeight: "700" }}
              >
                {event.scoreFor} – {event.scoreAgainst}
              </Text>
            ) : null}
            <View style={styles.cardActions}>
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
                    icon={<RectangleCircle size={14} color={colors.primary} />}
                    onPress={() => setPreviewEvent(event)}
                  />
                ) : null}
              </View>
              <Button
                label="Delete"
                kind="danger-ghost"
                compact
                icon={<Trash2 size={14} color={colors.danger} />}
                onPress={() => setDeleting(event)}
              />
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
        <Field
          label="Event Name"
          value={name}
          onChangeText={(value) => {
            setName(value);
            setFieldErrors((current) => clearField(current, "name"));
          }}
          placeholder="Evening Training"
          error={fieldErrors.name}
        />
        <OptionChips
          label="Type"
          value={type}
          onChange={(next) => {
            setType(next);
            setFieldErrors((current) => clearField(current, "type"));
          }}
          options={eventTypes.map((t) => ({ value: t, label: eventTypeLabel(t) }))}
        />
        {fieldErrors.type ? <FieldError>{fieldErrors.type}</FieldError> : null}
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <DatePickerField
              label="Date"
              value={date}
              onChange={(value) => {
                setDate(value);
                setFieldErrors((current) => clearField(current, "date"));
              }}
              error={fieldErrors.date}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Field
              label="Start Time"
              value={startTime}
              onChangeText={(value) => {
                setStartTime(value);
                setFieldErrors((current) => clearField(current, "startTime"));
              }}
              placeholder="19:00"
              error={fieldErrors.startTime}
            />
          </View>
        </View>
        <Field
          label="Location"
          value={location}
          onChangeText={(value) => {
            setLocation(value);
            setFieldErrors((current) => clearField(current, "location"));
          }}
          placeholder="City Pitch 2"
          error={fieldErrors.location}
        />
        {showMatchFields ? (
          <>
            <Field
              label="Opponent"
              value={opponent}
              onChangeText={(value) => {
                setOpponent(value);
                setFieldErrors((current) => clearField(current, "opponent"));
              }}
              placeholder="Westside United"
              error={fieldErrors.opponent}
            />
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <NumberField label="Score For" value={scoreFor} onChange={setScoreFor} min={0} />
              </View>
              <View style={{ flex: 1 }}>
                <NumberField label="Score Against" value={scoreAgainst} onChange={setScoreAgainst} min={0} />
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

      <ConfirmDialog
        visible={deleting !== null}
        title="Delete event"
        message={deleting ? `Delete ${deleting.name || eventSummary(deleting)}? This cannot be undone.` : ""}
        confirmLabel="Delete this event"
        danger
        pending={deletePending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void onDelete()}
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

function clearField(current: Record<string, string>, key: string) {
  if (!current[key]) return current;
  const next = { ...current };
  delete next[key];
  return next;
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 36 },
  title: { fontSize: 32, fontWeight: "700", letterSpacing: -0.96 },
  section: { fontSize: 17, fontWeight: "700", marginTop: 6 },
  spread: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  row: { flexDirection: "row", gap: 8, alignItems: "center" },
  cardActions: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
});
