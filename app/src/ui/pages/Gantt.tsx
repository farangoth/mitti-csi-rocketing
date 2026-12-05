import { useMemo, useState } from "react";
import { Gantt, ViewMode, type Task } from "gantt-task-react";
import "gantt-task-react/dist/index.css";
import { useSession } from "../session";
import { Empty } from "../components";
import { asText } from "../../lib/untrusted";
import type { TabProps } from "./Overview";
import { usePlan } from "./Plan";
import { PHASE_NAMES } from "../../domain/summary";
import { fmtDate } from "../components";
import { addWorkdays, isWorkday, nextWorkday, workdaysBetween, type ISODate } from "../../engine/workdays";
import { taskRag } from "../../domain/rag";

const toDate = (d: ISODate) => { const [y, m, day] = d.split("-").map(Number); return new Date(y!, m! - 1, day!); };
const toIso = (d: Date): ISODate => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Gantt with drag (5.6, D32). A drag goes through the same rules, saving, and Undo as the Plan list. */
export function GanttPage({ d, reload, editable }: TabProps) {
  const s = useSession();
  const api = usePlan({ d, reload });
  const [zoom, setZoom] = useState<ViewMode>(ViewMode.Week);
  const [note, setNote] = useState("");
  const [base, setBase] = useState(false);
  const byKey = useMemo(() => new Map(d.tasks.map((t) => [t.key, t])), [d.tasks]);
  const live = d.tasks.filter((t) => t.status !== "Cancelled");

  const tasks: Task[] = useMemo(() => {
    const colour = { Green: css("--positive-fg"), Amber: css("--warning-fg"), Red: css("--negative-fg") };
    const out: Task[] = [];
    for (let ph = 0; ph < PHASE_NAMES.length; ph++) {
      const inPh = live.filter((t) => t.phase === ph).sort((a, b) => a.start.localeCompare(b.start) || a.key.localeCompare(b.key));
      if (inPh.length === 0) continue;
      out.push({ id: `phase-${ph}`, name: PHASE_NAMES[ph]!, type: "project", start: toDate(inPh.reduce((m, t) => (t.start < m ? t.start : m), inPh[0]!.start)), end: toDate(inPh.reduce((m, t) => (t.end > m ? t.end : m), inPh[0]!.end)), progress: Math.round((inPh.filter((t) => t.status === "Done").length / inPh.length) * 100), isDisabled: true, hideChildren: false, styles: { backgroundColor: css("--text-muted"), progressColor: css("--text") } });
      for (const t of inPh) {
        const rag = taskRag(t, byKey, s.today).rag;
        const c = colour[rag];
        out.push({ id: t.key, name: t.title, type: t.kind === "milestone" ? "milestone" : "task", project: `phase-${ph}`, start: toDate(t.start), end: toDate(t.kind === "milestone" ? t.start : t.end), progress: t.status === "Done" ? 100 : t.status === "In progress" ? 50 : 0,
          dependencies: t.predecessors.filter((p) => byKey.has(p) && byKey.get(p)!.status !== "Cancelled"), isDisabled: !editable || t.status === "Done" || t.kind === "milestone" || api.busy, styles: { backgroundColor: c, backgroundSelectedColor: c, progressColor: css("--text"), progressSelectedColor: css("--text") } });
        if (base && t.kind === "task" && t.status !== "Done" && t.baselineEnd !== t.end) {
          const bs = addWorkdays(t.baselineEnd, -Math.max(1, t.duration));
          out.push({ id: `base-${t.key}`, name: `Baseline: ${t.title}`, type: "task", project: `phase-${ph}`, start: toDate(bs), end: toDate(t.baselineEnd), progress: 0, isDisabled: true, dependencies: [], styles: { backgroundColor: css("--border"), backgroundSelectedColor: css("--border"), progressColor: css("--border"), progressSelectedColor: css("--border") } });
        }
      }
    }
    return out;
  }, [live, byKey, editable, api.busy, s.today, base]);

  if (live.length === 0) return <Empty title="No tasks to draw.">Tasks appear here as bars once the project has a plan.</Empty>;

  /** Returns false to snap the bar back, with a plain reason (5.6). */
  function onDateChange(t: Task): boolean {
    const task = byKey.get(t.id);
    if (!task || !editable) return false;
    const start = toIso(t.start), end = toIso(t.end);
    if (start !== task.start) {
      if (!isWorkday(start)) { setNote("Bars snap to working days. Drop the bar on a weekday."); return false; }
      const blocker = task.predecessors.map((p) => byKey.get(p)).filter((p): p is NonNullable<typeof p> => !!p && p.end > start).sort((a, b) => b.end.localeCompare(a.end))[0];
      if (blocker) { setNote(`${task.title} cannot start before "${blocker.title}" ends on ${fmtDate(blocker.end)}. Change that task first.`); return false; }
      void api.change(task.key, { earliestStart: nextWorkday(start) }, `Moved ${task.title} to start ${fmtDate(start)}`);
      setNote("");
      return true;
    }
    if (end !== task.end) {
      const days = workdaysBetween(task.start, end);
      if (days < 1) { setNote("A task needs at least one working day."); return false; }
      void api.change(task.key, { duration: days }, `Set ${task.title} to ${days} working ${days === 1 ? "day" : "days"}`);
      setNote("");
      return true;
    }
    return false;
  }
  const sum = d.project.summary;
  return (
    <>
      <section className="card" aria-label="Gantt controls">
        <p>Go-live: forecast {fmtDate(sum.goLiveForecast)}, target {fmtDate(sum.goLiveTarget)}. Handover: forecast {fmtDate(sum.handoverForecast)}, target {fmtDate(sum.handoverTarget)}.</p>
        <div className="actions" role="group" aria-label="Zoom">
          <button type="button" aria-pressed={zoom === ViewMode.Day} onClick={() => setZoom(ViewMode.Day)}>Days</button>{" "}
          <button type="button" aria-pressed={zoom === ViewMode.Week} onClick={() => setZoom(ViewMode.Week)}>Weeks</button>{" "}
          <button type="button" aria-pressed={base} onClick={() => setBase((v) => !v)}>{base ? "Hide baseline" : "Show baseline"}</button>
        </div>
        <p className="muted">{editable ? "Drag a bar to move a task, or drag its right edge to change its length. Later tasks move with it. Done tasks and milestones cannot be dragged. To change dates with the keyboard, use the Plan tab." : "You can view the Gantt. Only the project owner, managers, and admins can change dates."} The vertical line is today. Bars are coloured by task RAG: green on track, amber at risk, red off track, and the Plan tab has the labels.</p>
      </section>
      <div role="status" aria-live="polite">{(note || api.msg) && <p>{note || api.msg} {api.last && !note && <button type="button" className="link" onClick={() => void api.undo()}>Undo</button>}</p>}</div>
      <section className="card gantt" aria-label="Gantt chart">
        <div className="scroll">
          <Gantt tasks={tasks} viewMode={zoom} onDateChange={onDateChange} onProgressChange={() => undefined} onDoubleClick={() => undefined} listCellWidth="" columnWidth={zoom === ViewMode.Day ? 44 : 90} rowHeight={34} locale="en-GB" todayColor={css("--accent-soft")} />
        </div>
      </section>
      <ul className="muted">{live.filter((t) => t.status === "Blocked").map((t) => <li key={t.key}>{asText(t.title)} is blocked: {asText(t.reason ?? "no reason given")}</li>)}</ul>
    </>
  );
}
