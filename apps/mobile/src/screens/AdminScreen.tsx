import {
  adminClubPatchSchema,
  adminRoles,
  adminUserPatchSchema,
  formatDateTime,
  roleLabel,
  type AdminClubRow,
  type AdminUserRow,
} from "@myclub/shared";
import { ArrowRight, Edit2, Trash2 } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { ApiError, api } from "../api";
import { useSession } from "../session";
import { useTheme } from "../theme";
import {
  Banner,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  ModalSheet,
  OptionChips,
  Pill,
  SegmentedControl,
} from "../ui";

export function AdminScreen() {
  const session = useSession();
  const { colors } = useTheme();
  const [tab, setTab] = useState<"users" | "clubs">("users");
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [clubs, setClubs] = useState<AdminClubRow[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [editingUser, setEditingUser] = useState<AdminUserRow | null>(null);
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [userRole, setUserRole] = useState<string>("player");
  const [userClubId, setUserClubId] = useState("");

  const [editingClub, setEditingClub] = useState<AdminClubRow | null>(null);
  const [clubName, setClubName] = useState("");

  const [deletingUser, setDeletingUser] = useState<AdminUserRow | null>(null);
  const [deletingClub, setDeletingClub] = useState<AdminClubRow | null>(null);

  const [modalError, setModalError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const load = useCallback(async () => {
    if (!session.token) return;
    const [uRes, cRes] = await Promise.all([
      api.adminUsers(session.token),
      api.adminClubs(session.token),
    ]);
    setUsers(uRes.users);
    setClubs(cRes.clubs);
  }, [session.token]);

  useEffect(() => {
    setError(null);
    load().catch((err) => setError(err instanceof Error ? err.message : "Could not load admin panel."));
  }, [load]);

  function openEditUser(row: AdminUserRow) {
    setEditingUser(row);
    setUserName(row.name);
    setUserEmail(row.email);
    setUserRole(row.role);
    setUserClubId(row.clubId);
    setModalError(null);
  }

  async function saveUser() {
    if (!session.token || !editingUser) return;
    setModalError(null);
    const checked = adminUserPatchSchema.safeParse({
      membershipId: editingUser.membershipId,
      name: userName,
      email: userEmail,
      role: userRole,
      clubId: userClubId,
    });
    if (!checked.success) {
      setModalError(checked.error.issues[0]?.message ?? "Check user fields.");
      return;
    }
    setPending(true);
    try {
      const res = await api.updateAdminUser(session.token, editingUser.userId, checked.data);
      setUsers(res.users);
      setEditingUser(null);
      setNotice("User updated.");
      await session.refreshUser();
    } catch (err) {
      setModalError(err instanceof ApiError ? err.message : "Could not update user.");
    } finally {
      setPending(false);
    }
  }

  async function deleteUser() {
    if (!session.token || !deletingUser) return;
    setPending(true);
    try {
      await api.deleteAdminUser(session.token, deletingUser.userId);
      setDeletingUser(null);
      setNotice("User deleted.");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete user.");
      setDeletingUser(null);
    } finally {
      setPending(false);
    }
  }

  async function saveClub() {
    if (!session.token || !editingClub) return;
    setModalError(null);
    const checked = adminClubPatchSchema.safeParse({ name: clubName });
    if (!checked.success) {
      setModalError(checked.error.issues[0]?.message ?? "Check club name.");
      return;
    }
    setPending(true);
    try {
      const res = await api.updateAdminClub(session.token, editingClub.id, checked.data);
      setClubs(res.clubs);
      setEditingClub(null);
      setNotice("Club updated.");
      await session.refreshUser();
    } catch (err) {
      setModalError(err instanceof ApiError ? err.message : "Could not update club.");
    } finally {
      setPending(false);
    }
  }

  async function deleteClub() {
    if (!session.token || !deletingClub) return;
    setPending(true);
    try {
      await api.deleteAdminClub(session.token, deletingClub.id);
      setDeletingClub(null);
      setNotice("Club deleted.");
      await load();
      await session.refreshUser();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete club.");
      setDeletingClub(null);
    } finally {
      setPending(false);
    }
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.canvasSoft }}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            load().finally(() => setRefreshing(false));
          }}
        />
      }
    >
      <Text style={[styles.title, { color: colors.ink }]}>Super Admin</Text>
      <SegmentedControl
        value={tab}
        onChange={setTab}
        options={[
          { value: "users", label: `Users (${users.length})` },
          { value: "clubs", label: `Clubs (${clubs.length})` },
        ]}
      />

      {error ? <Banner text={error} /> : null}
      {notice ? <Banner text={notice} ok /> : null}

      {tab === "users" ? (
        users.length === 0 ? (
          <EmptyState title="No users found" />
        ) : (
          users.map((row) => (
            <Card key={row.id}>
              <View style={styles.spread}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: colors.ink, fontSize: 15, fontWeight: "700" }}>{row.name}</Text>
                  <Text style={{ color: colors.inkMuted, fontSize: 13 }}>{row.email}</Text>
                  <Text style={{ color: colors.inkSecondary, fontSize: 12 }}>
                    Club: {row.clubName || "—"}
                    {row.lastLoginAt ? ` · Last login ${formatDateTime(row.lastLoginAt)}` : ""}
                  </Text>
                </View>
                <Pill text={roleLabel(row.role)} tone={row.role === "admin" ? "admin" : "primary"} />
              </View>
              <View style={styles.row}>
                <Button
                  label="Edit"
                  kind="utility"
                  compact
                  icon={<Edit2 size={13} color={colors.ink} />}
                  onPress={() => openEditUser(row)}
                />
                <Button
                  label="Delete"
                  kind="ghost"
                  compact
                  icon={<Trash2 size={13} color={colors.danger} />}
                  onPress={() => setDeletingUser(row)}
                />
              </View>
            </Card>
          ))
        )
      ) : clubs.length === 0 ? (
        <EmptyState title="No clubs found" />
      ) : (
        clubs.map((club) => (
          <Card key={club.id}>
            <View style={styles.spread}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: colors.ink, fontSize: 16, fontWeight: "700" }}>{club.name}</Text>
                <Text style={{ color: colors.inkMuted, fontSize: 12 }}>
                  Created {formatDateTime(club.createdAt)}
                </Text>
              </View>
              {session.clubId === club.id ? <Pill text="Active" tone="success" /> : null}
            </View>
            <View style={styles.row}>
              <Button
                label="Open Club"
                kind="utility"
                compact
                icon={<ArrowRight size={13} color={colors.ink} />}
                onPress={() => {
                  void session.setClubId(club.id);
                  setNotice(`Switched to ${club.name}.`);
                }}
              />
              <Button
                label="Rename"
                kind="utility"
                compact
                icon={<Edit2 size={13} color={colors.ink} />}
                onPress={() => {
                  setEditingClub(club);
                  setClubName(club.name);
                  setModalError(null);
                }}
              />
              <Button
                label="Delete"
                kind="ghost"
                compact
                icon={<Trash2 size={13} color={colors.danger} />}
                onPress={() => setDeletingClub(club)}
              />
            </View>
          </Card>
        ))
      )}

      <ModalSheet
        visible={Boolean(editingUser)}
        title="Edit User"
        onClose={() => setEditingUser(null)}
        footer={
          <>
            <Button label="Cancel" kind="utility" onPress={() => setEditingUser(null)} style={{ flex: 1 }} />
            <Button
              label={pending ? "Saving…" : "Save"}
              disabled={pending}
              onPress={() => void saveUser()}
              style={{ flex: 1 }}
            />
          </>
        }
      >
        {modalError ? <Banner text={modalError} /> : null}
        <Field label="Name" value={userName} onChangeText={setUserName} />
        <Field label="Email" value={userEmail} onChangeText={setUserEmail} autoCapitalize="none" keyboardType="email-address" />
        <OptionChips
          label="Role"
          value={userRole}
          onChange={setUserRole}
          options={adminRoles.map((r) => ({ value: r, label: roleLabel(r) }))}
        />
        <OptionChips
          label="Club"
          value={userClubId}
          onChange={setUserClubId}
          options={clubs.map((c) => ({ value: c.id, label: c.name }))}
        />
      </ModalSheet>

      <ModalSheet
        visible={Boolean(editingClub)}
        title="Rename Club"
        onClose={() => setEditingClub(null)}
        footer={
          <>
            <Button label="Cancel" kind="utility" onPress={() => setEditingClub(null)} style={{ flex: 1 }} />
            <Button
              label={pending ? "Saving…" : "Save"}
              disabled={pending}
              onPress={() => void saveClub()}
              style={{ flex: 1 }}
            />
          </>
        }
      >
        {modalError ? <Banner text={modalError} /> : null}
        <Field label="Club Name" value={clubName} onChangeText={setClubName} />
      </ModalSheet>

      <ConfirmDialog
        visible={Boolean(deletingUser)}
        title="Delete user?"
        message={`Delete ${deletingUser?.name ?? "this user"} (${deletingUser?.email ?? ""})?`}
        confirmLabel="Delete"
        danger
        pending={pending}
        onCancel={() => setDeletingUser(null)}
        onConfirm={() => void deleteUser()}
      />

      <ConfirmDialog
        visible={Boolean(deletingClub)}
        title="Delete club?"
        message={`Delete club "${deletingClub?.name ?? ""}" and its data?`}
        confirmLabel="Delete"
        danger
        pending={pending}
        onCancel={() => setDeletingClub(null)}
        onConfirm={() => void deleteClub()}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 36 },
  spread: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  row: { flexDirection: "row", gap: 8, alignItems: "center", flexWrap: "wrap" },
  title: { fontSize: 32, fontWeight: "700", letterSpacing: -0.96 },
});
