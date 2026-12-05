import { useEffect, useState } from "react";
import { useSession } from "../session";
import { listDirectory } from "../../domain/timeExport";
import { loadActivity, type ActivityRow } from "../../domain/projectActions";
import { asText } from "../../lib/untrusted";
import { Banner, Empty, Loading, fmtDate } from "../components";
import type { TabProps } from "./Overview";

/** Activity, 5.1: who changed what, newest first. Internal only. */
export function ActivityPage({ d }: Pick<TabProps, "d">) {
  const s = useSession();
  const [rows, setRows] = useState<ActivityRow[] | null>(null);
  const [err, setErr] = useState(""); const [more, setMore] = useState(false);
  useEffect(() => {
    let on = true;
    (async () => {
      if (!s.store) { setRows([]); return; }
      try {
        const names = new Map<string, string>(); try { for (const e of await listDirectory(s.store)) names.set(e.id, e.name); } catch { /* names fall back to "A teammate" */ }
        if (s.userId && s.name) names.set(s.userId, s.name);
        const r = await loadActivity(s.store, d.project.key, names); if (on) setRows(r);
      } catch { if (on) { setRows([]); setErr("The activity could not be read. Reload the page to try again."); } }
    })();
    return () => { on = false; };
  }, [s.store, s.userId, s.name, d.project.key]);
  return (
    <section className="card" aria-labelledby="h-act"><h2 id="h-act">Activity</h2>
      {err && <Banner tone="err">{err}</Banner>}
      {rows === null ? <Loading what="the activity" /> : rows.length === 0 ? <Empty title="No activity yet.">Changes to the plan, status, owner, and RAID appear here with who made them.</Empty> : (
        <>
          <ul>{rows.slice(0, more ? 500 : 50).map((r) => <li key={r.id}>{r.at ? `${fmtDate(r.at.slice(0, 10))} ` : ""}<strong>{asText(r.by)}</strong>: {asText(r.text)}</li>)}</ul>
          {rows.length > 50 && !more && <button type="button" onClick={() => setMore(true)}>Show all {rows.length}</button>}
        </>
      )}
    </section>
  );
}
