import { canonicalPosition } from "./labels";

export type SortDirection = "ascending" | "descending";

export interface ColumnSort {
  column: string;
  direction: SortDirection;
}

export type SortValue = string | number | null | undefined;

/** Case-insensitive substring match. A blank query matches every value. */
export function matchesText(value: string, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return value.toLowerCase().includes(needle);
}

/** An empty selection keeps every row. Otherwise the value must be one of the selected keys. */
export function matchesAny(value: string, selected: readonly string[]): boolean {
  if (selected.length === 0) return true;
  return selected.includes(value);
}

/** A blank query keeps every row. Any other query keeps an exact numeric match. */
export function matchesExactNumber(value: number | null | undefined, query: string): boolean {
  const trimmed = query.trim();
  if (!trimmed) return true;
  const wanted = Number(trimmed);
  if (!Number.isFinite(wanted)) return false;
  return value === wanted;
}

/** A missing minimum keeps every row. Otherwise the value must be at least that minimum. */
export function matchesAtLeast(value: number, minimum: number | null): boolean {
  if (minimum == null) return true;
  return Number.isFinite(value) && value >= minimum;
}

/** Inclusive date bounds. A missing bound stays open. A bounded filter drops invalid dates. */
export function matchesDateRange(date: string, start: string | null, end: string | null): boolean {
  if (!start && !end) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  if (start && date < start) return false;
  if (end && date > end) return false;
  return true;
}

/** Upper bound for a minimum slider: the data peak rounded up to the step, and at least `floor`. */
export function sliderCeiling(values: readonly number[], step: number, floor: number): number {
  const safeStep = step > 0 ? step : 1;
  let peak = 0;
  for (const value of values) {
    if (Number.isFinite(value) && value > peak) peak = value;
  }
  return Math.max(floor, Math.ceil(peak / safeStep) * safeStep);
}

function isBlank(value: SortValue): boolean {
  return value == null || value === "";
}

/** Missing values stay at the end in both directions. */
export function compareSortValues(a: SortValue, b: SortValue, direction: SortDirection): number {
  const aBlank = isBlank(a);
  const bBlank = isBlank(b);
  if (aBlank && bBlank) return 0;
  if (aBlank) return 1;
  if (bBlank) return -1;
  let compared = 0;
  if (typeof a === "number" && typeof b === "number") compared = a - b;
  else {
    compared = String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
  }
  return direction === "descending" ? -compared : compared;
}

export function sortRows<T extends { id: string }>(
  rows: readonly T[],
  sort: ColumnSort,
  valueOf: (row: T, column: string) => SortValue,
  tieBreak?: (a: T, b: T) => number,
): T[] {
  return [...rows].sort((a, b) => {
    const compared = compareSortValues(valueOf(a, sort.column), valueOf(b, sort.column), sort.direction);
    if (compared !== 0) return compared;
    if (tieBreak) {
      const extra = tieBreak(a, b);
      if (extra !== 0) return extra;
    }
    const idOrder = a.id.localeCompare(b.id);
    return sort.direction === "descending" ? -idOrder : idOrder;
  });
}

export interface RosterFilters {
  search: string;
  name: string;
  positions: readonly string[];
  shirtNumber: string;
  statuses: readonly string[];
}

export interface RosterRow {
  id: string;
  name: string;
  position: string;
  shirtNumber: number | null;
  status: string;
  recentAttendance?: readonly string[] | null;
}

function rosterStatusLabel(status: string): string {
  if (status === "active") return "Active";
  if (status === "injured") return "Injured";
  if (status === "left") return "On Leave";
  return status;
}

function rosterSortValue(row: RosterRow, column: string): SortValue {
  switch (column) {
    case "name":
      return row.name;
    case "position":
      return canonicalPosition(row.position) || null;
    case "shirtNumber":
      return row.shirtNumber;
    case "status":
      return rosterStatusLabel(row.status);
    case "attendance": {
      const marks = row.recentAttendance ?? [];
      return marks.length === 0 ? null : marks.join("");
    }
    default:
      return null;
  }
}

/** Filters the roster, then sorts. Shirt number ascending, then name, is the default order. */
export function queryRosterRows<T extends RosterRow>(
  rows: readonly T[],
  filters: RosterFilters,
  sort: ColumnSort | null,
): T[] {
  const filtered = rows.filter((row) => {
    const position = canonicalPosition(row.position);
    return (
      matchesText(row.name, filters.search) &&
      matchesText(row.name, filters.name) &&
      matchesAny(position, filters.positions) &&
      matchesExactNumber(row.shirtNumber, filters.shirtNumber) &&
      matchesAny(row.status, filters.statuses)
    );
  });
  const active = sort ?? { column: "shirtNumber", direction: "ascending" as const };
  return sortRows(filtered, active, rosterSortValue, (a, b) => a.name.localeCompare(b.name));
}

export interface FinanceFilters {
  search: string;
  start: string | null;
  end: string | null;
  item: string;
  type: string | null;
  minAmount: number | null;
  notes: string;
}

export interface FinanceRow {
  id: string;
  date: string;
  item: string;
  type: string;
  amount: string | number;
  notes: string;
}

function financeAmount(amount: string | number): number {
  const value = typeof amount === "number" ? amount : Number(amount);
  return Number.isFinite(value) ? value : Number.NaN;
}

function financeSortValue(row: FinanceRow, column: string): SortValue {
  switch (column) {
    case "date":
      return row.date;
    case "item":
      return row.item;
    case "type":
      return row.type === "income" ? "Income" : row.type === "expense" ? "Expense" : row.type;
    case "amount": {
      const amount = financeAmount(row.amount);
      return Number.isFinite(amount) ? amount : null;
    }
    case "notes":
      return row.notes;
    default:
      return null;
  }
}

/** Filters transactions, then sorts. Date descending is the default order. */
export function queryFinanceRows<T extends FinanceRow>(
  rows: readonly T[],
  filters: FinanceFilters,
  sort: ColumnSort | null,
): T[] {
  const filtered = rows.filter((row) => {
    return (
      matchesText(row.item, filters.search) &&
      matchesDateRange(row.date, filters.start, filters.end) &&
      matchesText(row.item, filters.item) &&
      (!filters.type || row.type === filters.type) &&
      matchesAtLeast(financeAmount(row.amount), filters.minAmount) &&
      matchesText(row.notes, filters.notes)
    );
  });
  const active = sort ?? { column: "date", direction: "descending" as const };
  return sortRows(filtered, active, financeSortValue);
}

export interface InventoryFilters {
  search: string;
  name: string;
  types: readonly string[];
  minQuantity: number | null;
  notes: string;
}

export interface InventoryRow {
  id: string;
  item: string;
  type: string;
  quantity: number;
  notes: string;
}

function inventorySortValue(row: InventoryRow, column: string): SortValue {
  switch (column) {
    case "item":
      return row.item;
    case "type":
      return row.type;
    case "quantity":
      return row.quantity;
    case "notes":
      return row.notes;
    default:
      return null;
  }
}

/** Filters inventory. Rows stay in their loaded order until a column sort is chosen. */
export function queryInventoryRows<T extends InventoryRow>(
  rows: readonly T[],
  filters: InventoryFilters,
  sort: ColumnSort | null,
): T[] {
  const filtered = rows.filter((row) => {
    return (
      matchesText(row.item, filters.search) &&
      matchesText(row.item, filters.name) &&
      matchesAny(row.type, filters.types) &&
      matchesAtLeast(row.quantity, filters.minQuantity) &&
      matchesText(row.notes, filters.notes)
    );
  });
  if (!sort) return [...filtered];
  return sortRows(filtered, sort, inventorySortValue);
}
