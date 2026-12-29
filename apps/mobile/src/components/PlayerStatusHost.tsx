import {
  localISODate,
  playerStatusReportSchema,
} from "@myclub/shared";
import { useState } from "react";
import { ApiError, api } from "../api";
import { useOpenCreate } from "../createActions";
import { DatePickerField, DateRangeField } from "../heroui-adapt";
import { useSession } from "../session";
import { Banner, Button, Field, ModalSheet, SegmentedControl } from "../ui";

/** Opens injury and leave forms from the player floating add menu. */
export function PlayerStatusHost() {
  const session = useSession();
  const [open, setOpen] = useState(false);
  const [statusKind, setStatusKind] = useState<"injury" | "leave">("injury");
  const [injuryArea, setInjuryArea] = useState("");
  const [expectedReturnDate, setExpectedReturnDate] = useState(localISODate());
  const [remarks, setRemarks] = useState("");
  const [leaveStart, setLeaveStart] = useState(localISODate());
  const [leaveEnd, setLeaveEnd] = useState(localISODate());
  const [leaveReason, setLeaveReason] = useState("");
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusPending, setStatusPending] = useState(false);

  useOpenCreate("injury", () => {
    setStatusKind("injury");
    setStatusError(null);
    setOpen(true);
  });
  useOpenCreate("leave", () => {
    setStatusKind("leave");
    setStatusError(null);
    setOpen(true);
  });

  async function submitStatus() {
    if (!session.token || !session.clubId) return;
    setStatusError(null);
    const body =
      statusKind === "injury"
        ? { kind: "injury" as const, injuryArea, expectedReturnDate, remarks }
        : { kind: "leave" as const, leaveStart, leaveEnd, leaveReason };
    const checked = playerStatusReportSchema.safeParse(body);
    if (!checked.success) {
      setStatusError(checked.error.issues[0]?.message ?? "Check your status details.");
      return;
    }
    setStatusPending(true);
    try {
      await api.reportStatus(
        session.token,
        session.clubId,
        statusKind === "injury"
          ? {
              kind: "injury",
              injuryArea: checked.data.injuryArea,
              expectedReturnDate: checked.data.expectedReturnDate ?? "",
              remarks: checked.data.remarks,
            }
          : {
              kind: "leave",
              leaveStart: checked.data.leaveStart ?? "",
              leaveEnd: checked.data.leaveEnd ?? "",
              leaveReason: checked.data.leaveReason,
            },
      );
      setOpen(false);
      setInjuryArea("");
      setRemarks("");
      setLeaveReason("");
    } catch (err) {
      setStatusError(err instanceof ApiError ? err.message : "Could not submit status report.");
    } finally {
      setStatusPending(false);
    }
  }

  return (
    <ModalSheet
      visible={open}
      title="Update Player Status"
      onClose={() => setOpen(false)}
      footer={
        <>
          <Button label="Cancel" kind="utility" onPress={() => setOpen(false)} style={{ flex: 1 }} />
          <Button
            label={statusPending ? "Submitting…" : "Submit"}
            disabled={statusPending}
            onPress={() => void submitStatus()}
            style={{ flex: 1 }}
          />
        </>
      }
    >
      <SegmentedControl
        value={statusKind}
        onChange={setStatusKind}
        options={[
          { value: "injury", label: "Injury Report" },
          { value: "leave", label: "Leave Request" },
        ]}
      />
      {statusError ? <Banner text={statusError} /> : null}
      {statusKind === "injury" ? (
        <>
          <Field
            label="Injury Area"
            value={injuryArea}
            onChangeText={setInjuryArea}
            placeholder="Right hamstring"
          />
          <DatePickerField label="Expected Return Date" value={expectedReturnDate} onChange={setExpectedReturnDate} />
          <Field
            label="Remarks (optional)"
            value={remarks}
            onChangeText={setRemarks}
            multiline
            placeholder="Seeing physio this week"
          />
        </>
      ) : (
        <>
          <DateRangeField
            label="Leave"
            start={leaveStart}
            end={leaveEnd}
            onChange={({ start, end }) => {
              setLeaveStart(start);
              setLeaveEnd(end);
            }}
          />
          <Field
            label="Reason of Leave"
            value={leaveReason}
            onChangeText={setLeaveReason}
            multiline
            placeholder="Family trip"
          />
        </>
      )}
    </ModalSheet>
  );
}
