"use client";

import { ChoiceMenu } from "@/components/ChoiceMenu";
import { ResponsiveModalContainer } from "@/components/ResponsiveModal";
import { ImportCreateAction } from "@/components/ImportCreateAction";
import { NotificationCentre } from "@/components/NotificationCentre";
import { TableSkeleton } from "@/components/PageSkeletons";
import {
  InventoryFilterButton,
  onTableSort,
  SortableColumn,
  TableToolbar,
} from "@/components/TableControls";
import { api } from "@/lib/api";
import { validateIntInput, validateWithSchema } from "@/lib/fieldValidation";
import {
  notifyDanger,
  notifyDeleted,
  notifyEquipmentAdded,
  notifyRequired,
  notifySaved,
  notifyZod,
} from "@/lib/notify";
import { useSession } from "@/lib/session";
import { TablePagination } from "@/components/TablePagination";
import { useTablePage } from "@/lib/useTablePage";
import {
  inventoryTypes,
  inventoryWriteSchema,
  managesClub,
  queryInventoryRows,
  type ColumnSort,
  type InventoryFilters,
  type InventoryItem,
  type InventoryType,
} from "@myclub/shared";
import { EllipsisVertical, Package, Pencil, Trash2 } from "lucide-react";
import {
  Button,
  Chip,
  Dropdown,
  FieldError,
  Form,
  Input,
  Label,
  Modal,
  NumberField,
  Table,
  TextArea,
  TextField,
} from "@heroui/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const typeOptions = inventoryTypes.map((value) => ({
  id: value,
  label: value,
}));

type InventoryForm = {
  item: string;
  type: InventoryType | "";
  quantity: string;
  notes: string;
};

const emptyInventoryFilters: InventoryFilters = {
  search: "",
  name: "",
  types: [],
  minQuantity: null,
  notes: "",
};

function inventoryFiltersActive(filters: InventoryFilters) {
  return (
    filters.search.trim() !== "" ||
    filters.name.trim() !== "" ||
    filters.types.length > 0 ||
    filters.minQuantity != null ||
    filters.notes.trim() !== ""
  );
}

const emptyForm: InventoryForm = {
  item: "",
  type: "",
  quantity: "",
  notes: "",
};

function quantityFieldValue(raw: string): number | undefined {
  if (!raw.trim()) return undefined;
  const quantity = Number(raw);
  return Number.isFinite(quantity) ? quantity : undefined;
}

function formFromInventoryItem(row: InventoryItem): InventoryForm {
  return {
    item: row.item,
    type: row.type,
    quantity: String(row.quantity),
    notes: row.notes,
  };
}

export default function InventoryPage() {
  const session = useSession();
  const [rows, setRows] = useState<InventoryItem[]>([]);
  const [filters, setFilters] = useState<InventoryFilters>(emptyInventoryFilters);
  const [sort, setSort] = useState<ColumnSort | null>(null);
  const [form, setForm] = useState<InventoryForm>(emptyForm);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<"item" | "type" | "quantity" | "notes", string>>
  >({});
  const [editor, setEditor] = useState<"create" | InventoryItem | null>(null);
  const [deleting, setDeleting] = useState<InventoryItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [ready, setReady] = useState(false);
  const quantityDraft = useRef(form.quantity);
  const ordered = useMemo(() => queryInventoryRows(rows, filters, sort), [rows, filters, sort]);
  const page = useTablePage(ordered);
  const filtering = inventoryFiltersActive(filters);

  const load = useCallback(async () => {
    if (!session.token || !session.clubId) return;
    const result = await api.inventory(session.token, session.clubId);
    setRows(result.items);
  }, [session.token, session.clubId]);

  useEffect(() => {
    if (session.status !== "in" || !managesClub(session.role)) return;
    let cancelled = false;
    load()
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load inventory.");
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [session.status, session.role, load]);

  function validateInventoryField(
    field: "item" | "type" | "quantity" | "notes",
    value: string,
  ): string | null {
    if (field === "item") return validateWithSchema(inventoryWriteSchema.shape.item, value);
    if (field === "type") {
      return (inventoryTypes as readonly string[]).includes(value) ? null : "Type is required.";
    }
    if (field === "quantity") {
      return validateIntInput(value, {
        required: true,
        requiredMessage: "Quantity is required.",
        min: 0,
        max: 999_999,
        rangeMessage: "Quantity must be between 0 and 999,999.",
        intMessage: "Quantity must be a whole number.",
      });
    }
    return validateWithSchema(inventoryWriteSchema.shape.notes, value);
  }

  function updateFieldError(
    field: "item" | "type" | "quantity" | "notes",
    message: string | null,
  ) {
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
    const next = { ...emptyForm };
    quantityDraft.current = next.quantity;
    setForm(next);
    setFieldErrors({});
    setEditor("create");
    setError(null);
  }

  function openEdit(row: InventoryItem) {
    const next = formFromInventoryItem(row);
    quantityDraft.current = next.quantity;
    setForm(next);
    setFieldErrors({});
    setEditor(row);
    setError(null);
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!session.token || !session.clubId || !editor) return;
    const itemError = validateInventoryField("item", form.item);
    const typeError = validateInventoryField("type", form.type);
    const quantityError = validateInventoryField("quantity", form.quantity);
    const notesError = validateInventoryField("notes", form.notes);
    setFieldErrors({
      ...(itemError ? { item: itemError } : {}),
      ...(typeError ? { type: typeError } : {}),
      ...(quantityError ? { quantity: quantityError } : {}),
      ...(notesError ? { notes: notesError } : {}),
    });
    if (!form.item.trim()) {
      setError("Item is required.");
      notifyRequired("Item");
      return;
    }
    if (!form.type) {
      setError("Type is required.");
      notifyRequired("Type");
      return;
    }
    if (!form.quantity.trim()) {
      setError("Quantity is required.");
      notifyRequired("Quantity");
      return;
    }
    const parsed = inventoryWriteSchema.safeParse({
      item: form.item,
      type: form.type,
      quantity: Number(form.quantity),
      notes: form.notes,
    });
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? "Check the equipment details.";
      setError(message);
      notifyZod(parsed.error, message);
      return;
    }
    setPending(true);
    setError(null);
    try {
      if (editor === "create") {
        await api.createInventoryItem(session.token, session.clubId, parsed.data);
        notifyEquipmentAdded();
      } else {
        await api.updateInventoryItem(session.token, session.clubId, editor.id, parsed.data);
        notifySaved();
      }
      setEditor(null);
      await load();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not save the equipment.";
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
      await api.deleteInventoryItem(session.token, session.clubId, deleting.id);
      setDeleting(null);
      notifyDeleted();
      await load();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not delete the equipment.";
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
          <h1>Inventory</h1>
        </div>
        <div className="page-actions">
          <NotificationCentre />
          <ImportCreateAction
            kind="inventory"
            icon={Package}
            label="New Equipment"
            onCreate={openCreate}
            onImported={load}
          />
        </div>
      </div>
      {error && !editor ? <p className="muted">{error}</p> : null}
      <TableToolbar
        placeholder="Search for item…"
        search={filters.search}
        onSearchChange={(search) => setFilters((current) => ({ ...current, search }))}
      >
        <InventoryFilterButton filters={filters} rows={rows} onChange={setFilters} />
      </TableToolbar>
      {!filtering && !ready ? (
        <TableSkeleton columns={5} rows={6} label="Loading inventory" />
      ) : (
        <Table>
          <Table.ScrollContainer>
            <Table.Content
              aria-label="Inventory"
              sortDescriptor={sort ?? undefined}
              onSortChange={(descriptor) => onTableSort(descriptor, setSort)}
            >
              <Table.Header>
                <SortableColumn id="item" label="Item" isRowHeader />
                <SortableColumn id="type" label="Type" />
                <SortableColumn id="quantity" label="Quantity" />
                <SortableColumn id="notes" label="Notes" />
                <Table.Column>
                  <span className="row-actions">Actions</span>
                </Table.Column>
              </Table.Header>
              <Table.Body>
                {page.rows.length === 0 ? (
                  <Table.Row>
                    <Table.Cell>{filtering ? "No equipment matches." : "No equipment yet."}</Table.Cell>
                    <Table.Cell />
                    <Table.Cell />
                    <Table.Cell />
                    <Table.Cell />
                  </Table.Row>
                ) : (
                  page.rows.map((row) => (
                    <Table.Row key={row.id}>
                      <Table.Cell>{row.item}</Table.Cell>
                      <Table.Cell>
                        <Chip size="sm" variant="soft">
                          {row.type}
                        </Chip>
                      </Table.Cell>
                      <Table.Cell>{row.quantity}</Table.Cell>
                      <Table.Cell>{row.notes}</Table.Cell>
                      <Table.Cell>
                        <div className="row-actions">
                          <Dropdown>
                            <Button
                              isIconOnly
                              aria-label={`Actions for ${row.item}`}
                              size="sm"
                              variant="secondary"
                            >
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
              </Table.Body>
            </Table.Content>
          </Table.ScrollContainer>
          <TablePagination
            page={page.page}
            totalPages={page.totalPages}
            start={page.start}
            end={page.end}
            total={page.total}
            noun="items"
            onPageChange={page.setPage}
          />
        </Table>
      )}
      <Modal.Backdrop
        isOpen={editor !== null}
        onOpenChange={(open) => {
          if (!open) setEditor(null);
        }}
      >
        <ResponsiveModalContainer>
          <Modal.Dialog className="modal-form">
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>{editor === "create" ? "New Equipment" : "Edit Equipment"}</Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <Form className="form-grid" onSubmit={onSubmit}>
                <TextField
                  name="item"
                  isRequired
                  isInvalid={Boolean(fieldErrors.item)}
                  value={form.item}
                  onChange={(value) => {
                    setForm({ ...form, item: value });
                    if (fieldErrors.item) updateFieldError("item", validateInventoryField("item", value));
                  }}
                  onBlur={() => updateFieldError("item", validateInventoryField("item", form.item))}
                >
                  <Label>Item</Label>
                  <Input />
                  <FieldError>{fieldErrors.item}</FieldError>
                </TextField>
                <div className="field">
                  <span>Type</span>
                  <ChoiceMenu
                    label="Type"
                    value={form.type}
                    options={typeOptions}
                    onChange={(value) => {
                      setForm({ ...form, type: value as InventoryType });
                      updateFieldError("type", validateInventoryField("type", value));
                    }}
                  />
                  {fieldErrors.type ? <span className="field-error">{fieldErrors.type}</span> : null}
                </div>
                <NumberField
                  key={editor === "create" ? "create" : editor?.id ?? "quantity"}
                  name="quantity"
                  isRequired
                  minValue={0}
                  step={1}
                  defaultValue={quantityFieldValue(form.quantity)}
                  isInvalid={Boolean(fieldErrors.quantity)}
                  onChange={(value) => {
                    const next = value == null || Number.isNaN(value) ? "" : String(value);
                    quantityDraft.current = next;
                    setForm((current) => ({ ...current, quantity: next }));
                    updateFieldError("quantity", validateInventoryField("quantity", next));
                  }}
                  onBlur={() =>
                    updateFieldError("quantity", validateInventoryField("quantity", quantityDraft.current))
                  }
                >
                  <Label>Quantity</Label>
                  <NumberField.Group>
                    <NumberField.DecrementButton />
                    <NumberField.Input />
                    <NumberField.IncrementButton />
                  </NumberField.Group>
                  <FieldError>{fieldErrors.quantity}</FieldError>
                </NumberField>
                <TextField
                  className="wide"
                  name="notes"
                  isInvalid={Boolean(fieldErrors.notes)}
                  value={form.notes}
                  onChange={(value) => {
                    setForm({ ...form, notes: value });
                    if (fieldErrors.notes) updateFieldError("notes", validateInventoryField("notes", value));
                  }}
                  onBlur={() => updateFieldError("notes", validateInventoryField("notes", form.notes))}
                >
                  <Label>Notes</Label>
                  <TextArea />
                  <FieldError>{fieldErrors.notes}</FieldError>
                </TextField>
                {error && editor ? <p className="muted wide">{error}</p> : null}
                <div className="wide">
                  <Button type="submit" variant="primary" isDisabled={pending}>
                    {pending ? "Saving…" : editor === "create" ? "Add Equipment" : "Save"}
                  </Button>
                </div>
              </Form>
            </Modal.Body>
          </Modal.Dialog>
        </ResponsiveModalContainer>
      </Modal.Backdrop>
      <Modal.Backdrop
        isOpen={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
      >
        <ResponsiveModalContainer>
          <Modal.Dialog>
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>Delete equipment</Modal.Heading>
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
