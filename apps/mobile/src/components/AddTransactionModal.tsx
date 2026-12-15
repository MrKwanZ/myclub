import { localISODate, transactionTypes, transactionWriteSchema } from "@myclub/shared";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { ApiError, api } from "../api";
import { useCreateActions } from "../createActions";
import { DatePickerField, NumberField } from "../heroui-adapt";
import { useSession } from "../session";
import { Banner, Button, Field, ModalSheet, OptionChips } from "../ui";

/** Records a transaction from the floating add menu without leaving the current screen. */
export function AddTransactionModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const session = useSession();
  const { notifySaved } = useCreateActions();
  const [type, setType] = useState<"income" | "expense">("expense");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(localISODate());
  const [item, setItem] = useState("");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setType("expense");
    setAmount("");
    setDate(localISODate());
    setItem("");
    setNotes("");
    setFormError(null);
  }, [visible]);

  async function onSave() {
    if (!session.token || !session.clubId || pending) return;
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
      await api.createTransaction(session.token, session.clubId, checked.data);
      notifySaved();
      onClose();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Could not save transaction.");
    } finally {
      setPending(false);
    }
  }

  if (!visible) return null;

  return (
    <ModalSheet
      visible={visible}
      title="New Transaction"
      onClose={onClose}
      footer={
        <>
          <Button label="Cancel" kind="utility" onPress={onClose} style={styles.flex} />
          <Button label={pending ? "Adding…" : "Add"} disabled={pending} onPress={() => void onSave()} style={styles.flex} />
        </>
      }
    >
      {formError ? <Banner text={formError} /> : null}
      <OptionChips
        label="Type"
        value={type}
        onChange={setType}
        options={transactionTypes.map((item) => ({ value: item, label: item === "income" ? "Income" : "Expense" }))}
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
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 8 },
  flex: { flex: 1 },
});
