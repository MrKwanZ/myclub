import {
  csvImportBlocked,
  parseClubCsv,
  parsedImportValues,
  rosterImportRows,
  type ClubImport,
  type CsvImportKind,
  type EventWrite,
  type ParsedClubCsv,
  type RosterImportMatch,
  type TransactionWrite,
} from "@myclub/shared";
import { Upload } from "lucide-react-native";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { ApiError, api } from "../api";
import { useSession } from "../session";
import { useTheme } from "../theme";
import { Banner, Button, Card, ConfirmDialog, ModalSheet } from "../ui";
import { pickCsvText } from "../utils/files";

const titles: Record<CsvImportKind, string> = {
  roster: "Import Roster CSV",
  finance: "Import Finance CSV",
  events: "Import Events CSV",
};

export function CsvImportModal({
  visible,
  kind,
  onClose,
  onImported,
}: {
  visible: boolean;
  kind: CsvImportKind;
  onClose: () => void;
  onImported: () => void;
}) {
  const session = useSession();
  const { colors } = useTheme();
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedClubCsv | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [duplicates, setDuplicates] = useState<RosterImportMatch[] | null>(null);

  function reset() {
    setFileName(null);
    setParsed(null);
    setError(null);
    setDuplicates(null);
  }

  function handleClose() {
    reset();
    onClose();
  }

  async function onChooseFile() {
    setError(null);
    setDuplicates(null);
    try {
      const picked = await pickCsvText();
      if (!picked) return;
      setFileName(picked.name);
      const next = parseClubCsv(kind, picked.text);
      setParsed(next);
      if (next.fileError) setError(next.fileError);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read the CSV file.");
    }
  }

  function buildPayload(confirmedPlayerIds?: string[]): ClubImport {
    if (!parsed) throw new Error("Choose a CSV file first.");
    if (kind === "roster") {
      return {
        players: rosterImportRows(parsed),
        confirmedPlayerIds: confirmedPlayerIds ?? [],
      };
    }
    if (kind === "finance") {
      return {
        transactions: parsedImportValues<TransactionWrite>(parsed),
      };
    }
    return {
      events: parsedImportValues<EventWrite>(parsed),
    };
  }

  async function submitImport(confirmedPlayerIds?: string[]) {
    if (!session.token || !session.clubId || !parsed) return;
    setPending(true);
    setError(null);
    try {
      const payload = buildPayload(confirmedPlayerIds);
      const result = await api.importClubData(session.token, session.clubId, payload);
      if ("duplicatePlayers" in result) {
        setDuplicates(result.duplicatePlayers);
        return;
      }
      reset();
      onImported();
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not import the CSV.");
    } finally {
      setPending(false);
    }
  }

  const blocked = !parsed || csvImportBlocked(parsed);
  const errorCount = parsed ? parsed.rows.filter((r) => Object.keys(r.errors).length > 0).length : 0;

  return (
    <>
      <ModalSheet
        visible={visible}
        title={titles[kind]}
        onClose={handleClose}
        footer={
          <>
            <Button label="Cancel" kind="utility" onPress={handleClose} style={{ flex: 1 }} />
            <Button
              label={pending ? "Importing…" : "Import"}
              onPress={() => void submitImport()}
              disabled={blocked || pending}
              style={{ flex: 1 }}
            />
          </>
        }
      >
        {error ? <Banner text={error} /> : null}
        <Button
          label={fileName ? `Replace file (${fileName})` : "Choose CSV file"}
          kind="utility"
          icon={<Upload size={16} color={colors.ink} />}
          onPress={() => void onChooseFile()}
        />
        {parsed && !parsed.fileError ? (
          <View style={{ gap: 10 }}>
            <Text style={{ color: colors.inkSecondary, fontSize: 14, fontWeight: "600" }}>
              Preview: {parsed.rows.length} row(s)
              {errorCount > 0 ? ` · ${errorCount} row(s) with errors` : " · All valid"}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator>
              <View style={{ gap: 6, minWidth: 320 }}>
                <View style={[styles.row, { borderBottomColor: colors.hairline, borderBottomWidth: 1, paddingBottom: 6 }]}>
                  {parsed.columns.slice(0, 6).map((col) => (
                    <Text key={col.key} style={[styles.cell, { color: colors.inkMuted, fontWeight: "700" }]}>
                      {col.label}
                    </Text>
                  ))}
                </View>
                {parsed.rows.slice(0, 25).map((row, idx) => {
                  const rowErrors = Object.values(row.errors);
                  return (
                    <Card key={idx} style={{ padding: 8, gap: 4 }}>
                      <View style={styles.row}>
                        {parsed.columns.slice(0, 6).map((col) => (
                          <Text
                            key={col.key}
                            style={[
                              styles.cell,
                              { color: row.errors[col.key] ? colors.danger : colors.ink },
                            ]}
                            numberOfLines={1}
                          >
                            {row.rawCells[col.key] || "—"}
                          </Text>
                        ))}
                      </View>
                      {rowErrors.length > 0 ? (
                        <Text style={{ color: colors.danger, fontSize: 12 }}>{rowErrors.join(" · ")}</Text>
                      ) : null}
                    </Card>
                  );
                })}
                {parsed.rows.length > 25 ? (
                  <Text style={{ color: colors.inkMuted, fontSize: 12 }}>
                    Showing first 25 of {parsed.rows.length} rows.
                  </Text>
                ) : null}
              </View>
            </ScrollView>
          </View>
        ) : null}
      </ModalSheet>

      <ConfirmDialog
        visible={Boolean(duplicates && duplicates.length > 0)}
        title="Update existing players?"
        message={
          duplicates
            ? `Matching player(s) already exist: ${duplicates
                .map((d) => `${d.name} (#${d.shirtNumber})`)
                .join(", ")}. Update their supplied fields and create new rows?`
            : ""
        }
        confirmLabel="Yes, update"
        cancelLabel="No"
        pending={pending}
        onCancel={() => setDuplicates(null)}
        onConfirm={() => {
          const ids = (duplicates ?? []).map((d) => d.id);
          setDuplicates(null);
          void submitImport(ids);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 10 },
  cell: { width: 96, fontSize: 12 },
});
