import { lightColors } from "../theme";
import { formatNotificationStamp, notificationDotColor } from "../components/notificationToast";

describe("notification toasts", () => {
  it("formats a timestamp as day, short month, and 24-hour time", () => {
    const iso = "2026-12-16T08:05:00.000Z";
    const date = new Date(iso);
    const stamp = formatNotificationStamp(iso);

    expect(stamp).toContain(String(date.getDate()));
    expect(stamp).toContain(date.toLocaleString("en-GB", { month: "short" }));
    expect(stamp).toMatch(/\d{2}:\d{2}/);
    expect(stamp).toBe(
      date.toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }),
    );
  });

  it("colors the dot from the toast variant", () => {
    expect(notificationDotColor("success", lightColors)).toBe(lightColors.green);
    expect(notificationDotColor("warning", lightColors)).toBe(lightColors.orange);
    expect(notificationDotColor("danger", lightColors)).toBe(lightColors.danger);
    expect(notificationDotColor("default", lightColors)).toBe(lightColors.inkFaint);
  });
});
