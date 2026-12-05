# 05. Feature specifications

> CS&I Delivery Platform. Design document, section 5 of 10.
> Owner: Clément Savalle-Anthonioz. Status: Draft v0.1 (2026-12-05).
> **Built state:** this section is the design. Where the build differs, or a feature is not built, `14-coverage.md` says so. Decisions D44 to D52 record the differences.
> Depends on: sections 1 to 4. Feature scope as in section 1.5. "Later" items are in `99-improvements.md`.

---

## 5.1 Screen map

```
Home (My work)
Projects ── Project ──┬── Overview
                      ├── Plan (List · Kanban · Gantt · Timeline)
                      ├── RAID
                      ├── RACI
                      ├── People
                      ├── Time
                      ├── Links
                      └── Activity
My tasks
Timesheet
Reports (5.26)
Team (managers)
Templates
Settings
```

The project Overview also has a **Signals** panel (5.25), with badges on affected RAID items, RACI cells, and tasks.

**Always available (top bar):** search (projects, tasks, people), "My projects" shortcut (FB-1039), Refresh with data age, customer view switch (on a project page), Claude advisor panel (Mitti AI icon), user menu.

Modules switched off for a project (P7) hide their tab.

## 5.2 Home (My work)

The landing page (section 2.7). Four blocks, in this order:

| Block | Content |
|---|---|
| **Start a project** | My AC Requests in Salesforce that aren't projects yet: account, type, start date, go-live target. Button: "Start project". Hidden when empty. |
| **My projects** | One card per active project: account, RAG, days to go-live, completion, current phase, next milestone. Ordered by RAG (red first), then go-live date. |
| **My tasks** | Overdue, due this week, and Ready, across all projects. Inline status change. |
| **Customer meetings** | Next 7 days from Calendar, matched to projects (4.4). |

Internal viewers see "Projects I follow" instead of "Start a project".

## 5.3 Projects list

A table of all projects (D19).

| Element | Spec |
|---|---|
| Columns | Key, account, type, tier, owner, region (L2), phase, status, RAG, go-live (forecast vs target, with the gap), handover (forecast vs target, with the gap), days to go-live, completion, flags |
| Flags | Status mismatch with Salesforce, stale, RAG override, owner changed (3.6, 3.7, 2.3) |
| Default view | My projects, not closed (FB-1011). One click shows everyone's. |
| Filters | Multi-select on region, owner, type, tier, status, phase, RAG (FB-1001, FB-1057). Filters never reset when you click into a row (FB-1003). |
| Saved filters | Name and save the current filters; pick one as default (FB-1029). |
| Sort | Any column. |
| Export | CSV of the rows shown (P5). |
| Row click | Opens the project. Salesforce icon opens the AC Request (FB-1009). |

## 5.4 Starting a project

### Step 1: setup form

Opened from "Start project". Pre-filled from Salesforce (D15, section 3.4). Each field shows a badge: **SF**, **Edited**, or **Missing**.

| Section | Fields |
|---|---|
| Account | Account, Team, Opportunity, owner, members, region (read only except members) |
| Offering | Type, offering, tier (COM picks if Missing, D20) |
| Dates | Start date, go-live target (suggested from tier duration if Missing), handover target (go-live target plus the Transition duration, editable) (D39) |
| Use cases | List of use cases, each with an optional wave. Claude can propose a split from the Salesforce text; the COM accepts or edits. |
| Rollout | Single, staggered per use case, staggered per country |
| Features | **Per use case** (D37): a grid with one row per feature and one column per use case. Each cell: before go-live, after go-live, or not in scope. Defaults from the feature catalogue; Salesforce features (if any) pre-fill every use case. |
| Extra requests | Technical, Content Design, Partner, SSO, consolidation, bilingual |
| Scope | Templates, dashboards, and add-ons with credits; allowance for the tier shown alongside |
| Modules | RAID, RACI, RAG, Gantt, timesheet, files, next steps (all on) |
| Stakeholders | From Salesforce contacts, plus Claude extraction from free-text fields. Each one confirmed or removed. |

Validation: tier, start date, go-live target, handover target (on or after go-live), and at least one use case are required. Add-on credits over the tier allowance show a warning, not a block: "12 credits selected, Standard includes 8. Raise a change request or adjust."

### Step 2: plan preview

The plan generator (3.5) runs and shows:
- The generated plan as a list, by phase and group.
- Totals: tasks, Mitti effort in hours.
- **Key dates** (3.4b): go-live and handover, each as forecast vs target with the gap, per wave for staggered rollouts. "Go-live: forecast 14 Feb, target 1 Feb, 9 days late." With suggestions: shorten durations, move the start, or accept.

The COM can edit rows here before confirming. Nothing is saved until "Create project".

### Step 3: created

The project opens on Overview. The activity log records who created it, from which AC Request, and with which template version.

### Manual project (managers only)

Same form, without the Salesforce pre-fill. A banner shows "Manual project, not linked to an AC Request" (FB-1014). It can be linked to an AC Request later.

## 5.5 Project overview

| Block | Content |
|---|---|
| **Header** | Account, key, type, tier, owner. **Two key date tiles** (3.4b): "Go-live" and "Handover", each showing forecast vs target and the gap in working days, colored by RAG; hover shows baseline and actual. Then days to go-live, completion rate, current phase, red and amber task counts, RAG with override indicator (R7). Salesforce status and RAG beside the platform values. |
| **Next steps** | Up to five items: owner, due date, RAG (5.12). |
| **At risk** | Red and amber tasks: owner, due date, reason. |
| **Timeline** | Macro view: phases and milestones, with today, and the go-live and handover targets. |
| **Scope meter** | Templates, dashboards, add-on credits: included, planned, used (5.17). |
| **Links** | Salesforce (AC Request, Opportunity, Team), Periscope, Drive, Slack, Trumpet, Confluence, Jira, Gong (4.4). |
| **Mitti org** | Periscope card: seats used against bought, users, last active, SSO, templates in org. |
| **Meetings and calls** | Next and last customer meetings (Calendar), last calls (Gong). |
| **Context** (internal) | Success criteria, pain points, deal context, promised functionality, ARR. |

## 5.6 Plan views

All four views share the same filters: owner, stream, status, phase, wave, internal or customer-visible. Filters are kept when switching views.

### List (default)

- Tree by phase, then group, then task. Phases and groups show progress and dates.
- **Inline editing** of title, owner, status, dates, duration, effort, and predecessors, like a spreadsheet: click a cell, type, Enter (FB-1042).
- Add a task under a group, or a group under a phase. Reorder by dragging within a group.
- Import a task set: an add-on template (e.g. Process Design) is added as a group into the chosen phase (FB-1035).
- Archive instead of delete. "Show archived" brings archived rows back as greyed out.

### Kanban

- Columns: Not started, Ready, In progress, Blocked, Done.
- Card: title, owner, due date, phase, RAG dot.
- Optional swimlanes by phase or owner.
- Drag to change status. Dragging to Blocked asks for a reason. Dragging to Done stamps the date.

### Gantt (drag to edit, D32)

- Bars per task, rows grouped by phase and group. Milestones as diamonds.
- Dependency arrows. Baseline shown as a thin ghost bar under the current bar, so slippage is visible.
- Today line, plus a target line for go-live and one for handover. Each key milestone shows its forecast diamond; when it sits after its target line, the gap is drawn in red or amber (3.7).
- Zoom: days or weeks.
- **Drag a bar** to move a task; **drag its right edge** to change its duration. Dates snap to working days. Successors move with it (5.8), shown as a preview while dragging (FB-1042).
- Dragging a task before the end of a predecessor is refused, with a message naming the predecessor.
- Done tasks can't be dragged. Every drag can be undone (7.6).
- Click a bar to open the task. Keyboard alternative: select a bar, then arrow keys move it by one day (accessibility, 7.7).

### Timeline (macro)

- Phases and milestones only, by weeks. Designed for customer updates (R7) and safe in customer view.

## 5.7 Task detail

Opens in a side drawer from any view.

| Area | Content |
|---|---|
| Header | Key, title, status, RAG, internal flag |
| Planning | Phase, group, wave, owner, stream, duration, effort, planned start and end, baseline end, actual start and end, delay |
| Dependencies | Predecessors and successors, with their status |
| Detail | Description, objective, process steps, entry and exit criteria, collateral links (from the template, R1) |
| Deliverable | Link |
| Time | Hours logged by person |
| Comments | Thread, each comment marked internal or customer-visible |
| Activity | Changes to this task |

**Status rules:**

| Change | Rule |
|---|---|
| Not started → Ready | Automatic when all predecessors are Done or Cancelled (P8b). |
| Ready → Not started | Automatic if a predecessor is reopened. |
| Any → Blocked | Reason required. Shown in the at-risk panel. |
| Any → Done | Actual end stamped today (editable). Successors are rescheduled (5.8). |
| Any → Cancelled | Reason required. Counts as done for successors. Excluded from completion rate. |

## 5.8 Scheduling rules

1. **Working days:** Monday to Friday, in the owner's time zone (2.12). Public holidays are later.
2. **Start** = the latest of: the project start date, the end of every predecessor, and a typed earliest start.
3. **End** = start plus duration in working days.
4. **Baseline** = the first planned end, saved when the project is created or the task is added. A manager can re-baseline the whole project with a reason, which is logged.
5. **Rescheduling:** when a task's end moves (done late or early, or dates edited), all successors move with it. Tasks already In progress or Done keep their actual dates.
6. **Forecast go-live** = the planned end of the go-live milestone. **Forecast handover** = the planned end of "Handed over to the CSM". Both are compared with their targets (3.4b).
7. **Delay** = working days between baseline end and actual or planned end. Positive means late.
8. **Completion rate** = done tasks (by effort, falling back to count) over all non-cancelled tasks.

## 5.9 RAID

- Table with tabs or a filter for Risks, Actions, Issues, Decisions. Keys `R-01`, `A-01`, `I-01`, `D-01` (FB-1027).
- Columns: key, title, owner, due date, status, linked tasks, internal flag. Risks add probability, impact, score (probability times impact, 1 to 25), and mitigation.
- Risks with a score of 15 or more are red, 8 to 14 amber, in the project RAG's at-risk panel.
- Issues can be raised from a Blocked task in one click, with the task linked.
- Export CSV (FB-1033, FB-1041).

## 5.10 RACI

- Rows: phases and milestones by default; deliverables can be added.
- Columns: people on the project, Mitti and customer.
- Each cell: R, A, C, I, or empty. One A per row is enforced, with a warning when a row has no A.
- Pre-filled from the template's owner teams, mapped to the project's people (e.g. Owner team COM → the project owner as R).
- Customer-visible by default. Export CSV.

## 5.11 People

- Two lists: **Mitti team** and **Customer**.
- Fields: name, company, role, email, active (3.2).
- "Import from Salesforce" refreshes contacts and the account team (4.3). New contacts are suggested, never added automatically.
- "Extract with Claude" reads the free-text stakeholder fields and proposes people with roles (4.3).
- A person can't be removed if they own open tasks; archive them instead, and reassign their tasks.

## 5.12 Next steps

- Up to ten items per project; the top five show on Overview.
- Sources: a **pinned task**, a **free-text item** (owner, due date), or a **Claude proposal** the user accepted.
- Pinned tasks update themselves: when the task is done, the next step is ticked.
- Order by drag. Each has a customer-visible flag.
- Used by: email summary, Copy MAP, customer view.

## 5.13 Customer view

As specified in section 2.6. In the UI:
- A switch in the project header: "Customer view".
- When on: a Spark (#FFC800) banner across the top with Baseline text, "Customer view is on. Internal information is hidden."
- The navigation to other projects, the project list, search, and Team are disabled.
- The Plan defaults to the Timeline view.
- Both key date tiles stay: the customer sees forecast vs target for go-live and handover. Baseline and the internal RAG reason are hidden.
- The switch stays on when moving between tabs of the same project, and turns off when leaving the project.

## 5.14 Exports

| Export | Format | Content |
|---|---|---|
| Project list | CSV | Rows as filtered |
| Tasks, RAID, RACI, people, time | CSV | Per project, all columns, internal flag included |
| Email summary | Gmail draft | Greeting, status in one sentence, RAG, go-live and handover (forecast vs target), next steps, upcoming milestones, RACI owners, sign-off. Customer view rules apply. Opens in Gmail for review. |
| Copy MAP | Clipboard text | Phases as groups; next steps and milestones as steps with owner and date (D23) |
| Overview print | Browser print to PDF | Overview in customer view, with the Mitti endorsement logo |
| Import tasks | CSV | Template columns; preview before import (FB-1036) |

CSV files are offered through the artifact's download capability, so the viewer confirms the save.

## 5.15 Timesheet

One screen, one week at a time, in the user's time zone. Week navigation, "Copy last week", and a total against weekly capacity (40 hours for everyone, D29). Totals above capacity are shown as they are, not capped (FB-1028).

**Mode A: weekly by project** (FB-1024)

| Project | Mon | Tue | Wed | Thu | Fri | Total |
|---|---|---|---|---|---|---|
| AC-17470 HEX Group | 1 | 2 | | 1.5 | | 4.5 |

Rows: the user's active projects, plus "Add project". One number per day.

**Non-project rows**, always shown below the projects (TT-001): Admin, Internal initiatives, Training and enablement, Leave. They count towards the weekly total, so capacity reflects the whole week.

**Mode B: weekly task grid** (FB-1034)

Same grid, with tasks as rows, grouped by project. A filter bar picks which tasks show: assigned to me, incomplete, due or past due this week. Filters can be saved.

**Rules:**
- The default mode is set per user, and can be overridden per project (D4). On a project set to Mode B, Mode A shows that project's row as "split by task".
- Hours are entered in steps of 0.25.
- Only the person can edit their time (section 2.2).
- No approval flow in the MVP.
- Time logged per task feeds the task's "hours logged" and, later, the variance report (I-16).

## 5.16 Templates

**Library:** list of templates by offering and tier, with version, status (draft or published), owner, and last updated.

**Editor** (managers and admin):
- A table of template rows with the fields in 3.2: level, phase, group, title, owner team, effort per tier, duration per tier, predecessors, repeat, condition, later-wave effort, internal, milestone, activity card fields, collateral link.
- "Preview with sample setup": runs the generator with a chosen tier, rollout, and features, to check the result.
- Publishing creates a new version. Projects keep the version they were created from.

**Personal templates:** any user can save a project's plan as a personal template. Only managers can publish it to the library.

**Add-on task sets:** templates of type "add-on" (e.g. Process Design, UAT Support, Lone Worker), importable into a project as a group (FB-1035).

**MVP seed:**

| Template | Source |
|---|---|
| Implementation Foundation, Standard, Advanced | R1 activities, R3 hours, R7 structure (groups, repeat rules, conditions). Task names follow section 12 (D38). |
| Integration Design, Integration Build (S, M, L) | R1 integration activities, with durations only. A CSE adds effort hours in the template editor (D28). |
| Content Design | R1 content design activities, with durations only. A CDA adds effort hours (D28). |
| Assisted Trial | COM-owned (D27). Drafted from the Assisted Trial Kick-Off collateral and the trial pages in Confluence, then confirmed by a COM. |
| Add-ons | R2 catalogue, one task set per add-on |

## 5.17 Scope meter

| Line | Included | Planned | Used |
|---|---|---|---|
| Templates | Tier allowance (3, 5, 8) | From setup | Count of template-build tasks done |
| Dashboards | Tier allowance (2, 3, 4) | From setup | Count of dashboard tasks done |
| Add-on credits | Tier allowance (4, 8, 12) | Credits of add-ons selected | Credits of add-on groups done |
| Training sessions | One per standard topic | From setup | Training tasks done |

- Over allowance: amber when planned exceeds included, red when used exceeds included.
- A link to the Change Request template (R1) shows when anything is over.
- Internal only.

## 5.18 Claude advisor

A side panel, opened from the Mitti AI icon on a project. It offers five actions:

| Action | What it does | Output |
|---|---|---|
| **Recover a late project** | Looks at the forecast gap, the critical path, blocked tasks, and open risks. | Two or three recovery options, each with its trade-off and the exact plan changes. |
| **Propose next steps** | Uses the plan, RAID, and recent calls and emails. | Up to five next steps with owner and due date. |
| **Adapt the plan** | The user describes a change in plain words, e.g. "Customer delays Build by two weeks" or "Add a second use case for warehouses". | A list of plan changes. |
| **Draft a customer update** | Uses customer-visible data only. | Email text for the Gmail draft. |
| **Check scope** | Compares the plan and requests with the tier allowance. | What's in scope, what's over, and whether a change request is needed. |

**How suggestions are applied:**
- Each suggestion lists its changes as a preview: "Move T014 end from 12 Jan to 19 Jan", "Add task 'UAT sign-off' in Deploy".
- Each change has its own Apply button, plus "Apply all". Nothing changes without a click, for advisor suggestions and signals alike (D34).
- Applied changes are logged as "Applied from Claude suggestion" with the user's name.

**Guardrails in every prompt:**
- Follow the methodology phases and the offering's inclusions. Flag anything out of scope instead of planning it silently.
- Never invent dates the customer committed to. Mark assumptions clearly.
- Use plain, warm language for anything customer-facing (P9 and the tone guidelines).
- Use only data the platform passes in. Say when information is missing.

Prompt structure and the output format are in section 8.

## 5.19 Team (managers)

| Block | Content |
|---|---|
| People | Active CS&I users in the manager's regions: role, active projects, red projects, tasks due this week |
| Workload | Planned hours from tasks over the next four weeks, per person, against capacity. Not capped at 100%. |
| Unassigned | AC Requests in the manager's regions with no owner (`Is_Unassigned__c`), as a count and a list with Salesforce links |
| Projects | The projects list, filtered to the manager's regions |

Full capacity and demand reports are later (I-15).

## 5.20 Settings

| Area | Who | Content |
|---|---|---|
| My settings | Everyone | Section 2.7, plus time zone |
| Roles | Admin | Section 2.5: people, roles, regions, active |
| Platform | Admin | RAG thresholds, default working hours per day, catalogues (features, add-ons) |
| Connectors | Everyone | The first-visit checklist (2.5b), at any time |

## 5.21 Notifications

None in the MVP, apart from in-app badges: counts on My tasks and Home. Slack notifications are later (I-32).

## 5.22 Copy and content rules

- Plain, complete sentences, ending with periods. No em dashes (P9, FB-1019).
- US English, sentence case, Oxford commas. "SafetyCulture" and "Mitti" written exactly so.
- Dates written "12 Jan 2027" in the UI; ISO in CSV.
- Every empty state says what will appear and how to get it, e.g. "No risks yet. Add one when something could delay go-live."
- Every error says what happened and what to do next, e.g. "Couldn't reach Salesforce. Showing data from 2 hours ago. Try Refresh."

## 5.23 Traceability

| Feedback | Covered by |
|---|---|
| FB-1001, FB-1057 Multi-select filters | 5.3, 5.6 |
| FB-1003 Filters reset when clicking | 5.3 |
| FB-1008 Filter by owner everywhere | 5.3, 5.6 |
| FB-1011 Default not complete | 5.3 |
| FB-1012 Star rating | Not included |
| FB-1013 Phases all full or empty | 5.6 phase progress from tasks |
| FB-1017 Filter button does nothing | 5.6 shared filters |
| FB-1018 Duplicate tasks | 5.4 plan preview; repeat rules label waves |
| FB-1024, FB-1034 Timesheet | 5.15 |
| FB-1026 Linked RAID | 5.9 links to tasks; RAID-to-RAID later (I-11) |
| FB-1027 RAID IDs | 5.9 |
| FB-1028 Capacity above 100% | 5.15, 5.19 |
| FB-1029 Saved filters | 5.3, 5.15 |
| FB-1030 Planned and actual dates | 5.7 |
| FB-1031, FB-1033, FB-1036, FB-1041 Export and import | 5.14 |
| FB-1035 Templates and task sets | 5.16 |
| FB-1039 Quick access to My projects | 5.1, 5.2 |
| FB-1040, FB-1049 Simple Gantt | 5.6 |
| FB-1042 Easy date editing | 5.6 List inline editing |
| FB-1046, FB-1058 Methodology stages | 5.16 seed |
| FB-1047, FB-1048 Stakeholders as assignees | 5.11 |
| FB-1050 Dependencies | 5.7, 5.8 |
| FB-1052 Milestones on the timeline | 5.6 |

## 5.24 Decisions

| # | Decision |
|---|---|
| D26 | A person has eight hours of active work per working day (40 per week, D29). Default duration when a template row has none: effort hours divided by eight, rounded up to whole working days, minimum one day. The R3 figure of about four hours per week is the average load per project, not a duration rule. |
| D27 | Assisted Trial is COM-owned. Its template is drafted from existing COM collateral and confirmed by a COM. |
| D28 | Integration and Content Design templates ship with durations only. A CSE and a CDA add effort hours in the template editor. |
| D29 | Weekly capacity is 40 hours for everyone. |

## 5.25 Signals: Claude updates RAID, RACI, and dates from calls and emails

On each project page, Claude reads recent customer calls and emails and proposes updates to **RAID, RACI, and dates**, each with a confidence level and the evidence behind it.

### What it detects

| Signal in a call or email | Proposed update | Example |
|---|---|---|
| A date moves | `move_dates` on a task or milestone | "Can we push the go-live to mid-March?" |
| A new problem or concern | `add_raid` Risk or Issue | "Our IT team hasn't approved SSO yet." |
| Something agreed | `add_raid` Decision | "We'll go with one template per site." |
| Someone commits to do something | `add_raid` Action, or a next step | "I'll send the user list by Friday." |
| A role changes | RACI change, or a new person | "Sarah will be the project lead from now on." |
| A task is confirmed done | Task status to Done | "We finished the admin training." |

### Confidence

| Level | Rule | Example |
|---|---|---|
| **High** | Explicit statement, clear owner or date, said by someone with authority on it | "Go-live moves to 15 March." (customer project lead) |
| **Medium** | Clear intent, but missing a detail (owner, exact date) or said tentatively | "We'll probably need another two weeks." |
| **Low** | Implied or speculative | "IT might be an issue later." |

Claude also gives a score from 0 to 1, shown on hover. Low-confidence signals are hidden by default ("Show 3 low-confidence signals").

### Evidence

Every signal shows: the source (Gong call or email), date, speaker, a **short excerpt** (one or two sentences), and a link to the source. Claude must cite its evidence; a signal without evidence is dropped.

### When it runs

- **On project open**, if there are calls or emails newer than the last scan. Otherwise the last results are shown.
- **"Scan now"** button for an immediate check.
- Sources: Gong calls through Glean (anyone's), and emails from the **viewer's own Gmail** that include the customer's domain (4.3). Emails are only read for the person viewing.
- Window: 14 days back on the first scan, then everything since the last scan.

### How updates are applied

**Suggest only (D34).** Signals appear in a "Signals" panel on the project page and as badges on the affected RAID, RACI, or task. Each has Accept, Edit, and Dismiss. "Accept all high" applies all high-confidence signals in one click, after a preview. Nothing is applied without a click. Auto-apply is improvement I-47.

Rules:
- **Customer-visible changes** (milestone and go-live dates, customer-visible RAID items, RACI roles for customer people) are flagged "Customer-visible" and left out of "Accept all high"; each needs its own click.
- **Baselines never change** from a signal (5.8).
- **Duplicates are merged:** if a matching RAID item exists, the signal proposes an update to it, not a new item.
- **Dismissed signals stay dismissed** for that source.
- Applied signals are logged with the evidence link: "Applied from Gong call 3 Dec, confidence high".

### Data and privacy

- Only the excerpt, source link, and proposed change are stored (`projects/{key}/signals/{id}`), always internal.
- Full transcripts and email bodies are never stored in the platform.
- Excerpts follow the customer view rules: never shown in customer view.

## 5.26 Reports made by Claude

Reports can be created by Claude, either **in a claude.ai chat** or **from inside the platform**, and are shown in a **Reports** tab in the platform.

### How it works

1. The user asks for a report, in a chat with Claude ("Show EMEA projects by phase, with days late, for this quarter") or in the platform's Reports tab ("New report with Claude").
2. Claude reads the platform's data (in a chat: through the artifact database; in the platform: the data on screen) and writes a **report definition** to the platform (`reports/{id}`).
3. The platform renders the report itself, with its own charts and tables, using **live data** every time it opens.

So Claude is used once, to design the report. Viewing it costs nothing and is always up to date (FB-1031 concern about Claude cost).

### Report definition

| Part | Content |
|---|---|
| Title, description, owner, created by Claude or user | |
| Data | Collection (projects, tasks, RAID, time), filters, group by, measure (count, sum of hours, average days late) |
| Visual | Table, bar, line, or KPI tile |
| Filters exposed | Region, owner, type, tier, time frame (6.2) |
| Narrative | Optional short text written by Claude, marked as a snapshot with its date |
| Sharing | Personal or published to the team (managers publish) |

The platform validates every definition: only known collections, fields, and visual types are accepted. Unknown parts are rejected with a message.

### Rules

- Reports follow 6.2: the region filter applies everywhere, every number links to its list, same records as the lists.
- Reports are internal; never shown in customer view.
- A report can also be published by Claude as a **separate artifact** (for richer layouts). The platform then lists it in the Reports tab as a link, opening in a new tab. Embedding another artifact inside the platform is not assumed to work.
