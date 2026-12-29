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
import { useMemo, useState } from "react";
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ApiError, api, type MobileFileUpload } from "../api";
import { AuthBackdrop } from "../components/AuthBackdrop";
import { useSession } from "../session";
import { useTheme } from "../theme";
import { FieldError } from "heroui-native";
import { Button, Field } from "../ui";
import { pickCsvText, pickImageFile } from "../utils/files";

type Step = "personal" | "club" | "roster" | "finance" | "events" | "confirm";

type FieldErrors = Partial<
  Record<"name" | "email" | "password" | "clubName" | "description" | "goals" | "rosterCsv" | "financeCsv" | "eventsCsv", string>
>;

const csvCopy: Record<Exclude<CsvImportKind, "inventory">, { label: string; missing: string }> = {
  roster: { label: "I have a club roster", missing: "Upload a roster CSV." },
  finance: { label: "I have a club financial table", missing: "Upload a financial table CSV." },
  events: { label: "I have a club event schedule", missing: "Upload an event schedule CSV." },
};

function issueMap(error: { issues: { path: (string | number)[]; message: string }[] }) {
  const next: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "");
    if (key && !(key in next)) next[key as keyof FieldErrors] = issue.message;
  }
  return next;
}

export function RegisterScreen({
  existingUser = false,
  onBack,
  onGoSignIn,
  onCompleted,
}: {
  existingUser?: boolean;
  onBack?: () => void;
  onGoSignIn?: () => void;
  onCompleted?: () => void;
}) {
  const session = useSession();
  const { colors } = useTheme();
  const [step, setStep] = useState<Step>(existingUser ? "club" : "personal");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [clubName, setClubName] = useState("");
  const [description, setDescription] = useState("");
  const [goals, setGoals] = useState("");
  const [logo, setLogo] = useState<MobileFileUpload | null>(null);
  const [jerseys, setJerseys] = useState<MobileFileUpload[]>([]);
  const [hasRoster, setHasRoster] = useState(false);
  const [hasFinance, setHasFinance] = useState(false);
  const [hasEvents, setHasEvents] = useState(false);
  const [rosterCsv, setRosterCsv] = useState<{ name: string; parsed: ParsedClubCsv } | null>(null);
  const [financeCsv, setFinanceCsv] = useState<{ name: string; parsed: ParsedClubCsv } | null>(null);
  const [eventsCsv, setEventsCsv] = useState<{ name: string; parsed: ParsedClubCsv } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const steps = useMemo(() => {
    const ids: Step[] = existingUser ? ["club"] : ["personal", "club"];
    if (hasRoster) ids.push("roster");
    if (hasFinance) ids.push("finance");
    if (hasEvents) ids.push("events");
    ids.push("confirm");
    return ids;
  }, [existingUser, hasRoster, hasFinance, hasEvents]);

  function goNext() {
    const index = steps.indexOf(step);
    const next = steps[index + 1];
    if (next) setStep(next);
  }

  function goBackStep() {
    const index = steps.indexOf(step);
    const previous = steps[index - 1];
    if (previous) setStep(previous);
  }

  function validatePersonal() {
    const parsed = registerSchema.safeParse({ name, email, password });
    if (!parsed.success) {
      setFieldErrors(issueMap(parsed.error));
      return false;
    }
    setFieldErrors({});
    return true;
  }

  function validateClub() {
    const parsed = clubWriteSchema.safeParse({ name: clubName, description, goals });
    const next: FieldErrors = parsed.success ? {} : issueMap(parsed.error);
    if (next.name) {
      next.clubName = next.name;
      delete next.name;
    }
    if (hasRoster && !rosterCsv) next.rosterCsv = csvCopy.roster.missing;
    if (hasFinance && !financeCsv) next.financeCsv = csvCopy.finance.missing;
    if (hasEvents && !eventsCsv) next.eventsCsv = csvCopy.events.missing;
    setFieldErrors(next);
    return Object.keys(next).length === 0;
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

  async function onPickCsv(kind: Exclude<CsvImportKind, "inventory">) {
    setError(null);
    try {
      const picked = await pickCsvText();
      if (!picked) return;
      const parsed = parseClubCsv(kind, picked.text);
      if (parsed.fileError) {
        setFieldErrors((current) => ({ ...current, [`${kind}Csv`]: parsed.fileError ?? "Upload a CSV file." }));
        return;
      }
      if (kind === "roster") setRosterCsv({ name: picked.name, parsed });
      if (kind === "finance") setFinanceCsv({ name: picked.name, parsed });
      if (kind === "events") setEventsCsv({ name: picked.name, parsed });
      setFieldErrors((current) => ({ ...current, [`${kind}Csv`]: undefined }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read CSV file.");
    }
  }

  const currentCsv =
    step === "roster" ? rosterCsv : step === "finance" ? financeCsv : step === "events" ? eventsCsv : null;

  async function onSubmit() {
    setError(null);
    if (!existingUser && !validatePersonal()) return;
    if (!validateClub()) return;
    if (
      (rosterCsv != null && csvImportBlocked(rosterCsv.parsed)) ||
      (financeCsv != null && csvImportBlocked(financeCsv.parsed)) ||
      (eventsCsv != null && csvImportBlocked(eventsCsv.parsed))
    ) {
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

      if (logo) await api.uploadLogo(activeToken, clubId, logo);
      for (const jersey of jerseys) await api.uploadJersey(activeToken, clubId, jersey);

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
    <AuthBackdrop>
      <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.flex}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <View style={[styles.card, { backgroundColor: colors.canvas }]}>
              <Text style={[styles.title, { color: colors.ink }]}>
                {existingUser ? "Create Club" : "Create Account & Club"}
              </Text>
              {existingUser && onBack ? <Button label="Back" kind="ghost" compact onPress={onBack} /> : null}

              {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}

              {step === "personal" && !existingUser ? (
                <>
                  <Field label="Your name" value={name} onChangeText={setName} placeholder="Alex Morgan" error={fieldErrors.name} />
                  <Field
                    label="Email"
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    placeholder="alex@club.org"
                    error={fieldErrors.email}
                  />
                  <Field
                    label="Password"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    hint="At least 8 characters"
                    error={fieldErrors.password}
                  />
                  <Button
                    label="Next"
                    onPress={() => {
                      if (validatePersonal()) goNext();
                    }}
                  />
                </>
              ) : null}

              {step === "club" ? (
                <>
                  <Field label="Club name" value={clubName} onChangeText={setClubName} placeholder="Eastside FC" error={fieldErrors.clubName} />
                  <Field
                    label="Description"
                    value={description}
                    onChangeText={setDescription}
                    multiline
                    placeholder="Sunday league football club"
                    error={fieldErrors.description}
                  />
                  <Field
                    label="Goals"
                    value={goals}
                    onChangeText={setGoals}
                    multiline
                    placeholder="Win the division cup"
                    error={fieldErrors.goals}
                  />
                  <CsvToggle
                    checked={hasRoster}
                    label={csvCopy.roster.label}
                    fileName={rosterCsv?.name}
                    error={fieldErrors.rosterCsv}
                    colors={colors}
                    onToggle={() => {
                      setHasRoster((current) => !current);
                      if (hasRoster) setRosterCsv(null);
                    }}
                    onPick={() => void onPickCsv("roster")}
                  />
                  <CsvToggle
                    checked={hasFinance}
                    label={csvCopy.finance.label}
                    fileName={financeCsv?.name}
                    error={fieldErrors.financeCsv}
                    colors={colors}
                    onToggle={() => {
                      setHasFinance((current) => !current);
                      if (hasFinance) setFinanceCsv(null);
                    }}
                    onPick={() => void onPickCsv("finance")}
                  />
                  <CsvToggle
                    checked={hasEvents}
                    label={csvCopy.events.label}
                    fileName={eventsCsv?.name}
                    error={fieldErrors.eventsCsv}
                    colors={colors}
                    onToggle={() => {
                      setHasEvents((current) => !current);
                      if (hasEvents) setEventsCsv(null);
                    }}
                    onPick={() => void onPickCsv("events")}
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
                  {logo ? <Image source={{ uri: logo.uri }} style={styles.previewImg} resizeMode="contain" /> : null}
                  <View style={styles.row}>
                    {!existingUser ? (
                      <Button label="Back" kind="utility" onPress={goBackStep} style={styles.flex} />
                    ) : null}
                    <Button
                      label="Next"
                      onPress={() => {
                        if (validateClub()) goNext();
                      }}
                      style={styles.flex}
                    />
                  </View>
                </>
              ) : null}

              {step === "roster" || step === "finance" || step === "events" ? (
                <>
                  <Text style={[styles.heading, { color: colors.ink }]}>
                    {step === "roster" ? "Roster CSV" : step === "finance" ? "Financial table CSV" : "Event schedule CSV"}
                  </Text>
                  <Text style={{ color: colors.inkMuted }}>
                    {currentCsv
                      ? `${currentCsv.name} · ${currentCsv.parsed.rows.length} row(s)${
                          csvImportBlocked(currentCsv.parsed) ? " (has errors)" : " (valid)"
                        }`
                      : "Not uploaded"}
                  </Text>
                  {currentCsv && csvImportBlocked(currentCsv.parsed) ? (
                    <FieldError>Fix the highlighted rows before continuing.</FieldError>
                  ) : null}
                  <View style={styles.row}>
                    <Button label="Back" kind="utility" onPress={goBackStep} style={styles.flex} />
                    <Button
                      label="Next"
                      disabled={!currentCsv || csvImportBlocked(currentCsv.parsed)}
                      onPress={goNext}
                      style={styles.flex}
                    />
                  </View>
                </>
              ) : null}

              {step === "confirm" ? (
                <>
                  {!existingUser ? (
                    <Text style={{ color: colors.inkSecondary }}>
                      Account: {name} ({email})
                    </Text>
                  ) : null}
                  <Text style={{ color: colors.inkSecondary }}>Club: {clubName}</Text>
                  <Text style={{ color: colors.inkMuted }}>
                    Media: {logo ? "1 logo" : "No logo"}, {jerseys.length} jersey(s)
                  </Text>
                  <View style={styles.row}>
                    <Button label="Back" kind="utility" onPress={goBackStep} style={styles.flex} />
                    <Button
                      label={pending ? "Creating…" : "Create club"}
                      onPress={() => void onSubmit()}
                      disabled={pending}
                      style={styles.flex}
                    />
                  </View>
                </>
              ) : null}

              {!existingUser ? (
                <Text style={{ color: colors.inkMuted }}>
                  Already belongs to a club?{" "}
                  <Text
                    accessibilityRole="link"
                    onPress={onGoSignIn}
                    style={{ color: colors.primary, fontWeight: "700" }}
                  >
                    Sign in
                  </Text>
                </Text>
              ) : null}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </AuthBackdrop>
  );
}

function CsvToggle({
  checked,
  label,
  fileName,
  error,
  colors,
  onToggle,
  onPick,
}: {
  checked: boolean;
  label: string;
  fileName?: string;
  error?: string;
  colors: { ink: string; inkMuted: string; hairline: string; primary: string };
  onToggle: () => void;
  onPick: () => void;
}) {
  return (
    <View style={[styles.csvItem, { borderColor: colors.hairline }]}>
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} onPress={onToggle} style={styles.flex}>
        <Text style={{ color: colors.ink, fontWeight: "600" }}>{checked ? "☑ " : "☐ "}{label}</Text>
        <Text style={{ color: colors.inkMuted, fontSize: 12 }}>{fileName ?? "Not uploaded"}</Text>
      </Pressable>
      {checked ? (
        <Button label={fileName ? "Replace" : "Upload"} kind="utility" compact icon={<Upload size={14} color={colors.ink} />} onPress={onPick} />
      ) : null}
      {error ? <FieldError>{error}</FieldError> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  card: { borderRadius: 16, padding: 20, gap: 14 },
  title: { fontSize: 32, fontWeight: "700", letterSpacing: -0.96 },
  heading: { fontSize: 18, fontWeight: "700" },
  row: { flexDirection: "row", gap: 10, flexWrap: "wrap", alignItems: "center" },
  previewImg: { width: 84, height: 84, borderRadius: 12 },
  csvItem: {
    gap: 8,
    padding: 10,
    borderWidth: 1,
    borderRadius: 10,
  },
});
