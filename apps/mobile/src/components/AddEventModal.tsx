import {
  eventTypeLabel,
  eventTypes,
  eventWriteSchema,
  type EventType,
} from "@myclub/shared";
import { FieldError } from "heroui-native";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { ApiError, api } from "../api";
import { useCreateActions } from "../createActions";
import { DatePickerField, NumberField } from "../heroui-adapt";
import { missingEventFields } from "../screens/ManagerCalendarScreen";
import { useSession } from "../session";
import { Banner, Button, Field, ModalSheet, OptionChips } from "../ui";

function fieldMessages(issues: { path: PropertyKey[]; message: string }[]) {
  const messages: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "");
    if (key && !messages[key]) messages[key] = issue.message;
  }
  return messages;
}

function clearField(current: Record<string, string>, key: string) {
  if (!current[key]) return current;
  const next = { ...current };
  delete next[key];
  return next;
}

/** Creates an event from the floating add menu without leaving the current screen. */
export function AddEventModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const session = useSession();
  const { notifySaved } = useCreateActions();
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

  useEffect(() => {
    if (!visible) return;
    setName("");
    setType("");
    setDate("");
    setStartTime("");
    setLocation("");
    setNotes("");
    setOpponent("");
    setScoreFor("");
    setScoreAgainst("");
    setFormError(null);
    setFieldErrors({});
  }, [visible]);

  async function onSave() {
    if (!session.token || !session.clubId || pending) return;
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
    const checked = eventWriteSchema.safeParse(candidate);
    if (!checked.success) {
      setFieldErrors(fieldMessages(checked.error.issues));
      return;
    }
    setPending(true);
    try {
      await api.createEvent(session.token, session.clubId, checked.data);
      notifySaved();
      onClose();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Could not save event.");
    } finally {
      setPending(false);
    }
  }

  const showMatchFields = type === "match" || type === "friendly";

  if (!visible) return null;

  return (
    <ModalSheet
      visible={visible}
      title="New Event"
      onClose={onClose}
      footer={
        <>
          <Button label="Cancel" kind="utility" onPress={onClose} style={styles.flex} />
          <Button label={pending ? "Adding…" : "Add"} disabled={pending} onPress={() => void onSave()} style={styles.flex} />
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
        options={eventTypes.map((item) => ({ value: item, label: eventTypeLabel(item) }))}
      />
      {fieldErrors.type ? <FieldError>{fieldErrors.type}</FieldError> : null}
      <View style={styles.row}>
        <View style={styles.flex}>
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
        <View style={styles.flex}>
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
            <View style={styles.flex}>
              <NumberField label="Score For" value={scoreFor} onChange={setScoreFor} min={0} />
            </View>
            <View style={styles.flex}>
              <NumberField label="Score Against" value={scoreAgainst} onChange={setScoreAgainst} min={0} />
            </View>
          </View>
        </>
      ) : null}
      <Field label="Notes (optional)" value={notes} onChangeText={setNotes} multiline />
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 8, alignItems: "center" },
  flex: { flex: 1 },
});
