import { loginSchema } from "@myclub/shared";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ApiError, api } from "../api";
import { useSession } from "../session";
import { useTheme } from "../theme";
import { Banner, Button, Field } from "../ui";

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
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit() {
    setError(null);
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check the form and try again.");
      return;
    }
    setPending(true);
    try {
      const result = await api.login(parsed.data);
      await session.signIn(result.token, result.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Sign in failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.canvasSoft }]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={[styles.eyebrow, { color: colors.inkMuted }]}>MYCLUB</Text>
          <Text style={[styles.title, { color: colors.ink }]}>Sign in</Text>
          <Text style={[styles.muted, { color: colors.inkMuted }]}>
            Players, fixtures, lineups, and finances in one place.
          </Text>
          {error ? <Banner text={error} /> : null}
          <Field
            label="Email"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
          <Field
            label="Password"
            secureTextEntry
            autoComplete="password"
            value={password}
            onChangeText={setPassword}
          />
          <Button label={pending ? "Signing in…" : "Sign in"} onPress={() => void onSubmit()} disabled={pending} />
          {onGoRegister ? (
            <Button label="Create a club & account" kind="utility" onPress={onGoRegister} />
          ) : null}
          {onGoPrivacy ? (
            <Button label="Privacy policy" kind="ghost" compact onPress={onGoPrivacy} />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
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
  eyebrow: { fontSize: 12, fontWeight: "700", letterSpacing: 1 },
  title: { fontSize: 32, fontWeight: "700", letterSpacing: -1.28 },
  muted: { fontSize: 15, lineHeight: 22 },
});
