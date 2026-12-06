import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useSession } from "./session";
import { loadProjects, toRow } from "../domain/projects";
import type { ProjectRow } from "../domain/filters";
import { myRequests } from "../domain/sfClient";
import type { RequestRow } from "../domain/salesforce";

/** Projects and the viewer's open AC Requests, loaded once and shared by Home and Projects. Each part fails alone (rule 8). */
interface Data { rows: ProjectRow[] | null; rowsError: string; requests: RequestRow[] | null; requestsError: string; reload(): void }
const Ctx = createContext<Data | null>(null);
export const useData = (): Data => { const d = useContext(Ctx); if (!d) throw new Error("Data is not ready."); return d; };

export function DataProvider({ children }: { children: ReactNode }) {
  const s = useSession();
  const [rows, setRows] = useState<ProjectRow[] | null>(null);
  const [rowsError, setRowsError] = useState("");
  const [requests, setRequests] = useState<RequestRow[] | null>(null);
  const [requestsError, setRequestsError] = useState("");
  const [n, setN] = useState(0);
  useEffect(() => {
    if (s.loading) return;
    let live = true;
    (async () => {
      if (!s.store) { setRows([]); setRowsError(s.dbError); }
      else { try { const p = await loadProjects(s.store); if (live) { setRows(p.map((x) => toRow(x, s.today))); setRowsError(""); } } catch (e) { if (live) { setRows([]); setRowsError(`Projects could not be read. ${e instanceof Error ? e.message : String(e)} Reload the page to try again.`); } } }
      if (!s.mcp || !s.sf) { setRequests([]); setRequestsError(s.sfError || "Salesforce is not available, so your AC Requests cannot be listed."); }
      else { try { const r = await myRequests(s.mcp, s.sf.id); if (live) { setRequests(r); setRequestsError(""); } } catch (e) { if (live) { setRequests([]); setRequestsError(e instanceof Error ? e.message : String(e)); } } }
    })();
    return () => { live = false; };
  }, [s.loading, s.store, s.mcp, s.sf, s.today, s.dbError, s.sfError, n]);
  const reload = useCallback(() => setN((x) => x + 1), []);
  return <Ctx.Provider value={{ rows, rowsError, requests, requestsError, reload }}>{children}</Ctx.Provider>;
}
