import { describe, expect, it } from "vitest";
import { dropId, lanesOf, statusOfDrop } from "./swimlanes";
import type { PlanTask } from "../engine/types";
const t = (key: string, o: Partial<PlanTask>) => ({ key, phase: 2, group: "G", owner: "COM", status: "Ready", ...o } as PlanTask);
const tasks = [t("a", { owner: "CSE", phase: 3 }), t("b", { owner: "", phase: 1 }), t("c", { owner: "COM", phase: 2, group: "" })];
describe("swimlanes", () => {
  it("one lane for none", () => { expect(lanesOf(tasks, "none")).toHaveLength(1); });
  it("owner lanes put missing owners last", () => { expect(lanesOf(tasks, "owner").map((l) => l.label)).toEqual(["COM", "CSE", "No owner"]); });
  it("phase lanes follow phase order, named", () => { expect(lanesOf(tasks, "phase").map((l) => l.label)).toEqual(["Initiate", "Design", "Build"]); });
  it("group lanes put missing groups last and keep every task once", () => {
    const l = lanesOf(tasks, "group"); expect(l.map((x) => x.label)).toEqual(["G", "No group"]); expect(l.flatMap((x) => x.tasks)).toHaveLength(3);
  });
  it("drop ids carry the status", () => { expect(statusOfDrop(dropId("No owner", "In progress"))).toBe("In progress"); });
});
