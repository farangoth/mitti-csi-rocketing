/** Roles and permissions, 2.2 and 2.5. */
export type Role = "COM" | "CSE" | "CDA" | "Manager" | "Internal viewer";
export const ROLES: Role[] = ["COM", "CSE", "CDA", "Manager", "Internal viewer"];

const decode = (t: string) => t.replace(/&amp;/gi, "&");
export interface Detected { role: Role; pendingConfirmation: boolean; matched: boolean }
/** Role from the Salesforce job title, never the Salesforce role name (2.5). */
export function detectRole(title: string | null | undefined): Detected {
  const t = decode(title ?? "").toLowerCase();
  if (/customer onboarding manager/.test(t)) return { role: "COM", pendingConfirmation: false, matched: true };
  if (/customer success engineer/.test(t)) return { role: "CSE", pendingConfirmation: false, matched: true };
  if (/content design|learning experience designer/.test(t)) return { role: "CDA", pendingConfirmation: false, matched: true };
  if (/(manager|director).*customer solutions (&|and) implementation/.test(t)) return { role: "Manager", pendingConfirmation: true, matched: true };
  return { role: "Internal viewer", pendingConfirmation: false, matched: false };
}

export interface EffectiveRole { role: Role; pendingConfirmation: boolean; source: "admin" | "profile" | "detected" }
/**
 * The admin's confirmed role (roles/{id}) wins, then the person's own saved role, then detection.
 * A suggested Manager works as a COM until the admin confirms (2.5).
 */
export function effectiveRole(p: { adminRole?: Role | null; profileRole?: Role | null; detected: Detected }): EffectiveRole {
  if (p.adminRole) return { role: p.adminRole, pendingConfirmation: false, source: "admin" };
  const r = p.profileRole ?? p.detected.role;
  const source = p.profileRole ? "profile" : "detected";
  if (r === "Manager") return { role: "COM", pendingConfirmation: true, source };
  return { role: r, pendingConfirmation: false, source };
}

export type Action =
  | "seeAllProjects" | "startProject" | "createManualProject" | "editSetup" | "changeOwner" | "closeProject" | "archiveProject" | "deleteProject"
  | "editPlan" | "manageRoles" | "seeTeam";
/** The 2.2 table. "own" means the person owns the project or is a member. Nobody can delete (rule 1). */
export function can(role: Role, action: Action, ctx: { own?: boolean; admin?: boolean } = {}): boolean {
  if (action === "deleteProject") return false;
  const admin = ctx.admin === true;
  const doer = role === "COM" || role === "CSE" || role === "CDA";
  switch (action) {
    case "seeAllProjects": return true;
    case "startProject": return doer || role === "Manager" || admin;
    case "createManualProject": return role === "Manager" || admin;
    case "editSetup": case "closeProject": case "editPlan": return role === "Manager" || admin || (doer && ctx.own === true);
    case "changeOwner": case "archiveProject": return role === "Manager" || admin;
    case "manageRoles": return admin;
    case "seeTeam": return role === "Manager" || admin;
  }
}
