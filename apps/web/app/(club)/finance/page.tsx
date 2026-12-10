"use client";

import { ChoiceMenu } from "@/components/ChoiceMenu";
import { ResponsiveModalContainer } from "@/components/ResponsiveModal";
import { ImportCreateAction } from "@/components/ImportCreateAction";
import { NotificationCentre } from "@/components/NotificationCentre";
import { FinanceOverviewSkeleton, TableSkeleton } from "@/components/PageSkeletons";
import {
  FinanceFilterButton,
  onTableSort,
  SortableColumn,
  TableToolbar,
} from "@/components/TableControls";
import { api } from "@/lib/api";
import { validateDateInput, validateMoneyInput, validateWithSchema } from "@/lib/fieldValidation";
import {
  notifyDanger,
  notifyDeleted,
  notifyRequired,
  notifySaved,
  notifyTransactionAdded,
  notifyZod,
} from "@/lib/notify";
import { useSession } from "@/lib/session";
import { usePagedRows } from "@/lib/usePagedRows";
import {
  formatUsdAccounting,
  formatUsdInteger,
  last12MonthsIncomeExpense,
  localISODate,
  managesClub,
  queryFinanceRows,
  transactionTypes,
  transactionWriteSchema,
  type ColumnSort,
  type FinanceFilters,
  type Transaction,
} from "@myclub/shared";
import { CreditCardPlus, EllipsisVertical, Pencil, Trash2 } from "lucide-react";
import {
  Button,
  Calendar,
  Card,
  Chip,
  DateField,
  DatePicker,
  Dropdown,
  FieldError,
  Form,
  Input,
  Label,
  Modal,
  NumberField,
  Spinner,
  Table,
  TextArea,
  TextField,
} from "@heroui/react";
import { parseDate } from "@internationalized/date";
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from "chart.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bar } from "react-chartjs-2";

ChartJS.register(BarElement, CategoryScale, LinearScale, Tooltip, Legend);

const typeOptions = transactionTypes.map((value) => ({
  id: value,
  label: value === "income" ? "Income" : "Expense",
}));

type TransactionForm = {
  type: (typeof transactionTypes)[number];
  amount: string;
  date: string;
  item: string;
  notes: string;
};

const emptyFinanceFilters: FinanceFilters = {
  search: "",
  start: null,
  end: null,
  item: "",
  type: null,
  minAmount: null,
  notes: "",
};

function financeFiltersActive(filters: FinanceFilters) {
  return (
    filters.search.trim() !== "" ||
    filters.start != null ||
    filters.end != null ||
    filters.item.trim() !== "" ||
    filters.type != null ||
    filters.minAmount != null ||
    filters.notes.trim() !== ""
  );
}

const emptyForm: TransactionForm = {
  type: "income",
  amount: "",
  date: "",
  item: "",
  notes: "",
};

function dateValue(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? parseDate(value) : null;
}

/** Empty input stays unset so NumberField can format a committed USD value. */
function amountFieldValue(raw: string): number | undefined {
  if (!raw.trim()) return undefined;
  const amount = Number(raw);
  return Number.isFinite(amount) ? amount : undefined;
}

function formFromTransaction(row: Transaction): TransactionForm {
  return {
    type: row.type,
    amount: row.amount,
    date: row.date,
    item: row.item,
    notes: row.notes,
  };
}

export default function FinancePage() {
  const session = useSession();
  const [rows, setRows] = useState<Transaction[]>([]);
  const [filters, setFilters] = useState<FinanceFilters>(emptyFinanceFilters);
  const [sort, setSort] = useState<ColumnSort>({ column: "date", direction: "descending" });
  const [balance, setBalance] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<"item" | "date" | "amount" | "notes", string>>>({});
  const [editor, setEditor] = useState<"create" | Transaction | null>(null);
  const [deleting, setDeleting] = useState<Transaction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const amountDraft = useRef(form.amount);
  const ordered = useMemo(() => queryFinanceRows(rows, filters, sort), [rows, filters, sort]);
  const page = usePagedRows(ordered, 10);
  const filtering = financeFiltersActive(filters);
  const amounts = useMemo(() => rows.map((row) => Number(row.amount)).filter((amount) => Number.isFinite(amount)), [rows]);
  const flow = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const row of rows) {
      const amount = Number(row.amount);
      if (row.type === "income") income += amount;
      else expense += amount;
    }
    return { income, expense };
  }, [rows]);
  const overview = useMemo(() => last12MonthsIncomeExpense(rows), [rows]);

  useEffect(() => {
    setForm((current) => ({ ...current, date: current.date || localISODate() }));
  }, []);

  const load = useCallback(async () => {
    if (!session.token || !session.clubId) return;
    const result = await api.transactions(session.token, session.clubId);
    setRows(result.transactions);
    setBalance(result.balance);
  }, [session.token, session.clubId]);

  useEffect(() => {
    if (session.status !== "in" || !managesClub(session.role)) return;
    let cancelled = false;
    load().catch((err: unknown) => {
      if (!cancelled) setError(err instanceof Error ? err.message : "Could not load finance.");
    });
    return () => {
      cancelled = true;
    };
  }, [session.status, session.role, load]);

  function validateTransactionField(field: "item" | "date" | "amount" | "notes", value: string): string | null {
    if (field === "item") return validateWithSchema(transactionWriteSchema.shape.item, value);
    if (field === "date") return validateDateInput(value, true, "Date is required.");
    if (field === "amount") return validateMoneyInput(value);
    return validateWithSchema(transactionWriteSchema.shape.notes, value);
  }

  function updateFieldError(field: "item" | "date" | "amount" | "notes", message: string | null) {
    setFieldErrors((current) => {
      if (!message) {
        if (!current[field]) return current;
        const next = { ...current };
        delete next[field];
        return next;
      }
      return { ...current, [field]: message };
    });
  }

  function openCreate() {
    const next = { ...emptyForm, date: localISODate() };
    amountDraft.current = next.amount;
    setForm(next);
    setFieldErrors({});
    setEditor("create");
    setError(null);
  }

  function openEdit(row: Transaction) {
    const next = formFromTransaction(row);
    amountDraft.current = next.amount;
    setForm(next);
    setFieldErrors({});
    setEditor(row);
    setError(null);
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!session.token || !session.clubId || !editor) return;
    const itemError = validateTransactionField("item", form.item);
    const dateError = validateTransactionField("date", form.date);
    const amountError = validateTransactionField("amount", form.amount);
    const notesError = validateTransactionField("notes", form.notes);
    setFieldErrors({
      ...(itemError ? { item: itemError } : {}),
      ...(dateError ? { date: dateError } : {}),
      ...(amountError ? { amount: amountError } : {}),
      ...(notesError ? { notes: notesError } : {}),
    });
    if (!form.date.trim()) {
      setError("Date is required.");
      notifyRequired("Date");
      return;
    }
    if (!form.item.trim()) {
      setError("Item is required.");
      notifyRequired("Item");
      return;
    }
    if (!form.amount.trim()) {
      setError("Amount is required.");
      notifyRequired("Amount");
      return;
    }
    const parsed = transactionWriteSchema.safeParse({
      type: form.type,
      amount: Number(form.amount),
      date: form.date,
      item: form.item,
      notes: form.notes,
    });
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? "Check the transaction.";
      setError(message);
      notifyZod(parsed.error, message);
      return;
    }
    setPending(true);
    setError(null);
    try {
      const result =
        editor === "create"
          ? await api.createTransaction(session.token, session.clubId, parsed.data)
          : await api.updateTransaction(session.token, session.clubId, editor.id, parsed.data);
      setBalance(result.balance);
      setEditor(null);
      if (editor === "create") notifyTransactionAdded();
      else notifySaved();
      await load();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not save the transaction.";
      setError(message);
      notifyDanger(message);
    } finally {
      setPending(false);
    }
  }

  async function onDelete() {
    if (!session.token || !session.clubId || !deleting) return;
    setPending(true);
    setError(null);
    try {
      const result = await api.deleteTransaction(session.token, session.clubId, deleting.id);
      setBalance(result.balance);
      setDeleting(null);
      notifyDeleted();
      await load();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not delete the transaction.";
      setError(message);
      notifyDanger(message);
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <div className="page-heading">
        <div className="page-title">
          <h1>Finance</h1>
        </div>
        <div className="page-actions">
          <NotificationCentre />
          <ImportCreateAction
            kind="finance"
            icon={CreditCardPlus}
            label="Create Transaction"
            onCreate={openCreate}
            onImported={load}
          />
        </div>
      </div>
      {balance == null && !error ? (
        <FinanceOverviewSkeleton />
      ) : (
        <>
          <div className="dash-grid">
            <Card>
              <Card.Header>
                <Card.Title>Account balance</Card.Title>
              </Card.Header>
              <Card.Content>
                <p className="dash-figure" data-testid="balance-value">
                  {balance == null ? "–" : (formatUsdAccounting(balance) ?? "–")}
                </p>
              </Card.Content>
            </Card>
            <Card>
              <Card.Header>
                <Card.Title>Income</Card.Title>
              </Card.Header>
              <Card.Content>
                <p className="dash-figure money-in" data-testid="income-value">
                  {balance == null ? "–" : (formatUsdInteger(flow.income) ?? "–")}
                </p>
              </Card.Content>
            </Card>
            <Card>
              <Card.Header>
                <Card.Title>Expense</Card.Title>
              </Card.Header>
              <Card.Content>
                <p className="dash-figure money-out" data-testid="expense-value">
                  {balance == null ? "–" : (formatUsdInteger(flow.expense) ?? "–")}
                </p>
              </Card.Content>
            </Card>
          </div>
          <Card className="finance-overview-card">
            <Card.Header className="finance-overview-header">
              <h2 className="finance-overview-heading">Income and Expense Overview</h2>
              <div className="finance-overview-legend" aria-label="Chart legend">
                <span className="finance-legend-item">
                  <span className="finance-legend-swatch finance-legend-income" aria-hidden="true" />
                  Income
                </span>
                <span className="finance-legend-item">
                  <span className="finance-legend-swatch finance-legend-expense" aria-hidden="true" />
                  Expense
                </span>
              </div>
            </Card.Header>
            <Card.Content className="finance-overview-content">
              <div className="finance-overview-summary">
                <p className="dash-figure" data-testid="past-12-months-balance">
                  {balance == null ? "–" : (formatUsdAccounting(overview.balance) ?? "–")}
                </p>
                <span className="muted finance-overview-caption">Past 12 months balance</span>
              </div>
              <div className="finance-bar-chart" data-testid="income-expense-chart">
                <Bar
                  data={{
                    labels: overview.months.map((point) => point.label),
                    datasets: [
                      {
                        label: "Income",
                        data: overview.months.map((point) => point.income),
                        backgroundColor: "#1aae39",
                        borderRadius: 4,
                      },
                      {
                        label: "Expense",
                        data: overview.months.map((point) => point.expense),
                        backgroundColor: "#d31515",
                        borderRadius: 4,
                      },
                    ],
                  }}
                  options={{
                    maintainAspectRatio: false,
                    plugins: {
                      legend: { display: false },
                    },
                    scales: {
                      y: { beginAtZero: true },
                    },
                  }}
                />
              </div>
            </Card.Content>
          </Card>
        </>
      )}
      {error && !editor ? <p className="muted">{error}</p> : null}
      <TableToolbar
        placeholder="Search for transaction…"
        search={filters.search}
        onSearchChange={(search) => setFilters((current) => ({ ...current, search }))}
      >
        <FinanceFilterButton amounts={amounts} filters={filters} onChange={setFilters} />
      </TableToolbar>
      {!filtering && page.loading && page.rows.length === 0 ? (
        <TableSkeleton columns={6} rows={6} label="Loading transactions" />
      ) : (
        <Table>
          <Table.ScrollContainer>
            <Table.Content
              aria-label="Transactions"
              sortDescriptor={sort}
              onSortChange={(descriptor) => onTableSort(descriptor, setSort)}
            >
              <Table.Header>
                <SortableColumn id="date" label="Date" isRowHeader />
                <SortableColumn id="item" label="Item" />
                <SortableColumn id="type" label="Type" />
                <SortableColumn id="amount" label="Amount" />
                <SortableColumn id="notes" label="Notes" />
                <Table.Column>
                  <span className="row-actions">Actions</span>
                </Table.Column>
              </Table.Header>
              <Table.Body>
                {page.rows.length === 0 ? (
                  <Table.Row>
                    <Table.Cell>{filtering ? "No transactions match." : "No transactions yet."}</Table.Cell>
                    <Table.Cell />
                    <Table.Cell />
                    <Table.Cell />
                    <Table.Cell />
                    <Table.Cell />
                  </Table.Row>
                ) : (
                  page.rows.map((row) => (
                    <Table.Row key={row.id}>
                      <Table.Cell>{row.date}</Table.Cell>
                      <Table.Cell>{row.item}</Table.Cell>
                      <Table.Cell>
                        <Chip color={row.type === "income" ? "success" : "danger"} size="sm" variant="soft">
                          {row.type === "income" ? "Income" : "Expense"}
                        </Chip>
                      </Table.Cell>
                      <Table.Cell>{formatUsdInteger(row.amount) ?? row.amount}</Table.Cell>
                      <Table.Cell>{row.notes || "–"}</Table.Cell>
                      <Table.Cell>
                        <div className="row-actions">
                          <Dropdown>
                            <Button isIconOnly aria-label={`Actions for ${row.item}`} size="sm" variant="secondary">
                              <EllipsisVertical size={16} />
                            </Button>
                            <Dropdown.Popover>
                              <Dropdown.Menu
                                aria-label={`Actions for ${row.item}`}
                                onAction={(key) => {
                                  if (key === "edit") openEdit(row);
                                  if (key === "delete") setDeleting(row);
                                }}
                              >
                                <Dropdown.Item id="edit" textValue="Edit">
                                  <Label>
                                    <span className="menu-item">
                                      <Pencil size={16} />
                                      Edit
                                    </span>
                                  </Label>
                                </Dropdown.Item>
                                <Dropdown.Item id="delete" textValue="Delete" variant="danger">
                                  <Label>
                                    <span className="menu-item">
                                      <Trash2 size={16} />
                                      Delete
                                    </span>
                                  </Label>
                                </Dropdown.Item>
                              </Dropdown.Menu>
                            </Dropdown.Popover>
                          </Dropdown>
                        </div>
                      </Table.Cell>
                    </Table.Row>
                  ))
                )}
                {page.hasMore ? (
                  <Table.LoadMore isLoading={page.loading} onLoadMore={page.loadMore}>
                    <Table.LoadMoreContent>
                      <Spinner size="sm" />
                    </Table.LoadMoreContent>
                  </Table.LoadMore>
                ) : null}
              </Table.Body>
            </Table.Content>
          </Table.ScrollContainer>
        </Table>
      )}
      <Modal.Backdrop isOpen={editor !== null} onOpenChange={(open) => { if (!open) setEditor(null); }}>
        <ResponsiveModalContainer>
          <Modal.Dialog className="modal-form">
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>{editor === "create" ? "Create Transaction" : "Edit Transaction"}</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <Form className="form-grid" onSubmit={onSubmit}>
                <TextField
                  name="item"
                  isInvalid={Boolean(fieldErrors.item)}
                  value={form.item}
                  onChange={(value) => {
                    setForm({ ...form, item: value });
                    if (fieldErrors.item) updateFieldError("item", validateTransactionField("item", value));
                  }}
                  onBlur={() => updateFieldError("item", validateTransactionField("item", form.item))}
                >
                  <Label>Name</Label>
                  <Input />
                  <FieldError>{fieldErrors.item}</FieldError>
                </TextField>
                <div className="field">
                  <span>Type</span>
                  <ChoiceMenu
                    label="Type"
                    value={form.type}
                    options={typeOptions}
                    onChange={(value) => setForm({ ...form, type: value === "expense" ? "expense" : "income" })}
                  />
                </div>
                <DatePicker
                  className="event-when"
                  granularity="day"
                  isInvalid={Boolean(fieldErrors.date)}
                  name="date"
                  value={dateValue(form.date)}
                  onChange={(value) => {
                    const nextDate = value ? value.toString() : "";
                    setForm({ ...form, date: nextDate });
                    if (fieldErrors.date) updateFieldError("date", validateTransactionField("date", nextDate));
                  }}
                  onBlur={() => updateFieldError("date", validateTransactionField("date", form.date))}
                >
                  <Label>Date</Label>
                  <DateField.Group fullWidth>
                    <DateField.Input>{(segment) => <DateField.Segment segment={segment} />}</DateField.Input>
                    <DateField.Suffix>
                      <DatePicker.Trigger>
                        <DatePicker.TriggerIndicator />
                      </DatePicker.Trigger>
                    </DateField.Suffix>
                  </DateField.Group>
                  <FieldError>{fieldErrors.date}</FieldError>
                  <DatePicker.Popover>
                    <Calendar aria-label="Transaction date">
                      <Calendar.Header>
                        <Calendar.YearPickerTrigger>
                          <Calendar.YearPickerTriggerHeading />
                          <Calendar.YearPickerTriggerIndicator />
                        </Calendar.YearPickerTrigger>
                        <Calendar.NavButton slot="previous" />
                        <Calendar.NavButton slot="next" />
                      </Calendar.Header>
                      <Calendar.Grid>
                        <Calendar.GridHeader>
                          {(day) => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}
                        </Calendar.GridHeader>
                        <Calendar.GridBody>{(date) => <Calendar.Cell date={date} />}</Calendar.GridBody>
                      </Calendar.Grid>
                      <Calendar.YearPickerGrid>
                        <Calendar.YearPickerGridBody>
                          {({ year }) => <Calendar.YearPickerCell year={year} />}
                        </Calendar.YearPickerGridBody>
                      </Calendar.YearPickerGrid>
                    </Calendar>
                  </DatePicker.Popover>
                </DatePicker>
                <NumberField
                  key={editor === "create" ? "create" : editor?.id ?? "amount"}
                  name="amount"
                  minValue={0}
                  step={0.01}
                  defaultValue={amountFieldValue(form.amount)}
                  formatOptions={{
                    style: "currency",
                    currency: "USD",
                    currencyDisplay: "narrowSymbol",
                  }}
                  isInvalid={Boolean(fieldErrors.amount)}
                  onChange={(value) => {
                    const next = value == null || Number.isNaN(value) ? "" : String(value);
                    amountDraft.current = next;
                    setForm((current) => ({ ...current, amount: next }));
                    updateFieldError("amount", validateTransactionField("amount", next));
                  }}
                  onBlur={() => updateFieldError("amount", validateTransactionField("amount", amountDraft.current))}
                >
                  <Label>Amount</Label>
                  <NumberField.Group>
                    <NumberField.DecrementButton />
                    <NumberField.Input />
                    <NumberField.IncrementButton />
                  </NumberField.Group>
                  <FieldError>{fieldErrors.amount}</FieldError>
                </NumberField>
                <TextField
                  className="wide"
                  name="notes"
                  isInvalid={Boolean(fieldErrors.notes)}
                  value={form.notes}
                  onChange={(value) => {
                    setForm({ ...form, notes: value });
                    if (fieldErrors.notes) updateFieldError("notes", validateTransactionField("notes", value));
                  }}
                  onBlur={() => updateFieldError("notes", validateTransactionField("notes", form.notes))}
                >
                  <Label>Notes</Label>
                  <TextArea />
                  <FieldError>{fieldErrors.notes}</FieldError>
                </TextField>
                {error && editor ? <p className="muted wide">{error}</p> : null}
                <div className="wide">
                  <Button type="submit" variant="primary" isDisabled={pending}>
                    {pending ? "Saving…" : editor === "create" ? "Create Transaction" : "Save"}
                  </Button>
                </div>
              </Form>
            </Modal.Body>
          </Modal.Dialog>
        </ResponsiveModalContainer>
      </Modal.Backdrop>
      <Modal.Backdrop isOpen={deleting !== null} onOpenChange={(open) => { if (!open) setDeleting(null); }}>
        <ResponsiveModalContainer>
          <Modal.Dialog>
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>Delete transaction</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <p>Delete {deleting?.item}? This cannot be undone.</p>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="secondary" slot="close">
                Cancel
              </Button>
              <Button variant="danger" isDisabled={pending} onPress={() => void onDelete()}>
                {pending ? "Deleting…" : "Delete"}
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </ResponsiveModalContainer>
      </Modal.Backdrop>
    </>
  );
}
