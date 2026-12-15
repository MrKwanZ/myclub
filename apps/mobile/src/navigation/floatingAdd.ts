import { settingsHeaderTitle } from "./settingsHeaderTitle";

/** Default tab bar content height, excluding the bottom safe-area inset. */
const tabBarContentHeight = 49;

/** Space between the floating add button and the tab bar. */
const floatingAddGap = 16;

/**
 * Managers see the add button on club pages.
 * Settings, Account, and the screens opened from them use the settings header and hide it.
 */
export function showsFloatingAdd(routeName: string | undefined) {
  return settingsHeaderTitle(routeName) == null;
}

/** Distance from the bottom of the screen to the floating add button. */
export function floatingAddBottom(bottomInset: number) {
  return bottomInset + tabBarContentHeight + floatingAddGap;
}
