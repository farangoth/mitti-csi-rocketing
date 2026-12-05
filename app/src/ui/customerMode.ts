import { useSyncExternalStore } from "react";

/** Customer view is a display mode for one project (2.6, 5.13). It stays on across that project's tabs and turns off when you leave it. */
let on: string | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
export const customerModeFor = (): string | null => on;
export const setCustomerMode = (key: string | null) => { if (on !== key) { on = key; emit(); } };
export function useCustomerMode(): string | null {
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => on);
}
