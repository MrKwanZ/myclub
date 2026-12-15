import { settingsHeaderTitle } from "../navigation/settingsHeaderTitle";

describe("settingsHeaderTitle", () => {
  it("uses Settings on the settings page and the page name on each setting", () => {
    expect(settingsHeaderTitle("SettingsHome")).toBe("Settings");
    expect(settingsHeaderTitle("AccountSettings")).toBe("Account");
    expect(settingsHeaderTitle("ClubSettings")).toBe("Club");
    expect(settingsHeaderTitle("Appearance")).toBe("Appearance");
    expect(settingsHeaderTitle("AttendanceAlert")).toBe("Attendance alert");
    expect(settingsHeaderTitle("HomeTabs")).toBeNull();
    expect(settingsHeaderTitle(undefined)).toBeNull();
  });
});