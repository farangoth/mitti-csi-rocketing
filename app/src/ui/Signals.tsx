import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "./session";
import { listLive } from "../engine/store";
import { loadProject } from "../domain/projects";
import { applySuggestion } from "../domain/advisorApply";
import { buildSignalsPrompt, editable, editSignal, parseSignals, type Signal } from "../domain/signals";
import { appliedLabel, customerDomains, fetchSources, loadSignals, saveSignals, setStatus, sinceFor } from "../domain/signalStore";
import { use, type SampleCap, type SampleError } from "../lib/claude";
import { asText, safeHttpsUrl } from "../lib/untrusted";
import { Badge, Banner, Empty, fmtDate } from "./components";
import type { TabProps } from "./pages/Overview";

const TONE = { high: "ok", medium: "warn", low: "idle" } as const;

/** Signals, 5.25. Claude suggests; every change needs a click (D34). Internal only: never part of the customer view. */
export function Signals({ d, reload }: Pick<TabProps, "d" | "reload">) {
  const s = useSession();
  const key = d.project.key;
  const [list, setList] = useState<Signal[] | null>(null);
  const [last, setLast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "info" | "err" | "warn"; text: string } | null>(null);
  const [showLow, setShowLow] = useState(false);
  const [confirmAll, setConfirmAll] = useState(false);
  const [edit, setEdit] = useState<{ id: string; f: Record<string, string> } | null>(null);
  const [sample, setSample] = useState<SampleCap | null | undefined>(undefined);
  const ctl = useRef<AbortController | null>(null);
  useEffect(() => { let on = true; void use("sample").then((x) => on && setSample(() => x)); return () => { on = false; ctl.current?.abort(); }; }, []);
  const load = useCallback(async () => {
    if (!s.store) { setList([]); return; }
    try { const r = await loadSignals(s.store, key); setList(r.signals); setLast(r.lastScan); } catch { setList([]); setMsg({ tone: "err", text: "Signals could not be read. Reload the page to try again." }); }
  }, [s.store, key]);
  useEffect(() => { void load(); }, [load]);

  async function scan() {
    if (!s.store || !s.mcp || !sample) return;
    const c = new AbortController(); ctl.current = c; setBusy(true); setMsg(null);
    try {
      const f = await fetchSources(s.mcp, { account: d.project.account, domains: customerDomains(d.people as never), since: sinceFor(last, s.today) });
      if (f.sources.length === 0) { setMsg({ tone: "info", text: `No new calls or emails were found. ${f.notes.join(" ")}`.trim() }); return; }
      const raid = (await listLive(s.store, `projects/${key}/raid`)).map((x) => x.data as { key: string; type: string; title: string; status: string });
      const raw = await sample.json(buildSignalsPrompt({ account: d.project.account, today: s.today, tasks: d.tasks, raid, sources: f.sources }), { signal: c.signal, modelTier: "complex", cache: false });
      const { signals, dropped } = parseSignals(raw, d.tasks, raid, f.sources, { today: s.today, projectStart: d.project.startDate });
      const added = await saveSignals(s.store, key, signals, list ?? [], new Date().toISOString());
      await load();
      setMsg({ tone: "info", text: `${added} new ${added === 1 ? "signal" : "signals"} from ${f.sources.length} ${f.sources.length === 1 ? "source" : "sources"}.${dropped.length ? ` ${dropped.length} could not be used.` : ""} ${f.notes.join(" ")}`.trim() });
    } catch (e) {
      const code = (e as SampleError)?.code;
      setMsg({ tone: "err", text: code === "cancelled" ? "Stopped. Nothing was changed." : code === "rate_limited" ? "Claude is busy or your usage limit is reached. Wait a little, then press Scan now." : code === "not_granted" ? "Claude is not allowed for this artifact. Allow it when asked, then try again." : e instanceof Error && /couldn't be used/.test(e.message) ? e.message : "The scan did not finish. Nothing was changed. Try again in a moment." });
    } finally { setBusy(false); }
  }
  const inflight = useRef(new Set<string>());
  async function accept(sig: Signal): Promise<boolean> {
    if (!s.store || inflight.current.has(sig.id) || sig.status === "accepted") return false; // a second click while the first is still working does nothing
    inflight.current.add(sig.id);
    try {
      const cur = await loadProject(s.store, key); if (!cur) throw new Error("The project could not be read.");
      await applySuggestion(s.store, cur.project, cur.tasks, sig.suggestion, s.today, cur.nextsteps.length, appliedLabel(sig));
      await setStatus(s.store, key, sig, "accepted"); return true;
    } catch (e) { setMsg({ tone: "err", text: `That signal could not be applied. ${e instanceof Error ? e.message : ""} Nothing was changed for it.`.replace("  ", " ") }); return false; }
    finally { inflight.current.delete(sig.id); }
  }
  async function one(sig: Signal) { if (await accept(sig)) { await load(); await reload(); } }
  async function dismiss(sig: Signal) { if (s.store) { await setStatus(s.store, key, sig, "dismissed"); await load(); } }
  async function saveEdit(sig: Signal) {
    if (!s.store || !edit) return;
    try { const next = editSignal(sig, edit.f, d.tasks, [], { today: s.today, projectStart: d.project.startDate }); await setStatus(s.store, key, next, "new"); setEdit(null); await load(); }
    catch (e) { setMsg({ tone: "err", text: `${e instanceof Error ? e.message : "That edit is not valid."} Nothing was saved.` }); }
  }
  function startEdit(sig: Signal) {
    const a = sig.suggestion.apply;
    setEdit({ id: sig.id, f: a.kind === "raid" ? { title: a.title, owner: a.owner, due: a.due, probability: String(a.probability ?? ""), impact: String(a.impact ?? "") } : a.kind === "nextStep" ? { title: a.text, owner: a.owner, due: a.due } : {} });
  }
  const fresh = (list ?? []).filter((x) => x.status === "new");
  const high = fresh.filter((x) => x.confidence === "high" && !x.customerVisible);
  const shown = fresh.filter((x) => showLow || x.confidence !== "low");
  const hiddenLow = fresh.length - fresh.filter((x) => x.confidence !== "low").length;
  async function acceptHigh() { for (const g of high) if (!(await accept(g))) break; setConfirmAll(false); await load(); await reload(); }

  return (
    <section className="card" aria-labelledby="h-signals">
      <h2 id="h-signals">Signals</h2>
      <p className="muted">Claude reads recent customer calls and your own emails with the customer, and suggests updates. Nothing changes until you accept it. Only excerpts are kept. Internal only.</p>
      <div className="actions">
        <button type="button" className="primary" onClick={() => void scan()} disabled={busy || !sample || !s.mcp}>{busy ? "Scanning" : "Scan now"}</button>
        {busy && <button type="button" onClick={() => ctl.current?.abort()}>Stop</button>}
        <span className="muted">{last ? `Last scan ${fmtDate(last.slice(0, 10))}.` : "Not scanned yet. The first scan looks back 14 days."}</span>
      </div>
      {sample === null && <Banner tone="warn">Claude is not available in this view, so signals cannot be scanned.</Banner>}
      {msg && <Banner tone={msg.tone}>{msg.text}</Banner>}
      {list && fresh.length === 0 && <Empty title="No signals waiting.">Press Scan now. Suggested changes from calls and emails appear here, each with its evidence.</Empty>}
      {high.length > 0 && !confirmAll && <button type="button" onClick={() => setConfirmAll(true)}>Accept all high ({high.length})</button>}
      {confirmAll && <Banner tone="info"><strong>These {high.length} changes will be applied:</strong><ul>{high.map((g) => <li key={g.id}>{asText(g.suggestion.preview)}</li>)}</ul><div className="actions"><button type="button" className="primary" onClick={() => void acceptHigh()}>Confirm and apply</button><button type="button" onClick={() => setConfirmAll(false)}>Cancel</button></div></Banner>}
      <ul className="advisor-changes">
        {shown.map((g) => (
          <li key={g.id}>
            <div><Badge tone={TONE[g.confidence]}>{g.confidence === "high" ? "High" : g.confidence === "medium" ? "Medium" : "Low"} confidence</Badge> <span title={`Score ${g.score.toFixed(2)}`} className="muted">score {g.score.toFixed(2)}</span>{g.customerVisible && <> <Badge tone="info">Customer-visible</Badge></>}</div>
            <div>{asText(g.suggestion.preview)}</div>
            {g.suggestion.reason && <div className="muted">Why: {asText(g.suggestion.reason)}</div>}
            <blockquote className="muted">&ldquo;{asText(g.evidence.excerpt)}&rdquo; {g.evidence.speaker ? `Said by ${asText(g.evidence.speaker)}. ` : ""}{g.evidence.kind === "gong" ? "Gong call" : "Email"}{g.evidence.date ? `, ${fmtDate(g.evidence.date)}` : ""}. {safeHttpsUrl(g.evidence.url) && <a href={safeHttpsUrl(g.evidence.url)!} target="_blank" rel="noopener noreferrer">Open the source</a>}</blockquote>
            {edit?.id === g.id ? (
              <div className="form">
                {Object.entries(edit.f).map(([k, v]) => <label key={k}>{k[0]!.toUpperCase() + k.slice(1)}<input value={v} maxLength={200} onChange={(e) => setEdit({ id: g.id, f: { ...edit.f, [k]: e.target.value } })} /></label>)}
                <div className="actions"><button type="button" className="primary" onClick={() => void saveEdit(g)}>Save edit</button><button type="button" onClick={() => setEdit(null)}>Cancel</button></div>
              </div>
            ) : <div className="actions"><button type="button" onClick={() => void one(g)}>Accept</button>{editable(g) && <button type="button" onClick={() => startEdit(g)}>Edit</button>}<button type="button" onClick={() => void dismiss(g)}>Dismiss</button></div>}
          </li>
        ))}
      </ul>
      {hiddenLow > 0 && !showLow && <button type="button" onClick={() => setShowLow(true)}>Show {hiddenLow} low-confidence {hiddenLow === 1 ? "signal" : "signals"}</button>}
    </section>
  );
}
