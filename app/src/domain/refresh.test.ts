import { describe, expect, it } from "vitest";
import { createStore, memoryPort } from "../engine/store";
import { dataAge, refreshSummary } from "./refresh";
import { searchProjects } from "./search";
import type { ProjectRow } from "./filters";

describe("data age", () => {
  const now = Date.parse("2027-01-05T12:00:00Z");
  it("says it in words", () => {
    expect(dataAge(undefined, now)).toBe("Salesforce data was not read yet.");
    expect(dataAge("2027-01-05T11:59:40Z", now)).toBe("Salesforce data was read just now.");
    expect(dataAge("2027-01-05T11:30:00Z", now)).toBe("Salesforce data was read 30 minutes ago.");
    expect(dataAge("2027-01-05T09:00:00Z", now)).toBe("Salesforce data was read 3 hours ago.");
    expect(dataAge("2027-01-01T12:00:00Z", now)).toBe("Salesforce data was read 4 days ago.");
  });
});
describe("refreshSummary", () => {
  it("does nothing for a project with no tasks", async () => {
    const store = createStore(memoryPort(), "u1", () => "2027-01-05T09:00:00.000Z");
    await store.put("projects/AC-1", { key: "AC-1", sfId: "x", summary: {} } as never, { log: false });
    expect(await refreshSummary(store, "AC-1", "2027-01-05")).toBe(false);
    expect(await refreshSummary(store, "AC-404", "2027-01-05")).toBe(false);
  });
});
const row = (o: Partial<ProjectRow>): ProjectRow => ({ key: "AC-1", account: "Acme", ownerName: "Sam Lee", region: "UK", type: "", tier: "", ownerId: "", phase: "", status: "Active", sfStatus: "", rag: "", goLiveForecast: "", goLiveTarget: "", goLiveGap: 0, handoverForecast: "", handoverTarget: "", handoverGap: 0, daysToGoLive: 0, completion: 0, flags: [], sfId: "", ...o });
describe("searchProjects", () => {
  const rows = [row({ key: "AC-1", account: "Acme Foods" }), row({ key: "AC-2", account: "Beta Build", ownerName: "Acme Liaison" }), row({ key: "AC-3", account: "Acme Old", archived: true })];
  it("matches key, account, and owner, best first", () => {
    expect(searchProjects(rows, "acme").map((r) => r.key)).toEqual(["AC-1", "AC-3", "AC-2"]);
    expect(searchProjects(rows, "ac-2").map((r) => r.key)).toEqual(["AC-2"]);
  });
  it("needs every word, and returns nothing for an empty query", () => {
    expect(searchProjects(rows, "acme foods").map((r) => r.key)).toEqual(["AC-1"]);
    expect(searchProjects(rows, "   ")).toEqual([]);
  });
});
