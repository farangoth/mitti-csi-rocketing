import { useEffect, useMemo, useState } from "react";
import { useSession } from "../session";
import { useData } from "../projectsData";
import { can } from "../../domain/roles";
import { listLive } from "../../engine/store";
import type { PlanTask } from "../../engine/types";
import { sfQuery } from "../../domain/sfClient";
import { peopleRows, toUnassigned, UNASSIGNED_QUERY, WEEK_CAPACITY, type Unassigned } from "../../domain/team";
import { Badge, Banner, Empty, Loading, fmtDate } from "../components";
import { asText, safeHttpsUrl } from "../../lib/untrusted";
import { use } from "../../lib/claude";
import { csvCell } from "../../domain/filters";
import { addDays } from "../../domain/timesheet";
import { exportTimeOf, listDirectory, logTimeExport, type DirectoryEntry } from "../../domain/timeExport";

/** Team, 5.19: people, workload for the next four weeks (not capped at 100 percent), and AC Requests with no owner. Managers and admins only. */
export function Team() {
  const s = useSession(); const data = useData();
  const allowed = can(s.role.role, "seeTeam", { admin: s.isAdmin });
  const [tasks, setTasks] = useState<Map<string, PlanTask[]> | null>(null);
  const [un, setUn] = useState<Unassigned[] | null>(null);
  const [unErr, setUnErr] = useState("");
  const [region, setRegion] = useState(""); const [pregion, setPregion] = useState("");
  const [dir, setDir] = useState<DirectoryEntry[] | null>(null);
  const [who, setWho] = useState(""); const [from, setFrom] = useState(() => addDays(s.today, -27)); const [to, setTo] = useState(s.today);
  const [exporting, setExporting] = useState(false);
  const [tmsg, setTmsg] = useState<{ tone: "info" | "err"; text: string } | null>(null);
  useEffect(() => { if (!allowed || !s.store) return; let on = true; listDirectory(s.store).then((x) => on && setDir(x)).catch(() => on && setDir([])); return () => { on = false; }; }, [allowed, s.store]);
  async function exportTime() {
    const e = dir?.find((x) => x.id === who); if (!allowed || !e || !s.store || !s.userId || exporting) return;
    if (from > to) { setTmsg({ tone: "err", text: "The start date is after the end date. Swap them and try again." }); return; }
    const dl = await use("downloads");
    if (!dl) { setTmsg({ tone: "err", text: "Downloads are not available to this page, so the file could not be saved." }); return; }
    setExporting(true);
    try {
      const r = await exportTimeOf(s.store, e, from, to, csvCell);
      if (r.entries === 0) { setTmsg({ tone: "info", text: `${e.name} has no logged hours between those dates. Nothing was saved.` }); return; }
      const file = `time-${e.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "person"}.csv`;
      await dl.save({ filename: file, data: r.csv });
      await logTimeExport(s.store, e, from, to, { id: s.userId, name: s.name }, new Date().toISOString(), r.entries);
      setTmsg({ tone: "info", text: `Saved ${file} with ${r.entries} entries. The export is logged with your name.` });
    } catch (err) { setTmsg({ tone: "err", text: `The file was not saved. ${err instanceof Error ? err.message : ""} Try again.`.replace("  ", " ") }); }
    finally { setExporting(false); }
  }
  useEffect(() => {
    if (!allowed || !s.store || !data.rows) return;
    let on = true;
    (async () => {
      const m = new Map<string, PlanTask[]>();
      for (const p of data.rows!) { try { m.set(p.key, (await listLive(s.store!, `projects/${p.key}/tasks`)).map((d) => d.data as unknown as PlanTask)); } catch { m.set(p.key, []); } }
      if (on) setTasks(m);
    })();
    return () => { on = false; };
  }, [allowed, s.store, data.rows]);
  useEffect(() => {
    if (!allowed) return;
    if (!s.mcp) { setUn([]); setUnErr("Salesforce is not available, so unassigned AC Requests cannot be listed."); return; }
    let on = true;
    sfQuery(s.mcp, UNASSIGNED_QUERY).then((r) => on && setUn(r.map(toUnassigned).filter((x): x is Unassigned => x !== null))).catch((e) => { if (on) { setUn([]); setUnErr(e instanceof Error ? e.message : String(e)); } });
    return () => { on = false; };
  }, [allowed, s.mcp]);

  const projectRegions = useMemo(() => [...new Set((data.rows ?? []).map((r) => r.region).filter(Boolean))].sort(), [data.rows]);
  const people = useMemo(() => (data.rows && tasks ? peopleRows(data.rows.filter((r) => !pregion || r.region === pregion), tasks, s.today) : null), [data.rows, tasks, s.today, pregion]);
  if (!allowed) return <><h1>Team</h1><Empty title="The Team view is for managers and admins.">Ask an admin to confirm your role on the Welcome page if you manage a CS&amp;I team.</Empty></>;
  const regions = [...new Set((un ?? []).map((u) => u.region).filter(Boolean))].sort();
  const shown = (un ?? []).filter((u) => !region || u.region === region);
  return (
    <>
      <h1>Team</h1>
      <p className="muted">Workload is the planned Mitti hours in the next four weeks, against {WEEK_CAPACITY} hours a week. It is not capped at 100 percent.</p>
      <section className="card" aria-labelledby="h-people"><h2 id="h-people">People</h2>
        {projectRegions.length > 1 && <label>Project region<select value={pregion} onChange={(e) => setPregion(e.target.value)}><option value="">All regions</option>{projectRegions.map((r) => <option key={r} value={r}>{asText(r)}</option>)}</select></label>}
        {data.rowsError && <Banner tone="err">{data.rowsError}</Banner>}
        {!people ? <Loading what="the team" /> : people.length === 0 ? <Empty title="No active projects yet.">People appear here once they own a started project.</Empty> : (
          <div className="tablewrap"><table className="plan"><caption className="sr-only">Team workload</caption>
            <thead><tr><th scope="col">Person</th><th scope="col">Active projects</th><th scope="col">Off track</th><th scope="col">Tasks due this week</th><th scope="col">Hours, next 4 weeks</th><th scope="col">Load</th></tr></thead>
            <tbody>{people.map((p) => <tr key={p.ownerId}><th scope="row">{asText(p.name)}</th><td>{p.active}</td><td>{p.red}</td><td>{p.dueThisWeek}</td><td>{p.hours}</td><td><Badge tone={p.pct > 100 ? "err" : p.pct >= 80 ? "warn" : "ok"}>{p.pct}% {p.pct > 100 ? "over capacity" : p.pct >= 80 ? "nearly full" : "has room"}</Badge></td></tr>)}</tbody></table></div>
        )}
      </section>
      <section className="card" aria-labelledby="h-time"><h2 id="h-time">Export a person's time</h2>
        <p className="muted">Hours only: date, project or task, and hours. No notes. Each export is logged with your name. Only managers and admins see this.</p>
        {!dir ? <Loading what="the people list" /> : dir.length === 0 ? <Empty title="No one has logged in yet.">People appear here after they open the platform once.</Empty> : (
          <div className="actions">
            <label>Person<select value={who} onChange={(e) => { setWho(e.target.value); setTmsg(null); }}><option value="">Choose a person</option>{dir.map((x) => <option key={x.id} value={x.id}>{asText(x.name)}</option>)}</select></label>
            <label>From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
            <label>To<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
            <button type="button" disabled={!who} onClick={() => void exportTime()}>Export time CSV</button>
          </div>
        )}
        {tmsg && <Banner tone={tmsg.tone}>{tmsg.text}</Banner>}
      </section>
      <section className="card" aria-labelledby="h-un"><h2 id="h-un">Unassigned AC Requests{un ? ` (${shown.length})` : ""}</h2>
        {regions.length > 1 && <label>Region<select value={region} onChange={(e) => setRegion(e.target.value)}><option value="">All regions</option>{regions.map((r) => <option key={r} value={r}>{asText(r)}</option>)}</select></label>}
        {unErr && <Banner tone="err">{unErr}</Banner>}
        {!un ? <Loading what="unassigned requests" /> : shown.length === 0 && !unErr ? <Empty title="No unassigned AC Requests.">Requests with no owner appear here, with a link to Salesforce.</Empty> : (
          <ul>{shown.map((u) => <li key={u.id}>{safeHttpsUrl(u.url) ? <a href={safeHttpsUrl(u.url)!} target="_blank" rel="noopener noreferrer">{asText(u.key)}</a> : asText(u.key)} · {asText(u.account)} · {asText(u.type)} · {asText(u.status)}{u.region ? ` · ${asText(u.region)}` : ""}{u.target ? ` · target ${fmtDate(u.target)}` : ""}</li>)}</ul>
        )}
      </section>
      <p><a href="#projects">Open the projects list</a> to filter by region.</p>
    </>
  );
}
