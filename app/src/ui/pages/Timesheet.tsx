import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "../session";
import { useData } from "../projectsData";
import { Banner, Empty, Loading, fmtShort } from "../components";
import { asText } from "../../lib/untrusted";
import { listLive } from "../../engine/store";
import type { PlanTask } from "../../engine/types";
import { use } from "../../lib/claude";
import { csvCell } from "../../domain/filters";
import { flatten, timeCsv, CAPACITY, NON_PROJECT, addDays, copyWeek, dayTotal, parseHours, projectHours, rowTotal, weekDays, weekStart, weekTotal, type Entries } from "../../domain/timesheet";

type Mode = "project" | "task";
type TaskRow = PlanTask & { projectKey: string };

/** One hours cell. Defined outside the page so it keeps focus while the page re-renders after a save. */
function Cell({ row, day, value, disabled, title, onSet }: { row: string; day: string; value: number; disabled?: boolean; title?: string; onSet: (row: string, day: string, text: string) => void }) {
  return (
    <input className="cell hours" inputMode="decimal" key={`${row}${day}${value}`} aria-label={`${row.replace(/^[ptn]:/, "")}, ${fmtShort(day)}`} title={title} disabled={disabled} defaultValue={value ? String(value) : ""}
      onBlur={(e) => { if (e.target.value.trim() !== (value ? String(value) : "")) onSet(row, day, e.target.value); }} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
  );
}

/** One screen, one week at a time (5.15). Only the person edits their own time (2.2). */
export function Timesheet() {
  const s = useSession(); const data = useData();
  const [start, setStart] = useState(() => weekStart(s.today));
  const days = useMemo(() => weekDays(start), [start]);
  const [entries, setEntries] = useState<Entries | null>(null);
  const [mode, setMode] = useState<Mode>("project");
  const [extra, setExtra] = useState<string[]>([]);
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [filter, setFilter] = useState({ mine: true, incomplete: true, thisWeek: false });
  const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  const path = s.userId ? `time/${s.userId}/weeks/${start}` : "";

  const mine = (data.rows ?? []).filter((r) => !r.archived && r.ownerId === s.sf?.id && r.status !== "Closed" && r.status !== "Cancelled");
  const mineKeys = mine.map((r) => r.key).join(",");

  async function exportTime() {
    const dl = await use("downloads");
    if (!dl || !s.store || !s.userId) { setErr("Downloads are not available to this page, so the file could not be saved."); return; }
    try {
      const rows = flatten((await s.store.list(`time/${s.userId}/weeks`)).map((x) => x.data as { entries?: Entries }));
      if (rows.length === 0) { setMsg("You have not logged any hours yet, so there is nothing to export."); return; }
      await dl.save({ filename: "my-time.csv", data: timeCsv(rows, csvCell) }); setMsg(`Saved my-time.csv with ${rows.length} entries. It holds your own time only.`);
    } catch (e) { setErr(`The file was not saved. ${e instanceof Error ? e.message : ""} Try again.`.replace("  ", " ")); }
  }
  useEffect(() => { const m = s.profileMode; if (m === "project" || m === "task") setMode(m); }, [s.profileMode]);

  const latest = useRef("");
  const load = useCallback(async () => {
    latest.current = path; // an answer for another week, arriving late, is ignored
    if (!s.store || !path) { setEntries({}); setErr(s.dbError || "The database is not available, so time cannot be saved."); return; }
    try { const doc = await s.store.get(path); if (latest.current === path) { setEntries(((doc?.entries as Entries | undefined) ?? {})); setErr(""); } }
    catch (e) { if (latest.current === path) { setEntries({}); setErr(`Your time could not be read. ${e instanceof Error ? e.message : String(e)} Reload the page to try again.`); } }
  }, [s.store, path, s.dbError]);
  useEffect(() => { setEntries(null); void load(); }, [load]);

  useEffect(() => {
    let live = true;
    (async () => {
      if (!s.store || mode !== "task") return;
      try {
        const keys = [...new Set([...mine.map((r) => r.key), ...extra])];
        const all = await Promise.all(keys.map(async (k) => (await listLive(s.store!, `projects/${k}/tasks`)).map((x) => ({ ...(x.data as unknown as PlanTask), projectKey: k }))));
        if (live) setTasks(all.flat());
      } catch (e) { if (live) setMsg(`Tasks could not be read. ${e instanceof Error ? e.message : String(e)}`); }
    })();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.store, mode, mineKeys, extra.join(",")]);

  if (entries === null || data.rows === null) return <><h1>Timesheet</h1><Loading what="your time" /></>;
  const all = data.rows.filter((r) => !r.archived);
  const projectKeys = [...new Set([...mine.map((r) => r.key), ...extra, ...Object.keys(entries).filter((k) => k.startsWith("p:")).map((k) => k.slice(2)), ...Object.keys(entries).filter((k) => k.startsWith("t:")).map((k) => /^t:(AC-\d+)-/.exec(k)?.[1] ?? "").filter(Boolean)])];
  const label = (k: string) => `${k} ${all.find((r) => r.key === k)?.account ?? ""}`.trim();

  async function save(next: Entries) {
    if (!s.store || !path) { setMsg("The database is not available, so the hours were not saved."); return; }
    setEntries(next);
    try { await s.store.put(path, { entries: next }); setMsg("Saved."); }
    catch (e) { setMsg(`Your hours were not saved. ${e instanceof Error ? e.message : String(e)} Try again.`); void load(); }
  }
  function setCell(row: string, day: string, text: string) {
    const p = parseHours(text);
    if (!p.ok) { setMsg(p.error); return; }
    const next: Entries = JSON.parse(JSON.stringify(entries)) as Entries;
    const r = (next[row] ??= {});
    if (p.hours === 0) delete r[day]; else r[day] = p.hours;
    void save(next);
  }
  async function copyLast() {
    if (!s.store || !s.userId) return;
    try {
      const prev = ((await s.store.get(`time/${s.userId}/weeks/${addDays(start, -7)}`))?.entries as Entries | undefined) ?? {};
      if (Object.keys(prev).length === 0) { setMsg("Last week has no hours to copy."); return; }
      void save(copyWeek(prev, entries!));
    } catch (e) { setMsg(`Last week could not be read. ${e instanceof Error ? e.message : String(e)}`); }
  }
  async function chooseMode(m: Mode) { setMode(m); try { await s.saveProfile({ timesheetMode: m }); } catch { /* the choice still applies on this page */ } }

  const total = weekTotal(entries, days);
  const head = <tr><th scope="col">{mode === "project" ? "Project" : "Task"}</th>{days.map((d) => <th scope="col" key={d}>{new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" }).format(new Date(d + "T00:00:00Z"))} {fmtShort(d)}</th>)}<th scope="col">Total</th></tr>;

  const shownTasks = tasks.filter((t) => (!filter.mine || mine.some((m) => m.key === t.projectKey) || extra.includes(t.projectKey)) && (!filter.incomplete || (t.status !== "Done" && t.status !== "Cancelled")) && (!filter.thisWeek || (t.start < addDays(start, 7) && t.end >= start)) && t.kind !== "milestone" && t.owner === "COM");

  return (
    <>
      <h1>Timesheet</h1>
      {err && <Banner tone="err">{err}</Banner>}
      <section className="card" aria-label="Week">
        <p>
          <button type="button" onClick={() => setStart(addDays(start, -7))}>Previous week</button>{" "}
          <strong>Week of {fmtShort(start)}</strong>{" "}
          <button type="button" onClick={() => setStart(addDays(start, 7))}>Next week</button>{" "}
          <button type="button" onClick={() => setStart(weekStart(s.today))}>This week</button>{" "}
          <button type="button" onClick={() => void copyLast()}>Copy last week</button>{" "}
          <button type="button" onClick={() => void exportTime()}>Export my time (CSV)</button>
        </p>
        <div role="group" aria-label="Timesheet mode"><button type="button" aria-pressed={mode === "project"} onClick={() => void chooseMode("project")}>By project</button> <button type="button" aria-pressed={mode === "task"} onClick={() => void chooseMode("task")}>By task</button></div>
        <p aria-live="polite"><strong>{total}</strong> of {CAPACITY} hours{total > CAPACITY ? <> <span className="badge warn">Over capacity by {total - CAPACITY}</span></> : null}. Totals are shown as entered, not capped.</p>
      </section>

      {mode === "task" && <section className="card" aria-label="Task filters"><div className="check-row">
        <label className="check"><input type="checkbox" checked={filter.mine} onChange={(e) => setFilter({ ...filter, mine: e.target.checked })} /> My projects</label>
        <label className="check"><input type="checkbox" checked={filter.incomplete} onChange={(e) => setFilter({ ...filter, incomplete: e.target.checked })} /> Not done</label>
        <label className="check"><input type="checkbox" checked={filter.thisWeek} onChange={(e) => setFilter({ ...filter, thisWeek: e.target.checked })} /> Due or running this week</label></div></section>}

      <section className="card" aria-labelledby="h-ts">
        <h2 id="h-ts">{mode === "project" ? "Hours by project" : "Hours by task"}</h2>
        <div className="scroll"><table className="plan"><thead>{head}</thead><tbody>
          {mode === "project" ? (projectKeys.length === 0 ? <tr><td colSpan={7}><Empty title="No projects yet.">Your open projects appear here. Use Add project to log time on another one.</Empty></td></tr>
            : projectKeys.map((k) => (
              <tr key={k}><th scope="row">{asText(label(k))}</th>{days.map((d) => { const h = projectHours(entries, k, d); return <td key={d}><Cell onSet={setCell} row={`p:${k}`} day={d} value={h.own + h.byTask} disabled={h.byTask > 0} title={h.byTask > 0 ? "Split by task. Change it in By task." : ""} /></td>; })}
                <td className="num">{days.reduce((n, d) => { const h = projectHours(entries, k, d); return n + h.own + h.byTask; }, 0)}</td></tr>))
          ) : (shownTasks.length === 0 ? <tr><td colSpan={7}><Empty title="No tasks match.">Change a filter, or switch to By project.</Empty></td></tr>
            : shownTasks.map((t) => <tr key={t.key}><th scope="row">{asText(t.projectKey)} {asText(t.title)}</th>{days.map((d) => <td key={d}><Cell onSet={setCell} row={`t:${t.key}`} day={d} value={entries[`t:${t.key}`]?.[d] ?? 0} /></td>)}<td className="num">{rowTotal(entries[`t:${t.key}`], days)}</td></tr>))}
          <tr className="group-row"><td colSpan={7}>Not on a project</td></tr>
          {NON_PROJECT.map((n) => <tr key={n}><th scope="row">{n}</th>{days.map((d) => <td key={d}><Cell onSet={setCell} row={`n:${n}`} day={d} value={entries[`n:${n}`]?.[d] ?? 0} /></td>)}<td className="num">{rowTotal(entries[`n:${n}`], days)}</td></tr>)}
          <tr><th scope="row">Total</th>{days.map((d) => <td key={d} className="num">{dayTotal(entries, d)}</td>)}<td className="num"><strong>{total}</strong></td></tr>
        </tbody></table></div>
        <div className="form"><label>Add project<select value="" onChange={(e) => { if (e.target.value) setExtra([...extra, e.target.value]); }}><option value="">Choose a project</option>{all.filter((r) => !projectKeys.includes(r.key)).map((r) => <option key={r.key} value={r.key}>{asText(r.key)} {asText(r.account)}</option>)}</select></label></div>
        {msg && <p role="status">{msg}</p>}
        <p className="muted">Hours go in steps of 0.25. Only you can change your own time. There is no approval step.</p>
      </section>
    </>
  );
}
