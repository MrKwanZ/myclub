import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  useNavigationContainerRef,
} from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Calendar, CreditCard, FileUser, Gauge, Package } from "lucide-react-native";
import { createContext, useContext, useMemo, useState } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AnnouncementModal } from "./components/AnnouncementModal";
import { ClubHeader } from "./components/ClubHeader";
import { CreateRecordHost } from "./components/CreateRecordHost";
import { FloatingAddButton, type FloatingAction } from "./components/FloatingAddButton";
import { NotificationCentreModal } from "./components/NotificationCentreModal";
import { CreateActionsProvider, useCreateActions, useOpenCreate } from "./createActions";
import type {
  AuthStackParamList,
  ClubStackParamList,
  ManagerTabParamList,
  PlayerTabParamList,
  RosterStackParamList,
} from "./navigation/types";
import { showsFloatingAdd } from "./navigation/floatingAdd";
import { settingsHeaderTitle } from "./navigation/settingsHeaderTitle";
import { AccountSettingsScreen } from "./screens/AccountSettingsScreen";
import { AdminScreen } from "./screens/AdminScreen";
import { AppearanceScreen } from "./screens/AppearanceScreen";
import { AttendanceAlertScreen } from "./screens/AttendanceAlertScreen";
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
import { SettingsScreen } from "./screens/SettingsScreen";
import { PlayDashboardScreen } from "./screens/UpcomingScreen";
import { useSession } from "./session";
import { useTheme } from "./theme";

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const PlayerTab = createBottomTabNavigator<PlayerTabParamList>();
const ManagerTab = createBottomTabNavigator<ManagerTabParamList>();
const RosterStack = createNativeStackNavigator<RosterStackParamList>();
const ClubStack = createNativeStackNavigator<ClubStackParamList>();

const ChromeContext = createContext({ openNotifications: () => {} });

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

function tabScreenOptions(colors: ReturnType<typeof useTheme>["colors"]) {
  return {
    headerShown: false as const,
    tabBarActiveTintColor: colors.primary,
    tabBarInactiveTintColor: colors.inkMuted,
    tabBarLabelStyle: { fontSize: 11 },
    tabBarStyle: {
      backgroundColor: colors.canvas,
      borderTopColor: colors.hairline,
    },
  };
}

function ManagerTabs() {
  const { colors } = useTheme();
  return (
    <ManagerTab.Navigator screenOptions={tabScreenOptions(colors)}>
      <ManagerTab.Screen
        name="ManagerDashboard"
        component={ManagerDashboardScreen}
        options={{
          title: "Dashboard",
          tabBarButtonTestID: "toolbar-dashboard",
          tabBarIcon: ({ color, size }) => <Gauge color={color} size={size} />,
        }}
      />
      <ManagerTab.Screen
        name="RosterStack"
        component={RosterNavigator}
        options={{
          title: "Roster",
          tabBarButtonTestID: "toolbar-roster",
          tabBarIcon: ({ color, size }) => <FileUser color={color} size={size} />,
        }}
      />
      <ManagerTab.Screen
        name="ManagerCalendar"
        options={{
          title: "Events",
          tabBarButtonTestID: "toolbar-events",
          tabBarIcon: ({ color, size }) => <Calendar color={color} size={size} />,
        }}
      >
        {({ route }) => <ManagerCalendarScreen initialDate={route.params?.date} />}
      </ManagerTab.Screen>
      <ManagerTab.Screen
        name="Finance"
        component={FinanceScreen}
        options={{
          title: "Finance",
          tabBarButtonTestID: "toolbar-finance",
          tabBarIcon: ({ color, size }) => <CreditCard color={color} size={size} />,
        }}
      />
      <ManagerTab.Screen
        name="Inventory"
        component={InventoryScreen}
        options={{
          title: "Inventory",
          tabBarButtonTestID: "toolbar-inventory",
          tabBarIcon: ({ color, size }) => <Package color={color} size={size} />,
        }}
      />
    </ManagerTab.Navigator>
  );
}

function PlayerTabs() {
  const { colors } = useTheme();
  return (
    <PlayerTab.Navigator screenOptions={tabScreenOptions(colors)}>
      <PlayerTab.Screen
        name="PlayDashboard"
        component={PlayDashboardScreen}
        options={{
          title: "Dashboard",
          tabBarButtonTestID: "toolbar-dashboard",
          tabBarIcon: ({ color, size }) => <Gauge color={color} size={size} />,
        }}
      />
      <PlayerTab.Screen
        name="PlayerCalendar"
        options={{
          title: "Events",
          tabBarButtonTestID: "toolbar-events",
          tabBarIcon: ({ color, size }) => <Calendar color={color} size={size} />,
        }}
      >
        {({ route }) => <CalendarScreen initialDate={route.params?.date} />}
      </PlayerTab.Screen>
    </PlayerTab.Navigator>
  );
}

function ClubNavigator() {
  const session = useSession();
  const chrome = useContext(ChromeContext);
  return (
    <ClubStack.Navigator screenOptions={{ headerShown: false }}>
      <ClubStack.Screen name="HomeTabs">
        {() => (session.isManager ? <ManagerTabs /> : <PlayerTabs />)}
      </ClubStack.Screen>
      <ClubStack.Screen name="SettingsHome">
        {({ navigation }) => (
          <SettingsScreen
            onOpenNotifications={chrome.openNotifications}
            onOpenAccount={() => navigation.navigate("AccountSettings")}
            onOpenClub={() => navigation.navigate("ClubSettings")}
            onOpenAttendanceAlert={() => navigation.navigate("AttendanceAlert")}
            onOpenAppearance={() => navigation.navigate("Appearance")}
            onOpenMatches={() => navigation.navigate("Matches")}
            onOpenAttendance={() =>
              navigation.navigate(session.isManager ? "ManagerAttendance" : "PlayerAttendance")
            }
            onCreateClub={() => navigation.navigate("CreateClub")}
            onOpenAdmin={session.isAdmin ? () => navigation.navigate("Admin") : undefined}
            onOpenPrivacy={() => navigation.navigate("Privacy")}
          />
        )}
      </ClubStack.Screen>
      <ClubStack.Screen name="AccountSettings" component={AccountSettingsScreen} options={{ title: "Account" }} />
      <ClubStack.Screen name="ClubSettings" component={ClubSettingsScreen} options={{ title: "Club Settings" }} />
      <ClubStack.Screen name="AttendanceAlert" component={AttendanceAlertScreen} options={{ title: "Attendance alert" }} />
      <ClubStack.Screen name="Appearance" component={AppearanceScreen} options={{ title: "Appearance" }} />
      <ClubStack.Screen name="Matches" component={MatchesScreen} options={{ title: "Matches" }} />
      <ClubStack.Screen name="ManagerAttendance" component={ManagerAttendanceScreen} options={{ title: "Attendance" }} />
      <ClubStack.Screen name="PlayerAttendance" component={AttendanceScreen} options={{ title: "Attendance" }} />
      <ClubStack.Screen name="Lineup" component={LineupScreen} options={{ title: "Lineup" }} />
      <ClubStack.Screen name="CreateClub" options={{ title: "Create Club" }}>
        {({ navigation }) => <RegisterScreen existingUser onCompleted={() => navigation.goBack()} />}
      </ClubStack.Screen>
      <ClubStack.Screen name="Admin" component={AdminScreen} options={{ title: "Super Admin" }} />
      <ClubStack.Screen name="Privacy" component={PrivacyScreen} options={{ title: "Privacy Policy" }} />
    </ClubStack.Navigator>
  );
}

function AnnouncementCreateHost() {
  const [open, setOpen] = useState(false);
  useOpenCreate("announcement", () => setOpen(true));
  return <AnnouncementModal visible={open} onClose={() => setOpen(false)} />;
}

export function Shell() {
  return (
    <CreateActionsProvider>
      <ClubShell />
    </CreateActionsProvider>
  );
}

function ClubShell() {
  const session = useSession();
  const createActions = useCreateActions();
  const { colors } = useTheme();
  const navTheme = useNavTheme();
  const navRef = useNavigationContainerRef<ClubStackParamList>();

  const [notifOpen, setNotifOpen] = useState(false);
  const [headerTitle, setHeaderTitle] = useState<string | null>(null);
  const [routeName, setRouteName] = useState<string | undefined>(undefined);
  const chrome = useMemo(() => ({ openNotifications: () => setNotifOpen(true) }), []);

  function syncHeader(name: string | undefined) {
    setRouteName(name);
    setHeaderTitle(settingsHeaderTitle(name));
  }

  function openFloatingAction(action: FloatingAction) {
    if (action === "lineup") {
      if (navRef.isReady()) navRef.navigate("Lineup");
      return;
    }
    createActions.request(action);
  }

  function openSettings() {
    if (navRef.isReady()) navRef.navigate("SettingsHome");
  }

  function openClubSettings() {
    if (navRef.isReady()) navRef.navigate("ClubSettings");
  }

  function handleNotificationNavigate(target: { kind: "attendance" | "calendar"; eventDate?: string | null }) {
    if (!navRef.isReady()) return;
    if (target.kind === "calendar") {
      navRef.navigate("HomeTabs", {
        screen: session.isManager ? "ManagerCalendar" : "PlayerCalendar",
        params: target.eventDate ? { date: target.eventDate } : undefined,
      });
      return;
    }
    if (session.isManager) {
      navRef.navigate("HomeTabs", { screen: "ManagerDashboard" });
    } else {
      navRef.navigate("PlayerAttendance");
    }
  }

  return (
    <ChromeContext.Provider value={chrome}>
      <View style={{ flex: 1, backgroundColor: colors.canvasSoft }}>
        <SafeAreaView edges={["top"]} style={{ backgroundColor: "transparent" }}>
          <ClubHeader
            title={headerTitle}
            onBack={
              headerTitle
                ? () => {
                    if (navRef.isReady() && navRef.canGoBack()) navRef.goBack();
                  }
                : undefined
            }
            onOpenSettings={openSettings}
            onOpenClubSettings={openClubSettings}
          />
        </SafeAreaView>

        <View style={{ flex: 1 }} key={`${session.clubId ?? "none"}-${session.role ?? "none"}`}>
          <NavigationContainer
            ref={navRef}
            theme={navTheme}
            onReady={() => syncHeader(navRef.getCurrentRoute()?.name)}
            onStateChange={() => syncHeader(navRef.getCurrentRoute()?.name)}
          >
            <ClubNavigator />
          </NavigationContainer>
        </View>

        {session.isManager && showsFloatingAdd(routeName) ? (
          <FloatingAddButton onSelect={openFloatingAction} />
        ) : null}
        <AnnouncementCreateHost />
        <CreateRecordHost />

        <NotificationCentreModal
          visible={notifOpen}
          onClose={() => setNotifOpen(false)}
          onNavigate={handleNotificationNavigate}
        />
      </View>
    </ChromeContext.Provider>
  );
}
