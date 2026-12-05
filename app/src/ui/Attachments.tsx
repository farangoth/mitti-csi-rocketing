import { useCallback, useEffect, useState } from "react";
import { useSession } from "./session";
import { listLive } from "../engine/store";
import { checkLink } from "../domain/attachments";
import { asText, safeHttpsUrl } from "../lib/untrusted";

interface Link { id: string; url: string; label: string; byName: string }

/** Links on a task, such as a customer document or a Slack thread. Internal only. Never part of the customer view (2.6). Archived, never deleted. */
export function Attachments({ projectKey, taskKey, editable }: { projectKey: string; taskKey: string; editable: boolean }) {
  const s = useSession();
  const path = `projects/${projectKey}/tasks/${taskKey}/links`;
  const [list, setList] = useState<Link[] | null>(null);
  const [url, setUrl] = useState(""); const [label, setLabel] = useState(""); const [msg, setMsg] = useState(""); const [undo, setUndo] = useState("");
  const load = useCallback(async () => {
    if (!s.store) { setList([]); return; }
    try { setList((await listLive(s.store, path)).map((x) => ({ id: x.id, url: String(x.data.url ?? ""), label: String(x.data.label ?? ""), byName: String(x.data.byName ?? "") }))); }
    catch { setList([]); setMsg("Links could not be read. Close the details and open them again."); }
  }, [s.store, path]);
  useEffect(() => { setList(null); setMsg(""); setUndo(""); void load(); }, [load]);
  async function add() {
    if (!s.store) return;
    const c = checkLink(url, label); if (!c.ok) { setMsg(c.error); return; }
    try { await s.store.put(`${path}/${crypto.randomUUID()}`, { url: c.url, label: c.label, byName: s.name || "Unknown", at: new Date().toISOString(), internal: true }); setUrl(""); setLabel(""); setMsg("Link added."); await load(); }
    catch (e) { setMsg(`The link was not saved. ${e instanceof Error ? e.message : ""} Try again.`.replace("  ", " ")); }
  }
  async function archive(id: string) { if (!s.store) return; try { await s.store.archive(`${path}/${id}`); setUndo(id); setMsg("Link archived."); await load(); } catch { setMsg("That link was not archived. Try again."); } }
  async function restore() { if (!s.store || !undo) return; try { await s.store.restore(`${path}/${undo}`); setUndo(""); setMsg("Link restored."); await load(); } catch { setMsg("That link could not be restored. Try again."); } }
  return (
    <section aria-labelledby={`h-ln-${taskKey}`}>
      <h3 id={`h-ln-${taskKey}`}>Links <span className="badge idle">Internal</span></h3>
      {list === null ? <p className="muted">Loading links.</p> : list.length === 0 ? <p className="muted">No links yet. Add a link to a document or a thread. Files cannot be uploaded here. Links are never shown to the customer.</p>
        : <ul>{list.map((l) => <li key={l.id}>{safeHttpsUrl(l.url) ? <a href={safeHttpsUrl(l.url)!} target="_blank" rel="noopener noreferrer">{asText(l.label)}</a> : asText(l.label)} {editable && <button type="button" className="link" aria-label={`Archive link ${l.label}`} onClick={() => void archive(l.id)}>Archive</button>}</li>)}</ul>}
      {editable && <div className="form"><label>Link address<input type="url" inputMode="url" maxLength={1000} placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} /></label><label>Link name<input maxLength={100} value={label} onChange={(e) => setLabel(e.target.value)} /></label><div className="actions"><button type="button" onClick={() => void add()}>Add link</button></div></div>}
      {msg && <p role="status" className="muted">{msg} {undo && <button type="button" className="link" onClick={() => void restore()}>Undo</button>}</p>}
    </section>
  );
}
