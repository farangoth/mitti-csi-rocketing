import { useCallback, useEffect, useState } from "react";
import { useSession } from "./session";
import { listLive } from "../engine/store";
import type { PlanTask } from "../engine/types";
import { applyChange } from "../domain/plan";
import { commitChange } from "../domain/planStore";
import { asText } from "../lib/untrusted";
import { Banner, fmtDate } from "./components";
import type { TabProps } from "./pages/Overview";

type Item = { collection: string; id: string; label: string; kind: string; at: string };
const COLLECTIONS: [string, string, (d: Record<string, unknown>) => string][] = [
  ["tasks", "Task", (d) => String(d.title ?? "")], ["raid", "RAID item", (d) => `${String(d.key ?? "")} ${String(d.title ?? "")}`.trim()],
  ["nextsteps", "Next step", (d) => String(d.text ?? "")], ["people", "Person", (d) => String(d.name ?? "")], ["raci", "RACI row", (d) => String(d.label ?? "")],
];

/** Archived items for this project, with Restore. Nothing is ever deleted (rule 1). */
export function Archived({ d, reload }: Pick<TabProps, "d" | "reload">) {
  const s = useSession(); const key = d.project.key;
  const [items, setItems] = useState<Item[] | null>(null);
  const [msg, setMsg] = useState<{ tone: "info" | "err"; text: string } | null>(null);
  const load = useCallback(async () => {
    if (!s.store) { setItems([]); return; }
    const out: Item[] = [];
    for (const [c, kind, label] of COLLECTIONS) {
      try { for (const x of await s.store.list(`projects/${key}/${c}`)) if (x.data.archived === true) out.push({ collection: c, id: x.id, label: label(x.data) || x.id, kind, at: String(x.data.archivedAt ?? "") }); } catch { /* one collection failing does not hide the others */ }
    }
    setItems(out.sort((a, b) => b.at.localeCompare(a.at)));
  }, [s.store, key]);
  useEffect(() => { void load(); }, [load]);
  async function restore(i: Item) {
    if (!s.store) return;
    try {
      await s.store.restore(`projects/${key}/${i.collection}/${i.id}`);
      if (i.collection === "tasks") { // the plan is checked again, so dates and the summary stay right
        const tasks = (await listLive(s.store, `projects/${key}/tasks`)).map((x) => x.data as unknown as PlanTask);
        const first = tasks[0]; if (first) await commitChange(s.store, d.project, applyChange(tasks, first.key, {}, { today: s.today, projectStart: d.project.startDate }), `Restored ${i.label}`, s.today);
      }
      setMsg({ tone: "info", text: `${i.kind} restored: ${i.label}.` }); await load(); await reload();
    } catch (e) { setMsg({ tone: "err", text: `That could not be restored. ${e instanceof Error ? e.message : ""} Try again.`.replace("  ", " ") }); }
  }
  if (!items || (items.length === 0 && !msg)) return null;
  return (
    <details className="card" open={items.length === 0 || undefined}>
      <summary>Archived items ({items.length})</summary>
      <p className="muted">Archived items are kept in the project log. Restore one to bring it back.</p>
      {msg && <Banner tone={msg.tone}>{msg.text}</Banner>}
      <ul>{items.map((i) => <li key={`${i.collection}/${i.id}`}>{i.kind}: {asText(i.label)} {i.at && <span className="muted">archived {fmtDate(i.at.slice(0, 10))}</span>} <button type="button" onClick={() => void restore(i)}>Restore</button></li>)}</ul>
    </details>
  );
}
