import {
  formatUsdAccounting,
  formatUsdInteger,
  last12MonthsIncomeExpense,
  localISODate,
  queryFinanceRows,
  transactionTypes,
  transactionWriteSchema,
  type ColumnSort,
  type Transaction,
} from "@myclub/shared";
import { Edit2, Plus, Trash2, Upload } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { ApiError, api } from "../api";
import { DualBarChart } from "../components/Charts";
import { CsvImportModal } from "../components/CsvImportModal";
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
  SegmentedControl,
} from "../ui";

export function FinanceScreen() {
  const session = useSession();
  const { colors } = useTheme();
  const [balance, setBalance] = useState("0");
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "income" | "expense">("all");
  const [sort, setSort] = useState<ColumnSort>({ column: "date", direction: "descending" });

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
  }, [load]);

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

  const rows = useMemo(
    () =>
      queryFinanceRows(
        transactions,
        {
          search,
          start: null,
          end: null,
          item: "",
          type: typeFilter === "all" ? null : typeFilter,
          minAmount: null,
          notes: "",
        },
        sort,
      ),
    [transactions, search, typeFilter, sort],
  );

  function openCreate() {
    setEditing(null);
    setType("expense");
    setAmount("");
    setDate(localISODate());
    setItem("");
    setNotes("");
    setFormError(null);
    setModalOpen(true);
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

  function toggleSort(column: string) {
    setSort((curr) =>
      curr.column === column
        ? { column, direction: curr.direction === "ascending" ? "descending" : "ascending" }
        : { column, direction: "descending" },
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
        <Text style={[styles.title, { color: colors.ink }]}>Finance</Text>
        <View style={styles.row}>
          <Button
            label="Import"
            kind="utility"
            compact
            icon={<Upload size={14} color={colors.ink} />}
            onPress={() => setCsvOpen(true)}
          />
          <Button
            label="Add"
            compact
            icon={<Plus size={15} color={colors.onPrimary} />}
            onPress={openCreate}
          />
        </View>
      </View>

      {error ? <Banner text={error} /> : null}

      <View style={styles.grid}>
        <Card style={styles.metricCard}>
          <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>Balance</Text>
          <Text style={[styles.metricValue, { color: colors.ink }]}>
            {formatUsdAccounting(balance) ?? "$0"}
          </Text>
        </Card>
        <Card style={styles.metricCard}>
          <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>Income</Text>
          <Text style={[styles.metricValue, { color: colors.green }]}>
            {formatUsdInteger(totals.income) ?? "$0"}
          </Text>
        </Card>
        <Card style={styles.metricCard}>
          <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>Expense</Text>
          <Text style={[styles.metricValue, { color: colors.danger }]}>
            {formatUsdInteger(totals.expense) ?? "$0"}
          </Text>
        </Card>
      </View>

      <Card>
        <Text style={{ color: colors.ink, fontSize: 15, fontWeight: "700" }}>
          Last 12 Months (Income vs Expense)
        </Text>
        <DualBarChart data={chartData} />
      </Card>

      <SearchSortBar
        search={search}
        onSearchChange={setSearch}
        placeholder="Search item…"
        sortColumn={sort.column}
        sortDirection={sort.direction}
        onSortChange={toggleSort}
        sortOptions={[
          { column: "date", label: "Date" },
          { column: "amount", label: "Amount" },
          { column: "item", label: "Item" },
          { column: "type", label: "Type" },
        ]}
      />

      <SegmentedControl
        value={typeFilter}
        onChange={setTypeFilter}
        options={[
          { value: "all", label: "All" },
          { value: "income", label: "Income" },
          { value: "expense", label: "Expense" },
        ]}
      />

      {rows.length === 0 ? (
        <EmptyState title="No transactions" subtitle="Record income or expenses to track your club balance." />
      ) : (
        rows.map((tx) => (
          <Card key={tx.id}>
            <View style={styles.spread}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: colors.ink, fontSize: 15, fontWeight: "700" }}>{tx.item}</Text>
                <Text style={{ color: colors.inkMuted, fontSize: 12 }}>{tx.date}</Text>
              </View>
              <View style={{ alignItems: "flex-end", gap: 4 }}>
                <Text
                  style={{
                    color: tx.type === "income" ? colors.green : colors.danger,
                    fontSize: 16,
                    fontWeight: "700",
                  }}
                >
                  {tx.type === "income" ? "+" : "-"}
                  {formatUsdInteger(tx.amount) ?? tx.amount}
                </Text>
                <Pill text={tx.type === "income" ? "Income" : "Expense"} tone={tx.type} />
              </View>
            </View>
            {tx.notes ? <Text style={{ color: colors.inkSecondary, fontSize: 13 }}>{tx.notes}</Text> : null}
            <View style={styles.row}>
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
            </View>
          </Card>
        ))
      )}

      <ModalSheet
        visible={modalOpen}
        title={editing ? "Edit Transaction" : "New Transaction"}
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
        <OptionChips
          label="Type"
          value={type}
          onChange={setType}
          options={transactionTypes.map((t) => ({ value: t, label: t === "income" ? "Income" : "Expense" }))}
        />
        <Field label="Item" value={item} onChangeText={setItem} placeholder="Pitch rental" />
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Field label="Amount ($)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="120.00" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} placeholder="2026-12-10" />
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
  title: { fontSize: 32, fontWeight: "700", letterSpacing: -0.96 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  metricCard: { flexGrow: 1, flexBasis: "30%", gap: 4 },
  metricLabel: { fontSize: 12, fontWeight: "600" },
  metricValue: { fontSize: 19, fontWeight: "700" },
});
