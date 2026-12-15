import type { NavigatorScreenParams } from "@react-navigation/native";

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
  Privacy: undefined;
};

export type PlayerTabParamList = {
  PlayDashboard: undefined;
  PlayerCalendar: { date?: string } | undefined;
};

export type ManagerTabParamList = {
  ManagerDashboard: undefined;
  RosterStack: NavigatorScreenParams<RosterStackParamList> | undefined;
  ManagerCalendar: { date?: string } | undefined;
  Finance: undefined;
  Inventory: undefined;
};

/** Screens either role can open from the shared header and settings stack. */
export type HomeTabParamList = PlayerTabParamList & ManagerTabParamList;

export type ClubStackParamList = {
  HomeTabs: NavigatorScreenParams<HomeTabParamList>;
  SettingsHome: undefined;
  AccountSettings: undefined;
  ClubSettings: undefined;
  AttendanceAlert: undefined;
  Appearance: undefined;
  Matches: undefined;
  ManagerAttendance: undefined;
  PlayerAttendance: undefined;
  CreateClub: undefined;
  Admin: undefined;
  Privacy: undefined;
  Lineup: undefined;
};

export type RosterStackParamList = {
  RosterList: undefined;
  PlayerDetail: { playerId: string };
};
