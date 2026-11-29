import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { THEME_COLORS, readTheme, saveTheme } from './theme-choice.js';

function apply(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme]);
}

const ThemeContext = createContext(null);
export const useTheme = () => useContext(ThemeContext);

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => readTheme());

  useEffect(() => apply(theme), [theme]);

  const value = useMemo(() => ({
    theme,
    dark: theme === 'dark',
    toggle() {
      const next = theme === 'dark' ? 'light' : 'dark';
      saveTheme(next);
      setTheme(next);
    },
  }), [theme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
