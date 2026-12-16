import type { NotificationVariant } from "@myclub/shared";
import type { ThemeColors } from "../theme";

/** Same stamp the web notification list uses: day, short month, and 24-hour time. */
export function formatNotificationStamp(iso: string) {
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Dot color for a toast variant, matching the web notification list. */
export function notificationDotColor(
  variant: NotificationVariant,
  colors: Pick<ThemeColors, "green" | "danger" | "orange" | "inkFaint">,
) {
  if (variant === "success") return colors.green;
  if (variant === "danger") return colors.danger;
  if (variant === "warning") return colors.orange;
  return colors.inkFaint;
}
