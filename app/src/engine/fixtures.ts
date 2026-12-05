import type { Setup, Tier, UseCase } from "./types";

/** Invented data only (D13). No real accounts or AC numbers. */
export const REFERENCE_FEATURES: Record<Tier, string[]> = {
  Foundation: ["Inspections"],
  Standard: ["Inspections", "Actions"],
  Advanced: ["Inspections", "Actions", "Issues"],
};

export function uc(id: string, name: string, features: string[] = [], timing: "before" | "after" = "before"): UseCase {
  return { id, name, features: Object.fromEntries(features.map((f) => [f, timing])) };
}

export function referenceSetup(tier: Tier, over: Partial<Setup> = {}): Setup {
  return {
    projectKey: "AC-TEST-1", tier, startDate: "2027-01-04", goLiveTarget: "2027-04-30", handoverTarget: "2027-05-14",
    useCases: [uc("uc1", "Food safety", ["Analytics", ...REFERENCE_FEATURES[tier]])],
    rollout: "single", extras: [], addOns: [], ...over,
  };
}
