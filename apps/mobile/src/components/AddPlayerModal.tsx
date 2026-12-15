import {
  canonicalPosition,
  playerPositions,
  playerStatuses,
  playerStatusLabel,
  playerWriteSchema,
  type PlayerStatus,
} from "@myclub/shared";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { ApiError, api } from "../api";
import { useCreateActions } from "../createActions";
import { DatePickerField, DateRangeField, NumberField } from "../heroui-adapt";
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

/** Creates a player from the floating add menu without leaving the current screen. */
export function AddPlayerModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const session = useSession();
  const { notifySaved } = useCreateActions();
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [name, setName] = useState("");
  const [position, setPosition] = useState("");
  const [shirtNumber, setShirtNumber] = useState("");
  const [contact, setContact] = useState("");
  const [status, setStatus] = useState<PlayerStatus | "">("");
  const [injuryArea, setInjuryArea] = useState("");
  const [expectedReturnDate, setExpectedReturnDate] = useState("");
  const [leaveStart, setLeaveStart] = useState("");
  const [leaveEnd, setLeaveEnd] = useState("");
  const [goals, setGoals] = useState("");
  const [assists, setAssists] = useState("");
  const [saves, setSaves] = useState("");

  useEffect(() => {
    if (!visible) return;
    setName("");
    setPosition("");
    setShirtNumber("");
    setContact("");
    setStatus("");
    setInjuryArea("");
    setExpectedReturnDate("");
    setLeaveStart("");
    setLeaveEnd("");
    setGoals("");
    setAssists("");
    setSaves("");
    setFormError(null);
    setFieldErrors({});
  }, [visible]);

  function clearField(key: string) {
    setFieldErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  async function onCreatePlayer() {
    if (!session.token || !session.clubId || pending) return;
    setFormError(null);
    const parsedShirt = shirtNumber.trim() === "" ? null : Number(shirtNumber.trim());
    const isGoalkeeper = canonicalPosition(position) === "Goalkeeper";
    const candidate = {
      name,
      position,
      shirtNumber: parsedShirt,
      contact,
      ...(status ? { status } : {}),
      goals: Number(goals || 0),
      assists: Number(assists || 0),
      saves: isGoalkeeper ? Number(saves || 0) : 0,
      injuryArea: status === "injured" ? injuryArea : "",
      expectedReturnDate: status === "injured" && expectedReturnDate.trim() ? expectedReturnDate.trim() : null,
      leaveStart: status === "left" && leaveStart.trim() ? leaveStart.trim() : null,
      leaveEnd: status === "left" && leaveEnd.trim() ? leaveEnd.trim() : null,
    };
    const checked = playerWriteSchema.safeParse(candidate);
    if (!checked.success) {
      setFieldErrors(fieldMessages(checked.error.issues));
      return;
    }
    setPending(true);
    try {
      await api.createPlayer(session.token, session.clubId, checked.data);
      notifySaved();
      onClose();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Could not add player.");
    } finally {
      setPending(false);
    }
  }

  const goalkeeper = canonicalPosition(position) === "Goalkeeper";

  if (!visible) return null;

  return (
    <ModalSheet
      visible={visible}
      title="Add Player"
      onClose={onClose}
      footer={
        <>
          <Button label="Cancel" kind="utility" onPress={onClose} style={styles.flex} />
          <Button
            label={pending ? "Adding…" : "Add"}
            disabled={pending}
            onPress={() => void onCreatePlayer()}
            style={styles.flex}
          />
        </>
      }
    >
      {formError ? <Banner text={formError} /> : null}
      <Field
        label="Player Name"
        value={name}
        onChangeText={(value) => {
          setName(value);
          clearField("name");
        }}
        placeholder="Jordan Lee"
        error={fieldErrors.name}
      />
      <OptionChips
        label="Position"
        value={position}
        onChange={setPosition}
        options={playerPositions.map((item) => ({ value: item, label: item }))}
      />
      <View style={styles.row}>
        <View style={styles.flex}>
          <NumberField label="Shirt No." value={shirtNumber} onChange={setShirtNumber} min={0} steppers={false} />
        </View>
        <View style={styles.flex}>
          <Field label="Contact" value={contact} onChangeText={setContact} keyboardType="phone-pad" placeholder="555-0199" />
        </View>
      </View>
      <OptionChips
        label="Status"
        value={status}
        onChange={(next) => setStatus(next)}
        options={playerStatuses.map((item) => ({ value: item, label: playerStatusLabel(item) }))}
      />
      {status === "injured" ? (
        <>
          <Field
            label="Injury Area"
            value={injuryArea}
            onChangeText={(value) => {
              setInjuryArea(value);
              clearField("injuryArea");
            }}
            placeholder="Ankle sprain"
            error={fieldErrors.injuryArea}
          />
          <DatePickerField label="Expected Return Date" value={expectedReturnDate} onChange={setExpectedReturnDate} />
        </>
      ) : null}
      {status === "left" ? (
        <DateRangeField
          label="Leave"
          start={leaveStart}
          end={leaveEnd}
          onChange={({ start, end }) => {
            setLeaveStart(start);
            setLeaveEnd(end);
          }}
        />
      ) : null}
      <View style={styles.row}>
        <View style={styles.flex}>
          <NumberField label="Goals" value={goals} onChange={setGoals} min={0} steppers={false} />
        </View>
        <View style={styles.flex}>
          <NumberField label="Assists" value={assists} onChange={setAssists} min={0} steppers={false} />
        </View>
        {goalkeeper ? (
          <View style={styles.flex}>
            <NumberField label="Saves" value={saves} onChange={setSaves} min={0} steppers={false} />
          </View>
        ) : null}
      </View>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 8 },
  flex: { flex: 1 },
});
