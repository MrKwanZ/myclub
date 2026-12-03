"use client";

import { api } from "@/lib/api";
import { notificationsSettled } from "@/lib/notify";
import { useSession } from "@/lib/session";
import { useCompactLayout } from "@/lib/useCompactLayout";
import { notificationHref, notificationWindowDays, type NotificationItem } from "@myclub/shared";
import { Bell } from "lucide-react";
import { Button, Popover, Spinner, toast } from "@heroui/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

function formatStamp(iso: string) {
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function NotificationList({
  error,
  items,
  loading,
  onSelect,
}: {
  error: string | null;
  items: NotificationItem[];
  loading: boolean;
  onSelect: (item: NotificationItem) => void;
}) {
  if (loading) {
    return (
      <div className="notification-loading">
        <Spinner size="sm" />
      </div>
    );
  }
  if (error) return <p className="muted">{error}</p>;
  if (items.length === 0) {
    return <p className="muted">No notifications in the past {notificationWindowDays} days.</p>;
  }
  return (
    <ul className="notification-list">
      {items.map((item) => (
        <li key={item.id}>
          <button
            className="notification-item"
            data-kind={item.kind}
            data-variant={item.variant}
            type="button"
            onClick={() => onSelect(item)}
          >
            <span className="notification-dot" aria-hidden="true" />
            <span className="notification-text">
              <strong>{item.title}</strong>
              {item.description ? <span>{item.description}</span> : null}
              <time className="muted" dateTime={item.createdAt}>
                {formatStamp(item.createdAt)}
              </time>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

const sheetSnaps = [25, 50, 75, 100] as const;

function nearestSnap(percent: number): (typeof sheetSnaps)[number] {
  if (percent > 75) return 100;
  const points = [25, 50, 75] as const;
  return points.reduce((best, point) =>
    Math.abs(point - percent) < Math.abs(best - percent) ? point : best,
  );
}

export function NotificationCentre() {
  const session = useSession();
  const router = useRouter();
  const compact = useCompactLayout();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sheetHeight, setSheetHeight] = useState<(typeof sheetSnaps)[number]>(25);
  const drag = useRef({ y: 0, height: 25 });

  useEffect(() => {
    if (!compact || !open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        setSheetHeight(25);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [compact, open]);

  async function load() {
    if (!session.token) return;
    setLoading(true);
    setError(null);
    try {
      await notificationsSettled();
      const result = await api.notifications(session.token, session.clubId);
      setItems(result.notifications);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load notifications.");
    } finally {
      setLoading(false);
    }
  }

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      setSheetHeight(25);
      return;
    }
    toast.clear();
    void load();
  }

  function onSelect(item: NotificationItem) {
    const href = notificationHref(item, session.role);
    if (!href) return;
    setOpen(false);
    router.push(href);
  }

  function onHandleDown(event: ReactPointerEvent<HTMLDivElement>) {
    drag.current = { y: event.clientY, height: sheetHeight };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onHandleUp(event: ReactPointerEvent<HTMLDivElement>) {
    const travelled = ((drag.current.y - event.clientY) / window.innerHeight) * 100;
    setSheetHeight(nearestSnap(drag.current.height + travelled));
  }

  const trigger = (
    <Button
      isIconOnly
      aria-label="Notifications"
      data-testid="notification-centre"
      variant="tertiary"
      onPress={compact ? () => onOpenChange(!open) : undefined}
    >
      <Bell size={18} fill={open ? "currentColor" : "none"} />
    </Button>
  );

  const list = <NotificationList error={error} items={items} loading={loading} onSelect={onSelect} />;

  if (compact) {
    return (
      <>
        {trigger}
        {open ? (
          <div className="notification-sheet-layer" data-snap={sheetHeight}>
            <button
              aria-label="Dismiss"
              className="notification-sheet-backdrop"
              type="button"
              onClick={() => onOpenChange(false)}
            />
            <div
              aria-label="Notifications"
              className="notification-sheet-panel sheet__dialog sheet__dialog--bottom"
              role="dialog"
              style={{ height: `${sheetHeight}vh` }}
            >
              <div
                className="sheet__handle"
                data-slot="sheet-handle"
                onPointerDown={onHandleDown}
                onPointerUp={onHandleUp}
              >
                <span className="sheet__handle-bar" />
              </div>
              <div className="sheet__header">
                <h2 className="sheet__heading">Notifications</h2>
              </div>
              <div className="sheet__body">{list}</div>
            </div>
          </div>
        ) : null}
      </>
    );
  }

  return (
    <Popover isOpen={open} onOpenChange={onOpenChange}>
      {trigger}
      <Popover.Content className="notification-popover" placement="bottom end">
        <Popover.Dialog aria-label="Notifications">
          <Popover.Heading>Notifications</Popover.Heading>
          {list}
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
