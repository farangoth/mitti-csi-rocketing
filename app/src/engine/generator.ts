import { ADD_ONS, TIER_ALLOWANCE } from "./seed/catalogues";
import { keyDate, readyStatus, schedule, type SchedInput } from "./scheduler";
import type { AddOn, Plan, PlanTask, Setup, Template, TemplateRow, UseCase } from "./types";
import { parseDate, workdaysBetween } from "./workdays";

/**
 * Plan generator, 3.5. A pure function: setup in, plan out. Nothing is saved here.
 *
 * Rules that go beyond the docs (judgement calls, flagged in the build report):
 *  - Staggered rollouts: a wave's first design task waits for the previous wave's "Design signed off".
 *    Later-wave effort (P8b) applies only to staggered rollouts. In a single rollout every use case is full effort.
 *  - Staggered rollouts: each wave's go-live also waits for the previous wave's go-live (waves go live in turn).
 *  - A feature set to "after go-live" does not block go-live or any task up to Deploy. It waits for go-live,
 *    and the handover to the CSM waits for it.
 *  - A predecessor row that is absent (filtered out by tier or condition) hands its own predecessors on.
 *  - Weekly rows repeat once per week of the tier duration (R2), starting one week after "Kickoff done".
 */
interface Inst {
  id: string;
  row: TemplateRow;
  rowIdx: number;
  uc?: UseCase;
  ucIdx: number;
  wave?: number;
  feature?: string;
  featureIdx: number;
  week?: number;
  afterGoLive: boolean;
  key: string;
}

export class SetupError extends Error {}

export function validateSetup(template: Template, s: Setup): void {
  if (!template.tiers.includes(s.tier)) throw new SetupError(`The ${s.tier} tier has no plan in the ${template.offering} template. Pick another tier.`);
  if (s.useCases.length === 0) throw new SetupError("Add at least one use case. The plan is built per use case.");
  parseDate(s.startDate); parseDate(s.goLiveTarget); parseDate(s.handoverTarget);
  if (parseDate(s.handoverTarget) < parseDate(s.goLiveTarget)) throw new SetupError("The handover target is before the go-live target. Move it to the go-live date or later.");
  const ids = new Set(s.useCases.map((u) => u.id));
  if (ids.size !== s.useCases.length) throw new SetupError("Two use cases share an id. Give each use case its own id.");
}

function fill(row: TemplateRow, i: { uc?: UseCase; wave?: number; feature?: string; week?: number }, ucCount: number): string {
  let t = row.title;
  const hasUc = t.includes("{use case}");
  t = t.replaceAll("{use case}", i.uc?.name ?? "").replaceAll("{feature}", i.feature ?? "").replaceAll("{wave}", i.wave === undefined ? "" : String(i.wave + 1));
  const perUc = row.repeat === "perUseCase" || (row.repeat === "perFeature" && row.featureScope === "useCase");
  if (!hasUc && perUc && ucCount > 1 && i.uc) t += ` for ${i.uc.name}`;
  if (row.repeat === "weekly" && i.week) t += ` (week ${i.week})`;
  return t;
}

export function generatePlan(template: Template, setup: Setup, catalogue: AddOn[] = ADD_ONS): Plan {
  validateSetup(template, setup);
  const { tier, useCases: ucs } = setup;
  const staggered = setup.rollout !== "single";
  const warnings: string[] = [];

  // 1. Rows that apply to this setup (3.5 steps 1 and 2).
  const addOnRows: TemplateRow[] = [];
  for (const key of setup.addOns) {
    const a = catalogue.find((x) => x.key === key);
    if (!a) { warnings.push(`The add-on "${key}" is not in the catalogue, so it was skipped.`); continue; }
    addOnRows.push({ key: `addon-${a.key}`, phase: 3, group: "Add-ons", title: a.taskTitle, kind: a.kind, owner: "COM", repeat: a.repeat, predecessors: ["design-signed-off:first"], internal: false });
  }
  const base = template.rows.map((r) => (r.key === "review-build" && addOnRows.length ? { ...r, predecessors: [...r.predecessors, ...addOnRows.map((x) => x.key)] } : r));
  const reviewAt = base.findIndex((r) => r.key === "review-build");
  const all = reviewAt >= 0 ? [...base.slice(0, reviewAt), ...addOnRows, ...base.slice(reviewAt)] : [...base, ...addOnRows];
  const allByKey = new Map(all.map((r) => [r.key, r]));
  const active = all.filter((r) => {
    if (r.tiers && !r.tiers.includes(tier)) return false;
    if (r.rollouts && !r.rollouts.includes(setup.rollout)) return false;
    if (r.extras && !r.extras.some((e) => setup.extras.includes(e))) return false;
    return true;
  });

  // 2. Instances: repeat per use case and feature (3.5 step 3, D37).
  const featureOrder: string[] = [];
  for (const u of ucs) for (const [f, t] of Object.entries(u.features)) if (t !== "none" && !featureOrder.includes(f)) featureOrder.push(f);
  const matches = (r: TemplateRow, f: string) => (!r.features || r.features.includes(f)) && !(r.excludeFeatures ?? []).includes(f);
  const insts: Inst[] = [];
  const add = (row: TemplateRow, rowIdx: number, p: Partial<Inst> & { ucIdx?: number; featureIdx?: number }) => {
    const uc = p.uc;
    const ucIdx = p.ucIdx ?? (uc ? ucs.indexOf(uc) : -1);
    insts.push({ id: [row.key, uc?.id ?? "", p.feature ?? "", p.week ?? ""].join("|"), row, rowIdx, ucIdx, featureIdx: p.featureIdx ?? -1, afterGoLive: false, key: "", ...p, ...(uc ? { wave: ucIdx } : {}) });
  };
  active.forEach((row, rowIdx) => {
    switch (row.repeat) {
      case "once": add(row, rowIdx, {}); break;
      case "perUseCase": ucs.forEach((uc) => add(row, rowIdx, { uc })); break;
      case "firstUseCase": add(row, rowIdx, { uc: ucs[0]! }); break;
      case "lastUseCase": add(row, rowIdx, { uc: ucs[ucs.length - 1]! }); break;
      case "weekly": for (let w = 1; w <= TIER_ALLOWANCE[tier].weeks; w++) add(row, rowIdx, { week: w }); break;
      case "perFeature":
        if (row.featureScope === "project") {
          for (const f of featureOrder.filter((x) => matches(row, x))) {
            const owners = ucs.filter((u) => (u.features[f] ?? "none") !== "none");
            const first = owners[0]!;
            add(row, rowIdx, { uc: first, feature: f, featureIdx: featureOrder.indexOf(f), afterGoLive: owners.every((u) => u.features[f] === "after") });
          }
        } else {
          for (const uc of ucs) for (const f of featureOrder.filter((x) => matches(row, x) && (uc.features[x] ?? "none") !== "none")) {
            add(row, rowIdx, { uc, feature: f, featureIdx: featureOrder.indexOf(f), afterGoLive: uc.features[f] === "after" });
          }
        }
        break;
    }
  });
  insts.sort((a, b) => a.row.phase - b.row.phase || a.rowIdx - b.rowIdx || a.ucIdx - b.ucIdx || a.featureIdx - b.featureIdx || (a.week ?? 0) - (b.week ?? 0));
  insts.forEach((it, n) => { it.key = `${setup.projectKey}-T${String(n + 1).padStart(3, "0")}`; });
  const byRow = new Map<string, Inst[]>();
  for (const it of insts) byRow.set(it.row.key, [...(byRow.get(it.row.key) ?? []), it]);

  // 3. Predecessors: template keys become task keys.
  function resolve(ref: string, me: Inst, seen: Set<string> = new Set()): Inst[] {
    const [rowKey = "", mod] = ref.split(":");
    const found = byRow.get(rowKey);
    if (!found || found.length === 0) {
      const prow = allByKey.get(rowKey);
      if (!prow || seen.has(rowKey)) return [];
      seen.add(rowKey);
      return prow.predecessors.flatMap((p) => resolve(p, me, seen));
    }
    if (mod === "first") return [found[0]!];
    if (mod === "last") return [found[found.length - 1]!];
    let c = found;
    if (me.feature) { const f = c.filter((x) => x.feature === me.feature); if (f.length) c = f; }
    if (me.uc) { const f = c.filter((x) => x.uc?.id === me.uc!.id); if (f.length) c = f; }
    return c;
  }
  const preds = new Map<string, Set<string>>();
  for (const me of insts) {
    const set = new Set<string>();
    for (const ref of me.row.predecessors) {
      for (const p of resolve(ref, me)) {
        if (p.key === me.key) continue;
        if (p.afterGoLive && !me.afterGoLive && me.row.phase <= 4) continue; // does not block go-live (D37)
        set.add(p.key);
      }
    }
    if (me.afterGoLive) for (const g of resolve("golive", me)) set.add(g.key);
    if (me.row.waveGate && staggered && (me.wave ?? 0) > 0) {
      const prev = ucs[(me.wave ?? 0) - 1]!;
      for (const g of (byRow.get("design-signed-off") ?? []).filter((x) => x.uc?.id === prev.id)) set.add(g.key);
    }
    if (me.row.waveChain && staggered && (me.wave ?? 0) > 0) {
      const prev = ucs[(me.wave ?? 0) - 1]!;
      for (const g of (byRow.get(me.row.key) ?? []).filter((x) => x.uc?.id === prev.id)) set.add(g.key);
    }
    if (me.row.key === "handed-over" || me.row.key === "handover-meeting") {
      for (const x of insts) if (x.afterGoLive) set.add(x.key);
    }
    preds.set(me.key, set);
  }

  // 4. Effort and duration (D26), then the schedule.
  const sched: (SchedInput & { it: Inst; effort?: number })[] = insts.map((it) => {
    let effort = it.row.effort?.[tier];
    if (effort !== undefined && staggered && (it.wave ?? 0) > 0 && it.row.laterWaveEffortPct !== undefined) effort = (effort * it.row.laterWaveEffortPct) / 100;
    const duration = it.row.kind === "milestone" ? 0 : (it.row.duration?.[tier] ?? Math.max(1, Math.ceil((effort ?? 0) / 8)));
    const lag = it.week ? it.week * 5 : undefined;
    const base: SchedInput & { it: Inst; effort?: number } = { key: it.key, kind: it.row.kind === "milestone" ? "milestone" : "task", duration, predecessors: [...(preds.get(it.key) ?? [])], it };
    if (lag !== undefined) base.lagWorkdays = lag;
    if (effort !== undefined) base.effort = effort;
    return base;
  });
  const dates = schedule(sched, setup.startDate);

  const tasks: PlanTask[] = sched.map((s) => {
    const { it } = s;
    const d = dates.get(s.key)!;
    const t: PlanTask = {
      key: s.key, rowKey: it.row.key, title: fill(it.row, it, ucs.length), kind: it.row.kind, phase: it.row.phase, group: it.row.group, owner: it.row.owner,
      duration: s.duration, predecessors: s.predecessors, internal: it.row.internal ?? false,
      status: "Not started", start: d.start, end: d.end, baselineEnd: d.end,
    };
    if (it.uc) { t.ucId = it.uc.id; t.wave = it.wave!; }
    if (it.feature) t.feature = it.feature;
    if (s.effort !== undefined) t.effort = s.effort;
    if (s.lagWorkdays !== undefined) t.lagWorkdays = s.lagWorkdays;
    if (it.afterGoLive) t.afterGoLive = true;
    return t;
  });
  const statusOf = new Map(tasks.map((t) => [t.key, t.status]));
  for (const t of tasks) t.status = readyStatus(t, (k) => statusOf.get(k));

  // 5. Key dates and the gap to target (3.5 step 7, D39).
  const end = (rowKey: string, ucId?: string) => tasks.find((t) => t.rowKey === rowKey && (ucId === undefined || t.ucId === ucId))!.end;
  const goLives = ucs.map((u) => keyDate(`Go-live: ${u.name}`, { ucId: u.id, ...(u.goLiveTarget ? { target: u.goLiveTarget } : {}), forecast: end("golive", u.id), baseline: end("golive", u.id) }));
  const lastForecast = goLives.reduce((a, b) => (parseDate(b.forecast) > parseDate(a.forecast) ? b : a));
  const goLive = keyDate("Go-live", { target: setup.goLiveTarget, forecast: lastForecast.forecast, baseline: lastForecast.baseline });
  const ho = end("handed-over");
  const handover = keyDate("Handed over to the CSM", { target: setup.handoverTarget, forecast: ho, baseline: ho });
  if (workdaysBetween(setup.startDate, setup.goLiveTarget) <= 0) warnings.push("The go-live target is on or before the start date. Move one of them.");

  return {
    tasks, goLives, goLive, handover, warnings,
    totals: { tasks: tasks.filter((t) => t.kind !== "milestone").length, effortHours: tasks.reduce((s, t) => s + (t.effort ?? 0), 0) },
  };
}
