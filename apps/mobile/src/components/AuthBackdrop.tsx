import type { ReactNode } from "react";
import { Image, StyleSheet, View } from "react-native";

/** Same pitch photo as the web sign-in and registration screens. */
export function AuthBackdrop({ children }: { children: ReactNode }) {
  return (
    <View style={styles.screen}>
      <Image
        source={require("../../assets/login-bg.jpg")}
        style={styles.photo}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
      />
      <View style={styles.overlay}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#0e1a12" },
  photo: { ...StyleSheet.absoluteFill },
  overlay: { flex: 1, backgroundColor: "rgba(14, 26, 18, 0.28)" },
});
