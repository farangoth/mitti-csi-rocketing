/** Untrusted data is text (8.3). Convert any connector value to a plain string for display. */
export function asText(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "string") return v;
  try { return JSON.stringify(v); } catch { return String(v); }
}
/** Links only if https:// (8.3). */
export function safeHttpsUrl(v: unknown): string | null {
  return typeof v === "string" && /^https:\/\//i.test(v) ? v : null;
}

/** An address is used only if it is a plain single email address. */
export function safeEmail(v: unknown): string | null {
  return typeof v === "string" && /^[^\s<>,;"']+@[^\s<>,;"']+\.[^\s<>,;"']+$/.test(v.trim()) ? v.trim() : null;
}
