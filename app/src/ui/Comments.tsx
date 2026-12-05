import { useCallback, useEffect, useState } from "react";
import { useSession } from "./session";
import { listLive } from "../engine/store";
import { asText } from "../lib/untrusted";
import { fmtDate } from "./components";

interface Comment { id: string; text: string; byName: string; at: string }

/** Internal comments on a task. Stored under the task, never part of the customer view (2.6). Archived, never deleted. */
export function Comments({ projectKey, taskKey, editable }: { projectKey: string; taskKey: string; editable: boolean }) {
  const s = useSession();
  const path = `projects/${projectKey}/tasks/${taskKey}/comments`;
  const [list, setList] = useState<Comment[] | null>(null);
  const [text, setText] = useState(""); const [msg, setMsg] = useState(""); const [undo, setUndo] = useState("");
  const load = useCallback(async () => {
    if (!s.store) { setList([]); return; }
    try { setList((await listLive(s.store, path)).map((x) => ({ id: x.id, text: String(x.data.text ?? ""), byName: String(x.data.byName ?? ""), at: String(x.data.at ?? "") })).sort((a, b) => a.at.localeCompare(b.at))); }
    catch { setList([]); setMsg("Comments could not be read. Close the details and open them again."); }
  }, [s.store, path]);
  useEffect(() => { setList(null); setMsg(""); setUndo(""); void load(); }, [load]);
  async function add() {
    if (!s.store) return;
    const t = text.trim(); if (!t) { setMsg("Write the comment before you add it."); return; }
    try { await s.store.put(`${path}/${crypto.randomUUID()}`, { text: t.slice(0, 1000), byName: s.name || "Unknown", at: new Date().toISOString(), internal: true }); setText(""); setMsg("Comment added."); await load(); }
    catch (e) { setMsg(`The comment was not saved. ${e instanceof Error ? e.message : ""} Try again.`.replace("  ", " ")); }
  }
  async function archive(id: string) {
    if (!s.store) return;
    try { await s.store.archive(`${path}/${id}`); setUndo(id); setMsg("Comment archived."); await load(); } catch (e) { setMsg(`That comment was not archived. ${e instanceof Error ? e.message : ""}`); }
  }
  async function restore() { if (!s.store || !undo) return; try { await s.store.restore(`${path}/${undo}`); setUndo(""); setMsg("Comment restored."); await load(); } catch { setMsg("That comment could not be restored. Try again."); } }
  return (
    <section aria-labelledby={`h-cm-${taskKey}`}>
      <h3 id={`h-cm-${taskKey}`}>Comments <span className="badge idle">Internal</span></h3>
      {list === null ? <p className="muted">Loading comments.</p> : list.length === 0 ? <p className="muted">No comments yet. Add one to leave a note for the team. It is never shown to the customer.</p>
        : <ul>{list.map((c) => <li key={c.id}>{asText(c.text)} <span className="muted">· {asText(c.byName)}{c.at ? `, ${fmtDate(c.at.slice(0, 10))}` : ""}</span> {editable && <button type="button" className="link" aria-label={`Archive comment: ${c.text.slice(0, 40)}`} onClick={() => void archive(c.id)}>Archive</button>}</li>)}</ul>}
      {editable && <div className="form"><label>Add a comment<textarea rows={2} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} /></label><div className="actions"><button type="button" onClick={() => void add()}>Add comment</button></div></div>}
      {msg && <p role="status" className="muted">{msg} {undo && <button type="button" className="link" onClick={() => void restore()}>Undo</button>}</p>}
    </section>
  );
}
