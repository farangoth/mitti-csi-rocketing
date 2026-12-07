import { useEffect, useMemo, useState, type ReactNode } from "react";
import { flatten, hoursOnTask, type Entries } from "../../domain/timesheet";
import { Comments } from "../Comments";
import { Attachments } from "../Attachments";
import { ImportTasks } from "../ImportTasks";
import { TaskSets } from "../TaskSets";
import { raiseIssue } from "../../domain/raidActions";
import { dropId, lanesOf, LANE_OPTIONS, statusOfDrop, type LaneBy } from "../../domain/swimlanes";
import { DndContext, KeyboardSensor, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { useSession } from "../session";
import { useData } from "../projectsData";
import { Banner, Empty, RagPill, fmtShort } from "../components";
import { asText, safeHttpsUrl } from "../../lib/untrusted";
import type { TabProps } from "./Overview";
import type { PlanTask, TaskStatus } from "../../engine/types";
import { PHASE_NAMES } from "../../domain/summary";
import { addTask, applyChange, PlanError, removeTask, taskDelay, type Applied, type PlanChange } from "../../domain/plan";
import { commitChange, undoChange } from "../../domain/planStore";
import { taskRag } from "../../domain/rag";
import { loadProject } from "../../domain/projects";

export const STATUSES: TaskStatus[] = ["Not started", "Ready", "In progress", "Blocked", "Done", "Cancelled"];
const OWNERS = ["COM", "CSE", "CDA", "Customer", "AE", "CSM", "Partner"] as const;
const COLUMNS: TaskStatus[] = ["Not started", "Ready", "In progress", "Blocked", "Done"];

interface PlanFilters { owner: string; status: string; phase: string; visibility: string }
/** Filters are kept when switching views, and when leaving and coming back (5.6). */
let kept: PlanFilters = { owner: "", status: "", phase: "", visibility: "" };
let keptView: "list" | "kanban" = "list";
/** Collapsed phase and group headings, kept while you move between tabs. Ids start with the project key. */
let keptCollapsed = new Set<string>();

interface Last { a: Applied; added: string | null; label: string; archived?: PlanTask }

/** All plan changes go through here: validate, save, report, allow undo. */
export function usePlan({ d, reload }: Pick<TabProps, "d" | "reload">) {
  const s = useSession(); const data = useData();
  const [msg, setMsg] = useState(""); const [last, setLast] = useState<Last | null>(null); const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState<{ key: string; status: TaskStatus } | null>(null);
  const ctx = { today: s.today, projectStart: d.project.startDate, reserved: d.taskKeys };

  async function run(label: string, make: (tasks: PlanTask[], ctx: { today: string; projectStart: string; reserved: string[] }) => Applied & { key?: string }, requested?: { key: string; status: TaskStatus }): Promise<boolean> {
    if (!s.store) { setMsg("The database is not available, so the change was not saved."); return false; }
    if (busy) return false;
    setBusy(true);
    try {
      // Plan from the stored tasks, not the page's copy, so a change someone else saved a moment ago is built on, not overwritten.
      const fresh = await loadProject(s.store, d.project.key);
      const a = make(fresh?.tasks ?? d.tasks, { ...ctx, reserved: fresh?.taskKeys ?? d.taskKeys });
      if (a.changed.length === 0) { setMsg("Nothing changed."); return false; }
      await commitChange(s.store, d.project, a, label, s.today);
      setLast({ a, added: "key" in a && a.key ? a.key : null, label });
      const moved = a.changed.length - 1;
      const got = requested ? a.tasks.find((t) => t.key === requested.key)?.status : undefined;
      const auto = requested && got && got !== requested.status ? ` It is ${got}, because ${got === "Ready" ? "its predecessors are done" : "a predecessor is still open"}. Ready is set automatically.` : "";
      setMsg(`${label}.${moved > 0 ? ` ${moved} later ${moved === 1 ? "task was" : "tasks were"} moved.` : ""}${auto}`);
      await reload(); data.reload();
      return true;
    } catch (e) { setMsg(e instanceof PlanError ? e.message : `The change was not saved. ${e instanceof Error ? e.message : String(e)} Try again.`); return false; }
    finally { setBusy(false); }
  }
  const change = (key: string, c: PlanChange, label?: string) => {
    const t = d.tasks.find((x) => x.key === key);
    return run(label ?? `Updated ${t?.title ?? key}`, (tasks, cx) => applyChange(tasks, key, c, cx), c.status ? { key, status: c.status } : undefined);
  };
  /** Blocked and cancelled need a reason, so ask first (5.7). */
  const setStatus = (key: string, status: TaskStatus) => {
    const t = d.tasks.find((x) => x.key === key);
    if (!t || t.status === status) return Promise.resolve();
    if (status === "Blocked" || status === "Cancelled") { setAsk({ key, status }); return Promise.resolve(); }
    return change(key, { status }, `${t.title} is now ${status.toLowerCase()}`);
  };
  const add = (i: Parameters<typeof addTask>[2]) => run(`Added ${i.title.trim()}`, (tasks, cx) => addTask(tasks, d.project.key, i, cx));
  async function archive(key: string) {
    const t = d.tasks.find((x) => x.key === key);
    if (!t || !s.store || busy) return;
    setBusy(true);
    try {
      const fresh = await loadProject(s.store, d.project.key);
      const a = removeTask(fresh?.tasks ?? d.tasks, key, ctx);
      await commitChange(s.store, d.project, a, `Archived ${t.title}`, s.today);
      await s.store.archive(`projects/${d.project.key}/tasks/${key}`);
      setLast({ a, added: null, label: `Archived ${t.title}`, archived: t });
      setMsg(`Archived ${t.title}.${a.changed.length ? ` ${a.changed.length} later ${a.changed.length === 1 ? "task was" : "tasks were"} moved.` : ""}`);
      await reload(); data.reload();
    } catch (e) { setMsg(e instanceof PlanError ? e.message : `The task was not archived. ${e instanceof Error ? e.message : String(e)} Try again.`); }
    finally { setBusy(false); }
  }
  async function undo() {
    if (!last || !s.store || busy) return;
    setBusy(true);
    try {
      if (last.archived) await s.store.restore(`projects/${d.project.key}/tasks/${last.archived.key}`);
      await undoChange(s.store, d.project, last.archived ? [...d.tasks, last.archived] : d.tasks, last.a, last.added, s.today); setMsg(`Undone: ${last.label}.`); setLast(null); await reload(); data.reload(); }
    catch (e) { setMsg(`The undo was not saved. ${e instanceof Error ? e.message : String(e)}`); }
    finally { setBusy(false); }
  }
  return { msg, last, busy, ask, setAsk, change, setStatus, add, archive, undo };
}
type PlanApi = ReturnType<typeof usePlan>;

function ReasonPrompt({ api, d }: { api: PlanApi; d: TabProps["d"] }) {
  const [reason, setReason] = useState("");
  if (!api.ask) return null;
  const t = d.tasks.find((x) => x.key === api.ask!.key);
  return (
    <section className="card" role="dialog" aria-label="Reason needed" aria-modal="false">
      <h2>Why is this task {api.ask.status.toLowerCase()}?</h2>
      <p>{asText(t?.title ?? "")}</p>
      <label>Reason<input value={reason} maxLength={300} autoFocus onChange={(e) => setReason(e.target.value)} /></label>
      <p>
        <button type="button" disabled={!reason.trim()} onClick={() => { const a = api.ask!; setReason(""); api.setAsk(null); void api.change(a.key, { status: a.status, reason }, `${t?.title ?? a.key} is now ${a.status.toLowerCase()}`); }}>Save reason</button>{" "}
        <button type="button" className="link" onClick={() => { setReason(""); api.setAsk(null); }}>Cancel</button>
      </p>
    </section>
  );
}

function apply(tasks: PlanTask[], f: PlanFilters): PlanTask[] {
  return tasks.filter((t) => (!f.owner || t.owner === f.owner) && (!f.status || t.status === f.status) && (f.phase === "" || String(t.phase) === f.phase)
    && (!f.visibility || (f.visibility === "internal" ? t.internal : !t.internal)));
}

export function PlanPage({ d, reload, editable }: TabProps) {
  const api = usePlan({ d, reload });
  const [f, setF] = useState<PlanFilters>(kept);
  const [view, setView] = useState(keptView);
  const [open, setOpen] = useState<string | null>(null);
  const set = (n: PlanFilters) => { kept = n; setF(n); };
  const shown = useMemo(() => apply(d.tasks, f), [d.tasks, f]);
  const sel = (k: keyof PlanFilters, label: string, opts: [string, string][]) => (
    <label>{label}<select value={f[k]} onChange={(e) => set({ ...f, [k]: e.target.value })}><option value="">All</option>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
  );
  return (
    <>
      <section className="card" aria-label="Plan filters">
        <div className="form">
          {sel("owner", "Owner", OWNERS.map((o) => [o, o]))}
          {sel("status", "Status", STATUSES.map((x) => [x, x]))}
          {sel("phase", "Phase", PHASE_NAMES.map((n, i) => [String(i), n]))}
          {sel("visibility", "Visibility", [["internal", "Internal only"], ["customer", "Customer-visible"]])}
          <div className="seg" role="group" aria-label="View">
            <button type="button" aria-pressed={view === "list"} onClick={() => { keptView = "list"; setView("list"); }}>List</button>
            <button type="button" aria-pressed={view === "kanban"} onClick={() => { keptView = "kanban"; setView("kanban"); }}>Board</button>
          </div>
        </div>
        <p className="muted">Showing {shown.length} of {d.tasks.length} tasks. Filters stay when you switch views.</p>
      </section>
      <div role="status" aria-live="polite">{api.msg && <p>{api.msg} {api.last && <button type="button" className="link" onClick={() => void api.undo()}>Undo</button>}</p>}</div>
      <ReasonPrompt api={api} d={d} />
      {shown.length === 0 ? <Empty title="No tasks match.">Clear a filter to see more of the plan.</Empty>
        : view === "list" ? <ListView d={d} tasks={shown} editable={editable} api={api} onOpen={setOpen} /> : <Board d={d} tasks={shown} editable={editable} api={api} onOpen={setOpen} />}
      {editable && <AddTask d={d} api={api} />}
      {editable && <ImportTasks d={d} reload={reload} />}
      {editable && <TaskSets d={d} reload={reload} />}
      {open && <Drawer d={d} task={d.tasks.find((t) => t.key === open)} editable={editable} api={api} onClose={() => setOpen(null)} />}
    </>
  );
}

/** A text, number or date cell: saves when you leave it or press Enter, like a spreadsheet (FB-1042). */
function Cell({ value, onSave, type = "text", label, disabled, min }: { value: string; onSave: (v: string) => void; type?: "text" | "number" | "date"; label: string; disabled?: boolean; min?: number }) {
  return <input key={value} type={type} aria-label={label} defaultValue={value} disabled={disabled} {...(min !== undefined ? { min } : {})} className={`cell ${type}`}
    onBlur={(e) => { if (e.target.value !== value && e.target.value !== "") onSave(e.target.value); }} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />;
}

function ListView({ d, tasks, editable, api, onOpen }: { d: TabProps["d"]; tasks: PlanTask[]; editable: boolean; api: PlanApi; onOpen: (k: string) => void }) {
  const s = useSession();
  const [collapsed, setCollapsedState] = useState(keptCollapsed);
  const setCollapsed = (n: Set<string>) => { keptCollapsed = n; setCollapsedState(n); };
  const pid = (x: string) => `${d.project.key}|${x}`;
  const toggle = (id: string) => { const n = new Set(collapsed); if (n.has(pid(id))) n.delete(pid(id)); else n.add(pid(id)); setCollapsed(n); };
  const allIds = [...new Set(tasks.flatMap((t) => [`p${t.phase}`, `g${t.phase}|${t.group}`]))];
  const byKey = useMemo(() => new Map(d.tasks.map((t) => [t.key, t])), [d.tasks]);
  const phases = [...new Set(tasks.map((t) => t.phase))].sort((a, b) => a - b);
  const rows: ReactNode[] = [];
  for (const ph of phases) {
    const inPh = tasks.filter((t) => t.phase === ph);
    const work = inPh.filter((t) => t.kind !== "milestone");
    const phOpen = !collapsed.has(pid(`p${ph}`));
    rows.push(<tr key={`p${ph}`} className="phase-row"><th scope="rowgroup" colSpan={8}><button type="button" className="fold" aria-expanded={phOpen} onClick={() => toggle(`p${ph}`)}><span aria-hidden="true">{phOpen ? "▾" : "▸"}</span> {PHASE_NAMES[ph]}</button> <span className="muted">· {work.filter((t) => t.status === "Done").length} of {work.length} done · {fmtShort(inPh.reduce((m, t) => (t.start < m ? t.start : m), inPh[0]!.start))} to {fmtShort(inPh.reduce((m, t) => (t.end > m ? t.end : m), inPh[0]!.end))}</span></th></tr>);
    if (!phOpen) continue;
    for (const g of [...new Set(inPh.map((t) => t.group))]) {
      const gOpen = !collapsed.has(pid(`g${ph}|${g}`));
      const inG = inPh.filter((x) => x.group === g);
      rows.push(<tr key={`g${ph}${g}`} className="group-row"><td colSpan={8}><button type="button" className="fold" aria-expanded={gOpen} onClick={() => toggle(`g${ph}|${g}`)}><span aria-hidden="true">{gOpen ? "▾" : "▸"}</span> {asText(g)}</button> <span className="muted">· {inG.length} {inG.length === 1 ? "task" : "tasks"}</span></td></tr>);
      if (!gOpen) continue;
      for (const t of inG) {
        const r = taskRag(t, byKey, s.today);
        const locked = !editable || api.busy;
        rows.push(
          <tr key={t.key}>
            <td><Cell label={`Title of ${t.key}`} value={t.title} disabled={locked} onSave={(v) => void api.change(t.key, { title: v })} />{t.internal && <span className="badge idle">Internal</span>} <span className="muted mono">{t.key.slice(-4)}</span>{t.reason && <div className="muted">Reason: {asText(t.reason)}</div>}</td>
            <td><select aria-label={`Owner of ${t.key}`} value={t.owner} disabled={locked} onChange={(e) => void api.change(t.key, { owner: e.target.value as PlanTask["owner"] })}>{OWNERS.map((o) => <option key={o}>{o}</option>)}{!OWNERS.includes(t.owner as never) && <option>{t.owner}</option>}</select></td>
            <td><select aria-label={`Status of ${t.key}`} value={t.status} disabled={locked} onChange={(e) => void api.setStatus(t.key, e.target.value as TaskStatus)}>{STATUSES.map((x) => <option key={x}>{x}</option>)}</select></td>
            <td><Cell type="date" label={`Start of ${t.key}`} value={t.start} disabled={locked || t.status === "Done" || t.kind === "milestone"} onSave={(v) => void api.change(t.key, { earliestStart: v })} /></td>
            <td><Cell type="date" label={`End of ${t.key}`} value={t.end} disabled={locked || t.status === "Done" || t.kind === "milestone"} onSave={(v) => void api.change(t.key, { end: v })} /></td>
            <td className="num">{t.kind === "milestone" ? "Milestone" : <Cell type="number" min={1} label={`Working days of ${t.key}`} value={String(t.duration)} disabled={locked || t.status === "Done"} onSave={(v) => void api.change(t.key, { duration: Number(v) })} />}{taskDelay(t) !== 0 && <div className="muted">{taskDelay(t) > 0 ? `+${taskDelay(t)}` : taskDelay(t)} d</div>}</td>
            <td><RagPill rag={r.rag} /></td>
            <td><button type="button" className="link" onClick={() => onOpen(t.key)} aria-label={`Open ${t.title}`}>Details</button></td>
          </tr>);
      }
    }
  }
  const anyOpen = allIds.some((i) => !collapsed.has(pid(i)));
  return <div className="scroll"><p className="foldbar"><button type="button" className="link" onClick={() => setCollapsed(anyOpen ? new Set([...collapsed, ...allIds.map(pid)]) : new Set([...collapsed].filter((x) => !allIds.map(pid).includes(x))))}>{anyOpen ? "Collapse all" : "Expand all"}</button></p><table className="plan"><thead><tr><th scope="col">Task</th><th scope="col">Owner</th><th scope="col">Status</th><th scope="col">Start</th><th scope="col">End</th><th scope="col">Working days</th><th scope="col">RAG</th><th scope="col"><span className="sr">Details</span></th></tr></thead><tbody>{rows}</tbody></table></div>;
}

function Card({ t, editable, api, onOpen, rag }: { t: PlanTask; editable: boolean; api: PlanApi; onOpen: (k: string) => void; rag: string }) {
  const drag = useDraggable({ id: t.key, disabled: !editable || t.status === "Cancelled" });
  const style = drag.transform ? { transform: `translate(${drag.transform.x}px, ${drag.transform.y}px)`, zIndex: 3 } : undefined;
  return (
    <li ref={drag.setNodeRef} style={style} className={`kcard${drag.isDragging ? " dragging" : ""}`} data-task={t.key}>
      <div className="khandle" {...drag.listeners} {...drag.attributes} aria-label={`Drag ${t.title}. Use the status menu if you cannot drag.`}>{asText(t.title)}</div>
      <div className="muted">{t.owner || "No owner"} · due {fmtShort(t.end)} · {PHASE_NAMES[t.phase]}</div>
      <div><RagPill rag={rag} /> <button type="button" className="link" onClick={() => onOpen(t.key)}>Details</button></div>
      <select aria-label={`Status of ${t.key}`} value={t.status} disabled={!editable || api.busy} onChange={(e) => void api.setStatus(t.key, e.target.value as TaskStatus)}>{STATUSES.map((x) => <option key={x}>{x}</option>)}</select>
    </li>
  );
}
function Column({ id, status, children, count }: { id: string; status: TaskStatus; children: ReactNode; count: number }) {
  const drop = useDroppable({ id });
  return <section ref={drop.setNodeRef} className={`kcol${drop.isOver ? " over" : ""}`} aria-label={status} data-column={status}><h2>{status} <span className="muted">{count}</span></h2><ul>{children}</ul></section>;
}
let keptLanes: LaneBy = "none";
function Board({ d, tasks, editable, api, onOpen }: { d: TabProps["d"]; tasks: PlanTask[]; editable: boolean; api: PlanApi; onOpen: (k: string) => void }) {
  const s = useSession();
  const [by, setBy] = useState<LaneBy>(keptLanes);
  const byKey = useMemo(() => new Map(d.tasks.map((t) => [t.key, t])), [d.tasks]);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor));
  const onEnd = (e: DragEndEvent) => { const st = e.over ? statusOfDrop(String(e.over.id)) : ""; if (COLUMNS.includes(st as TaskStatus)) void api.setStatus(String(e.active.id), st as TaskStatus); };
  const cancelled = tasks.filter((t) => t.status === "Cancelled");
  const lanes = lanesOf(tasks.filter((t) => t.status !== "Cancelled"), by);
  return (
    <DndContext sensors={sensors} onDragEnd={onEnd}>
      <label>Swimlanes<select value={by} onChange={(e) => { keptLanes = e.target.value as LaneBy; setBy(keptLanes); }}>{LANE_OPTIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      {lanes.length === 0 && <p className="muted">No tasks match the filters. Tasks appear here in a column for each status.</p>}
      {lanes.map((ln) => (
        <div key={ln.id} className="lane" role="group" aria-label={by === "none" ? "Board" : `Lane ${ln.label}`}>
          {by !== "none" && <h3 className="lane-title">{asText(ln.label)} <span className="muted">{ln.tasks.length}</span></h3>}
          <div className="board">{COLUMNS.map((c) => { const col = ln.tasks.filter((t) => t.status === c); return <Column key={c} id={dropId(ln.id, c)} status={c} count={col.length}>{col.map((t) => <Card key={t.key} t={t} editable={editable} api={api} onOpen={onOpen} rag={taskRag(t, byKey, s.today).rag} />)}</Column>; })}</div>
        </div>
      ))}
      {cancelled.length > 0 && <p className="muted">{cancelled.length} cancelled {cancelled.length === 1 ? "task is" : "tasks are"} hidden from the board. Use the List to see {cancelled.length === 1 ? "it" : "them"}.</p>}
    </DndContext>
  );
}

function AddTask({ d, api }: { d: TabProps["d"]; api: PlanApi }) {
  const [title, setTitle] = useState(""); const [phase, setPhase] = useState(3); const [owner, setOwner] = useState<PlanTask["owner"]>("COM"); const [dur, setDur] = useState(1); const [internal, setInternal] = useState(false); const [group, setGroup] = useState("");
  const groups = [...new Set(d.tasks.filter((t) => t.phase === phase).map((t) => t.group))];
  return (
    <section className="card" aria-labelledby="h-add-task">
      <h2 id="h-add-task">Add a task</h2>
      <div className="form">
        <label>Title<input value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} /></label>
        <label>Phase<select value={phase} onChange={(e) => { setPhase(Number(e.target.value)); setGroup(""); }}>{PHASE_NAMES.map((n, i) => <option key={n} value={i}>{n}</option>)}</select></label>
        <label>Group<select value={group} onChange={(e) => setGroup(e.target.value)}><option value="">Added tasks</option>{groups.map((g) => <option key={g}>{asText(g)}</option>)}</select></label>
        <label>Owner<select value={owner} onChange={(e) => setOwner(e.target.value as PlanTask["owner"])}>{OWNERS.map((o) => <option key={o}>{o}</option>)}</select></label>
        <label>Working days<input type="number" min={1} value={dur} onChange={(e) => setDur(Number(e.target.value))} /></label>
        <label className="check"><input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} /> Internal only</label>
        <div className="actions"><button type="button" disabled={api.busy} onClick={() => { void api.add({ title, phase: phase as PlanTask["phase"], group, owner, duration: dur, internal }).then((ok) => { if (ok) setTitle(""); }); }}>Add task</button></div>
      </div>
      <p className="muted">The new task starts at the project start date or when its predecessors end. Add predecessors in its details.</p>
    </section>
  );
}

/** Description, deliverable link, and collateral link, 5.7. Internal only. Saved with the same checks as every plan change. */
function TaskCard({ task, editable, api }: { task: PlanTask; editable: boolean; api: PlanApi }) {
  const [desc, setDesc] = useState(task.description ?? ""); const [del, setDel] = useState(task.deliverableUrl ?? ""); const [col, setCol] = useState(task.collateralUrl ?? "");
  const same = desc === (task.description ?? "") && del === (task.deliverableUrl ?? "") && col === (task.collateralUrl ?? "");
  const link = (u?: string) => (u && safeHttpsUrl(u) ? <a href={safeHttpsUrl(u)!} target="_blank" rel="noopener noreferrer">Open</a> : null);
  return (
    <section aria-labelledby={`h-card-${task.key}`}>
      <h3 id={`h-card-${task.key}`}>Task card <span className="badge idle">Internal</span></h3>
      {!editable ? (
        <dl><dt>Description</dt><dd>{task.description ? asText(task.description) : "None yet."}</dd><dt>Deliverable</dt><dd>{link(task.deliverableUrl) ?? "None yet."}</dd><dt>Collateral</dt><dd>{link(task.collateralUrl) ?? "None yet."}</dd></dl>
      ) : (
        <div className="form">
          <label>Description<textarea rows={3} maxLength={2000} value={desc} onChange={(e) => setDesc(e.target.value)} /></label>
          <label>Deliverable link<input type="url" inputMode="url" placeholder="https://" maxLength={1000} value={del} onChange={(e) => setDel(e.target.value)} /></label>
          <label>Collateral link<input type="url" inputMode="url" placeholder="https://" maxLength={1000} value={col} onChange={(e) => setCol(e.target.value)} /></label>
          <div className="actions"><button type="button" disabled={same || api.busy} onClick={() => void api.change(task.key, { description: desc, deliverableUrl: del, collateralUrl: col }, `Task card updated: ${task.title}`)}>Save task card</button></div>
        </div>
      )}
    </section>
  );
}

function Drawer({ d, task, editable, api, onClose }: { d: TabProps["d"]; task: PlanTask | undefined; editable: boolean; api: PlanApi; onClose: () => void }) {
  const s = useSession();
  const [pick, setPick] = useState("");
  const [issueMsg, setIssueMsg] = useState("");
  const [logged, setLogged] = useState<number | null>(null);
  useEffect(() => { let on = true; if (s.store && s.userId && task) void s.store.list(`time/${s.userId}/weeks`).then((w) => on && setLogged(hoursOnTask(flatten(w.map((x) => x.data as { entries?: Entries })), task.key))).catch(() => on && setLogged(null)); return () => { on = false; }; }, [s.store, s.userId, task?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!task) return null;
  const byKey = new Map(d.tasks.map((t) => [t.key, t]));
  const r = taskRag(task, byKey, s.today);
  const succ = d.tasks.filter((t) => t.predecessors.includes(task.key));
  const locked = !editable || api.busy;
  async function raise() {
    if (!s.store || !task) return;
    try { const r = await raiseIssue(s.store, d.project.key, task); setIssueMsg(r.created ? `Issue ${r.key} was added to RAID. It is internal only.` : `Issue ${r.key} already covers this task.`); }
    catch (e) { setIssueMsg(`The issue was not saved. ${e instanceof Error ? e.message : ""} Try again.`.replace("  ", " ")); }
  }
  return (
    <aside className="drawer" role="dialog" aria-modal="false" aria-label={`Task ${task.key}`} onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
      <p><button type="button" className="link" onClick={onClose} autoFocus>Close</button></p>
      <h2>{asText(task.title)}</h2>
      <p className="muted mono">{task.key}</p>
      <p><RagPill rag={r.rag} /> <span className="muted">{asText(r.reason)}</span> {task.internal && <span className="badge idle">Internal</span>}</p>
      <dl>
        <dt>Status</dt><dd>{task.status}{task.reason ? `: ${asText(task.reason)}` : ""}</dd>
        <dt>Phase and group</dt><dd>{PHASE_NAMES[task.phase]} · {asText(task.group)}</dd>
        <dt>Owner</dt><dd>{task.owner || "None"}</dd>
        <dt>Planned</dt><dd>{fmtShort(task.start)} to {fmtShort(task.end)} ({task.kind === "milestone" ? "milestone" : `${task.duration} working days`})</dd>
        <dt>Baseline end</dt><dd>{fmtShort(task.baselineEnd)}</dd>
        <dt>Delay</dt><dd>{taskDelay(task)} working days (positive means late)</dd>
        <dt>Actual</dt><dd>{task.actualStart ? `Started ${fmtShort(task.actualStart)}` : "Not started"}{task.actualEnd ? `, done ${fmtShort(task.actualEnd)}` : ""}</dd>
        {task.effort ? <><dt>Effort</dt><dd>{task.effort} hours</dd></> : null}
        <dt>Your logged hours</dt><dd>{logged === null ? "Not available" : `${logged} hours. Only your own time is shown.`}</dd>
      </dl>
      {editable && task.status === "Blocked" && <div><button type="button" disabled={locked || !s.store} onClick={() => void raise()}>Raise an issue</button>{issueMsg && <p role="status" className="muted">{issueMsg}</p>}</div>}
      <h3>Waits for</h3>
      {task.predecessors.length === 0 ? <p className="muted">Nothing. It can start at the project start.</p> : <ul>{task.predecessors.map((p) => { const x = byKey.get(p); return <li key={p}>{asText(x?.title ?? p)} <span className="muted">· {x?.status ?? "Unknown"}</span> {editable && <button type="button" className="link" disabled={locked} onClick={() => void api.change(task.key, { predecessors: task.predecessors.filter((y) => y !== p) }, `Removed a predecessor from ${task.title}`)}>Remove</button>}</li>; })}</ul>}
      {editable && <div className="form"><label>Add a predecessor<select value={pick} onChange={(e) => setPick(e.target.value)}><option value="">Choose a task</option>{d.tasks.filter((t) => t.key !== task.key && !task.predecessors.includes(t.key)).map((t) => <option key={t.key} value={t.key}>{asText(t.title)}</option>)}</select></label><div className="actions"><button type="button" disabled={!pick || locked} onClick={() => { void api.change(task.key, { predecessors: [...task.predecessors, pick] }, `Added a predecessor to ${task.title}`); setPick(""); }}>Add</button></div></div>}
      <h3>Then</h3>
      {succ.length === 0 ? <p className="muted">Nothing waits for this task.</p> : <ul>{succ.map((x) => <li key={x.key}>{asText(x.title)} <span className="muted">· {x.status}</span></li>)}</ul>}
      {editable && <p><button type="button" className="link" disabled={locked} onClick={() => { void api.archive(task.key); onClose(); }}>Archive this task</button></p>}
      <TaskCard key={task.key} task={task} editable={!locked} api={api} />
      <Comments projectKey={d.project.key} taskKey={task.key} editable={editable} />
      <Attachments projectKey={d.project.key} taskKey={task.key} editable={editable} />
      <p className="muted">Every change is saved in the project log.</p>
    </aside>
  );
}

export { Banner };
