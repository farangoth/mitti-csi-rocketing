import type { CustomerView } from "./customer";
import { PHASE_NAMES } from "./summary";
import { safeEmail } from "../lib/untrusted";

/** Exports, 5.14. Both are built from the CustomerView projection only, so internal data cannot reach them (2.6). */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const dateText = (d: string | null | undefined) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d ?? ""); return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : "not set"; };
const RAG: Record<string, string> = { Green: "On track", Amber: "At risk", Red: "Off track" };
const gap = (g: number, target: string | null) => (!target ? "no target is set" : g > 0 ? `${g} working ${g === 1 ? "day" : "days"} after the target` : g < 0 ? `${-g} working ${g === -1 ? "day" : "days"} before the target` : "on the target");
const line = (s: string) => s.replace(/\s*[—–]\s*/g, ", ").replace(/\s+/g, " ").trim();

export interface Mail { subject: string; body: string; to: string[] }

/** Plain text only (Gmail's `body` must not hold Markdown). The user reviews and sends it themselves (D23). */
export function emailSummary(v: CustomerView, from: { name: string }, recipients: { name: string; email: string }[] = [], today: string = new Date().toISOString().slice(0, 10)): Mail {
  const upcoming = v.tasks.filter((t) => t.milestone && t.status !== "Done").sort((a, b) => a.end.localeCompare(b.end)).slice(0, 5);
  const raci = v.raci.filter((r) => r.cells.some((c) => c.value === "A" || c.value === "R")).slice(0, 8);
  const valid = recipients.filter((r) => safeEmail(r.email) !== null);
  const first = valid.length === 1 ? valid[0]!.name.split(" ")[0] : "";
  const out: string[] = [
    first ? `Hi ${line(first)},` : "Hello,", "",
    line(`Here is where the ${v.account} implementation stands. The project is ${(RAG[v.rag] ?? "in progress").toLowerCase()}, ${Math.round(v.completion * 100)}% complete, and currently in ${v.phaseName}.`), "",
    `Go-live: forecast ${dateText(v.goLive.forecast)}, target ${dateText(v.goLive.target)} (${gap(v.goLive.gap, v.goLive.target)}).`,
    `Handover: forecast ${dateText(v.handover.forecast)}, target ${dateText(v.handover.target)} (${gap(v.handover.gap, v.handover.target)}).`, "",
  ];
  out.push("Next steps");
  out.push(...(v.nextSteps.length ? v.nextSteps.map((n, i) => `${i + 1}. ${line(n.text)}${n.owner ? ` (${line(n.owner)})` : ""}${n.due ? `, by ${dateText(n.due)}` : ""}`) : ["There are no shared next steps this week."]), "");
  if (upcoming.length) { out.push("Upcoming milestones", ...upcoming.map((m) => `- ${line(m.title)}, ${dateText(m.end)}`), ""); }
  if (raci.length) { out.push("Who does what", ...raci.map((r) => `- ${line(r.label)}: ${r.cells.filter((c) => c.value === "A" || c.value === "R").map((c) => `${line(c.person)} (${c.value === "A" ? "accountable" : "responsible"})`).join(", ")}`), ""); }
  out.push("Tell me if anything here looks different from your view and I will update the plan.", "", "Best regards,", line(from.name));
  return { subject: line(`${v.account}: implementation update, ${dateText(today)}`), body: out.join("\n"), to: recipients.map((r) => safeEmail(r.email)).filter((e): e is string => e !== null) };
}

/** Copy MAP (D23): phases as groups, then next steps and milestones with owner and date. Pasted into Trumpet by the user. */
export function copyMap(v: CustomerView): string {
  const out: string[] = [`Mutual action plan: ${line(v.account)}`, ""];
  for (let p = 1; p <= 5; p++) {
    const steps = v.tasks.filter((t) => t.phase === p && t.milestone && t.status !== "Cancelled").sort((a, b) => a.end.localeCompare(b.end));
    if (!steps.length) continue;
    out.push(PHASE_NAMES[p] ?? `Phase ${p}`, ...steps.map((m) => `- ${line(m.title)} | ${m.owner || "Unassigned"} | ${dateText(m.end)}${m.status === "Done" ? " | Done" : ""}`), "");
  }
  if (v.nextSteps.length) out.push("Next steps", ...v.nextSteps.map((n) => `- ${line(n.text)} | ${n.owner ? line(n.owner) : "Unassigned"} | ${n.due ? dateText(n.due) : "No date"}`), "");
  return out.join("\n").trimEnd() + "\n";
}
