import { useMemo, useState } from "react";
import { useData } from "./projectsData";
import { searchProjects } from "../domain/search";
import { asText } from "../lib/untrusted";
import { hrefFor } from "./router";

/** Top bar search, 5.1. It finds projects by key, account, owner, or region. Tasks are found in each project's Plan tab. */
export function TopSearch() {
  const d = useData(); const [q, setQ] = useState("");
  const hits = useMemo(() => searchProjects(d.rows ?? [], q), [d.rows, q]);
  const go = (key: string) => { window.location.hash = hrefFor({ name: "project", key, tab: "overview" }); setQ(""); };
  return (
    <form className="topsearch no-print" role="search" onSubmit={(e) => { e.preventDefault(); if (hits[0]) go(hits[0].key); }}>
      <input type="search" aria-label="Search projects" placeholder="Search projects" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") setQ(""); }} />
      {q.trim() !== "" && (
        <ul className="searchlist" aria-label="Search results">
          {hits.length === 0 ? <li className="muted">No project matches. Search by key, account, owner, or region.</li>
            : hits.map((r) => <li key={r.key}><a href={hrefFor({ name: "project", key: r.key, tab: "overview" })} onClick={() => setQ("")}>{asText(r.account)} <span className="muted">{asText(r.key)} · {asText(r.ownerName)}</span></a></li>)}
        </ul>
      )}
    </form>
  );
}
