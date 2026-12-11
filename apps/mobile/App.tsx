import "./global.css";
import { HeroUINativeProvider, Spinner } from "heroui-native";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SessionProvider, useSession } from "./src/session";
import { AuthShell, EmptyClubShell, Shell } from "./src/shell";
import { ThemeProvider, useTheme } from "./src/theme";

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <HeroUINativeProvider>
        <SafeAreaProvider>
          <ThemeProvider>
            <SessionProvider>
              <RootGate />
            </SessionProvider>
          </ThemeProvider>
        </SafeAreaProvider>
      </HeroUINativeProvider>
    </GestureHandlerRootView>
  );
}

function RootGate() {
  const session = useSession();
  const { colors, isDark } = useTheme();

  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      {!session.ready ? (
        <View style={[styles.loading, { backgroundColor: colors.canvasSoft }]}>
          <Spinner size="md" color={colors.primary} />
        </View>
      ) : !session.token || !session.user ? (
        <AuthShell />
      ) : session.clubOptions.length === 0 ? (
        <EmptyClubShell />
      ) : (
        <Shell />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  loading: { flex: 1, alignItems: "center", justifyContent: "center" },
});
