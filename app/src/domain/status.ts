import type { ISODate } from "../engine/workdays";
import { parseDate } from "../engine/workdays";

/** Status mapping, 3.6. */
export type ProjectStatus = "Intake" | "Active" | "On hold" | "Closing" | "Closed" | "Cancelled";
const MAP: Record<string, ProjectStatus> = {
  "new": "Intake", "reviewing": "Intake",
  "working": "Active", "plan": "Active", "build": "Active", "testing": "Active", "training": "Active", "deploy": "Active",
  "on-hold": "On hold", "waiting on customer": "On hold",
  "review & sign-off": "Closing", "review &amp; sign-off": "Closing",
  "closed": "Closed", "won't complete": "Cancelled",
};
export interface MappedStatus { status: ProjectStatus; unknown: boolean }
/** Any unknown value is shown as is and flagged for review (3.6). */
export function mapStatus(sf: string): MappedStatus {
  const m = MAP[sf.trim().toLowerCase()];
  return m ? { status: m, unknown: false } : { status: "Active", unknown: true };
}
export const isOpen = (s: ProjectStatus) => s === "Intake" || s === "Active" || s === "On hold" || s === "Closing";

export interface Flags { mismatch: boolean; stale: boolean; unknownStatus: boolean }
/**
 * Mismatch: the platform status differs from the mapped Salesforce status.
 * Stale (P6, FB-1028): Salesforce still shows an open status and the go-live target is in the past.
 */
export function statusFlags(platform: ProjectStatus, sfStatus: string, goLiveTarget: ISODate | null, today: ISODate): Flags {
  const sf = mapStatus(sfStatus);
  return {
    mismatch: !sf.unknown && sf.status !== platform,
    stale: !sf.unknown && isOpen(sf.status) && goLiveTarget !== null && parseDate(goLiveTarget) < parseDate(today),
    unknownStatus: sf.unknown,
  };
}
