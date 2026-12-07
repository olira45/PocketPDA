import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

interface ThemeValue {
  isDark: boolean;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeValue>({ isDark: false, toggleTheme: () => {} });
const THEME_KEY = 'pocket-library-theme';

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    } catch {}
    try {
      window.AndroidBridge?.setTheme?.(isDark);
    } catch {}
  }, [isDark]);

  const toggleTheme = () => setIsDark(d => !d);

  return <ThemeContext.Provider value={{ isDark, toggleTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
