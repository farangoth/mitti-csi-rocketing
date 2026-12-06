import { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "./session";
import { useData } from "./projectsData";
import { addOnSets, applySet, readSet, setFromTasks, type TaskSet } from "../domain/taskSets";
import { commitChange } from "../domain/planStore";
import { PHASE_NAMES } from "../domain/summary";
import { Banner } from "./components";
import { asText } from "../lib/untrusted";
import type { TabProps } from "./pages/Overview";

/** Task sets, 5.16 (FB-1035): save part of a plan as your own set, or add a set to this project. Only new tasks are added. */
export function TaskSets({ d, reload }: Pick<TabProps, "d" | "reload">) {
  const s = useSession(); const data = useData();
  const [mine, setMine] = useState<TaskSet[] | null>(null);
  const [pick, setPick] = useState(""); const [name, setName] = useState(""); const [group, setGroup] = useState("");
  const [msg, setMsg] = useState<{ tone: "info" | "err"; text: string; undo?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const base = s.userId ? `personalSets/${s.userId}/sets` : "";
  const load = useCallback(async () => {
    if (!s.store || !base) { setMine([]); return; }
    try { setMine((await s.store.list(base)).map((x) => readSet(x.id, x.data)).filter((x): x is TaskSet => x !== null).sort((a, b) => a.name.localeCompare(b.name))); }
    catch { setMine([]); setMsg({ tone: "err", text: "Your saved sets could not be read. Reload the page to try again." }); }
  }, [s.store, base]);
  useEffect(() => { void load(); }, [load]);
  const sets = useMemo(() => [...(mine ?? []), ...addOnSets()], [mine]);
  const chosen = sets.find((x) => `${x.kind}:${x.id}` === pick);
  const groups = useMemo(() => [...new Set(d.tasks.filter((t) => !t.archived).map((t) => t.group))], [d.tasks]);

  async function save() {
    if (!s.store || !base || busy) return;
    const n = name.trim(); if (!n) { setMsg({ tone: "err", text: "Give the set a name first." }); return; }
    const r = setFromTasks(d.tasks, group || null);
    if (r.rows.length === 0) { setMsg({ tone: "err", text: "There are no tasks to save in that choice. Pick another group." }); return; }
    setBusy(true);
    try {
      await s.store.put(`${base}/${crypto.randomUUID()}`, { name: n.slice(0, 80), rows: r.rows, savedAt: new Date().toISOString() } as never, { log: false });
      setName(""); await load();
      setMsg({ tone: "info", text: `Saved "${n}" with ${r.rows.length} ${r.rows.length === 1 ? "task" : "tasks"}.${r.dropped ? ` ${r.dropped} ${r.dropped === 1 ? "dependency" : "dependencies"} on tasks outside the set ${r.dropped === 1 ? "was" : "were"} left out.` : ""} Dates and status are not saved.` });
    } catch { setMsg({ tone: "err", text: "The set was not saved. Nothing was changed. Try again." }); } finally { setBusy(false); }
  }
  async function add() {
    if (!s.store || !chosen || busy) return;
    setBusy(true);
    try {
      const a = applySet(d.tasks, d.project.key, chosen, { today: s.today, projectStart: d.project.startDate, reserved: d.taskKeys });
      await commitChange(s.store, d.project, a, `Added the set "${chosen.name}" (${a.added.length} tasks)`, s.today);
      setMsg({ tone: "info", text: `Added ${a.added.length} ${a.added.length === 1 ? "task" : "tasks"} from "${chosen.name}". Each one can be archived from its details.` });
      setPick(""); await reload(); data.reload();
    } catch (e) { setMsg({ tone: "err", text: `Nothing was added. ${e instanceof Error ? e.message : ""} Try again.`.replace("  ", " ") }); } finally { setBusy(false); }
  }
  async function archive(id: string, nm: string) {
    if (!s.store) return;
    try { await s.store.archive(`${base}/${id}`); await load(); setPick(""); setMsg({ tone: "info", text: `Archived "${nm}".`, undo: id }); }
    catch { setMsg({ tone: "err", text: "The set was not archived. Nothing was changed." }); }
  }
  async function undo(id: string) { if (!s.store) return; try { await s.store.restore(`${base}/${id}`); await load(); setMsg({ tone: "info", text: "The set is back." }); } catch { setMsg({ tone: "err", text: "The set could not be restored. Try again." }); } }

  return (
    <details className="card">
      <summary>Task sets</summary>
      <p className="muted">Save a group of tasks, or the whole plan, as your own set. Add your sets or an add-on to this project. Only new tasks are added. Your sets are kept under your name.</p>
      <h3>Save as my set</h3>
      <div className="actions">
        <label>Set name<input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></label>
        <label>Tasks<select value={group} onChange={(e) => setGroup(e.target.value)}><option value="">The whole plan</option>{groups.map((g) => <option key={g} value={g}>{asText(g)}</option>)}</select></label>
        <button type="button" disabled={busy || !name.trim()} onClick={() => void save()}>Save as my set</button>
      </div>
      <h3>Add a set to this project</h3>
      {mine !== null && mine.length === 0 && <p className="muted">You have no saved sets yet. Sets you save appear here, with the add-ons.</p>}
      <div className="actions">
        <label>Set<select value={pick} onChange={(e) => setPick(e.target.value)}>
          <option value="">Choose a set</option>
          {(mine ?? []).length > 0 && <optgroup label="My sets">{mine!.map((x) => <option key={x.id} value={`personal:${x.id}`}>{asText(x.name)} ({x.rows.length})</option>)}</optgroup>}
          <optgroup label="Add-ons">{addOnSets().map((x) => <option key={x.id} value={`addon:${x.id}`}>{asText(x.name)}</option>)}</optgroup>
        </select></label>
        <button type="button" className="primary" disabled={busy || !chosen} onClick={() => void add()}>{chosen ? `Add ${chosen.rows.length} ${chosen.rows.length === 1 ? "task" : "tasks"}` : "Add tasks"}</button>
        {chosen?.kind === "personal" && <button type="button" onClick={() => void archive(chosen.id, chosen.name)}>Archive this set</button>}
      </div>
      {chosen && (
        <div className="tablewrap"><table><caption className="sr-only">Tasks in the set</caption>
          <thead><tr><th scope="col">Task</th><th scope="col">Phase</th><th scope="col">Group</th><th scope="col">Owner</th><th scope="col">Days</th></tr></thead>
          <tbody>{chosen.rows.slice(0, 30).map((r, i) => <tr key={i}><th scope="row">{asText(r.title)}</th><td>{PHASE_NAMES[r.phase]}</td><td>{asText(r.group)}</td><td>{r.owner || "None"}</td><td>{r.duration}</td></tr>)}</tbody></table>
          {chosen.note && <p className="muted">{chosen.note}</p>}
        </div>
      )}
      {msg && <Banner tone={msg.tone}>{msg.text}{msg.undo && <> <button type="button" className="link" onClick={() => void undo(msg.undo!)}>Undo</button></>}</Banner>}
      <p className="muted">Publishing a set for the whole team is not built. Only the artifact owner can write shared library data.</p>
    </details>
  );
}
