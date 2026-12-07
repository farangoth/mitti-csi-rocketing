import { describe, expect, it } from "vitest";
import { shortUseCaseName } from "./useCaseName";

describe("shortUseCaseName", () => {
  it("keeps a short name", () => expect(shortUseCaseName("Daily safety checks")).toBe("Daily safety checks"));
  it("uses the first line only", () => expect(shortUseCaseName("Site audits\nand a long second line")).toBe("Site audits"));
  it("cuts a long name at a word boundary", () => {
    const r = shortUseCaseName("Replace paper checklists for the daily forklift and vehicle inspections across all sites");
    expect(r.length).toBeLessThanOrEqual(40); expect(r).toBe("Replace paper checklists for the daily");
  });
  it("cuts a name with no spaces at the limit", () => expect(shortUseCaseName("x".repeat(100))).toHaveLength(40));
  it("falls back when empty", () => expect(shortUseCaseName("  ")).toBe("Use case 1"));
});
