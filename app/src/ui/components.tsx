import type { ReactNode } from "react";
import type { Source } from "../domain/salesforce";
import type { ISODate } from "../engine/workdays";

export const fmtDate = (d: string | null | undefined): string => (d ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(d + "T00:00:00Z")) : "Not set");
export const fmtShort = (d: ISODate): string => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(d + "T00:00:00Z"));
export const pct = (n: number) => `${Math.round(n * 100)}%`;
export const days = (n: number) => `${n} working ${Math.abs(n) === 1 ? "day" : "days"}`;
export const ago = (ms: number, now = Date.now()) => { const m = Math.round((now - ms) / 60000); return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; };

export function Badge({ tone, children }: { tone: "ok" | "warn" | "err" | "idle" | "info"; children: ReactNode }) { return <span className={`badge ${tone}`}>{children}</span>; }

/** RAG and status always carry a label and a symbol, never colour alone (7.1, 7.4). */
const RAG = { Green: { sym: "●", label: "On track", tone: "ok" }, Amber: { sym: "▲", label: "At risk", tone: "warn" }, Red: { sym: "■", label: "Off track", tone: "err" } } as const;
export function RagPill({ rag }: { rag: string }) {
  const r = RAG[rag as keyof typeof RAG];
  return r ? <span className={`badge ${r.tone}`}><span aria-hidden="true">{r.sym}</span> {r.label}</span> : <span className="badge idle">Unknown</span>;
}
export function SourceBadge({ source }: { source: Source }) {
  return <span className={`badge ${source === "SF" ? "info" : source === "Edited" ? "idle" : "warn"}`}>{source === "SF" ? "Salesforce" : source}</span>;
}
export function Banner({ tone = "warn", children }: { tone?: "warn" | "err" | "info"; children: ReactNode }) {
  return <div className={`banner ${tone}`} role={tone === "err" ? "alert" : "status"}><strong>{tone === "err" ? "Error. " : tone === "warn" ? "Heads up. " : ""}</strong>{children}</div>;
}
export function Empty({ title, children }: { title: string; children: ReactNode }) { return <div className="empty"><strong>{title}</strong><p>{children}</p></div>; }
export function Loading({ what }: { what: string }) { return <p className="muted" role="status">Loading {what}.</p>; }
export function GapText({ gap, target }: { gap: number; target: string | null }) {
  if (!target) return <>No target set</>;
  return <>{gap === 0 ? "On target" : gap > 0 ? `${days(gap)} late` : `${days(-gap)} early`}</>;
}
/** Links only if https:// (8.3). Anything else is shown as plain text. */
export function SafeLink({ href, children }: { href: string; children: ReactNode }) {
  return /^https:\/\//i.test(href) ? <a href={href} target="_blank" rel="noopener noreferrer">{children}</a> : <span>{children}</span>;
}
