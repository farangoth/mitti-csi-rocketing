import { shortUseCaseName } from "../../domain/useCaseName";
import { useEffect, useMemo, useState } from "react";
import { useSession } from "../session";
import { useData } from "../projectsData";
import { go } from "../router";
import { loadRequest } from "../../domain/sfClient";
import type { Contact } from "../../domain/sfClient";
import type { Draft, Field } from "../../domain/salesforce";
import { createProject } from "../../domain/projects";
import { generatePlan, SetupError } from "../../engine/generator";
import { ADD_ONS, FEATURES, TIER_ALLOWANCE } from "../../engine/seed/catalogues";
import { ONBOARDING_TEMPLATE } from "../../engine/seed/onboarding";
import { loadTemplate } from "../../engine/store";
import { TIERS, type FeatureTiming, type Rollout, type Setup, type Template, type Tier } from "../../engine/types";
import { Banner, Empty, GapText, Loading, SourceBadge, fmtDate } from "../components";
import { asText } from "../../lib/untrusted";

type State = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; draft: Draft; contacts: Contact[]; contactError?: string };
const PHASES = ["Diagnose", "Initiate", "Design", "Build", "Deploy", "Transition"];

/** Start a project from an AC Request (5.4). Salesforce is read only, so nothing here writes to it. */
export function StartProject({ sfId }: { sfId: string }) {
  const s = useSession();
  const [st, setSt] = useState<State>({ kind: "loading" });
  useEffect(() => {
    let live = true;
    (async () => {
      if (!s.mcp) { setSt({ kind: "error", message: "Salesforce is not available to this page. Check that the Salesforce (Read only) connector is connected, then reload." }); return; }
      try { const r = await loadRequest(s.mcp, sfId, s.today); if (live) setSt({ kind: "ready", ...r }); }
      catch (e) { if (live) setSt({ kind: "error", message: e instanceof Error ? e.message : String(e) }); }
    })();
    return () => { live = false; };
  }, [s.mcp, sfId, s.today]);

  if (st.kind === "loading") return <Loading what="the AC Request from Salesforce" />;
  if (st.kind === "error") return <><h1>Start a project</h1><Banner tone="err">{st.message}</Banner><p><a href="#home">Back to Home</a></p></>;
  return <Form draft={st.draft} contacts={st.contacts} {...(st.contactError ? { contactError: st.contactError } : {})} />;
}

function Form({ draft, contacts, contactError }: { draft: Draft; contacts: Contact[]; contactError?: string }) {
  const s = useSession(); const data = useData();
  const blocked = draft.type !== "Onboarding" ? `${draft.type} requests are not planned in this version. Only Onboarding requests can start a project (D22).` : draft.notPlanned ?? "";
  const [tier, setTier] = useState<Tier | "">(draft.tier.value ?? "");
  const [start, setStart] = useState(draft.startDate.value ?? s.today);
  const [goLive, setGoLive] = useState(draft.goLiveTarget.value ?? s.today);
  const [handover, setHandover] = useState(draft.handoverTarget.value ?? s.today);
  const [rollout, setRollout] = useState<Rollout>(draft.rollout.value ?? "single");
  const [ucNames, setUcNames] = useState<string[]>(() => [shortUseCaseName(draft.useCaseText)]);
  const [grid, setGrid] = useState<Record<string, FeatureTiming>>(() => Object.fromEntries((draft.features.length ? draft.features : FEATURES.filter((f) => f.tickedByDefault).map((f) => f.name)).map((f) => [`0|${f}`, "before" as FeatureTiming])));
  const [addOns, setAddOns] = useState<string[]>([]);
  const [templatePair, setTemplatePair] = useState<{ t: Template; source: "database" | "built-in" }>({ t: ONBOARDING_TEMPLATE, source: "built-in" });
  const [edited, setEdited] = useState<Record<string, boolean>>({});
  const [progress, setProgress] = useState<[number, number] | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    let live = true;
    (async () => {
      if (!s.store) return;
      try { const t = await loadTemplate(s.store, "onboarding"); if (live && t && t.status === "published") setTemplatePair({ t, source: "database" }); } catch { /* the built-in template is used and the page says so */ }
    })();
    return () => { live = false; };
  }, [s.store]);

  const mark = (k: string) => setEdited((p) => ({ ...p, [k]: true }));
  const src = (k: string, f: Field<unknown>) => (edited[k] ? ("Edited" as const) : f.source);

  const setup: Setup | null = useMemo(() => tier === "" ? null : ({
    projectKey: draft.key, tier, startDate: start, goLiveTarget: goLive, handoverTarget: handover, rollout, extras: draft.extras, addOns,
    useCases: ucNames.map((name, i) => ({ id: `uc${i + 1}`, name: name.trim() || `Use case ${i + 1}`, features: Object.fromEntries(FEATURES.map((f) => [f.name, grid[`${i}|${f.name}`] ?? "none"] as const).filter(([, t]) => t !== "none")) })),
  }), [tier, start, goLive, handover, rollout, draft.key, draft.extras, addOns, ucNames, grid]);

  const result = useMemo(() => {
    if (!setup) return { plan: null, error: "" };
    try { return { plan: generatePlan(templatePair.t, setup), error: "" }; }
    catch (e) { return { plan: null, error: e instanceof SetupError || e instanceof Error ? e.message : String(e) }; }
  }, [setup, templatePair]);

  const credits = addOns.reduce((n, k) => n + (ADD_ONS.find((a) => a.key === k)?.credits ?? 0), 0);
  const allowance = tier ? TIER_ALLOWANCE[tier].credits : 0;
  const regionOk = Boolean(draft.regionL2.value);

  async function create() {
    if (!s.store || !s.userId || !setup || !result.plan) return;
    setErr(""); setProgress([0, 1]);
    try {
      await createProject(s.store, {
        draft, setup, plan: result.plan, contacts, template: { id: templatePair.t.id, version: templatePair.t.version, source: templatePair.source },
        user: { id: s.userId, name: s.name }, today: s.today, now: new Date().toISOString(), regionL2: draft.regionL2.value ?? "", regionL1: draft.regionL1.value ?? "", templatesPlanned: TIER_ALLOWANCE[setup.tier].templates,
      }, (d, t) => setProgress([d, t]));
      data.reload();
      go({ name: "project", key: draft.key, tab: "overview" });
    } catch (e) { setProgress(null); setErr(`The project was not created. ${e instanceof Error ? e.message : String(e)} Nothing is shown in the Projects list until every part is saved, so it is safe to try again.`); }
  }

  if (blocked) return <><h1>Start a project</h1><p className="muted">{asText(draft.key)} · {asText(draft.account)}</p><Banner tone="info">{blocked}</Banner><p><a href="#home">Back to Home</a></p></>;

  return (
    <>
      <h1>Start {asText(draft.key)}</h1>
      <p className="muted">{asText(draft.account)} · {asText(draft.type)} · Salesforce status {asText(draft.sfStatus)}. Salesforce is read only: nothing here changes it.</p>
      {templatePair.source === "built-in" && <Banner tone="info">The published template is not in the database yet, so the built-in template is used. Ask the artifact owner to load the seed templates.</Banner>}
      {!regionOk && <Banner>Salesforce has no region for this request. Projects without a region cannot be filtered by region later.</Banner>}
      {contactError && <Banner>Contacts could not be read, so no stakeholders are added. {asText(contactError)}</Banner>}

      <div className="cols wide-left">
        <div className="col">
      <section className="card" aria-labelledby="h-setup">
        <h2 id="h-setup">Setup</h2>
        <div className="form">
          <label>Tier <SourceBadge source={tier === "" ? "Missing" : src("tier", draft.tier)} />
            <select value={tier} onChange={(e) => { setTier(e.target.value as Tier); mark("tier"); }}>
              <option value="">Choose a tier</option>{TIERS.map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
          <label>Start date <SourceBadge source={src("start", draft.startDate)} />
            <input type="date" value={start} onChange={(e) => { setStart(e.target.value); mark("start"); }} />
          </label>
          <label>Go-live target <SourceBadge source={src("goLive", draft.goLiveTarget)} />
            <input type="date" value={goLive} onChange={(e) => { setGoLive(e.target.value); mark("goLive"); }} />
          </label>
          <label>Handover target <SourceBadge source={src("handover", draft.handoverTarget)} />
            <input type="date" value={handover} onChange={(e) => { setHandover(e.target.value); mark("handover"); }} />
          </label>
          <label>Rollout <SourceBadge source={src("rollout", draft.rollout)} />
            <select value={rollout} onChange={(e) => { setRollout(e.target.value as Rollout); mark("rollout"); }}>
              <option value="single">One go-live</option><option value="staggeredUseCase">Staggered by use case</option><option value="staggeredCountry">Staggered by country</option>
            </select>
          </label>
        </div>
        {draft.goLiveTarget.note && !edited.goLive && <p className="muted">Go-live: {asText(draft.goLiveTarget.note)}</p>}
        {draft.handoverTarget.note && !edited.handover && <p className="muted">Handover: {asText(draft.handoverTarget.note)}</p>}
        {draft.rollout.note && !edited.rollout && <p className="muted">{asText(draft.rollout.note)}</p>}
        {tier === "" && <p className="muted">Salesforce does not give a tier for this request. Choose one to see the plan.</p>}
      </section>

      <section className="card" aria-labelledby="h-uc">
        <h2 id="h-uc">Use cases and features</h2>
        {draft.useCaseText && <p className="muted">From Salesforce: {asText(draft.useCaseText).slice(0, 400)}</p>}
        {ucNames.map((name, i) => (
          <fieldset key={i}>
            <legend>Use case {i + 1}</legend>
            <label>Name<input value={name} maxLength={80} onChange={(e) => setUcNames((p) => p.map((n, j) => (j === i ? e.target.value : n)))} /></label>
            <div className="form">
              {FEATURES.map((f) => (
                <label key={f.name}>{f.name}
                  <select aria-label={`${f.name}, use case ${i + 1}`} value={grid[`${i}|${f.name}`] ?? "none"} onChange={(e) => setGrid((p) => ({ ...p, [`${i}|${f.name}`]: e.target.value as FeatureTiming }))}>
                    <option value="none">Not in scope</option><option value="before">Before go-live</option><option value="after">After go-live</option>
                  </select>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <p><button type="button" onClick={() => setUcNames((p) => [...p, `Use case ${p.length + 1}`])} disabled={ucNames.length >= 6}>Add a use case</button></p>
      </section>

      <section className="card" aria-labelledby="h-add">
        <h2 id="h-add">Add-ons</h2>
        {ADD_ONS.map((a) => (
          <label key={a.key} className="check"><input type="checkbox" checked={addOns.includes(a.key)} onChange={(e) => setAddOns((p) => e.target.checked ? [...p, a.key] : p.filter((k) => k !== a.key))} /> {a.name} ({a.credits} {a.credits === 1 ? "credit" : "credits"})</label>
        ))}
        {tier && credits > allowance && <Banner>These add-ons use {credits} credits and the {tier} tier includes {allowance}. Check the scope with the customer before you start.</Banner>}
      </section>

      <section className="card" aria-labelledby="h-people">
        <h2 id="h-people">Stakeholders from Salesforce</h2>
        {contacts.length === 0 ? <Empty title="No stakeholders yet.">Contacts on the AC Request are added here. You can add people on the project later.</Empty>
          : <ul>{contacts.map((c) => <li key={c.id}>{asText(c.name)}{c.title ? `, ${asText(c.title)}` : ""}{c.email ? ` (${asText(c.email)})` : ""}</li>)}</ul>}
      </section>

        </div>
        <div className="col side-sticky">
      <section className="card" aria-labelledby="h-prev" aria-live="polite">
        <h2 id="h-prev">Plan preview</h2>
        {result.error && <Banner tone="err">{result.error}</Banner>}
        {result.plan && (
          <>
            <p><strong>{result.plan.totals.tasks}</strong> tasks across {PHASES.length - 1} phases. Forecast go-live {fmtDate(result.plan.goLive.forecast)}; target {fmtDate(result.plan.goLive.target)}: <GapText gap={result.plan.goLive.gap} target={result.plan.goLive.target ?? null} />. Forecast handover {fmtDate(result.plan.handover.forecast)}: <GapText gap={result.plan.handover.gap} target={result.plan.handover.target ?? null} />.</p>
            {result.plan.warnings.map((w, i) => <Banner key={i}>{asText(w)}</Banner>)}
          </>
        )}
        {!result.plan && !result.error && <Empty title="No plan yet.">Choose a tier and the plan appears here.</Empty>}
        {err && <Banner tone="err">{err}</Banner>}
        {progress && <p role="status"><progress max={progress[1]} value={progress[0]} /> Saving {progress[0]} of {progress[1]}.</p>}
        <p><button type="button" onClick={create} disabled={!result.plan || !s.store || progress !== null}>Create project</button> {!s.store && <span className="muted">The database is not available, so the project cannot be saved.</span>}</p>
      </section>
        </div>
      </div>
    </>
  );
}
