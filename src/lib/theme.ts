/**
 * Appearance logic shared by the boot script, the provider and tests. Pure functions only.
 *
 * Preferences: light, dark or system (follow the device). The control-room appearance is not a preference: /command forces it.
 * The marketing website is always light, whatever the preference.
 */
export const themePreferences = ["light", "dark", "system"] as const;
export type ThemePreference = (typeof themePreferences)[number];
export type ResolvedTheme = "light" | "dark" | "control";
export const THEME_STORAGE_KEY = "vardren-theme-preference";

export const isThemePreference = (value: unknown): value is ThemePreference => themePreferences.includes(value as ThemePreference);

export function resolveTheme(preference: unknown, systemDark: boolean): "light" | "dark" {
  const chosen = isThemePreference(preference) ? preference : "system";
  return chosen === "dark" || (chosen === "system" && systemDark) ? "dark" : "light";
}

/** Public website pages keep the light appearance. */
export const marketingPathPattern = "^/(platform|modules|pricing|security|contact)(/|$)|^/$";
export const isMarketingPath = (path: string) => new RegExp(marketingPathPattern).test(path);

/**
 * Runs before first paint so there is no flash of the wrong appearance. Reads the device preference only; it never throws and
 * never reads anything that identifies a person.
 */
export const themeBootScript = `try{var d=document.documentElement,p=localStorage.getItem('${THEME_STORAGE_KEY}'),m=new RegExp(${JSON.stringify(marketingPathPattern)}).test(location.pathname),s=matchMedia('(prefers-color-scheme: dark)').matches,t=!m&&(p==='dark'||(p!=='light'&&s))?'dark':'light';d.dataset.theme=t;d.dataset.themePreference=p==='light'||p==='dark'?p:'system';d.style.colorScheme=t==='dark'?'dark':'light'}catch(e){}`;
