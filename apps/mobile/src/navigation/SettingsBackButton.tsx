import { ChevronLeft } from "lucide-react-native";
import { Button } from "../ui";

/** Icon-only return control for screens opened from Settings. */
export function SettingsBackButton({ color, onPress }: { color: string; onPress: () => void }) {
  return (
    <Button
      label="Back"
      kind="ghost"
      compact
      icon={<ChevronLeft size={22} color={color} />}
      onPress={onPress}
    />
  );
}
