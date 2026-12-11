import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Uniwind } from "uniwind";
import { readStored, writeStored } from "./storage";

export type ThemeMode = "light" | "dark";

export interface ThemeColors {
  primary: string;
  primaryActive: string;
  primarySoft: string;
  canvas: string;
  canvasSoft: string;
  card: string;
  ink: string;
  inkSecondary: string;
  inkMuted: string;
  inkFaint: string;
  hairline: string;
  field: string;
  teal: string;
  orange: string;
  green: string;
  greenSoft: string;
  danger: string;
  dangerSoft: string;
  warning: string;
  warningSoft: string;
  purple: string;
  onPrimary: string;
  overlay: string;
}

export const lightColors: ThemeColors = {
  primary: "#0075de",
  primaryActive: "#005bab",
  primarySoft: "#e8f3fd",
  canvas: "#ffffff",
  canvasSoft: "#f6f5f4",
  card: "#ffffff",
  ink: "#111111",
  inkSecondary: "#31302e",
  inkMuted: "#615d59",
  inkFaint: "#a39e98",
  hairline: "#e6e6e6",
  field: "#dddddd",
  teal: "#2a9d99",
  orange: "#dd5b00",
  green: "#1aae39",
  greenSoft: "#e7f7ea",
  danger: "#d93025",
  dangerSoft: "#fdecec",
  warning: "#d97706",
  warningSoft: "#fef3c7",
  purple: "#5b21b6",
  onPrimary: "#ffffff",
  overlay: "rgba(0, 0, 0, 0.45)",
};

export const darkColors: ThemeColors = {
  primary: "#3b9eff",
  primaryActive: "#1d82e6",
  primarySoft: "#122a44",
  canvas: "#141416",
  canvasSoft: "#0b0b0d",
  card: "#1c1c20",
  ink: "#f4f4f6",
  inkSecondary: "#d8d8de",
  inkMuted: "#9c9ca6",
  inkFaint: "#6a6a75",
  hairline: "#2c2c34",
  field: "#34343e",
  teal: "#3cc4bf",
  orange: "#ff8533",
  green: "#32d156",
  greenSoft: "#122e1a",
  danger: "#f87171",
  dangerSoft: "#3a1618",
  warning: "#fbbf24",
  warningSoft: "#382a10",
  purple: "#a78bfa",
  onPrimary: "#ffffff",
  overlay: "rgba(0, 0, 0, 0.68)",
};

// Default static palette for backward-compatible static styles
export const colors = lightColors;

const THEME_KEY = "myclub_theme";

interface ThemeContextValue {
  mode: ThemeMode;
  isDark: boolean;
  colors: ThemeColors;
  setMode: (mode: ThemeMode) => Promise<void>;
  toggleMode: () => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue>({
  mode: "light",
  isDark: false,
  colors: lightColors,
  setMode: async () => {},
  toggleMode: async () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>("light");

  useEffect(() => {
    let cancelled = false;
    readStored(THEME_KEY)
      .then((saved) => {
        if (!cancelled && (saved === "light" || saved === "dark")) {
          setModeState(saved);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    Uniwind.setTheme(mode);
  }, [mode]);

  const setMode = useCallback(async (next: ThemeMode) => {
    setModeState(next);
    await writeStored(THEME_KEY, next).catch(() => {});
  }, []);

  const toggleMode = useCallback(async () => {
    const next: ThemeMode = mode === "dark" ? "light" : "dark";
    await setMode(next);
  }, [mode, setMode]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      isDark: mode === "dark",
      colors: mode === "dark" ? darkColors : lightColors,
      setMode,
      toggleMode,
    }),
    [mode, setMode, toggleMode],
  );

  return createElement(ThemeContext.Provider, { value }, children);
}

export function useTheme() {
  return useContext(ThemeContext);
}
