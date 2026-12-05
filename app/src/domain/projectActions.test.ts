import { describe, expect, it } from "vitest";
import { createStore, memoryPort } from "../engine/store";
import { loadActivity, setProjectOwner, setProjectStatus } from "./projectActions";

async function seed() {
  const store = createStore(memoryPort(), "u1", () => "2027-01-05T09:00:00.000Z");
  await store.put("projects/AC-1", { key: "AC-1", sfId: "x", account: "A", ownerId: "o1", ownerName: "Old Owner", status: "Active", summary: {} } as never, { log: false });
  return store;
}
describe("project status and owner (2.2)", () => {
  it("changes the status, keeps the rest, and logs it in words", async () => {
    const store = await seed();
    await setProjectStatus(store, "AC-1", "On hold", "Customer asked for a pause.");
    expect(await store.get("projects/AC-1")).toMatchObject({ status: "On hold", account: "A", ownerName: "Old Owner" });
    const a = await loadActivity(store, "AC-1", new Map([["u1", "Clem"]]));
    expect(a[0]).toMatchObject({ by: "Clem", text: "Status changed from Active to On hold. Note: Customer asked for a pause." });
  });
  it("rejects a status that is not a choice", async () => { await expect(setProjectStatus(await seed(), "AC-1", "Deleted" as never, "")).rejects.toThrow(/not one of the choices/); });
  it("changes the owner and logs the names", async () => {
    const store = await seed();
    await setProjectOwner(store, "AC-1", { sfId: "o2", name: "New Owner" });
    expect(await store.get("projects/AC-1")).toMatchObject({ ownerId: "o2", ownerName: "New Owner" });
    expect((await loadActivity(store, "AC-1", new Map()))[0]!.text).toBe("Owner changed from Old Owner to New Owner");
    await expect(setProjectOwner(store, "AC-1", { sfId: "", name: "" })).rejects.toThrow(/Pick a person/);
  });
  it("says A teammate for an unknown person", async () => {
    const store = await seed(); await setProjectStatus(store, "AC-1", "Closing", "");
    expect((await loadActivity(store, "AC-1", new Map()))[0]!.by).toBe("A teammate");
  });
});
