import { useState } from "react";
import { Card } from "./components/Card";
import { asText } from "./lib/untrusted";
import { SALESFORCE, use } from "./lib/claude";
import { useAsync } from "./lib/useAsync";
import { GanttSpike } from "./spike/GanttSpike";
import { EnginePage } from "./components/EnginePage";

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null;

/** Connector payloads may be an object, a JSON string, or MCP content blocks. UNVERIFIED in the artifact, so normalise. */
function normalise(v: unknown): unknown {
  if (typeof v === "string") { try { return normalise(JSON.parse(v)); } catch { return v; } }
  if (isObj(v) && Array.isArray(v.content)) {
    const t = v.content.find((c): c is Obj => isObj(c) && typeof c.text === "string");
    if (t) return normalise(t.text);
  }
  return v;
}

/** Find the first string under any of the given keys, searching nested objects. */
function pick(v: unknown, keys: string[], depth = 0): string {
  if (!isObj(v) || depth > 3) return "";
  for (const k of keys) { const x = v[k]; if (typeof x === "string" && x) return x; }
  for (const x of Object.values(v)) { const r = pick(x, keys, depth + 1); if (r) return r; }
  return "";
}

/** getUserInfo returns identity.displayName and identity.title (checked 2026-12-05). */
export function parseUserInfo(payload: unknown): { name: string; title: string } {
  const p = normalise(payload);
  const id = isObj(p) && isObj(p.identity) ? p.identity : p;
  return { name: pick(id, ["displayName", "name", "Name"]), title: pick(id, ["title", "Title"]) };
}

function UserCard() {
  const [s] = useAsync(async () => {
    const user = await use("user");
    if (!user) return "absent" as const;
    const id = await user.id();
    const me = user.me ? await user.me() : {};
    return { id, name: me.name ?? "", email: me.email ?? "" };
  });
  return (
    <Card title="Viewer (user)" state={s} absentText="The page could not read who is viewing. Open it from claude.ai while signed in.">
      {(v) => (<dl><dt>Name</dt><dd>{asText(v.name) || "Not shared"}</dd><dt>Email</dt><dd>{asText(v.email) || "Not shared"}</dd><dt>Id</dt><dd className="mono">{asText(v.id)}</dd></dl>)}
    </Card>
  );
}

function SalesforceCard() {
  const [s, reload] = useAsync(async () => {
    const mcp = await use("mcp");
    if (!mcp) return "absent" as const;
    const r = await mcp.callTool(SALESFORCE, "getUserInfo", {});
    return { ...parseUserInfo(r.payload), raw: asText(r.payload) };
  });
  return (
    <Card title="Salesforce (getUserInfo)" state={s} absentText="Connectors are not available to this page. Check that the Salesforce Read only connector is connected." action={<button onClick={reload}>Retry</button>}>
      {(v) => (<>
        <dl><dt>Name</dt><dd>{v.name || "Not found in the response"}</dd><dt>Title</dt><dd>{v.title || "Not found in the response"}</dd></dl>
        {(!v.name || !v.title) && <details><summary>Raw response</summary><pre className="mono">{v.raw}</pre></details>}
      </>)}
    </Card>
  );
}

function DbCard() {
  const [s, reload] = useAsync(async () => {
    const [db, user] = await Promise.all([use("db"), use("user")]);
    if (!db || !user) return "absent" as const;
    const id = await user.id();
    const doc = db.collection(`data/users/${id}`).doc("hello");
    const snap = await doc.get();
    const data = isObj(snap) && typeof snap.data === "function" ? (snap.data as () => unknown)() : snap;
    return { id, data: data ?? null };
  });
  const [msg, setMsg] = useState("");
  async function save() {
    setMsg("Saving.");
    try {
      const [db, user] = await Promise.all([use("db"), use("user")]);
      if (!db || !user) { setMsg("Database is not available."); return; }
      const id = await user.id();
      const doc = db.collection(`data/users/${id}`).doc("hello");
      await doc.set({ savedAt: new Date().toISOString(), note: "Day one hello record." });
      setMsg("Saved.");
      reload();
    } catch (e) { setMsg(`The save failed: ${e instanceof Error ? e.message : String(e)} Try again.`); }
  }
  return (
    <Card title="Database (db)" state={s} absentText="The database is not available to this page. Publish it as an artifact with db and user declared." action={<><button onClick={save}>Save a record</button> <span role="status" className="muted">{msg}</span></>}>
      {(v) => v.data
        ? <dl><dt>Record</dt><dd className="mono">{asText(v.data)}</dd></dl>
        : <p>No record yet. Select Save a record to write one and read it back.</p>}
    </Card>
  );
}

function ToolsCard() {
  const [s, reload] = useAsync(async () => {
    const mcp = await use("mcp");
    if (!mcp?.listTools) return "absent" as const;
    return asText(await mcp.listTools());
  });
  return (
    <Card title="Connector tools (listTools)" state={s} absentText="listTools is not available. Check that connectors are enabled for this page." action={<button onClick={reload}>Refresh</button>}>
      {(raw) => (<><p className="muted">Compare with the table in docs section 4.6 and report differences.</p><pre className="mono" style={{ whiteSpace: "pre-wrap", maxHeight: 360, overflow: "auto" }}>{raw}</pre></>)}
    </Card>
  );
}

export function App() {
  const [view, setView] = useState<"hello" | "engine" | "gantt">("hello");
  return (
    <main>
      <h1>CS&amp;I Delivery Platform</h1>
      <p className="muted">Day one: foundations. This page checks that the artifact can reach everything the build needs.</p>
      <nav className="tabs" aria-label="Pages">
        <a role="button" tabIndex={0} onClick={() => setView("hello")} onKeyDown={(e) => e.key === "Enter" && setView("hello")}>Hello</a>
        <a role="button" tabIndex={0} onClick={() => setView("engine")} onKeyDown={(e) => e.key === "Enter" && setView("engine")}>Engine</a>
        <a role="button" tabIndex={0} onClick={() => setView("gantt")} onKeyDown={(e) => e.key === "Enter" && setView("gantt")}>Gantt spike</a>
      </nav>
      {view === "hello" && <div className="grid"><UserCard /><SalesforceCard /><DbCard /><ToolsCard /></div>}
      {view === "engine" && <EnginePage />}
      {view === "gantt" && <GanttSpike />}
    </main>
  );
}
