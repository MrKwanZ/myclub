export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
  Privacy: undefined;
};

export type PlayerTabParamList = {
  PlayDashboard: undefined;
  PlayerCalendar: { date?: string } | undefined;
  PlayerAttendance: undefined;
  PlayerMore: undefined;
};

export type PlayerMoreStackParamList = {
  MoreHome: undefined;
  AccountSettings: undefined;
  CreateClub: undefined;
  Privacy: undefined;
};

export type ManagerTabParamList = {
  ManagerDashboard: undefined;
  RosterStack: undefined;
  ManagerCalendar: { date?: string } | undefined;
  Lineup: undefined;
  ManagerMore: undefined;
};

export type RosterStackParamList = {
  RosterList: undefined;
  PlayerDetail: { playerId: string };
};

export type ManagerMoreStackParamList = {
  MoreHome: undefined;
  Matches: undefined;
  ManagerAttendance: undefined;
  Finance: undefined;
  Inventory: undefined;
  ClubSettings: undefined;
  AccountSettings: undefined;
  CreateClub: undefined;
  Admin: undefined;
  Privacy: undefined;
};
