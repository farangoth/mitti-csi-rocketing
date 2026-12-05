import { useEffect, useState } from "react";

/**
 * Hash routes: only plain #name with ASCII letters, digits, and hyphens (artifact rule).
 *   #home  #projects  #welcome  #start-{salesforceId}  #project-{AC-17470}  #checks  #engine  #gantt
 */
export type Route =
  | { name: "home" } | { name: "projects" } | { name: "welcome" } | { name: "checks" } | { name: "engine" } | { name: "gantt" }
  | { name: "start"; sfId: string } | { name: "project"; key: string };

export function parseHash(hash: string): Route {
  const h = hash.replace(/^#/, "");
  let m = /^start-([A-Za-z0-9]{15,18})$/.exec(h);
  if (m) return { name: "start", sfId: m[1]! };
  m = /^project-(AC-\d+)$/i.exec(h);
  if (m) return { name: "project", key: m[1]!.toUpperCase() };
  if (h === "projects" || h === "welcome" || h === "checks" || h === "engine" || h === "gantt") return { name: h };
  return { name: "home" };
}
export const hrefFor = (r: Route): string =>
  r.name === "start" ? `#start-${r.sfId}` : r.name === "project" ? `#project-${r.key}` : `#${r.name}`;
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
