import { ScrollView, StyleSheet, Text } from "react-native";
import { useTheme } from "../theme";
import { Card } from "../ui";

export function PrivacyScreen() {
  const { colors } = useTheme();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.canvasSoft }}
      contentContainerStyle={styles.content}
    >
      <Text style={[styles.title, { color: colors.ink }]}>Privacy Policy</Text>
      <Card>
        <Text style={[styles.heading, { color: colors.ink }]}>What MyClub Stores</Text>
        <Text style={[styles.body, { color: colors.inkSecondary }]}>
          MyClub stores account profile details (name, email, contact number, optional avatar), club
          rosters, event schedules, match lineups, attendance records, financial transactions, and
          equipment inventory strictly to run your sports club.
        </Text>
      </Card>
      <Card>
        <Text style={[styles.heading, { color: colors.ink }]}>Role-Based Access</Text>
        <Text style={[styles.body, { color: colors.inkSecondary }]}>
          Players see their own club events, matchday lineups, attendance history, and personal stats.
          Club managers can manage rosters, schedules, finances, inventory, and announcements for their
          assigned clubs.
        </Text>
      </Card>
      <Card>
        <Text style={[styles.heading, { color: colors.ink }]}>Data Security</Text>
        <Text style={[styles.body, { color: colors.inkSecondary }]}>
          Session tokens are stored securely on device using Expo SecureStore on iOS and Android. You
          may sign out at any time to clear stored credentials from this device.
        </Text>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  title: { fontSize: 32, fontWeight: "700", letterSpacing: -0.96 },
  heading: { fontSize: 16, fontWeight: "700" },
  body: { fontSize: 14, lineHeight: 21 },
});
