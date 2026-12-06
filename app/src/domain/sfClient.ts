import type { McpCap } from "../lib/claude";
import { SALESFORCE } from "../lib/claude";
import { normalisePayload } from "../lib/payload";
import { contactsQuery, myRequestsQuery, requestDetailQuery, toDraft, toRequestRow, type Draft, type Raw, type RequestRow } from "./salesforce";
import type { ISODate } from "../engine/workdays";

/** Salesforce through the viewer's own connector. Read only (P1): there is no write call in this file. */
export class SalesforceError extends Error {}
const isObj = (v: unknown): v is Raw => typeof v === "object" && v !== null;
const str = (v: unknown) => (typeof v === "string" ? v : "");

export async function sfQuery(mcp: McpCap, q: string): Promise<Raw[]> {
  let r;
  try { r = await mcp.callTool(SALESFORCE, "soqlQuery", { q }); }
  catch (e) { throw new SalesforceError(`Salesforce did not answer: ${e instanceof Error ? e.message : String(e)} Check that the Salesforce (Read only) connector is connected, then try again.`); }
  const p = normalisePayload(r.payload ?? r);
  if (isObj(p) && Array.isArray(p.records)) return p.records.filter(isObj);
  throw new SalesforceError("Salesforce answered in a shape this page does not know. Try again, and tell Clément if it keeps happening.");
}

export interface SfUser { id: string; name: string; title: string; email: string; managerName: string }
export async function getSfUser(mcp: McpCap): Promise<SfUser> {
  let r;
  try { r = await mcp.callTool(SALESFORCE, "getUserInfo", {}); }
  catch (e) { throw new SalesforceError(`Salesforce did not answer: ${e instanceof Error ? e.message : String(e)} Check that the Salesforce (Read only) connector is connected, then try again.`); }
  const p = normalisePayload(r.payload ?? r);
  const id = isObj(p) && isObj(p.identity) ? p.identity : null;
  if (!id || !str(id.userId)) throw new SalesforceError("Salesforce did not say who you are. Reload the page and try again.");
  const mgr = isObj(p) && isObj(p.manager) && isObj(p.manager.identity) ? p.manager.identity : {};
  return { id: str(id.userId), name: str(id.displayName), title: str(id.title), email: str(id.email), managerName: str(mgr.displayName) };
}

export async function myRequests(mcp: McpCap, sfUserId: string): Promise<RequestRow[]> {
  const rows: RequestRow[] = [];
  for (const r of await sfQuery(mcp, myRequestsQuery(sfUserId))) { try { rows.push(toRequestRow(r)); } catch { /* a request with an odd number is skipped, not fatal */ } }
  return rows;
}

export interface Contact { id: string; name: string; email: string; title: string }
export async function loadRequest(mcp: McpCap, sfId: string, today: ISODate): Promise<{ draft: Draft; contacts: Contact[]; contactError?: string }> {
  const [raw] = await sfQuery(mcp, requestDetailQuery(sfId));
  if (!raw) throw new SalesforceError("That AC Request was not found, or it is no longer assigned to you. Go back and pick another.");
  const draft = toDraft(raw, today);
  if (draft.contactIds.length === 0) return { draft, contacts: [] };
  try {
    const contacts = (await sfQuery(mcp, contactsQuery(draft.contactIds))).map((c) => ({ id: str(c.Id), name: str(c.Name), email: str(c.Email), title: str(c.Title) }));
    return { draft, contacts };
  } catch (e) { return { draft, contacts: [], contactError: e instanceof Error ? e.message : String(e) }; } // one block fails, not the page (rule 8)
}
