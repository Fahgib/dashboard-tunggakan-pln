import { createContext, useContext, useEffect, useState } from 'react';
import { CHART_COLORS } from '../config/settings.js';
import { bacaLokal, tulisLokal } from '../utils/storage.js';

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => bacaLokal('pln_theme', 'light'));
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    tulisLokal('pln_theme', theme);
  }, [theme]);
  const toggle = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
  const colors = CHART_COLORS[theme] || CHART_COLORS.light;
  return <ThemeContext.Provider value={{ theme, toggle, colors }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
