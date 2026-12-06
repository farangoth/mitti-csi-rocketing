import { describe, expect, it } from "vitest";
import { toCustomerView } from "./customer";
import { generatePlan } from "../engine/generator";
import { ONBOARDING_TEMPLATE } from "../engine/seed/onboarding";
import { referenceSetup } from "../engine/fixtures";
import { summarise } from "./summary";
import type { ProjectDoc } from "./projects";

/** Release blocker (8.8): nothing internal may reach the customer view. */
const SECRETS = ["TOPSECRET-arr", "TOPSECRET-credits", "TOPSECRET-note", "TOPSECRET-internal-task", "TOPSECRET-raid", "TOPSECRET-reason", "TOPSECRET-step", "TOPSECRET-context"];
function source() {
  const plan = generatePlan(ONBOARDING_TEMPLATE, referenceSetup("Standard"));
  const tasks = plan.tasks.map((t, i) => (i === 0 ? { ...t, title: "TOPSECRET-internal-task", internal: true } : i === 1 ? { ...t, status: "Blocked" as const, reason: "TOPSECRET-reason" } : { ...t, effort: 99 }));
  const summary = summarise({ tasks, goLive: plan.goLive, handover: plan.handover, today: "2026-12-14" });
  const project = { key: "AC-1", account: "Example Foods", ownerName: "Test Owner", summary, scope: { credits: 77, addOns: ["TOPSECRET-credits"], templatesPlanned: 5 }, links: { jira: "TOPSECRET-note" }, arr: "TOPSECRET-arr", notes: "TOPSECRET-note" } as unknown as ProjectDoc;
  return {
    project, tasks,
    nextsteps: [{ text: "Share the agenda", owner: "Sam", due: "2026-12-15", customerVisible: true }, { text: "TOPSECRET-step", customerVisible: false }, { text: "TOPSECRET-step", owner: "x" }],
    raid: [{ key: "R-01", type: "Risk", title: "Open risk", owner: "Sam", due: "", status: "Open", internal: false, probability: 5, impact: 5, mitigation: "TOPSECRET-note" }, { key: "R-02", type: "Risk", title: "TOPSECRET-raid", internal: true }, { key: "I-01", type: "Issue", title: "TOPSECRET-raid", archived: true }],
    raci: [{ label: "Design", cells: { owner: "R", p1: "I" } }],
    people: [{ id: "p1", name: "Sam Example", email: "sam@example.com", role: "Lead" }],
  };
}

describe("customer view leak check (2.6, 8.8)", () => {
  const view = JSON.stringify(toCustomerView(source()));
  it("contains none of the internal values", () => { for (const s of SECRETS) expect(view).not.toContain(s); });
  it("has no internal field names", () => {
    for (const k of ["effort", "credits", "arr", "mitigation", "probability", "impact", "reason", "baseline", "delay", "hours", "time", "notes", "context", "email", "painPoints", "internal"]) expect(view.toLowerCase()).not.toContain(`"${k}"`);
  });
  it("keeps what the customer may see", () => {
    const v = toCustomerView(source());
    expect(v.goLive.target).toBeTruthy(); expect(v.handover.forecast).toBeTruthy();
    expect(v.nextSteps).toEqual([{ text: "Share the agenda", owner: "Sam", due: "2026-12-15" }]);
    expect(v.raid.map((r) => r.key)).toEqual(["R-01"]);
    expect(v.tasks.every((t) => t.title !== "TOPSECRET-internal-task")).toBe(true);
    expect(v.raci[0]!.cells).toEqual([{ person: "Test Owner", value: "R" }, { person: "Sam Example", value: "I" }]);
  });
  it("never shows a shareable task's card text or links", () => {
    const src = source();
    const t = src.tasks.find((x) => !x.internal && x.status !== "Cancelled")!;
    t.description = "CARDSECRET-description"; t.deliverableUrl = "https://card.example.com/CARDSECRET-d"; t.collateralUrl = "https://card.example.com/CARDSECRET-c";
    expect(JSON.stringify(toCustomerView(src))).not.toContain("CARDSECRET");
  });
  it("hides every internal task, and a blocked task's reason", () => {
    const src = source();
    const v = toCustomerView(src);
    expect(v.tasks.length).toBe(src.tasks.filter((t) => !t.internal && t.status !== "Cancelled").length);
  });
});
