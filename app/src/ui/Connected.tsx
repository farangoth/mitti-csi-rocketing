import { useEffect, useState } from "react";
import { useSession } from "./session";
import { customerDomains, fetchSources } from "../domain/signalStore";
import { readEvents, readSeats, type Meeting, type Seats } from "../domain/cards";
import type { Source } from "../domain/signals";
import { normalisePayload } from "../lib/payload";
import { addDays } from "../domain/timesheet";
import { asText, safeHttpsUrl } from "../lib/untrusted";
import { fmtDate, Loading } from "./components";
import type { TabProps } from "./pages/Overview";

type State<T> = { s: "load" } | { s: "ok"; v: T } | { s: "none"; why: string };
const useCard = <T,>(run: () => Promise<T | string>, deps: unknown[]): State<T> => {
  const [st, setSt] = useState<State<T>>({ s: "load" });
  useEffect(() => { let on = true; setSt({ s: "load" }); run().then((v) => on && setSt(typeof v === "string" ? { s: "none", why: v } : { s: "ok", v })).catch(() => on && setSt({ s: "none", why: "Could not be read right now. Reload the page to try again." })); return () => { on = false; }; }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return st;
};

/** Mitti org (Periscope), Meetings (Calendar), and Calls (Gong) cards, 5.5. Each one fails alone and says why (4.5). */
export function Connected({ d }: Pick<TabProps, "d">) {
  const s = useSession();
  const org = (d.project as unknown as { links?: { periscopeOrgId?: string } }).links?.periscopeOrgId ?? "";
  const domains = customerDomains(d.people as never);
  const seats = useCard<Seats[]>(async () => {
    if (!org) return "No Periscope organization is linked to this Team yet.";
    if (!s.mcp) return "Periscope is not connected in this view.";
    const r = await s.mcp.callTool("Periscope", "get_seat_usage", { orgId: org });
    const v = readSeats(normalisePayload(r.payload ?? r));
    return v.length ? v : "Periscope answered, but no seat counts were found.";
  }, [org, s.mcp]);
  const meetings = useCard<{ next: Meeting[]; past: Meeting[] }>(async () => {
    if (!s.mcp) return "Calendar is not connected in this view.";
    if (!domains.length) return "No customer email domain is known. Add customer contacts with email addresses on the People tab.";
    const q = (a: string, b: string, order: string) => s.mcp!.callTool("Google Calendar", "list_events", { fullText: domains[0], startTime: `${a}T00:00:00`, endTime: `${b}T00:00:00`, orderBy: order, pageSize: 10 }).then((r) => readEvents(normalisePayload(r.payload ?? r)));
    const [next, past] = await Promise.all([q(s.today, addDays(s.today, 7), "startTime"), q(addDays(s.today, -7), s.today, "startTimeDesc")]);
    return { next, past };
  }, [s.mcp, s.today, domains.join(",")]);
  const calls = useCard<Source[]>(async () => {
    if (!s.mcp) return "Glean is not connected in this view.";
    const f = await fetchSources(s.mcp, { account: d.project.account, domains: [], since: addDays(s.today, -30) });
    const g = f.sources.filter((x) => x.kind === "gong");
    return g.length ? g : "No Gong calls found for this account in the last 30 days.";
  }, [s.mcp, d.project.account, s.today]);
  const wrap = <T,>(title: string, st: State<T>, ok: (v: T) => JSX.Element) => (
    <section className="card" aria-label={title}><h2>{title}</h2>{st.s === "load" ? <Loading what={title.toLowerCase()} /> : st.s === "none" ? <p className="muted">{st.why}</p> : ok(st.v)}</section>
  );
  return (
    <>
      {wrap("Mitti org", seats, (v) => <><ul>{v.map((x) => <li key={x.type}>{asText(x.type)}: {x.used}{x.allocated !== null ? ` of ${x.allocated}` : ""} used.</li>)}</ul><p className="muted">Periscope organization {asText(org)}.</p></>)}
      {wrap("Meetings", meetings, (v) => <>
        <h3>Next 7 days</h3>{v.next.length ? <ul>{v.next.map((m, i) => <li key={i}>{fmtDate(m.start.slice(0, 10))} {asText(m.start.slice(11))} {asText(m.title)} {safeHttpsUrl(m.url) && <a href={safeHttpsUrl(m.url)!} target="_blank" rel="noopener noreferrer">Open</a>}</li>)}</ul> : <p className="muted">No meetings with this customer in the next 7 days.</p>}
        <h3>Last 7 days</h3>{v.past.length ? <ul>{v.past.map((m, i) => <li key={i}>{fmtDate(m.start.slice(0, 10))} {asText(m.title)}</li>)}</ul> : <p className="muted">No meetings with this customer in the last 7 days.</p>}</>)}
      {wrap("Calls", calls, (v) => <ul>{v.map((c) => <li key={c.id}>{c.date ? `${fmtDate(c.date)} ` : ""}{asText(c.title)} {safeHttpsUrl(c.url) && <a href={safeHttpsUrl(c.url)!} target="_blank" rel="noopener noreferrer">Open in Gong</a>}</li>)}</ul>)}
    </>
  );
}
