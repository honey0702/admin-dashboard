import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const ThemeContext = createContext(null);
const STORAGE_KEY = 'rang-poster-co:theme:v2';
const LEGACY_STORAGE_KEY = 'rang-poster-co:theme';
const validThemes = new Set(['light', 'dark', 'system']);

function readPreference() {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    if (validThemes.has(value)) return value;
    const legacyValue = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    return legacyValue === 'dark' || legacyValue === 'light' ? legacyValue : 'light';
  } catch {
    return 'light';
  }
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(readPreference);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const resolved = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme;
      document.documentElement.dataset.theme = resolved;
      document.documentElement.dataset.themePreference = theme;
      let themeMeta = document.querySelector('meta[name="theme-color"]');
      if (!themeMeta) {
        themeMeta = document.createElement('meta');
        themeMeta.name = 'theme-color';
        document.head.appendChild(themeMeta);
      }
      themeMeta.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--studio-page').trim());
    };

    apply();
    if (theme === 'system') media.addEventListener('change', apply);
    try { window.localStorage.setItem(STORAGE_KEY, theme); } catch { /* storage may be disabled */ }
    return () => media.removeEventListener('change', apply);
  }, [theme]);

  const value = useMemo(() => ({ theme, setTheme }), [theme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme must be used inside ThemeProvider');
  return value;
}
