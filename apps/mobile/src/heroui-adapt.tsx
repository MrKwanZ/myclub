import { localISODate, monthTitle, shiftMonth } from "@myclub/shared";
import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react-native";
import { useMemo, useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Button as HeroButton, CloseButton, Description, Dialog, FieldError, Input, Label, Separator } from "heroui-native";
import { useTheme } from "./theme";

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Sunday-first month, matching the web HeroUI Calendar (`firstDayOfWeek="sun"`). */
function sundayMonthGrid(year: number, monthIndex: number) {
  const leading = new Date(year, monthIndex, 1).getDay();
  const count = new Date(year, monthIndex + 1, 0).getDate();
  const cells: Array<string | null> = [];
  for (let i = 0; i < leading; i += 1) cells.push(null);
  for (let day = 1; day <= count; day += 1) {
    cells.push(`${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function DataTable({
  label,
  columns,
  rows,
  empty = "Nothing to show.",
}: {
  label: string;
  columns: Array<{ key: string; label: string; width: number }>;
  rows: Array<{ key: string; onPress?: () => void; cells: ReactNode[] }>;
  empty?: string;
}) {
  const { colors } = useTheme();
  const minWidth = columns.reduce((sum, column) => sum + column.width, 0);

  return (
    <ScrollView
      horizontal
      accessibilityLabel={label}
      style={[styles.tableScroll, { borderColor: colors.hairline, backgroundColor: colors.card }]}
      contentContainerStyle={styles.tableContent}
    >
      <View style={{ minWidth: Math.max(minWidth, 320), flexGrow: 1 }}>
        <View style={[styles.tableRow, { backgroundColor: colors.canvasSoft, borderBottomColor: colors.hairline }]}>
          {columns.map((column) => (
            <Text
              key={column.key}
              style={[styles.tableHead, { color: colors.inkMuted, width: column.width, minWidth: column.width }]}
            >
              {column.label}
            </Text>
          ))}
        </View>
        {rows.length === 0 ? (
          <View style={[styles.tableRow, { borderBottomColor: colors.hairline }]}>
            <Text style={[styles.tableCellText, { color: colors.inkMuted }]}>{empty}</Text>
          </View>
        ) : (
          rows.map((row) => {
            const cells = (
              <>
                {columns.map((column, index) => (
                  <View
                    key={column.key}
                    style={{
                      width: column.width,
                      minWidth: column.width,
                      maxWidth: column.width,
                      overflow: "hidden",
                      paddingVertical: 12,
                      paddingHorizontal: 16,
                    }}
                  >
                    {renderCell(row.cells[index], colors.ink)}
                  </View>
                ))}
              </>
            );
            if (!row.onPress) {
              return (
                <View key={row.key} style={[styles.tableRow, { borderBottomColor: colors.hairline }]}>
                  {cells}
                </View>
              );
            }
            return (
              <Pressable
                key={row.key}
                accessibilityRole="button"
                onPress={row.onPress}
                style={[styles.tableRow, { borderBottomColor: colors.hairline }]}
              >
                {cells}
              </Pressable>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}

function renderCell(cell: ReactNode, color: string) {
  if (typeof cell === "string" || typeof cell === "number") {
    return <Text style={[styles.tableCellText, { color }]}>{cell}</Text>;
  }
  return cell;
}

export function MonthCalendar({
  year,
  monthIndex,
  selected,
  marked,
  rangeStart,
  rangeEnd,
  onSelect,
  onMonthChange,
  accessibilityLabel = "Calendar",
}: {
  year: number;
  monthIndex: number;
  selected?: string | null;
  marked?: readonly string[];
  rangeStart?: string | null;
  rangeEnd?: string | null;
  onSelect: (iso: string) => void;
  onMonthChange: (next: { year: number; monthIndex: number }) => void;
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  const [yearOpen, setYearOpen] = useState(false);
  const today = localISODate();
  const markedSet = useMemo(() => new Set(marked ?? []), [marked]);
  const cells = sundayMonthGrid(year, monthIndex);
  const weeks: Array<Array<string | null>> = [];
  for (let index = 0; index < cells.length; index += 7) weeks.push(cells.slice(index, index + 7));
  const years = Array.from({ length: 12 }, (_, index) => year - 6 + index);
  const rangeFrom = rangeStart && rangeEnd ? (rangeStart < rangeEnd ? rangeStart : rangeEnd) : null;
  const rangeTo = rangeStart && rangeEnd ? (rangeStart < rangeEnd ? rangeEnd : rangeStart) : null;

  return (
    <View accessibilityLabel={accessibilityLabel} style={styles.calendar}>
      <View style={styles.calendarHeader}>
        <Pressable accessibilityRole="button" onPress={() => setYearOpen((open) => !open)} style={styles.calendarHeading}>
          <Text style={[styles.calendarTitle, { color: colors.ink }]}>{monthTitle(year, monthIndex)}</Text>
        </Pressable>
        <View style={styles.calendarNav}>
          <HeroButton
            accessibilityLabel="Previous month"
            isIconOnly
            size="sm"
            variant="outline"
            onPress={() => onMonthChange(shiftMonth(year, monthIndex, -1))}
          >
            <ChevronLeft size={16} color={colors.ink} />
          </HeroButton>
          <HeroButton
            accessibilityLabel="Next month"
            isIconOnly
            size="sm"
            variant="outline"
            onPress={() => onMonthChange(shiftMonth(year, monthIndex, 1))}
          >
            <ChevronRight size={16} color={colors.ink} />
          </HeroButton>
        </View>
      </View>

      {yearOpen ? (
        <View style={styles.yearGrid}>
          {years.map((item) => {
            const active = item === year;
            return (
              <Pressable
                key={item}
                accessibilityRole="button"
                onPress={() => {
                  onMonthChange({ year: item, monthIndex });
                  setYearOpen(false);
                }}
                style={[styles.yearCell, { backgroundColor: active ? colors.primary : colors.canvasSoft }]}
              >
                <Text style={{ color: active ? colors.onPrimary : colors.ink, fontWeight: "600" }}>{item}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <>
          <View style={styles.weekRow}>
            {weekdays.map((day) => (
              <Text key={day} style={[styles.weekday, { color: colors.inkMuted }]}>
                {day}
              </Text>
            ))}
          </View>
          {weeks.map((week, weekIndex) => (
            <View key={weekIndex} style={styles.weekRow}>
              {week.map((iso, dayIndex) => {
                if (!iso) return <View key={`empty-${weekIndex}-${dayIndex}`} style={styles.dayCell} />;
                const active = iso === selected || iso === rangeStart || iso === rangeEnd;
                const inRange = Boolean(rangeFrom && rangeTo && iso >= rangeFrom && iso <= rangeTo);
                const hasEvents = markedSet.has(iso);
                return (
                  <Pressable
                    key={iso}
                    accessibilityRole="button"
                    accessibilityLabel={iso}
                    onPress={() => onSelect(iso)}
                    style={styles.dayCell}
                  >
                    <View
                      style={[
                        styles.dayFace,
                        inRange ? { backgroundColor: colors.primarySoft } : null,
                        active ? { backgroundColor: colors.primary } : null,
                      ]}
                    >
                      <Text
                        style={{
                          color: active ? colors.onPrimary : iso === today ? colors.primary : colors.ink,
                          fontWeight: iso === today || active ? "700" : "500",
                          fontSize: 14,
                        }}
                      >
                        {Number(iso.slice(-2))}
                      </Text>
                    </View>
                    {hasEvents ? <View style={[styles.eventDot, { backgroundColor: active ? colors.onPrimary : colors.primary }]} /> : <View style={styles.eventDot} />}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </>
      )}
    </View>
  );
}

export function DatePickerField({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: string;
  onChange: (iso: string) => void;
  error?: string | null;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : localISODate();
  const [yearText, monthText] = parsed.split("-");
  const [cursor, setCursor] = useState({ year: Number(yearText), monthIndex: Number(monthText) - 1 });

  function openPicker() {
    const next = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : localISODate();
    const [y, m] = next.split("-").map(Number);
    setCursor({ year: y, monthIndex: m - 1 });
    setOpen(true);
  }

  return (
    <View style={styles.field}>
      <Label>{label}</Label>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={openPicker}
        style={[styles.fieldTrigger, { borderColor: colors.field, backgroundColor: colors.canvas }]}
      >
        <Text style={{ color: value ? colors.ink : colors.inkFaint, fontSize: 15 }}>{value || "Select a date"}</Text>
      </Pressable>
      {error ? <FieldError>{error}</FieldError> : null}
      <Dialog isOpen={open} onOpenChange={(next) => { if (!next) setOpen(false); }}>
        <Dialog.Portal>
          <Dialog.Overlay />
          <Dialog.Content style={styles.pickerDialog}>
            <View style={styles.pickerHeader}>
              <Dialog.Title style={{ flex: 1 }}>{label}</Dialog.Title>
              <CloseButton accessibilityLabel="Close" onPress={() => setOpen(false)} />
            </View>
            <Separator />
            <MonthCalendar
              year={cursor.year}
              monthIndex={cursor.monthIndex}
              selected={value}
              onSelect={(iso) => {
                onChange(iso);
                setOpen(false);
              }}
              onMonthChange={setCursor}
            />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog>
    </View>
  );
}

export function DateRangeField({
  label,
  start,
  end,
  onChange,
}: {
  label: string;
  start: string;
  end: string;
  onChange: (next: { start: string; end: string }) => void;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [draftStart, setDraftStart] = useState(start);
  const [draftEnd, setDraftEnd] = useState(end);
  const anchor = /^\d{4}-\d{2}-\d{2}$/.test(draftStart) ? draftStart : localISODate();
  const [yearText, monthText] = anchor.split("-");
  const [cursor, setCursor] = useState({ year: Number(yearText), monthIndex: Number(monthText) - 1 });

  function openPicker() {
    setDraftStart(start);
    setDraftEnd(end);
    const next = /^\d{4}-\d{2}-\d{2}$/.test(start) ? start : localISODate();
    const [y, m] = next.split("-").map(Number);
    setCursor({ year: y, monthIndex: m - 1 });
    setOpen(true);
  }

  function pick(iso: string) {
    if (!draftStart || (draftStart && draftEnd)) {
      setDraftStart(iso);
      setDraftEnd("");
      return;
    }
    const next = iso < draftStart ? { start: iso, end: draftStart } : { start: draftStart, end: iso };
    setDraftStart(next.start);
    setDraftEnd(next.end);
    onChange(next);
    setOpen(false);
  }

  const summary = start && end ? `${start} – ${end}` : start || "Select a date range";

  return (
    <View style={styles.field}>
      <Label>{label}</Label>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={openPicker}
        style={[styles.fieldTrigger, { borderColor: colors.field, backgroundColor: colors.canvas }]}
      >
        <Text style={{ color: start ? colors.ink : colors.inkFaint, fontSize: 15 }}>{summary}</Text>
      </Pressable>
      <Dialog isOpen={open} onOpenChange={(next) => { if (!next) setOpen(false); }}>
        <Dialog.Portal>
          <Dialog.Overlay />
          <Dialog.Content style={styles.pickerDialog}>
            <View style={styles.pickerHeader}>
              <Dialog.Title style={{ flex: 1 }}>{label}</Dialog.Title>
              <CloseButton accessibilityLabel="Close" onPress={() => setOpen(false)} />
            </View>
            <Separator />
            <Description>Choose the start date, then the end date.</Description>
            <MonthCalendar
              year={cursor.year}
              monthIndex={cursor.monthIndex}
              rangeStart={draftStart}
              rangeEnd={draftEnd}
              onSelect={pick}
              onMonthChange={setCursor}
            />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog>
    </View>
  );
}

export function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  decimal,
  hint,
  steppers = true,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  min?: number;
  max?: number;
  step?: number;
  decimal?: boolean;
  hint?: string;
  steppers?: boolean;
}) {
  const { colors } = useTheme();

  function nudge(direction: number) {
    const current = value.trim() === "" ? (min ?? 0) : Number(value);
    if (!Number.isFinite(current)) return;
    let next = current + direction * step;
    if (min != null) next = Math.max(min, next);
    if (max != null) next = Math.min(max, next);
    onChange(decimal ? String(Math.round(next * 100) / 100) : String(Math.round(next)));
  }

  return (
    <View style={styles.field}>
      <Label>{label}</Label>
      <View style={steppers ? styles.numberRow : undefined}>
        {steppers ? (
          <HeroButton accessibilityLabel={`Decrease ${label}`} isIconOnly size="sm" variant="outline" onPress={() => nudge(-1)}>
            <Minus size={16} color={colors.ink} />
          </HeroButton>
        ) : null}
        <View style={steppers ? styles.numberInput : undefined}>
          <Input
            accessibilityLabel={label}
            keyboardType={decimal ? "decimal-pad" : "number-pad"}
            value={value}
            onChangeText={(text) => {
              if (decimal ? /^\d*\.?\d*$/.test(text) : /^\d*$/.test(text)) onChange(text);
            }}
          />
        </View>
        {steppers ? (
          <HeroButton accessibilityLabel={`Increase ${label}`} isIconOnly size="sm" variant="outline" onPress={() => nudge(1)}>
            <Plus size={16} color={colors.ink} />
          </HeroButton>
        ) : null}
      </View>
      {hint ? <Description>{hint}</Description> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tableScroll: { borderWidth: 1, borderRadius: 16, maxWidth: "100%" },
  tableContent: { flexGrow: 1 },
  tableRow: { flexDirection: "row", alignItems: "center", borderBottomWidth: 1 },
  tableHead: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.4,
    textTransform: "uppercase",
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  tableCellText: { fontSize: 15 },
  calendar: { width: "100%", maxWidth: 420, alignSelf: "center", gap: 8 },
  calendarHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  calendarHeading: { flex: 1 },
  calendarTitle: { fontSize: 18, fontWeight: "700" },
  calendarNav: { flexDirection: "row", gap: 8 },
  weekRow: { flexDirection: "row" },
  weekday: { flex: 1, textAlign: "center", fontSize: 12, fontWeight: "600" },
  dayCell: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", gap: 2 },
  dayFace: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  eventDot: { width: 4, height: 4, borderRadius: 2 },
  yearGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  yearCell: { width: "30%", minWidth: 88, borderRadius: 12, minHeight: 44, alignItems: "center", justifyContent: "center" },
  field: { gap: 6 },
  fieldTrigger: { borderWidth: 1, borderRadius: 12, minHeight: 44, justifyContent: "center", paddingHorizontal: 12 },
  pickerDialog: { width: "100%", maxWidth: 420, borderRadius: 16, padding: 16, gap: 12 },
  pickerHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  numberRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  numberInput: { flex: 1, minWidth: 0 },
});
