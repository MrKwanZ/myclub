import { inventoryTypes, inventoryWriteSchema, type InventoryType } from "@myclub/shared";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { ApiError, api } from "../api";
import { useCreateActions } from "../createActions";
import { NumberField } from "../heroui-adapt";
import { useSession } from "../session";
import { Banner, Button, Field, ModalSheet, OptionChips } from "../ui";

/** Adds equipment from the floating add menu without leaving the current screen. */
export function AddEquipmentModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const session = useSession();
  const { notifySaved } = useCreateActions();
  const [item, setItem] = useState("");
  const [type, setType] = useState<InventoryType>("Ball");
  const [quantity, setQuantity] = useState("1");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setItem("");
    setType("Ball");
    setQuantity("1");
    setNotes("");
    setFormError(null);
  }, [visible]);

  async function onSave() {
    if (!session.token || !session.clubId || pending) return;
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
      await api.createInventoryItem(session.token, session.clubId, checked.data);
      notifySaved();
      onClose();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Could not save item.");
    } finally {
      setPending(false);
    }
  }

  if (!visible) return null;

  return (
    <ModalSheet
      visible={visible}
      title="Add Equipment"
      onClose={onClose}
      footer={
        <>
          <Button label="Cancel" kind="utility" onPress={onClose} style={styles.flex} />
          <Button label={pending ? "Adding…" : "Add"} disabled={pending} onPress={() => void onSave()} style={styles.flex} />
        </>
      }
    >
      {formError ? <Banner text={formError} /> : null}
      <Field label="Item Name" value={item} onChangeText={setItem} placeholder="Match Balls (Size 5)" />
      <OptionChips
        label="Category"
        value={type}
        onChange={setType}
        options={inventoryTypes.map((itemType) => ({ value: itemType, label: itemType }))}
      />
      <NumberField label="Quantity" value={quantity} onChange={setQuantity} min={0} />
      <Field label="Notes (optional)" value={notes} onChangeText={setNotes} multiline />
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
