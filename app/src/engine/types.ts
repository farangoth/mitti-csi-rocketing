import type { ISODate } from "./workdays";

export type Tier = "Foundation" | "Standard" | "Advanced";
export const TIERS: Tier[] = ["Foundation", "Standard", "Advanced"];
export type Team = "COM" | "CSE" | "CDA" | "Customer" | "AE" | "CSM" | "Partner" | "";
export type Phase = 1 | 2 | 3 | 4 | 5; // 0 Diagnose is read-only context (3.2)
export type RowKind = "task" | "meeting" | "milestone";
export type Rollout = "single" | "staggeredUseCase" | "staggeredCountry";
export type FeatureTiming = "before" | "after" | "none";
export type TaskStatus = "Not started" | "Ready" | "In progress" | "Blocked" | "Done" | "Cancelled";

export type Repeat =
  | "once"
  | "perUseCase"
  | "firstUseCase"
  | "lastUseCase"
  | "perFeature" // see featureScope
  | "weekly"; // one per week of the tier duration, from kickoff

export interface PerTier<T> { Foundation?: T; Standard?: T; Advanced?: T }

/** A template row (3.2). Predecessors are template keys; "key:first" and "key:last" pick one use case. */
export interface TemplateRow {
  key: string;
  phase: Phase;
  group: string;
  title: string; // placeholders: {use case}, {feature}, {wave} (12.2 rule 8)
  kind: RowKind;
  owner: Team;
  effort?: PerTier<number>; // hours of Mitti work per tier. Empty for customer-owned rows.
  duration?: PerTier<number>; // working days. If empty: effort / 8 rounded up, minimum 1 (D26).
  predecessors: string[];
  repeat: Repeat;
  /** perFeature only. "project": once per project, in the first use case that has it. "useCase": per use case that has it (D37). */
  featureScope?: "project" | "useCase";
  features?: string[]; // perFeature: only these features
  excludeFeatures?: string[]; // perFeature: all features except these
  tiers?: Tier[]; // row exists only for these tiers
  rollouts?: Rollout[]; // condition
  extras?: string[]; // condition: any of these extra requests in scope
  laterWaveEffortPct?: number; // staggered rollouts only (P8b)
  waveGate?: boolean; // staggered: waits for the previous wave's design sign-off
  waveChain?: boolean; // staggered: waits for the previous wave's instance of this same row (waves go live in turn)
  internal?: boolean;
  /** R3 activity this row's hours come from, for the audit in seed tests. */
  r3?: string;
}

export interface Template {
  id: string;
  offering: "Onboarding";
  tiers: Tier[];
  version: number;
  status: "draft" | "published";
  rows: TemplateRow[];
}

export interface AddOn { key: string; name: string; credits: number; taskTitle: string; repeat: "once" | "perUseCase"; kind: RowKind }
export interface Feature { name: string; timing: "before" | "after"; tickedByDefault: boolean }

export interface UseCase {
  id: string;
  name: string;
  /** Per feature in the catalogue (D37). Missing means not in scope. */
  features: Record<string, FeatureTiming>;
  goLiveTarget?: ISODate;
}

export interface Setup {
  projectKey: string;
  tier: Tier;
  startDate: ISODate;
  goLiveTarget: ISODate;
  handoverTarget: ISODate;
  useCases: UseCase[];
  rollout: Rollout;
  extras: string[];
  addOns: string[]; // add-on keys
}

export interface PlanTask {
  key: string; // AC-17470-T014, stable (3.2)
  rowKey: string;
  title: string;
  kind: RowKind;
  phase: Phase;
  group: string;
  owner: Team;
  ucId?: string;
  wave?: number;
  feature?: string;
  effort?: number;
  duration: number;
  predecessors: string[]; // task keys
  lagWorkdays?: number;
  internal: boolean;
  afterGoLive?: boolean;
  status: TaskStatus;
  start: ISODate;
  end: ISODate; // exclusive (see workdays.ts)
  baselineEnd: ISODate;
  actualStart?: ISODate;
  actualEnd?: ISODate;
  earliestStart?: ISODate; // a typed earliest start (5.8 rule 2)
  reason?: string; // why the task is Blocked or Cancelled (5.7)
  archived?: boolean;
  /** Card text and links, 5.7. Internal only. Never part of the customer view (2.6). */
  description?: string; deliverableUrl?: string; collateralUrl?: string;
}

export interface KeyDate { label: string; ucId?: string; target?: ISODate; forecast: ISODate; baseline: ISODate; actual?: ISODate; gap: number }

export interface Plan {
  tasks: PlanTask[];
  goLives: KeyDate[]; // one per use case
  goLive: KeyDate; // the last wave's (3.4b)
  handover: KeyDate;
  totals: { tasks: number; effortHours: number };
  warnings: string[];
}
