import { afterEach, describe, expect, it } from "vitest";
import { createStore, memoryPort } from "../engine/store";
import { loadPlatformSettings, parseRag, savePlatformRag, validateRag } from "./platformSettings";
import { DEFAULT_RAG, ragSettings, setRagSettings } from "./rag";

afterEach(() => setRagSettings(DEFAULT_RAG));
describe("platform settings (5.20)", () => {
  it("accepts the defaults and refuses odd values with a sentence", () => {
    expect(validateRag({ ...DEFAULT_RAG })).toEqual([]);
    expect(validateRag({ ...DEFAULT_RAG, redGap: 0 })[0]).toMatch(/Off track gap.*from 1 to 60/);
    expect(validateRag({ ...DEFAULT_RAG, dueSoonWorkdays: 2.5 }).length).toBe(1);
    expect(validateRag({ ...DEFAULT_RAG, overrideDays: "9" as never }).length).toBe(1);
  });
  it("falls back to the defaults for a missing or broken document", () => {
    expect(parseRag(null)).toEqual(DEFAULT_RAG);
    expect(parseRag({ rag: { redGap: -4 } })).toEqual(DEFAULT_RAG);
  });
  it("saves, reloads, and sets the thresholds in use", async () => {
    const store = createStore(memoryPort(), "admin", () => "2027-01-05T09:00:00.000Z");
    await savePlatformRag(store, { dueSoonWorkdays: 5, redGap: 8, redTasksForAmber: 3, overrideDays: 7 }, "admin");
    expect(ragSettings().redGap).toBe(8);
    setRagSettings(DEFAULT_RAG);
    expect((await loadPlatformSettings(store)).dueSoonWorkdays).toBe(5);
    expect(ragSettings().overrideDays).toBe(7);
    await expect(savePlatformRag(store, { ...DEFAULT_RAG, redGap: 999 }, "admin")).rejects.toThrow(/Off track gap/);
  });
});
