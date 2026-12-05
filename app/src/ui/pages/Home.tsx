import { useEffect, useState } from "react";
import { useSession } from "../session";
import { useData } from "../projectsData";
import { Badge, Banner, Empty, Loading, RagPill, fmtDate, fmtShort } from "../components";
import { asText } from "../../lib/untrusted";
import { listLive } from "../../engine/store";
import type { PlanTask } from "../../engine/types";
import { isOverdue } from "../../domain/rag";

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
      <p className="muted">{s.sf ? `${asText(s.sf.title)} · ` : ""}Role: {s.role.role}{s.role.pendingConfirmation && <> · <a href="#welcome">Check your role</a></>}</p>
      {s.dbError && <Banner tone="err">{s.dbError}</Banner>}

      <section className="card" aria-labelledby="h-start">
        <h2 id="h-start">Start a project</h2>
        {d.requestsError && <Banner>{d.requestsError}</Banner>}
        {toStart.length === 0 && !d.requestsError ? <Empty title="No AC Requests are waiting.">Open Onboarding requests assigned to you in Salesforce appear here. Pick one to plan it.</Empty>
          : <table><thead><tr><th scope="col">Request</th><th scope="col">Account</th><th scope="col">Status</th><th scope="col">Go-live target</th><th scope="col"><span className="sr">Action</span></th></tr></thead>
            <tbody>{toStart.map((r) => <tr key={r.sfId}><td>{asText(r.key)}</td><td>{asText(r.account)}</td><td>{asText(r.sfStatus)}</td><td>{fmtDate(r.goLiveTarget)}</td><td><a href={`#start-${r.sfId}`} aria-label={`Start ${r.key}`}>Start</a></td></tr>)}</tbody></table>}
      </section>

      <section className="card" aria-labelledby="h-mine">
        <h2 id="h-mine">My projects</h2>
        {d.rowsError && <Banner tone="err">{d.rowsError}</Banner>}
        {mine.length === 0 && !d.rowsError ? <Empty title="You have no open projects.">Projects you start from an AC Request appear here, with the least healthy first.</Empty>
          : <table><thead><tr><th scope="col">Project</th><th scope="col">Account</th><th scope="col">RAG</th><th scope="col">Phase</th><th scope="col">Go-live forecast</th></tr></thead>
            <tbody>{mine.map((r) => <tr key={r.key}><td><a href={`#project-${r.key}`}>{asText(r.key)}</a></td><td>{asText(r.account)}</td><td><RagPill rag={RAG_OF[r.rag] ?? ""} /></td><td>{asText(r.phase)}</td><td>{fmtDate(r.goLiveForecast)}</td></tr>)}</tbody></table>}
      </section>

      <MyTasks keys={mine.map((m) => m.key)} />

      <section className="card" aria-labelledby="h-meet">
        <h2 id="h-meet">Customer meetings</h2>
        <Empty title="No meetings to show yet.">Your customer meetings from Google Calendar will appear here in a later version.</Empty>
      </section>
    </>
  );
}

/** Read only for now: changing a task status arrives with the Plan tab (Tuesday). */
function MyTasks({ keys }: { keys: string[] }) {
  const s = useSession();
  const [tasks, setTasks] = useState<(PlanTask & { projectKey: string })[] | null>(null);
  const [err, setErr] = useState("");
  const joined = keys.join(",");
  useEffect(() => {
    let live = true;
    (async () => {
      if (!s.store || keys.length === 0) { setTasks([]); return; }
      try {
        const all = await Promise.all(keys.map(async (k) => (await listLive(s.store!, `projects/${k}/tasks`)).map((x) => ({ ...(x.data as unknown as PlanTask), projectKey: k }))));
        if (live) setTasks(all.flat().filter((t) => !t.internal || true).filter((t) => t.owner === "COM" && t.status !== "Done" && t.status !== "Cancelled" && t.kind !== "milestone").sort((a, b) => a.end.localeCompare(b.end)).slice(0, 8));
      } catch (e) { if (live) { setTasks([]); setErr(`Tasks could not be read. ${e instanceof Error ? e.message : String(e)}`); } }
    })();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.store, joined]);
  return (
    <section className="card" aria-labelledby="h-tasks">
      <h2 id="h-tasks">My tasks</h2>
      {err && <Banner>{err}</Banner>}
      {tasks === null ? <Loading what="your tasks" /> : tasks.length === 0 ? <Empty title="No open tasks.">Your next Mitti tasks from your open projects appear here, soonest first.</Empty>
        : <><ul>{tasks.map((t) => <li key={t.key}><a href={`#project-${t.projectKey}`}>{asText(t.projectKey)}</a> {asText(t.title)} <span className="muted">· due {fmtShort(t.end)}</span> {isOverdue(t, s.today) && <Badge tone="err">Overdue</Badge>}</li>)}</ul><p className="muted">Showing your next {tasks.length}. You will be able to change a status here once the Plan tab is built.</p></>}
    </section>
  );
}
