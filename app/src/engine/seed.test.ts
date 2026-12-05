import { describe, expect, it } from "vitest";
import { ONBOARDING_TEMPLATE } from "./seed/onboarding";
import { ADD_ONS, FEATURES, TIER_ALLOWANCE } from "./seed/catalogues";
import { generatePlan } from "./generator";
import { referenceSetup } from "./fixtures";
import { TIERS, type Tier } from "./types";

// R3 totals of COM hours per tier. Doc 12.7: splitting tasks must not change them.
const R3_TOTAL: Record<Tier, number> = { Foundation: 32, Standard: 49, Advanced: 85 };

describe("seed template audit against R3 and doc 12", () => {
  for (const tier of TIERS) {
    it(`${tier}: generated hours for the reference setup equal R3 (${R3_TOTAL[tier]})`, () => {
      const plan = generatePlan(ONBOARDING_TEMPLATE, referenceSetup(tier));
      expect(plan.totals.effortHours).toBeCloseTo(R3_TOTAL[tier], 6);
    });
  }
  it("template keys are unique and every predecessor exists", () => {
    const keys = new Set(ONBOARDING_TEMPLATE.rows.map((r) => r.key));
    expect(keys.size).toBe(ONBOARDING_TEMPLATE.rows.length);
    for (const r of ONBOARDING_TEMPLATE.rows) for (const p of r.predecessors) expect(keys.has(p.split(":")[0]!)).toBe(true);
  });
  it("task names follow the naming rules (D38)", () => {
    for (const r of ONBOARDING_TEMPLATE.rows) {
      expect(r.title, r.key).not.toMatch(/[&/]/); // 12.2 rule 5
      expect(r.title, r.key).not.toMatch(/[\u2013\u2014]/); // no en or em dashes anywhere
    }
    const verbFirst = ONBOARDING_TEMPLATE.rows.filter((r) => r.kind !== "milestone");
    for (const r of verbFirst) expect(r.title[0], r.key).toMatch(/[A-Z]/);
  });
  it("milestones are states, not actions, and have no hours", () => {
    for (const r of ONBOARDING_TEMPLATE.rows.filter((x) => x.kind === "milestone")) expect(r.effort).toBeUndefined();
  });
  it("catalogues match R2 and R7", () => {
    expect(ADD_ONS).toHaveLength(11);
    expect(ADD_ONS.find((a) => a.key === "sensors")!.credits).toBe(3);
    expect(FEATURES).toHaveLength(14);
    expect(TIER_ALLOWANCE.Standard).toMatchObject({ weeks: 12, templates: 5, dashboards: 3, credits: 8 });
  });
});
