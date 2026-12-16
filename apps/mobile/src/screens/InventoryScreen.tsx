import {
  inventoryTypes,
  inventoryWriteSchema,
  queryInventoryRows,
  sliderCeiling,
  type ColumnSort,
  type InventoryFilters,
  type InventoryItem,
  type InventoryType,
} from "@myclub/shared";
import { Label, SearchField, Slider, TagGroup } from "heroui-native";
import { Edit2, SlidersHorizontal, Trash2 } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { ApiError, api } from "../api";
import { useCreateActions } from "../createActions";
import { DataTable, NumberField } from "../heroui-adapt";
import { useSession } from "../session";
import { useTheme } from "../theme";
import { Banner, Button, ConfirmDialog, EmptyState, Field, ModalSheet, OptionChips, Pill } from "../ui";
import { initialInventoryCount, loadMoreInventory, shouldLoadMoreInventory } from "./inventoryPaging";

const SORT_COLUMNS = [
  { id: "item", label: "Item" },
  { id: "type", label: "Type" },
  { id: "quantity", label: "Quantity" },
  { id: "notes", label: "Notes" },
] as const;

const emptyFilters: InventoryFilters = {
  search: "",
  name: "",
  types: [],
  minQuantity: null,
  notes: "",
};

function selectedIds(keys: Iterable<string | number> | "all") {
  if (keys === "all") return [];
  return Array.from(keys, (key) => String(key));
}

function selectedId(keys: Iterable<string | number> | "all", fallback: string) {
  return selectedIds(keys)[0] ?? fallback;
}

function sliderNumber(value: number | number[]) {
  return Array.isArray(value) ? (value[0] ?? 0) : value;
}

export function InventoryScreen() {
  const session = useSession();
  const { revision } = useCreateActions();
  const { colors } = useTheme();
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [filters, setFilters] = useState<InventoryFilters>(emptyFilters);
  const [sort, setSort] = useState<ColumnSort | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [draft, setDraft] = useState<InventoryFilters>(emptyFilters);
  const [draftSort, setDraftSort] = useState<ColumnSort | null>(null);

  const [visibleCount, setVisibleCount] = useState(0);
  const [pageLoading, setPageLoading] = useState(true);
  const pageToken = useRef(0);
  const paging = useRef(false);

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
  }, [load, revision]);

  const ordered = useMemo(() => queryInventoryRows(items, filters, sort), [items, filters, sort]);

  const quantityCeiling = useMemo(
    () => sliderCeiling(items.map((row) => row.quantity), 1, 10),
    [items],
  );

  useEffect(() => {
    const token = ++pageToken.current;
    paging.current = false;
    setPageLoading(true);
    setVisibleCount(0);
    const timer = setTimeout(() => {
      if (pageToken.current !== token) return;
      setVisibleCount(initialInventoryCount(ordered.length));
      setPageLoading(false);
    }, 250);
    return () => clearTimeout(timer);
  }, [ordered]);

  function openFilters() {
    setDraft({ ...filters });
    setDraftSort(sort);
    setFilterOpen(true);
  }

  function onScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const { contentOffset, layoutMeasurement, contentSize } = event.nativeEvent;
    if (paging.current || pageLoading || visibleCount >= ordered.length) return;
    if (!shouldLoadMoreInventory(contentOffset.y, layoutMeasurement.height, contentSize.height)) return;
    const token = pageToken.current;
    const total = ordered.length;
    paging.current = true;
    setPageLoading(true);
    setTimeout(() => {
      if (pageToken.current !== token) return;
      setVisibleCount((current) => loadMoreInventory(current, total));
      setPageLoading(false);
      paging.current = false;
    }, 250);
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

  const visibleRows = ordered.slice(0, visibleCount);

  return (
    <ScrollView
      testID="inventory-scroll"
      style={{ flex: 1, backgroundColor: colors.canvasSoft }}
      contentContainerStyle={styles.content}
      scrollEventThrottle={16}
      onScroll={onScroll}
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
        <Text style={[styles.title, { color: colors.ink }]}>Inventory</Text>
        <Button
          label="Filter"
          kind="utility"
          compact
          icon={<SlidersHorizontal size={16} color={colors.ink} />}
          onPress={openFilters}
        />
      </View>

      {error ? <Banner text={error} /> : null}

      <SearchField
        value={filters.search}
        onChange={(search) => setFilters((current) => ({ ...current, search }))}
      >
        <SearchField.Group>
          <SearchField.SearchIcon />
          <SearchField.Input placeholder="Search equipment…" accessibilityLabel="Search equipment…" />
          <SearchField.ClearButton />
        </SearchField.Group>
      </SearchField>

      {pageLoading && visibleCount === 0 ? (
        <Text style={{ color: colors.inkMuted, fontSize: 14 }}>Loading inventory</Text>
      ) : ordered.length === 0 ? (
        <EmptyState title="No equipment found" subtitle="Add balls, jerseys, cones, or medical kits." />
      ) : (
        <DataTable
          label="Inventory"
          columns={[
            { key: "item", label: "Item", width: 160 },
            { key: "type", label: "Category", width: 120 },
            { key: "qty", label: "Qty", width: 72 },
            { key: "notes", label: "Notes", width: 180 },
            { key: "actions", label: "Actions", width: 96 },
          ]}
          rows={visibleRows.map((row) => ({
            key: row.id,
            cells: [
              row.item,
              <Pill key="type" text={row.type} tone="primary" />,
              String(row.quantity),
              row.notes || "–",
              <View key="actions" style={styles.row}>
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
              </View>,
            ],
          }))}
        />
      )}

      <ModalSheet
        visible={filterOpen}
        title="Filter"
        onClose={() => setFilterOpen(false)}
        footer={
          <>
            <Button label="Cancel" kind="utility" onPress={() => setFilterOpen(false)} style={styles.flex} />
            <Button
              label="Apply Filter"
              onPress={() => {
                setFilters((current) => ({ ...draft, search: current.search }));
                setSort(draftSort);
                setFilterOpen(false);
              }}
              style={styles.flex}
            />
          </>
        }
      >
        <Field
          label="Name"
          value={draft.name}
          onChangeText={(name) => setDraft((current) => ({ ...current, name }))}
        />
        <View style={styles.tagBlock}>
          <Label>Type</Label>
          <TagGroup
            selectionMode="multiple"
            selectedKeys={new Set(draft.types)}
            onSelectionChange={(keys) => setDraft((current) => ({ ...current, types: selectedIds(keys) }))}
          >
            <TagGroup.List>
              {inventoryTypes.map((itemType) => (
                <TagGroup.Item key={itemType} id={itemType}>
                  {itemType}
                </TagGroup.Item>
              ))}
            </TagGroup.List>
          </TagGroup>
        </View>
        <View style={styles.tagBlock}>
          <Label>Quantity</Label>
          <Slider
            value={Math.min(draft.minQuantity ?? 0, quantityCeiling)}
            minValue={0}
            maxValue={quantityCeiling}
            step={1}
            onChange={(value) => {
              const next = sliderNumber(value);
              setDraft((current) => ({ ...current, minQuantity: next > 0 ? next : null }));
            }}
          >
            <Slider.Output />
            <Slider.Track>
              <Slider.Fill />
              <Slider.Thumb />
            </Slider.Track>
          </Slider>
        </View>
        <Field
          label="Notes"
          value={draft.notes}
          onChangeText={(notesText) => setDraft((current) => ({ ...current, notes: notesText }))}
        />
        <View style={styles.tagBlock}>
          <Label>Sort</Label>
          <TagGroup
            selectionMode="single"
            selectedKeys={new Set(draftSort ? [draftSort.column] : [])}
            onSelectionChange={(keys) => {
              const column = selectedIds(keys)[0];
              setDraftSort(column ? { column, direction: draftSort?.direction ?? "ascending" } : null);
            }}
          >
            <TagGroup.List>
              {SORT_COLUMNS.map((column) => (
                <TagGroup.Item key={column.id} id={column.id}>
                  {column.label}
                </TagGroup.Item>
              ))}
            </TagGroup.List>
          </TagGroup>
        </View>
        <View style={styles.tagBlock}>
          <Label>Direction</Label>
          <TagGroup
            selectionMode="single"
            selectedKeys={new Set(draftSort ? [draftSort.direction] : [])}
            onSelectionChange={(keys) => {
              const direction = selectedId(keys, draftSort?.direction ?? "ascending") as ColumnSort["direction"];
              setDraftSort((current) => (current ? { ...current, direction } : current));
            }}
          >
            <TagGroup.List>
              <TagGroup.Item id="ascending">Ascending</TagGroup.Item>
              <TagGroup.Item id="descending">Descending</TagGroup.Item>
            </TagGroup.List>
          </TagGroup>
        </View>
      </ModalSheet>

      <ModalSheet
        visible={modalOpen}
        title={editing ? "Edit Equipment" : "Add Equipment"}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button label="Cancel" kind="utility" onPress={() => setModalOpen(false)} style={styles.flex} />
            <Button
              label={pending ? "Saving…" : "Save"}
              disabled={pending}
              onPress={() => void onSave()}
              style={styles.flex}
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
        <NumberField label="Quantity" value={quantity} onChange={setQuantity} min={0} />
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
  flex: { flex: 1 },
  tagBlock: { gap: 8 },
});
