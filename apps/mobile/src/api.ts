import type {
  AdminClubRow,
  AdminUserRow,
  Announcement,
  AttendanceRow,
  AuthUser,
  Club,
  ClubEvent,
  ClubImport,
  ClubImportResult,
  ClubWrite,
  Dashboard,
  EventWrite,
  InventoryItem,
  InventoryWrite,
  LineupWrite,
  MyAttendanceRecord,
  NotificationItem,
  NotificationWrite,
  Player,
  PlayerDetail,
  PlayerSummary,
  PlayerWrite,
  StatusNotice,
  Transaction,
  TransactionWrite,
} from "@myclub/shared";
import { Platform } from "react-native";
import { apiBase } from "./apiBase";

export { apiBase } from "./apiBase";

function unreachableServerMessage(): string {
  return `Can't reach the server at ${apiBase()}. Start the API on your computer (npm run dev:api) and use the same Wi‑Fi as this device.`;
}

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface MobileFileUpload {
  uri: string;
  name: string;
  type: string;
}

async function request<T>(path: string, opts: { method?: string; token?: string | null; body?: unknown } = {}) {
  let response: Response;
  try {
    response = await fetch(`${apiBase()}${path}`, {
      method: opts.method ?? (opts.body === undefined ? "GET" : "POST"),
      headers: {
        ...(opts.body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
      },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
  } catch {
    throw new ApiError(0, unreachableServerMessage());
  }
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new ApiError(response.status, data.error ?? "Request failed.");
  return data as T;
}

async function uploadFile<T>(
  path: string,
  token: string,
  file: MobileFileUpload,
  fallbackError: string,
): Promise<T> {
  let response: Response;
  const body = new FormData();
  if (Platform.OS === "web" && file.uri.startsWith("data:")) {
    const blob = await (await fetch(file.uri)).blob();
    body.append("file", blob, file.name);
  } else {
    body.append("file", {
      uri: file.uri,
      name: file.name,
      type: file.type,
    } as unknown as Blob);
  }
  try {
    response = await fetch(`${apiBase()}${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body,
    });
  } catch {
    throw new ApiError(0, unreachableServerMessage());
  }
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new ApiError(response.status, data.error ?? fallbackError);
  return data as T;
}

export const api = {
  // Auth & Profile
  register(body: { email: string; name: string; password: string }) {
    return request<{ user: AuthUser }>("/auth/register", { method: "POST", body });
  },
  login(body: { email: string; password: string }) {
    return request<{ token: string; user: AuthUser }>("/auth/login", { method: "POST", body });
  },
  me(token: string) {
    return request<{ user: AuthUser }>("/auth/me", { token });
  },
  updateProfile(token: string, body: { name: string; contact: string; avatarUrl?: string }) {
    return request<{ user: AuthUser }>("/auth/me", { method: "PATCH", token, body });
  },
  changePassword(token: string, body: { currentPassword: string; newPassword: string }) {
    return request<{ ok: true }>("/auth/password", { method: "POST", token, body });
  },
  uploadAvatar(token: string, file: MobileFileUpload, options?: { commit?: boolean }) {
    const commit = options?.commit === false ? "?commit=0" : "";
    return uploadFile<{ avatarUrl?: string; user?: AuthUser }>(
      `/auth/avatar${commit}`,
      token,
      file,
      "Could not upload the photo.",
    );
  },

  // Clubs & Media
  createClub(token: string, body: ClubWrite) {
    return request<{ club: Club; user: AuthUser }>("/clubs", { method: "POST", token, body });
  },
  importClubData(token: string, clubId: string, body: ClubImport) {
    return request<ClubImportResult>(`/clubs/${clubId}/import`, { method: "POST", token, body });
  },
  club(token: string, clubId: string) {
    return request<{ club: Club }>(`/clubs/${clubId}`, { token });
  },
  updateClub(
    token: string,
    clubId: string,
    body: Partial<ClubWrite> & {
      logoUrl?: string;
      jerseys?: string[];
      attendanceAlertEnabled?: boolean;
      attendanceAlertPercent?: number | null;
    },
  ) {
    return request<{ club: Club }>(`/clubs/${clubId}`, { method: "PATCH", token, body });
  },
  uploadLogo(token: string, clubId: string, file: MobileFileUpload, options?: { commit?: boolean }) {
    const commit = options?.commit === false ? "?commit=0" : "";
    return uploadFile<{ club?: Club; logoUrl?: string }>(
      `/clubs/${clubId}/logo${commit}`,
      token,
      file,
      "Could not upload the logo.",
    );
  },
  uploadJersey(token: string, clubId: string, file: MobileFileUpload, options?: { commit?: boolean }) {
    const commit = options?.commit === false ? "?commit=0" : "";
    return uploadFile<{ club?: Club; jerseyUrl?: string }>(
      `/clubs/${clubId}/jerseys${commit}`,
      token,
      file,
      "Could not upload the jersey.",
    );
  },

  // Dashboard
  dashboard(token: string, clubId: string) {
    return request<Dashboard>(`/clubs/${clubId}/dashboard`, { token });
  },

  // Players
  players(token: string, clubId: string) {
    return request<{ players: Player[] }>(`/clubs/${clubId}/players`, { token });
  },
  player(token: string, clubId: string, playerId: string) {
    return request<{ player: PlayerDetail }>(`/clubs/${clubId}/players/${playerId}`, { token });
  },
  createPlayer(token: string, clubId: string, body: PlayerWrite) {
    return request<{ player: Player }>(`/clubs/${clubId}/players`, { method: "POST", token, body });
  },
  updatePlayer(token: string, clubId: string, playerId: string, body: Partial<PlayerWrite>) {
    return request<{ player: Player }>(`/clubs/${clubId}/players/${playerId}`, { method: "PATCH", token, body });
  },
  deletePlayer(token: string, clubId: string, playerId: string) {
    return request<{ ok: true }>(`/clubs/${clubId}/players/${playerId}`, { method: "DELETE", token });
  },
  createPlayerAccount(token: string, clubId: string, playerId: string, body: { email: string; password?: string }) {
    return request<{ player: Player; linkedExisting: boolean }>(`/clubs/${clubId}/players/${playerId}/account`, {
      method: "POST",
      token,
      body,
    });
  },

  // Events & Lineups
  events(token: string, clubId: string, query: Record<string, string> = {}) {
    const params = new URLSearchParams(query);
    const queryString = params.toString();
    const suffix = queryString ? `?${queryString}` : "";
    return request<{ events: ClubEvent[]; playerLinked?: boolean }>(`/clubs/${clubId}/events${suffix}`, {
      token,
    });
  },
  createEvent(token: string, clubId: string, body: EventWrite) {
    return request<{ event: ClubEvent }>(`/clubs/${clubId}/events`, { method: "POST", token, body });
  },
  updateEvent(token: string, clubId: string, eventId: string, body: Partial<EventWrite>) {
    return request<{ event: ClubEvent }>(`/clubs/${clubId}/events/${eventId}`, { method: "PATCH", token, body });
  },
  deleteEvent(token: string, clubId: string, eventId: string) {
    return request<{ ok: true }>(`/clubs/${clubId}/events/${eventId}`, { method: "DELETE", token });
  },
  saveEventLineup(token: string, clubId: string, eventId: string, body: LineupWrite) {
    return request<{ event: ClubEvent }>(`/clubs/${clubId}/events/${eventId}/lineup`, {
      method: "PUT",
      token,
      body,
    });
  },

  // Attendance
  attendance(token: string, clubId: string, eventId: string) {
    return request<{ attendance: AttendanceRow[] }>(`/clubs/${clubId}/events/${eventId}/attendance`, { token });
  },
  setAttendance(
    token: string,
    clubId: string,
    eventId: string,
    body: { playerId: string; status: string } | { status: "present" | "absent" | "maybe" },
  ) {
    return request<{ attendance: { status: string; recordedBy: string | null } }>(
      `/clubs/${clubId}/events/${eventId}/attendance`,
      { method: "PUT", token, body },
    );
  },

  // Player self-service
  myAttendance(token: string, clubId: string) {
    return request<{ records: MyAttendanceRecord[] }>(`/clubs/${clubId}/me/attendance`, { token });
  },
  mySummary(token: string, clubId: string) {
    return request<PlayerSummary>(`/clubs/${clubId}/me/summary`, { token });
  },
  reportStatus(
    token: string,
    clubId: string,
    body:
      | { kind: "injury"; injuryArea: string; expectedReturnDate: string; remarks?: string }
      | { kind: "leave"; leaveStart: string; leaveEnd: string; leaveReason?: string },
  ) {
    return request<{ player: Player }>(`/clubs/${clubId}/me/status`, { method: "POST", token, body });
  },

  // Notifications, Announcements & Alerts
  attendanceAlerts(token: string) {
    return request<{ alerts: { clubId: string; message: string }[] }>("/me/attendance-alerts", { token });
  },
  announcements(token: string) {
    return request<{ announcements: Announcement[] }>("/me/announcements", { token });
  },
  readAnnouncements(token: string, ids: string[]) {
    return request<{ ok: true }>("/me/announcements/read", { method: "POST", token, body: { ids } });
  },
  createAnnouncement(token: string, clubId: string, body: { title: string; content: string }) {
    return request<{ announcement: Announcement }>(`/clubs/${clubId}/announcements`, {
      method: "POST",
      token,
      body,
    });
  },
  statusNotices(token: string) {
    return request<{ notices: StatusNotice[] }>("/me/status-notices", { token });
  },
  readStatusNotices(token: string, ids: string[]) {
    return request<{ ok: true }>("/me/status-notices/read", { method: "POST", token, body: { ids } });
  },
  notifications(token: string, clubId: string | null) {
    const suffix = clubId ? `?clubId=${encodeURIComponent(clubId)}` : "";
    return request<{ notifications: NotificationItem[] }>(`/me/notifications${suffix}`, { token });
  },
  recordNotification(token: string, body: NotificationWrite) {
    return request<{ notification: NotificationItem }>("/me/notifications", { method: "POST", token, body });
  },

  // Finance
  transactions(token: string, clubId: string) {
    return request<{ balance: string; transactions: Transaction[] }>(`/clubs/${clubId}/transactions`, { token });
  },
  createTransaction(token: string, clubId: string, body: TransactionWrite) {
    return request<{ transaction: Transaction; balance: string }>(`/clubs/${clubId}/transactions`, {
      method: "POST",
      token,
      body,
    });
  },
  updateTransaction(token: string, clubId: string, transactionId: string, body: TransactionWrite) {
    return request<{ transaction: Transaction; balance: string }>(`/clubs/${clubId}/transactions/${transactionId}`, {
      method: "PATCH",
      token,
      body,
    });
  },
  deleteTransaction(token: string, clubId: string, transactionId: string) {
    return request<{ ok: true; balance: string }>(`/clubs/${clubId}/transactions/${transactionId}`, {
      method: "DELETE",
      token,
    });
  },

  // Inventory
  inventory(token: string, clubId: string) {
    return request<{ items: InventoryItem[] }>(`/clubs/${clubId}/inventory`, { token });
  },
  createInventoryItem(token: string, clubId: string, body: InventoryWrite) {
    return request<{ item: InventoryItem }>(`/clubs/${clubId}/inventory`, {
      method: "POST",
      token,
      body,
    });
  },
  updateInventoryItem(token: string, clubId: string, itemId: string, body: InventoryWrite) {
    return request<{ item: InventoryItem }>(`/clubs/${clubId}/inventory/${itemId}`, {
      method: "PATCH",
      token,
      body,
    });
  },
  deleteInventoryItem(token: string, clubId: string, itemId: string) {
    return request<{ ok: true }>(`/clubs/${clubId}/inventory/${itemId}`, {
      method: "DELETE",
      token,
    });
  },

  // Super Admin
  adminUsers(token: string) {
    return request<{ users: AdminUserRow[] }>("/admin/users", { token });
  },
  updateAdminUser(
    token: string,
    userId: string,
    body: { membershipId?: string | null; name: string; email: string; role: string; clubId: string },
  ) {
    return request<{ users: AdminUserRow[] }>(`/admin/users/${userId}`, { method: "PATCH", token, body });
  },
  deleteAdminUser(token: string, userId: string) {
    return request<{ ok: true }>(`/admin/users/${userId}`, { method: "DELETE", token });
  },
  adminClubs(token: string) {
    return request<{ clubs: AdminClubRow[] }>("/admin/clubs", { token });
  },
  updateAdminClub(token: string, clubId: string, body: { name: string }) {
    return request<{ clubs: AdminClubRow[] }>(`/admin/clubs/${clubId}`, { method: "PATCH", token, body });
  },
  deleteAdminClub(token: string, clubId: string) {
    return request<{ ok: true }>(`/admin/clubs/${clubId}`, { method: "DELETE", token });
  },
};
