import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "../session";
import { useData } from "../projectsData";
import { can } from "../../domain/roles";
import { listLive } from "../../engine/store";
import type { PlanTask } from "../../engine/types";
import { buildReportPrompt, projectRows, raidRows, ReportError, run, taskRows, validateDef, type ReportDef, type Row } from "../../domain/reports";
import { use, type SampleCap, type SampleError } from "../../lib/claude";
import { asText } from "../../lib/untrusted";
import { Banner, Empty, Loading, fmtDate } from "../components";

interface Saved { id: string; def: ReportDef; createdBy: string; createdByName: string; at: string; byClaude: boolean }

function Chart({ def, rows }: { def: ReportDef; rows: Row[] }) {
  const r = useMemo(() => run(def, rows), [def, rows]);
  if (r.rows === 0) return <Empty title="No records match this report.">Change a filter, or start a project so there is data to count.</Empty>;
  if (def.visual === "kpi") return <div className="card tile"><p className="big">{r.total}</p><p>{asText(def.measure.kind === "count" ? "Records" : `${def.measure.kind} of ${def.measure.field}`)} across {r.rows} {r.rows === 1 ? "record" : "records"}.</p></div>;
  const max = Math.max(1, ...r.groups.map((g) => Math.abs(g.value)));
  if (def.visual === "table") return <div className="tablewrap"><table><caption className="sr-only">{asText(def.title)}</caption><thead><tr><th scope="col">{asText(def.groupBy ?? "All")}</th><th scope="col">{asText(def.measure.kind === "count" ? "Count" : `${def.measure.kind} of ${def.measure.field}`)}</th><th scope="col">Records</th></tr></thead><tbody>{r.groups.map((g) => <tr key={g.label}><th scope="row">{asText(g.label)}</th><td className="num">{g.value}</td><td className="num">{g.n}</td></tr>)}</tbody></table></div>;
  if (def.visual === "bar") return <ul className="bars" aria-label={asText(def.title)}>{r.groups.map((g) => <li key={g.label}><span className="bar-label">{asText(g.label)}</span><span className="bar-track"><span className="bar-fill" style={{ width: `${Math.max(2, (Math.abs(g.value) / max) * 100)}%` }} /></span><span className="bar-value">{g.value}</span></li>)}</ul>;
  const W = 480, H = 160, step = r.groups.length > 1 ? (W - 40) / (r.groups.length - 1) : 0;
  const pts = r.groups.map((g, i) => `${20 + i * step},${H - 30 - (g.value / max) * (H - 60)}`).join(" ");
  return <div><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${asText(def.title)}: ${r.groups.map((g) => `${asText(g.label)} ${g.value}`).join(", ")}`} style={{ width: "100%", maxWidth: 520 }}><polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2" />{r.groups.map((g, i) => <circle key={g.label} cx={20 + i * step} cy={H - 30 - (g.value / max) * (H - 60)} r="3" fill="currentColor" />)}</svg>
    <table><caption className="sr-only">Values for the line chart</caption><thead><tr><th scope="col">{asText(def.groupBy ?? "")}</th><th scope="col">Value</th></tr></thead><tbody>{r.groups.map((g) => <tr key={g.label}><th scope="row">{asText(g.label)}</th><td className="num">{g.value}</td></tr>)}</tbody></table></div>;
}

/** Reports tab, 5.26. Claude designs a definition once. The platform draws it from live data every time, so viewing costs nothing. Internal only. */
export function Reports() {
  const s = useSession(); const data = useData();
  const isManager = can(s.role.role, "seeTeam", { admin: s.isAdmin });
  const [saved, setSaved] = useState<Saved[] | null>(null);
  const [rows, setRows] = useState<Record<string, Row[]> | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [request, setRequest] = useState("");
  const [draft, setDraft] = useState<ReportDef | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "info" | "err"; text: string; list?: string[] } | null>(null);
  const [sample, setSample] = useState<SampleCap | null | undefined>(undefined);
  const [undo, setUndo] = useState("");
  const ctl = useRef<AbortController | null>(null);
  useEffect(() => { let on = true; void use("sample").then((x) => on && setSample(() => x)); return () => { on = false; ctl.current?.abort(); }; }, []);

  const loadSaved = useCallback(async () => {
    if (!s.store) { setSaved([]); return; }
    try { setSaved((await listLive(s.store, "reports")).map((x) => ({ id: x.id, def: x.data.def as ReportDef, createdBy: String(x.data.createdBy ?? ""), createdByName: String(x.data.createdByName ?? ""), at: String(x.data.at ?? ""), byClaude: x.data.byClaude === true })).filter((r) => r.def && (r.def.shared === "team" || r.createdBy === s.userId)).sort((a, b) => b.at.localeCompare(a.at))); }
    catch { setSaved([]); setMsg({ tone: "err", text: "Reports could not be read. Reload the page to try again." }); }
  }, [s.store, s.userId]);
  useEffect(() => { void loadSaved(); }, [loadSaved]);
  useEffect(() => {
    if (!s.store || !data.rows) return;
    let on = true;
    (async () => {
      const t = new Map<string, PlanTask[]>(), r = new Map<string, Record<string, unknown>[]>();
      for (const p of data.rows!) {
        try { t.set(p.key, (await listLive(s.store!, `projects/${p.key}/tasks`)).map((d) => d.data as unknown as PlanTask)); } catch { t.set(p.key, []); }
        try { r.set(p.key, (await listLive(s.store!, `projects/${p.key}/raid`)).map((d) => d.data)); } catch { r.set(p.key, []); }
      }
      if (on) setRows({ projects: projectRows(data.rows!), tasks: taskRows(t), raid: raidRows(r) });
    })();
    return () => { on = false; };
  }, [s.store, data.rows]);

  async function create() {
    if (!sample || !request.trim()) { setMsg({ tone: "err", text: "Describe the report first, for example: Open tasks by phase, with the average days late." }); return; }
    const c = new AbortController(); ctl.current = c; setBusy(true); setMsg(null); setDraft(null);
    try { setDraft(validateDef(await sample.json(buildReportPrompt(request), { signal: c.signal, modelTier: "default", cache: false }))); }
    catch (e) {
      if (e instanceof ReportError) setMsg({ tone: "err", text: "Claude's report could not be used. Nothing was saved.", list: e.problems });
      else { const code = (e as SampleError)?.code; setMsg({ tone: "err", text: code === "cancelled" ? "Stopped." : code === "rate_limited" ? "Claude is busy or your usage limit is reached. Wait a little, then press Create again." : code === "not_granted" ? "Claude is not allowed for this artifact. Allow it when asked, then try again." : "Claude's answer couldn't be used. Try again." }); }
    } finally { setBusy(false); }
  }
  async function save(shared: "personal" | "team") {
    if (!s.store || !draft) return;
    try { const id = crypto.randomUUID(); await s.store.put(`reports/${id}`, { def: { ...draft, shared }, createdBy: s.userId ?? "", createdByName: s.name, at: new Date().toISOString(), byClaude: true } as never); setDraft(null); setRequest(""); setOpen(id); setMsg({ tone: "info", text: shared === "team" ? "Report saved and published to the team." : "Report saved. Only you can see it until a manager publishes it." }); await loadSaved(); }
    catch (e) { setMsg({ tone: "err", text: `The report was not saved. ${e instanceof Error ? e.message : ""} Try again.`.replace("  ", " ") }); }
  }
  async function archive(id: string) { if (!s.store) return; try { await s.store.archive(`reports/${id}`); setUndo(id); setOpen(null); setMsg({ tone: "info", text: "Report archived." }); await loadSaved(); } catch { setMsg({ tone: "err", text: "The report was not archived. Try again." }); } }
  async function restore() { if (!s.store || !undo) return; try { await s.store.restore(`reports/${undo}`); setUndo(""); setMsg({ tone: "info", text: "Report restored." }); await loadSaved(); } catch { setMsg({ tone: "err", text: "The report could not be restored. Try again." }); } }
  const current = saved?.find((r) => r.id === open) ?? null;

  return (
    <>
      <h1>Reports</h1>
      <p className="muted">Claude designs a report once. After that, the platform draws it from live data every time you open it, at no cost. Reports are internal and never part of the customer view.</p>
      <section className="card" aria-labelledby="h-new"><h2 id="h-new">New report with Claude</h2>
        {sample === null && <Banner tone="warn">Claude is not available in this view, so new reports cannot be designed. Saved reports still open.</Banner>}
        <label>What do you want to see?<textarea rows={2} maxLength={1000} value={request} onChange={(e) => setRequest(e.target.value)} placeholder="Open tasks by phase, with the average days late" style={{ width: "100%" }} disabled={busy} /></label>
        <div className="actions"><button type="button" className="primary" onClick={() => void create()} disabled={busy || !sample}>{busy ? "Designing" : "Create with Claude"}</button>{busy && <button type="button" onClick={() => ctl.current?.abort()}>Stop</button>}</div>
        {busy && <p role="status" className="muted">Thinking. This can take up to a minute.</p>}
        {msg && <Banner tone={msg.tone}>{msg.text}{msg.list && <ul>{msg.list.map((x, i) => <li key={i}>{asText(x)}</li>)}</ul>} {undo && msg.text === "Report archived." && <button type="button" className="link" onClick={() => void restore()}>Undo</button>}</Banner>}
        {draft && (
          <div><h3>{asText(draft.title)}</h3><p className="muted">{asText(draft.description)}</p>
            {!rows ? <Loading what="the data" /> : <Chart def={draft} rows={rows[draft.collection] ?? []} />}
            {draft.narrative && <p className="muted">Claude's note: {asText(draft.narrative)} A snapshot from {fmtDate(s.today)}.</p>}
            <div className="actions"><button type="button" className="primary" onClick={() => void save("personal")}>Save report</button>{isManager && <button type="button" onClick={() => void save("team")}>Save and publish to the team</button>}<button type="button" onClick={() => setDraft(null)}>Discard</button></div>
          </div>)}
      </section>
      <section className="card" aria-labelledby="h-saved"><h2 id="h-saved">Saved reports</h2>
        {!saved ? <Loading what="reports" /> : saved.length === 0 ? <Empty title="No reports yet.">Describe a report above. Claude designs it, and you can save it here.</Empty>
          : <ul>{saved.map((r) => <li key={r.id}><button type="button" className="link" aria-pressed={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)}>{asText(r.def.title)}</button> <span className="muted">{r.def.shared === "team" ? "Team" : "Personal"} · {asText(r.createdByName) || "Unknown"}{r.at ? `, ${fmtDate(r.at.slice(0, 10))}` : ""}</span></li>)}</ul>}
        {current && (
          <div><h3>{asText(current.def.title)}</h3><p className="muted">{asText(current.def.description)}</p>
            {!rows ? <Loading what="the data" /> : <Chart def={current.def} rows={rows[current.def.collection] ?? []} />}
            {current.def.narrative && <p className="muted">Claude's note: {asText(current.def.narrative)} A snapshot from {fmtDate(current.at.slice(0, 10))}.</p>}
            <p className="muted">Numbers come from the same records as the lists. {current.def.collection === "projects" && <a href="#projects">Open the projects list.</a>}</p>
            {(current.createdBy === s.userId || isManager) && <p><button type="button" className="link" onClick={() => void archive(current.id)}>Archive this report</button></p>}
          </div>)}
      </section>
    </>
  );
}
