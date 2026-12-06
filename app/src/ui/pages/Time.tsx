import { useEffect, useState } from "react";
import { useSession } from "../session";
import { Empty, Loading, fmtShort } from "../components";
import { asText } from "../../lib/untrusted";
import { flatten, projectTime, type Entries, type ProjectTime } from "../../domain/timesheet";
import type { TabProps } from "./Overview";

/** Time tab, 5.1. It shows only your own hours on this project. Other people's time is never read here (2.12). */
export function TimePage({ d }: Pick<TabProps, "d">) {
  const s = useSession(); const key = d.project.key;
  const [t, setT] = useState<ProjectTime | null | undefined>(undefined); const [err, setErr] = useState("");
  useEffect(() => {
    let on = true; setT(undefined); setErr("");
    if (!s.store || !s.userId) { setT(null); return; }
    s.store.list(`time/${s.userId}/weeks`)
      .then((w) => { if (on) setT(projectTime(flatten(w.map((x) => x.data as { entries?: Entries })), key)); })
      .catch((e) => { if (on) { setT(null); setErr(`Your time could not be read. ${e instanceof Error ? e.message : ""} Reload the page to try again.`.replace("  ", " ")); } });
    return () => { on = false; };
  }, [s.store, s.userId, key]);
  const title = (k: string) => d.tasks.find((x) => x.key === k)?.title ?? k;
  return (
    <section className="card" aria-labelledby="h-time"><h2 id="h-time">Your time on this project</h2>
      <p className="muted">Only your own hours are shown. Log time on the Timesheet page.</p>
      {t === undefined ? <Loading what="your time" /> : t === null ? <p role="alert">{err || "The database is not available to this page, so your time cannot be shown."}</p>
        : t.total === 0 ? <Empty title="You have not logged time on this project.">Hours you log on the Timesheet page, on this project or on its tasks, appear here by task and by week.</Empty>
        : <>
          <p className="big">{t.total} hours</p><p className="muted">{t.onProject} hours on the project itself, {t.total - t.onProject} hours on tasks.</p>
          <h3>By task</h3>
          {t.byTask.length === 0 ? <p className="muted">No hours are split by task.</p> : <table><thead><tr><th scope="col">Task</th><th scope="col">Hours</th></tr></thead><tbody>{t.byTask.map((r) => <tr key={r.taskKey}><td>{asText(title(r.taskKey))}</td><td>{r.hours}</td></tr>)}</tbody></table>}
          <h3>By week</h3>
          <table><thead><tr><th scope="col">Week starting</th><th scope="col">Hours</th></tr></thead><tbody>{t.byWeek.map((r) => <tr key={r.week}><td>{fmtShort(r.week)}</td><td>{r.hours}</td></tr>)}</tbody></table>
        </>}
    </section>
  );
}
