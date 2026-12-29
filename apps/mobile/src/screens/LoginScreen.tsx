import { loginSchema } from "@myclub/shared";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ApiError, api } from "../api";
import { AuthBackdrop } from "../components/AuthBackdrop";
import { useSession } from "../session";
import { useTheme } from "../theme";
import { Button, Field } from "../ui";

export function LoginScreen({
  onGoRegister,
  onGoPrivacy,
}: {
  onGoRegister?: () => void;
  onGoPrivacy?: () => void;
}) {
  const session = useSession();
  const { colors } = useTheme();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function validate() {
    const parsed = loginSchema.safeParse({ email, password });
    if (parsed.success) {
      setFieldErrors({});
      return parsed.data;
    }
    const next: { email?: string; password?: string } = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if ((key === "email" || key === "password") && !next[key]) next[key] = issue.message;
    }
    setFieldErrors(next);
    return null;
  }

  async function onSubmit() {
    setError(null);
    const parsed = validate();
    if (!parsed) return;
    setPending(true);
    try {
      const result = await api.login(parsed);
      await session.signIn(result.token, result.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Sign in failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthBackdrop>
      <SafeAreaView style={styles.screen}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.flex}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <View style={[styles.card, { backgroundColor: colors.canvas }]}>
              <Text style={[styles.eyebrow, { color: colors.inkMuted }]}>MYCLUB</Text>
              <Text style={[styles.title, { color: colors.ink }]}>Sign in</Text>
              <Text style={[styles.muted, { color: colors.inkMuted }]}>
                Players, fixtures, lineups, and finances in one place.
              </Text>
              {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
              <Field
                label="Email"
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
                error={fieldErrors.email}
              />
              <Field
                label="Password"
                secureTextEntry
                autoComplete="password"
                value={password}
                onChangeText={setPassword}
                error={fieldErrors.password}
              />
              <Button label={pending ? "Signing in…" : "Sign in"} onPress={() => void onSubmit()} disabled={pending} />
              {onGoRegister ? (
                <Button label="Create a club & account" kind="utility" onPress={onGoRegister} />
              ) : null}
              {onGoPrivacy ? (
                <Button label="Privacy policy" kind="ghost" compact onPress={onGoPrivacy} />
              ) : null}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </AuthBackdrop>
  );
}

export function EmptyClub({ onCreateClub }: { onCreateClub?: () => void }) {
  const session = useSession();
  const { colors } = useTheme();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.canvasSoft }]}>
      <View style={styles.content}>
        <Text style={[styles.title, { color: colors.ink }]}>No club yet</Text>
        <Text style={[styles.muted, { color: colors.inkMuted }]}>
          Ask a manager to add you to the roster, or create your own club right here.
        </Text>
        {onCreateClub ? <Button label="Create a club" onPress={onCreateClub} /> : null}
        <Button label="Sign out" kind="utility" onPress={() => void session.signOut()} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  content: { paddingHorizontal: 16, paddingVertical: 32, gap: 16, flexGrow: 1, justifyContent: "center" },
  card: { borderRadius: 16, padding: 20, gap: 14 },
  eyebrow: { fontSize: 12, fontWeight: "700", letterSpacing: 1 },
  title: { fontSize: 32, fontWeight: "700", letterSpacing: -1.28 },
  muted: { fontSize: 15, lineHeight: 22 },
});
