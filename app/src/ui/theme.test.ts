import { describe, expect, it } from "vitest";
import { applyTheme, normaliseTheme } from "./theme";

describe("theme", () => {
  it("accepts light and dark and treats anything else as system", () => {
    expect(normaliseTheme("light")).toBe("light"); expect(normaliseTheme("dark")).toBe("dark");
    for (const v of [undefined, null, "", "blue", 3]) expect(normaliseTheme(v)).toBe("system");
  });
  it("sets and removes the attribute", () => {
    const el = document.createElement("div");
    applyTheme("dark", el); expect(el.getAttribute("data-theme")).toBe("dark");
    applyTheme("light", el); expect(el.getAttribute("data-theme")).toBe("light");
    applyTheme("system", el); expect(el.hasAttribute("data-theme")).toBe(false);
  });
});
