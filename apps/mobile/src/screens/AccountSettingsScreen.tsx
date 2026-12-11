import {
  passwordChangeFieldErrors,
  profilePatchSchema,
} from "@myclub/shared";
import { Camera, Moon, Sun } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { ApiError, api } from "../api";
import { useSession } from "../session";
import { useTheme } from "../theme";
import { AvatarBadge, Banner, Button, Card, Field } from "../ui";
import { pickImageFile } from "../utils/files";

export function AccountSettingsScreen() {
  const session = useSession();
  const { colors, isDark, toggleMode } = useTheme();

  const [name, setName] = useState(session.user?.name ?? "");
  const [contact, setContact] = useState(session.user?.contact ?? "");
  const [avatarUrl, setAvatarUrl] = useState(session.user?.avatarUrl ?? "");
  const [profileMsg, setProfileMsg] = useState<{ text: string; ok?: boolean } | null>(null);
  const [profilePending, setProfilePending] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwMsg, setPwMsg] = useState<{ text: string; ok?: boolean } | null>(null);
  const [pwPending, setPwPending] = useState(false);

  useEffect(() => {
    setName(session.user?.name ?? "");
    setContact(session.user?.contact ?? "");
    setAvatarUrl(session.user?.avatarUrl ?? "");
  }, [session.user]);

  async function onUploadAvatar() {
    if (!session.token) return;
    setProfileMsg(null);
    try {
      const picked = await pickImageFile();
      if (!picked) return;
      setProfilePending(true);
      const uploaded = await api.uploadAvatar(session.token, picked, { commit: false });
      if (!uploaded.avatarUrl) throw new Error("Could not upload the photo.");
      const saved = await api.updateProfile(session.token, {
        name: name.trim() || session.user?.name || "",
        contact: contact.trim(),
        avatarUrl: uploaded.avatarUrl,
      });
      await session.signIn(session.token, saved.user, session.clubId);
      setAvatarUrl(saved.user.avatarUrl);
      setProfileMsg({ text: "Avatar updated.", ok: true });
    } catch (err) {
      setProfileMsg({ text: err instanceof Error ? err.message : "Could not upload avatar." });
    } finally {
      setProfilePending(false);
    }
  }

  async function onSaveProfile() {
    if (!session.token) return;
    setProfileMsg(null);
    const parsed = profilePatchSchema.safeParse({ name, contact });
    if (!parsed.success) {
      setProfileMsg({ text: parsed.error.issues[0]?.message ?? "Invalid profile values." });
      return;
    }
    setProfilePending(true);
    try {
      const saved = await api.updateProfile(session.token, parsed.data);
      await session.signIn(session.token, saved.user, session.clubId);
      setProfileMsg({ text: "Profile saved.", ok: true });
    } catch (err) {
      setProfileMsg({ text: err instanceof ApiError ? err.message : "Could not save profile." });
    } finally {
      setProfilePending(false);
    }
  }

  async function onChangePassword() {
    if (!session.token) return;
    setPwMsg(null);
    const errors = passwordChangeFieldErrors({ currentPassword, newPassword, confirmPassword });
    const firstErr = errors.currentPassword ?? errors.newPassword ?? errors.confirmPassword;
    if (firstErr) {
      setPwMsg({ text: firstErr });
      return;
    }
    if (!currentPassword || !newPassword) {
      setPwMsg({ text: "Enter your current and new password." });
      return;
    }
    setPwPending(true);
    try {
      await api.changePassword(session.token, { currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwMsg({ text: "Password changed.", ok: true });
    } catch (err) {
      setPwMsg({ text: err instanceof ApiError ? err.message : "Could not change password." });
    } finally {
      setPwPending(false);
    }
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.canvasSoft }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={[styles.title, { color: colors.ink }]}>Account Settings</Text>

      <Card>
        <View style={styles.avatarRow}>
          <AvatarBadge name={name || session.user?.email || ""} uri={avatarUrl} size={64} />
          <View style={styles.flex}>
            <Text style={[styles.name, { color: colors.ink }]}>{session.user?.name}</Text>
            <Text style={{ color: colors.inkMuted, fontSize: 13 }}>{session.user?.email}</Text>
          </View>
          <Button
            label="Photo"
            kind="utility"
            compact
            icon={<Camera size={15} color={colors.ink} />}
            disabled={profilePending}
            onPress={() => void onUploadAvatar()}
          />
        </View>
      </Card>

      <Card>
        <View style={styles.spread}>
          <View style={styles.row}>
            {isDark ? <Moon size={18} color={colors.primary} /> : <Sun size={18} color={colors.warning} />}
            <View>
              <Text style={{ color: colors.ink, fontSize: 15, fontWeight: "600" }}>Dark Appearance</Text>
              <Text style={{ color: colors.inkMuted, fontSize: 12 }}>
                Switch between light and dark theme
              </Text>
            </View>
          </View>
          <Switch value={isDark} onValueChange={() => void toggleMode()} />
        </View>
      </Card>

      <Card>
        <Text style={[styles.heading, { color: colors.ink }]}>Personal Details</Text>
        {profileMsg ? <Banner text={profileMsg.text} ok={profileMsg.ok} /> : null}
        <Field label="Name" value={name} onChangeText={setName} />
        <Field
          label="Contact (digits and hyphens)"
          value={contact}
          onChangeText={setContact}
          keyboardType="phone-pad"
          placeholder="555-0100"
        />
        <Button
          label={profilePending ? "Saving…" : "Save Profile"}
          disabled={profilePending}
          onPress={() => void onSaveProfile()}
        />
      </Card>

      <Card>
        <Text style={[styles.heading, { color: colors.ink }]}>Change Password</Text>
        {pwMsg ? <Banner text={pwMsg.text} ok={pwMsg.ok} /> : null}
        <Field
          label="Current Password"
          value={currentPassword}
          onChangeText={setCurrentPassword}
          secureTextEntry
        />
        <Field
          label="New Password"
          value={newPassword}
          onChangeText={setNewPassword}
          secureTextEntry
          hint="At least 8 characters"
        />
        <Field
          label="Confirm New Password"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry
        />
        <Button
          label={pwPending ? "Updating…" : "Update Password"}
          kind="utility"
          disabled={pwPending}
          onPress={() => void onChangePassword()}
        />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  title: { fontSize: 32, fontWeight: "700", letterSpacing: -0.96 },
  heading: { fontSize: 17, fontWeight: "700" },
  avatarRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  flex: { flex: 1, gap: 2 },
  name: { fontSize: 17, fontWeight: "700" },
  spread: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
});
