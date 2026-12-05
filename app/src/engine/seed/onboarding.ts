import type { PerTier, Template, TemplateRow, Tier } from "../types";

/**
 * Onboarding template for Foundation, Standard, and Advanced.
 * Sources: R1 (phases and activities), R3 (COM hours per tier), R7 (repeat rules), doc 12.3 (task names).
 * One template with tier columns, as the template editor in 5.24 expects.
 *
 * ASSUMPTIONS, to confirm with Anthony Keogh (R3 owner) and Rebecca Critchley (R1 owner):
 *  - R3 hours for activities that doc 12 splits are shared between the new tasks (12.7). Tasks that
 *    exist only in doc 12 and have no R3 line (for example "Review the scope agreement") have no hours.
 *  - R3 lists Core Features Training 1, 2, 3 for Foundation, Standard, Advanced. That equals one training
 *    per core feature, with 1, 2, and 3 core features in the reference setup (see seed.test.ts).
 *  - "Configure {feature}" shares R3's "Additional Content & Workflow Config" over those same features.
 *  - Weekly status hours are R3's total divided by the tier's weeks (8, 12, 16).
 *  - Customer-owned tasks have no effort and a one-day default duration unless stated.
 */
const h = (Foundation?: number, Standard?: number, Advanced?: number): PerTier<number> => {
  const o: PerTier<number> = {};
  if (Foundation !== undefined) o.Foundation = Foundation;
  if (Standard !== undefined) o.Standard = Standard;
  if (Advanced !== undefined) o.Advanced = Advanced;
  return o;
};
const SP: Tier[] = ["Standard", "Advanced"];
const FIRST = ":first";

type Spec = Omit<TemplateRow, "predecessors"> & { predecessors?: string[] };
const rows: Spec[] = [
  // Initiate
  { key: "internal-sync", phase: 1, group: "Handover AE to COM", title: "Run the internal handover sync (AE to COM)", kind: "meeting", owner: "COM", effort: h(1, 1, 2), repeat: "once", internal: true, r3: "Internal Sync" },
  { key: "review-scope", phase: 1, group: "Handover AE to COM", title: "Review the scope agreement and handover notes", kind: "task", owner: "COM", repeat: "once", internal: true, predecessors: ["internal-sync"] },
  { key: "kickoff-call", phase: 1, group: "Kickoff", title: "Run the kickoff call", kind: "meeting", owner: "COM", effort: h(2, 2, 2), repeat: "once", predecessors: ["review-scope"], r3: "Kick Off Call" },
  { key: "kickoff-summary", phase: 1, group: "Post-kickoff admin", title: "Send the kickoff summary and project plan", kind: "task", owner: "COM", repeat: "once", predecessors: ["kickoff-call"] },
  { key: "kickoff-done", phase: 1, group: "Kickoff", title: "Kickoff done", kind: "milestone", owner: "", repeat: "once", predecessors: ["kickoff-summary"] },
  { key: "weekly-status", phase: 1, group: "Status updates", title: "Run the weekly status update", kind: "meeting", owner: "COM", effort: h(0.5, 0.5, 1), repeat: "weekly", predecessors: ["kickoff-done"], r3: "Weekly Project Status Meeting/Updates" },
  // Design
  { key: "scope-solution", phase: 2, group: "Solution scoping", title: "Scope the solution for {use case}", kind: "meeting", owner: "COM", effort: h(1, 1.25, 2.5), repeat: "perUseCase", laterWaveEffortPct: 50, waveGate: true, predecessors: ["kickoff-done"], r3: "Solution Scoping & Requirements Gathering" },
  { key: "gather-template-reqs", phase: 2, group: "Solution scoping", title: "Gather template requirements for {use case}", kind: "task", owner: "COM", effort: h(1, 1.25, 2.5), repeat: "perUseCase", laterWaveEffortPct: 50, predecessors: ["scope-solution"], r3: "Solution Scoping & Requirements Gathering" },
  { key: "define-assets", phase: 2, group: "Solution scoping", title: "Define asset types and fields", kind: "task", owner: "COM", repeat: "perFeature", featureScope: "useCase", features: ["Assets"], predecessors: ["scope-solution"] },
  { key: "define-issues", phase: 2, group: "Solution scoping", title: "Define issue categories", kind: "task", owner: "COM", repeat: "perFeature", featureScope: "useCase", features: ["Issues"], predecessors: ["scope-solution"] },
  { key: "gather-course-reqs", phase: 2, group: "Solution scoping", title: "Gather course requirements", kind: "task", owner: "COM", repeat: "perFeature", featureScope: "useCase", features: ["Training"], predecessors: ["scope-solution"] },
  { key: "design-signed-off", phase: 2, group: "Sign-off", title: "Design signed off: {use case}", kind: "milestone", owner: "Customer", repeat: "perUseCase", predecessors: ["gather-template-reqs", "define-assets", "define-issues", "gather-course-reqs"] },
  // Build
  { key: "setup-sites", phase: 3, group: "Account setup", title: "Set up sites, groups, and permissions", kind: "task", owner: "COM", effort: h(0.75, 1, 1.5), repeat: "once", predecessors: ["design-signed-off" + FIRST], r3: "Account Config (users, sites, groups, permissions)" },
  { key: "send-user-list", phase: 3, group: "Account setup", title: "Send the user list", kind: "task", owner: "Customer", repeat: "once", predecessors: ["setup-sites"] },
  { key: "import-users", phase: 3, group: "Account setup", title: "Import users", kind: "task", owner: "COM", effort: h(0.75, 1, 1.5), repeat: "once", predecessors: ["send-user-list"], r3: "Account Config (users, sites, groups, permissions)" },
  { key: "build-templates", phase: 3, group: "Templates", title: "Build templates for {use case}", kind: "task", owner: "COM", effort: h(5, 7.5, 15), repeat: "perUseCase", laterWaveEffortPct: 50, predecessors: ["design-signed-off"], r3: "Template Creation & Config" },
  { key: "setup-schedules", phase: 3, group: "Templates", title: "Set up schedules", kind: "task", owner: "COM", repeat: "perFeature", featureScope: "useCase", features: ["Schedules"], predecessors: ["build-templates"] },
  { key: "configure-feature", phase: 3, group: "Features", title: "Configure {feature}", kind: "task", owner: "COM", effort: h(2, 1.5, 5 / 3), repeat: "perFeature", featureScope: "project", excludeFeatures: ["Analytics", "Schedules"], predecessors: ["design-signed-off" + FIRST], r3: "Additional Content & Workflow Config" },
  { key: "build-dashboards", phase: 3, group: "Dashboards", title: "Build dashboards for {use case}", kind: "task", owner: "COM", repeat: "perUseCase", predecessors: ["design-signed-off"] },
  { key: "review-build", phase: 3, group: "Review", title: "Review the build with the customer", kind: "meeting", owner: "COM", effort: h(3, 5, 10), repeat: "perUseCase", laterWaveEffortPct: 50, predecessors: ["build-templates", "setup-schedules", "configure-feature", "build-dashboards", "import-users"], r3: "Solution Review" },
  { key: "build-signed-off", phase: 3, group: "Sign-off", title: "Build signed off: {use case}", kind: "milestone", owner: "Customer", repeat: "perUseCase", predecessors: ["review-build"] },
  // Deploy
  { key: "train-admins", phase: 4, group: "Training", title: "Train admins", kind: "meeting", owner: "COM", effort: h(1.5, 1.5, 1.5), repeat: "once", predecessors: ["build-signed-off" + FIRST], r3: "Admin Training" },
  { key: "train-editors", phase: 4, group: "Training", title: "Train template editors", kind: "meeting", owner: "COM", effort: h(2, 2, 2), repeat: "once", predecessors: ["train-admins"], r3: "Template Creation Training" },
  { key: "train-key-users", phase: 4, group: "Training", title: "Train key users on {feature}", kind: "meeting", owner: "COM", effort: h(1.5, 1.5, 1.5), repeat: "perFeature", featureScope: "useCase", excludeFeatures: ["Analytics"], predecessors: ["build-signed-off"], r3: "Core Features Training 1, 2, 3" },
  { key: "train-analytics", phase: 4, group: "Training", title: "Train users on analytics", kind: "meeting", owner: "COM", effort: h(1, 1, 1), repeat: "perFeature", featureScope: "useCase", features: ["Analytics"], predecessors: ["build-signed-off"], r3: "Analytics Training" },
  { key: "train-end-users", phase: 4, group: "Training", title: "Train end users for {use case}", kind: "meeting", owner: "COM", effort: h(1, 1, 3), repeat: "perUseCase", laterWaveEffortPct: 50, predecessors: ["train-key-users", "train-analytics", "train-editors"], r3: "End User Training" },
  { key: "check-pilot-readiness", phase: 4, group: "Pilot", title: "Check pilot readiness for {use case}", kind: "task", owner: "COM", effort: h(undefined, 2.5, 3), repeat: "perUseCase", tiers: SP, predecessors: ["train-end-users"], r3: "Pilot Readiness Check" },
  { key: "run-pilot", phase: 4, group: "Pilot", title: "Run the pilot for {use case}", kind: "task", owner: "Customer", repeat: "perUseCase", tiers: SP, predecessors: ["check-pilot-readiness"] },
  { key: "review-pilot-feedback", phase: 4, group: "Pilot", title: "Review pilot feedback for {use case}", kind: "meeting", owner: "COM", effort: h(undefined, 2, 3), repeat: "perUseCase", tiers: SP, predecessors: ["run-pilot"], r3: "Pilot Review & Feedback" },
  { key: "check-golive-readiness", phase: 4, group: "Go-live", title: "Check go-live readiness for {use case}", kind: "task", owner: "COM", effort: h(1, 1, 1.5), repeat: "perUseCase", predecessors: ["review-pilot-feedback", "train-end-users"], r3: "Go-Live Readiness & Support" },
  { key: "golive", phase: 4, group: "Go-live", title: "Go-live: {use case}", kind: "milestone", owner: "", repeat: "perUseCase", waveChain: true, predecessors: ["check-golive-readiness"] },
  { key: "first-week-support", phase: 4, group: "Go-live", title: "Support the first week after go-live", kind: "task", owner: "COM", effort: h(1, 1, 1.5), duration: h(5, 5, 5), repeat: "perUseCase", predecessors: ["golive"], r3: "Go-Live Readiness & Support" },
  // Transition
  { key: "postgolive-review", phase: 5, group: "Wrap up", title: "Run the post go-live review", kind: "meeting", owner: "COM", effort: h(1, 2, 2), repeat: "once", predecessors: ["first-week-support"], r3: "Post Go-Live Review" },
  { key: "close-onboarding", phase: 5, group: "Wrap up", title: "Close the onboarding with the customer", kind: "meeting", owner: "COM", effort: h(1, 2, 2), repeat: "once", predecessors: ["postgolive-review"], r3: "Onboarding Wrap Up" },
  { key: "handover-meeting", phase: 5, group: "Handover to the CSM", title: "Hand over to the CSM", kind: "meeting", owner: "COM", effort: h(0.5, 1, 2), repeat: "once", predecessors: ["close-onboarding"], r3: "CSM Handover" },
  { key: "handed-over", phase: 5, group: "Handover to the CSM", title: "Handed over to the CSM", kind: "milestone", owner: "", repeat: "once", predecessors: ["handover-meeting"] },
];

export const ONBOARDING_TEMPLATE: Template = {
  id: "onboarding",
  offering: "Onboarding",
  tiers: ["Foundation", "Standard", "Advanced"],
  version: 1,
  status: "published",
  rows: rows.map((r) => ({ internal: false, ...r, predecessors: r.predecessors ?? [] })),
};
