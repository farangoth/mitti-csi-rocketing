/** Attachments are links, not files: the artifact has no file store. Internal only. */
export interface LinkOk { ok: true; url: string; label: string }
export interface LinkBad { ok: false; error: string }

export function checkLink(rawUrl: string, rawLabel: string): LinkOk | LinkBad {
  const t = rawUrl.trim();
  if (!t) return { ok: false, error: "Paste the link first." };
  if (t.length > 1000) return { ok: false, error: "The link is over 1,000 characters. Use a shorter link." };
  if (!/^https:\/\//i.test(t)) return { ok: false, error: "Links must start with https://. Other kinds of links are not allowed." };
  let u: URL;
  try { u = new URL(t); } catch { return { ok: false, error: "That is not a valid link. Copy it again from the address bar." }; }
  if (u.username || u.password) return { ok: false, error: "The link contains a username or password. Remove it, then add the link again." };
  const label = rawLabel.trim().slice(0, 100) || u.hostname;
  return { ok: true, url: u.toString(), label };
}
