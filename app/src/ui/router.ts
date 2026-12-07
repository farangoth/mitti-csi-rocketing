import { useEffect, useState } from "react";

/**
 * Hash routes: only plain #name with ASCII letters, digits, and hyphens (artifact rule).
 *   #home  #projects  #welcome  #start-{salesforceId}  #project-{AC-17470}  #checks  #engine  #gantt
 */
export type Route =
  | { name: "home" } | { name: "projects" } | { name: "welcome" } | { name: "checks" } | { name: "engine" } | { name: "gantt" } | { name: "timesheet" } | { name: "team" } | { name: "reports" } | { name: "templates" } | { name: "mytasks" } | { name: "template"; id: string }
  | { name: "start"; sfId: string } | { name: "project"; key: string; tab: ProjectTab };
export type ProjectTab = "overview" | "plan" | "gantt" | "raid" | "raci" | "people" | "time" | "activity" | "settings";
export const PROJECT_TABS: [ProjectTab, string][] = [["overview", "Overview"], ["plan", "Plan"], ["gantt", "Gantt"], ["raid", "RAID"], ["raci", "RACI"], ["people", "People"], ["time", "Time"], ["activity", "Activity"], ["settings", "Settings"]];

export function parseHash(hash: string): Route {
  const h = hash.replace(/^#/, "");
  let m = /^start-([A-Za-z0-9]{15,18})$/.exec(h);
  if (m) return { name: "start", sfId: m[1]! };
  m = /^(project|plan|gantt|raid|raci|people|time|activity|settings)-(AC-\d+)$/i.exec(h);
  if (m) return { name: "project", key: m[2]!.toUpperCase(), tab: m[1]!.toLowerCase() === "project" ? "overview" : (m[1]!.toLowerCase() as ProjectTab) };
  if (h === "projects" || h === "welcome" || h === "checks" || h === "engine" || h === "gantt" || h === "timesheet" || h === "team" || h === "reports" || h === "templates") return { name: h };
  m = /^template-([a-z0-9-]+)$/.exec(h);
  if (m) return { name: "template", id: m[1]! };
  if (h === "my-tasks") return { name: "mytasks" };
  return { name: "home" };
}
export const hrefFor = (r: Route): string =>
  r.name === "start" ? `#start-${r.sfId}` : r.name === "project" ? `#${r.tab === "overview" ? "project" : r.tab}-${r.key}` : r.name === "mytasks" ? "#my-tasks" : r.name === "template" ? `#template-${r.id}` : `#${r.name}`;
export const go = (r: Route) => { window.location.hash = hrefFor(r); };

export function useRoute(): Route {
  const [r, setR] = useState<Route>(() => parseHash(window.location.hash));
  useEffect(() => {
    const on = () => { setR(parseHash(window.location.hash)); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return r;
}
