// The app is light unless the user turns on "Use Dark Mode (experimental)" on the Me page.
// The choice is saved per device. The device's own dark setting is deliberately ignored.
// index.html repeats this before first paint, so there's no white flash in dark mode.
export const THEME_KEY = 'many-hands-theme';
// The browser bar color for each theme (the theme-color meta tag).
export const THEME_COLORS = { light: '#1F5E4E', dark: '#121214' };

export const themeFromSaved = (value) => (value === 'dark' ? 'dark' : 'light');

// getStorage is called inside the try, because just touching localStorage throws when it's blocked.
const browserStorage = () => globalThis.localStorage;

export function readTheme(getStorage = browserStorage) {
  try {
    return themeFromSaved(getStorage().getItem(THEME_KEY));
  } catch {
    // Storage blocked (some private modes): stay light.
    return 'light';
  }
}

export function saveTheme(theme, getStorage = browserStorage) {
  try {
    getStorage().setItem(THEME_KEY, themeFromSaved(theme));
  } catch {
    // Private mode: the choice just won't be remembered.
  }
}
