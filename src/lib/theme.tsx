import { setNativeSystemTheme } from './platform-bridge';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type ThemeMode = 'auto' | 'light' | 'dark';

interface ThemeValue {
  isDark: boolean;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeValue>({
  isDark: false,
  themeMode: 'auto',
  setThemeMode: () => {},
  toggleTheme: () => {},
});

const THEME_MODE_KEY = 'pocket-library-theme-mode';
const LEGACY_THEME_KEY = 'pocket-library-theme';

function computeAutoDark(): boolean {
  try {
    const sysDark = typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    const hour = new Date().getHours();
    const nightHour = hour >= 19 || hour < 6;
    return Boolean(sysDark || nightHour);
  } catch {
    return false;
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_MODE_KEY);
      if (saved === 'auto' || saved === 'light' || saved === 'dark') return saved;
      const legacy = localStorage.getItem(LEGACY_THEME_KEY);
      if (legacy === 'dark' || legacy === 'light') return legacy;
    } catch {}
    return 'auto';
  });

  const [autoDark, setAutoDark] = useState<boolean>(computeAutoDark);

  useEffect(() => {
    if (themeMode !== 'auto') return;
    setAutoDark(computeAutoDark());
    const mq = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    const onChange = () => setAutoDark(computeAutoDark());
    mq?.addEventListener?.('change', onChange);
    const id = window.setInterval(onChange, 60_000);
    return () => {
      mq?.removeEventListener?.('change', onChange);
      window.clearInterval(id);
    };
  }, [themeMode]);

  const isDark = themeMode === 'dark' ? true : themeMode === 'light' ? false : autoDark;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(THEME_MODE_KEY, themeMode);
      localStorage.setItem(LEGACY_THEME_KEY, isDark ? 'dark' : 'light');
    } catch {}
    try {
      setNativeSystemTheme(isDark);
    } catch {}
    try {
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', isDark ? '#15201b' : '#45695a');
    } catch {}
  }, [isDark, themeMode]);

  const setThemeMode = (mode: ThemeMode) => setThemeModeState(mode);
  const toggleTheme = () => setThemeModeState(prev => (prev === 'auto' ? (isDark ? 'light' : 'dark') : prev === 'dark' ? 'light' : 'dark'));

  return (
    <ThemeContext.Provider value={{ isDark, themeMode, setThemeMode, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
