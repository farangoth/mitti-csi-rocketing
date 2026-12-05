/** Light, dark, or follow the system. System removes the attribute, so the media query in tokens.css decides. */
export type ThemeMode = "light" | "dark" | "system";
export const THEMES: { mode: ThemeMode; label: string }[] = [{ mode: "light", label: "Light" }, { mode: "dark", label: "Dark" }, { mode: "system", label: "System" }];
const KEY = "csi-theme";
export const normaliseTheme = (v: unknown): ThemeMode => (v === "light" || v === "dark" ? v : "system");

export function applyTheme(mode: ThemeMode, root: HTMLElement = document.documentElement): void {
  if (mode === "system") root.removeAttribute("data-theme"); else root.setAttribute("data-theme", mode);
}
/** A copy in the browser avoids a flash of the wrong theme before the profile loads. It is optional: some sandboxes block it. */
export function rememberTheme(mode: ThemeMode): void { try { window.localStorage.setItem(KEY, mode); } catch { /* the profile still keeps it */ } }
export function recalledTheme(): ThemeMode { try { return normaliseTheme(window.localStorage.getItem(KEY)); } catch { return "system"; } }
