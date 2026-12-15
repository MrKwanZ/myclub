import { roleLabel } from "@myclub/shared";
import {
  ArrowLeftRight,
  Bell,
  CircleCheckBig,
  CirclePlus,
  CircleUserRound,
  House,
  LogOut,
  Palette,
  Shield,
  Trophy,
} from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { ListGroup, Separator } from "heroui-native";
import { useSession } from "../session";
import { useTheme } from "../theme";
import { BottomSheetPanel, Button } from "../ui";

export type SettingsLinks = {
  onOpenAccount: () => void;
  onOpenClub: () => void;
  onOpenAttendanceAlert: () => void;
  onOpenAppearance: () => void;
  onOpenMatches: () => void;
  onOpenAttendance: () => void;
  onCreateClub: () => void;
  onOpenNotifications?: () => void;
  onOpenAdmin?: () => void;
  onOpenPrivacy?: () => void;
};

type SettingsRow = {
  label: string;
  icon: ReactNode;
  onPress: () => void;
};

/** Settings home: grouped destinations, club switching, and sign out. */
export function SettingsScreen(links: SettingsLinks) {
  const session = useSession();
  const { colors } = useTheme();
  const [clubsOpen, setClubsOpen] = useState(false);
  const iconColor = colors.ink;

  const you: SettingsRow[] = [];
  if (links.onOpenNotifications) {
    you.push({
      label: "Notifications",
      icon: <Bell size={22} color={iconColor} />,
      onPress: links.onOpenNotifications,
    });
  }
  you.push(
    {
      label: "Account",
      icon: <CircleUserRound size={22} color={iconColor} />,
      onPress: links.onOpenAccount,
    },
    {
      label: "Club",
      icon: <House size={22} color={iconColor} />,
      onPress: links.onOpenClub,
    },
    {
      label: "Attendance alert",
      icon: <Bell size={22} color={iconColor} />,
      onPress: links.onOpenAttendanceAlert,
    },
  );

  const tools: SettingsRow[] = [];
  if (links.onOpenAdmin) {
    tools.push({ label: "Super Admin", icon: <Shield size={22} color={iconColor} />, onPress: links.onOpenAdmin });
  }
  if (links.onOpenPrivacy) {
    tools.push({
      label: "Privacy Policy",
      icon: <Shield size={22} color={iconColor} />,
      onPress: links.onOpenPrivacy,
    });
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.canvasSoft }}
      contentContainerStyle={styles.content}
    >
      <SettingsGroup label="You" items={you} />

      <SettingsGroup
        label="Personalization"
        items={[
          {
            label: "Appearance",
            icon: <Palette size={22} color={iconColor} />,
            onPress: links.onOpenAppearance,
          },
        ]}
      />

      <SettingsGroup
        label="Stats"
        items={[
          {
            label: "Matches",
            icon: <Trophy size={22} color={iconColor} />,
            onPress: links.onOpenMatches,
          },
          {
            label: "Attendance",
            icon: <CircleCheckBig size={22} color={iconColor} />,
            onPress: links.onOpenAttendance,
          },
        ]}
      />

      <SettingsGroup
        label="Account"
        items={[
          {
            label: "Switch Clubs",
            icon: <ArrowLeftRight size={22} color={iconColor} />,
            onPress: () => setClubsOpen(true),
          },
        ]}
      />

      {tools.length > 0 ? <SettingsGroup label="Tools" items={tools} /> : null}

      <Button
        label="Sign Out"
        kind="danger"
        icon={<LogOut size={18} color={colors.danger} />}
        iconPlacement="leading"
        onPress={() => void session.signOut()}
      />

      <BottomSheetPanel
        visible={clubsOpen}
        title="Switch Clubs"
        onClose={() => setClubsOpen(false)}
      >
        <ListGroup accessibilityLabel="Your clubs">
          {session.clubOptions.map((club, index) => {
            const active = club.clubId === session.clubId;
            return (
              <View key={club.clubId}>
                {index > 0 ? <Separator /> : null}
                <ListGroup.Item
                  accessibilityLabel={club.name}
                  onPress={() => {
                    void session.setClubId(club.clubId);
                    setClubsOpen(false);
                  }}
                >
                  <ListGroup.ItemContent>
                    <ListGroup.ItemTitle>{club.name}</ListGroup.ItemTitle>
                    <ListGroup.ItemDescription>{roleLabel(club.role)}</ListGroup.ItemDescription>
                  </ListGroup.ItemContent>
                  {active ? (
                    <ListGroup.ItemSuffix>
                      <Text style={{ color: colors.primary, fontWeight: "700" }}>Active</Text>
                    </ListGroup.ItemSuffix>
                  ) : (
                    <ListGroup.ItemSuffix />
                  )}
                </ListGroup.Item>
              </View>
            );
          })}
        </ListGroup>
        <Button
          label="Create Club"
          kind="utility"
          icon={<CirclePlus size={18} color={colors.ink} />}
          iconPlacement="leading"
          onPress={() => {
            setClubsOpen(false);
            links.onCreateClub();
          }}
        />
      </BottomSheetPanel>
    </ScrollView>
  );
}

function SettingsGroup({ label, items }: { label: string; items: SettingsRow[] }) {
  const { colors } = useTheme();
  return (
    <View style={styles.group}>
      <Text accessibilityRole="header" style={[styles.groupLabel, { color: colors.inkMuted }]}>
        {label}
      </Text>
      <ListGroup accessibilityLabel={label}>
        {items.map((item, index) => (
          <View key={item.label}>
            {index > 0 ? <Separator /> : null}
            <ListGroup.Item accessibilityLabel={item.label} onPress={item.onPress}>
              {item.icon ? <ListGroup.ItemPrefix>{item.icon}</ListGroup.ItemPrefix> : null}
              <ListGroup.ItemContent>
                <ListGroup.ItemTitle>{item.label}</ListGroup.ItemTitle>
              </ListGroup.ItemContent>
              <ListGroup.ItemSuffix />
            </ListGroup.Item>
          </View>
        ))}
      </ListGroup>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 18, paddingBottom: 40 },
  group: { gap: 8 },
  groupLabel: { fontSize: 13, fontWeight: "600", marginLeft: 8 },
});
