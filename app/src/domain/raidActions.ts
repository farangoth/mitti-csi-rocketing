import type { Store } from "../engine/store";
import { listLive } from "../engine/store";
import type { PlanTask } from "../engine/types";
import { nextRaidKey } from "./advisorApply";

/** One click from a blocked task to a RAID issue linked to it (demo step 5). Never creates a second issue for the same task. */
export async function raiseIssue(store: Store, projectKey: string, t: PlanTask): Promise<{ key: string; created: boolean }> {
  const items = (await listLive(store, `projects/${projectKey}/raid`)).map((d) => d.data as { key?: string; type?: string; status?: string; linkedTasks?: string[] });
  const open = items.find((i) => i.type === "Issue" && i.status !== "Closed" && (i.linkedTasks ?? []).includes(t.key));
  if (open?.key) return { key: open.key, created: false };
  const key = nextRaidKey((await store.list(`projects/${projectKey}/raid`)).map((d) => d.id), "Issue"); // archived items count too
  await store.put(`projects/${projectKey}/raid/${key}`, { key, type: "Issue", title: `Blocked: ${t.title}`.slice(0, 200), owner: "", due: "", status: "Open", internal: true, mitigation: t.reason ?? "", linkedTasks: [t.key] });
  return { key, created: true };
}
