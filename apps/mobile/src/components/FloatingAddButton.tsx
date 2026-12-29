import { Menu } from "heroui-native";
import {
  CalendarPlus,
  CreditCardPlus,
  Megaphone,
  PackagePlus,
  Plane,
  Plus,
  RectangleCircle,
  TriangleAlert,
  UserRoundPlus,
} from "lucide-react-native";
import type { ComponentType } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { CreateAction } from "../createActions";
import { floatingAddBottom } from "../navigation/floatingAdd";
import { useTheme } from "../theme";
import { Button } from "../ui";

export type FloatingAction = CreateAction | "lineup";

const managerItems: {
  action: FloatingAction;
  label: string;
  icon: ComponentType<{ size?: number; color?: string }>;
}[] = [
  { action: "announcement", label: "New Announcement", icon: Megaphone },
  { action: "player", label: "New Player", icon: UserRoundPlus },
  { action: "event", label: "New Event", icon: CalendarPlus },
  { action: "transaction", label: "New Transaction", icon: CreditCardPlus },
  { action: "equipment", label: "New Equipment", icon: PackagePlus },
  { action: "lineup", label: "New Lineup", icon: RectangleCircle },
];

const playerItems: typeof managerItems = [
  { action: "injury", label: "Injury Report", icon: TriangleAlert },
  { action: "leave", label: "Leave Request", icon: Plane },
];

/** Plus button fixed at the lower right. Its menu replaces the page-level create buttons. */
export function FloatingAddButton({
  role,
  onSelect,
}: {
  role: "manager" | "player";
  onSelect: (action: FloatingAction) => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const items = role === "player" ? playerItems : managerItems;

  return (
    <View pointerEvents="box-none" style={styles.overlay}>
      <View style={[styles.fab, { bottom: floatingAddBottom(insets.bottom) }]}>
        <Menu>
          <Menu.Trigger asChild>
            <Button
              label="Add"
              icon={<Plus size={22} color={colors.onPrimary} />}
              onPress={() => undefined}
            />
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Overlay />
            <Menu.Content presentation="popover" placement="top" width={240} accessibilityLabel="Create">
              {items.map((item) => {
                const Icon = item.icon;
                return (
                  <Menu.Item
                    key={item.action}
                    accessibilityLabel={item.label}
                    onPress={() => onSelect(item.action)}
                  >
                    <Icon size={18} color={colors.ink} />
                    <Menu.ItemTitle>{item.label}</Menu.ItemTitle>
                  </Menu.Item>
                );
              })}
            </Menu.Content>
          </Menu.Portal>
        </Menu>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, zIndex: 20 },
  fab: { position: "absolute", right: 16 },
});
