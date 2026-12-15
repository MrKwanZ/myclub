"use client";

import { ChoiceMenu } from "@/components/ChoiceMenu";
import { ResponsiveModalContainer } from "@/components/ResponsiveModal";
import { ImportCreateAction } from "@/components/ImportCreateAction";
import { ShowLineupButton } from "@/components/LineupPreviewModal";
import { NotificationCentre } from "@/components/NotificationCentre";
import { CalendarSkeleton } from "@/components/PageSkeletons";
import { api } from "@/lib/api";
import { initialDay } from "@/lib/calendarDay";
import {
  validateDateInput,
  validateIntInput,
  validateTimeInput,
  validateWithSchema,
} from "@/lib/fieldValidation";
import { notifyDanger, notifyEventCreated, notifySaved } from "@/lib/notify";
import { useSession } from "@/lib/session";
import {
  eventPatchSchema,
  eventTypeLabel,
  eventTypes,
  eventWriteSchema,
  formatEventCardDate,
  formatLongDate,
  localISODate,
  managesClub,
  scoreResultClass,
  type ClubEvent,
  type EventType,
} from "@myclub/shared";
import { CalendarPlus, Clock, Pencil, Trash2 } from "lucide-react";
import {
  Button,
  Calendar,
  Chip,
  DateField,
  DatePicker,
  FieldError,
  Form,
  Input,
  Label,
  Modal,
  TextArea,
  TextField,
  TimeField,
} from "@heroui/react";
import {
  getLocalTimeZone,
  parseDate,
  parseTime,
  today,
  type CalendarDate,
  type DateValue,
  type Time,
} from "@internationalized/date";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";

const typeOptions = eventTypes.map((type) => ({ id: type, label: eventTypeLabel(type) }));

/**
 * The focused day can sit in either visible month, so load from the month before it to cover both grids
 * and enough of the future for "Next Activity".
 */
function loadWindow(focused: CalendarDate) {
  const start = focused.subtract({ months: 1 }).set({ day: 1 });
  const end = start.add({ months: 8 }).subtract({ days: 1 });
  return { from: start.toString(), to: end.toString() };
}

export default function CalendarPage() {
  return (
    <Suspense fallback={<CalendarSkeleton />}>
      <ManagerCalendar />
    </Suspense>
  );
}

function ManagerCalendar() {
  const session = useSession();
  const requestedDate = useSearchParams().get("date");
  const [ready, setReady] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [focused, setFocused] = useState<CalendarDate | null>(null);
  const [selected, setSelected] = useState("");
  const [events, setEvents] = useState<ClubEvent[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [eventOpen, setEventOpen] = useState(false);

  useEffect(() => {
    const day = initialDay(requestedDate);
    setFocused(day);
    setSelected(day.toString());
    setReady(true);
  }, [requestedDate]);

  const rangeKey = focused ? `${focused.year}-${focused.month}` : "";

  useEffect(() => {
    if (!ready || !focused || session.status !== "in" || !session.token || !session.clubId || !managesClub(session.role)) {
      return;
    }
    const token = session.token;
    const clubId = session.clubId;
    const { from, to } = loadWindow(focused);
    let cancelled = false;
    api
      .events(token, clubId, { from, to })
      .then((result) => {
        if (!cancelled) {
          setEvents(result.events);
          setHasLoaded(true);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load the calendar.");
          setHasLoaded(true);
        }
      });
    return () => {
      cancelled = true;
    };
    // Refetch when the visible month changes, not when focus moves within the month.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, rangeKey, session.status, session.token, session.clubId, session.role]);

  async function reload() {
    if (!session.token || !session.clubId || !focused) return;
    const { from, to } = loadWindow(focused);
    const result = await api.events(session.token, session.clubId, { from, to });
    setEvents(result.events);
  }

  const byDate = useMemo(() => {
    const map = new Map<string, ClubEvent[]>();
    for (const event of events) {
      const list = map.get(event.date) ?? [];
      list.push(event);
      map.set(event.date, list);
    }
    for (const list of map.values()) list.sort((a, b) => a.startTime.localeCompare(b.startTime));
    return map;
  }, [events]);

  function goToNextActivity() {
    const upcoming = [...events].sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
    const next = upcoming.find((event) => event.date > selected);
    if (!next) return;
    setSelected(next.date);
    setFocused(parseDate(next.date));
    setNotice(null);
    setError(null);
  }

  const dayEvents = (byDate.get(selected) ?? []).slice();

  if (!ready || !focused || !hasLoaded) {
    return (
      <>
        <div className="page-heading">
          <div className="page-title">
            <h1>Incoming Events</h1>
          </div>
          <div className="page-actions">
            <NotificationCentre />
            <ImportCreateAction kind="events" icon={CalendarPlus} isDisabled label="New Event" />
          </div>
        </div>
        <CalendarSkeleton />
      </>
    );
  }

  const selectedDate = parseDate(selected);

  function renderCell(date: DateValue) {
    const hasEvents = (byDate.get(date.toString()) ?? []).length > 0;
    return (
      <Calendar.Cell date={date as CalendarDate} data-testid={`calendar-cell-${date.toString()}`}>
        {({ formattedDate }) => (
          <>
            {formattedDate}
            {hasEvents ? <Calendar.CellIndicator /> : null}
          </>
        )}
      </Calendar.Cell>
    );
  }

  return (
    <>
      <div className="page-heading">
        <div className="page-title">
          <h1>Incoming Events</h1>
        </div>
        <div className="page-actions">
          <NotificationCentre />
          <ImportCreateAction
            kind="events"
            icon={CalendarPlus}
            label="New Event"
            onCreate={() => setEventOpen(true)}
            onImported={reload}
          />
        </div>
      </div>
      <div className="calendar-layout">
        <div className="calendar-column">
          <Calendar
            aria-label="Club calendar"
            className="club-calendar"
            firstDayOfWeek="sun"
            focusedValue={focused}
            value={selectedDate}
            visibleDuration={{ months: 1 }}
            onChange={(value) => {
              if (value && !Array.isArray(value)) setSelected(value.toString());
            }}
            onFocusChange={(value) => {
              if (value) setFocused(parseDate(value.toString().slice(0, 10)));
            }}
          >
            <Calendar.Header>
              <Calendar.YearPickerTrigger>
                <Calendar.YearPickerTriggerHeading />
                <Calendar.YearPickerTriggerIndicator />
              </Calendar.YearPickerTrigger>
              <Calendar.NavButton slot="previous" />
              <Calendar.NavButton slot="next" />
            </Calendar.Header>
            <Calendar.Grid>
              <Calendar.GridHeader>{(day) => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}</Calendar.GridHeader>
              <Calendar.GridBody>{(date) => renderCell(date)}</Calendar.GridBody>
            </Calendar.Grid>
            <Calendar.YearPickerGrid>
              <Calendar.YearPickerGridBody>{({ year }) => <Calendar.YearPickerCell year={year} />}</Calendar.YearPickerGridBody>
            </Calendar.YearPickerGrid>
          </Calendar>
          <div className="calendar-actions">
            <Button variant="secondary" onPress={goToNextActivity}>
              Next Activity
            </Button>
          </div>
        </div>
        <section className="stack calendar-details">
          <h2>{formatLongDate(selected)}</h2>
          {dayEvents.length === 0 ? <p className="muted">Nothing on this day yet.</p> : null}
          {dayEvents.map((event) => (
            <DayEvent
              key={event.id}
              event={event}
              onSaved={async () => {
                setNotice("Saved.");
                notifySaved();
                await reload();
              }}
              onError={(message) => {
                setError(message);
                notifyDanger(message);
              }}
            />
          ))}
        </section>
      </div>
      <Modal.Backdrop isOpen={eventOpen} onOpenChange={setEventOpen}>
        <ResponsiveModalContainer>
          <Modal.Dialog className="modal-form">
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>Add Event</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <CreateEvent
                date={selected}
                onCreated={async (iso) => {
                  setNotice("Added to the calendar.");
                  notifyEventCreated();
                  setError(null);
                  setSelected(iso);
                  setFocused(parseDate(iso));
                  setEventOpen(false);
                  await reload();
                }}
                onError={(message) => {
                  setError(message);
                  notifyDanger(message);
                }}
              />
            </Modal.Body>
          </Modal.Dialog>
        </ResponsiveModalContainer>
      </Modal.Backdrop>
    </>
  );
}

function timeValue(value: string): Time | null {
  return /^\d{2}:\d{2}$/.test(value) ? parseTime(value) : null;
}

function CreateEvent({
  date,
  onCreated,
  onError,
}: {
  date: string;
  onCreated: (iso: string) => Promise<void>;
  onError: (message: string) => void;
}) {
  const session = useSession();
  const [name, setName] = useState("");
  const [type, setType] = useState<EventType>("training");
  const [eventDate, setEventDate] = useState(date);
  const [startTime, setStartTime] = useState("19:00");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [opponent, setOpponent] = useState("");
  const [scoreFor, setScoreFor] = useState("");
  const [scoreAgainst, setScoreAgainst] = useState("");
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<"name" | "date" | "startTime" | "location" | "opponent" | "scoreFor" | "scoreAgainst" | "notes", string>>
  >({});
  const [pending, setPending] = useState(false);

  useEffect(() => {
    setEventDate(date);
  }, [date]);

  useEffect(() => {
    if (eventDate > localISODate()) {
      setScoreFor("");
      setScoreAgainst("");
      setFieldErrors((current) => {
        if (!current.scoreFor && !current.scoreAgainst) return current;
        const next = { ...current };
        delete next.scoreFor;
        delete next.scoreAgainst;
        return next;
      });
    }
  }, [eventDate]);

  type AddFieldKey = "name" | "date" | "startTime" | "location" | "opponent" | "scoreFor" | "scoreAgainst" | "notes";

  function validateAddField(
    field: AddFieldKey,
    overrides?: Partial<{
      name: string;
      type: EventType;
      eventDate: string;
      startTime: string;
      location: string;
      opponent: string;
      scoreFor: string;
      scoreAgainst: string;
      notes: string;
    }>,
  ): string | null {
    const nextName = overrides?.name ?? name;
    const nextType = overrides?.type ?? type;
    const nextDate = overrides?.eventDate ?? eventDate;
    const nextTime = overrides?.startTime ?? startTime;
    const nextLocation = overrides?.location ?? location;
    const nextOpponent = overrides?.opponent ?? opponent;
    const nextScoreFor = overrides?.scoreFor ?? scoreFor;
    const nextScoreAgainst = overrides?.scoreAgainst ?? scoreAgainst;
    const nextNotes = overrides?.notes ?? notes;
    const scoresClosed = nextType === "match" && nextDate > localISODate();

    switch (field) {
      case "name":
        return validateWithSchema(eventWriteSchema.shape.name, nextName);
      case "date":
        return validateDateInput(nextDate, true, "Date is required.");
      case "startTime":
        return validateTimeInput(nextTime, true, "Time is required.");
      case "location":
        return validateWithSchema(eventWriteSchema.shape.location, nextLocation);
      case "opponent":
        if (nextType === "match" && !nextOpponent.trim()) return "Opponent is required.";
        if (nextType !== "match" && nextType !== "friendly") return null;
        return nextOpponent.trim().length > 120 ? "Opponent is too long." : null;
      case "scoreFor":
        if (nextType !== "match" || scoresClosed) return null;
        return validateIntInput(nextScoreFor, {
          min: 0,
          max: 99,
          rangeMessage: "Score must be from 0 to 99.",
          intMessage: "Score must be a whole number.",
        });
      case "scoreAgainst":
        if (nextType !== "match" || scoresClosed) return null;
        return validateIntInput(nextScoreAgainst, {
          min: 0,
          max: 99,
          rangeMessage: "Score must be from 0 to 99.",
          intMessage: "Score must be a whole number.",
        });
      case "notes":
        return validateWithSchema(eventWriteSchema.shape.notes, nextNotes);
    }
  }

  function updateAddFieldError(field: AddFieldKey, message: string | null) {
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

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!session.token || !session.clubId) return;
    const nextErrors: Partial<Record<AddFieldKey, string>> = {};
    const keys: AddFieldKey[] = [
      "name",
      "date",
      "startTime",
      "location",
      "opponent",
      "scoreFor",
      "scoreAgainst",
      "notes",
    ];
    for (const key of keys) {
      const msg = validateAddField(key);
      if (msg) nextErrors[key] = msg;
    }
    const scoresClosed = type === "match" && eventDate > localISODate();
    if (type === "match" && !scoresClosed && (scoreFor.trim() === "") !== (scoreAgainst.trim() === "")) {
      if (scoreFor.trim() === "" && !nextErrors.scoreFor) nextErrors.scoreFor = "Enter both scores.";
      if (scoreAgainst.trim() === "" && !nextErrors.scoreAgainst) nextErrors.scoreAgainst = "Enter both scores.";
    }
    setFieldErrors(nextErrors);
    if (!name.trim()) {
      onError("Event name is required.");
      return;
    }
    if (!eventDate.trim()) {
      onError("Date is required.");
      return;
    }
    if (!startTime.trim()) {
      onError("Time is required.");
      return;
    }
    if (!location.trim()) {
      onError("Location is required.");
      return;
    }
    if (type === "match" && !opponent.trim()) {
      onError("Opponent is required.");
      return;
    }
    if (type === "match" && !scoresClosed && (scoreFor.trim() === "") !== (scoreAgainst.trim() === "")) {
      onError("Enter both scores.");
      return;
    }
    const parsed = eventWriteSchema.safeParse({
      name,
      type,
      date: eventDate,
      startTime: startTime.slice(0, 5),
      location,
      notes,
      opponent: type === "match" || type === "friendly" ? opponent : null,
      scoreFor: type === "match" && !scoresClosed && scoreFor.trim() !== "" ? Number(scoreFor) : null,
      scoreAgainst: type === "match" && !scoresClosed && scoreAgainst.trim() !== "" ? Number(scoreAgainst) : null,
    });
    if (!parsed.success) {
      onError(parsed.error.issues[0]?.message ?? "Check the session.");
      return;
    }
    setPending(true);
    try {
      await api.createEvent(session.token, session.clubId, parsed.data);
      setName("");
      setLocation("");
      setNotes("");
      setOpponent("");
      setScoreFor("");
      setScoreAgainst("");
      setFieldErrors({});
      await onCreated(parsed.data.date);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not add the session.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Form className="form-grid" onSubmit={onSubmit}>
      <TextField
        className="wide"
        name="name"
        isInvalid={Boolean(fieldErrors.name)}
        value={name}
        onChange={(value) => {
          setName(value);
          if (fieldErrors.name) updateAddFieldError("name", validateAddField("name", { name: value }));
        }}
        onBlur={() => updateAddFieldError("name", validateAddField("name"))}
      >
        <Label>Event Name</Label>
        <Input />
        <FieldError>{fieldErrors.name}</FieldError>
      </TextField>
      <div className="field">
        <span>Type</span>
        <ChoiceMenu
          label="Type"
          value={type}
          options={typeOptions}
          onChange={(value) => {
            const nextType = value as EventType;
            setType(nextType);
            setFieldErrors((current) => {
              const next = { ...current };
              if (nextType !== "match" && nextType !== "friendly") delete next.opponent;
              if (nextType !== "match") {
                delete next.scoreFor;
                delete next.scoreAgainst;
              }
              return next;
            });
          }}
        />
      </div>
      <div className="field-pair wide">
        <DatePicker
          className="event-when"
          granularity="day"
          isInvalid={Boolean(fieldErrors.date)}
          name="date"
          value={eventDate ? parseDate(eventDate) : null}
          onChange={(value) => {
            const nextDate = value ? value.toString() : "";
            setEventDate(nextDate);
            if (fieldErrors.date) updateAddFieldError("date", validateAddField("date", { eventDate: nextDate }));
          }}
          onBlur={() => updateAddFieldError("date", validateAddField("date"))}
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
            <Calendar aria-label="Event date">
              <Calendar.Header>
                <Calendar.YearPickerTrigger>
                  <Calendar.YearPickerTriggerHeading />
                  <Calendar.YearPickerTriggerIndicator />
                </Calendar.YearPickerTrigger>
                <Calendar.NavButton slot="previous" />
                <Calendar.NavButton slot="next" />
              </Calendar.Header>
              <Calendar.Grid>
                <Calendar.GridHeader>{(day) => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}</Calendar.GridHeader>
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
        <TimeField
          className="event-when"
          granularity="minute"
          hourCycle={24}
          isInvalid={Boolean(fieldErrors.startTime)}
          name="startTime"
          value={timeValue(startTime)}
          onChange={(value) => {
            const nextTime = value ? value.toString().slice(0, 5) : "";
            setStartTime(nextTime);
            if (fieldErrors.startTime) {
              updateAddFieldError("startTime", validateAddField("startTime", { startTime: nextTime }));
            }
          }}
          onBlur={() => updateAddFieldError("startTime", validateAddField("startTime"))}
        >
          <Label>Time</Label>
          <TimeField.Group fullWidth>
            <TimeField.Input>{(segment) => <TimeField.Segment segment={segment} />}</TimeField.Input>
            <TimeField.Suffix>
              <Clock size={16} />
            </TimeField.Suffix>
          </TimeField.Group>
          <FieldError>{fieldErrors.startTime}</FieldError>
        </TimeField>
      </div>
      <TextField
        className="wide"
        name="location"
        isInvalid={Boolean(fieldErrors.location)}
        value={location}
        onChange={(value) => {
          setLocation(value);
          if (fieldErrors.location) updateAddFieldError("location", validateAddField("location", { location: value }));
        }}
        onBlur={() => updateAddFieldError("location", validateAddField("location"))}
      >
        <Label>Location</Label>
        <Input />
        <FieldError>{fieldErrors.location}</FieldError>
      </TextField>
      {type === "match" || type === "friendly" ? (
        <TextField
          className="wide"
          name="opponent"
          isInvalid={Boolean(fieldErrors.opponent)}
          value={opponent}
          onChange={(value) => {
            setOpponent(value);
            if (fieldErrors.opponent) updateAddFieldError("opponent", validateAddField("opponent", { opponent: value }));
          }}
          onBlur={() => updateAddFieldError("opponent", validateAddField("opponent"))}
        >
          <Label>Opponent</Label>
          <Input />
          <FieldError>{fieldErrors.opponent}</FieldError>
        </TextField>
      ) : null}
      {type === "match" ? (
        <>
          <TextField
            name="scoreFor"
            type="number"
            isInvalid={Boolean(fieldErrors.scoreFor)}
            value={scoreFor}
            isDisabled={eventDate > localISODate()}
            onChange={(value) => {
              setScoreFor(value);
              if (fieldErrors.scoreFor) updateAddFieldError("scoreFor", validateAddField("scoreFor", { scoreFor: value }));
            }}
            onBlur={() => updateAddFieldError("scoreFor", validateAddField("scoreFor"))}
          >
            <Label>Our score</Label>
            <Input min={0} />
            <FieldError>{fieldErrors.scoreFor}</FieldError>
          </TextField>
          <TextField
            name="scoreAgainst"
            type="number"
            isInvalid={Boolean(fieldErrors.scoreAgainst)}
            value={scoreAgainst}
            isDisabled={eventDate > localISODate()}
            onChange={(value) => {
              setScoreAgainst(value);
              if (fieldErrors.scoreAgainst) {
                updateAddFieldError("scoreAgainst", validateAddField("scoreAgainst", { scoreAgainst: value }));
              }
            }}
            onBlur={() => updateAddFieldError("scoreAgainst", validateAddField("scoreAgainst"))}
          >
            <Label>Their score</Label>
            <Input min={0} />
            <FieldError>{fieldErrors.scoreAgainst}</FieldError>
          </TextField>
        </>
      ) : null}
      <TextField
        className="wide"
        name="notes"
        isInvalid={Boolean(fieldErrors.notes)}
        value={notes}
        onChange={(value) => {
          setNotes(value);
          if (fieldErrors.notes) updateAddFieldError("notes", validateAddField("notes", { notes: value }));
        }}
        onBlur={() => updateAddFieldError("notes", validateAddField("notes"))}
      >
        <Label>Notes</Label>
        <TextArea />
        <FieldError>{fieldErrors.notes}</FieldError>
      </TextField>
      <div className="wide">
        <Button type="submit" variant="primary" isDisabled={pending}>
          {pending ? "Adding…" : "Add Event"}
        </Button>
      </div>
    </Form>
  );
}

function DayEvent({
  event,
  onSaved,
  onError,
}: {
  event: ClubEvent;
  onSaved: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const session = useSession();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(event.name);
  const [startTime, setStartTime] = useState(event.startTime);
  const [location, setLocation] = useState(event.location);
  const [notes, setNotes] = useState(event.notes);
  const [opponent, setOpponent] = useState(event.opponent ?? "");
  const [scoreFor, setScoreFor] = useState(event.scoreFor != null ? String(event.scoreFor) : "");
  const [scoreAgainst, setScoreAgainst] = useState(event.scoreAgainst != null ? String(event.scoreAgainst) : "");
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<"name" | "startTime" | "location" | "opponent" | "scoreFor" | "scoreAgainst" | "notes", string>>
  >({});
  const [pending, setPending] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isMatch = event.type === "match";
  const scoresClosed = isMatch && event.date > localISODate();

  useEffect(() => {
    setName(event.name);
    setStartTime(event.startTime);
    setLocation(event.location);
    setNotes(event.notes);
    setOpponent(event.opponent ?? "");
    setScoreFor(event.scoreFor != null ? String(event.scoreFor) : "");
    setScoreAgainst(event.scoreAgainst != null ? String(event.scoreAgainst) : "");
    setFieldErrors({});
  }, [event]);

  type EditFieldKey = "name" | "startTime" | "location" | "opponent" | "scoreFor" | "scoreAgainst" | "notes";

  function validateEditField(
    field: EditFieldKey,
    overrides?: Partial<{
      name: string;
      startTime: string;
      location: string;
      opponent: string;
      scoreFor: string;
      scoreAgainst: string;
      notes: string;
    }>,
  ): string | null {
    const nextName = overrides?.name ?? name;
    const nextTime = overrides?.startTime ?? startTime;
    const nextLocation = overrides?.location ?? location;
    const nextOpponent = overrides?.opponent ?? opponent;
    const nextScoreFor = overrides?.scoreFor ?? scoreFor;
    const nextScoreAgainst = overrides?.scoreAgainst ?? scoreAgainst;
    const nextNotes = overrides?.notes ?? notes;
    const scoreRules = {
      min: 0,
      max: 99,
      rangeMessage: "Score must be from 0 to 99.",
      intMessage: "Score must be a whole number.",
    };

    switch (field) {
      case "name":
        return validateWithSchema(eventWriteSchema.shape.name, nextName);
      case "startTime":
        return validateTimeInput(nextTime, true, "Time is required.");
      case "location":
        return validateWithSchema(eventWriteSchema.shape.location, nextLocation);
      case "opponent":
        if (event.type === "match" && !nextOpponent.trim()) return "Opponent is required.";
        if (event.type !== "match" && event.type !== "friendly") return null;
        return nextOpponent.trim().length > 120 ? "Opponent is too long." : null;
      case "scoreFor":
        if (!isMatch || scoresClosed) return null;
        return validateIntInput(nextScoreFor, scoreRules);
      case "scoreAgainst":
        if (!isMatch || scoresClosed) return null;
        return validateIntInput(nextScoreAgainst, scoreRules);
      case "notes":
        return validateWithSchema(eventWriteSchema.shape.notes, nextNotes);
    }
  }

  function updateEditFieldError(field: EditFieldKey, message: string | null) {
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

  async function onSubmit(formEvent: React.FormEvent) {
    formEvent.preventDefault();
    if (!session.token || !session.clubId) return;
    const nextErrors: Partial<Record<EditFieldKey, string>> = {};
    for (const key of ["name", "startTime", "location", "opponent", "scoreFor", "scoreAgainst", "notes"] as EditFieldKey[]) {
      const msg = validateEditField(key);
      if (msg) nextErrors[key] = msg;
    }
    const scoreMismatch = isMatch && !scoresClosed && (scoreFor.trim() === "") !== (scoreAgainst.trim() === "");
    if (scoreMismatch) {
      if (scoreFor.trim() === "" && !nextErrors.scoreFor) nextErrors.scoreFor = "Enter both scores.";
      if (scoreAgainst.trim() === "" && !nextErrors.scoreAgainst) nextErrors.scoreAgainst = "Enter both scores.";
    }
    setFieldErrors(nextErrors);
    if (!name.trim()) {
      onError("Event name is required.");
      return;
    }
    if (!startTime.trim()) {
      onError("Time is required.");
      return;
    }
    if (!location.trim()) {
      onError("Location is required.");
      return;
    }
    if (event.type === "match" && !opponent.trim()) {
      onError("Opponent is required.");
      return;
    }
    if (scoreMismatch) {
      onError("Enter both scores.");
      return;
    }
    const parsed = eventPatchSchema.safeParse({
      name,
      startTime: startTime.slice(0, 5),
      location,
      notes,
      ...(event.type === "match" || event.type === "friendly" ? { opponent } : {}),
      ...(isMatch && !scoresClosed
        ? {
            scoreFor: scoreFor.trim() !== "" ? Number(scoreFor) : null,
            scoreAgainst: scoreAgainst.trim() !== "" ? Number(scoreAgainst) : null,
          }
        : {}),
    });
    if (!parsed.success) {
      onError(parsed.error.issues[0]?.message ?? "Check the session.");
      return;
    }
    setPending(true);
    try {
      await api.updateEvent(session.token, session.clubId, event.id, parsed.data);
      setOpen(false);
      await onSaved();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not save the session.");
    } finally {
      setPending(false);
    }
  }

  async function onDelete() {
    if (!session.token || !session.clubId) return;
    setPending(true);
    try {
      await api.deleteEvent(session.token, session.clubId, event.id);
      setConfirmDelete(false);
      await onSaved();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not delete the event.");
    } finally {
      setPending(false);
    }
  }

  const withOpponent = event.type === "match" || event.type === "friendly";

  return (
    <article className="card event-card">
      <header>
        <div className="event-card-title">
          <h3>{event.name || formatEventCardDate(event.date)}</h3>
          <span className="muted">{event.startTime}</span>
        </div>
        <Chip className={eventChipClass(event.type)} color={eventChipColor(event.type)} size="sm" variant="soft">
          {eventTypeLabel(event.type)}
        </Chip>
      </header>
      <div className="event-card-row">
        <div className="event-card-body">
          {withOpponent && event.opponent ? <p>{event.opponent}</p> : null}
          <p className="muted">{event.location || "No location"}</p>
          {event.result ? (
            <p>
              <span className={scoreResultClass(event.result)}>
                {event.scoreFor}–{event.scoreAgainst}
              </span>
            </p>
          ) : null}
        </div>
        <div className="event-card-actions">
          <ShowLineupButton event={event} />
          <Button isIconOnly aria-label="Edit" variant="secondary" onPress={() => setOpen(true)}>
            <Pencil size={16} />
          </Button>
          <Button variant="ghost" className="button-danger-ghost" onPress={() => setConfirmDelete(true)}>
            <Trash2 size={16} />
          </Button>
        </div>
      </div>
      <Modal.Backdrop
        isOpen={open}
        onOpenChange={(isOpen) => {
          setOpen(isOpen);
          if (isOpen) setFieldErrors({});
        }}
      >
        <ResponsiveModalContainer>
          <Modal.Dialog className="modal-form">
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>Edit Event</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <Form className="form-grid" onSubmit={onSubmit}>
                <TextField
                  className="wide"
                  name="name"
                  isInvalid={Boolean(fieldErrors.name)}
                  value={name}
                  onChange={(value) => {
                    setName(value);
                    if (fieldErrors.name) updateEditFieldError("name", validateEditField("name", { name: value }));
                  }}
                  onBlur={() => updateEditFieldError("name", validateEditField("name"))}
                >
                  <Label>Event Name</Label>
                  <Input />
                  <FieldError>{fieldErrors.name}</FieldError>
                </TextField>
                <TimeField
                  className="event-when wide"
                  granularity="minute"
                  hourCycle={24}
                  isInvalid={Boolean(fieldErrors.startTime)}
                  name="startTime"
                  value={timeValue(startTime.slice(0, 5))}
                  onChange={(value) => {
                    const nextTime = value ? value.toString().slice(0, 5) : "";
                    setStartTime(nextTime);
                    if (fieldErrors.startTime) {
                      updateEditFieldError("startTime", validateEditField("startTime", { startTime: nextTime }));
                    }
                  }}
                  onBlur={() => updateEditFieldError("startTime", validateEditField("startTime"))}
                >
                  <Label>Time</Label>
                  <TimeField.Group fullWidth>
                    <TimeField.Input>{(segment) => <TimeField.Segment segment={segment} />}</TimeField.Input>
                    <TimeField.Suffix>
                      <Clock size={16} />
                    </TimeField.Suffix>
                  </TimeField.Group>
                  <FieldError>{fieldErrors.startTime}</FieldError>
                </TimeField>
                <TextField
                  className="wide"
                  name="location"
                  isInvalid={Boolean(fieldErrors.location)}
                  value={location}
                  onChange={(value) => {
                    setLocation(value);
                    if (fieldErrors.location) {
                      updateEditFieldError("location", validateEditField("location", { location: value }));
                    }
                  }}
                  onBlur={() => updateEditFieldError("location", validateEditField("location"))}
                >
                  <Label>Location</Label>
                  <Input />
                  <FieldError>{fieldErrors.location}</FieldError>
                </TextField>
                {withOpponent ? (
                  <TextField
                    className="wide"
                    name="opponent"
                    isInvalid={Boolean(fieldErrors.opponent)}
                    value={opponent}
                    onChange={(value) => {
                      setOpponent(value);
                      if (fieldErrors.opponent) {
                        updateEditFieldError("opponent", validateEditField("opponent", { opponent: value }));
                      }
                    }}
                    onBlur={() => updateEditFieldError("opponent", validateEditField("opponent"))}
                  >
                    <Label>Opponent</Label>
                    <Input />
                    <FieldError>{fieldErrors.opponent}</FieldError>
                  </TextField>
                ) : null}
                {isMatch ? (
                  <>
                    <TextField
                      name="scoreFor"
                      type="number"
                      isInvalid={Boolean(fieldErrors.scoreFor)}
                      isDisabled={scoresClosed}
                      value={scoreFor}
                      onChange={(value) => {
                        setScoreFor(value);
                        if (fieldErrors.scoreFor) {
                          updateEditFieldError("scoreFor", validateEditField("scoreFor", { scoreFor: value }));
                        }
                      }}
                      onBlur={() => updateEditFieldError("scoreFor", validateEditField("scoreFor"))}
                    >
                      <Label>Our score</Label>
                      <Input min={0} />
                      <FieldError>{fieldErrors.scoreFor}</FieldError>
                    </TextField>
                    <TextField
                      name="scoreAgainst"
                      type="number"
                      isInvalid={Boolean(fieldErrors.scoreAgainst)}
                      isDisabled={scoresClosed}
                      value={scoreAgainst}
                      onChange={(value) => {
                        setScoreAgainst(value);
                        if (fieldErrors.scoreAgainst) {
                          updateEditFieldError(
                            "scoreAgainst",
                            validateEditField("scoreAgainst", { scoreAgainst: value }),
                          );
                        }
                      }}
                      onBlur={() => updateEditFieldError("scoreAgainst", validateEditField("scoreAgainst"))}
                    >
                      <Label>Their score</Label>
                      <Input min={0} />
                      <FieldError>{fieldErrors.scoreAgainst}</FieldError>
                    </TextField>
                  </>
                ) : null}
                <TextField
                  className="wide"
                  name="notes"
                  isInvalid={Boolean(fieldErrors.notes)}
                  value={notes}
                  onChange={(value) => {
                    setNotes(value);
                    if (fieldErrors.notes) updateEditFieldError("notes", validateEditField("notes", { notes: value }));
                  }}
                  onBlur={() => updateEditFieldError("notes", validateEditField("notes"))}
                >
                  <Label>Notes</Label>
                  <TextArea />
                  <FieldError>{fieldErrors.notes}</FieldError>
                </TextField>
                <div className="wide">
                  <Button type="submit" variant="primary" isDisabled={pending}>
                    {pending ? "Saving…" : "Save Event"}
                  </Button>
                </div>
              </Form>
            </Modal.Body>
          </Modal.Dialog>
        </ResponsiveModalContainer>
      </Modal.Backdrop>
      <Modal.Backdrop isOpen={confirmDelete} onOpenChange={(isOpen) => { if (!isOpen) setConfirmDelete(false); }}>
        <ResponsiveModalContainer>
          <Modal.Dialog>
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>Delete event</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <p>Delete {event.name || "this event"}? This cannot be undone.</p>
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
    </article>
  );
}

function eventChipColor(type: string) {
  switch (type) {
    case "match":
      return "accent" as const;
    case "friendly":
      return "success" as const;
    case "training":
      return "warning" as const;
    default:
      return "default" as const;
  }
}

function eventChipClass(type: string) {
  return type === "leisure" ? "chip-leisure" : undefined;
}
