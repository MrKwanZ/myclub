import type { Club } from "@myclub/shared";
import { Chip } from "heroui-native";
import { Settings } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { api } from "../api";
import { useSession } from "../session";
import { useTheme } from "../theme";
import { SettingsBackButton } from "../navigation/SettingsBackButton";
import { AvatarBadge, Banner, BottomSheetPanel, Button, LoadingView } from "../ui";
import { matchResultMark, recentMatchResults } from "../screens/recentMatchResults";

/** App header: club logo, centered club name, and the settings button. */
export function ClubHeader({
  title,
  onBack,
  onOpenSettings,
  onOpenClubSettings,
}: {
  /** Replaces the club header while a settings screen is open. */
  title?: string | null;
  onBack?: () => void;
  onOpenSettings: () => void;
  onOpenClubSettings: () => void;
}) {
  const session = useSession();
  const { colors } = useTheme();
  const clubName = session.activeClub?.name ?? "MyClub";
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [club, setClub] = useState<Club | null>(null);
  const [marks, setMarks] = useState<ReturnType<typeof matchResultMark>[]>([]);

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

  function openClubSettings() {
    setOpen(false);
    onOpenClubSettings();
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
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          pointerEvents="none"
          style={[styles.clubName, { color: colors.ink }]}
        >
          {clubName}
        </Text>
        <Button
          label="Settings"
          kind="ghost"
          icon={<Settings size={22} color={colors.ink} />}
          onPress={onOpenSettings}
        />
      </View>

      <BottomSheetPanel
        visible={open}
        title={clubName}
        onClose={() => setOpen(false)}
        leading={
          <Button
            label="Club Settings"
            kind="ghost"
            onPress={openClubSettings}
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
  clubName: {
    position: "absolute",
    left: 72,
    right: 72,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  clubSettings: { alignSelf: "flex-start" },
  sheetBody: { gap: 8 },
  section: { fontSize: 16, fontWeight: "700", marginTop: 6 },
  results: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
