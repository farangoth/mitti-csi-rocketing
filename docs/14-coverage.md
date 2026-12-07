# 14. Coverage: what the design asked for and what is built

> CS&I Delivery Platform. Written 2026-12-05 from a full read of the code against sections 5 and 10.
> **Built** means it works in the browser tests and is covered by unit tests where it has logic. **Partly** says what is missing. **Not built** says why.
> Nothing here has been checked against the real connectors by anyone but the build session. Section 14.4 lists what still needs a human check.

## 14.0a Clarity pass (D65 to D68)

Built: project-grouped My tasks, collapsible Plan headings, simplified Overview with a Settings tab, export link at the bottom, Templates as cards with a page per template, shorter use-case names. Needs a human look on the published artifact: Overview folds with real connector data, a long task list grouped by project, and the Settings tab as manager and as viewer.

## 14.0 Look and theme (D64)

Built: frame-matching light theme, theme switch (Light, Dark, System), icon-free sidebar, avatar, pill badges, tab counts, Home cards and task tabs, two-column Overview, Start project with side preview, customer view with a Turn off banner. Not built: nav icons (no bundled icon paths), a redesigned Gantt (it still uses `gantt-task-react`), and the Customer view tiles "Now" and "Who does what" from the last frame.

## 14.1 Section 5 feature by feature

| Section | Feature | Status | Notes |
|---|---|---|---|
| 5.1 | Home, Projects, Project tabs (Overview, Plan, Gantt, RAID, RACI, People, Time, Activity) | Built | Gantt and Plan share the project tab row. |
| 5.1 | My tasks | Built | A page (`#my-tasks`) and a block on Home, with inline Start and Mark done. |
| 5.1 | Time tab per project | Built | Your own hours on the project, by task and by week. Other people's time is never shown. |
| 5.1 | Top bar search, Refresh with data age | Built | Search finds projects by key, account, owner, or region. Tasks are found in the Plan tab. The Overview shows the age of the Salesforce copy and a Refresh button. |
| 5.1 | Modules switched off per project (P7) | Built | RAID, RACI, Gantt, Next steps, and the Time tab. RAG and the other flags are stored and not switchable. |
| 5.2 | Home | Built | Start a project, My projects by RAG, My tasks for your team, Customer meetings from Calendar. |
| 5.2 | Projects I follow (internal viewers) | Not built | Internal viewers see the full Projects list. |
| 5.3 | Projects list: filters, saved filters, default view, sort, CSV, flags | Built | |
| 5.4 | Start a project: setup form with badges, plan preview with gap to target, create | Built | Plan follows the Salesforce start date (D43) and the effort data (D42). |
| 5.4 | Edit setup after creation | Partly | Region, links, Periscope organization ID, and templates planned. Tier, use cases, and rollout change the plan, so they are not editable. |
| 5.4 | Create a project by hand (managers) | Not built | Projects come from AC Requests (P2). |
| 5.5 | Overview: key dates, next steps, at risk, timeline, scope meter, links, Mitti org, meetings, calls, context | Built | The scope meter has no Change Request link yet. |
| 5.5 | Project status and owner change, with Salesforce reminder on close | Built | Managers and admin change owners. Owners can close their own. Logged. |
| 5.5 | Archive a project | Built | Managers and admin archive from the Settings tab and restore from Projects. |
| 5.6 | List with inline edit | Built | |
| 5.6 | Kanban with drag, swimlanes by owner, phase, or group | Built | Lanes never reassign work. |
| 5.6 | Gantt with drag, baseline ghost bars, read-only fallback in the Plan tab | Built | Keyboard users use the List. |
| 5.6 | Timeline (macro) | Built | On the Overview. |
| 5.7 | Task drawer: status, planning, delay, baseline, effort, dependencies both ways, hours, comments, links, raise an issue | Built | |
| 5.7 | Description, objective, process steps, collateral links, deliverable link, customer-visible comments | Partly | Description, deliverable link, and collateral link are built, internal only. Objective and process steps need the methodology text. Comments are internal only. |
| 5.7 | Status rules (Ready automatic, Blocked and Cancelled need a reason) | Built | |
| 5.8 | Scheduling rules | Built | Working days only, exclusive end dates, tested. |
| 5.9 | RAID with unique keys, scoring, linked tasks | Built | Keys are never reused, archived ones included. |
| 5.10 | RACI | Built | |
| 5.11 | People, with Salesforce contacts added once at start | Built | |
| 5.12 | Next steps, with share-with-customer flag | Built | |
| 5.13 | Customer view, built only from the customer projection | Built | Allow-list: an item shows only when marked shareable. Print included. |
| 5.14 | Gmail draft, Copy MAP | Built | Built from a customer view read just before. Nothing is sent. |
| 5.14 | CSV: projects, tasks, RAID, RACI, people, my time | Built | |
| 5.14 | Import tasks from CSV | Built | Preview first. Only adds. |
| 5.14 | Time CSV for others | Built | Managers and admin, hours only, each export logged. |
| 5.15 | Timesheet, modes A and B, copy last week, non-project rows | Built | |
| 5.16 | Library, editor, preview with sample setup, publish a new version | Built | Only the artifact owner can publish (database rule). |
| 5.16 | Personal task sets, add-on task sets | Built | Kept under your name. Not private. |
| 5.16 | Integration, Content Design, Assisted Trial templates; publishing a set to the team | Not built | Seed data and a team library need the owner. |
| 5.17 | Scope meter | Partly | No Change Request link. |
| 5.18 | Claude advisor: Recover, Next steps, Adapt, Scope check, Customer update | Built | Suggest, validate, preview, apply on click. |
| 5.19 | Team: people, workload (not capped), unassigned requests | Built | Workload filters by project region. It does not default to the manager's own regions. |
| 5.20 | Settings: connections and your role (Welcome), Roles for admin | Built | RAG thresholds are platform settings (admin). Working hours and catalogues are not. |
| 5.21 | Notifications | Built | In-app counts only, as designed. |
| 5.22 | Copy rules | Built | See the checks in 14.3. |
| 5.25 | Signals from Gong and email, suggest only, with evidence | Built | Scan on click. Allowed changes are limited to RAID, next steps, owner, dates, and Done. |
| 5.26 | Reports made by Claude | Built | Tasks, projects, and RAID. Time is refused as private. |

## 14.2 Section 10 build plan against what happened

| Day | Plan | Result |
|---|---|---|
| Sat 5 Dec | Foundations, hello page | Done. Connector names and tools confirmed. |
| Sun 6 Dec | Engine, seed templates, generator, scheduler | Done, with unit tests. |
| Mon 7 Dec | Home, Projects, Start project, Overview | Done. |
| Tue 8 Dec | Plan views, RAID, RACI, People, customer view | Done. |
| Wed 9 Dec | Gantt, timesheet, advisor, exports, signals, cards, Team | Done. |
| Thu 10 Dec | Test, publish, rehearse | Test and publish done by the build session. Rehearsal is yours. |

The cut list in 10.4 was not needed. Nothing on it was cut. Reports made by Claude and the template editor, both marked as cuttable, are built.

## 14.3 Rule checks (CLAUDE.md)

| Rule | How it is checked |
|---|---|
| Never delete | The database port has no delete method. Archive and restore only. A scan of the code finds no hard delete. |
| Salesforce read only | Only `getUserInfo` and `soqlQuery` are declared. |
| Nothing sent to customers | Gmail is used only to create drafts. The send tools are not declared. |
| Customer view shows no internal data | Unit leak test, browser leak test, allow-list projection. |
| No customer data in code | Test data is invented and lives only in the browser test fake. |
| Untrusted data is text | Everything from outside goes through `asText`. Links only if `https://`. |
| Claude output is data | Parsed against a fixed format, validated, previewed, applied on a click. |
| Every connector optional | Browser tests turn off Salesforce, Claude, and all connectors in turn. The database has no fallback and says so. |
| No em dashes, no raw hex | Scanned. The print stylesheet uses system colors. |

## 14.4 Needs a human check on the published artifact

1. Real payload shapes for Glean, Gmail, Calendar, and Periscope. The readers show "nothing found" when a shape is unexpected.
2. Whether the Periscope organization ID is set on the Team record.
3. The first-use Claude consent prompt.
4. File saving through downloads.
5. A second account: can another person read and write projects, time, and sets, and is `roles` and `templates` owner-write only?
6. Listing of nested collections (comments, links, sets).
7. Copy review by a native speaker, especially the words "canceled" and "cancelled". The status label is "Cancelled" and the sentences follow it.
8. Refresh on a real project: does the single AC Request query return the same fields as at start, and does the Salesforce status and RAG update? The browser tests use a fake.
9. Platform settings: sign in as the owner, save a threshold, then open the platform as a second account and check the new value applies. The `settings` path is owner-write.
10. Opening a project as an owner or manager writes the refreshed summary. Check that a manager who is not the artifact owner can write to `projects`.

