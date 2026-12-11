import Constants from "expo-constants";
import { Platform } from "react-native";
import { apiBase, isLoopbackApiUrl, lanHostFromExpoDev } from "../apiBase";

jest.mock("expo-constants", () => ({
  __esModule: true,
  default: { expoConfig: null as { hostUri?: string } | null },
}));

const mockConstants = Constants as unknown as { expoConfig: { hostUri?: string } | null };

describe("apiBase", () => {
  const envKey = "EXPO_PUBLIC_API_URL";

  beforeEach(() => {
    delete process.env[envKey];
    mockConstants.expoConfig = null;
    Object.defineProperty(Platform, "OS", { configurable: true, value: "ios" });
  });

  afterEach(() => {
    delete process.env[envKey];
  });

  it("detects loopback API URLs", () => {
    expect(isLoopbackApiUrl("http://localhost:4000")).toBe(true);
    expect(isLoopbackApiUrl("http://127.0.0.1:4000")).toBe(true);
    expect(isLoopbackApiUrl("http://192.168.1.4:4000")).toBe(false);
  });

  it("parses LAN host from Expo hostUri", () => {
    mockConstants.expoConfig = { hostUri: "192.168.1.4:8081" };
    expect(lanHostFromExpoDev()).toBe("192.168.1.4");
    mockConstants.expoConfig = { hostUri: "localhost:8081" };
    expect(lanHostFromExpoDev()).toBe(null);
  });

  it("uses Metro LAN host on device when env points at localhost", () => {
    process.env[envKey] = "http://localhost:4000";
    mockConstants.expoConfig = { hostUri: "192.168.1.20:8081" };
    expect(apiBase()).toBe("http://192.168.1.20:4000");
  });

  it("keeps explicit non-loopback URL", () => {
    process.env[envKey] = "https://api.example.com";
    mockConstants.expoConfig = { hostUri: "192.168.1.20:8081" };
    expect(apiBase()).toBe("https://api.example.com");
  });

  it("falls back to Android emulator gateway when no LAN host", () => {
    Object.defineProperty(Platform, "OS", { configurable: true, value: "android" });
    expect(apiBase()).toBe("http://10.0.2.2:4000");
  });

  it("uses localhost on web by default", () => {
    Object.defineProperty(Platform, "OS", { configurable: true, value: "web" });
    expect(apiBase()).toBe("http://localhost:4000");
  });
});