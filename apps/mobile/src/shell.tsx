import { roleLabel } from "@myclub/shared";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  useNavigationContainerRef,
} from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import {
  Calendar,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  DollarSign,
  Home,
  LayoutGrid,
  LogOut,
  Package,
  PlusCircle,
  Settings,
  Shield,
  Trophy,
  User,
  Users,
} from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "./api";
import {
  NotificationBellButton,
  NotificationCentreModal,
} from "./components/NotificationCentreModal";
import type {
  AuthStackParamList,
  ManagerMoreStackParamList,
  ManagerTabParamList,
  PlayerMoreStackParamList,
  PlayerTabParamList,
  RosterStackParamList,
} from "./navigation/types";
import { AccountSettingsScreen } from "./screens/AccountSettingsScreen";
import { AdminScreen } from "./screens/AdminScreen";
import { AttendanceScreen } from "./screens/AttendanceScreen";
import { CalendarScreen } from "./screens/CalendarScreen";
import { ClubSettingsScreen } from "./screens/ClubSettingsScreen";
import { FinanceScreen } from "./screens/FinanceScreen";
import { InventoryScreen } from "./screens/InventoryScreen";
import { LineupScreen } from "./screens/LineupScreen";
import { EmptyClub, LoginScreen } from "./screens/LoginScreen";
import { ManagerAttendanceScreen } from "./screens/ManagerAttendanceScreen";
import { ManagerCalendarScreen } from "./screens/ManagerCalendarScreen";
import { ManagerDashboardScreen } from "./screens/ManagerDashboardScreen";
import { MatchesScreen } from "./screens/MatchesScreen";
import { PlayerDetailScreen } from "./screens/PlayerDetailScreen";
import { PrivacyScreen } from "./screens/PrivacyScreen";
import { RegisterScreen } from "./screens/RegisterScreen";
import { RosterListScreen } from "./screens/RosterListScreen";
import { PlayDashboardScreen } from "./screens/UpcomingScreen";
import { useSession } from "./session";
import { useTheme } from "./theme";
import { Card, ModalSheet, Pill } from "./ui";

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const PlayerTab = createBottomTabNavigator<PlayerTabParamList>();
const PlayerMoreStack = createNativeStackNavigator<PlayerMoreStackParamList>();
const ManagerTab = createBottomTabNavigator<ManagerTabParamList>();
const RosterStack = createNativeStackNavigator<RosterStackParamList>();
const ManagerMoreStack = createNativeStackNavigator<ManagerMoreStackParamList>();

function useNavTheme() {
  const { colors, isDark } = useTheme();
  return useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.primary,
        background: colors.canvasSoft,
        card: colors.canvas,
        text: colors.ink,
        border: colors.hairline,
        notification: colors.danger,
      },
    };
  }, [colors, isDark]);
}

export function AuthShell() {
  const navTheme = useNavTheme();
  return (
    <NavigationContainer theme={navTheme}>
      <AuthStack.Navigator screenOptions={{ headerShown: false }}>
        <AuthStack.Screen name="Login">
          {({ navigation }) => (
            <LoginScreen
              onGoRegister={() => navigation.navigate("Register")}
              onGoPrivacy={() => navigation.navigate("Privacy")}
            />
          )}
        </AuthStack.Screen>
        <AuthStack.Screen name="Register">
          {({ navigation }) => <RegisterScreen onBack={() => navigation.goBack()} />}
        </AuthStack.Screen>
        <AuthStack.Screen
          name="Privacy"
          component={PrivacyScreen}
          options={{ headerShown: true, title: "Privacy Policy" }}
        />
      </AuthStack.Navigator>
    </NavigationContainer>
  );
}

export function EmptyClubShell() {
  const [creating, setCreating] = useState(false);
  if (creating) {
    return (
      <RegisterScreen
        existingUser
        onBack={() => setCreating(false)}
        onCompleted={() => setCreating(false)}
      />
    );
  }
  return <EmptyClub onCreateClub={() => setCreating(true)} />;
}

function RosterNavigator() {
  const { colors } = useTheme();
  return (
    <RosterStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.canvas },
        headerTintColor: colors.ink,
        headerShadowVisible: false,
      }}
    >
      <RosterStack.Screen name="RosterList" options={{ headerShown: false }}>
        {({ navigation }) => (
          <RosterListScreen onSelectPlayer={(playerId) => navigation.navigate("PlayerDetail", { playerId })} />
        )}
      </RosterStack.Screen>
      <RosterStack.Screen name="PlayerDetail" options={{ title: "Player Profile" }}>
        {({ route, navigation }) => (
          <PlayerDetailScreen
            playerId={route.params.playerId}
            onDeleted={() => navigation.goBack()}
          />
        )}
      </RosterStack.Screen>
    </RosterStack.Navigator>
  );
}

function MenuItemRow({
  icon,
  title,
  subtitle,
  onPress,
  danger,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  onPress: () => void;
  danger?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Card onPress={onPress} style={styles.menuCard}>
      <View style={styles.menuRow}>
        <View style={[styles.menuIcon, { backgroundColor: danger ? colors.dangerSoft : colors.primarySoft }]}>
          {icon}
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: danger ? colors.danger : colors.ink, fontSize: 15, fontWeight: "700" }}>
            {title}
          </Text>
          {subtitle ? <Text style={{ color: colors.inkMuted, fontSize: 12 }}>{subtitle}</Text> : null}
        </View>
        <ChevronRight size={18} color={colors.inkMuted} />
      </View>
    </Card>
  );
}

function PlayerMoreNavigator() {
  const session = useSession();
  const { colors } = useTheme();
  return (
    <PlayerMoreStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.canvas },
        headerTintColor: colors.ink,
        headerShadowVisible: false,
      }}
    >
      <PlayerMoreStack.Screen name="MoreHome" options={{ headerShown: false }}>
        {({ navigation }) => (
          <ScrollView style={{ flex: 1, backgroundColor: colors.canvasSoft }} contentContainerStyle={styles.moreContent}>
            <Text style={[styles.moreTitle, { color: colors.ink }]}>More</Text>
            <MenuItemRow
              icon={<User size={18} color={colors.primary} />}
              title="Account Settings"
              subtitle="Profile, avatar, password, light/dark theme"
              onPress={() => navigation.navigate("AccountSettings")}
            />
            <MenuItemRow
              icon={<PlusCircle size={18} color={colors.primary} />}
              title="Create a Club"
              subtitle="Start a new club as manager"
              onPress={() => navigation.navigate("CreateClub")}
            />
            <MenuItemRow
              icon={<Shield size={18} color={colors.primary} />}
              title="Privacy Policy"
              onPress={() => navigation.navigate("Privacy")}
            />
            <MenuItemRow
              icon={<LogOut size={18} color={colors.danger} />}
              title="Sign Out"
              danger
              onPress={() => void session.signOut()}
            />
          </ScrollView>
        )}
      </PlayerMoreStack.Screen>
      <PlayerMoreStack.Screen name="AccountSettings" component={AccountSettingsScreen} options={{ title: "Account" }} />
      <PlayerMoreStack.Screen name="CreateClub" options={{ title: "Create Club" }}>
        {({ navigation }) => (
          <RegisterScreen existingUser onCompleted={() => navigation.goBack()} />
        )}
      </PlayerMoreStack.Screen>
      <PlayerMoreStack.Screen name="Privacy" component={PrivacyScreen} options={{ title: "Privacy Policy" }} />
    </PlayerMoreStack.Navigator>
  );
}

function ManagerMoreNavigator() {
  const session = useSession();
  const { colors } = useTheme();
  return (
    <ManagerMoreStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.canvas },
        headerTintColor: colors.ink,
        headerShadowVisible: false,
      }}
    >
      <ManagerMoreStack.Screen name="MoreHome" options={{ headerShown: false }}>
        {({ navigation }) => (
          <ScrollView style={{ flex: 1, backgroundColor: colors.canvasSoft }} contentContainerStyle={styles.moreContent}>
            <Text style={[styles.moreTitle, { color: colors.ink }]}>Club Tools & Settings</Text>
            <MenuItemRow
              icon={<Trophy size={18} color={colors.primary} />}
              title="Matches"
              subtitle="Upcoming fixtures, finished results & score recording"
              onPress={() => navigation.navigate("Matches")}
            />
            <MenuItemRow
              icon={<CheckSquare size={18} color={colors.primary} />}
              title="Attendance Matrix"
              subtitle="Track and update player attendance per event"
              onPress={() => navigation.navigate("ManagerAttendance")}
            />
            <MenuItemRow
              icon={<DollarSign size={18} color={colors.primary} />}
              title="Finance"
              subtitle="Transactions, balance summary, 12-month chart & CSV import"
              onPress={() => navigation.navigate("Finance")}
            />
            <MenuItemRow
              icon={<Package size={18} color={colors.primary} />}
              title="Inventory"
              subtitle="Balls, jerseys, training gear & medical kits"
              onPress={() => navigation.navigate("Inventory")}
            />
            <MenuItemRow
              icon={<Settings size={18} color={colors.primary} />}
              title="Club Settings"
              subtitle="Logo, jerseys, description, goals & attendance alert"
              onPress={() => navigation.navigate("ClubSettings")}
            />
            <MenuItemRow
              icon={<User size={18} color={colors.primary} />}
              title="Account Settings"
              subtitle="Profile, avatar, password, light/dark theme"
              onPress={() => navigation.navigate("AccountSettings")}
            />
            <MenuItemRow
              icon={<PlusCircle size={18} color={colors.primary} />}
              title="Create Another Club"
              onPress={() => navigation.navigate("CreateClub")}
            />
            {session.isAdmin ? (
              <MenuItemRow
                icon={<Shield size={18} color={colors.purple} />}
                title="Super Admin Panel"
                subtitle="Manage all users and clubs across MyClub"
                onPress={() => navigation.navigate("Admin")}
              />
            ) : null}
            <MenuItemRow
              icon={<Shield size={18} color={colors.primary} />}
              title="Privacy Policy"
              onPress={() => navigation.navigate("Privacy")}
            />
            <MenuItemRow
              icon={<LogOut size={18} color={colors.danger} />}
              title="Sign Out"
              danger
              onPress={() => void session.signOut()}
            />
          </ScrollView>
        )}
      </ManagerMoreStack.Screen>
      <ManagerMoreStack.Screen name="Matches" component={MatchesScreen} options={{ title: "Matches" }} />
      <ManagerMoreStack.Screen
        name="ManagerAttendance"
        component={ManagerAttendanceScreen}
        options={{ title: "Attendance" }}
      />
      <ManagerMoreStack.Screen name="Finance" component={FinanceScreen} options={{ title: "Finance" }} />
      <ManagerMoreStack.Screen name="Inventory" component={InventoryScreen} options={{ title: "Inventory" }} />
      <ManagerMoreStack.Screen
        name="ClubSettings"
        component={ClubSettingsScreen}
        options={{ title: "Club Settings" }}
      />
      <ManagerMoreStack.Screen
        name="AccountSettings"
        component={AccountSettingsScreen}
        options={{ title: "Account Settings" }}
      />
      <ManagerMoreStack.Screen name="CreateClub" options={{ title: "Create Club" }}>
        {({ navigation }) => (
          <RegisterScreen existingUser onCompleted={() => navigation.goBack()} />
        )}
      </ManagerMoreStack.Screen>
      <ManagerMoreStack.Screen name="Admin" component={AdminScreen} options={{ title: "Super Admin" }} />
      <ManagerMoreStack.Screen name="Privacy" component={PrivacyScreen} options={{ title: "Privacy Policy" }} />
    </ManagerMoreStack.Navigator>
  );
}

export function Shell() {
  const session = useSession();
  const { colors } = useTheme();
  const navTheme = useNavTheme();
  const navRef = useNavigationContainerRef<Record<string, object | undefined>>();

  const [notifOpen, setNotifOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadUnread = useCallback(async () => {
    if (!session.token) return;
    try {
      const [annRes, noticeRes, alertRes] = await Promise.all([
        api.announcements(session.token),
        api.statusNotices(session.token),
        api.attendanceAlerts(session.token),
      ]);
      setUnreadCount(
        annRes.announcements.length + noticeRes.notices.length + alertRes.alerts.length,
      );
    } catch {
      // Ignore transient unread polling errors
    }
  }, [session.token]);

  useEffect(() => {
    void loadUnread();
  }, [loadUnread, session.clubId]);

  function handleNotificationNavigate(target: { kind: "attendance" | "calendar"; eventDate?: string | null }) {
    if (!navRef.isReady()) return;
    if (session.isManager) {
      if (target.kind === "calendar") {
        navRef.navigate("ManagerCalendar", target.eventDate ? { date: target.eventDate } : undefined);
      } else {
        navRef.navigate("ManagerDashboard");
      }
    } else {
      if (target.kind === "calendar") {
        navRef.navigate("PlayerCalendar", target.eventDate ? { date: target.eventDate } : undefined);
      } else {
        navRef.navigate("PlayerAttendance");
      }
    }
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvasSoft }]}>
      <SafeAreaView
        edges={["top"]}
        style={[styles.headerWrap, { backgroundColor: colors.canvas, borderBottomColor: colors.hairline }]}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            disabled={session.clubOptions.length <= 1}
            onPress={() => setSwitcherOpen(true)}
            style={styles.clubTrigger}
          >
            <View style={{ flex: 1 }}>
              <View style={styles.brandRow}>
                <Text style={[styles.brand, { color: colors.ink }]} numberOfLines={1}>
                  {session.activeClub?.name ?? "MyClub"}
                </Text>
                {session.clubOptions.length > 1 ? <ChevronDown size={16} color={colors.inkMuted} /> : null}
              </View>
              <Text style={{ color: colors.inkMuted, fontSize: 12 }}>
                {session.role ? roleLabel(session.role) : "Member"} · {session.user?.name}
              </Text>
            </View>
          </Pressable>
          <NotificationBellButton
            count={unreadCount}
            onPress={() => setNotifOpen(true)}
          />
        </View>
      </SafeAreaView>

      <View style={{ flex: 1 }} key={`${session.clubId ?? "none"}-${session.role ?? "none"}`}>
        <NavigationContainer ref={navRef} theme={navTheme}>
          {session.isManager ? (
            <ManagerTab.Navigator
              screenOptions={{
                headerShown: false,
                tabBarActiveTintColor: colors.primary,
                tabBarInactiveTintColor: colors.inkMuted,
                tabBarStyle: {
                  backgroundColor: colors.canvas,
                  borderTopColor: colors.hairline,
                },
              }}
            >
              <ManagerTab.Screen
                name="ManagerDashboard"
                component={ManagerDashboardScreen}
                options={{
                  title: "Dashboard",
                  tabBarIcon: ({ color, size }) => <Home color={color} size={size} />,
                }}
              />
              <ManagerTab.Screen
                name="RosterStack"
                component={RosterNavigator}
                options={{
                  title: "Roster",
                  tabBarIcon: ({ color, size }) => <Users color={color} size={size} />,
                }}
              />
              <ManagerTab.Screen
                name="ManagerCalendar"
                options={{
                  title: "Calendar",
                  tabBarIcon: ({ color, size }) => <Calendar color={color} size={size} />,
                }}
              >
                {({ route }) => <ManagerCalendarScreen initialDate={route.params?.date} />}
              </ManagerTab.Screen>
              <ManagerTab.Screen
                name="Lineup"
                component={LineupScreen}
                options={{
                  title: "Lineup",
                  tabBarIcon: ({ color, size }) => <ClipboardList color={color} size={size} />,
                }}
              />
              <ManagerTab.Screen
                name="ManagerMore"
                component={ManagerMoreNavigator}
                options={{
                  title: "More",
                  tabBarIcon: ({ color, size }) => <LayoutGrid color={color} size={size} />,
                }}
              />
            </ManagerTab.Navigator>
          ) : (
            <PlayerTab.Navigator
              screenOptions={{
                headerShown: false,
                tabBarActiveTintColor: colors.primary,
                tabBarInactiveTintColor: colors.inkMuted,
                tabBarStyle: {
                  backgroundColor: colors.canvas,
                  borderTopColor: colors.hairline,
                },
              }}
            >
              <PlayerTab.Screen
                name="PlayDashboard"
                component={PlayDashboardScreen}
                options={{
                  title: "Play",
                  tabBarIcon: ({ color, size }) => <Home color={color} size={size} />,
                }}
              />
              <PlayerTab.Screen
                name="PlayerCalendar"
                options={{
                  title: "Calendar",
                  tabBarIcon: ({ color, size }) => <Calendar color={color} size={size} />,
                }}
              >
                {({ route }) => <CalendarScreen initialDate={route.params?.date} />}
              </PlayerTab.Screen>
              <PlayerTab.Screen
                name="PlayerAttendance"
                component={AttendanceScreen}
                options={{
                  title: "Attendance",
                  tabBarIcon: ({ color, size }) => <CheckSquare color={color} size={size} />,
                }}
              />
              <PlayerTab.Screen
                name="PlayerMore"
                component={PlayerMoreNavigator}
                options={{
                  title: "More",
                  tabBarIcon: ({ color, size }) => <LayoutGrid color={color} size={size} />,
                }}
              />
            </PlayerTab.Navigator>
          )}
        </NavigationContainer>
      </View>

      <NotificationCentreModal
        visible={notifOpen}
        onClose={() => {
          setNotifOpen(false);
          void loadUnread();
        }}
        onNavigate={handleNotificationNavigate}
      />

      <ModalSheet
        visible={switcherOpen}
        title="Switch Club"
        onClose={() => setSwitcherOpen(false)}
      >
        {session.clubOptions.map((item) => {
          const active = item.clubId === session.clubId;
          return (
            <Card
              key={item.clubId}
              onPress={() => {
                void session.setClubId(item.clubId);
                setSwitcherOpen(false);
              }}
              style={{ borderColor: active ? colors.primary : colors.hairline }}
            >
              <View style={styles.spread}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.ink, fontSize: 15, fontWeight: "700" }}>{item.name}</Text>
                  <Text style={{ color: colors.inkMuted, fontSize: 12 }}>{roleLabel(item.role)}</Text>
                </View>
                {active ? <Pill text="Active" tone="primary" /> : null}
              </View>
            </Card>
          );
        })}
      </ModalSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  headerWrap: { borderBottomWidth: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 12,
  },
  clubTrigger: { flex: 1, flexDirection: "row", alignItems: "center" },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  brand: { fontSize: 18, fontWeight: "700", letterSpacing: -0.3 },
  spread: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  moreContent: { padding: 16, gap: 10, paddingBottom: 36 },
  moreTitle: { fontSize: 32, fontWeight: "700", letterSpacing: -0.96, marginBottom: 4 },
  menuCard: { padding: 16 },
  menuRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  menuIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
});
