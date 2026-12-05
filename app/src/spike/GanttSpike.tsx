import { useState } from "react";
import { Gantt, ViewMode, type Task } from "gantt-task-react";
import "gantt-task-react/dist/index.css";

const d = (day: number) => new Date(2026, 11, day);
// Fake tasks only. No customer data in code (D13).
const initial: Task[] = [
  { id: "T-001", name: "Hold kickoff", type: "task", start: d(7), end: d(8), progress: 100, dependencies: [] },
  { id: "T-002", name: "Confirm scope", type: "task", start: d(8), end: d(11), progress: 40, dependencies: ["T-001"] },
  { id: "T-003", name: "Configure templates", type: "task", start: d(11), end: d(16), progress: 0, dependencies: ["T-002"] },
  { id: "M-01", name: "Go-live", type: "milestone", start: d(18), end: d(18), progress: 0, dependencies: ["T-003"] },
];

export function GanttSpike() {
  const [tasks, setTasks] = useState(initial);
  const [log, setLog] = useState("No drag yet.");
  return (
    <section className="card" style={{ marginTop: 24 }}>
      <h2>Gantt spike: gantt-task-react</h2>
      <p className="muted">Fake tasks. Drag a bar to move it, drag its edges to resize.</p>
      <div style={{ overflow: "auto" }}>
        <Gantt
          tasks={tasks}
          viewMode={ViewMode.Day}
          onDateChange={(t) => { setTasks((ts) => ts.map((x) => (x.id === t.id ? t : x))); setLog(`${t.id} moved to ${t.start.toDateString()} to ${t.end.toDateString()}. Successors did not move.`); }}
          onProgressChange={() => undefined}
          listCellWidth=""
        />
      </div>
      <p role="status">{log}</p>
    </section>
  );
}
