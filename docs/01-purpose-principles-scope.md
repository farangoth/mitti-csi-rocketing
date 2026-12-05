# 01. Purpose, principles and scope

> CS&I Delivery Platform. Design document, section 1 of 10.
> Owner: Clément Savalle-Anthonioz. Status: Draft v0.3 (2026-12-05).
> Context: Hackmas initiative, MVP demo on 10 December 2026. Builds on the Interim Delivery Platform (IDP) feedback, FB-1001 to FB-1059.
> Research sources: see `00-research-notes.md`.

---

## 1.1 Problem

COMs and CSEs run implementations across many disconnected tools: Salesforce (AC Requests, accounts), Google Drive and Sheets (project plans, files), Gmail and Calendar (customer contact), Gong (calls), Slack, Confluence, and Jira.

As a result:

- There is no single view of a project's status, tasks, risks, or next steps.
- Project plans live in personal spreadsheets, each built differently.
- Capacity, time spent, and delivery against estimates are hard to report.
- Sharing status with customers means rebuilding it by hand for every call or email.

This matches the "Delivery Tools" theme in the CS&I Big 5 for 2026: a single source of truth for delivery health, risk, and accountability.

## 1.2 Goal

One delivery workspace for CS&I that combines:

| Inspiration | What we take from it |
|---|---|
| Rocketlane | Projects built from templates, phases and milestones, customer-facing views |
| Jira | Tasks, Kanban, filters, saved views, dependencies |
| Salesforce | Accounts and AC Requests as the intake and the commercial source of truth |

## 1.3 Users

| Type | Who | Access |
|---|---|---|
| Primary users | COM, CSE | Full use of the platform |
| Managers | CS&I managers (e.g. Edwin, Dino) | Everything above, plus manual project creation and team reports |
| Named assignees (no login) | AE, TA, CSM, CSA, CDA, customer stakeholders (project lead, IT lead, economic buyer, champions) | Can be assigned tasks and RACI roles. They never log in. |

## 1.4 Design principles

These principles resolve the conflicts found in the IDP feedback. Every later section must respect them.

### P1. Split the source of truth

| Salesforce owns (read only, deep link back) | The platform owns (read and write) |
|---|---|
| Account, opportunity, AC Request | Tasks, stages, milestones, dependencies |
| Region (use **Level 2 Region**), owner, ARR | RAID, RACI, RAG |
| Request status | Timesheets |
| Purchased offering and tier | Templates |
| | Next steps |

- The platform never writes to Salesforce in the MVP. (FB-1015, FB-1016)
- Closing a project in the platform shows a "Close it in Salesforce too" prompt with a direct link. (FB-1015 note)

### P2. Projects come from AC Requests

Only managers can create a project by hand. (FB-1014)

### P3. Always link back to the source

Every record shows links to its Salesforce record, Periscope org, Drive folder, Gong calls, and Trumpet pod. (FB-1009, FB-1054)

### P4. The customer view is a display switch, not an access level

- A toggle hides internal data (ARR, internal notes, internal-only RAID items, time logged) so the COM can share their screen on a call.
- Next steps, RAG, and RACI can be exported as a Gmail draft, and copied in a format ready to paste into the customer's Trumpet Mutual Action Plan (D23). A direct push is later (I-35).
- Customer login or collaboration is out of scope. Trumpet covers it. (FB-1032, FB-1038)

### P5. Every key object can be exported

Projects, tasks, RAID, and timesheets can be exported to CSV. Projects and tasks can also be imported from CSV. (FB-1031, FB-1033, FB-1036, FB-1041)

### P6. Data hygiene comes first

- Show active users only.
- Set region from Level 2 Region.
- Flag Salesforce statuses that look stale (past due but still "Not started" or "In progress") instead of silently trusting them. (FB-1021, FB-1022, FB-1023, FB-1028)

### P7. Modules are chosen per project

- RAID, RACI, RAG, Gantt, timesheet, files, and next steps are all on by default.
- The COM can switch off any module that isn't relevant to the project.

### P8. Follow the CS&I methodology and packaged offerings

- Stages are Initiate, Design, Build, Deploy, and Transition. Diagnose (phase 0) is sales-owned and shown as read-only context. (FB-1046, FB-1058)
- Templates come from the official offerings: Implementation Foundation, Standard, Advanced, and Bespoke; Integration Design and Build (small, medium, large); and Content Design.
- Task names and hour estimates come from the CSI Methodology Activities Inventory and the Offering Tasks & Estimates sheet.
- Each project tracks scope used against scope included: templates, dashboards, and add-on credits.

### P8b. Plans adapt to the rollout

Learned from Project tracker v2 (R7). A plan is generated from the template and the setup answers, not copied as a fixed list.

- Rollout option: single go-live, staggered per use case, or per country. Staggered rollouts repeat Design, Build, and Deploy for each wave, with reduced effort after the first.
- Tasks can repeat per use case or per feature, or appear only if a feature or request is in scope.
- Status "Ready" is set automatically when all predecessors are done.
- The first planned end is kept as a baseline, so delay is always visible.

### P9. Write plain copy

- Use complete sentences and periods.
- Don't use em dashes anywhere in the UI. (FB-1019)

### P10. Follow the Mitti brand

- Funnel Display Bold for headings, Geist for body and UI.
- Prism (#4A42C8) for primary actions, Baseline (#1C1714) for text, Spark, Horizon, and Daybreak as accents. Roughly 70% white space, 30% colour.
- Use only WCAG-compliant pairings, e.g. white on Prism, Baseline on Spark.
- The "Mitti by SafetyCulture" endorsement logo goes in the header and on exports. The Mitti AI icon marks Claude features.

## 1.5 Scope

### Hosting

The platform is a **Claude artifact**: a hosted web page on claude.ai, built with Claude Code and published from Claude. This gives us, with no server to run:

| Need | Artifact capability |
|---|---|
| Shared project data (tasks, RAID, timesheets) | `db`: a shared database with access rules |
| Read Salesforce, Drive, Gmail, Calendar, Slack, Confluence, Jira, Periscope, Trumpet | `mcp`: calls the viewer's own claude.ai connectors |
| Claude advice and next steps | `sample`: asks Claude from inside the page |
| Who is viewing, managers vs ICs | `user` |
| CSV and email exports | `downloads` |
| Files | links to Drive in the MVP, `assets` later |

Section 8 covers the limits: data syncs when someone opens the page, not in the background, and each viewer only sees what their own connectors allow.

### Sources

| In scope | Removed for now |
|---|---|
| Salesforce, Mitti (Periscope), Google Drive, Gmail, Google Calendar, Gong (through Glean), Slack, Claude, Confluence, Jira, Trumpet | Zoom, Teams |

Section 4 covers the phasing, sync direction, and frequency for each source.

### Feature scope

The demo is five days away, so the MVP is a working vertical slice on real data for one COM, not the full platform.

| Feature | MVP (10 Dec) | Later | Out |
|---|---|---|---|
| Projects from AC Requests, read live from Salesforce. Types: Onboarding, Assisted Trial, Technical (integration), Content Design (CSI-10 scope) | ✅ | | |
| Per-user time zones (CSI-10 red flag on Rocketlane) | ✅ | | |
| Templates from the packaged offerings, with tier hour estimates and add-on task sets, e.g. Process Design (FB-1035, FB-1052) | ✅ | | |
| Scope meter: templates, dashboards, and credits used against included | ✅ | | |
| Project setup form: tier, use cases, rollout option, features in scope and after go-live, extra requests (R7). Pre-filled from the Salesforce AC Request, opportunity, and scope agreement; the COM only confirms and fills gaps. Field mapping in section 3. | ✅ | | |
| Plan generation with repeat rules, conditional tasks, and reduced effort in later waves (P8b) | ✅ | | |
| Project header: days to go-live, completion rate, red and amber counts, current phase (R7) | ✅ | | |
| Next steps and at-risk panels (R7) | ✅ | | |
| Auto "Ready" status, baseline, and delay in working days (P8b) | ✅ | | |
| Macro timeline (phases and milestones) for customer updates (R7) | ✅ | | |
| Tasks: list and Kanban | ✅ | | |
| Tasks: Gantt with dependencies and drag to edit (FB-1040, FB-1042, FB-1050, D32) | ✅ | | |
| Drag and drop in Kanban and list (D32) | ✅ | | |
| Tasks: planned and actual dates, named external assignees (FB-1030, FB-1047, FB-1048) | ✅ | | |
| RAID with unique IDs, plus RAG, RACI, and next steps (FB-1027) | ✅ | | |
| Linked RAID items (FB-1026) | | ✅ | |
| Customer view switch, email draft, "Copy MAP" for Trumpet (P4, D23) | ✅ | | |
| Direct Trumpet MAP push (I-35) | | ✅ | |
| Claude advisor: late-project recovery, proposed next steps, plan adaptation | ✅ | | |
| Timesheet, both modes: weekly by project (FB-1024) and weekly task grid (FB-1034). Default set per user, overridable per project. | ✅ | | |
| Signals: Claude proposes RAID, RACI, status, and date updates from calls and emails, with confidence and evidence; suggest only (5.25, D34) | ✅ | | |
| Reports made by Claude, rendered live in a Reports tab (5.26) | Stretch | ✅ | |
| Timesheet pre-filled by Claude from email, calendar, and Gong (FB-1059) | | ✅ | |
| Filters: multi-select, saved, by owner, plus a "My projects" shortcut (FB-1001, FB-1008, FB-1029, FB-1039, FB-1057) | ✅ | | |
| Calendar view | | ✅ | |
| Reports: quarterly created, open, and closed (FB-1002, FB-1020) | | ✅ | |
| Reports: capacity above 100% (FB-1028), capacity against demand (FB-1043) | | ✅ | |
| Reports: variance against template estimates (FB-1025) | | ✅ | |
| Drive folder link (FB-1051) | ✅ (link) | ✅ (sync) | |
| Tags (industry, skills) (FB-1044) | | ✅ | |
| Scenario planning (FB-1045) | | ✅ | |
| Customer login or collaboration | | | ❌ (Trumpet) |
| Raising or editing Salesforce tickets from the platform | | | ❌ (P1) |

## 1.6 Decisions log

| # | Date | Decision |
|---|---|---|
| D1 | 2026-12-05 | The design doc is written as Markdown files, as input for the Claude Code build. |
| D2 | 2026-12-05 | This is a personal Hackmas initiative, not a mandated replacement for the IDP. |
| D3 | 2026-12-05 | External stakeholders are named assignees with no login. The customer view is a switch for screen sharing, with exports for email and Trumpet. |
| D4 | 2026-12-05 | The timesheet supports both modes. The default is set per user and can be overridden per project. |
| D5 | 2026-12-05 | Zoom and Teams are removed from scope for now. |
| D6 | 2026-12-05 | ~~MVP demo date to confirm.~~ Superseded by D12. |
| D7 | 2026-12-05 | Mitti (Periscope) sync covers all useful org data, read only. |
| D8 | 2026-12-05 | Claude is an in-app advisor: late-project recovery, proposed next steps, and plan adaptation. |
| D9 | 2026-12-05 | Trumpet export targets the customer pod's Mutual Action Plan. In the MVP this is "Copy MAP"; the direct push is later (D23, I-35). |
| D10 | 2026-12-05 | Hosting is a Claude artifact for now. |
| D11 | 2026-12-05 | The UI follows the Mitti 2026 brand guidelines. |
| D12 | 2026-12-05 | The MVP demo is on 10 December 2026. |
| D13 | 2026-12-05 | The demo uses real customer data. No customer data is written into the page code; it lives in the shared database and comes from connectors. The artifact stays private until shared. |
| D14 | 2026-12-05 | Project tracker v2 is prior art for features only (R7). Its implementation is not reused. |
| D15 | 2026-12-05 | The setup form is pre-filled from Salesforce. The COM confirms and completes it. |
| D16 to D19 | 2026-12-05 | Roles and access. See section 2.11. |

## 1.7 Open questions

1. **Trumpet connector.** It is connected here, but its tools failed to load this session. I'll recheck before section 4.
