import { useEffect, useState } from "react";
import { useSession } from "./session";
import { Banner } from "./components";
import { RAG_FIELDS, savePlatformRag, validateRag } from "../domain/platformSettings";
import { ragSettings, DEFAULT_RAG, type RagSettings } from "../domain/rag";

/** Platform settings, 5.20. Admin only. The RAG thresholds apply to everyone. Only the artifact owner can write them (database rule). */
export function PlatformSettings() {
  const s = useSession();
  const [v, setV] = useState<Record<string, string>>({}); const [msg, setMsg] = useState<{ tone: "info" | "err"; text: string } | null>(null); const [busy, setBusy] = useState(false);
  const load = () => setV(Object.fromEntries(RAG_FIELDS.map((f) => [f.key, String(ragSettings()[f.key])])));
  useEffect(load, [s.loading]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!s.isAdmin) return null;
  const parsed = (): RagSettings => Object.fromEntries(RAG_FIELDS.map((f) => [f.key, v[f.key]?.trim() === "" ? NaN : Number(v[f.key])])) as unknown as RagSettings;
  async function save(next: RagSettings) {
    if (!s.store || busy) return;
    const problems = validateRag(next as unknown as Record<string, unknown>);
    if (problems.length) { setMsg({ tone: "err", text: problems[0]! }); return; }
    setBusy(true); setMsg(null);
    try { await savePlatformRag(s.store, next, s.name); setMsg({ tone: "info", text: "Saved. The new thresholds apply to every project as it is opened." }); load(); }
    catch (e) { setMsg({ tone: "err", text: `The settings were not saved. ${e instanceof Error ? e.message : ""} Only the artifact owner can change them.`.replace("  ", " ") }); }
    finally { setBusy(false); }
  }
  return (
    <section className="card" aria-labelledby="h-plat"><h2 id="h-plat">Platform settings (admin)</h2>
      <p className="muted">These RAG thresholds apply to everyone. A project's stored RAG updates when its owner or a manager opens it.</p>
      <div className="form">
        {RAG_FIELDS.map((f) => <label key={f.key}>{f.label}<input inputMode="numeric" value={v[f.key] ?? ""} onChange={(e) => setV({ ...v, [f.key]: e.target.value })} /><span className="muted">{f.help}</span></label>)}
        <div className="actions"><button type="button" disabled={busy} onClick={() => void save(parsed())}>Save thresholds</button><button type="button" disabled={busy} onClick={() => void save(DEFAULT_RAG)}>Reset to defaults</button></div>
      </div>
      {msg && <Banner tone={msg.tone}>{msg.text}</Banner>}
    </section>
  );
}
