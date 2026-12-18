"use client";

import * as React from "react";
import { THEME_STORAGE_KEY, isThemePreference, resolveTheme, type ResolvedTheme, type ThemePreference } from "@/lib/theme";

type ThemeContextValue = {
  /** What the person chose: light, dark or system. */
  preference: ThemePreference;
  /** What is applied now. "control" is forced by the control room and is never a preference. */
  theme: ResolvedTheme;
  setPreference: (preference: ThemePreference) => void;
  /** Applies a fixed appearance while the caller is mounted (control room, marketing). Pass null to release. */
  forceTheme: (theme: ResolvedTheme | null) => void;
};
const ThemeContext = React.createContext<ThemeContextValue | null>(null);

const apply = (theme: ResolvedTheme, preference: ThemePreference) => {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.dataset.themePreference = preference;
  root.style.colorScheme = theme === "light" ? "light" : "dark";
};
const readPreference = (): ThemePreference => {
  try { const stored = window.localStorage.getItem(THEME_STORAGE_KEY); return isThemePreference(stored) ? stored : "system"; } catch { return "system"; }
};

/**
 * Appearance is stored on the device (localStorage). Account-level sync is added with the account area; until then the
 * preference never leaves the browser. The boot script in the document head applies it before first paint.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPreferenceState] = React.useState<ThemePreference>("system");
  const [systemDark, setSystemDark] = React.useState(false);
  const [forced, setForced] = React.useState<ResolvedTheme | null>(null);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the device preference after hydration
  React.useEffect(() => { setPreferenceState(readPreference()); }, []);
  React.useEffect(() => {
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystemDark(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  React.useEffect(() => {
    const onStorage = (event: StorageEvent) => { if (event.key === THEME_STORAGE_KEY) setPreferenceState(readPreference()); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const theme: ResolvedTheme = forced ?? resolveTheme(preference, systemDark);
  React.useEffect(() => { apply(theme, preference); }, [theme, preference]);

  const setPreference = React.useCallback((next: ThemePreference) => {
    try { window.localStorage.setItem(THEME_STORAGE_KEY, next); } catch { /* private mode: the preference lasts for this visit only */ }
    setPreferenceState(next);
  }, []);
  const forceTheme = React.useCallback((next: ResolvedTheme | null) => setForced(next), []);

  const value = React.useMemo(() => ({ preference, theme, setPreference, forceTheme }), [preference, theme, setPreference, forceTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = React.useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}

/** Fixes the appearance while this is mounted: <ForceTheme theme="control" /> in /command, "light" in the marketing layout. */
export function ForceTheme({ theme }: { theme: ResolvedTheme }) {
  const { forceTheme } = useTheme();
  React.useEffect(() => { forceTheme(theme); return () => forceTheme(null); }, [theme, forceTheme]);
  return null;
}
