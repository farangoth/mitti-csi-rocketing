import { useEffect, useMemo, useState } from "react";
import { useSession } from "../session";
import { listLive } from "../../engine/store";
import { toCustomerView, type CustomerView } from "../../domain/customer";
import { Empty, GapText, Loading, RagPill, fmtDate, fmtShort, pct } from "../components";
import { asText } from "../../lib/untrusted";
import { PHASE_NAMES } from "../../domain/summary";
import type { TabProps } from "./Overview";
import type { ProjectTab } from "../router";

/** Reads RAID and RACI now and builds the customer view. Used right before anything is sent out, so a change made a minute ago is never missed. */
export async function loadCustomerView(store: NonNullable<ReturnType<typeof useSession>["store"]>, d: TabProps["d"]): Promise<CustomerView> {
  const [raid, raci, project] = await Promise.all([listLive(store, `projects/${d.project.key}/raid`), listLive(store, `projects/${d.project.key}/raci`), store.get(`projects/${d.project.key}`)]);
  return toCustomerView({ project: (project as typeof d.project | null) ?? d.project, tasks: d.tasks, nextsteps: d.nextsteps as never, raid: raid.map((x) => x.data), raci: raci.map((x) => x.data), people: d.people as never });
}

/** Everything here renders from the CustomerView projection and nothing else (2.6). */
export function useCustomerView(d: TabProps["d"]): CustomerView | null {
  const s = useSession();
  const [extra, setExtra] = useState<{ raid: Record<string, unknown>[]; raci: Record<string, unknown>[] } | null>(null);
  useEffect(() => {
    let live = true;
    (async () => {
      if (!s.store) { setExtra({ raid: [], raci: [] }); return; }
      try {
        const [raid, raci] = await Promise.all([listLive(s.store, `projects/${d.project.key}/raid`), listLive(s.store, `projects/${d.project.key}/raci`)]);
        if (live) setExtra({ raid: raid.map((x) => x.data), raci: raci.map((x) => x.data) });
      } catch { if (live) setExtra({ raid: [], raci: [] }); }
    })();
    return () => { live = false; };
  }, [s.store, d.project.key]);
  return useMemo(() => (extra ? toCustomerView({ project: d.project, tasks: d.tasks, nextsteps: d.nextsteps as never, raid: extra.raid, raci: extra.raci, people: d.people as never }) : null), [extra, d]);
}

export function CustomerPage({ d, tab }: { d: TabProps["d"]; tab: ProjectTab }) {
  const v = useCustomerView(d);
  if (!v) return <Loading what="the customer view" />;
  if (tab === "plan") return <CustomerPlan v={v} />;
  if (tab === "raid") return <CustomerRaid v={v} />;
  if (tab === "raci") return <CustomerRaci v={v} />;
  return <CustomerOverview v={v} />;
}

function CustomerOverview({ v }: { v: CustomerView }) {
  return (
    <>
      <p className="no-print"><button type="button" onClick={() => window.print()}>Print or save as PDF</button> <span className="muted">Opens your browser's print dialog. Choose "Save as PDF" to keep a copy.</span></p>
      <section className="tiles" aria-label="Key dates">
        <div className="card tile"><h2>Go-live</h2><p className="big">{fmtDate(v.goLive.forecast)}</p><p>Forecast. Target {fmtDate(v.goLive.target)}.</p><p><GapText gap={v.goLive.gap} target={v.goLive.target} /></p></div>
        <div className="card tile"><h2>Handover</h2><p className="big">{fmtDate(v.handover.forecast)}</p><p>Forecast. Target {fmtDate(v.handover.target)}.</p><p><GapText gap={v.handover.gap} target={v.handover.target} /></p></div>
        <div className="card tile"><h2>Progress</h2><p className="big">{pct(v.completion)}</p><p>Phase: {asText(v.phaseName)}.</p></div>
        <div className="card tile"><h2>Project status</h2><p><RagPill rag={v.rag} /></p></div>
      </section>
      <section className="card" aria-labelledby="h-c-next"><h2 id="h-c-next">Next steps</h2>
        {v.nextSteps.length === 0 ? <Empty title="No next steps to show.">Next steps shared by the project owner appear here.</Empty>
          : <ol>{v.nextSteps.map((n, i) => <li key={i}>{asText(n.text)}{n.owner ? ` · ${asText(n.owner)}` : ""}{n.due ? ` · due ${fmtDate(n.due)}` : ""}</li>)}</ol>}
      </section>
      <MacroTimeline v={v} />
    </>
  );
}

/** Phases and milestones only (5.6). Safe for customers. */
function MacroTimeline({ v }: { v: CustomerView }) {
  const phases = PHASE_NAMES.map((n, i) => ({ n, t: v.tasks.filter((t) => t.phase === i) })).filter((p) => p.t.length > 0);
  if (phases.length === 0) return null;
  return (
    <section className="card" aria-labelledby="h-c-time"><h2 id="h-c-time">Timeline</h2>
      <ul>{phases.map((p) => <li key={p.n}><strong>{p.n}</strong>: {fmtShort(p.t.reduce((m, t) => (t.start < m ? t.start : m), p.t[0]!.start))} to {fmtShort(p.t.reduce((m, t) => (t.end > m ? t.end : m), p.t[0]!.end))}{p.t.filter((t) => t.milestone).map((m) => <span key={m.key} className="badge idle"> {asText(m.title)}, {fmtShort(m.end)}</span>)}</li>)}</ul>
    </section>
  );
}

function CustomerPlan({ v }: { v: CustomerView }) {
  if (v.tasks.length === 0) return <Empty title="No tasks to show.">Customer-visible tasks appear here once the plan is set.</Empty>;
  return (
    <>
      <MacroTimeline v={v} />
      <section className="card" aria-labelledby="h-c-plan"><h2 id="h-c-plan">Plan</h2>
        <div className="scroll"><table><thead><tr><th scope="col">Task</th><th scope="col">Owner</th><th scope="col">Status</th><th scope="col">Start</th><th scope="col">End</th></tr></thead>
          <tbody>{v.tasks.map((t) => <tr key={t.key}><td>{asText(t.title)}</td><td>{asText(t.owner)}</td><td>{t.status}</td><td>{fmtShort(t.start)}</td><td>{fmtShort(t.end)}</td></tr>)}</tbody></table></div>
      </section>
    </>
  );
}
function CustomerRaid({ v }: { v: CustomerView }) {
  return (
    <section className="card" aria-labelledby="h-c-raid"><h2 id="h-c-raid">Risks, actions, issues, and decisions</h2>
      {v.raid.length === 0 ? <Empty title="Nothing to show.">Items the project owner shares appear here.</Empty>
        : <table><thead><tr><th scope="col">Key</th><th scope="col">Item</th><th scope="col">Owner</th><th scope="col">Due</th><th scope="col">Status</th></tr></thead>
          <tbody>{v.raid.map((r) => <tr key={r.key}><td>{asText(r.key)}</td><td>{asText(r.title)}</td><td>{asText(r.owner)}</td><td>{r.due ? fmtDate(r.due) : ""}</td><td>{asText(r.status)}</td></tr>)}</tbody></table>}
    </section>
  );
}
function CustomerRaci({ v }: { v: CustomerView }) {
  return (
    <section className="card" aria-labelledby="h-c-raci"><h2 id="h-c-raci">Who does what</h2><p className="muted">R is responsible, A is accountable, C is consulted, I is informed.</p>
      {v.raci.length === 0 ? <Empty title="Nothing to show.">The RACI appears here once the project owner creates it.</Empty>
        : <table><thead><tr><th scope="col">Phase</th><th scope="col">People</th></tr></thead><tbody>{v.raci.map((r) => <tr key={r.label}><th scope="row">{asText(r.label)}</th><td>{r.cells.map((c) => `${asText(c.person)}: ${c.value}`).join(" · ")}</td></tr>)}</tbody></table>}
    </section>
  );
}
