import type { AddOn, Feature, Tier } from "../types";

/** Add-on catalogue (R2 credits) and task set names (12.6). Hours are not in R3, so add-on tasks have no effort. */
export const ADD_ONS: AddOn[] = [
  { key: "assets", name: "Assets", credits: 1, taskTitle: "Configure assets", repeat: "once", kind: "task" },
  { key: "documents", name: "Documents", credits: 1, taskTitle: "Configure documents", repeat: "once", kind: "task" },
  { key: "issues", name: "Issues", credits: 1, taskTitle: "Configure issues", repeat: "once", kind: "task" },
  { key: "investigations", name: "Investigations", credits: 1, taskTitle: "Configure investigations", repeat: "once", kind: "task" },
  { key: "training", name: "Training", credits: 2, taskTitle: "Configure the training module", repeat: "once", kind: "task" },
  { key: "lone-worker", name: "Lone Worker", credits: 2, taskTitle: "Configure Lone Worker", repeat: "once", kind: "task" },
  { key: "contractor-management", name: "Contractor Management", credits: 2, taskTitle: "Configure contractor management", repeat: "once", kind: "task" },
  { key: "sensors", name: "Sensors", credits: 3, taskTitle: "Configure sensors", repeat: "once", kind: "task" },
  { key: "extra-enablement", name: "Additional Enablement Session", credits: 1, taskTitle: "Run an extra enablement session", repeat: "once", kind: "meeting" },
  { key: "uat-support", name: "UAT Support", credits: 2, taskTitle: "Support user acceptance testing", repeat: "once", kind: "task" },
  { key: "process-design", name: "Process Design", credits: 3, taskTitle: "Design the process for {use case}", repeat: "perUseCase", kind: "task" },
];

/** Feature catalogue (R7). Default timing and "ticked by default" are placeholders until the setup form (Monday). */
export const FEATURES: Feature[] = [
  "Assets", "Actions", "AI Assistant", "Analytics", "Contractors", "Documents", "Heads Up",
  "Inspections", "Investigations", "Issues", "Lone Worker", "Sensors", "Schedules", "Training",
].map((name) => ({ name, timing: "before" as const, tickedByDefault: name === "Inspections" || name === "Actions" || name === "Analytics" }));

/** Package allowance per tier (R2). */
export const TIER_ALLOWANCE: Record<Tier, { pillars: number; weeks: number; templates: number; dashboards: number; credits: number }> = {
  Foundation: { pillars: 1, weeks: 8, templates: 3, dashboards: 2, credits: 4 },
  Standard: { pillars: 2, weeks: 12, templates: 5, dashboards: 3, credits: 8 },
  Advanced: { pillars: 3, weeks: 16, templates: 8, dashboards: 4, credits: 12 },
};
