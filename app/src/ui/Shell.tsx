import type { ReactNode } from "react";
import darkLogo from "../../../assets/logos/mitti-bysc-dark.svg?raw";
import whiteLogo from "../../../assets/logos/mitti-bysc-white.svg?raw";
import { useRoute } from "./router";
import { useSession } from "./session";
import { asText } from "../lib/untrusted";
import { TopSearch } from "./TopSearch";
import { ThemeSwitch } from "./ThemeSwitch";
import { StartProject } from "./pages/StartProject";
import { Overview } from "./pages/Overview";
import { Home, MyTasksPage } from "./pages/Home";
import { Projects } from "./pages/Projects";
import { Welcome } from "./pages/Welcome";
import { Timesheet } from "./pages/Timesheet";
import { Team } from "./pages/Team";
import { Reports } from "./pages/Reports";
import { Templates, TemplatePage } from "./pages/Templates";
import { can } from "../domain/roles";
import { Banner } from "./components";
import { Checks } from "./pages/Checks";
import { useCustomerMode } from "./customerMode";

/** Inline SVG from assets/logos, never recoloured. The light and dark files swap with the theme. */
function Logo() {
  return (
    <span className="logo" role="img" aria-label="Mitti, by SafetyCulture">
      <span className="logo-light" aria-hidden="true" dangerouslySetInnerHTML={{ __html: darkLogo }} />
      <span className="logo-dark" aria-hidden="true" dangerouslySetInnerHTML={{ __html: whiteLogo }} />
    </span>
  );
}

const NAV = [["home", "Home"], ["projects", "Projects"], ["my-tasks", "My tasks"], ["timesheet", "Timesheet"], ["team", "Team"], ["reports", "Reports"], ["templates", "Templates"], ["checks", "Build checks"]] as const;

const initials = (n: string): string => (asText(n).split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?");

export function Shell(): ReactNode {
  const route = useRoute(); const s = useSession(); const cm = useCustomerMode();
  const locked = cm !== null && route.name === "project" && route.key === cm; // navigation is off in customer view (2.6)
  const active = route.name === "start" || route.name === "project" ? (route.name === "project" ? "projects" : "home") : route.name === "engine" || route.name === "gantt" ? "checks" : route.name === "mytasks" ? "my-tasks" : route.name === "template" ? "templates" : route.name;
  const showTeam = can(s.role.role, "seeTeam", { admin: s.isAdmin });
  const links = NAV.filter(([k]) => k !== "team" || showTeam).map(([k, label]) => <a key={k} href={`#${k}`} aria-current={active === k ? "page" : undefined}>{label}</a>);
  return (
    <div className={locked ? "shell locked" : "shell"}>
      <a className="skip" href="#content" onClick={(e) => { e.preventDefault(); document.getElementById("content")?.focus(); }}>Skip to content</a>
      <aside className="side"><Logo />{!locked && <nav aria-label="Main">{links}</nav>}</aside>
      <header className="top"><span className="top-logo"><Logo /></span>{!locked && <TopSearch />}{!locked && <ThemeSwitch />}{!locked && <span className="who">{asText(s.name) || "Signed out"} · {s.role.role}</span>}{!locked && <span className="avatar" role="img" aria-label={`Signed in as ${asText(s.name) || "nobody"}`}>{initials(s.name)}</span>}</header>
      <main id="content" tabIndex={-1}>
        {s.loading ? <p role="status" className="muted">Loading your session.</p> : (
          <>
            {!locked && !s.loading && !s.firstVisitDone && s.store && route.name !== "welcome" && <Banner tone="info">This looks like your first visit. <a href="#welcome">Open the welcome page</a> to check your connections and role.</Banner>}
            {route.name === "home" && <Home />}
            {route.name === "projects" && <Projects />}
            {route.name === "mytasks" && <MyTasksPage />}
            {route.name === "welcome" && <Welcome />}
            {route.name === "timesheet" && <Timesheet />}
            {route.name === "team" && <Team />}
            {route.name === "reports" && <Reports />}
            {route.name === "templates" && <Templates />}
            {route.name === "template" && <TemplatePage key={route.id} id={route.id} />}
            {route.name === "start" && <StartProject key={route.sfId} sfId={route.sfId} />}
            {route.name === "project" && <Overview key={route.key} projectKey={route.key} tab={route.tab} />}
            {(route.name === "checks" || route.name === "engine" || route.name === "gantt") && <Checks route={route.name} />}
          </>
        )}
      </main>
      {!locked && <nav className="bottom" aria-label="Main, phone">{links}</nav>}
    </div>
  );
}
