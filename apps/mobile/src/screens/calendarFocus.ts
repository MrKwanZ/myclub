import { localISODate } from "@myclub/shared";
import { useCallback, useRef } from "react";
import { useFocusEffect } from "@react-navigation/native";

export function calendarSelectionForToday(today = new Date()) {
  return {
    year: today.getFullYear(),
    monthIndex: today.getMonth(),
    selected: localISODate(today),
  };
}

/** The first visit keeps the month already shown. A later visit returns today's month. */
export function calendarOnRefocus(hasFocusedBefore: boolean, today = new Date()) {
  if (!hasFocusedBefore) return null;
  return calendarSelectionForToday(today);
}

export function useCalendarRefocus(
  onReset: (selection: ReturnType<typeof calendarSelectionForToday>) => void,
) {
  const hasFocused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      const next = calendarOnRefocus(hasFocused.current);
      hasFocused.current = true;
      if (next) onReset(next);
    }, [onReset]),
  );
}
