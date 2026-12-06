import { App as Dev } from "../../App";

/** The day-one and Sunday pages (Hello, Engine, Gantt spike), kept as build checks. */
export function Checks({ route }: { route: "checks" | "engine" | "gantt" }) {
  return <><h1>Build checks</h1><p className="muted">Technical pages used while building. They are not part of the product. Selected: {route}.</p><Dev /></>;
}
