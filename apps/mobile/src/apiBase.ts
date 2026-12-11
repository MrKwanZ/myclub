import Constants from "expo-constants";
import { Platform } from "react-native";

export const DEFAULT_API_PORT = 4000;

function isLoopbackHostname(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1";
}

export function isLoopbackApiUrl(url: string): boolean {
  try {
    return isLoopbackHostname(new URL(url).hostname);
  } catch {
    return false;
  }
}

/** Metro / Expo dev server host (e.g. `192.168.1.4:8081` → `192.168.1.4`). */
export function lanHostFromExpoDev(): string | null {
  const hostUri = Constants.expoConfig?.hostUri;
  if (!hostUri) return null;
  const hostname = hostUri.split(":")[0]?.trim();
  if (!hostname || isLoopbackHostname(hostname)) return null;
  return hostname;
}

/**
 * Resolves the API origin for fetch calls.
 * On a physical device, `localhost` points at the phone — in dev we reuse the Metro LAN host.
 */
export function apiBase(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, "");

  if (Platform.OS === "web") {
    return configured ?? `http://localhost:${DEFAULT_API_PORT}`;
  }

  if (configured && !(__DEV__ && isLoopbackApiUrl(configured))) {
    return configured;
  }

  const lanHost = lanHostFromExpoDev();
  if (lanHost) {
    return `http://${lanHost}:${DEFAULT_API_PORT}`;
  }

  if (configured) return configured;

  if (Platform.OS === "android") {
    return `http://10.0.2.2:${DEFAULT_API_PORT}`;
  }

  return `http://localhost:${DEFAULT_API_PORT}`;
}