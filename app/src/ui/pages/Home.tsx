import { useEffect, useState } from "react";
import { useSession } from "../session";
import { useData } from "../projectsData";
import { Badge, Banner, Empty, Loading, RagPill, fmtDate, fmtShort, pct } from "../components";
import { asText } from "../../lib/untrusted";
import { listLive } from "../../engine/store";
import type { PlanTask } from "../../engine/types";
import { isOverdue } from "../../domain/rag";
import { addWorkdays } from "../../engine/workdays";
import { loadProject } from "../../domain/projects";
import { applyChange, PlanError } from "../../domain/plan";
import { commitChange } from "../../domain/planStore";

const TABS = [["all", "All"], ["overdue", "Overdue"], ["week", "This week"], ["ready", "Ready"]] as const;
const PICK: Record<"all" | "overdue" | "week" | "ready", (today: string) => (t: PlanTask) => boolean> = {
  all: () => () => true,
  overdue: (today) => (t) => isOverdue(t, today),
  week: (today) => (t) => !isOverdue(t, today) && t.end <= addWorkdays(today, 5),
  ready: () => (t) => t.status === "Ready",
};
const RANK: Record<string, number> = { "Off track": 0, "At risk": 1, "On track": 2 };
const RAG_OF: Record<string, string> = { "On track": "Green", "At risk": "Amber", "Off track": "Red" };

export function Home() {
  const s = useSession(); const d = useData();
  if (s.loading || d.rows === null || d.requests === null) return <><h1>Home</h1><Loading what="your projects" /></>;
  const mine = d.rows.filter((r) => !r.archived && r.ownerId === s.sf?.id && r.status !== "Closed" && r.status !== "Cancelled")
    .sort((a, b) => (RANK[a.rag] ?? 3) - (RANK[b.rag] ?? 3) || a.goLiveForecast.localeCompare(b.goLiveForecast));
  const started = new Set(d.rows.map((r) => r.key));
  const toStart = d.requests.filter((r) => !started.has(r.key));
  return (
    <>
      <h1>{s.name ? `Hello, ${asText(s.name.split(" ")[0] ?? "")}.` : "Home"}</h1>
      <p className="muted">You have {mine.length} active {mine.length === 1 ? "project" : "projects"} and {toStart.length} AC {toStart.length === 1 ? "Request" : "Requests"} to start. {s.sf ? `${asText(s.sf.title)} · ` : ""}Role: {s.role.role}{s.role.pendingConfirmation && <> · <a href="#welcome">Check your role</a></>}</p>
      {s.dbError && <Banner tone="err">{s.dbError}</Banner>}

      <section className="card" aria-labelledby="h-start">
        <h2 id="h-start">Start a project</h2>
        {d.requestsError && <Banner>{d.requestsError}</Banner>}
        {toStart.length === 0 && !d.requestsError ? <Empty title="No AC Requests are waiting.">Open Onboarding requests assigned to you in Salesforce appear here. Pick one to plan it.</Empty>
          : <ul className="rows">{toStart.map((r) => <li key={r.sfId}><span className="mono muted">{asText(r.key)}</span><strong>{asText(r.account)}</strong><span className="badge idle">{asText(r.sfStatus) || "No status"}</span><span className="muted">Go-live target {fmtDate(r.goLiveTarget)}</span><a className="btn" href={`#start-${r.sfId}`} aria-label={`Start ${r.key}`}>Start project</a></li>)}</ul>}
      </section>

      <section aria-labelledby="h-mine">
        <h2 id="h-mine" className="sectionhead">My projects</h2>
        {d.rowsError && <Banner tone="err">{d.rowsError}</Banner>}
        {mine.length === 0 && !d.rowsError ? <div className="card"><Empty title="You have no open projects.">Projects you start from an AC Request appear here, with the least healthy first.</Empty></div>
          : <div className="cards">{mine.map((r) => <a key={r.key} className="card pcard" href={`#project-${r.key}`} aria-label={`Open ${r.account}, ${r.key}`}>
            <span className="pcard-head"><strong>{asText(r.account)}</strong><RagPill rag={RAG_OF[r.rag] ?? ""} /></span>
            <span className="muted">{asText(r.key)} · {asText(r.tier)} · {asText(r.phase)} · go-live {fmtDate(r.goLiveForecast)}</span>
            <span className="muted">{pct(r.completion)} done</span>
            <span className="bar" role="progressbar" aria-label={`${r.account} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(r.completion * 100)}><span style={{ width: `${Math.round(r.completion * 100)}%` }} /></span>
          </a>)}</div>}
      </section>

      <div className="two">
        <MyTasks keys={mine.map((m) => m.key)} />
        <section className="card" aria-labelledby="h-meet">
          <h2 id="h-meet">Customer meetings</h2>
          <Empty title="No meetings to show yet.">Your customer meetings from Google Calendar will appear here in a later version.</Empty>
        </section>
      </div>
    </>
  );
}

type TaskRow = PlanTask & { projectKey: string };
/** Groups tasks by project, keeping the order of the first task in each group. */
export function groupByProject(tasks: TaskRow[], rows: { key: string; account: string; rag: string }[]) {
  const out: { key: string; name: string; rag: string; tasks: TaskRow[] }[] = [];
  for (const t of tasks) {
    let g = out.find((x) => x.key === t.projectKey);
    if (!g) { const r = rows.find((x) => x.key === t.projectKey); g = { key: t.projectKey, name: r?.account ?? t.projectKey, rag: r?.rag ?? "", tasks: [] }; out.push(g); }
    g.tasks.push(t);
  }
  return out;
}

/** Read only for now: changing a task status arrives with the Plan tab (Tuesday). */
export function MyTasks({ keys, limit = 8 }: { keys: string[]; limit?: number }) {
  const s = useSession(); const data = useData();
  const [tasks, setTasks] = useState<(PlanTask & { projectKey: string })[] | null>(null);
  const [err, setErr] = useState("");
  const joined = keys.join(",");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set()); const [note, setNote] = useState(""); const [n, setN] = useState(0); const [tab, setTab] = useState<"all" | "overdue" | "week" | "ready">("all");
  /** A quick status change from Home: it loads the project, applies the same rules as the Plan, and saves (5.2). */
  async function mark(t: PlanTask & { projectKey: string }, status: "In progress" | "Done") {
    if (!s.store) return;
    try {
      const full = await loadProject(s.store, t.projectKey);
      if (!full) { setNote("That project was not found."); return; }
      const a = applyChange(full.tasks, t.key, { status }, { today: s.today, projectStart: full.project.startDate });
      await commitChange(s.store, full.project, a, `${t.title} is now ${status.toLowerCase()}`, s.today);
      setNote(`${t.title} is now ${status.toLowerCase()}.`); setN((x) => x + 1); data.reload();
    } catch (e) { setNote(e instanceof PlanError ? e.message : `The change was not saved. ${e instanceof Error ? e.message : String(e)} Try again.`); }
  }
  const myTeam = s.role.role === "CSE" || s.role.role === "CDA" ? s.role.role : "COM";
  useEffect(() => {
    let live = true;
    (async () => {
      if (!s.store || keys.length === 0) { setTasks([]); return; }
      try {
        const all = await Promise.all(keys.map(async (k) => (await listLive(s.store!, `projects/${k}/tasks`)).map((x) => ({ ...(x.data as unknown as PlanTask), projectKey: k }))));
        if (live) setTasks(all.flat().filter((t) => t.owner === myTeam && t.status !== "Done" && t.status !== "Cancelled" && t.kind !== "milestone").sort((a, b) => a.end.localeCompare(b.end)).slice(0, limit));
      } catch (e) { if (live) { setTasks([]); setErr(`Tasks could not be read. ${e instanceof Error ? e.message : String(e)}`); } }
    })();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.store, joined, n, myTeam]);
  return (
    <section className="card" aria-labelledby="h-tasks">
      <h2 id="h-tasks">My tasks</h2>
      {tasks && tasks.length > 0 && <div className="seg" role="group" aria-label="Filter my tasks">{TABS.map(([k, label]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}>{label} <span className="count">{tasks.filter(PICK[k](s.today)).length}</span></button>)}</div>}
      {err && <Banner>{err}</Banner>}
      {note && <p role="status">{note}</p>}
      {tasks === null ? <Loading what="your tasks" /> : tasks.length === 0 ? <Empty title="No open tasks.">Your next Mitti tasks from your open projects appear here, soonest first.</Empty>
        : <><div className="taskgroups">{groupByProject(tasks.filter(PICK[tab](s.today)), data.rows ?? []).map((g) => {
          const open = !collapsed.has(g.key);
          return <div key={g.key} className="tgroup">
            <button type="button" className="tgroup-head" aria-expanded={open} onClick={() => setCollapsed((c) => { const n2 = new Set(c); if (open) n2.add(g.key); else n2.delete(g.key); return n2; })}>
              <span aria-hidden="true">{open ? "▾" : "▸"}</span>
              <strong>{asText(g.name)}</strong><span className="mono muted">{asText(g.key)}</span>
              {g.rag && <RagPill rag={RAG_OF[g.rag] ?? ""} />}
              <span className="count" aria-label={`${g.tasks.length} ${g.tasks.length === 1 ? "task" : "tasks"}`}>{g.tasks.length}</span>
            </button>
            {open && <ul className="rows tasks">{g.tasks.map((t) => <li key={t.key} className="trow">
              <a className="ttitle" href={`#project-${t.projectKey}`} title={asText(t.title)}>{asText(t.title)}</a>
              <span className="muted tdue">due {fmtShort(t.end)}</span>
              {isOverdue(t, s.today) && <Badge tone="err">Overdue</Badge>}
              <span className="tactions">
                {t.status !== "In progress" && <button type="button" className="link" aria-label={`Start ${t.title}`} onClick={() => void mark(t, "In progress")}>Start</button>}
                <button type="button" className="link" aria-label={`Mark ${t.title} done`} onClick={() => void mark(t, "Done")}>Mark done</button>
              </span>
            </li>)}</ul>}
          </div>;
        })}</div><p className="muted">Showing your next {tasks.length}. {limit <= 8 && <><a href="#my-tasks">See all my tasks</a>. </>}Use the Plan tab for blocked or cancelled tasks, which need a reason.</p></>}
    </section>
  );
}

/** My tasks page, 5.1: every open task for your team across your open projects, soonest first. */
export function MyTasksPage() {
  const s = useSession(); const d = useData();
  if (s.loading || d.rows === null) return <><h1>My tasks</h1><Loading what="your tasks" /></>;
  const mine = d.rows.filter((r) => !r.archived && r.ownerId === s.sf?.id && r.status !== "Closed" && r.status !== "Cancelled");
  return <><h1>My tasks</h1><p className="muted">Open tasks for your team in the projects you own. Projects you do not own are in the Projects list.</p><MyTasks keys={mine.map((m) => m.key)} limit={500} /></>;
}
