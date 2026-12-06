import { useMemo, useState } from "react";
import { use } from "../lib/claude";
import { generatePlan, SetupError } from "../engine/generator";
import { ADD_ONS, FEATURES, TIER_ALLOWANCE } from "../engine/seed/catalogues";
import { ONBOARDING_TEMPLATE } from "../engine/seed/onboarding";
import { claudePort, createStore, loadTemplate, seedTemplates, type SeedResult } from "../engine/store";
import { TIERS, type FeatureTiming, type KeyDate, type Rollout, type Setup, type Template, type Tier } from "../engine/types";
import { addWorkdays, todayIn } from "../engine/workdays";

const PHASES = ["", "Initiate", "Design", "Build", "Deploy", "Transition"];
const fmt = (d: string) => new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(d + "T00:00:00Z"));
const days = (n: number) => `${n} working ${n === 1 ? "day" : "days"}`;
const gapText = (k: KeyDate) => (k.gap === 0 ? "on target" : k.gap > 0 ? `${days(k.gap)} late` : `${days(-k.gap)} early`);

function KeyDateLine({ k }: { k: KeyDate }) {
  const tone = k.gap > 5 ? "err" : k.gap > 0 ? "warn" : "ok";
  const label = k.gap > 5 ? "Off track" : k.gap > 0 ? "At risk" : "On track";
  return (
    <p>
      <span className={`badge ${tone}`}>{label}</span> <strong>{k.label}</strong>: forecast {fmt(k.forecast)}{k.target ? `, target ${fmt(k.target)}, ${gapText(k)}` : ""}.
    </p>
  );
}

export function EnginePage() {
  const today = todayIn("Europe/London");
  const monday = addWorkdays(today, 1);
  const [tier, setTier] = useState<Tier>("Standard");
  const [start, setStart] = useState(monday);
  const [goLive, setGoLive] = useState(addWorkdays(monday, TIER_ALLOWANCE.Standard.weeks * 5));
  const [handover, setHandover] = useState(addWorkdays(addWorkdays(monday, TIER_ALLOWANCE.Standard.weeks * 5), 10));
  const [rollout, setRollout] = useState<Rollout>("single");
  const [ucCount, setUcCount] = useState(1);
  const [grid, setGrid] = useState<Record<string, FeatureTiming>>({ "0|Analytics": "before", "0|Inspections": "before", "0|Actions": "before" });
  const [addOns, setAddOns] = useState<string[]>([]);
  const [template, setTemplate] = useState<Template>(ONBOARDING_TEMPLATE);
  const [source, setSource] = useState("Built-in seed");
  const [seedMsg, setSeedMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const setup: Setup = useMemo(() => ({
    projectKey: "AC-TEST-1", tier, startDate: start, goLiveTarget: goLive, handoverTarget: handover, rollout, extras: [], addOns,
    useCases: Array.from({ length: ucCount }, (_, i) => ({
      id: `uc${i + 1}`, name: `Use case ${i + 1}`,
      features: Object.fromEntries(FEATURES.map((f) => [f.name, grid[`${i}|${f.name}`] ?? "none"] as const).filter(([, t]) => t !== "none")),
    })),
  }), [tier, start, goLive, handover, rollout, ucCount, grid, addOns]);

  const result = useMemo(() => {
    try { return { plan: generatePlan(template, setup), error: "" }; }
    catch (e) { return { plan: null, error: e instanceof SetupError || e instanceof Error ? e.message : String(e) }; }
  }, [template, setup]);

  async function withStore<T>(fn: (s: ReturnType<typeof createStore>) => Promise<T>): Promise<T | null> {
    const [db, user] = await Promise.all([use("db"), use("user")]);
    if (!db || !user) { setSeedMsg("The database is not available to this page. Open the published artifact while signed in."); return null; }
    return fn(createStore(claudePort(db), await user.id()));
  }
  async function seed() {
    setBusy(true); setSeedMsg("Loading seed templates.");
    try {
      const user = await use("user");
      if (!(await user?.isOwner?.())) { setSeedMsg("Only the artifact owner can load seed templates. Ask the owner, or sign in as the owner."); return; }
      const r = await withStore((s) => seedTemplates(s));
      if (r) { const x: SeedResult = r; setSeedMsg(`Template ${x.template}: ${x.rows} rows, ${x.addOns} add-ons, ${x.features} features.`); }
    } catch (e) { setSeedMsg(`Loading failed: ${e instanceof Error ? e.message : String(e)} Try again.`); }
    finally { setBusy(false); }
  }
  async function fromDb() {
    setBusy(true); setSeedMsg("Reading the template from the database.");
    try {
      const t = await withStore((s) => loadTemplate(s, "onboarding"));
      if (t === null) { setSeedMsg((m) => (m.startsWith("The database") ? m : "No template in the database yet. Select Load seed templates first.")); return; }
      setTemplate(t); setSource(`Database, version ${t.version}`); setSeedMsg(`Read ${t.rows.length} template rows from the database.`);
    } catch (e) { setSeedMsg(`Reading failed: ${e instanceof Error ? e.message : String(e)} Try again.`); }
    finally { setBusy(false); }
  }
  function changeTier(t: Tier) {
    setTier(t);
    const g = addWorkdays(start, TIER_ALLOWANCE[t].weeks * 5);
    setGoLive(g); setHandover(addWorkdays(g, 10));
  }

  const plan = result.plan;
  return (
    <div style={{ marginTop: 24 }}>
      <p className="muted">Test page for the plan generator. It uses invented data and nothing is saved. Template source: {source}.</p>
      <div className="grid">
        <section className="card">
          <h2>Setup</h2>
          <div className="form">
            <label>Tier<select value={tier} onChange={(e) => changeTier(e.target.value as Tier)}>{TIERS.map((t) => <option key={t}>{t}</option>)}</select></label>
            <label>Start date<input type="date" value={start} onChange={(e) => e.target.value && setStart(e.target.value)} /></label>
            <label>Go-live target<input type="date" value={goLive} onChange={(e) => e.target.value && setGoLive(e.target.value)} /></label>
            <label>Handover target<input type="date" value={handover} onChange={(e) => e.target.value && setHandover(e.target.value)} /></label>
            <label>Rollout<select value={rollout} onChange={(e) => setRollout(e.target.value as Rollout)}><option value="single">Single go-live</option><option value="staggeredUseCase">Staggered per use case</option><option value="staggeredCountry">Staggered per country</option></select></label>
            <label>Use cases<select value={ucCount} onChange={(e) => setUcCount(Number(e.target.value))}>{[1, 2, 3].map((n) => <option key={n}>{n}</option>)}</select></label>
          </div>
          <fieldset><legend>Add-ons ({addOns.reduce((s, k) => s + (ADD_ONS.find((a) => a.key === k)?.credits ?? 0), 0)} credits, {tier} includes {TIER_ALLOWANCE[tier].credits})</legend>
            {ADD_ONS.map((a) => <label key={a.key} className="check"><input type="checkbox" checked={addOns.includes(a.key)} onChange={(e) => setAddOns((x) => (e.target.checked ? [...x, a.key] : x.filter((k) => k !== a.key)))} />{a.name} ({a.credits})</label>)}
          </fieldset>
        </section>
        <section className="card">
          <h2>Features per use case</h2>
          <table><thead><tr><th scope="col">Feature</th>{Array.from({ length: ucCount }, (_, i) => <th scope="col" key={i}>Use case {i + 1}</th>)}</tr></thead>
            <tbody>{FEATURES.map((f) => (
              <tr key={f.name}><th scope="row">{f.name}</th>{Array.from({ length: ucCount }, (_, i) => (
                <td key={i}><select aria-label={`${f.name}, use case ${i + 1}`} value={grid[`${i}|${f.name}`] ?? "none"} onChange={(e) => setGrid((g) => ({ ...g, [`${i}|${f.name}`]: e.target.value as FeatureTiming }))}>
                  <option value="none">Not in scope</option><option value="before">Before go-live</option><option value="after">After go-live</option></select></td>))}</tr>))}</tbody></table>
        </section>
        <section className="card">
          <h2>Template data</h2>
          <p className="muted">Seeds are written to the database after publish. Only the artifact owner can load them.</p>
          <button onClick={seed} disabled={busy}>Load seed templates</button> <button onClick={fromDb} disabled={busy}>Use the database template</button>
          <p role="status">{seedMsg}</p>
        </section>
      </div>

      <section className="card" style={{ marginTop: 16 }} aria-live="polite">
        <h2>Plan preview</h2>
        {result.error && <p><span className="badge err">Error</span> {result.error}</p>}
        {!plan && !result.error && <p>The generated plan will appear here.</p>}
        {plan && (<>
          <KeyDateLine k={plan.goLive} />
          {plan.goLives.length > 1 && plan.goLives.map((g) => <KeyDateLine key={g.ucId} k={g} />)}
          <KeyDateLine k={plan.handover} />
          <p>{plan.totals.tasks} tasks, {plan.totals.effortHours} hours of Mitti work, {plan.tasks.length - plan.totals.tasks} milestones.</p>
          {plan.warnings.map((w) => <p key={w}><span className="badge warn">Warning</span> {w}</p>)}
          <div style={{ overflow: "auto" }}>
            <table>
              <thead><tr><th scope="col">Key</th><th scope="col">Task</th><th scope="col">Owner</th><th scope="col">Hours</th><th scope="col">Days</th><th scope="col">Start</th><th scope="col">End</th><th scope="col">Status</th></tr></thead>
              <tbody>
                {[1, 2, 3, 4, 5].map((ph) => (<PhaseRows key={ph} phase={ph} tasks={plan.tasks.filter((t) => t.phase === ph)} />))}
              </tbody>
            </table>
          </div>
        </>)}
      </section>
    </div>
  );
}

function PhaseRows({ phase, tasks }: { phase: number; tasks: ReturnType<typeof generatePlan>["tasks"] }) {
  return (<>
    <tr><th colSpan={8} scope="colgroup" className="phase">Phase {phase}: {PHASES[phase]} ({tasks.length})</th></tr>
    {tasks.map((t) => (
      <tr key={t.key}>
        <td className="mono">{t.key.replace("AC-TEST-1-", "")}</td>
        <td>{t.kind === "milestone" ? <strong>{t.title}</strong> : t.title}{t.afterGoLive ? <> <span className="badge idle">After go-live</span></> : null}</td>
        <td>{t.owner || "Milestone"}</td><td className="num">{t.effort ?? ""}</td><td className="num">{t.kind === "milestone" ? "" : t.duration}</td>
        <td>{fmt(t.start)}</td><td>{fmt(t.end)}</td><td>{t.status}</td>
      </tr>))}
  </>);
}
