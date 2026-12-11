import {
  inventoryTypes,
  inventoryWriteSchema,
  queryInventoryRows,
  type ColumnSort,
  type InventoryItem,
  type InventoryType,
} from "@myclub/shared";
import { Edit2, Plus, Trash2 } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { ApiError, api } from "../api";
import { useSession } from "../session";
import { useTheme } from "../theme";
import {
  Banner,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  ModalSheet,
  OptionChips,
  Pill,
  SearchSortBar,
} from "../ui";

export function InventoryScreen() {
  const session = useSession();
  const { colors } = useTheme();
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [types, setTypes] = useState<string[]>([]);
  const [sort, setSort] = useState<ColumnSort | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [deleting, setDeleting] = useState<InventoryItem | null>(null);

  const [item, setItem] = useState("");
  const [type, setType] = useState<InventoryType>("Ball");
  const [quantity, setQuantity] = useState("1");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const load = useCallback(async () => {
    if (!session.token || !session.clubId) return;
    const res = await api.inventory(session.token, session.clubId);
    setItems(res.items);
  }, [session.token, session.clubId]);

  useEffect(() => {
    setError(null);
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load inventory."));
  }, [load]);

  const rows = useMemo(
    () =>
      queryInventoryRows(
        items,
        { search, name: "", types, minQuantity: null, notes: "" },
        sort,
      ),
    [items, search, types, sort],
  );

  function openCreate() {
    setEditing(null);
    setItem("");
    setType("Ball");
    setQuantity("1");
    setNotes("");
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(row: InventoryItem) {
    setEditing(row);
    setItem(row.item);
    setType(row.type);
    setQuantity(String(row.quantity));
    setNotes(row.notes);
    setFormError(null);
    setModalOpen(true);
  }

  async function onSave() {
    if (!session.token || !session.clubId) return;
    setFormError(null);
    const checked = inventoryWriteSchema.safeParse({
      item,
      type,
      quantity: Number(quantity),
      notes,
    });
    if (!checked.success) {
      setFormError(checked.error.issues[0]?.message ?? "Check equipment details.");
      return;
    }
    setPending(true);
    try {
      if (editing) {
        await api.updateInventoryItem(session.token, session.clubId, editing.id, checked.data);
      } else {
        await api.createInventoryItem(session.token, session.clubId, checked.data);
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Could not save item.");
    } finally {
      setPending(false);
    }
  }

  async function onConfirmDelete() {
    if (!session.token || !session.clubId || !deleting) return;
    setPending(true);
    try {
      await api.deleteInventoryItem(session.token, session.clubId, deleting.id);
      setDeleting(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete item.");
      setDeleting(null);
    } finally {
      setPending(false);
    }
  }

  function toggleSort(column: string) {
    setSort((curr) =>
      curr && curr.column === column
        ? { column, direction: curr.direction === "ascending" ? "descending" : "ascending" }
        : { column, direction: "ascending" },
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.canvasSoft }}
      contentContainerStyle={styles.content}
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
      <View style={styles.spread}>
        <Text style={[styles.title, { color: colors.ink }]}>Inventory ({rows.length})</Text>
        <Button
          label="Add"
          compact
          icon={<Plus size={15} color={colors.onPrimary} />}
          onPress={openCreate}
        />
      </View>

      {error ? <Banner text={error} /> : null}

      <SearchSortBar
        search={search}
        onSearchChange={setSearch}
        placeholder="Search equipment…"
        sortColumn={sort?.column}
        sortDirection={sort?.direction}
        onSortChange={toggleSort}
        sortOptions={[
          { column: "item", label: "Item" },
          { column: "type", label: "Category" },
          { column: "quantity", label: "Qty" },
        ]}
      />

      <OptionChips
        multi
        options={inventoryTypes.map((t) => ({ value: t, label: t }))}
        selectedValues={types}
        onToggleMulti={(t) =>
          setTypes((curr) => (curr.includes(t) ? curr.filter((x) => x !== t) : [...curr, t]))
        }
      />

      {rows.length === 0 ? (
        <EmptyState title="No equipment found" subtitle="Add balls, jerseys, cones, or medical kits." />
      ) : (
        rows.map((row) => (
          <Card key={row.id}>
            <View style={styles.spread}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ color: colors.ink, fontSize: 16, fontWeight: "700" }}>{row.item}</Text>
                <Pill text={row.type} tone="primary" />
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={{ color: colors.inkMuted, fontSize: 11, fontWeight: "600" }}>QTY</Text>
                <Text style={{ color: colors.ink, fontSize: 22, fontWeight: "700" }}>{row.quantity}</Text>
              </View>
            </View>
            {row.notes ? <Text style={{ color: colors.inkSecondary, fontSize: 13 }}>{row.notes}</Text> : null}
            <View style={styles.row}>
              <Button
                label="Edit"
                kind="utility"
                compact
                icon={<Edit2 size={13} color={colors.ink} />}
                onPress={() => openEdit(row)}
              />
              <Button
                label="Delete"
                kind="ghost"
                compact
                icon={<Trash2 size={13} color={colors.danger} />}
                onPress={() => setDeleting(row)}
              />
            </View>
          </Card>
        ))
      )}

      <ModalSheet
        visible={modalOpen}
        title={editing ? "Edit Equipment" : "Add Equipment"}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button label="Cancel" kind="utility" onPress={() => setModalOpen(false)} style={{ flex: 1 }} />
            <Button
              label={pending ? "Saving…" : "Save"}
              disabled={pending}
              onPress={() => void onSave()}
              style={{ flex: 1 }}
            />
          </>
        }
      >
        {formError ? <Banner text={formError} /> : null}
        <Field label="Item Name" value={item} onChangeText={setItem} placeholder="Match Balls (Size 5)" />
        <OptionChips
          label="Category"
          value={type}
          onChange={setType}
          options={inventoryTypes.map((t) => ({ value: t, label: t }))}
        />
        <Field label="Quantity" value={quantity} onChangeText={setQuantity} keyboardType="number-pad" />
        <Field label="Notes (optional)" value={notes} onChangeText={setNotes} multiline />
      </ModalSheet>

      <ConfirmDialog
        visible={Boolean(deleting)}
        title="Delete item?"
        message={`Remove "${deleting?.item ?? ""}" from club inventory?`}
        confirmLabel="Delete"
        danger
        pending={pending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void onConfirmDelete()}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 36 },
  spread: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  row: { flexDirection: "row", gap: 8, alignItems: "center" },
  title: { fontSize: 32, fontWeight: "700", letterSpacing: -0.96 },
});
