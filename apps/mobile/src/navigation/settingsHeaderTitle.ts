const settingsTitles: Record<string, string> = {
  SettingsHome: "Settings",
  AccountSettings: "Account",
  ClubSettings: "Club",
  AttendanceAlert: "Attendance alert",
  Appearance: "Appearance",
  Matches: "Matches",
  ManagerAttendance: "Attendance",
  PlayerAttendance: "Attendance",
  Lineup: "Lineup",
  CreateClub: "Create Club",
  Admin: "Super Admin",
  Privacy: "Privacy Policy",
};

/** Header label for a settings screen. Main tabs keep the club header. */
export function settingsHeaderTitle(routeName: string | undefined) {
  if (!routeName) return null;
  return settingsTitles[routeName] ?? null;
}
