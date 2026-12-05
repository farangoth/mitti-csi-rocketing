import { useState } from "react";
import { useSession } from "./session";
import { loadCustomerView, useCustomerView } from "./pages/Customer";
import { copyMap, emailSummary } from "../domain/exports";
import { listLive } from "../engine/store";
import { peopleCsv, raciCsv, raidCsv, tasksCsv } from "../domain/projectCsv";
import { use } from "../lib/claude";
import { GMAIL } from "../lib/claude";
import { normalisePayload } from "../lib/payload";
import { safeEmail, safeHttpsUrl } from "../lib/untrusted";
import { Banner, Loading } from "./components";
import { asText } from "../lib/untrusted";
import type { TabProps } from "./pages/Overview";

/** Email summary (Gmail draft) and Copy MAP, 5.14. Built from the customer view only. Nothing is sent. */
export function Exports({ d }: { d: TabProps["d"] }) {
  const s = useSession();
  const v = useCustomerView(d);
  const people = d.people.filter((p) => (p as unknown as { side?: string }).side === "customer" && safeEmail(p.email) && (p as unknown as { active?: boolean }).active !== false);
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [msg, setMsg] = useState<{ tone: "info" | "err"; text: string; url?: string } | null>(null);
  const [map, setMap] = useState("");
  const [busy, setBusy] = useState(false);
  if (!v) return <Loading what="the exports" />;

  async function draft() {
    if (!s.mcp || !s.store || busy) return;
    setBusy(true); setMsg(null);
    try {
      const fresh = await loadCustomerView(s.store, d); // read again now, so nothing made internal a moment ago is included
      const to = people.filter((p) => picked[p.id]).map((p) => ({ name: p.name, email: p.email }));
      const mail = emailSummary(fresh, { name: s.name || s.sf?.name || "" }, to, s.today);
      const r = await s.mcp.callTool(GMAIL, "create_draft", { to: mail.to, subject: mail.subject, body: mail.body, includeSignature: true });
      const p = normalisePayload(r.payload ?? r) as { viewUrl?: unknown } | null;
      const url = safeHttpsUrl(p?.viewUrl);
      setMsg({ tone: "info", text: "The draft is in your Gmail drafts. Review it there. Nothing was sent.", ...(url ? { url } : {}) });
    } catch (e) { setMsg({ tone: "err", text: `Gmail did not create the draft. ${e instanceof Error ? e.message : ""} Check that the Gmail connector is on, then try again. Or use Copy MAP and write the email yourself.`.replace("  ", " ") }); }
    finally { setBusy(false); }
  }
  async function file(kind: "tasks" | "raid" | "raci" | "people") {
    const dl = await use("downloads");
    if (!dl || !s.store) { setMsg({ tone: "err", text: "Downloads are not available to this page, so the file could not be saved." }); return; }
    try {
      const k = d.project.key; const live = async (c: string) => (await listLive(s.store!, `projects/${k}/${c}`)).map((x) => ({ id: x.id, ...(x.data as object) }) as Record<string, unknown>);
      const data = kind === "tasks" ? tasksCsv(d.tasks) : kind === "raid" ? raidCsv(await live("raid")) : kind === "raci" ? raciCsv(await live("raci"), d.people, d.project.ownerName) : peopleCsv(d.people as never);
      await dl.save({ filename: `${k}-${kind}.csv`, data });
      setMsg({ tone: "info", text: `Saved ${k}-${kind}.csv. It includes internal items, so keep it inside Mitti.` });
    } catch (e) { setMsg({ tone: "err", text: `The file was not saved. ${e instanceof Error ? e.message : ""} Try again.`.replace("  ", " ") }); }
  }
  async function copy() {
    if (!s.store) return;
    let text: string;
    try { text = copyMap(await loadCustomerView(s.store, d)); } catch { setMsg({ tone: "err", text: "The MAP could not be built. Nothing was copied. Try again." }); return; }
    setMap(text);
    try { await navigator.clipboard.writeText(text); setMsg({ tone: "info", text: "The MAP is copied. Paste it into the Trumpet pod." }); }
    catch { setMsg({ tone: "err", text: "The browser blocked the copy. Select the text below and copy it yourself." }); }
  }
  return (
    <section className="card" aria-labelledby="h-exports">
      <h2 id="h-exports">Exports</h2>
      <p className="muted">Both use the customer view rules, so nothing internal is included. Nothing is sent to the customer.</p>
      <fieldset style={{ border: 0, padding: 0 }}>
        <legend>Recipients for the email draft</legend>
        {people.length === 0 ? <p className="muted">No customer contacts with an email yet. Add them on the People tab, or add recipients in Gmail.</p>
          : people.map((p) => <label key={p.id} className="check"><input type="checkbox" checked={picked[p.id] === true} onChange={(e) => setPicked({ ...picked, [p.id]: e.target.checked })} /> {asText(p.name)} ({asText(p.email)})</label>)}
      </fieldset>
      <div className="actions">
        <button type="button" className="primary" onClick={() => void draft()} disabled={busy || !s.mcp}>{busy ? "Creating the draft" : "Create Gmail draft"}</button>
        <button type="button" className="secondary" onClick={() => void copy()}>Copy MAP</button>
      </div>
      <div className="actions" role="group" aria-label="CSV files for staff">
        <span className="muted">CSV for staff, with internal items:</span>
        {(["tasks", "raid", "raci", "people"] as const).map((k) => <button key={k} type="button" onClick={() => void file(k)}>{k === "raid" ? "RAID" : k === "raci" ? "RACI" : k[0]!.toUpperCase() + k.slice(1)} CSV</button>)}
      </div>
      {!s.mcp && <p className="muted">Gmail is not connected in this view, so the draft is unavailable.</p>}
      {msg && <Banner tone={msg.tone}>{msg.text}{msg.url && <> <a href={msg.url} target="_blank" rel="noopener noreferrer">Open the draft</a></>}</Banner>}
      {map && <textarea readOnly aria-label="MAP text" rows={8} value={map} style={{ width: "100%" }} />}
    </section>
  );
}
