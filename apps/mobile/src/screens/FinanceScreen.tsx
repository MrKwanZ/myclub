import {
  formatUsdAccounting,
  formatUsdInteger,
  last12MonthsIncomeExpense,
  localISODate,
  queryFinanceRows,
  sliderCeiling,
  transactionTypes,
  transactionWriteSchema,
  type ColumnSort,
  type FinanceFilters,
  type Transaction,
} from "@myclub/shared";
import { Card as HeroCard, Label, SearchField, Slider, TagGroup } from "heroui-native";
import { Edit2, SlidersHorizontal, Trash2, Upload } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { ApiError, api } from "../api";
import { useCreateActions } from "../createActions";
import { DualBarChart } from "../components/Charts";
import { CsvImportModal } from "../components/CsvImportModal";
import { DataTable, DatePickerField, DateRangeField, NumberField } from "../heroui-adapt";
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
  SegmentedControl,
} from "../ui";
import { initialTransactionCount, loadMoreTransactions, shouldLoadMoreTransactions } from "./financePaging";

const SORT_COLUMNS = [
  { id: "date", label: "Date" },
  { id: "amount", label: "Amount" },
  { id: "item", label: "Item" },
  { id: "type", label: "Type" },
] as const;

const emptyFilters: FinanceFilters = {
  search: "",
  start: null,
  end: null,
  item: "",
  type: null,
  minAmount: null,
  notes: "",
};

function selectedId(keys: Iterable<string | number> | "all", fallback: string) {
  if (keys === "all") return fallback;
  return String(Array.from(keys)[0] ?? fallback);
}

function sliderNumber(value: number | number[]) {
  return Array.isArray(value) ? (value[0] ?? 0) : value;
}

export function FinanceScreen() {
  const session = useSession();
  const { revision } = useCreateActions();
  const { colors } = useTheme();
  const [balance, setBalance] = useState("0");
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [filters, setFilters] = useState<FinanceFilters>(emptyFilters);
  const [sort, setSort] = useState<ColumnSort>({ column: "date", direction: "descending" });
  const [filterOpen, setFilterOpen] = useState(false);
  const [draft, setDraft] = useState<FinanceFilters>(emptyFilters);
  const [draftSort, setDraftSort] = useState<ColumnSort>(sort);

  const [visibleCount, setVisibleCount] = useState(0);
  const [pageLoading, setPageLoading] = useState(true);
  const pageToken = useRef(0);
  const paging = useRef(false);

  const [csvOpen, setCsvOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState<Transaction | null>(null);

  const [type, setType] = useState<"income" | "expense">("expense");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(localISODate());
  const [item, setItem] = useState("");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const load = useCallback(async () => {
    if (!session.token || !session.clubId) return;
    const res = await api.transactions(session.token, session.clubId);
    setBalance(res.balance);
    setTransactions(res.transactions);
  }, [session.token, session.clubId]);

  useEffect(() => {
    setError(null);
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load finances."));
  }, [load, revision]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of transactions) {
      const val = Number(tx.amount);
      if (!Number.isFinite(val)) continue;
      if (tx.type === "income") income += val;
      else expense += val;
    }
    return { income, expense };
  }, [transactions]);

  const chartData = useMemo(
    () =>
      last12MonthsIncomeExpense(transactions).months.map((m) => ({
        label: m.label,
        a: m.income,
        b: m.expense,
      })),
    [transactions],
  );

  const ordered = useMemo(() => queryFinanceRows(transactions, filters, sort), [transactions, filters, sort]);

  const amountCeiling = useMemo(() => {
    const amounts = transactions.map((tx) => Number(tx.amount)).filter((value) => Number.isFinite(value));
    return sliderCeiling(amounts, 10, 10);
  }, [transactions]);

  useEffect(() => {
    const token = ++pageToken.current;
    paging.current = false;
    setPageLoading(true);
    setVisibleCount(0);
    const timer = setTimeout(() => {
      if (pageToken.current !== token) return;
      setVisibleCount(initialTransactionCount(ordered.length));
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
    if (!shouldLoadMoreTransactions(contentOffset.y, layoutMeasurement.height, contentSize.height)) return;
    const token = pageToken.current;
    const total = ordered.length;
    paging.current = true;
    setPageLoading(true);
    setTimeout(() => {
      if (pageToken.current !== token) return;
      setVisibleCount((current) => loadMoreTransactions(current, total));
      setPageLoading(false);
      paging.current = false;
    }, 250);
  }

  function openEdit(tx: Transaction) {
    setEditing(tx);
    setType(tx.type);
    setAmount(String(tx.amount));
    setDate(tx.date);
    setItem(tx.item);
    setNotes(tx.notes);
    setFormError(null);
    setModalOpen(true);
  }

  async function onSave() {
    if (!session.token || !session.clubId) return;
    setFormError(null);
    const checked = transactionWriteSchema.safeParse({
      type,
      amount: Number(amount),
      date,
      item,
      notes,
    });
    if (!checked.success) {
      setFormError(checked.error.issues[0]?.message ?? "Check transaction fields.");
      return;
    }
    setPending(true);
    try {
      if (editing) {
        await api.updateTransaction(session.token, session.clubId, editing.id, checked.data);
      } else {
        await api.createTransaction(session.token, session.clubId, checked.data);
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Could not save transaction.");
    } finally {
      setPending(false);
    }
  }

  async function onConfirmDelete() {
    if (!session.token || !session.clubId || !deleting) return;
    setPending(true);
    try {
      await api.deleteTransaction(session.token, session.clubId, deleting.id);
      setDeleting(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete transaction.");
      setDeleting(null);
    } finally {
      setPending(false);
    }
  }

  const visibleRows = ordered.slice(0, visibleCount);

  return (
    <ScrollView
      testID="finance-scroll"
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
        <Text style={[styles.title, { color: colors.ink }]}>Finance</Text>
        <Button
          label="Import"
          kind="utility"
          compact
          icon={<Upload size={14} color={colors.ink} />}
          onPress={() => setCsvOpen(true)}
        />
      </View>

      {error ? <Banner text={error} /> : null}

      <Card>
        <HeroCard.Description style={{ color: colors.inkMuted }}>Balance</HeroCard.Description>
        <HeroCard.Title style={{ color: colors.ink, fontSize: 22 }}>
          {formatUsdAccounting(balance) ?? "$0"}
        </HeroCard.Title>
      </Card>
      <Card>
        <HeroCard.Description style={{ color: colors.inkMuted }}>Income</HeroCard.Description>
        <HeroCard.Title style={{ color: colors.green, fontSize: 22 }}>
          {formatUsdInteger(totals.income) ?? "$0"}
        </HeroCard.Title>
      </Card>
      <Card>
        <HeroCard.Description style={{ color: colors.inkMuted }}>Expense</HeroCard.Description>
        <HeroCard.Title style={{ color: colors.danger, fontSize: 22 }}>
          {formatUsdInteger(totals.expense) ?? "$0"}
        </HeroCard.Title>
      </Card>

      <Card>
        <HeroCard.Title style={{ color: colors.ink }}>Last 12 Months (Income vs Expense)</HeroCard.Title>
        <DualBarChart data={chartData} />
      </Card>

      <View style={styles.tabRow}>
        <View style={styles.flex}>
          <SegmentedControl
            value={filters.type ?? "all"}
            onChange={(value) =>
              setFilters((current) => ({ ...current, type: value === "all" ? null : value }))
            }
            options={[
              { value: "all", label: "All" },
              { value: "income", label: "Income" },
              { value: "expense", label: "Expense" },
            ]}
          />
        </View>
        <Button
          label="Filter"
          kind="utility"
          compact
          icon={<SlidersHorizontal size={16} color={colors.ink} />}
          onPress={openFilters}
        />
      </View>

      <SearchField
        value={filters.search}
        onChange={(search) => setFilters((current) => ({ ...current, search }))}
      >
        <SearchField.Group>
          <SearchField.SearchIcon />
          <SearchField.Input placeholder="Search for transaction…" accessibilityLabel="Search for transaction…" />
          <SearchField.ClearButton />
        </SearchField.Group>
      </SearchField>

      {pageLoading && visibleCount === 0 ? (
        <Text style={{ color: colors.inkMuted, fontSize: 14 }}>Loading transactions</Text>
      ) : ordered.length === 0 ? (
        <EmptyState title="No transactions" subtitle="Record income or expenses to track your club balance." />
      ) : (
        <DataTable
          label="Transactions"
          columns={[
            { key: "date", label: "Date", width: 120 },
            { key: "item", label: "Item", width: 140 },
            { key: "type", label: "Type", width: 110 },
            { key: "amount", label: "Amount", width: 100 },
            { key: "notes", label: "Notes", width: 160 },
            { key: "actions", label: "Actions", width: 96 },
          ]}
          rows={visibleRows.map((tx) => ({
            key: tx.id,
            cells: [
              tx.date,
              tx.item,
              <Pill key="type" text={tx.type === "income" ? "Income" : "Expense"} tone={tx.type} />,
              formatUsdInteger(tx.amount) ?? String(tx.amount),
              tx.notes || "–",
              <View key="actions" style={styles.row}>
                <Button
                  label="Edit"
                  kind="utility"
                  compact
                  icon={<Edit2 size={13} color={colors.ink} />}
                  onPress={() => openEdit(tx)}
                />
                <Button
                  label="Delete"
                  kind="ghost"
                  compact
                  icon={<Trash2 size={13} color={colors.danger} />}
                  onPress={() => setDeleting(tx)}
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
        <DateRangeField
          label="Date"
          start={draft.start ?? ""}
          end={draft.end ?? ""}
          onChange={(next) =>
            setDraft((current) => ({
              ...current,
              start: next.start || null,
              end: next.end || null,
            }))
          }
        />
        <Field
          label="Item"
          value={draft.item}
          onChangeText={(itemText) => setDraft((current) => ({ ...current, item: itemText }))}
        />
        <View style={styles.tagBlock}>
          <Label>Type</Label>
          <TagGroup
            selectionMode="single"
            selectedKeys={new Set(draft.type ? [draft.type] : [])}
            onSelectionChange={(keys) =>
              setDraft((current) => ({ ...current, type: selectedId(keys, current.type ?? "") || null }))
            }
          >
            <TagGroup.List>
              <TagGroup.Item id="income">Income</TagGroup.Item>
              <TagGroup.Item id="expense">Expense</TagGroup.Item>
            </TagGroup.List>
          </TagGroup>
        </View>
        <View style={styles.tagBlock}>
          <Label>Amount</Label>
          <Slider
            value={draft.minAmount ?? 0}
            minValue={0}
            maxValue={amountCeiling}
            step={10}
            onChange={(value) => {
              const next = sliderNumber(value);
              setDraft((current) => ({ ...current, minAmount: next > 0 ? next : null }));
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
            selectedKeys={new Set([draftSort.column])}
            onSelectionChange={(keys) =>
              setDraftSort((current) => ({ ...current, column: selectedId(keys, current.column) }))
            }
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
            selectedKeys={new Set([draftSort.direction])}
            onSelectionChange={(keys) =>
              setDraftSort((current) => ({
                ...current,
                direction: selectedId(keys, current.direction) as ColumnSort["direction"],
              }))
            }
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
        title={editing ? "Edit Transaction" : "New Transaction"}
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
        <OptionChips
          label="Type"
          value={type}
          onChange={setType}
          options={transactionTypes.map((t) => ({ value: t, label: t === "income" ? "Income" : "Expense" }))}
        />
        <Field label="Item" value={item} onChangeText={setItem} placeholder="Pitch rental" />
        <View style={styles.row}>
          <View style={styles.flex}>
            <NumberField label="Amount ($)" value={amount} onChange={setAmount} min={0} decimal />
          </View>
          <View style={styles.flex}>
            <DatePickerField label="Date" value={date} onChange={setDate} />
          </View>
        </View>
        <Field label="Notes (optional)" value={notes} onChangeText={setNotes} multiline />
      </ModalSheet>

      <ConfirmDialog
        visible={Boolean(deleting)}
        title="Delete transaction?"
        message={`Delete "${deleting?.item ?? ""}" from club finances?`}
        confirmLabel="Delete"
        danger
        pending={pending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void onConfirmDelete()}
      />

      <CsvImportModal
        visible={csvOpen}
        kind="finance"
        onClose={() => setCsvOpen(false)}
        onImported={() => void load()}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 36 },
  spread: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  row: { flexDirection: "row", gap: 8, alignItems: "center" },
  tabRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  flex: { flex: 1 },
  tagBlock: { gap: 8 },
  title: { fontSize: 32, fontWeight: "700", letterSpacing: -0.96 },
});
