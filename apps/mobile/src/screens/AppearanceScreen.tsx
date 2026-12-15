import { ScrollView, StyleSheet, Text, View } from "react-native";
import { ControlField, Description, Label } from "heroui-native";
import { useTheme } from "../theme";

/** Light and dark appearance. The switch selects dark mode. */
export function AppearanceScreen() {
  const { colors, isDark, setMode } = useTheme();

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.canvasSoft }} contentContainerStyle={styles.content}>
      <Text style={[styles.title, { color: colors.ink }]}>Appearance</Text>
      <ControlField
        accessibilityLabel="Dark mode"
        isSelected={isDark}
        onSelectedChange={(selected) => void setMode(selected ? "dark" : "light")}
      >
        <View style={styles.copy}>
          <Label>Dark mode</Label>
          <Description>Switch between light and dark theme.</Description>
        </View>
        <ControlField.Indicator />
      </ControlField>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 16, paddingBottom: 40 },
  title: { fontSize: 32, fontWeight: "700", letterSpacing: -0.96 },
  copy: { flex: 1, gap: 2 },
});
