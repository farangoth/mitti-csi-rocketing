import { describe, expect, it } from "vitest";
import { sfRequest } from "./fixtures";
import { checkId, contactsQuery, mapRollout, mapSfRag, mapTier, myRequestsQuery, normaliseKey, parseFeatures, requestDetailQuery, stripEmoji, toDraft, toRequestRow } from "./salesforce";

describe("Salesforce mapping (3.4)", () => {
  it("normalises the request number: Salesforce writes a space", () => {
    expect(normaliseKey("AC -17470")).toBe("AC-17470");
    expect(normaliseKey("AC-17470")).toBe("AC-17470");
    expect(() => normaliseKey("Request 5")).toThrow(/AC Request number/);
  });
  it("strips emoji from RAG and maps the words (7.12, 3.7)", () => {
    expect(stripEmoji("🟢 On Track")).toBe("On Track");
    expect(mapSfRag("🟢 On Track")).toBe("Green");
    expect(mapSfRag("🟠 At Risk")).toBe("Amber");
    expect(mapSfRag("🔴 Blocked")).toBe("Red");
    expect(mapSfRag(null)).toBeNull();
    expect(mapSfRag("Something else")).toBeNull();
  });
  it("maps rollout and treats a missing value as normal", () => {
    expect(mapRollout("Full Roll Out")).toMatchObject({ value: "single", source: "SF" });
    expect(mapRollout("Phased Roll Out")).toMatchObject({ value: "staggeredUseCase", source: "SF" });
    expect(mapRollout(null)).toEqual({ value: null, source: "Missing" });
  });
  it("tier: only Foundation, Standard, Advanced are planned. Empty is the usual case (3.1, D20, D22)", () => {
    expect(mapTier("Standard").tier).toEqual({ value: "Standard", source: "SF" });
    expect(mapTier(null).tier).toEqual({ value: null, source: "Missing" });
    expect(mapTier("Scaled").notPlanned).toMatch(/not planned/);
  });
  it("finds catalogue features in free text", () => {
    expect(parseFeatures("Inspections, actions and analytics")).toEqual(["Actions", "Analytics", "Inspections"]);
    expect(parseFeatures(null)).toEqual([]);
  });
  it("builds a list row", () => {
    expect(toRequestRow(sfRequest())).toMatchObject({ key: "AC-90001", account: "Example Foods", type: "Onboarding", sfRag: "Green", startDate: "2026-11-25", goLiveTarget: "2027-02-01" });
  });
  it("builds a draft with badges: values from Salesforce are SF, gaps are Missing", () => {
    const d = toDraft(sfRequest(), "2026-12-07");
    expect(d.key).toBe("AC-90001");
    expect(d.tier).toEqual({ value: null, source: "Missing" });
    expect(d.startDate).toEqual({ value: "2026-11-25", source: "SF" });
    expect(d.goLiveTarget).toEqual({ value: "2027-02-01", source: "SF" });
    expect(d.handoverTarget.source).toBe("Missing");
    expect(d.handoverTarget.value).toBe("2027-02-15"); // go-live plus 10 working days
    expect(d.regionL2.value).toBe("UKIMEA");
    expect(d.features).toEqual(["Actions", "Analytics", "Inspections"]);
    expect(d.context.arr).toEqual({ team: 12000, account: 50000 });
    expect(d.contactIds).toEqual(["003000000000001AAA"]);
  });
  it("suggests the go-live target from the tier duration when Salesforce has none", () => {
    const d = toDraft(sfRequest({ Target_Launch_Date__c: null, Preferred_Completion_Date__c: null }), "2026-12-07");
    expect(d.goLiveTarget.source).toBe("Missing");
    expect(d.goLiveTarget.note).toMatch(/Suggested/);
    const p = toDraft(sfRequest({ Target_Launch_Date__c: null, Preferred_Completion_Date__c: "2027-03-01" }), "2026-12-07");
    expect(p.goLiveTarget).toEqual({ value: "2027-03-01", source: "SF" });
  });
  it("survives an almost empty record", () => {
    const d = toDraft({ Id: "a1B000000000002AAA", Name: "AC -1" }, "2026-12-07");
    expect(d.account).toBe("");
    expect(d.startDate.source).toBe("Missing");
    expect(d.rollout.source).toBe("Missing");
    expect(d.extras).toEqual([]);
  });
  it("falls back for region: opportunity, then team, then the request", () => {
    expect(toDraft(sfRequest({ Opportunity__r: { Region_Level_2__c: null }, Team__r: { DA_Level_2_Region__c: "ANZ" } }), "2026-12-07").regionL2.value).toBe("ANZ");
    expect(toDraft(sfRequest({ Opportunity__r: {}, Team__r: {}, Created_by_L2_Region__c: "NA" }), "2026-12-07").regionL2.value).toBe("NA");
  });
  it("reads extra requests from Salesforce flags", () => {
    expect(toDraft(sfRequest({ SSO__c: true, Content_Design_Required__c: "Yes", Integration_Request__c: "No" }), "2026-12-07").extras).toEqual(["Content Design", "SSO"]);
  });
});

describe("queries", () => {
  it("only accept Salesforce ids, so nothing else can reach a query", () => {
    expect(() => checkId("x' OR Name != '")).toThrow();
    expect(() => myRequestsQuery("005'; DROP")).toThrow();
    expect(() => requestDetailQuery("abc")).toThrow();
    expect(() => contactsQuery([])).toThrow();
  });
  it("name fields, filter by owner, and set a limit (4.3)", () => {
    const q = myRequestsQuery("005000000000001AAA");
    expect(q).toMatch(/WHERE OwnerId = '005000000000001AAA'/);
    expect(q).toMatch(/LIMIT 200$/);
    expect(q).toContain("Won\\'t Complete");
    expect(q).not.toMatch(/\*/);
    expect(requestDetailQuery("a1B000000000001AAA")).toMatch(/LIMIT 1$/);
    expect(contactsQuery(["003000000000001AAA", "003000000000001AAA"]).match(/003000000000001AAA/g)).toHaveLength(1);
  });
});
