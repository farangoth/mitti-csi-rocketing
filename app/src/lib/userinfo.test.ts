import { describe, expect, it } from "vitest";
import { parseUserInfo } from "../App";

const sample = { identity: { displayName: "Test User", title: "Customer Onboarding Manager" }, manager: { identity: { displayName: "Other", title: "Manager" } } };

describe("parseUserInfo", () => {
  it("reads identity from an object", () => expect(parseUserInfo(sample)).toEqual({ name: "Test User", title: "Customer Onboarding Manager" }));
  it("reads a JSON string", () => expect(parseUserInfo(JSON.stringify(sample)).name).toBe("Test User"));
  it("reads MCP content blocks", () => expect(parseUserInfo({ content: [{ type: "text", text: JSON.stringify(sample) }] }).title).toBe("Customer Onboarding Manager"));
  it("returns empty strings when absent", () => expect(parseUserInfo(null)).toEqual({ name: "", title: "" }));
});
