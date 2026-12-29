"use client";

import { SettingsImportModal } from "@/components/SettingsImportModal";
import { api, ApiError } from "@/lib/api";
import { notifyDanger, notifyImported, notifyImportFailed } from "@/lib/notify";
import { useSession } from "@/lib/session";
import { useCompactLayout } from "@/lib/useCompactLayout";
import { AlertDialog, Button, Dropdown } from "@heroui/react";
import {
  csvImportBlocked,
  parseClubCsv,
  parsedImportValues,
  rosterImportRows,
  type CsvImportKind,
  type EventWrite,
  type InventoryWrite,
  type ParsedClubCsv,
  type RosterImportMatch,
  type TransactionWrite,
} from "@myclub/shared";
import { ChevronDown, FileUp, Plus, type LucideIcon } from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";

const importTitles = { roster: "Roster", events: "Event", finance: "Finance", inventory: "Inventory" } as const;

export function ImportCreateAction({
  kind,
  label,
  icon: Icon,
  onCreate,
  onImported,
  isDisabled,
}: {
  kind: CsvImportKind;
  label: string;
  icon: LucideIcon;
  onCreate?: () => void;
  onImported?: () => Promise<void>;
  isDisabled?: boolean;
}) {
  const { token, clubId } = useSession();
  const compact = useCompactLayout();
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<{ clubId: string; parsed: ParsedClubCsv } | null>(null);
  const [duplicatePlayers, setDuplicatePlayers] = useState<RosterImportMatch[]>([]);
  const [pending, setPending] = useState(false);
  const [reading, setReading] = useState(false);
  const title = importTitles[kind];
  const parsed = preview && preview.clubId === clubId ? preview.parsed : null;

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !clubId) return;
    if (!file.name.toLowerCase().endsWith(".csv") && file.type !== "text/csv") {
      notifyDanger("Upload a CSV file.");
      return;
    }
    setReading(true);
    try {
      const next = parseClubCsv(kind, await file.text());
      setDuplicatePlayers([]);
      setPreview({ clubId, parsed: next });
    } catch {
      notifyDanger("Could not read the file. Choose a readable CSV file.");
    } finally {
      setReading(false);
    }
  }

  async function confirm(matches: RosterImportMatch[] = []) {
    if (!parsed || !token || !clubId || csvImportBlocked(parsed) || pending) return;
    const body =
      kind === "roster"
        ? { players: rosterImportRows(parsed), confirmedPlayerIds: matches.map(({ id }) => id) }
        : kind === "finance"
          ? { transactions: parsedImportValues<TransactionWrite>(parsed) }
          : kind === "inventory"
            ? { inventory: parsedImportValues<InventoryWrite>(parsed) }
            : { events: parsedImportValues<EventWrite>(parsed) };
    setPending(true);
    try {
      const result = await api.importClubData(token, clubId, body);
      if ("duplicatePlayers" in result) {
        setDuplicatePlayers(result.duplicatePlayers);
        return;
      }
    } catch (error) {
      if (error instanceof ApiError && (error.status === 400 || error.status === 409) && kind === "roster") {
        setDuplicatePlayers([]);
        notifyDanger(error.message);
      } else {
        notifyImportFailed(title);
      }
      return;
    } finally {
      setPending(false);
    }
    setDuplicatePlayers([]);
    setPreview(null);
    notifyImported(title);
    // Saving succeeded even if refreshing the page data fails.
    await onImported?.().catch(() => notifyDanger("Could not refresh the page. Reload to see imported records."));
  }

  return (
    <>
      <Dropdown>
        <Button
          aria-label={label}
          className={compact ? "create-fab" : undefined}
          isDisabled={isDisabled || reading || pending}
          isIconOnly={compact}
          variant="secondary"
        >
          {compact ? (
            <Icon size={20} aria-hidden="true" />
          ) : (
            <>
              <Plus size={16} aria-hidden="true" />
              {label}
              <ChevronDown size={16} aria-hidden="true" />
            </>
          )}
        </Button>
        <Dropdown.Popover placement={compact ? "top end" : "bottom end"}>
          <Dropdown.Menu
            aria-label={`${title} actions`}
            onAction={(key) => {
              if (key === "create") onCreate?.();
              if (key === "import") input.current?.click();
            }}
          >
            <Dropdown.Item id="create" textValue={label}>
              <Icon size={16} aria-hidden="true" />
              {label}
            </Dropdown.Item>
            <Dropdown.Item id="import" textValue="Import">
              <FileUp size={16} aria-hidden="true" />
              Import
            </Dropdown.Item>
          </Dropdown.Menu>
        </Dropdown.Popover>
      </Dropdown>
      <input ref={input} accept=".csv,text/csv" hidden type="file" onChange={(event) => void onFile(event)} />
      <SettingsImportModal
        parsed={parsed}
        pending={pending}
        title={`${title} import`}
        onCancel={() => {
          setDuplicatePlayers([]);
          setPreview(null);
        }}
        onConfirm={() => void confirm()}
      />
      {parsed && duplicatePlayers.length > 0 ? (
        <AlertDialog.Backdrop
          isOpen
          isKeyboardDismissDisabled={pending}
          onOpenChange={(open) => {
            if (!open && !pending) setDuplicatePlayers([]);
          }}
        >
          <AlertDialog.Container>
            <AlertDialog.Dialog>
              <AlertDialog.Header>
                <AlertDialog.Icon status="warning" />
                <AlertDialog.Heading>Below players already exist. Do you want to update the players instead?</AlertDialog.Heading>
              </AlertDialog.Header>
              <AlertDialog.Body>
                <ul className="list-disc space-y-1 pl-6">
                  {duplicatePlayers.map(({ id, name, shirtNumber }) => (
                    <li key={id}>{name} (Shirt No.: {shirtNumber})</li>
                  ))}
                </ul>
              </AlertDialog.Body>
              <AlertDialog.Footer>
                <Button autoFocus isDisabled={pending} variant="outline" onPress={() => setDuplicatePlayers([])}>
                  No
                </Button>
                <Button isDisabled={pending} variant="primary" onPress={() => void confirm(duplicatePlayers)}>
                  {pending ? "Importing…" : "Yes"}
                </Button>
              </AlertDialog.Footer>
            </AlertDialog.Dialog>
          </AlertDialog.Container>
        </AlertDialog.Backdrop>
      ) : null}
    </>
  );
}
