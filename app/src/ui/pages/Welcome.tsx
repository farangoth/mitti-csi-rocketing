import { useState } from "react";
import { useSession } from "../session";
import { ROLES, type Role } from "../../domain/roles";
import { Badge, Banner } from "../components";
import { asText } from "../../lib/untrusted";
import { go } from "../router";
import { Roles } from "../Roles";
import { PlatformSettings } from "../PlatformSettings";

/** First visit (2.5b). The role is a guess from the Salesforce title, so the person can correct it. */
export function Welcome() {
  const s = useSession();
  const [fixing, setFixing] = useState(false);
  const [role, setRole] = useState<Role>(s.role.role);
  const [msg, setMsg] = useState("");
  async function finish(r?: Role) {
    try { await s.saveProfile({ ...(r ? { role: r } : {}), firstVisitDone: true }); go({ name: "home" }); }
    catch (e) { setMsg(`That could not be saved. ${e instanceof Error ? e.message : String(e)} You can still use the platform. Try again later from Welcome.`); }
  }
  const sfOk = Boolean(s.sf);
  return (
    <>
      <h1>Welcome{s.name ? `, ${asText(s.name.split(" ")[0] ?? "")}` : ""}.</h1>
      <p>This platform plans and runs Mitti implementations from your AC Requests. Here is what is connected.</p>
      <section className="card" aria-labelledby="h-conn">
        <h2 id="h-conn">Connections</h2>
        <ul>
          <li>{sfOk ? <Badge tone="ok">Connected</Badge> : <Badge tone="err">Not connected</Badge>} Salesforce (Read only): {sfOk ? "your AC Requests are available." : asText(s.sfError) || "Connect it in claude.ai settings, then reload."}</li>
          <li>{s.store ? <Badge tone="ok">Connected</Badge> : <Badge tone="err">Not connected</Badge>} Database: {s.store ? "projects can be saved." : asText(s.dbError)}</li>
        </ul>
      </section>
      <section className="card" aria-labelledby="h-role">
        <h2 id="h-role">Your role</h2>
        <p>{s.role.pendingConfirmation ? "We could not match your Salesforce title, so we start you as" : "From your Salesforce title we think you are"} <strong>{s.role.role}</strong>.</p>
        {!fixing ? <p><button type="button" onClick={() => void finish()}>This is right</button> <button type="button" onClick={() => setFixing(true)}>This isn't right</button></p>
          : <div className="form"><label>Your role<select value={role} onChange={(e) => setRole(e.target.value as Role)}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select></label><div className="actions"><button type="button" onClick={() => void finish(role)}>Save my role</button></div></div>}
        {msg && <Banner tone="err">{msg}</Banner>}
      </section>
      <Roles />
      <PlatformSettings />
    </>
  );
}
