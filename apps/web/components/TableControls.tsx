"use client";

import {
  inventoryTypes,
  playerPositions,
  playerStatuses,
  playerStatusLabel,
  sliderCeiling,
  transactionTypes,
  type ColumnSort,
  type FinanceFilters,
  type InventoryFilters,
  type InventoryRow,
  type RosterFilters,
} from "@myclub/shared";
import { SlidersHorizontal } from "lucide-react";
import { useCompactLayout } from "@/lib/useCompactLayout";
import {
  Button,
  DateField,
  DateRangePicker,
  Form,
  Input,
  Label,
  Popover,
  RangeCalendar,
  SearchField,
  Slider,
  Table,
  Tag,
  TagGroup,
  TextField,
  Tooltip,
} from "@heroui/react";
import { parseDate, type DateValue } from "@internationalized/date";
import type { Key } from "react";

type SelectionKeys = "all" | Iterable<Key>;

function selectedIds(selection: SelectionKeys): string[] {
  if (selection === "all") return [];
  return Array.from(selection, (key) => String(key));
}

function selectedId(selection: SelectionKeys): string | null {
  return selectedIds(selection)[0] ?? null;
}

export function onTableSort(
  descriptor: { column?: Key; direction?: "ascending" | "descending" },
  setSort: (sort: ColumnSort) => void,
) {
  if (descriptor.column == null) return;
  if (descriptor.direction !== "ascending" && descriptor.direction !== "descending") return;
  setSort({ column: String(descriptor.column), direction: descriptor.direction });
}

export function SortableColumn({
  id,
  label,
  isRowHeader = false,
}: {
  id: string;
  label: string;
  isRowHeader?: boolean;
}) {
  return (
    <Table.Column allowsSorting id={id} isRowHeader={isRowHeader}>
      {({ sortDirection }) => (
        <Table.SortableColumnHeader sortDirection={sortDirection}>
          {label}
        </Table.SortableColumnHeader>
      )}
    </Table.Column>
  );
}

export function TableToolbar({
  children,
  search,
  onSearchChange,
  placeholder,
}: {
  children: React.ReactNode;
  search: string;
  onSearchChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <div className="table-toolbar">
      {children}
      <SearchField
        aria-label={placeholder}
        className="table-search"
        value={search}
        variant="primary"
        onChange={onSearchChange}
      >
        <SearchField.Group>
          <SearchField.SearchIcon />
          <SearchField.Input placeholder={placeholder} />
          <SearchField.ClearButton />
        </SearchField.Group>
      </SearchField>
    </div>
  );
}

function FilterButton({ children }: { children: React.ReactNode }) {
  const compact = useCompactLayout();
  const trigger = (
    <Button aria-label="Filter" className="table-filter" isIconOnly={compact} variant="tertiary">
      <SlidersHorizontal size={16} />
      {compact ? null : "Filter"}
    </Button>
  );
  return (
    <Popover>
      {compact ? (
        <Tooltip delay={0}>
          {trigger}
          <Tooltip.Content>Filter</Tooltip.Content>
        </Tooltip>
      ) : (
        trigger
      )}
      <Popover.Content className="table-filter-popover" placement="bottom start">
        <Popover.Dialog>
          <Popover.Heading>Filter</Popover.Heading>
          {children}
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}

export function RosterFilterButton({
  filters,
  onChange,
}: {
  filters: RosterFilters;
  onChange: (filters: RosterFilters) => void;
}) {
  return (
    <FilterButton>
      <Form
        className="filter-form"
        onSubmit={(event) => {
          event.preventDefault();
        }}
      >
        <TextField
          name="name"
          value={filters.name}
          onChange={(name) => onChange({ ...filters, name })}
        >
          <Label>Name</Label>
          <Input />
        </TextField>
        <TagGroup
          selectedKeys={filters.positions}
          selectionMode="multiple"
          onSelectionChange={(keys) => onChange({ ...filters, positions: selectedIds(keys) })}
        >
          <Label>Position</Label>
          <TagGroup.List>
            {playerPositions.map((position) => (
              <Tag key={position} id={position}>
                {position}
              </Tag>
            ))}
          </TagGroup.List>
        </TagGroup>
        <TextField
          name="shirtNumber"
          value={filters.shirtNumber}
          onChange={(shirtNumber) => onChange({ ...filters, shirtNumber })}
        >
          <Label>Shirt Number</Label>
          <Input inputMode="numeric" type="number" />
        </TextField>
        <TagGroup
          selectedKeys={filters.statuses}
          selectionMode="multiple"
          onSelectionChange={(keys) => onChange({ ...filters, statuses: selectedIds(keys) })}
        >
          <Label>Status</Label>
          <TagGroup.List>
            {playerStatuses.map((status) => (
              <Tag key={status} id={status}>
                {playerStatusLabel(status)}
              </Tag>
            ))}
          </TagGroup.List>
        </TagGroup>
      </Form>
    </FilterButton>
  );
}

function dateRangeValue(start: string | null, end: string | null): { start: DateValue; end: DateValue } | null {
  if (!start || !end || !/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) return null;
  return { start: parseDate(start), end: parseDate(end) };
}

function sliderNumber(value: number | number[]): number {
  return Array.isArray(value) ? (value[0] ?? 0) : value;
}

export function FinanceFilterButton({
  filters,
  amounts,
  onChange,
}: {
  filters: FinanceFilters;
  amounts: readonly number[];
  onChange: (filters: FinanceFilters) => void;
}) {
  const maxAmount = sliderCeiling(amounts, 10, 100);
  const amount = Math.min(filters.minAmount ?? 0, maxAmount);
  return (
    <FilterButton>
      <Form
        className="filter-form"
        onSubmit={(event) => {
          event.preventDefault();
        }}
      >
        <DateRangePicker
          className="table-date-range"
          endName="endDate"
          startName="startDate"
          value={dateRangeValue(filters.start, filters.end)}
          onChange={(value) =>
            onChange({
              ...filters,
              start: value?.start.toString() ?? null,
              end: value?.end.toString() ?? null,
            })
          }
        >
          <Label>Date</Label>
          <DateField.Group fullWidth>
            <DateField.Input slot="start">
              {(segment) => <DateField.Segment segment={segment} />}
            </DateField.Input>
            <DateRangePicker.RangeSeparator />
            <DateField.Input slot="end">
              {(segment) => <DateField.Segment segment={segment} />}
            </DateField.Input>
            <DateField.Suffix>
              <DateRangePicker.Trigger>
                <DateRangePicker.TriggerIndicator />
              </DateRangePicker.Trigger>
            </DateField.Suffix>
          </DateField.Group>
          <DateRangePicker.Popover>
            <RangeCalendar aria-label="Transaction dates">
              <RangeCalendar.Header>
                <RangeCalendar.YearPickerTrigger>
                  <RangeCalendar.YearPickerTriggerHeading />
                  <RangeCalendar.YearPickerTriggerIndicator />
                </RangeCalendar.YearPickerTrigger>
                <RangeCalendar.NavButton slot="previous" />
                <RangeCalendar.NavButton slot="next" />
              </RangeCalendar.Header>
              <RangeCalendar.Grid>
                <RangeCalendar.GridHeader>
                  {(day) => <RangeCalendar.HeaderCell>{day}</RangeCalendar.HeaderCell>}
                </RangeCalendar.GridHeader>
                <RangeCalendar.GridBody>{(date) => <RangeCalendar.Cell date={date} />}</RangeCalendar.GridBody>
              </RangeCalendar.Grid>
              <RangeCalendar.YearPickerGrid>
                <RangeCalendar.YearPickerGridBody>
                  {({ year }) => <RangeCalendar.YearPickerCell year={year} />}
                </RangeCalendar.YearPickerGridBody>
              </RangeCalendar.YearPickerGrid>
            </RangeCalendar>
          </DateRangePicker.Popover>
        </DateRangePicker>
        <TextField name="item" value={filters.item} onChange={(item) => onChange({ ...filters, item })}>
          <Label>Item</Label>
          <Input />
        </TextField>
        <TagGroup
          selectedKeys={filters.type ? [filters.type] : []}
          selectionMode="single"
          onSelectionChange={(keys) => onChange({ ...filters, type: selectedId(keys) })}
        >
          <Label>Type</Label>
          <TagGroup.List>
            {transactionTypes.map((type) => (
              <Tag key={type} id={type}>
                {type === "income" ? "Income" : "Expense"}
              </Tag>
            ))}
          </TagGroup.List>
        </TagGroup>
        <Slider
          aria-label="Amount"
          className="filter-slider"
          formatOptions={{ style: "currency", currency: "USD", maximumFractionDigits: 0 }}
          maxValue={maxAmount}
          minValue={0}
          step={10}
          value={amount}
          onChange={(value) => {
            const next = sliderNumber(value);
            onChange({ ...filters, minAmount: next > 0 ? next : null });
          }}
        >
          <Label>Amount</Label>
          <Slider.Output />
          <Slider.Track>
            <Slider.Fill />
            <Slider.Thumb />
          </Slider.Track>
        </Slider>
        <TextField name="notes" value={filters.notes} onChange={(notes) => onChange({ ...filters, notes })}>
          <Label>Notes</Label>
          <Input />
        </TextField>
      </Form>
    </FilterButton>
  );
}

export function InventoryFilterButton({
  filters,
  rows,
  onChange,
}: {
  filters: InventoryFilters;
  rows: readonly InventoryRow[];
  onChange: (filters: InventoryFilters) => void;
}) {
  const maxQuantity = sliderCeiling(
    rows.map((row) => row.quantity),
    1,
    10,
  );
  const quantity = Math.min(filters.minQuantity ?? 0, maxQuantity);
  return (
    <FilterButton>
      <Form
        className="filter-form"
        onSubmit={(event) => {
          event.preventDefault();
        }}
      >
        <TextField name="name" value={filters.name} onChange={(name) => onChange({ ...filters, name })}>
          <Label>Name</Label>
          <Input />
        </TextField>
        <TagGroup
          selectedKeys={filters.types}
          selectionMode="multiple"
          onSelectionChange={(keys) => onChange({ ...filters, types: selectedIds(keys) })}
        >
          <Label>Type</Label>
          <TagGroup.List>
            {inventoryTypes.map((type) => (
              <Tag key={type} id={type}>
                {type}
              </Tag>
            ))}
          </TagGroup.List>
        </TagGroup>
        <Slider
          aria-label="Quantity"
          className="filter-slider"
          maxValue={maxQuantity}
          minValue={0}
          step={1}
          value={quantity}
          onChange={(value) => {
            const next = sliderNumber(value);
            onChange({ ...filters, minQuantity: next > 0 ? next : null });
          }}
        >
          <Label>Quantity</Label>
          <Slider.Output />
          <Slider.Track>
            <Slider.Fill />
            <Slider.Thumb />
          </Slider.Track>
        </Slider>
        <TextField name="notes" value={filters.notes} onChange={(notes) => onChange({ ...filters, notes })}>
          <Label>Notes</Label>
          <Input />
        </TextField>
      </Form>
    </FilterButton>
  );
}
