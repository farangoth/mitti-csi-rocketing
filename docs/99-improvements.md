# 99. Improvements backlog

> CS&I Delivery Platform. Everything agreed as "later", in one place.
> Owner: Clément Savalle-Anthonioz. Updated 2026-12-05, after the build.
> Each item links to where it was decided. Section 10 (roadmap) orders them.

---

## Status after the build (2026-12-05)

Everything in the MVP scope and every stretch item is built (see `14-coverage.md`). These were first listed as "later" or "cut if short" and are now built, so they are not open improvements:

| Item | Where |
|---|---|
| Gantt drag to edit (was I-10) | 5.6, D32 |
| Reports made by Claude | 5.26 |
| Template editor, with preview and versions | 5.16 |
| Personal task sets and add-on sets (the personal part) | 5.16, D50 |
| Kanban swimlanes, baseline ghost bars on the Gantt | 5.6 |
| Archived items with Restore, comments, links on tasks, import tasks from CSV, time CSV (own and for others), print from the customer view | 5.7, 5.14 |
| Roles admin, project status and owner change, Activity tab | 5.20, 2.2, 5.1 |

## Gaps found in the coverage check (open)

| # | Improvement | Section |
|---|---|---|
| I-53 | Top bar search across projects, tasks, and people. | 5.1 |
| I-54 | Show the age of Salesforce data on a project, with a Refresh button that re-reads it. | 5.1, 3.8 |
| I-55 | Edit a project's setup after creation (tier, use cases, rollout, modules), and create a project by hand for managers. | 5.4 |
| I-56 | Archive a whole project, with Restore. | 2.2 |
| I-57 | Platform settings for admin: RAG thresholds, working hours, catalogues. | 5.20 |
| I-58 | Use the per-project module switches to hide tabs (P7). Today the flags are stored and not read. | 5.1 |
| I-59 | Task card text from the template (description, objective, process steps, collateral links), a deliverable link, and customer-visible comments. | 5.7 |
| I-60 | Change Request link in the scope meter when anything is over. | 5.17 |
| I-61 | Integration, Content Design, and Assisted Trial templates (D27, D28), and a team library for shared task sets. The team library needs a database rule that lets managers write it. | 5.16 |
| I-62 | Team view filtered to the manager's regions, and "Projects I follow" for internal viewers. | 5.2, 5.19 |
| I-63 | Refresh the stored RAG on read, so an expired override or an overdue task shows without anyone editing the plan. | 3.4b |
| I-64 | Safer concurrent edits: plan changes write whole task documents from the page's copy, so two people editing dependent tasks at the same moment can overwrite each other. Re-read and merge, or version each task. | 8.3 |
| I-65 | A real "My tasks" page, and a Time tab per project. | 5.1 |
| I-66 | Pick one spelling for "canceled" and "cancelled" across status labels and sentences, after a native review. | 5.22 |

## From design decisions

| # | Improvement | Source |
|---|---|---|
| I-01 | Flag projects with no tier in Salesforce to the AE or manager, e.g. a weekly list, as input to the AE to COM handover (CSI-45). | D20 |
| I-02 | Align the Salesforce mapping with the AC Request redesign (CSI-102) once RevOps ships it. | D21 |
| I-03 | Plan generation for Digital and Scaled pathways (light templates). | D22 |
| I-04 | Production backend: enforce project and region permissions in the database, not only in the app. | 2.9 |
| I-05 | Write back to Salesforce (status, time spent, RAG), with approval. | P1 |

## Follow-ups outside the platform

| # | Follow-up | Source |
|---|---|---|
| F-01 | Flag to the brand team that Ember 100 is listed as #F908D0 (likely a typo). | 7.10 |

## From the MVP scope table (section 1.5)

| # | Improvement | Feedback |
|---|---|---|
| ~~I-10~~ | ~~Gantt drag to edit~~. Moved into the MVP (D32). | FB-1042 |
| I-11 | Linked RAID items. | FB-1026 |
| I-12 | Timesheet pre-filled by Claude from email, calendar, and Gong. | FB-1059 |
| I-13 | Calendar view. | |
| I-14 | Reports: quarterly created, open, and closed, linked to the list of projects. | FB-1002, FB-1020 |
| I-15 | Reports: capacity above 100%, capacity against demand. | FB-1028, FB-1043 |
| I-16 | Reports: variance against template estimates. | FB-1025 |
| I-17 | Drive folder sync, beyond a link. | FB-1051 |
| I-18 | Tags (industry, skills). | FB-1044 |
| I-19 | Scenario planning. | FB-1045 |
| I-20 | Tier detection from the scope agreement in Drive. | 3.4 |

## From integrations (section 4)

| # | Improvement | Source |
|---|---|---|
| I-30 | Periscope evidence chips on tasks (e.g. SSO configured, templates in org). Evidence only, never auto-complete. | 4.3 |
| I-31 | Read Gmail threads for project activity. | 4.3 |
| I-32 | Slack notifications to the project owner (internal only). | 4.3 |
| I-33 | Scheduled nightly refresh of the Salesforce cache, so the project list is fresh without opening each project. | 4.1 |
| I-34 | Drive file sync and deliverable picker. | 4.3 |
| I-35 | Direct Trumpet MAP push with preview and confirmation, once the Trumpet connector's tools load. | D23 |
| I-36 | Move Drive matching to the GTM Customer Documents Hub (Account, Team, Phase). | D24 |

## From the traceability matrix (section 9)

| # | Improvement | Feedback |
|---|---|---|
| I-37 | Team Gantt across projects, to see teammates' availability. | FB-1040 |
| I-38 | Google Tasks connector. | FB-1053 |
| I-39 | On-hold and unassigned charts by region in reports. | FB-1004, FB-1006 |

## From the Rocketlane gap check (section 11)

| # | Improvement | Requirement |
|---|---|---|
| I-40 | Critical path highlight on the Gantt. | PM-002 |
| I-41 | Billable and non-billable time, utilisation targets. | RC-003, TT-004 |
| I-42 | Leave calendar (Employment Hero) in capacity. | RC-006 |
| I-43 | Timesheet approval by managers. | TT-003 |
| I-44 | Mentions in comments with notifications. | CC-006 |
| I-45 | Scheduled report delivery (e.g. weekly email or Slack), using a scheduled Claude task. | RA-003 |
| I-46 | Partner-led delivery oversight (registration, signals, partner access), if option C is ever chosen. | EO-001 to EO-006 |
| I-47 | Signals auto-apply for high-confidence internal items, opt-in per project, logged and undoable. | D34 |

## Added 2026-12-05 (platform direction)

| # | Improvement | Notes |
|---|---|---|
| I-48 | **Self-host** the platform with **direct connections to each source by API and token** (Salesforce, Google, Gong, Slack, Atlassian), not through Claude connectors. | Removes the per-viewer connector limits (8.10): background sync, one shared data view, no consent per viewer. Needs a service account per source, secret storage, and a hosting owner. Includes I-04 (database-enforced permissions) and I-33 (nightly refresh). |
| I-49 | **Mitti data by API and token**: read the customer's org directly (users, sites, templates, inspections, actions, training) instead of through Periscope. | Real usage data for evidence chips (I-30), adoption in the health view, and go-live readiness. Needs a Mitti API token per customer org, or an internal service token. |
| I-50 | **Customer login and access**: customers sign in, see their project, and update tasks they own. | Reverses D3 for the long term. Covers Rocketlane Must Have CC-003. Needs external identity, a customer-safe data model (section 2.6 becomes an access rule, not a display switch), and a security review. |
| I-51 | **Full Trumpet integration**: platform widgets inside the customer's pod (plan, next steps, RACI) with **live two-way sync**. | Goes beyond the MAP push (I-35). Uses Trumpet's MCP and widget tools; needs the Trumpet connector working and Enablement and RevOps approval for custom objects (R4). |
| I-52 | **Mitti's full icon library**: switch `AppIcon` to `@safetyculture/icons-react` (405 icons, owned by the design-system team). | Needs access to SafetyCulture's private GitHub package registry. Only the `AppIcon` map changes (7.13). |

## Pad plans to the tier window (parked by D42)

Plans follow the effort data, so a Standard plan can finish many working days before the tier window. If the team wants plans that fill the window, add a buffer or stretch option to the generator. Not built in the MVP.

## Reset the plan to today (parked by D43)

For a project started late, a manager-only action that moves the plan start to today and re-baselines with a logged reason. Not built in the MVP.
