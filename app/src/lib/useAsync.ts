import { useCallback, useEffect, useRef, useState } from "react";

export type AsyncState<T> =
  | { status: "loading" }
  | { status: "absent" }                  // capability returned null
  | { status: "error"; message: string }
  | { status: "ok"; value: T };

/** Runs fn once on mount with a 10 s timeout (8.3, runtime rules). Re-run with reload(). */
export function useAsync<T>(fn: () => Promise<T | "absent">): [AsyncState<T>, () => void] {
  const [state, setState] = useState<AsyncState<T>>({ status: "loading" });
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    setState({ status: "loading" });
    const timer = setTimeout(() => {
      if (live) setState({ status: "error", message: "This took longer than 10 seconds." });
    }, 10_000);
    fnRef.current().then(
      (v) => { clearTimeout(timer); if (live) setState(v === "absent" ? { status: "absent" } : { status: "ok", value: v }); },
      (e: unknown) => { clearTimeout(timer); if (live) setState({ status: "error", message: e instanceof Error ? e.message : String(e) }); },
    );
    return () => { live = false; clearTimeout(timer); };
  }, [n]);
  return [state, useCallback(() => setN((x) => x + 1), [])];
}
