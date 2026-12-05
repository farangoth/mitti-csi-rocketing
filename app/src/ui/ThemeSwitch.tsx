import { useEffect, useState } from "react";
import { useSession } from "./session";
import { THEMES, applyTheme, normaliseTheme, recalledTheme, rememberTheme, type ThemeMode } from "./theme";

/** Theme switch, in the top bar. The choice is kept in your profile, so it follows you to another browser. */
export function ThemeSwitch() {
  const s = useSession();
  const [mode, setMode] = useState<ThemeMode>(() => normaliseTheme((s.profileTheme as string) || recalledTheme()));
  useEffect(() => { if (s.profileTheme) { const m = normaliseTheme(s.profileTheme); setMode(m); applyTheme(m); rememberTheme(m); } }, [s.profileTheme]);
  async function pick(m: ThemeMode) {
    setMode(m); applyTheme(m); rememberTheme(m);
    try { await s.saveProfile({ theme: m }); } catch { /* the choice still applies on this page */ }
  }
  return (
    <div className="seg themeswitch no-print" role="group" aria-label="Theme">
      {THEMES.map((t) => <button key={t.mode} type="button" aria-pressed={mode === t.mode} onClick={() => void pick(t.mode)}>{t.label}</button>)}
    </div>
  );
}
