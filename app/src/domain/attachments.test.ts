import { describe, expect, it } from "vitest";
import { checkLink } from "./attachments";
describe("attachment links", () => {
  it("accepts https and defaults the label to the host", () => { expect(checkLink("https://docs.example.com/a?b=1", "")).toMatchObject({ ok: true, label: "docs.example.com" }); });
  it("rejects other schemes, passwords, empty, and bad links, with a reason", () => {
    for (const u of ["http://a.com", "javascript:alert(1)", "https://user:pw@a.com", "", "https://", "data:text/html,x", "ftp://a.com"]) { const r = checkLink(u, ""); expect(r.ok).toBe(false); }
    expect((checkLink("javascript:alert(1)", "") as { error: string }).error).toMatch(/https/);
  });
  it("trims long labels", () => { expect((checkLink("https://a.com", "x".repeat(300)) as { label: string }).label).toHaveLength(100); });
});
