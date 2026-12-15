import { announcementWriteSchema } from "@myclub/shared";
import { useEffect, useState } from "react";
import { ApiError, api } from "../api";
import { useSession } from "../session";
import { Banner, Button, Field, ModalSheet } from "../ui";

type FieldErrors = { title?: string; content?: string };

/** Same announcement form the dashboard create action used: title, content, then publish. */
export function AnnouncementModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const session = useSession();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setTitle("");
    setContent("");
    setFieldErrors({});
    setError(null);
  }, [visible]);

  async function onSubmit() {
    if (!session.token || !session.clubId || pending) return;
    const parsed = announcementWriteSchema.safeParse({ title, content });
    if (!parsed.success) {
      const next: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if ((key === "title" || key === "content") && !next[key]) next[key] = issue.message;
      }
      setFieldErrors(next);
      return;
    }
    setPending(true);
    setError(null);
    try {
      await api.createAnnouncement(session.token, session.clubId, parsed.data);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create the announcement.");
    } finally {
      setPending(false);
    }
  }

  if (!visible) return null;

  return (
    <ModalSheet
      visible={visible}
      title="New Announcement"
      onClose={onClose}
      footer={
        <>
          <Button label="Cancel" kind="utility" onPress={onClose} style={{ flex: 1 }} />
          <Button
            label={pending ? "Adding…" : "Add"}
            disabled={pending}
            onPress={() => void onSubmit()}
            style={{ flex: 1 }}
          />
        </>
      }
    >
      {error ? <Banner text={error} /> : null}
      <Field label="Title" value={title} onChangeText={setTitle} error={fieldErrors.title} />
      <Field label="Content" value={content} onChangeText={setContent} error={fieldErrors.content} multiline />
    </ModalSheet>
  );
}
