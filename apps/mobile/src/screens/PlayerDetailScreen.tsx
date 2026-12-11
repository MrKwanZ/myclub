import {
  canonicalPosition,
  effectivePlayerStatus,
  playerAccountSchema,
  playerPatchSchema,
  playerPositions,
  playerStatuses,
  playerStatusLabel,
  type PlayerDetail,
  type PlayerStatus,
} from "@myclub/shared";
import { Edit2, Link2, Trash2 } from "lucide-react-native";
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
  Field,
  LoadingView,
  ModalSheet,
  OptionChips,
  Pill,
} from "../ui";

export function PlayerDetailScreen({
  playerId,
  onDeleted,
}: {
  playerId: string;
  onDeleted?: () => void;
}) {
  const session = useSession();
  const { colors } = useTheme();
  const [player, setPlayer] = useState<PlayerDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Edit fields
  const [name, setName] = useState("");
  const [position, setPosition] = useState("");
  const [shirtNumber, setShirtNumber] = useState("");
  const [contact, setContact] = useState("");
  const [status, setStatus] = useState<PlayerStatus>("active");
  const [goals, setGoals] = useState("0");
  const [assists, setAssists] = useState("0");
  const [yellowCards, setYellowCards] = useState("0");
  const [redCards, setRedCards] = useState("0");
  const [playedMinutes, setPlayedMinutes] = useState("0");
  const [saves, setSaves] = useState("0");
  const [comments, setComments] = useState("");
  const [performanceGoals, setPerformanceGoals] = useState("");
  const [injuryArea, setInjuryArea] = useState("");
  const [expectedReturnDate, setExpectedReturnDate] = useState("");
  const [leaveStart, setLeaveStart] = useState("");
  const [leaveEnd, setLeaveEnd] = useState("");

  // Account link fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const load = useCallback(async () => {
    if (!session.token || !session.clubId) return;
    const res = await api.player(session.token, session.clubId, playerId);
    setPlayer(res.player);
  }, [session.token, session.clubId, playerId]);

  useEffect(() => {
    setLoading(true);
    setError(null);
    load()
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load player."))
      .finally(() => setLoading(false));
  }, [load]);

  function openEdit() {
    if (!player) return;
    setName(player.name);
    setPosition(canonicalPosition(player.position) || "Midfielder");
    setShirtNumber(player.shirtNumber != null ? String(player.shirtNumber) : "");
    setContact(player.contact);
    setStatus(player.status);
    setGoals(String(player.goals));
    setAssists(String(player.assists));
    setYellowCards(String(player.yellowCards));
    setRedCards(String(player.redCards));
    setPlayedMinutes(String(player.playedMinutes));
    setSaves(String(player.saves));
    setComments(player.comments);
    setPerformanceGoals(player.performanceGoals);
    setInjuryArea(player.injuryArea);
    setExpectedReturnDate(player.expectedReturnDate ?? "");
    setLeaveStart(player.leaveStart ?? "");
    setLeaveEnd(player.leaveEnd ?? "");
    setModalError(null);
    setEditOpen(true);
  }

  async function onSaveEdit() {
    if (!session.token || !session.clubId || !player) return;
    setModalError(null);
    const parsedShirt = shirtNumber.trim() === "" ? null : Number(shirtNumber.trim());
    const payload = {
      name,
      position,
      shirtNumber: parsedShirt,
      contact,
      status,
      goals: Number(goals || 0),
      assists: Number(assists || 0),
      yellowCards: Number(yellowCards || 0),
      redCards: Number(redCards || 0),
      playedMinutes: Number(playedMinutes || 0),
      saves: Number(saves || 0),
      comments,
      performanceGoals,
      injuryArea: status === "injured" ? injuryArea : "",
      expectedReturnDate: status === "injured" && expectedReturnDate.trim() ? expectedReturnDate.trim() : null,
      leaveStart: status === "left" && leaveStart.trim() ? leaveStart.trim() : null,
      leaveEnd: status === "left" && leaveEnd.trim() ? leaveEnd.trim() : null,
    };
    const checked = playerPatchSchema.safeParse(payload);
    if (!checked.success) {
      setModalError(checked.error.issues[0]?.message ?? "Check the player fields.");
      return;
    }
    setPending(true);
    try {
      await api.updatePlayer(session.token, session.clubId, player.id, checked.data);
      setEditOpen(false);
      setNotice("Player updated.");
      await load();
    } catch (err) {
      setModalError(err instanceof ApiError ? err.message : "Could not update player.");
    } finally {
      setPending(false);
    }
  }

  async function onLinkAccount() {
    if (!session.token || !session.clubId || !player) return;
    setModalError(null);
    const checked = playerAccountSchema.safeParse({ email, password: password || undefined });
    if (!checked.success) {
      setModalError(checked.error.issues[0]?.message ?? "Check the account details.");
      return;
    }
    setPending(true);
    try {
      const res = await api.createPlayerAccount(session.token, session.clubId, player.id, checked.data);
      setAccountOpen(false);
      setEmail("");
      setPassword("");
      setNotice(res.linkedExisting ? "Linked existing account." : "Player account created & linked.");
      await load();
    } catch (err) {
      setModalError(err instanceof ApiError ? err.message : "Could not link player account.");
    } finally {
      setPending(false);
    }
  }

  async function onDelete() {
    if (!session.token || !session.clubId || !player) return;
    setPending(true);
    try {
      await api.deletePlayer(session.token, session.clubId, player.id);
      setDeleteOpen(false);
      onDeleted?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete player.");
      setDeleteOpen(false);
    } finally {
      setPending(false);
    }
  }

  if (loading && !player) return <LoadingView label="Loading player profile…" />;

  const displayStatus = player ? effectivePlayerStatus(player) : null;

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
      {error ? <Banner text={error} /> : null}
      {notice ? <Banner text={notice} ok /> : null}

      {player ? (
        <>
          <Card>
            <View style={styles.spread}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[styles.name, { color: colors.ink }]}>
                  {player.shirtNumber != null ? `#${player.shirtNumber} ` : ""}
                  {player.name}
                </Text>
                <Text style={{ color: colors.inkMuted, fontSize: 14 }}>
                  {canonicalPosition(player.position) || "No position"}
                  {player.contact ? ` · ${player.contact}` : ""}
                </Text>
              </View>
              <Pill text={playerStatusLabel(displayStatus ?? player.status)} tone={displayStatus ?? player.status} />
            </View>
            {displayStatus === "injured" ? (
              <Text style={{ color: colors.warning, fontSize: 13 }}>
                Injury: {player.injuryArea || "Reported"}
                {player.expectedReturnDate ? ` (Expected back ${player.expectedReturnDate})` : ""}
              </Text>
            ) : null}
            {displayStatus === "left" && player.leaveStart && player.leaveEnd ? (
              <Text style={{ color: colors.danger, fontSize: 13 }}>
                On Leave: {player.leaveStart} to {player.leaveEnd}
              </Text>
            ) : null}
            <View style={styles.row}>
              <Button
                label="Edit"
                kind="utility"
                compact
                icon={<Edit2 size={14} color={colors.ink} />}
                onPress={openEdit}
                style={{ flex: 1 }}
              />
              {!player.userId ? (
                <Button
                  label="Link Account"
                  kind="utility"
                  compact
                  icon={<Link2 size={14} color={colors.ink} />}
                  onPress={() => {
                    setModalError(null);
                    setAccountOpen(true);
                  }}
                  style={{ flex: 1 }}
                />
              ) : null}
              <Button
                label="Delete"
                kind="danger"
                compact
                icon={<Trash2 size={14} color={colors.onPrimary} />}
                onPress={() => setDeleteOpen(true)}
              />
            </View>
          </Card>

          <View style={styles.grid}>
            <Card style={styles.statCard}>
              <Text style={[styles.statLabel, { color: colors.inkMuted }]}>Attendance</Text>
              <Text style={[styles.statValue, { color: colors.primary }]}>{player.attendanceRate}%</Text>
            </Card>
            <Card style={styles.statCard}>
              <Text style={[styles.statLabel, { color: colors.inkMuted }]}>Goals</Text>
              <Text style={[styles.statValue, { color: colors.ink }]}>{player.goals}</Text>
            </Card>
            <Card style={styles.statCard}>
              <Text style={[styles.statLabel, { color: colors.inkMuted }]}>Assists</Text>
              <Text style={[styles.statValue, { color: colors.ink }]}>{player.assists}</Text>
            </Card>
            <Card style={styles.statCard}>
              <Text style={[styles.statLabel, { color: colors.inkMuted }]}>Minutes</Text>
              <Text style={[styles.statValue, { color: colors.ink }]}>{player.playedMinutes}</Text>
            </Card>
            <Card style={styles.statCard}>
              <Text style={[styles.statLabel, { color: colors.inkMuted }]}>Cards (Y / R)</Text>
              <Text style={[styles.statValue, { color: colors.ink }]}>
                {player.yellowCards} / {player.redCards}
              </Text>
            </Card>
            {canonicalPosition(player.position) === "Goalkeeper" ? (
              <Card style={styles.statCard}>
                <Text style={[styles.statLabel, { color: colors.inkMuted }]}>Save % ({player.saves})</Text>
                <Text style={[styles.statValue, { color: colors.teal }]}>{player.savePercentage}%</Text>
              </Card>
            ) : null}
          </View>

          <Card>
            <Text style={[styles.heading, { color: colors.ink }]}>Account Link</Text>
            <Text style={{ color: colors.inkSecondary, fontSize: 14 }}>
              {player.accountEmail ? `Linked to ${player.accountEmail}` : "No linked player account yet."}
            </Text>
          </Card>

          <Card>
            <Text style={[styles.heading, { color: colors.ink }]}>Performance Goals</Text>
            <Text style={{ color: colors.inkSecondary, fontSize: 14, lineHeight: 20 }}>
              {player.performanceGoals || "No goals set yet."}
            </Text>
          </Card>

          <Card>
            <Text style={[styles.heading, { color: colors.ink }]}>Private Manager Comments</Text>
            <Text style={{ color: colors.inkSecondary, fontSize: 14, lineHeight: 20 }}>
              {player.comments || "No comments yet."}
            </Text>
          </Card>
        </>
      ) : null}

      <ModalSheet
        visible={editOpen}
        title="Edit Player"
        onClose={() => setEditOpen(false)}
        footer={
          <>
            <Button label="Cancel" kind="utility" onPress={() => setEditOpen(false)} style={{ flex: 1 }} />
            <Button
              label={pending ? "Saving…" : "Save"}
              disabled={pending}
              onPress={() => void onSaveEdit()}
              style={{ flex: 1 }}
            />
          </>
        }
      >
        {modalError ? <Banner text={modalError} /> : null}
        <Field label="Name" value={name} onChangeText={setName} />
        <OptionChips
          label="Position"
          value={position}
          onChange={setPosition}
          options={playerPositions.map((p) => ({ value: p, label: p }))}
        />
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Field label="Shirt No." value={shirtNumber} onChangeText={setShirtNumber} keyboardType="number-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Contact" value={contact} onChangeText={setContact} keyboardType="phone-pad" />
          </View>
        </View>
        <OptionChips
          label="Status"
          value={status}
          onChange={setStatus}
          options={playerStatuses.map((s) => ({ value: s, label: playerStatusLabel(s) }))}
        />
        {status === "injured" ? (
          <>
            <Field label="Injury Area" value={injuryArea} onChangeText={setInjuryArea} />
            <Field label="Expected Return (YYYY-MM-DD)" value={expectedReturnDate} onChangeText={setExpectedReturnDate} />
          </>
        ) : null}
        {status === "left" ? (
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Field label="Leave Start" value={leaveStart} onChangeText={setLeaveStart} />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Leave End" value={leaveEnd} onChangeText={setLeaveEnd} />
            </View>
          </View>
        ) : null}
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Field label="Goals" value={goals} onChangeText={setGoals} keyboardType="number-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Assists" value={assists} onChangeText={setAssists} keyboardType="number-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Saves" value={saves} onChangeText={setSaves} keyboardType="number-pad" />
          </View>
        </View>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Field label="Minutes" value={playedMinutes} onChangeText={setPlayedMinutes} keyboardType="number-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Yellow" value={yellowCards} onChangeText={setYellowCards} keyboardType="number-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Red" value={redCards} onChangeText={setRedCards} keyboardType="number-pad" />
          </View>
        </View>
        <Field label="Performance Goals" value={performanceGoals} onChangeText={setPerformanceGoals} multiline />
        <Field label="Private Manager Comments" value={comments} onChangeText={setComments} multiline />
      </ModalSheet>

      <ModalSheet
        visible={accountOpen}
        title="Link Player Account"
        onClose={() => setAccountOpen(false)}
        footer={
          <>
            <Button label="Cancel" kind="utility" onPress={() => setAccountOpen(false)} style={{ flex: 1 }} />
            <Button
              label={pending ? "Linking…" : "Link Account"}
              disabled={pending}
              onPress={() => void onLinkAccount()}
              style={{ flex: 1 }}
            />
          </>
        }
      >
        {modalError ? <Banner text={modalError} /> : null}
        <Field
          label="Player Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="player@club.org"
        />
        <Field
          label="Password (required only for new account)"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          hint="Leave blank to link an existing MyClub user"
        />
      </ModalSheet>

      <ConfirmDialog
        visible={deleteOpen}
        title="Delete player?"
        message={`Remove ${player?.name ?? "this player"} from the club roster?`}
        confirmLabel="Delete"
        danger
        pending={pending}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => void onDelete()}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 36 },
  spread: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  row: { flexDirection: "row", gap: 8 },
  name: { fontSize: 22, fontWeight: "700" },
  heading: { fontSize: 15, fontWeight: "700" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  statCard: { flexGrow: 1, flexBasis: "45%", gap: 4 },
  statLabel: { fontSize: 12, fontWeight: "600" },
  statValue: { fontSize: 22, fontWeight: "700" },
});
