/**
 * The only way icons enter the app (7.13, D40). Screens use our names; the map
 * points to the 29 Shift UI icons. Day one: no icons are bundled yet, so every
 * name renders nothing and callers must keep a visible text label.
 */
export type AppIconName = "home" | "projects" | "tasks" | "timesheet" | "close" | "add";
const ICONS: Partial<Record<AppIconName, string>> = {};

export function AppIcon({ name, label }: { name: AppIconName; label?: string }) {
  const path = ICONS[name];
  if (!path) return null;
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <path d={path} fill="currentColor" />
    </svg>
  );
}
