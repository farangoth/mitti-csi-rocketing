import { describe, expect, it } from "vitest";
import { asText, safeHttpsUrl } from "./untrusted";

describe("untrusted data helpers", () => {
  it("never returns markup-bearing objects", () => {
    expect(typeof asText({ a: "<img onerror=x>" })).toBe("string");
    expect(asText(null)).toBe("");
  });
  it("allows only https links", () => {
    expect(safeHttpsUrl("https://mitti.com")).toBe("https://mitti.com");
    expect(safeHttpsUrl("http://mitti.com")).toBeNull();
    expect(safeHttpsUrl("javascript:alert(1)")).toBeNull();
  });
});
