import { clubPatchSchema, type Club } from "@myclub/shared";
import { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { ControlField, Description, Label } from "heroui-native";
import { ApiError, api } from "../api";
import { NumberField } from "../heroui-adapt";
import { useSession } from "../session";
import { useTheme } from "../theme";
import { Banner, Button, LoadingView } from "../ui";

/** Club attendance-alert toggle. The percentage field is hidden while the alert is off. */
export function AttendanceAlertScreen() {
  const session = useSession();
  const { colors } = useTheme();
  const [club, setClub] = useState<Club | null>(null);
  const [loading, setLoading] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [percent, setPercent] = useState("");
  const [msg, setMsg] = useState<{ text: string; ok?: boolean } | null>(null);
  const [pending, setPending] = useState(false);

  const load = useCallback(async () => {
    if (!session.token || !session.clubId) return;
    const res = await api.club(session.token, session.clubId);
    setClub(res.club);
    setEnabled(res.club.attendanceAlertEnabled);
    setPercent(res.club.attendanceAlertPercent != null ? String(res.club.attendanceAlertPercent) : "");
  }, [session.token, session.clubId]);

  useEffect(() => {
    setLoading(true);
    load()
      .catch((err) => setMsg({ text: err instanceof Error ? err.message : "Could not load the attendance alert." }))
      .finally(() => setLoading(false));
  }, [load]);

  async function onSave() {
    if (!session.token || !session.clubId) return;
    setMsg(null);
    const parsedPercent = enabled ? (percent.trim() === "" ? null : Number(percent.trim())) : null;
    const payload = {
      attendanceAlertEnabled: enabled,
      attendanceAlertPercent: Number.isFinite(parsedPercent) ? parsedPercent : null,
    };
    const checked = clubPatchSchema.safeParse(payload);
    if (!checked.success) {
      setMsg({ text: checked.error.issues[0]?.message ?? "Check the attendance alert." });
      return;
    }
    setPending(true);
    try {
      const res = await api.updateClub(session.token, session.clubId, checked.data);
      setClub(res.club);
      setEnabled(res.club.attendanceAlertEnabled);
      setPercent(res.club.attendanceAlertPercent != null ? String(res.club.attendanceAlertPercent) : "");
      setMsg({ text: "Attendance alert saved.", ok: true });
    } catch (err) {
      setMsg({ text: err instanceof ApiError ? err.message : "Could not save the attendance alert." });
    } finally {
      setPending(false);
    }
  }

  if (loading && !club) return <LoadingView label="Loading attendance alert…" />;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.canvasSoft }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={[styles.title, { color: colors.ink }]}>Attendance alert</Text>
      {msg ? <Banner text={msg.text} ok={msg.ok} /> : null}
      <ControlField
        accessibilityLabel="Attendance alert"
        isSelected={enabled}
        onSelectedChange={setEnabled}
      >
        <View style={styles.copy}>
          <Label>Attendance alert</Label>
          <Description>Alert players when attendance drops below a target percentage.</Description>
        </View>
        <ControlField.Indicator />
      </ControlField>
      {enabled ? (
        <NumberField
          label="Minimum Attendance (%)"
          value={percent}
          onChange={setPercent}
          min={1}
          max={100}
          hint="Whole number from 1 to 100"
        />
      ) : null}
      <Button label={pending ? "Saving…" : "Save"} disabled={pending} onPress={() => void onSave()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 16, paddingBottom: 40 },
  title: { fontSize: 32, fontWeight: "700", letterSpacing: -0.96 },
  copy: { flex: 1, gap: 2 },
});
