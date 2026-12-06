import { useEffect, useState } from "react";
import { useSession } from "./session";
import { useData } from "./projectsData";
import { can } from "../domain/roles";
import { listDirectory, type DirectoryEntry } from "../domain/timeExport";
import { updateProjectDetails, type ProjectDetails, archiveProject, moduleOn, MODULE_CHOICES, setProjectModules, setProjectOwner, setProjectStatus, STATUS_CHOICES } from "../domain/projectActions";
import type { ProjectStatus } from "../domain/status";
import { Banner, SafeLink } from "./components";
import { sfUrl } from "../domain/salesforce";
import { asText } from "../lib/untrusted";
import type { TabProps } from "./pages/Overview";

/** Status and owner of the project, 2.2. Salesforce is read only, so closing here reminds the user to close it there too. */
export function ProjectActions({ d, reload }: Pick<TabProps, "d" | "reload">) {
  const s = useSession(); const data = useData();
  const p = d.project;
  const canStatus = can(s.role.role, "closeProject", { own: p.ownerId === s.sf?.id, admin: s.isAdmin });
  const canOwner = can(s.role.role, "changeOwner", { admin: s.isAdmin });
  const [status, setStatus] = useState<ProjectStatus>(p.status); const [note, setNote] = useState("");
  const [dir, setDir] = useState<DirectoryEntry[]>([]); const [owner, setOwner] = useState("");
  const [msg, setMsg] = useState<{ tone: "info" | "err"; text: string; sf?: boolean } | null>(null); const [busy, setBusy] = useState(false);
  useEffect(() => { setStatus(p.status); }, [p.status]);
  useEffect(() => { if (!canOwner || !s.store) return; let on = true; listDirectory(s.store).then((x) => on && setDir(x.filter((e) => e.sfId))).catch(() => undefined); return () => { on = false; }; }, [canOwner, s.store]);
  const detailsOf = (): ProjectDetails => ({ regionL2: p.regionL2 ?? "", regionL1: p.regionL1 ?? "", periscopeOrgId: p.links?.periscopeOrgId ?? "", jira: p.links?.jira ?? "", trumpetPod: p.links?.trumpetPod ?? "", templatesPlanned: p.scope.templatesPlanned });
  const [det, setDet] = useState<Record<string, string>>({});
  useEffect(() => { const x = detailsOf(); setDet({ ...x, templatesPlanned: String(x.templatesPlanned) } as unknown as Record<string, string>); }, [p.key, p.regionL2, p.regionL1, p.links, p.scope.templatesPlanned]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!canStatus && !canOwner) return null;
  async function saveDetails() {
    if (!s.store || busy) return;
    setBusy(true); setMsg(null);
    try {
      await updateProjectDetails(s.store, p.key, { regionL2: det.regionL2 ?? "", regionL1: det.regionL1 ?? "", periscopeOrgId: det.periscopeOrgId ?? "", jira: det.jira ?? "", trumpetPod: det.trumpetPod ?? "", templatesPlanned: det.templatesPlanned?.trim() === "" ? NaN : Number(det.templatesPlanned) });
      await reload(); data.reload(); setMsg({ tone: "info", text: "The details were saved." });
    } catch (err) { setMsg({ tone: "err", text: `${err instanceof Error ? err.message : "The details were not saved."} Fix it and try again.` }); }
    finally { setBusy(false); }
  }

  async function saveStatus() {
    if (!s.store || busy || status === p.status) return;
    setBusy(true); setMsg(null);
    try { await setProjectStatus(s.store, p.key, status, note); setNote(""); await reload(); data.reload(); setMsg({ tone: "info", text: `The status is now ${status}.`, sf: status === "Closed" || status === "Cancelled" }); }
    catch (e) { setMsg({ tone: "err", text: `The status was not changed. ${e instanceof Error ? e.message : ""} Try again.`.replace("  ", " ") }); }
    finally { setBusy(false); }
  }
  async function saveOwner() {
    const e = dir.find((x) => x.id === owner); if (!s.store || !e || busy) return;
    setBusy(true); setMsg(null);
    try { await setProjectOwner(s.store, p.key, { sfId: e.sfId, name: e.name }); setOwner(""); await reload(); data.reload(); setMsg({ tone: "info", text: `${e.name} is now the owner.` }); }
    catch (err) { setMsg({ tone: "err", text: `The owner was not changed. ${err instanceof Error ? err.message : ""} Try again.`.replace("  ", " ") }); }
    finally { setBusy(false); }
  }
  async function toggleModule(key: string, on: boolean) {
    if (!s.store || busy) return;
    setBusy(true); setMsg(null);
    try { await setProjectModules(s.store, p.key, { [key]: on }); await reload(); data.reload(); setMsg({ tone: "info", text: `${MODULE_CHOICES.find((m) => m.key === key)?.label} is now ${on ? "on" : "off"}. Its data is kept.` }); }
    catch (err) { setMsg({ tone: "err", text: `The module was not changed. ${err instanceof Error ? err.message : ""} Try again.`.replace("  ", " ") }); }
    finally { setBusy(false); }
  }
  async function archive() {
    if (!s.store || busy) return;
    setBusy(true); setMsg(null);
    try { await archiveProject(s.store, p.key); data.reload(); window.location.hash = "#projects"; }
    catch (err) { setMsg({ tone: "err", text: `The project was not archived. ${err instanceof Error ? err.message : ""} Try again.`.replace("  ", " ") }); setBusy(false); }
  }
  return (
    <section className="card" aria-labelledby="h-pact"><h2 id="h-pact">Project status and owner</h2>
      <p className="muted">Changes here are logged on the Activity tab. They do not change Salesforce.</p>
      {canStatus && (
        <div className="actions">
          <label>Status<select value={status} onChange={(e) => setStatus(e.target.value as ProjectStatus)}>{[...new Set<ProjectStatus>([p.status, ...STATUS_CHOICES])].map((x) => <option key={x}>{x}</option>)}</select></label>
          <label>Note<input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} /></label>
          <button type="button" disabled={busy || status === p.status} onClick={() => void saveStatus()}>Change status</button>
        </div>
      )}
      {canOwner && (
        <div className="actions">
          <label>New owner<select value={owner} onChange={(e) => setOwner(e.target.value)}><option value="">Choose a person</option>{dir.map((x) => <option key={x.id} value={x.id}>{asText(x.name)}</option>)}</select></label>
          <button type="button" disabled={busy || !owner} onClick={() => void saveOwner()}>Change owner</button>
        </div>
      )}
      {canOwner && dir.length === 0 && <p className="muted">People appear here after they open the platform once.</p>}
      {canStatus && (
        <fieldset className="form"><legend>Project details</legend>
          <p className="muted">Use these when Salesforce left a field empty or wrong. The plan and its dates are not changed here.</p>
          <label>Region<input maxLength={60} value={det.regionL2 ?? ""} onChange={(e) => setDet({ ...det, regionL2: e.target.value })} /></label>
          <label>Wider region<input maxLength={60} value={det.regionL1 ?? ""} onChange={(e) => setDet({ ...det, regionL1: e.target.value })} /></label>
          <label>Periscope organization ID<input maxLength={64} value={det.periscopeOrgId ?? ""} onChange={(e) => setDet({ ...det, periscopeOrgId: e.target.value })} /></label>
          <label>Jira link<input type="url" inputMode="url" placeholder="https://" maxLength={1000} value={det.jira ?? ""} onChange={(e) => setDet({ ...det, jira: e.target.value })} /></label>
          <label>Trumpet Pod link<input type="url" inputMode="url" placeholder="https://" maxLength={1000} value={det.trumpetPod ?? ""} onChange={(e) => setDet({ ...det, trumpetPod: e.target.value })} /></label>
          <label>Templates planned<input inputMode="numeric" maxLength={3} value={det.templatesPlanned ?? ""} onChange={(e) => setDet({ ...det, templatesPlanned: e.target.value })} /></label>
          <div className="actions"><button type="button" disabled={busy} onClick={() => void saveDetails()}>Save details</button></div>
        </fieldset>
      )}
      {canOwner && (
        <fieldset className="actions"><legend>Modules on this project</legend>
          {MODULE_CHOICES.map((m) => <label className="check" key={m.key}><input type="checkbox" checked={moduleOn(p, m.key)} disabled={busy} onChange={(e) => void toggleModule(m.key, e.target.checked)} /> {m.label}</label>)}
        </fieldset>
      )}
      {canOwner && <div className="actions"><button type="button" className="secondary" disabled={busy} onClick={() => void archive()}>Archive project</button><span className="muted">It leaves the lists. Managers and admins can restore it from Projects.</span></div>}
      {msg && <Banner tone={msg.tone}>{msg.text}{msg.sf && <> Close it in Salesforce too: <SafeLink href={sfUrl("CSM_Requests__c", p.sfId)}>open the AC Request</SafeLink>.</>}</Banner>}
    </section>
  );
}
