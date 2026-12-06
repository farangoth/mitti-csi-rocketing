import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { use, type McpCap } from "../lib/claude";
import { claudePort, createStore, type Doc, type Store } from "../engine/store";
import { loadPlatformSettings } from "../domain/platformSettings";
import { todayIn, type ISODate } from "../engine/workdays";
import { rememberViewer } from "../domain/timeExport";
import { detectRole, effectiveRole, ROLES, type Detected, type EffectiveRole, type Role } from "../domain/roles";
import { getSfUser, type SfUser } from "../domain/sfClient";

/** The viewer, their role, and the connections the page has (rule 8: each one is optional). */
export interface Session {
  loading: boolean;
  userId: string | null; name: string; email: string;
  store: Store | null; mcp: McpCap | null;
  sf: SfUser | null; sfError: string; dbError: string;
  detected: Detected; role: EffectiveRole; isAdmin: boolean; tz: string; today: ISODate;
  firstVisitDone: boolean; savedFilters: unknown[]; profileMode: string; profileTheme: string;
  version: number; loadedAt: number;
  refresh(): void;
  saveProfile(patch: Doc): Promise<void>;
}
const timeLimit = <T,>(p: Promise<T>, ms = 10_000): Promise<T> => Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error("This took longer than 10 seconds.")), ms))]);

const Ctx = createContext<Session | null>(null);
export const useSession = (): Session => { const s = useContext(Ctx); if (!s) throw new Error("Session is not ready."); return s; };

export function SessionProvider({ children }: { children: ReactNode }) {
  const tz = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/London", []);
  const [s, setS] = useState<Omit<Session, "refresh" | "saveProfile">>({
    loading: true, userId: null, name: "", email: "", store: null, mcp: null, sf: null, sfError: "", dbError: "", detected: detectRole(null),
    role: effectiveRole({ detected: detectRole(null) }), isAdmin: false, tz, today: todayIn(tz), firstVisitDone: true, savedFilters: [], profileMode: "", profileTheme: "", version: 0, loadedAt: Date.now(),
  });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let live = true;
    (async () => {
      const [userCap, db, mcp] = await Promise.all([use("user"), use("db"), use("mcp")]);
      let userId: string | null = null, name = "", email = "", isAdmin = false;
      if (userCap) {
        try { userId = await timeLimit(userCap.id()); const me = await userCap.me?.(); name = me?.name ?? ""; email = me?.email ?? ""; isAdmin = (await userCap.isOwner?.()) ?? false; } catch { /* the viewer stays anonymous */ }
      }
      const store = db && userId ? createStore(claudePort(db), userId) : null;
      let sf: SfUser | null = null, sfError = "";
      if (mcp) { try { sf = await timeLimit(getSfUser(mcp), 15_000); } catch (e) { sfError = e instanceof Error ? e.message : String(e); } }
      else sfError = "Connectors are not available to this page. Salesforce features are off.";
      let dbError = "", profile: Doc | null = null, adminRole: Role | null = null;
      if (store && userId) {
        try {
          profile = await timeLimit(store.get(`data/users/${userId}/profile`));
          const a = await timeLimit(store.get(`roles/${userId}`));
          adminRole = a && ROLES.includes(a.role as Role) && a.active !== false ? (a.role as Role) : null;
        } catch (e) { dbError = `The database did not answer: ${e instanceof Error ? e.message : String(e)} Reload the page to try again.`; }
      } else dbError = "The database is not available to this page. Open the published artifact while signed in.";
      if (store) await timeLimit(loadPlatformSettings(store)).catch(() => undefined); // thresholds fall back to the defaults (rule 8)
      if (store && userId && (name || sf?.name)) void rememberViewer(store, userId, name || sf?.name || "", sf?.id ?? "").catch(() => undefined);
      const detected = detectRole(sf?.title);
      const profileRole = profile && ROLES.includes(profile.role as Role) ? (profile.role as Role) : null;
      const userTz = typeof profile?.timezone === "string" ? profile.timezone : tz;
      if (!live) return;
      setS((p) => ({ ...p, loading: false, userId, name: name || sf?.name || "", email, store, mcp, sf, sfError, dbError, detected, role: effectiveRole({ detected, profileRole, adminRole }), isAdmin, tz: userTz, today: todayIn(userTz), profileTheme: typeof profile?.theme === "string" ? profile.theme : "", firstVisitDone: profile?.firstVisitDone === true, profileMode: typeof profile?.timesheetMode === "string" ? profile.timesheetMode : "", savedFilters: Array.isArray(profile?.savedFilters) ? (profile.savedFilters as unknown[]) : [], loadedAt: Date.now() }));
    })();
    return () => { live = false; };
  }, [tick]);

  const refresh = useCallback(() => { setS((p) => ({ ...p, version: p.version + 1 })); setTick((n) => n + 1); }, []);
  const saveProfile = useCallback(async (patch: Doc) => {
    if (!s.store || !s.userId) throw new Error("The database is not available, so this could not be saved.");
    const old = (await s.store.get(`data/users/${s.userId}/profile`)) ?? {};
    await s.store.put(`data/users/${s.userId}/profile`, { ...old, ...patch });
    setTick((n) => n + 1);
  }, [s.store, s.userId]);

  return <Ctx.Provider value={{ ...s, refresh, saveProfile }}>{children}</Ctx.Provider>;
}
