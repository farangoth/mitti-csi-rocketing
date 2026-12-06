import type { KeyDate, PlanTask } from "../engine/types";
import { completionRate } from "../engine/scheduler";
import { workdaysBetween, type ISODate } from "../engine/workdays";
import { projectRag, ragSettings, type Override, type RagSettings } from "./rag";
import type { Rag } from "./salesforce";

/** The numbers the Projects list and Home read, kept on the project document (4.7: the list uses the database only). */
export interface Summary {
  phase: number | null; phaseName: string; completion: number; tasksTotal: number; tasksDone: number;
  redCount: number; amberCount: number; rag: Rag; calculatedRag: Rag; ragReasons: string[]; ragOverride: Override | null;
  goLiveForecast: ISODate; goLiveTarget: ISODate | null; goLiveBaseline: ISODate; goLiveGap: number;
  handoverForecast: ISODate; handoverTarget: ISODate | null; handoverBaseline: ISODate; handoverGap: number;
  daysToGoLive: number;
}
export const PHASE_NAMES = ["Diagnose", "Initiate", "Design", "Build", "Deploy", "Transition"];

/** Current phase: the earliest phase with unfinished, non-cancelled tasks (3.6). Null when everything is done. */
export function currentPhase(tasks: Pick<PlanTask, "phase" | "status">[]): number | null {
  const open = tasks.filter((t) => t.status !== "Done" && t.status !== "Cancelled").map((t) => t.phase);
  return open.length ? Math.min(...open) : null;
}

export function summarise(i: { tasks: PlanTask[]; goLive: KeyDate; handover: KeyDate; today: ISODate; override?: Override | null; now?: Date }, cfg: RagSettings = ragSettings()): Summary {
  const rag = projectRag({ tasks: i.tasks, goLiveGap: i.goLive.gap, handoverGap: i.handover.gap, today: i.today, override: i.override ?? null, ...(i.now ? { now: i.now } : {}) }, cfg);
  const phase = currentPhase(i.tasks);
  const work = i.tasks.filter((t) => t.kind !== "milestone");
  return {
    phase, phaseName: phase === null ? "Complete" : PHASE_NAMES[phase] ?? "",
    completion: Math.round(completionRate(i.tasks) * 1000) / 1000, tasksTotal: work.length, tasksDone: work.filter((t) => t.status === "Done").length,
    redCount: rag.redTasks, amberCount: rag.amberTasks, rag: rag.rag, calculatedRag: rag.calculated, ragReasons: rag.reasons, ragOverride: rag.override,
    goLiveForecast: i.goLive.forecast, goLiveTarget: i.goLive.target ?? null, goLiveBaseline: i.goLive.baseline, goLiveGap: i.goLive.gap,
    handoverForecast: i.handover.forecast, handoverTarget: i.handover.target ?? null, handoverBaseline: i.handover.baseline, handoverGap: i.handover.gap,
    daysToGoLive: workdaysBetween(i.today, i.goLive.actual ?? i.goLive.forecast),
  };
}
