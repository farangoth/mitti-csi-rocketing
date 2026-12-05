import { useEffect, useRef, useState } from "react";
import { useSession } from "./session";
import { listLive } from "../engine/store";
import { loadProject } from "../domain/projects";
import { ACTIONS, AdvisorError, buildCustomerUpdatePrompt, buildPrompt, parseAnswer, parseCustomerUpdate, type CustomerUpdate, type AdvisorAction, type AdvisorAnswer, type Suggestion } from "../domain/advisor";
import { applySuggestion } from "../domain/advisorApply";
import { GMAIL, use, type SampleCap, type SampleError } from "../lib/claude";
import { loadCustomerView } from "./pages/Customer";
import { Banner, Empty } from "./components";
import { asText } from "../lib/untrusted";

type Loaded = NonNullable<Awaited<ReturnType<typeof loadProject>>>;

/** What to tell the user for each failure code. Never retried in a loop (8.9). */
function why(e: SampleError): string {
  switch (e.code) {
    case "not_granted": return "Claude is not allowed for this artifact. Allow it when asked, then try again.";
    case "sampling_disabled": return "Claude is not available for your account or organization.";
    case "rate_limited": return "Claude is busy or your usage limit is reached. Wait a little, then press Ask Claude again.";
    case "session_expired": return "Your session expired. Reload the page and sign in again.";
    case "invalid_json": case "empty_completion": return "Claude's answer couldn't be used. Try again.";
    case "refused": return "Claude declined to answer this. Nothing was changed.";
    default: return "Claude did not answer. Nothing was changed. Try again in a moment.";
  }
}

export function Advisor({ d, reload, onClose }: { d: Loaded; reload: () => Promise<void>; onClose: () => void }) {
  const s = useSession();
  const [sample, setSample] = useState<SampleCap | null | undefined>(undefined);
  const [action, setAction] = useState<AdvisorAction>("recover");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ans, setAns] = useState<AdvisorAnswer | null>(null);
  const [done, setDone] = useState<Record<string, string>>({}); // change id to "ok" or an error message
  const [request, setRequest] = useState("");
  const [mail, setMail] = useState<CustomerUpdate | null>(null);
  const [note, setNote] = useState("");
  const ctl = useRef<AbortController | null>(null);
  useEffect(() => { let on = true; void use("sample").then((x) => on && setSample(() => x)); return () => { on = false; ctl.current?.abort(); }; }, []);

  async function ask() {
    if (!sample || !s.store) return;
    const c = new AbortController(); ctl.current = c;
    if (action === "adapt" && !request.trim()) { setErr("Describe the change first, for example: The customer delays Build by two weeks."); return; }
    
    setBusy(true); setErr(""); setAns(null); setDone({}); setMail(null); setNote(""); inflight.current.clear();
    try {
      const p = d.project;
      const tier = ACTIONS.find((a) => a.id === action)!.tier;
      if (action === "customerUpdate") {
        const fresh = await loadCustomerView(s.store, d); // read again now, so a RAID item made internal a moment ago is left out
        const raw = await sample.json(buildCustomerUpdatePrompt(fresh, s.today, s.name || "the project owner"), { signal: c.signal, modelTier: tier, cache: false });
        setMail(parseCustomerUpdate(raw)); return;
      }
      const raid = (await listLive(s.store, `projects/${p.key}/raid`)).map((x) => x.data as { key: string; type: string; title: string; owner?: string; status: string; probability?: number; impact?: number });
      const setup = { tier: p.tier, rollout: (p as unknown as { rollout?: string }).rollout, extras: (p as unknown as { extras?: string[] }).extras, scope: (p as unknown as { scope?: unknown }).scope, useCases: d.usecases.map((u) => ({ name: u.name, features: u.features })) };
      const prompt = buildPrompt(action, {
        project: { key: p.key, account: p.account, tier: p.tier, rag: p.summary.rag, goLiveTarget: p.summary.goLiveTarget, goLiveForecast: p.summary.goLiveForecast, goLiveGap: p.summary.goLiveGap, handoverForecast: p.summary.handoverForecast },
        tasks: d.tasks, raid, nextSteps: d.nextsteps.map((n) => ({ text: n.text, ...(n.owner ? { owner: n.owner } : {}), ...(n.due ? { due: n.due } : {}) })), today: s.today,
      }, { request: request.trim().slice(0, 1000), setup });
      const raw = await sample.json(prompt, { signal: c.signal, modelTier: tier, cache: false });
      setAns(parseAnswer(raw, d.tasks, { today: s.today, projectStart: p.startDate }, raid.map((r) => r.key)));
    } catch (e) {
      console.warn("Advisor failed", e);
      if (e instanceof AdvisorError) setErr(e.message);
      else if ((e as SampleError)?.code === "cancelled") setErr("Stopped. Nothing was changed.");
      else setErr(why((e ?? {}) as SampleError));
    } finally { setBusy(false); }
  }

  /** Re-reads the project before each change, so two changes in a row see each other (and a stale page cannot overwrite newer work). */
  const inflight = useRef(new Set<string>());
  async function apply(id: string, sug: Suggestion): Promise<boolean> {
    if (!s.store || inflight.current.has(id) || done[id] === "ok") return done[id] === "ok";
    inflight.current.add(id);
    try {
      const cur = await loadProject(s.store, d.project.key);
      if (!cur) throw new Error("The project could not be read.");
      await applySuggestion(s.store, cur.project, cur.tasks, sug, s.today, cur.nextsteps.length);
      setDone((x) => ({ ...x, [id]: "ok" })); return true;
    } catch (e) { setDone((x) => ({ ...x, [id]: e instanceof Error ? e.message : "This change could not be applied." })); return false; }
    finally { inflight.current.delete(id); }
  }
  async function applyAll(oi: number) {
    const o = ans?.options[oi]; if (!o) return;
    for (const [ci, c] of o.changes.entries()) { const id = `${oi}-${ci}`; if (done[id] === "ok") continue; if (!(await apply(id, c))) break; }
    await reload();
  }

  return (
    <aside className="drawer advisor" role="dialog" aria-modal="false" aria-label="Claude advisor" onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
      <div className="actions"><h2 style={{ margin: 0 }}>Claude advisor</h2><button type="button" onClick={onClose}>Close</button></div>
      {sample === undefined && <p className="muted">Checking whether Claude is available.</p>}
      {sample === null && <Banner tone="warn">Claude is not available in this view. Open the artifact on claude.ai to use the advisor. The rest of the project works as usual.</Banner>}
      {sample && (
        <>
          <p className="muted">Claude suggests. Nothing changes until you press Apply. Only this project's data is sent.</p>
          <fieldset className="actions" style={{ border: 0, padding: 0 }}>
            <legend className="muted">What do you need?</legend>
            {ACTIONS.map((a) => <label key={a.id} className="check"><input type="radio" name="advisor-action" checked={action === a.id} onChange={() => setAction(a.id)} disabled={busy} /> {a.label}</label>)}
          </fieldset>
          <p className="muted">{ACTIONS.find((a) => a.id === action)!.blurb}</p>
          {action === "adapt" && <label>What changed?<textarea rows={3} maxLength={1000} value={request} onChange={(e) => setRequest(e.target.value)} disabled={busy} style={{ width: "100%" }} /></label>}
          <div className="actions">
            <button type="button" className="primary" onClick={() => void ask()} disabled={busy || !s.store}>{busy ? "Asking Claude" : "Ask Claude"}</button>
            {busy && <button type="button" onClick={() => ctl.current?.abort()}>Stop</button>}
          </div>
          {busy && <p role="status" className="muted">Thinking. This can take up to a minute.</p>}
        </>
      )}
      {err && <Banner tone="err">{err}</Banner>}
      {mail && (
        <div aria-live="polite">
          {mail.summary && <p>{asText(mail.summary)}</p>}
          <p><strong>Subject:</strong> {asText(mail.subject)}</p>
          <textarea readOnly aria-label="Email text" rows={12} value={mail.body} style={{ width: "100%" }} />
          <div className="actions">
            <button type="button" className="primary" disabled={!s.mcp} onClick={() => void s.mcp!.callTool(GMAIL, "create_draft", { subject: mail.subject, body: mail.body, includeSignature: true }).then(() => setNote("The draft is in your Gmail drafts. Add the recipients there. Nothing was sent.")).catch(() => setNote("Gmail did not create the draft. Copy the text instead."))}>Create Gmail draft</button>
            <button type="button" onClick={() => void navigator.clipboard.writeText(mail.body).then(() => setNote("The text is copied.")).catch(() => setNote("The browser blocked the copy. Select the text and copy it yourself."))}>Copy text</button>
          </div>
          {note && <p role="status">{note}</p>}
        </div>
      )}
      {ans && (
        <div aria-live="polite">
          <p>{asText(ans.summary)}</p>
          {ans.assumptions.length > 0 && <><h3>Assumptions</h3><ul>{ans.assumptions.map((x, i) => <li key={i}>{asText(x)}</li>)}</ul></>}
          {ans.missing.length > 0 && <><h3>Missing information</h3><ul>{ans.missing.map((x, i) => <li key={i}>{asText(x)}</li>)}</ul></>}
          {ans.warnings.length > 0 && <Banner tone="warn">{ans.warnings.map(asText).join(" ")}</Banner>}
          {ans.options.length === 0 && (action === "scope" ? <p className="muted">Claude suggests no plan changes. Read the findings above.</p> : <Empty title="Claude had no changes to suggest.">Try another action, or add more detail to the plan and RAID first.</Empty>)}
          {ans.options.map((o, oi) => (
            <section key={oi} className="advisor-option">
              <h3>{asText(o.title)}</h3>
              {o.tradeoff && <p className="muted">{asText(o.tradeoff)}</p>}
              <ul className="advisor-changes">
                {o.changes.map((c, ci) => {
                  const id = `${oi}-${ci}`; const st = done[id];
                  return (
                    <li key={ci}>
                      <div>{asText(c.preview)}</div>
                      {c.reason && <div className="muted">Why: {asText(c.reason)}</div>}
                      {st === "ok" ? <span role="status">Applied.</span> : <button type="button" onClick={() => void apply(id, c).then(reload)}>Apply</button>}
                      {st && st !== "ok" && <div role="alert" className="muted">{asText(st)} Nothing was changed for this item.</div>}
                    </li>
                  );
                })}
              </ul>
              {o.changes.length > 1 && <button type="button" className="primary" onClick={() => void applyAll(oi)}>Apply all</button>}
            </section>
          ))}
          {ans.dropped.length > 0 && <details><summary>{ans.dropped.length} suggested {ans.dropped.length === 1 ? "change was" : "changes were"} not usable</summary><ul>{ans.dropped.map((x, i) => <li key={i}>{asText(x)}</li>)}</ul></details>}
        </div>
      )}
    </aside>
  );
}
