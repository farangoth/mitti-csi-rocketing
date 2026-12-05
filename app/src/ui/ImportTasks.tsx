import { useState } from "react";
import { useSession } from "./session";
import { useData } from "./projectsData";
import { applyImport, readImport, type ImportRow } from "../domain/importTasks";
import { commitChange } from "../domain/planStore";
import { PHASE_NAMES } from "../domain/summary";
import { Banner } from "./components";
import { asText } from "../lib/untrusted";
import type { TabProps } from "./pages/Overview";

/** Import tasks from CSV, with a preview before anything is saved (5.14, FB-1036). Existing tasks are never changed. */
export function ImportTasks({ d, reload }: Pick<TabProps, "d" | "reload">) {
  const s = useSession(); const data = useData();
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [fileError, setFileError] = useState("");
  const [msg, setMsg] = useState<{ tone: "info" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const ok = (rows ?? []).filter((r) => !r.error);
  async function pick(f: File | undefined) {
    setMsg(null); setRows(null); setFileError("");
    if (!f) return;
    if (f.size > 1_000_000) { setFileError("The file is over 1 MB. Split it and import it in parts."); return; }
    try { const r = readImport(await f.text(), d.tasks); setRows(r.rows); setFileError(r.fileError); }
    catch { setFileError("The file could not be read. Save it as CSV and try again."); }
  }
  async function run() {
    if (!s.store || !rows) return;
    setBusy(true);
    try {
      const a = applyImport(d.tasks, d.project.key, rows, { today: s.today, projectStart: d.project.startDate, reserved: d.taskKeys });
      await commitChange(s.store, d.project, a, `Imported ${a.added.length} tasks from CSV`, s.today);
      setMsg({ tone: "info", text: `Imported ${a.added.length} ${a.added.length === 1 ? "task" : "tasks"}. Each one is in the plan and can be archived from its details.` });
      setRows(null); await reload(); data.reload();
    } catch (e) { setMsg({ tone: "err", text: `Nothing was imported. ${e instanceof Error ? e.message : ""} Check the file and try again.`.replace("  ", " ") }); }
    finally { setBusy(false); }
  }
  return (
    <details className="card">
      <summary>Import tasks from CSV</summary>
      <p className="muted">Use the Tasks CSV export as the template. Needed columns: Title and Phase. Optional: Group, Owner, Duration (working days), Internal, Predecessors (task keys). Only new tasks are added. Nothing is saved until you press Import.</p>
      <label>CSV file<input type="file" accept=".csv,text/csv" onChange={(e) => void pick(e.target.files?.[0])} /></label>
      {fileError && <Banner tone="err">{fileError}</Banner>}
      {rows && rows.length > 0 && (
        <>
          <p>{ok.length} of {rows.length} rows are ready. {rows.length - ok.length > 0 ? `${rows.length - ok.length} will be skipped.` : ""}</p>
          <div className="tablewrap"><table><caption className="sr-only">Import preview</caption>
            <thead><tr><th scope="col">Line</th><th scope="col">Title</th><th scope="col">Phase</th><th scope="col">Group</th><th scope="col">Owner</th><th scope="col">Days</th><th scope="col">Result</th></tr></thead>
            <tbody>{rows.slice(0, 50).map((r) => <tr key={r.line}><td>{r.line}</td><td>{asText(r.title)}</td><td>{r.phase ? PHASE_NAMES[r.phase] : ""}</td><td>{asText(r.group)}</td><td>{r.owner || "None"}</td><td>{r.duration}</td><td>{r.error ? `Skipped. ${asText(r.error)}` : "Ready"}</td></tr>)}</tbody></table></div>
          {rows.length > 50 && <p className="muted">Showing the first 50 rows. All {ok.length} ready rows will be imported.</p>}
          <div className="actions"><button type="button" className="primary" disabled={busy || ok.length === 0} onClick={() => void run()}>{busy ? "Importing" : `Import ${ok.length} ${ok.length === 1 ? "task" : "tasks"}`}</button></div>
        </>
      )}
      {msg && <Banner tone={msg.tone}>{msg.text}</Banner>}
    </details>
  );
}
