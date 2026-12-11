import {
  notificationWindowDays,
  type Announcement,
  type NotificationItem,
  type StatusNotice,
} from "@myclub/shared";
import { Bell, CheckCheck } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { api } from "../api";
import { useSession } from "../session";
import { useTheme } from "../theme";
import { Banner, Button, Card, EmptyState, LoadingView, ModalSheet, Pill } from "../ui";

function formatStamp(iso: string) {
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function NotificationCentreModal({
  visible,
  onClose,
  onNavigate,
}: {
  visible: boolean;
  onClose: () => void;
  onNavigate?: (target: { kind: "attendance" | "calendar"; eventDate?: string | null }) => void;
}) {
  const session = useSession();
  const { colors } = useTheme();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [notices, setNotices] = useState<StatusNotice[]>([]);
  const [alerts, setAlerts] = useState<{ clubId: string; message: string }[]>([]);

  const load = useCallback(async () => {
    if (!session.token) return;
    setLoading(true);
    setError(null);
    try {
      const [notifRes, annRes, noticeRes, alertRes] = await Promise.all([
        api.notifications(session.token, session.clubId),
        api.announcements(session.token),
        api.statusNotices(session.token),
        api.attendanceAlerts(session.token),
      ]);
      setItems(notifRes.notifications);
      setAnnouncements(annRes.announcements);
      setNotices(noticeRes.notices);
      setAlerts(alertRes.alerts);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load notifications.");
    } finally {
      setLoading(false);
    }
  }, [session.token, session.clubId]);

  useEffect(() => {
    if (visible) void load();
  }, [visible, load]);

  async function markAllRead() {
    if (!session.token) return;
    try {
      if (announcements.length > 0) {
        await api.readAnnouncements(
          session.token,
          announcements.map((a) => a.id),
        );
        setAnnouncements([]);
      }
      if (notices.length > 0) {
        await api.readStatusNotices(
          session.token,
          notices.map((n) => n.id),
        );
        setNotices([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not mark notifications as read.");
    }
  }

  function handleSelectNotification(item: NotificationItem) {
    if (item.kind === "attendance") {
      onClose();
      onNavigate?.({ kind: "attendance" });
    } else if (item.kind === "event") {
      onClose();
      onNavigate?.({ kind: "calendar", eventDate: item.eventDate });
    }
  }

  const hasUnread = announcements.length > 0 || notices.length > 0;
  const totalCount = items.length + announcements.length + notices.length + alerts.length;

  return (
    <ModalSheet
      visible={visible}
      title="Notifications"
      onClose={onClose}
      footer={
        hasUnread ? (
          <Button
            label="Mark announcements & notices read"
            kind="utility"
            icon={<CheckCheck size={16} color={colors.ink} />}
            onPress={() => void markAllRead()}
            style={{ flex: 1 }}
          />
        ) : undefined
      }
    >
      {loading ? <LoadingView label="Loading notifications…" /> : null}
      {error ? <Banner text={error} /> : null}

      {!loading && totalCount === 0 ? (
        <EmptyState
          title="All caught up"
          subtitle={`No notifications in the past ${notificationWindowDays} days.`}
        />
      ) : null}

      {alerts.map((alert, idx) => (
        <Card key={`alert-${idx}`} style={{ borderColor: colors.warning }}>
          <View style={styles.row}>
            <Pill text="Attendance Alert" tone="warning" />
          </View>
          <Text style={{ color: colors.ink, fontSize: 14, lineHeight: 20 }}>{alert.message}</Text>
        </Card>
      ))}

      {announcements.map((ann) => (
        <Card key={`ann-${ann.id}`} style={{ borderColor: colors.primary }}>
          <View style={styles.row}>
            <Pill text="Announcement" tone="primary" />
          </View>
          <Text style={{ color: colors.ink, fontSize: 15, fontWeight: "700" }}>{ann.title}</Text>
          <Text style={{ color: colors.inkSecondary, fontSize: 14, lineHeight: 20 }}>{ann.content}</Text>
        </Card>
      ))}

      {notices.map((notice) => (
        <Card key={`notice-${notice.id}`} style={{ borderColor: colors.warning }}>
          <View style={styles.row}>
            <Pill text="Player Status" tone="warning" />
          </View>
          <Text style={{ color: colors.ink, fontSize: 14, fontWeight: "600" }}>{notice.message}</Text>
          {notice.remarks ? (
            <Text style={{ color: colors.inkMuted, fontSize: 13 }}>{notice.remarks}</Text>
          ) : null}
        </Card>
      ))}

      {items.map((item) => {
        const clickable = item.kind === "attendance" || item.kind === "event";
        return (
          <Card
            key={item.id}
            onPress={clickable ? () => handleSelectNotification(item) : undefined}
          >
            <View style={styles.spread}>
              <Text style={{ color: colors.ink, fontSize: 15, fontWeight: "600", flex: 1 }}>
                {item.title}
              </Text>
              <Pill
                text={item.kind}
                tone={item.variant === "danger" ? "danger" : item.variant === "warning" ? "warning" : item.variant === "success" ? "success" : "primary"}
              />
            </View>
            {item.description ? (
              <Text style={{ color: colors.inkSecondary, fontSize: 14, lineHeight: 20 }}>{item.description}</Text>
            ) : null}
            <View style={styles.spread}>
              <Text style={{ color: colors.inkMuted, fontSize: 12 }}>{formatStamp(item.createdAt)}</Text>
              {clickable ? (
                <Text style={{ color: colors.primary, fontSize: 12, fontWeight: "600" }}>Open →</Text>
              ) : null}
            </View>
          </Card>
        );
      })}
    </ModalSheet>
  );
}

export function NotificationBellButton({
  count,
  onPress,
}: {
  count: number;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View>
      <Button
        label="Notifications"
        kind="ghost"
        icon={<Bell size={18} color={colors.ink} />}
        onPress={onPress}
      />
      {count > 0 ? (
        <View style={[styles.badge, { backgroundColor: colors.danger }]}>
          <Text style={styles.badgeText}>{count > 9 ? "9+" : count}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  spread: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  badge: {
    position: "absolute",
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  badgeText: { color: "#ffffff", fontSize: 10, fontWeight: "700" },
});
