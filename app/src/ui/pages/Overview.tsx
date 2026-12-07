import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "../session";
import { addNextStep, loadProject } from "../../domain/projects";
import { summarise } from "../../domain/summary";
import { taskRag } from "../../domain/rag";
import { sfUrl } from "../../domain/salesforce";
import { ActivityPage } from "./Activity";
import { ProjectActions } from "../ProjectActions";
import { can } from "../../domain/roles";
import { moduleOn } from "../../domain/projectActions";
import { dataAge, refreshFromSalesforce, refreshSummary } from "../../domain/refresh";
import { useData } from "../projectsData";
import { workdaysBetween } from "../../engine/workdays";
import type { PlanTask } from "../../engine/types";
import { asText } from "../../lib/untrusted";
import { PROJECT_TABS, hrefFor, type ProjectTab } from "../router";
import { PlanPage } from "./Plan";
import { GanttPage } from "./Gantt";
import { RaidPage } from "./Raid";
import { RaciPage } from "./Raci";
import { PeoplePage } from "./People";
import { TimePage } from "./Time";
import { CustomerPage } from "./Customer";
import { Advisor } from "../Advisor";
import { Exports } from "../Exports";
import { Signals } from "../Signals";
import { Connected } from "../Connected";
import { Archived } from "../Archived";
import { setCustomerMode, useCustomerMode } from "../customerMode";
import { Banner, Empty, GapText, Loading, RagPill, SafeLink, Badge, days, fmtDate, fmtShort, pct } from "../components";

type Loaded = NonNullable<Awaited<ReturnType<typeof loadProject>>>;

/** Project Overview, 5.5. Shows internal data, so this page is for staff only. The customer view is a separate page (2.6). */
export function Overview({ projectKey, tab }: { projectKey: string; tab: ProjectTab }) {
  const s = useSession();
  const [data, setData] = useState<Loaded | null | undefined>(undefined);
  const [error, setError] = useState("");
  const reload = useCallback(async () => {
    if (!s.store) { setError("The database is not available to this page, so projects cannot be opened."); setData(null); return; }
    try { setData(await loadProject(s.store, projectKey)); setError(""); }
    catch (e) { setError(`The project could not be read. ${e instanceof Error ? e.message : String(e)} Reload the page to try again.`); setData(null); }
  }, [s.store, projectKey]);
  useEffect(() => { void reload(); }, [reload]);

  if (data === undefined) return <Loading what={`${projectKey}`} />;
  if (!data) return <><h1>{projectKey}</h1>{error ? <Banner tone="err">{error}</Banner> : <Empty title="This project was not found.">Start it from an AC Request on Home. Projects you start appear in Projects.</Empty>}<p><a href="#home">Back to Home</a></p></>;
  return <ProjectPage d={data} reload={reload} tab={tab} />;
}

export interface TabProps { d: Loaded; reload: () => Promise<void>; editable: boolean }

function ProjectPage({ d, reload, tab }: { d: Loaded; reload: () => Promise<void>; tab: ProjectTab }) {
  const s = useSession();
  const p = d.project;
  const mode = useCustomerMode();
  const customer = mode === p.key;
  useEffect(() => () => setCustomerMode(null), [p.key]); // leaving the project turns the mode off (5.13)
  const editable = can(s.role.role, "editPlan", { own: p.ownerId === s.sf?.id, admin: s.isAdmin });
  const off = (t: ProjectTab) => ((t === "raid" || t === "raci" || t === "gantt") && !moduleOn(p, t)) || (t === "time" && !moduleOn(p, "timesheet"));
  const tabs = (customer ? PROJECT_TABS.filter(([t]) => t !== "people" && t !== "gantt" && t !== "time" && t !== "activity" && t !== "settings") : PROJECT_TABS).filter(([t]) => !off(t) && (t !== "settings" || editable));
  const [advisor, setAdvisor] = useState(false);
  // Bring the stored RAG and gaps up to date once when an editor opens the project, so the lists are not stale (I-63).
  const pdata = useData();
  useEffect(() => {
    if (!editable || !s.store) return; let on = true;
    refreshSummary(s.store, p.key, s.today).then((changed) => { if (changed && on) { void reload(); pdata.reload(); } }).catch(() => undefined);
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.key, editable, s.store]);
  const visibleTab: ProjectTab = (customer && (tab === "people" || tab === "gantt" || tab === "time" || tab === "activity" || tab === "settings")) || off(tab) || (tab === "settings" && !editable) ? "overview" : tab;
  return (
    <>
      {customer && <div className="customer-banner" role="status"><span>Customer view is on. Internal information is hidden.</span><button type="button" className="secondary" onClick={() => setCustomerMode(null)}>Turn off</button></div>}
      {!customer && <p className="muted"><a href="#projects">Projects</a> / {asText(p.key)}</p>}
      <h1>{customer ? `${asText(p.account)}: your Mitti rollout` : asText(p.account)}</h1>
      {!customer && <p className="muted chips"><span className="mono">{asText(p.key)}</span><span className="badge info">{asText(p.type)} {asText(p.tier)}</span><span className="badge idle">{asText(p.regionL2) || "No region"}</span><span>Owner {asText(p.ownerName)}</span></p>}
      <div className="ptabrow">
        <nav className="ptabs" aria-label="Project">{tabs.map(([t, label]) => <a key={t} href={hrefFor({ name: "project", key: p.key, tab: t })} aria-current={visibleTab === t ? "page" : undefined}>{label}{!customer && (t === "plan" || t === "people") ? <span className="count" aria-hidden="true">{t === "plan" ? d.tasks.length : d.people.length}</span> : null}</a>)}</nav>
        {!customer && editable && <button type="button" className="secondary" onClick={() => setAdvisor((v) => !v)} aria-expanded={advisor}>Claude advisor</button>}
        <label className="check"><input type="checkbox" checked={customer} onChange={(e) => setCustomerMode(e.target.checked ? p.key : null)} /> Customer view</label>
      </div>
      {advisor && !customer && editable && <Advisor d={d} reload={reload} onClose={() => setAdvisor(false)} />}
      {customer ? <CustomerPage d={d} tab={visibleTab} /> : (
        <>
          {!editable && <Banner tone="info">You can view this project. Only its owner, managers, and admins can change it.</Banner>}
          {visibleTab === "overview" && <View d={d} reload={reload} />}
          {visibleTab === "plan" && <PlanPage d={d} reload={reload} editable={editable} />}
          {visibleTab === "gantt" && <GanttPage d={d} reload={reload} editable={editable} />}
          {visibleTab === "raid" && <RaidPage d={d} reload={reload} editable={editable} />}
          {visibleTab === "raci" && <RaciPage d={d} reload={reload} editable={editable} />}
          {visibleTab === "people" && <PeoplePage d={d} reload={reload} editable={editable} />}
          {visibleTab === "time" && <TimePage d={d} />}
          {visibleTab === "activity" && <ActivityPage d={d} />}
          {visibleTab === "settings" && <SettingsPage d={d} reload={reload} />}
        </>
      )}
    </>
  );
}

function View({ d, reload }: { d: Loaded; reload: () => Promise<void> }) {
  const s = useSession();
  const { project: p, tasks } = d;
  const own = p.ownerId === s.sf?.id;
  const editable = can(s.role.role, "editPlan", { own, admin: s.isAdmin });
  const sum = useMemo(() => {
    const t = p.summary;
    const goLive = { label: "Go-live", ...(t.goLiveTarget ? { target: t.goLiveTarget } : {}), forecast: t.goLiveForecast, baseline: t.goLiveBaseline, gap: t.goLiveGap };
    const handover = { label: "Handover", ...(t.handoverTarget ? { target: t.handoverTarget } : {}), forecast: t.handoverForecast, baseline: t.handoverBaseline, gap: t.handoverGap };
    return summarise({ tasks, goLive, handover, today: s.today, override: t.ragOverride });
  }, [p, tasks, s.today]);
  const byKey = useMemo(() => new Map(tasks.map((t) => [t.key, t])), [tasks]);
  const atRisk = useMemo(() => tasks.map((t) => ({ t, r: taskRag(t, byKey, s.today) })).filter((x) => x.r.rag !== "Green").sort((a, b) => (a.r.rag === b.r.rag ? a.t.end.localeCompare(b.t.end) : a.r.rag === "Red" ? -1 : 1)), [tasks, byKey, s.today]);

  const [text, setText] = useState(""); const [owner, setOwner] = useState(""); const [due, setDue] = useState(""); const [share, setShare] = useState(false); const [msg, setMsg] = useState("");
  const steps = d.nextsteps.slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  async function add() {
    if (!s.store) return;
    try { await addNextStep(s.store, p.key, { text, owner, due, order: steps.length, customerVisible: share }, crypto.randomUUID()); setText(""); setOwner(""); setDue(""); setShare(false); setMsg("Next step added."); await reload(); }
    catch (e) { setMsg(e instanceof Error ? e.message : String(e)); }
  }
  async function toggleShare(id: string, v: boolean) {
    if (!s.store) return;
    const n = d.nextsteps.find((x) => x.id === id); if (!n) return;
    const { id: _id, ...rest } = n;
    try { await s.store.put(`projects/${p.key}/nextsteps/${id}`, { ...rest, customerVisible: v }); await reload(); } catch (e) { setMsg(`The change was not saved. ${e instanceof Error ? e.message : String(e)}`); }
  }
  async function archive(id: string) {
    if (!s.store) return;
    try { await s.store.archive(`projects/${p.key}/nextsteps/${id}`); setMsg("Next step archived. Use Undo to bring it back."); await reload(); setUndo(id); }
    catch (e) { setMsg(`That next step could not be archived. ${e instanceof Error ? e.message : String(e)}`); }
  }
  const pdata = useData();
  const [refreshing, setRefreshing] = useState(false); const [refreshMsg, setRefreshMsg] = useState("");
  async function refreshSf() {
    if (!s.store || !s.mcp || refreshing) return;
    setRefreshing(true); setRefreshMsg("");
    try { await refreshFromSalesforce(s.store, s.mcp, p.key, s.today, new Date().toISOString(), s.userId ?? ""); await reload(); pdata.reload(); setRefreshMsg("Salesforce data refreshed. Your plan was not changed."); }
    catch (e) { setRefreshMsg(`Salesforce data was not refreshed. ${e instanceof Error ? e.message : ""} Try again.`.replace("  ", " ")); }
    finally { setRefreshing(false); }
  }
  const [showExport, setShowExport] = useState(false);
  const [undo, setUndo] = useState("");
  async function restore() {
    if (!s.store || !undo) return;
    try { await s.store.restore(`projects/${p.key}/nextsteps/${undo}`); setUndo(""); setMsg("Next step restored."); await reload(); }
    catch (e) { setMsg(`That next step could not be restored. ${e instanceof Error ? e.message : String(e)}`); }
  }

  const ctx = (d.cache?.context ?? null) as Record<string, string> | null;
  const links = p.links;
  const meter = p.scope;
  return (
    <>
      <section className="tiles four" aria-label="Key dates">
        <div className="card tile"><h2>Go-live</h2><p className="big">{fmtDate(sum.goLiveForecast)}</p><p>Forecast. Target {fmtDate(sum.goLiveTarget)}. {Math.max(0, sum.daysToGoLive)} working days to go.</p><p><GapText gap={sum.goLiveGap} target={sum.goLiveTarget} /></p></div>
        <div className="card tile"><h2>Handover</h2><p className="big">{fmtDate(sum.handoverForecast)}</p><p>Forecast. Target {fmtDate(sum.handoverTarget)}.</p><p><GapText gap={sum.handoverGap} target={sum.handoverTarget} /></p></div>
        <div className="card tile"><h2>Progress</h2><p className="big">{pct(sum.completion)}</p><p>{sum.tasksDone} of {sum.tasksTotal} tasks done. Phase: {asText(sum.phaseName)}.</p></div>
        <div className="card tile"><h2>Project RAG</h2><p><RagPill rag={sum.rag} /> {sum.ragOverride && <Badge tone="idle">Override</Badge>}</p>
          <p>{sum.redCount} red, {sum.amberCount} amber tasks.</p>{sum.ragReasons.slice(0, 2).map((r, i) => <p className="muted" key={i}>{asText(r)}</p>)}
          <p className="muted">{dataAge(d.cache?.readAt as string | undefined, Date.now())} {s.mcp && <button type="button" className="link" disabled={refreshing} onClick={() => void refreshSf()}>Refresh</button>}</p>
          {refreshMsg && <p role="status" className="muted">{refreshMsg}</p>}</div>
      </section>

      {moduleOn(p, "nextSteps") && <section className="card" aria-labelledby="h-next">
        <h2 id="h-next">Next steps</h2>
        {steps.length === 0 ? <Empty title="No next steps yet.">Add the agreed next steps from the last call below. They are listed here in order.</Empty>
          : <ol>{steps.map((n) => <li key={n.id}>{asText(n.text)}{n.owner ? ` · ${asText(n.owner)}` : ""}{n.due ? ` · due ${fmtDate(n.due)}` : ""} <span className="badge idle">{n.customerVisible === true ? "Shown to customer" : "Internal"}</span> {editable && <button type="button" className="link" onClick={() => void toggleShare(n.id, n.customerVisible !== true)}>{n.customerVisible === true ? "Hide from customer" : "Show to customer"}</button>} {editable && <button type="button" className="link" onClick={() => archive(n.id)} aria-label={`Archive next step: ${asText(n.text)}`}>Archive</button>}</li>)}</ol>}
        {editable && <div className="form">
          <label>Next step<input value={text} onChange={(e) => setText(e.target.value)} maxLength={300} /></label>
          <label>Owner<input value={owner} onChange={(e) => setOwner(e.target.value)} maxLength={80} /></label>
          <label>Due<input type="date" value={due} onChange={(e) => setDue(e.target.value)} /></label>
          <label className="check"><input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} /> Show in customer view</label><div className="actions"><button type="button" onClick={add}>Add next step</button></div>
        </div>}
        {msg && <p role="status">{msg} {undo && <button type="button" className="link" onClick={restore}>Undo</button>}</p>}
      </section>}

      <section className="card" aria-labelledby="h-risk">
        <h2 id="h-risk">At risk</h2>
        {atRisk.length === 0 ? <Empty title="Nothing is at risk.">Tasks that are blocked, overdue, or due soon and not started appear here.</Empty>
          : <ul>{atRisk.slice(0, 5).map(({ t, r }) => <li key={t.key}><RagPill rag={r.rag} /> {asText(t.title)} <span className="muted">· {asText(r.reason)} · due {fmtShort(t.end)}</span></li>)}</ul>}
        {atRisk.length > 5 && <p className="muted">Showing 5 of {atRisk.length}. See the Plan tab for every task.</p>}
      </section>

      <Timeline tasks={tasks} today={s.today} goLive={sum.goLiveForecast} target={sum.goLiveTarget} />

      <h2 className="sectionhead">More about this project</h2>
      <div className="folds">
        {editable && <Fold title="Signals" single><Signals d={d} reload={reload} /></Fold>}
        <Fold title="Meetings, calls, and Mitti org"><Connected d={d} /></Fold>
        <Fold title="Internal context">
          <p className="muted">From Salesforce when the project was started. Internal only: never shown in the customer view.</p>
          {!ctx ? <Empty title="No context was saved.">Context from the AC Request appears here when the project is started with Salesforce connected.</Empty>
            : <dl>{[["Success criteria", ctx.successCriteria], ["Pain points", ctx.painPoints], ["Deal context", ctx.dealContext], ["Promised functionality", ctx.promised], ["Timing expectations", ctx.timing]].map(([k, v]) => <><dt key={k}>{k}</dt><dd>{asText(v) || "Not provided"}</dd></>)}</dl>}
        </Fold>
        <Fold title="Scope">
          <p>Templates planned: {meter.templatesPlanned}. Add-ons: {meter.addOns.length ? meter.addOns.map(asText).join(", ") : "none"}. Credits used: {meter.credits}.</p>
        </Fold>
        <Fold title="Links">
          <ul>
            <li><SafeLink href={sfUrl("CSM_Requests__c", p.sfId)}>AC Request in Salesforce</SafeLink></li>
            <li>Salesforce status: {asText(p.sfStatus) || "Unknown"} {p.sfRag ? <RagPill rag={p.sfRag} /> : null}</li>
            {links.trumpetPod ? <li><SafeLink href={links.trumpetPod}>Trumpet pod</SafeLink></li> : null}
            {links.jira ? <li><SafeLink href={links.jira}>Jira ticket</SafeLink></li> : null}
            {p.accountId ? <li><SafeLink href={sfUrl("Account", p.accountId)}>Account in Salesforce</SafeLink></li> : null}
          </ul>
        </Fold>
        {editable && <Archived d={d} reload={reload} />}
      </div>
      {editable && <p className="exportlink"><button type="button" className="link" aria-expanded={showExport} onClick={() => setShowExport((v) => !v)}>{showExport ? "Hide export options" : "Export or email a summary"}</button></p>}
      {editable && showExport && <Exports d={d} />}
    </>
  );
}

/** A collapsed section. Its content is only built when it is opened, so connectors are not called until you ask. */
function Fold({ title, single, children }: { title: string; single?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <details className="card fold-card" onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}><summary>{title}</summary>{open && <div className={single ? "fold-body single" : "fold-body"}>{children}</div>}</details>;
}

/** Settings, owners and managers only: status and owner, project details, modules, and archive. */
function SettingsPage({ d, reload }: { d: Loaded; reload: () => Promise<void> }) {
  return <><h2 className="sectionhead">Project settings</h2><ProjectActions d={d} reload={reload} /></>;
}

function Timeline({ tasks, today, goLive, target }: { tasks: PlanTask[]; today: string; goLive: string; target: string | null }) {
  const phases = useMemo(() => {
    const by = new Map<number, { start: string; end: string }>();
    for (const t of tasks) { const p = by.get(t.phase); by.set(t.phase, { start: !p || t.start < p.start ? t.start : p.start, end: !p || t.end > p.end ? t.end : p.end }); }
    return [...by.entries()].sort((a, b) => a[0] - b[0]);
  }, [tasks]);
  if (phases.length === 0) return null;
  const names = ["Diagnose", "Initiate", "Design", "Build", "Deploy", "Transition"];
  const min = phases.reduce((m, [, v]) => (v.start < m ? v.start : m), phases[0]![1].start);
  const max = [...phases.map(([, v]) => v.end), goLive, target ?? goLive].reduce((m, v) => (v > m ? v : m));
  const span = Math.max(1, workdaysBetween(min, max));
  const pos = (d: string) => `${Math.min(100, Math.max(0, (workdaysBetween(min, d) / span) * 100))}%`;
  return (
    <section className="card" aria-labelledby="h-time">
      <h2 id="h-time">Timeline</h2>
      <div className="timeline" role="img" aria-label={`Timeline from ${fmtDate(min)} to ${fmtDate(max)}. Today is ${fmtDate(today)}. Forecast go-live ${fmtDate(goLive)}.`}>
        {phases.map(([n, v]) => <div key={n} className="tl-row"><span className="tl-name">{names[n]}</span><span className="tl-track"><span className="tl-bar" style={{ left: pos(v.start), width: `calc(${pos(v.end)} - ${pos(v.start)})` }} /></span></div>)}
        <span className="tl-mark" style={{ left: `calc(7rem + (100% - 7rem) * ${(workdaysBetween(min, today) / span).toFixed(4)})` }} title="Today" />
      </div>
      <p className="muted">{fmtDate(min)} to {fmtDate(max)}. The vertical line is today. Forecast go-live {fmtDate(goLive)}; {days(Math.max(0, workdaysBetween(today, goLive)))} away.</p>
    </section>
  );
}
