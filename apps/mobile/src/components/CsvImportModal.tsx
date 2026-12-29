import {
  csvImportBlocked,
  parseClubCsv,
  parsedImportValues,
  rosterImportRows,
  type ClubImport,
  type CsvImportKind,
  type EventWrite,
  type InventoryWrite,
  type ParsedClubCsv,
  type RosterImportMatch,
  type TransactionWrite,
} from "@myclub/shared";
import { Upload } from "lucide-react-native";
import { useState } from "react";
import { Text, View } from "react-native";
import { ApiError, api } from "../api";
import { DataTable } from "../heroui-adapt";
import { useSession } from "../session";
import { useTheme } from "../theme";
import { Banner, Button, ConfirmDialog, ModalSheet } from "../ui";
import { pickCsvText } from "../utils/files";

const titles: Record<CsvImportKind, string> = {
  roster: "Import Roster CSV",
  finance: "Import Finance CSV",
  events: "Import Events CSV",
  inventory: "Import Inventory CSV",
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
    if (kind === "inventory") {
      return {
        inventory: parsedImportValues<InventoryWrite>(parsed),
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
            <DataTable
              label="CSV preview"
              columns={[
                ...parsed.columns.slice(0, 6).map((col) => ({ key: col.key, label: col.label, width: 140 })),
                { key: "errors", label: "Errors", width: 220 },
              ]}
              rows={parsed.rows.slice(0, 25).map((row, idx) => ({
                key: String(idx),
                cells: [
                  ...parsed.columns.slice(0, 6).map((col) => (
                    <Text
                      key={col.key}
                      numberOfLines={1}
                      style={{ color: row.errors[col.key] ? colors.danger : colors.ink, fontSize: 15 }}
                    >
                      {row.rawCells[col.key] || "—"}
                    </Text>
                  )),
                  Object.values(row.errors).join(" · ") || "–",
                ],
              }))}
            />
            {parsed.rows.length > 25 ? (
              <Text style={{ color: colors.inkMuted, fontSize: 12 }}>
                Showing first 25 of {parsed.rows.length} rows.
              </Text>
            ) : null}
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
