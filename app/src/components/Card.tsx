import type { ReactNode } from "react";
import type { AsyncState } from "../lib/useAsync";

const LABEL = { loading: "Loading", absent: "Not available", error: "Error", ok: "Connected" } as const;
const TONE = { loading: "idle", absent: "warn", error: "err", ok: "ok" } as const;

/** One card per capability. A failure here never breaks the others (rule 8). Status is a label, never colour alone. */
export function Card<T>(props: {
  title: string;
  state: AsyncState<T>;
  absentText: string;
  children: (value: T) => ReactNode;
  action?: ReactNode;
}) {
  const { state } = props;
  return (
    <section className="card" aria-busy={state.status === "loading"}>
      <h2>{props.title} <span className={`badge ${TONE[state.status]}`}>{LABEL[state.status]}</span></h2>
      {state.status === "loading" && <p className="muted">Loading. This stops after 10 seconds.</p>}
      {state.status === "absent" && <p>{props.absentText}</p>}
      {state.status === "error" && <p>{state.message} Try again, or check the connector in your Claude settings.</p>}
      {state.status === "ok" && props.children(state.value)}
      {props.action}
    </section>
  );
}
