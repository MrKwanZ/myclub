import { useState } from "react";
import type { CreateAction } from "../createActions";
import { useOpenCreate } from "../createActions";
import { AddEquipmentModal } from "./AddEquipmentModal";
import { AddEventModal } from "./AddEventModal";
import { AddPlayerModal } from "./AddPlayerModal";
import { AddTransactionModal } from "./AddTransactionModal";

/** Overlays the create forms for the floating add menu on whatever screen is open. */
export function CreateRecordHost() {
  const [open, setOpen] = useState<CreateAction | null>(null);

  useOpenCreate("player", () => setOpen("player"));
  useOpenCreate("event", () => setOpen("event"));
  useOpenCreate("transaction", () => setOpen("transaction"));
  useOpenCreate("equipment", () => setOpen("equipment"));

  function close() {
    setOpen(null);
  }

  return (
    <>
      <AddPlayerModal visible={open === "player"} onClose={close} />
      <AddEventModal visible={open === "event"} onClose={close} />
      <AddTransactionModal visible={open === "transaction"} onClose={close} />
      <AddEquipmentModal visible={open === "equipment"} onClose={close} />
    </>
  );
}
