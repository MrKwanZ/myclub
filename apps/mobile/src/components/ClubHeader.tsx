import { notificationWindowDays, roleLabel, type Club, type NotificationItem } from "@myclub/shared";
import { Chip, Popover } from "heroui-native";
import { Bell, ChevronDown, Settings } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { api } from "../api";
import { useSession } from "../session";
import { useTheme } from "../theme";
import { SettingsBackButton } from "../navigation/SettingsBackButton";
import { AvatarBadge, Banner, BottomSheetPanel, Button, LoadingView } from "../ui";
import { matchResultMark, recentMatchResults } from "../screens/recentMatchResults";
import { formatNotificationStamp, notificationDotColor } from "./notificationToast";

/** App header: club logo, club switcher, and the notification bell. */
export function ClubHeader({
  title,
  onBack,
  onOpenSettings,
  onOpenNotification,
}: {
  /** Replaces the club header while a settings screen is open. */
  title?: string | null;
  onBack?: () => void;
  onOpenSettings: () => void;
  onOpenNotification?: (target: { kind: "attendance" | "calendar"; eventDate?: string | null }) => void;
}) {
  const session = useSession();
  const { colors } = useTheme();
  const clubName = session.activeClub?.name ?? "MyClub";
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [club, setClub] = useState<Club | null>(null);
  const [marks, setMarks] = useState<ReturnType<typeof matchResultMark>[]>([]);
  const [clubsOpen, setClubsOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesError, setNotesError] = useState<string | null>(null);
  const [notes, setNotes] = useState<NotificationItem[]>([]);

  useEffect(() => {
    setOpen(false);
  }, [session.clubId]);

  useEffect(() => {
    if (!open || !session.token || !session.clubId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([
      api.club(session.token, session.clubId),
      api.events(session.token, session.clubId, { finished: "1" }),
    ])
      .then(([clubRes, eventRes]) => {
        if (cancelled) return;
        setClub(clubRes.club);
        setMarks(recentMatchResults(eventRes.events).map((event) => matchResultMark(event.result)));
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load club information.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, session.token, session.clubId]);

  useEffect(() => {
    if (!notesOpen || !session.token) return;
    let cancelled = false;
    setNotesLoading(true);
    setNotesError(null);
    api
      .notifications(session.token, session.clubId)
      .then((res) => {
        if (!cancelled) setNotes(res.notifications);
      })
      .catch((err: unknown) => {
        if (!cancelled) setNotesError(err instanceof Error ? err.message : "Could not load notifications.");
      })
      .finally(() => {
        if (!cancelled) setNotesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [notesOpen, session.token, session.clubId]);

  function openSettings() {
    setOpen(false);
    onOpenSettings();
  }

  function openNote(item: NotificationItem) {
    if (item.kind !== "attendance" && item.kind !== "event") return;
    setNotesOpen(false);
    onOpenNotification?.({
      kind: item.kind === "attendance" ? "attendance" : "calendar",
      eventDate: item.eventDate,
    });
  }

  const description = club?.description.trim() ?? "";
  const goals = club?.goals.trim() ?? "";

  if (title) {
    return (
      <View style={styles.header}>
        {onBack ? <SettingsBackButton color={colors.ink} onPress={onBack} /> : <View style={styles.side} />}
        <Text accessibilityRole="header" numberOfLines={1} style={[styles.clubName, { color: colors.ink }]}>
          {title}
        </Text>
        <View style={styles.side} />
      </View>
    );
  }

  return (
    <>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${clubName} club`}
          onPress={() => setOpen(true)}
          style={styles.logoButton}
        >
          <AvatarBadge name={clubName} uri={session.activeClub?.logoUrl} size={36} />
        </Pressable>
        <View pointerEvents="box-none" style={styles.clubSwitch}>
        <Popover presentation="popover" isOpen={clubsOpen} onOpenChange={setClubsOpen}>
          <Popover.Trigger asChild>
            <Pressable accessibilityRole="button" accessibilityLabel={`Switch club, ${clubName}`} style={styles.clubSwitchButton}>
              <Text accessibilityRole="header" numberOfLines={1} style={[styles.clubNameText, { color: colors.ink }]}>
                {clubName}
              </Text>
              <ChevronDown size={16} color={colors.inkMuted} />
            </Pressable>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Overlay />
            <Popover.Content presentation="popover" placement="bottom" align="center">
              <View style={styles.popover}>
                {(session.clubOptions ?? []).map((clubOption) => {
                  const active = clubOption.clubId === session.clubId;
                  return (
                    <Pressable
                      key={clubOption.clubId}
                      accessibilityRole="button"
                      accessibilityLabel={clubOption.name}
                      accessibilityState={{ selected: active }}
                      onPress={() => {
                        void session.setClubId(clubOption.clubId);
                        setClubsOpen(false);
                      }}
                      style={styles.popoverRow}
                    >
                      <Text style={{ color: colors.ink, fontSize: 15, fontWeight: "700" }}>{clubOption.name}</Text>
                      <Text style={{ color: colors.inkMuted, fontSize: 12 }}>{roleLabel(clubOption.role)}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </Popover.Content>
          </Popover.Portal>
        </Popover>
        </View>
        <Button
          label="Notifications"
          kind="ghost"
          icon={<Bell size={22} color={colors.ink} />}
          onPress={() => setNotesOpen(true)}
        />
      </View>

      <BottomSheetPanel
        visible={open}
        title={clubName}
        onClose={() => setOpen(false)}
        contentClassName="!px-3"
        contentStyle={styles.clubSheet}
        leading={
          <Button
            label="Settings"
            kind="ghost"
            icon={<Settings size={22} color={colors.ink} />}
            onPress={openSettings}
            style={styles.clubSettings}
          />
        }
      >
        {loading ? <LoadingView label="Loading club" /> : null}
        {error ? <Banner text={error} /> : null}
        {!loading && !error ? (
          <View style={styles.sheetBody}>
            <Text accessibilityRole="header" style={[styles.section, { color: colors.ink }]}>
              Recent results
            </Text>
            {marks.length === 0 ? (
              <Text style={{ color: colors.inkMuted, fontSize: 14 }}>No recent results</Text>
            ) : (
              <View accessibilityLabel="Recent results" style={styles.results}>
                {marks.map((mark, index) => (
                  <Chip
                    key={`${mark.letter}-${index}`}
                    accessibilityLabel={mark.name}
                    size="sm"
                    variant="soft"
                    color={mark.color}
                  >
                    <Chip.Label>{mark.letter}</Chip.Label>
                  </Chip>
                ))}
              </View>
            )}
            <Text accessibilityRole="header" style={[styles.section, { color: colors.ink }]}>
              Description
            </Text>
            <Text style={{ color: description ? colors.ink : colors.inkMuted, fontSize: 15, lineHeight: 22 }}>
              {description || "No description yet."}
            </Text>
            <Text accessibilityRole="header" style={[styles.section, { color: colors.ink }]}>
              Goals
            </Text>
            <Text style={{ color: goals ? colors.ink : colors.inkMuted, fontSize: 15, lineHeight: 22 }}>
              {goals || "No goals yet."}
            </Text>
          </View>
        ) : null}
      </BottomSheetPanel>

      <BottomSheetPanel visible={notesOpen} title="Notifications" onClose={() => setNotesOpen(false)}>
        <View style={styles.sheetBody}>
          {notesLoading ? <LoadingView label="Loading notifications" /> : null}
          {notesError ? <Banner text={notesError} /> : null}
          {!notesLoading && !notesError && notes.length === 0 ? (
            <Text style={{ color: colors.inkMuted, fontSize: 14 }}>
              No notifications in the past {notificationWindowDays} days.
            </Text>
          ) : null}
          {notes.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={item.title}
              onPress={() => openNote(item)}
              style={styles.noteRow}
            >
              <View
                testID={`notification-dot-${item.id}`}
                accessibilityElementsHidden
                importantForAccessibility="no"
                style={[styles.noteDot, { backgroundColor: notificationDotColor(item.variant, colors) }]}
              />
              <View style={styles.noteText}>
                <Text style={{ color: colors.ink, fontSize: 15, fontWeight: "700" }}>{item.title}</Text>
                {item.description ? (
                  <Text style={{ color: colors.inkMuted, fontSize: 13 }}>{item.description}</Text>
                ) : null}
                <Text style={{ color: colors.inkMuted, fontSize: 12 }}>{formatNotificationStamp(item.createdAt)}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      </BottomSheetPanel>
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  logoButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  side: { width: 44, height: 44 },
  clubSwitch: {
    position: "absolute",
    left: 72,
    right: 72,
    top: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  clubSwitchButton: {
    maxWidth: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  clubName: {
    position: "absolute",
    left: 72,
    right: 72,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  clubNameText: {
    flexShrink: 1,
    fontSize: 17,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  popover: { gap: 10, minWidth: 180, maxWidth: 280 },
  popoverRow: { gap: 2 },
  noteRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  noteDot: { width: 8, height: 8, marginTop: 6, borderRadius: 4 },
  noteText: { flex: 1, gap: 2 },
  clubSettings: { alignSelf: "flex-start" },
  /** Matches the header button inset (`header.paddingHorizontal`). */
  clubSheet: { paddingHorizontal: 12 },
  sheetBody: { gap: 8 },
  section: { fontSize: 16, fontWeight: "700", marginTop: 6 },
  results: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
