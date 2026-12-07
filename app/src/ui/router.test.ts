import { describe, expect, it } from "vitest";
import { hrefFor, parseHash } from "./router";

describe("routes", () => {
  it("round-trips", () => {
    for (const r of [{ name: "home" }, { name: "projects" }, { name: "start", sfId: "a1B000000000001AAA" }, { name: "project", key: "AC-17470", tab: "overview" }, { name: "project", key: "AC-17470", tab: "plan" }, { name: "project", key: "AC-17470", tab: "people" }, { name: "project", key: "AC-17470", tab: "activity" }, { name: "project", key: "AC-17470", tab: "settings" }, { name: "template", id: "onboarding" }] as const) expect(parseHash(hrefFor(r))).toEqual(r);
  });
  it("sends anything unknown or unsafe home", () => {
    expect(parseHash("#start-../../x")).toEqual({ name: "home" });
    expect(parseHash("#project-AC-1;drop")).toEqual({ name: "home" });
    expect(parseHash("")).toEqual({ name: "home" });
  });
  it("only produces hashes the artifact allows (letters, digits, hyphens)", () => {
    expect(hrefFor({ name: "project", key: "AC-17470", tab: "overview" })).toMatch(/^#[A-Za-z0-9-]+$/);
  });
});
