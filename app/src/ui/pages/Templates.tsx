import { useEffect, useMemo, useState } from "react";
import { useSession } from "../session";
import { can } from "../../domain/roles";
import { loadTemplate } from "../../engine/store";
import { ONBOARDING_TEMPLATE } from "../../engine/seed/onboarding";
import { generatePlan } from "../../engine/generator";
import { referenceSetup } from "../../engine/fixtures";
import { TIERS, type Phase, type Plan, type Team, type Template, type TemplateRow, type Tier } from "../../engine/types";
import { blankRow, diffRows, moveRow, parsePreds, PHASES, publishTemplate, TEAMS, TemplateError, validateRows } from "../../domain/templateEdit";
import { asText } from "../../lib/untrusted";
import { Badge, Banner, Empty, Loading, fmtDate } from "../components";

type Source = "database" | "built-in";

type Loaded = { t: Template; source: Source; updatedAt?: string; updatedBy?: string };
/** Reads the template from the database, or the built-in copy when the database has none or cannot be read. */
async function readTemplate(store: ReturnType<typeof useSession>["store"]): Promise<Loaded> {
  let t: Template = ONBOARDING_TEMPLATE; let source: Source = "built-in"; let updatedAt: string | undefined; let updatedBy: string | undefined;
  if (store) {
    try {
      const db = await loadTemplate(store, "onboarding");
      if (db) { t = db; source = "database"; const meta = await store.get("templates/onboarding"); updatedAt = typeof meta?.updatedAt === "string" ? meta.updatedAt : typeof meta?.seededAt === "string" ? meta.seededAt : undefined; updatedBy = typeof meta?.updatedByName === "string" ? meta.updatedByName : undefined; }
    } catch { /* the built-in template is shown and the page says so */ }
  }
  return { t, source, updatedAt, updatedBy };
}

const NOT_BUILT = ["Integration", "Content Design", "Assisted Trial"];

/** Templates library, 5.16: one card per template. A card opens that template on its own page. */
export function Templates() {
  const s = useSession();
  const [tpl, setTpl] = useState<Loaded | null>(null);
  useEffect(() => { let live = true; void readTemplate(s.store).then((r) => { if (live) setTpl(r); }); return () => { live = false; }; }, [s.store]);
  if (!tpl) return <><h1>Templates</h1><Loading what="the templates" /></>;
  return (
    <>
      <h1>Templates</h1>
      <p className="muted">A template holds the tasks, hours, and order that every new project plan is built from. Open a template to edit it. Projects keep the version they were created from.</p>
      {tpl.source === "built-in" && <Banner tone="warn">The template is not in the database yet, so the built-in copy is shown. Publishing writes it to the database as the next version.</Banner>}
      <div className="cards" aria-label="Template library">
        <a className="card pcard" href="#template-onboarding" aria-label={`Open ${tpl.t.offering} implementation template`}>
          <span className="pcard-head"><strong>{asText(tpl.t.offering)} implementation</strong><Badge tone={tpl.t.status === "published" ? "ok" : "idle"}>{tpl.t.status === "published" ? "Published" : "Draft"}</Badge></span>
          <span className="muted">Version {tpl.t.version} · {tpl.t.rows.length} rows</span>
          <span className="muted">Tiers: {tpl.t.tiers.join(", ")}</span>
          <span className="muted">Updated {tpl.updatedAt ? fmtDate(tpl.updatedAt.slice(0, 10)) : "not recorded"}{tpl.updatedBy ? ` by ${asText(tpl.updatedBy)}` : ""}</span>
        </a>
        {NOT_BUILT.map((n) => <div key={n} className="card pcard idle" aria-label={`${n} template, not built yet`}>
          <span className="pcard-head"><strong>{n}</strong><Badge tone="idle">Not built yet</Badge></span>
          <span className="muted">This template does not exist yet. It will appear here when it is added.</span>
        </div>)}
      </div>
      <p className="muted">Add-ons come from the catalogue.</p>
    </>
  );
}

/** One template on its own page, 5.16. Everyone can read. Managers and admin can edit a draft here. Publishing needs write access to the database. */
export function TemplatePage({ id }: { id: string }) {
  const s = useSession();
  const canEdit = can(s.role.role, "seeTeam", { admin: s.isAdmin });
  const [tpl, setTpl] = useState<Loaded | null>(null);
  const [rows, setRows] = useState<TemplateRow[]>([]);
  const [msg, setMsg] = useState<{ tone: "info" | "err"; text: string } | null>(null);
  const [tier, setTier] = useState<Tier>("Standard");
  const [rollout, setRollout] = useState<"single" | "staggeredUseCase">("single");
  const [ucs, setUcs] = useState(1);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [planErr, setPlanErr] = useState("");
  const [nt, setNt] = useState(""); const [np, setNp] = useState<Phase>(2); const [ng, setNg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    void readTemplate(s.store).then((r) => { if (live) { setTpl(r); setRows(r.t.rows); } });
    return () => { live = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!s.store, s.userId]); // a refreshed session must not throw away unpublished edits

  const problems = useMemo(() => validateRows(rows), [rows]);
  const changes = useMemo(() => (tpl ? diffRows(tpl.t.rows, rows) : []), [tpl, rows]);
  const set = (key: string, patch: Partial<TemplateRow>) => { setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r))); setMsg(null); setPlan(null); };
  const setNum = (key: string, field: "effort" | "duration", t: Tier, v: string) => {
    const r = rows.find((x) => x.key === key); if (!r) return;
    const cur = { ...(r[field] ?? {}) }; if (v.trim() === "") delete cur[t]; else cur[t] = Number(v);
    set(key, { [field]: cur } as Partial<TemplateRow>);
  };

  function preview() {
    if (!tpl) return;
    try {
      setPlanErr("");
      if (problems.length) throw new Error(problems[0]);
      const useCases = Array.from({ length: ucs }, (_, i) => ({ id: `uc${i + 1}`, name: `Use case ${i + 1}`, features: referenceSetup(tier).useCases[0]!.features }));
      setPlan(generatePlan({ ...tpl.t, rows }, referenceSetup(tier, { rollout, useCases })));
    } catch (e) { setPlan(null); setPlanErr(e instanceof Error ? e.message : "The preview could not be built."); }
  }

  async function publish() {
    if (!tpl || !s.store || busy) return;
    setBusy(true); setMsg(null);
    try {
      const base = tpl.source === "database" ? tpl.t : { ...tpl.t, version: tpl.t.version };
      const r = await publishTemplate(s.store, base, rows, { id: s.userId ?? "", name: s.name }, new Date().toISOString());
      const next = { ...tpl.t, rows, version: r.version, status: "published" as const };
      setTpl({ t: next, source: "database", updatedAt: new Date().toISOString(), updatedBy: s.name });
      setMsg({ tone: "info", text: `Version ${r.version} is published with ${r.rows} rows. New projects use it. Existing projects keep the plan they have.` });
    } catch (e) {
      console.warn("Template publish failed", e);
      setMsg({ tone: "err", text: e instanceof TemplateError ? e.message : "The template was not published. Only the artifact owner can publish templates. Nothing was changed. Ask the owner, or try again." });
    } finally { setBusy(false); }
  }

  if (id !== "onboarding") return <><p className="muted"><a href="#templates">Templates</a></p><h1>Template not found</h1><Empty title="This template does not exist.">Go back to Templates and pick one of the cards.</Empty></>;
  if (!tpl) return <Loading what="the template" />;
  const dirty = changes.length > 0;
  return (
    <>
      <p className="muted"><a href="#templates">Templates</a> / {asText(tpl.t.offering)} implementation</p>
      <h1>{asText(tpl.t.offering)} implementation</h1>
      <p className="muted chips"><Badge tone={tpl.t.status === "published" ? "ok" : "idle"}>{tpl.t.status === "published" ? "Published" : "Draft"}</Badge><span>Version {tpl.t.version}</span><span>{tpl.t.rows.length} rows</span><span>Tiers: {tpl.t.tiers.join(", ")}</span><span>Updated {tpl.updatedAt ? fmtDate(tpl.updatedAt.slice(0, 10)) : "not recorded"}{tpl.updatedBy ? ` by ${asText(tpl.updatedBy)}` : ""}</span></p>
      {tpl.source === "built-in" && <Banner tone="warn">The template is not in the database yet, so the built-in copy is shown. Publishing writes it to the database as the next version.</Banner>}
      {msg && <Banner tone={msg.tone}>{msg.text}</Banner>}

      <section className="card" aria-labelledby="h-prev"><h2 id="h-prev">Preview with a sample setup</h2>
        <p className="muted">Builds a plan from the rows below, including any edits you have not published. Nothing is saved.</p>
        <div className="actions">
          <label>Tier<select value={tier} onChange={(e) => { setTier(e.target.value as Tier); setPlan(null); }}>{TIERS.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label>Rollout<select value={rollout} onChange={(e) => { setRollout(e.target.value as typeof rollout); setPlan(null); }}><option value="single">Single go-live</option><option value="staggeredUseCase">Staggered by use case</option></select></label>
          <label>Use cases<select value={ucs} onChange={(e) => { setUcs(Number(e.target.value)); setPlan(null); }}>{[1, 2, 3].map((n) => <option key={n}>{n}</option>)}</select></label>
          <button type="button" className="primary" onClick={preview}>Preview plan</button>
        </div>
        {planErr && <Banner tone="err">{planErr}</Banner>}
        {plan && (
          <div aria-live="polite">
            <p>This setup makes <strong>{plan.totals.tasks}</strong> tasks and <strong>{plan.totals.effortHours}</strong> hours of Mitti work. Go-live is {fmtDate(plan.goLive.forecast)} and handover is {fmtDate(plan.handover.forecast)}.</p>
            {plan.warnings.length > 0 && <Banner tone="warn">{plan.warnings.map(asText).join(" ")}</Banner>}
            <div className="tablewrap"><table className="plan"><caption className="sr-only">Tasks in the preview</caption>
              <thead><tr><th scope="col">Task</th><th scope="col">Phase</th><th scope="col">Owner</th><th scope="col">Hours</th><th scope="col">Days</th></tr></thead>
              <tbody>{plan.tasks.slice(0, 40).map((t) => <tr key={t.key}><th scope="row">{asText(t.title)}</th><td>{t.phase}</td><td>{asText(t.owner) || "None"}</td><td className="num">{t.effort ?? 0}</td><td className="num">{t.duration}</td></tr>)}</tbody></table></div>
            {plan.tasks.length > 40 && <p className="muted">Showing the first 40 of {plan.tasks.length} tasks.</p>}
          </div>
        )}
      </section>

      <section className="card" aria-labelledby="h-rows"><h2 id="h-rows">Rows</h2>
        {!canEdit && <Banner tone="info">Only managers and admin can edit templates. You can read them here.</Banner>}
        {rows.length === 0 ? <Empty title="This template has no rows.">Add a row to start. Each row becomes one or more tasks.</Empty> : (
          <div className="tablewrap"><table className="plan"><caption className="sr-only">Template rows. Effort is in hours and duration in working days. Leave a cell empty for no value.</caption>
            <thead><tr><th scope="col">Task</th><th scope="col">Phase</th><th scope="col">Group</th><th scope="col">Owner</th>{TIERS.map((t) => <th key={`e${t}`} scope="col">Hours {t}</th>)}{TIERS.map((t) => <th key={`d${t}`} scope="col">Days {t}</th>)}<th scope="col">Waits for</th><th scope="col">Internal</th><th scope="col">Order</th></tr></thead>
            <tbody>{rows.map((r) => {
              const n = asText(r.title);
              return (
                <tr key={r.key}>
                  <th scope="row">{canEdit ? <input aria-label={`Title of ${r.key}`} value={r.title} onChange={(e) => set(r.key, { title: e.target.value })} /> : n}</th>
                  <td>{canEdit ? <select aria-label={`Phase of ${n}`} value={r.phase} onChange={(e) => set(r.key, { phase: Number(e.target.value) as Phase })}>{PHASES.map((p) => <option key={p}>{p}</option>)}</select> : r.phase}</td>
                  <td>{canEdit ? <input aria-label={`Group of ${n}`} value={r.group} onChange={(e) => set(r.key, { group: e.target.value })} /> : asText(r.group)}</td>
                  <td>{canEdit ? <select aria-label={`Owner of ${n}`} value={r.owner} onChange={(e) => set(r.key, { owner: e.target.value as Team })}>{TEAMS.map((t) => <option key={t} value={t}>{t || "None"}</option>)}</select> : asText(r.owner) || "None"}</td>
                  {TIERS.map((t) => <td key={`e${t}`}>{canEdit ? <input type="number" min={0} max={400} step="0.5" aria-label={`Hours for ${t} on ${n}`} value={r.effort?.[t] ?? ""} onChange={(e) => setNum(r.key, "effort", t, e.target.value)} style={{ width: "5rem" }} /> : r.effort?.[t] ?? ""}</td>)}
                  {TIERS.map((t) => <td key={`d${t}`}>{canEdit ? <input type="number" min={1} max={120} step="1" aria-label={`Days for ${t} on ${n}`} value={r.duration?.[t] ?? ""} onChange={(e) => setNum(r.key, "duration", t, e.target.value)} style={{ width: "5rem" }} /> : r.duration?.[t] ?? ""}</td>)}
                  <td>{canEdit ? <input aria-label={`Waits for, on ${n}`} value={r.predecessors.join(", ")} onChange={(e) => set(r.key, { predecessors: parsePreds(e.target.value) })} /> : asText(r.predecessors.join(", "))}</td>
                  <td>{canEdit ? <input type="checkbox" aria-label={`Internal only, ${n}`} checked={!!r.internal} onChange={(e) => set(r.key, { internal: e.target.checked })} /> : r.internal ? "Yes" : "No"}</td>
                  <td>{canEdit && <><button type="button" aria-label={`Move ${n} up`} onClick={() => setRows((x) => moveRow(x, r.key, -1))}>Up</button> <button type="button" aria-label={`Move ${n} down`} onClick={() => setRows((x) => moveRow(x, r.key, 1))}>Down</button></>}</td>
                </tr>
              );
            })}</tbody></table></div>
        )}
        {canEdit && (
          <form className="actions" onSubmit={(e) => { e.preventDefault(); if (!nt.trim()) return; setRows((x) => [...x, blankRow(x, nt.trim(), np, ng.trim() || "Added tasks")]); setNt(""); setMsg(null); setPlan(null); }}>
            <label>New row title<input value={nt} onChange={(e) => setNt(e.target.value)} maxLength={120} /></label>
            <label>Phase<select value={np} onChange={(e) => setNp(Number(e.target.value) as Phase)}>{PHASES.map((p) => <option key={p}>{p}</option>)}</select></label>
            <label>Group<input value={ng} onChange={(e) => setNg(e.target.value)} maxLength={80} /></label>
            <button type="submit" disabled={!nt.trim()}>Add row</button>
          </form>
        )}
        <p className="muted">Rows are never deleted. To stop a row from producing tasks, ask the owner to restrict its tiers.</p>
      </section>

      {canEdit && (
        <section className="card" aria-labelledby="h-pub"><h2 id="h-pub">Publish</h2>
          {problems.length > 0 && <Banner tone="err"><strong>Fix these before publishing.</strong><ul>{problems.slice(0, 8).map((p, i) => <li key={i}>{asText(p)}</li>)}</ul></Banner>}
          {dirty ? <><h3>Changes since version {tpl.t.version}</h3><ul>{changes.slice(0, 12).map((c, i) => <li key={i}>{asText(c)}</li>)}</ul>{changes.length > 12 && <p className="muted">And {changes.length - 12} more.</p>}</> : <p className="muted">No changes yet. Edit a row above, then review and publish here.</p>}
          <div className="actions">
            <button type="button" className="primary" disabled={busy || problems.length > 0 || (!dirty && tpl.source === "database") || !s.store} onClick={() => void publish()}>{busy ? "Publishing" : `Publish version ${tpl.t.version + 1}`}</button>
            <button type="button" disabled={!dirty} onClick={() => { setRows(tpl.t.rows); setMsg(null); setPlan(null); }}>Discard edits</button>
          </div>
        </section>
      )}
    </>
  );
}
