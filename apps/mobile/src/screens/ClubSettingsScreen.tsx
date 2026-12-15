import { clubPatchSchema, type Club } from "@myclub/shared";
import { Image as ImageIcon, Trash2 } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { ApiError, api } from "../api";
import { useSession } from "../session";
import { useTheme } from "../theme";
import { Banner, Button, Card, Field, LoadingView } from "../ui";
import { NumberField } from "../heroui-adapt";
import { pickImageFile } from "../utils/files";

export function ClubSettingsScreen() {
  const session = useSession();
  const { colors } = useTheme();
  const [club, setClub] = useState<Club | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [goals, setGoals] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [jerseys, setJerseys] = useState<string[]>([]);
  const [alertEnabled, setAlertEnabled] = useState(false);
  const [alertPercent, setAlertPercent] = useState("70");

  const [msg, setMsg] = useState<{ text: string; ok?: boolean } | null>(null);
  const [pending, setPending] = useState(false);

  const load = useCallback(async () => {
    if (!session.token || !session.clubId) return;
    const res = await api.club(session.token, session.clubId);
    setClub(res.club);
    setName(res.club.name);
    setDescription(res.club.description);
    setGoals(res.club.goals);
    setLogoUrl(res.club.logoUrl);
    setJerseys(res.club.jerseys ?? []);
    setAlertEnabled(res.club.attendanceAlertEnabled);
    setAlertPercent(res.club.attendanceAlertPercent != null ? String(res.club.attendanceAlertPercent) : "");
  }, [session.token, session.clubId]);

  useEffect(() => {
    setLoading(true);
    load()
      .catch((err) => setMsg({ text: err instanceof Error ? err.message : "Could not load club settings." }))
      .finally(() => setLoading(false));
  }, [load]);

  async function onUploadLogo() {
    if (!session.token || !session.clubId) return;
    setMsg(null);
    try {
      const picked = await pickImageFile();
      if (!picked) return;
      setPending(true);
      const res = await api.uploadLogo(session.token, session.clubId, picked);
      if (res.club) {
        setClub(res.club);
        setLogoUrl(res.club.logoUrl);
        await session.refreshUser();
      } else if (res.logoUrl) {
        setLogoUrl(res.logoUrl);
      }
      setMsg({ text: "Club logo updated.", ok: true });
    } catch (err) {
      setMsg({ text: err instanceof Error ? err.message : "Could not upload logo." });
    } finally {
      setPending(false);
    }
  }

  async function onUploadJersey() {
    if (!session.token || !session.clubId) return;
    setMsg(null);
    try {
      const picked = await pickImageFile();
      if (!picked) return;
      setPending(true);
      const res = await api.uploadJersey(session.token, session.clubId, picked);
      if (res.club) {
        setClub(res.club);
        setJerseys(res.club.jerseys ?? []);
      }
      setMsg({ text: "Jersey added.", ok: true });
    } catch (err) {
      setMsg({ text: err instanceof Error ? err.message : "Could not upload jersey." });
    } finally {
      setPending(false);
    }
  }

  async function onRemoveJersey(index: number) {
    if (!session.token || !session.clubId) return;
    const next = jerseys.filter((_, i) => i !== index);
    setPending(true);
    setMsg(null);
    try {
      const res = await api.updateClub(session.token, session.clubId, { jerseys: next });
      setClub(res.club);
      setJerseys(res.club.jerseys ?? []);
      setMsg({ text: "Jersey removed.", ok: true });
    } catch (err) {
      setMsg({ text: err instanceof ApiError ? err.message : "Could not remove jersey." });
    } finally {
      setPending(false);
    }
  }

  async function onSave() {
    if (!session.token || !session.clubId) return;
    setMsg(null);
    const parsedPercent = alertEnabled
      ? alertPercent.trim() === ""
        ? null
        : Number(alertPercent.trim())
      : null;

    const payload = {
      name,
      description,
      goals,
      attendanceAlertEnabled: alertEnabled,
      attendanceAlertPercent: Number.isFinite(parsedPercent) ? parsedPercent : null,
    };

    const checked = clubPatchSchema.safeParse(payload);
    if (!checked.success) {
      setMsg({ text: checked.error.issues[0]?.message ?? "Check the club settings." });
      return;
    }

    setPending(true);
    try {
      const res = await api.updateClub(session.token, session.clubId, checked.data);
      setClub(res.club);
      await session.refreshUser();
      setMsg({ text: "Club settings saved.", ok: true });
    } catch (err) {
      setMsg({ text: err instanceof ApiError ? err.message : "Could not save club settings." });
    } finally {
      setPending(false);
    }
  }

  if (loading && !club) return <LoadingView label="Loading club settings…" />;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.canvasSoft }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            load().finally(() => setRefreshing(false));
          }}
        />
      }
    >
      <Text style={[styles.title, { color: colors.ink }]}>Club Settings</Text>
      {msg ? <Banner text={msg.text} ok={msg.ok} /> : null}

      <Card>
        <Text style={[styles.heading, { color: colors.ink }]}>Club Branding</Text>
        <View style={styles.logoRow}>
          {logoUrl ? (
            <Image source={{ uri: logoUrl }} style={styles.logoImg} resizeMode="contain" />
          ) : (
            <View style={[styles.logoPlaceholder, { backgroundColor: colors.canvasSoft, borderColor: colors.hairline }]}>
              <Text style={{ color: colors.inkMuted, fontSize: 12 }}>No logo</Text>
            </View>
          )}
          <Button
            label="Upload Logo"
            kind="utility"
            compact
            icon={<ImageIcon size={15} color={colors.ink} />}
            disabled={pending}
            onPress={() => void onUploadLogo()}
          />
        </View>

        <Text style={[styles.subhead, { color: colors.inkSecondary }]}>Club Jerseys ({jerseys.length}/12)</Text>
        <View style={styles.jerseyGrid}>
          {jerseys.map((uri, idx) => (
            <View key={`jersey-${idx}`} style={[styles.jerseyCard, { borderColor: colors.hairline }]}>
              <Image source={{ uri }} style={styles.jerseyImg} resizeMode="contain" />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Remove jersey"
                onPress={() => void onRemoveJersey(idx)}
                style={[styles.removeBadge, { backgroundColor: colors.danger }]}
              >
                <Trash2 size={12} color="#ffffff" />
              </Pressable>
            </View>
          ))}
        </View>
        <Button
          label="Add Jersey Photo"
          kind="utility"
          compact
          icon={<ImageIcon size={15} color={colors.ink} />}
          disabled={pending || jerseys.length >= 12}
          onPress={() => void onUploadJersey()}
        />
      </Card>

      <Card>
        <Text style={[styles.heading, { color: colors.ink }]}>Club Details</Text>
        <Field label="Club Name" value={name} onChangeText={setName} />
        <Field label="Description" value={description} onChangeText={setDescription} multiline />
        <Field label="Goals" value={goals} onChangeText={setGoals} multiline />
      </Card>

      <Card>
        <View style={styles.spread}>
          <View style={styles.flex}>
            <Text style={[styles.heading, { color: colors.ink }]}>Attendance Alert Threshold</Text>
            <Text style={{ color: colors.inkMuted, fontSize: 12 }}>
              Alert players when their attendance drops below a target percentage.
            </Text>
          </View>
          <Switch value={alertEnabled} onValueChange={setAlertEnabled} />
        </View>
        {alertEnabled ? (
          <NumberField
            label="Minimum Attendance (%)"
            value={alertPercent}
            onChange={setAlertPercent}
            min={1}
            max={100}
            hint="Whole number from 1 to 100"
          />
        ) : null}
      </Card>

      <Button label={pending ? "Saving…" : "Save Club Settings"} disabled={pending} onPress={() => void onSave()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  title: { fontSize: 32, fontWeight: "700", letterSpacing: -0.96 },
  heading: { fontSize: 17, fontWeight: "700" },
  subhead: { fontSize: 13, fontWeight: "600", marginTop: 4 },
  flex: { flex: 1, gap: 2 },
  spread: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  logoRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  logoImg: { width: 64, height: 64, borderRadius: 12 },
  logoPlaceholder: {
    width: 64,
    height: 64,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  jerseyGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  jerseyCard: {
    width: 72,
    height: 72,
    borderRadius: 10,
    borderWidth: 1,
    padding: 4,
    position: "relative",
  },
  jerseyImg: { width: "100%", height: "100%" },
  removeBadge: {
    position: "absolute",
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
});
