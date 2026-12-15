import {
  clubWriteSchema,
  csvImportBlocked,
  parseClubCsv,
  parsedImportValues,
  registerSchema,
  rosterImportRows,
  type ClubImport,
  type CsvImportKind,
  type EventWrite,
  type ParsedClubCsv,
  type TransactionWrite,
} from "@myclub/shared";
import { Image as ImageIcon, Upload } from "lucide-react-native";
import { useState } from "react";
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ApiError, api, type MobileFileUpload } from "../api";
import { useSession } from "../session";
import { useTheme } from "../theme";
import { Banner, Button, Card, Field, Pill } from "../ui";
import { pickCsvText, pickImageFile } from "../utils/files";

type Step = "personal" | "club" | "imports" | "confirm";

export function RegisterScreen({
  existingUser = false,
  onBack,
  onCompleted,
}: {
  existingUser?: boolean;
  onBack?: () => void;
  onCompleted?: () => void;
}) {
  const session = useSession();
  const { colors } = useTheme();
  const [step, setStep] = useState<Step>(existingUser ? "club" : "personal");

  // Step 1: Personal
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Step 2: Club
  const [clubName, setClubName] = useState("");
  const [description, setDescription] = useState("");
  const [goals, setGoals] = useState("");
  const [logo, setLogo] = useState<MobileFileUpload | null>(null);
  const [jerseys, setJerseys] = useState<MobileFileUpload[]>([]);

  // Step 3: Optional CSV imports
  const [rosterCsv, setRosterCsv] = useState<{ name: string; parsed: ParsedClubCsv } | null>(null);
  const [financeCsv, setFinanceCsv] = useState<{ name: string; parsed: ParsedClubCsv } | null>(null);
  const [eventsCsv, setEventsCsv] = useState<{ name: string; parsed: ParsedClubCsv } | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function validatePersonal() {
    setError(null);
    const parsed = registerSchema.safeParse({ name, email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your personal details.");
      return false;
    }
    return true;
  }

  function validateClub() {
    setError(null);
    const parsed = clubWriteSchema.safeParse({ name: clubName, description, goals });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check the club details.");
      return false;
    }
    return true;
  }

  async function onPickLogo() {
    setError(null);
    try {
      const picked = await pickImageFile();
      if (picked) setLogo(picked);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not choose logo.");
    }
  }

  async function onAddJersey() {
    setError(null);
    if (jerseys.length >= 12) {
      setError("You can upload at most 12 jerseys.");
      return;
    }
    try {
      const picked = await pickImageFile();
      if (picked) setJerseys((curr) => [...curr, picked]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not choose jersey.");
    }
  }

  async function onPickCsv(kind: CsvImportKind) {
    setError(null);
    try {
      const picked = await pickCsvText();
      if (!picked) return;
      const parsed = parseClubCsv(kind, picked.text);
      if (parsed.fileError) {
        setError(parsed.fileError);
        return;
      }
      if (kind === "roster") setRosterCsv({ name: picked.name, parsed });
      if (kind === "finance") setFinanceCsv({ name: picked.name, parsed });
      if (kind === "events") setEventsCsv({ name: picked.name, parsed });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read CSV file.");
    }
  }

  const importsBlocked =
    (rosterCsv != null && csvImportBlocked(rosterCsv.parsed)) ||
    (financeCsv != null && csvImportBlocked(financeCsv.parsed)) ||
    (eventsCsv != null && csvImportBlocked(eventsCsv.parsed));

  async function onSubmit() {
    setError(null);
    if (!existingUser && !validatePersonal()) return;
    if (!validateClub()) return;
    if (importsBlocked) {
      setError("Fix invalid CSV rows or remove the CSV before continuing.");
      return;
    }

    setPending(true);
    try {
      let activeToken = session.token;
      if (!existingUser) {
        const reg = registerSchema.parse({ name, email, password });
        await api.register(reg);
        const loginRes = await api.login({ email: reg.email, password: reg.password });
        activeToken = loginRes.token;
      }
      if (!activeToken) throw new Error("Missing session token.");

      const clubInput = clubWriteSchema.parse({ name: clubName, description, goals });
      const created = await api.createClub(activeToken, clubInput);
      const clubId = created.club.id;

      if (logo) {
        await api.uploadLogo(activeToken, clubId, logo);
      }
      for (const jersey of jerseys) {
        await api.uploadJersey(activeToken, clubId, jersey);
      }

      const importBody: ClubImport = {};
      if (rosterCsv) importBody.players = rosterImportRows(rosterCsv.parsed);
      if (financeCsv) importBody.transactions = parsedImportValues<TransactionWrite>(financeCsv.parsed);
      if (eventsCsv) importBody.events = parsedImportValues<EventWrite>(eventsCsv.parsed);

      if (importBody.players || importBody.transactions || importBody.events) {
        const result = await api.importClubData(activeToken, clubId, importBody);
        if ("duplicatePlayers" in result) {
          throw new Error("A shirt number in the roster file is already used. Import that file from Roster to update the existing players.");
        }
      }

      const { user } = await api.me(activeToken);
      await session.signIn(activeToken, user, clubId);
      onCompleted?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : err instanceof Error ? err.message : "Could not create club.");
    } finally {
      setPending(false);
    }
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.canvasSoft }]} edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.spread}>
            <Text style={[styles.title, { color: colors.ink }]}>
              {existingUser ? "Create Club" : "Create Account & Club"}
            </Text>
            {onBack ? <Button label="Back" kind="ghost" compact onPress={onBack} /> : null}
          </View>

          <View style={styles.steps}>
            {(!existingUser ? (["personal", "club", "imports", "confirm"] as Step[]) : (["club", "imports", "confirm"] as Step[])).map(
              (s, idx) => (
                <Pill key={s} text={`${idx + 1}. ${s.toUpperCase()}`} tone={step === s ? "primary" : undefined} />
              ),
            )}
          </View>

          {error ? <Banner text={error} /> : null}

          {step === "personal" && !existingUser ? (
            <Card>
              <Text style={[styles.heading, { color: colors.ink }]}>Your Account</Text>
              <Field label="Full Name" value={name} onChangeText={setName} placeholder="Alex Morgan" />
              <Field
                label="Email"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder="alex@club.org"
              />
              <Field
                label="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                hint="At least 8 characters"
              />
              <Button
                label="Next: Club Details"
                onPress={() => {
                  if (validatePersonal()) setStep("club");
                }}
              />
            </Card>
          ) : null}

          {step === "club" ? (
            <Card>
              <Text style={[styles.heading, { color: colors.ink }]}>Club Profile</Text>
              <Field label="Club Name" value={clubName} onChangeText={setClubName} placeholder="Eastside FC" />
              <Field
                label="Description (optional)"
                value={description}
                onChangeText={setDescription}
                multiline
                placeholder="Sunday league football club"
              />
              <Field
                label="Club Goals (optional)"
                value={goals}
                onChangeText={setGoals}
                multiline
                placeholder="Win the division cup"
              />

              <View style={styles.row}>
                <Button
                  label={logo ? "Change Logo" : "Upload Logo"}
                  kind="utility"
                  compact
                  icon={<ImageIcon size={15} color={colors.ink} />}
                  onPress={() => void onPickLogo()}
                />
                <Button
                  label={`Add Jersey (${jerseys.length})`}
                  kind="utility"
                  compact
                  icon={<ImageIcon size={15} color={colors.ink} />}
                  onPress={() => void onAddJersey()}
                />
              </View>

              {logo ? (
                <Image source={{ uri: logo.uri }} style={styles.previewImg} resizeMode="contain" />
              ) : null}

              <View style={styles.row}>
                {!existingUser ? (
                  <Button label="Back" kind="utility" onPress={() => setStep("personal")} style={styles.flex} />
                ) : null}
                <Button
                  label="Next: Optional CSV"
                  onPress={() => {
                    if (validateClub()) setStep("imports");
                  }}
                  style={styles.flex}
                />
              </View>
            </Card>
          ) : null}

          {step === "imports" ? (
            <Card>
              <Text style={[styles.heading, { color: colors.ink }]}>Optional CSV Bulk Import</Text>
              <Text style={{ color: colors.inkMuted, fontSize: 13 }}>
                Import existing roster, finance transactions, or calendar events now, or skip and add them later.
              </Text>

              {(
                [
                  { kind: "roster" as const, label: "Roster CSV", current: rosterCsv, clear: () => setRosterCsv(null) },
                  { kind: "finance" as const, label: "Finance CSV", current: financeCsv, clear: () => setFinanceCsv(null) },
                  { kind: "events" as const, label: "Events CSV", current: eventsCsv, clear: () => setEventsCsv(null) },
                ] as const
              ).map((entry) => (
                <View key={entry.kind} style={[styles.csvItem, { borderColor: colors.hairline }]}>
                  <View style={styles.flex}>
                    <Text style={{ color: colors.ink, fontWeight: "600" }}>{entry.label}</Text>
                    <Text style={{ color: colors.inkMuted, fontSize: 12 }}>
                      {entry.current
                        ? `${entry.current.name} · ${entry.current.parsed.rows.length} row(s)${
                            csvImportBlocked(entry.current.parsed) ? " (has errors)" : " (valid)"
                          }`
                        : "Not uploaded"}
                    </Text>
                  </View>
                  <Button
                    label={entry.current ? "Replace" : "Upload"}
                    kind="utility"
                    compact
                    icon={<Upload size={14} color={colors.ink} />}
                    onPress={() => void onPickCsv(entry.kind)}
                  />
                  {entry.current ? (
                    <Button label="Clear" kind="ghost" compact onPress={entry.clear} />
                  ) : null}
                </View>
              ))}

              <View style={styles.row}>
                <Button label="Back" kind="utility" onPress={() => setStep("club")} style={styles.flex} />
                <Button
                  label="Review & Confirm"
                  disabled={importsBlocked}
                  onPress={() => setStep("confirm")}
                  style={styles.flex}
                />
              </View>
            </Card>
          ) : null}

          {step === "confirm" ? (
            <Card>
              <Text style={[styles.heading, { color: colors.ink }]}>Confirm Setup</Text>
              {!existingUser ? (
                <Text style={{ color: colors.inkSecondary }}>
                  Account: {name} ({email})
                </Text>
              ) : null}
              <Text style={{ color: colors.inkSecondary }}>Club: {clubName}</Text>
              {description ? <Text style={{ color: colors.inkMuted }}>Description: {description}</Text> : null}
              {goals ? <Text style={{ color: colors.inkMuted }}>Goals: {goals}</Text> : null}
              <Text style={{ color: colors.inkMuted }}>
                Media: {logo ? "1 logo" : "No logo"}, {jerseys.length} jersey(s)
              </Text>
              <Text style={{ color: colors.inkMuted }}>
                CSV Imports: {rosterCsv ? `${rosterCsv.parsed.rows.length} players` : "0 players"},{" "}
                {financeCsv ? `${financeCsv.parsed.rows.length} transactions` : "0 transactions"},{" "}
                {eventsCsv ? `${eventsCsv.parsed.rows.length} events` : "0 events"}
              </Text>

              <View style={styles.row}>
                <Button label="Back" kind="utility" onPress={() => setStep("imports")} style={styles.flex} />
                <Button
                  label={pending ? "Creating…" : "Create Club"}
                  onPress={() => void onSubmit()}
                  disabled={pending}
                  style={styles.flex}
                />
              </View>
            </Card>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  spread: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  title: { fontSize: 32, fontWeight: "700", letterSpacing: -0.96 },
  heading: { fontSize: 18, fontWeight: "700" },
  steps: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  row: { flexDirection: "row", gap: 10, flexWrap: "wrap", alignItems: "center" },
  previewImg: { width: 84, height: 84, borderRadius: 12 },
  csvItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderWidth: 1,
    borderRadius: 10,
  },
});
