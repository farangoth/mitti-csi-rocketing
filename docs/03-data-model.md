# 03. Data model and source of truth

> CS&I Delivery Platform. Design document, section 3 of 10.
> Owner: Clément Savalle-Anthonioz. Status: Draft v0.1 (2026-12-05).
> Depends on: section 1 (P1, P6, P8, P8b), section 2, research notes R1 to R7.
> Salesforce evidence: AC Request object (`CSM_Requests__c`, 198 fields) and Opportunity schema, read 2026-12-05. Two live AC Requests checked (AC-17470, AC-17246).

---

## 3.1 What the Salesforce read showed

These findings shape the whole section.

1. **The tier is not on the AC Request.** It lives on the Opportunity (`Onboarding_Effort_Category__c`: Digital, Scaled, Foundation, Standard, Advanced, Bespoke). But it is **almost always empty**: of 529 UKIMEA deals closed won since 1 October 2026, only two have a value. The line items show platform products (e.g. "Core Enterprise"), not an implementation SKU.
2. **Most setup fields are empty in practice.** On both AC Requests checked, features, integration, training, SSO, and the Region field were blank. Dates, rollout type, pathway, and the onboarding contact were filled.
3. **Level 2 Region exists in two places:** `Opportunity.Region_Level_2__c` and `AC Request.Created_by_L2_Region__c`. The AC Request's own `Region__c` was blank on both records.
4. **Salesforce already has a RAG field** (`RAG_Status__c`: On Track, At Risk, Blocked) and a legacy stage field (`Customer_Stage__c`).
5. **Status values in use include "Won't Complete"**, which isn't in the current picklist. Mapping must tolerate unknown values. (FB-1023)

**Consequence:** pre-fill (D15) works for dates, rollout, contacts, and context, but **the COM will usually pick the tier and features themselves**. The setup form must show where each value came from, and make an empty Salesforce field a normal case, not an error.

## 3.2 Entities

```
Project ──┬── Use case (wave)
          ├── Phase (0 to 5) ── Group ── Task / Milestone ── Time entry
          ├── Person (named stakeholder)
          ├── RAID item
          ├── RACI entry
          ├── Next step
          ├── Comment
          └── Activity log entry, Snapshot

Template ── Template row        Add-on catalogue        Feature catalogue
User role, User settings, Saved filter        Salesforce cache
```

### Project

| Field | Notes |
|---|---|
| Key | AC Request number, e.g. `AC-17470`. Human-readable, used in all IDs below. |
| Type | Onboarding, Assisted Trial, Technical, Content Design. Manual projects: any type plus "Internal". |
| Offering and tier | Foundation, Standard, Advanced, Bespoke; Integration Design or Build (S, M, L); Content Design. |
| Account, Team, Opportunity, AC Request | Salesforce IDs, shown as links (P3). |
| Owner, members | Users (section 2.3). |
| Region L1, L2 | From Salesforce (3.4). |
| Status | Platform status (3.6). Salesforce status shown alongside. |
| RAG | Calculated, with optional override and reason (3.7). |
| Dates | Start. Then two **key dates**, go-live and handover, each with a target, a forecast, a baseline, and an actual (D39, section 3.4b). |
| Rollout | Single, staggered per use case, staggered per country. |
| Features | **Set per use case** (D37), see Use case. The project shows the union of its use cases' features, calculated. |
| Extra requests | Technical, Content Design, Partner, SSO, consolidation, bilingual support. |
| Scope allowance and usage | Templates, dashboards, add-on credits: included, planned, used (P8). |
| Modules on or off | RAID, RACI, RAG, Gantt, timesheet, files, next steps (P7). |
| Links | Salesforce, Periscope org, Drive folder, Trumpet pod, Slack channel, Jira ticket. |
| Context | Success criteria, pain points, deal context, promised functionality. Read from Salesforce, internal by default. |
| Archived | Never deleted (section 2). |

### Use case

| Field | Notes |
|---|---|
| Name, description | e.g. "Food safety checks in kitchens" |
| Solution pillar | Counts towards the tier (1, 2, 3, 4+ pillars, R2) |
| Wave | In a staggered rollout, each use case (or country) is a wave |
| Go-live target, forecast, baseline, and actual for the wave | Section 3.4b. The project go-live is the last wave's go-live. |
| **Features** (D37) | Per feature in the catalogue: in scope before go-live, after go-live, or not in scope |
| Templates and dashboards planned | Count per use case, adding up to the project's scope meter (5.17) |

### Phase and group

Phases are fixed: 0 Diagnose (read-only context), 1 Initiate, 2 Design, 3 Build, 4 Deploy, 5 Transition. Each phase per project has a planned start, end, and status (calculated). Groups sit inside a phase, e.g. "Handover AE to COM", "Kickoff".

### Task and milestone

| Field | Notes |
|---|---|
| Key | `AC-17470-T014`. Stable, never reused. |
| Type | Task or milestone. |
| Phase, group, wave | Wave is empty for tasks that run once. |
| Title, description | |
| Activity stream | From the methodology (R1). |
| Owner | A user or a named person. |
| Stream | COM, CSE, CDA, Partner, Customer. |
| Status | Not started, Ready, In progress, Blocked, Done, Cancelled. Ready is automatic (P8b). |
| Effort | Planned hours of Mitti work (R3); hours logged comes from time entries. Empty for customer-owned tasks. |
| Duration | Working days the task spans on the calendar. Drives scheduling (section 5.8). |
| Dates | Planned start and end, baseline end (saved once), actual start, actual end. |
| Delay | Working days between baseline and actual or forecast end. Calculated. |
| Predecessors | Task keys. |
| Internal | Hidden in customer view (section 2.6). |
| Deliverable link | URL, e.g. a Drive file. |
| Template source | Template row it came from, for the variance report later (FB-1025). |
| Blocked reason | Required when status is Blocked. |

### Person (named stakeholder)

Name, company, side (Mitti, customer, partner), role, email, source (Salesforce contact or user ID, or manual), active.

Roles reuse Trumpet's buyer personas for customers (Decision Maker, Economic Buyer, IT Decision Maker, Champion, Coach, Admin, Power User, End User, Operational Leader, plus Project Lead) and Mitti roles for internal people (AE, CSM, TA, COM, CSE, CDA, CSA, Partner). (R4)

### RAID item

| Field | Notes |
|---|---|
| Key | `R-01`, `A-01`, `I-01`, `D-01` within the project (FB-1027). |
| Type | Risk, Action, Issue, Decision. |
| Title, description, owner, due date, status | |
| Risk only | Probability, impact, mitigation. |
| Decision only | Decided by, decided on. |
| Linked tasks | Task keys (MVP). Links between RAID items come later (FB-1026). |
| Internal | Flag (section 2.6). |

### RACI entry

Row: a phase, group, milestone, or deliverable. Column: a person. Value: R, A, C, or I. One A per row is enforced.

### Next step

A short list per project of what happens next, for the header panel, emails, and the Trumpet MAP. A next step is either a **pinned task** or a **free-text item** with owner and due date. Claude can propose next steps; they're added only when the user accepts them.

### Time entry

User, week (Monday date), project, optional task, hours, note. Two input modes write the same record (D4): weekly by project leaves the task empty.

### Template and template row

Template: offering, tier, version, status (draft, published), owner.

Template row (the plan generator's source, from R1, R3, R7):

| Field | Notes |
|---|---|
| Key, level | Phase, group, task, milestone. |
| Title, description | Activity card fields: objective, process, entrance and exit criteria, collateral link (R1). |
| Owner team | COM, CSE, CDA, Customer, AE, CSM, Partner. |
| Effort | Hours per tier (R3). |
| Duration | Working days per tier. If empty: effort hours divided by eight, rounded up, minimum one day (D26). |
| Predecessors | Template keys. |
| Repeat | Once, per use case, per feature, first use case only, last use case only. |
| Condition | Only if a rollout type, a feature, or an extra request is in scope. |
| Later-wave effort | Percentage of first-wave effort, e.g. 50%. |
| Internal | Default flag for generated tasks. |

### Catalogues

- **Add-on catalogue:** name, credits (R2).
- **Feature catalogue:** name, default timing (before or after go-live), ticked by default (R7).

### System records

User role, user settings, saved filter (section 2), comment, activity log entry, snapshot (section 2.8), and the Salesforce cache (3.8).

## 3.3 Source of truth

| Data | Owner | Platform access | Refresh |
|---|---|---|---|
| Account, Team, Opportunity, AC Request fields | **Salesforce** | Read only, cached | On open, and on "Refresh" |
| Region L1 and L2 | **Salesforce** | Read only | On open |
| AC Request owner | **Salesforce** | Read only. Change shown as a banner (section 2.3). | On open |
| AC Request status and RAG | **Salesforce** | Read only, shown next to platform values | On open |
| Contacts and account team | **Salesforce** | Read once into named people, then edited here | On project start, then on demand |
| Org usage, seats, templates, users | **Periscope** | Read only | On open of the project page |
| Calls, call notes | **Gong** (through Glean) | Read only, linked | On demand |
| Emails, calendar events | **Gmail, Calendar** | Read only, linked. Drafts created only on request. | On demand |
| Files | **Drive** | Link to the client folder (MVP) | On demand |
| Customer-facing plan | **Trumpet** | Write MAP on confirmed push only | On push |
| Tasks, phases, milestones, dependencies | **Platform** | Read and write | Live |
| RAID, RACI, RAG, next steps | **Platform** | Read and write | Live |
| Time entries | **Platform** | Read and write | Live |
| Templates and catalogues | **Platform** | Read and write (managers) | Live |

The platform never writes to Salesforce in the MVP (P1). Section 4 covers each connector.

## 3.4 Salesforce to setup form mapping

**Request number format.** Salesforce writes the request name as `AC -17470` (a space before the hyphen). The platform key is `AC-17470`: the mapper strips the space. Salesforce RAG values carry an emoji (for example `🟢 On Track`); the mapper strips it before matching (On Track, At Risk, Blocked).

Badges in the setup form: **SF** (from Salesforce), **Edited**, **Missing** (empty in Salesforce, needs input).

| Setup field | Salesforce source | Fallback |
|---|---|---|
| Account | `Account__c`, `Account_Name__c` | |
| Team | `Team__c` | |
| Opportunity, AE | `Opportunity__c`, `Opportunity.OwnerId` | |
| Project owner | `OwnerId` | |
| Project type | `Request_Type__c`: Onboarding, Assisted Trial, Technical, Content Design | CS Engagement, TA Engagement, and Partner requests aren't projects in the MVP |
| Pathway | `Onboarding_Pathway__c` | Only 1:1 Onboarding gets a full plan. Digital and Scaled are shown but not planned in the MVP. |
| Tier | `Opportunity.Onboarding_Effort_Category__c`; `Integration_Build_Tier__c`; `ImplementationPlan__c` | Usually empty (3.1). Then: line items with an implementation SKU, then the scope agreement in Drive (stretch), then the COM picks. |
| Region L2 | `Opportunity.Region_Level_2__c` | `Team__c.DA_Level_2_Region__c`, then `Created_by_L2_Region__c` |
| Region L1 | `Opportunity.Region__c` | `Account_Region__c` |
| Contract signed | `Opportunity.CloseDate` (closed won) | For time to value, contract to go-live (ST-005) |
| Start date | `Onboarding_Start_Date__c` | `Date_Assigned__c` |
| Go-live target | `Target_Launch_Date__c` | `Preferred_Completion_Date__c`, else start date plus tier duration (8, 12, 16 weeks) |
| Handover target | No Salesforce field | Go-live target plus the Transition phase duration from the template (two weeks by default). The COM can edit it. |
| Rollout | `LaunchPlan__c`: Full Roll Out = single; Phased Roll Out = staggered | COM picks per use case or per country |
| Use cases | `Use_Case__c`, `Use_Case_Summary__c`, `Opportunity.Use_Case__c` | Free text. Claude proposes a split into use cases; the COM confirms. |
| Features | `CSMDetails_Features_utilisation__c` | Feature catalogue defaults |
| Extra request: Technical | `Integration_Request__c`, `Technical_worktype_requested__c`, `SSO__c`, `Link_to_Technical_Request_s__c` | |
| Extra request: Content Design | `Content_Design_Required__c`, `Content_Design_Owner__c`, `LessonCredit__c` | |
| Templates in scope | `Paid_Templates__c`, `No_of_Paid_Templates__c` | Tier allowance (R2) |
| Training | `Training__c`, `How_Many_Trainings__c`, `Key_areas_of_training__c` | Standard sessions per tier |
| Other flags | `Consolidation_Required__c`, `Bilingual_Support_Needed__c`, `Language_Requested__c`, `Data_Center__c` | |
| Customer contacts | `Onboarding_Contact__c`, `Main_Contact__c`, `Content_Contact__c` | |
| Stakeholders in free text | `Product_Champion_Information__c`, `Decision_Maker_Economic_Buyer_Informatio__c`, `IT_point_of_contact_Information__c`, `Additional_Stakeholders__c` | Claude extracts names and roles; the COM confirms each one. |
| Context (internal) | `Success_Criteria_Metrics__c`, `Customer_Pain_Points__c`, `DealContext__c`, `Promised_Functionality__c`, `Timing_Expectations_Go_Live_Date__c`, `Organization_structure_hierarchy__c` | |
| ARR (internal) | `Team_ARR__c`, `Account_ARR__c` | |
| Jira link | `Link_to_Jira__c` | |
| Mitti org ID (Periscope) | `Team__c.Role_ID__c`, data centre `Team__c.Product_Data_Centre__c` | |
| Trumpet pod | `Team__c.Trumpet_Pod_Edit_URL__c` | Empty if no pod yet: show "No Trumpet pod" |
| CSM | `Team__c.CSM_Assigned_Name__c`, `CSM_Assigned_Email__c` | |
| Handover | `Handover_Status__c`, `Rejection_Reason__c` | Shown on the Initiate phase |

## 3.5 Template to plan

When a COM starts a project, the plan generator:

1. Picks the template for the offering and tier.
2. Keeps rows whose condition matches the setup (rollout, extra requests), and, for feature conditions, **the features of each use case** (D37).
3. Repeats rows per use case, and per feature **within each use case that has it**, applying later-wave effort. A feature used by two use cases gets its configuration task once (first use case) and its training or rollout task per use case.
4. Copies effort for the tier, owner team, internal flag, and predecessors (template keys become task keys).
5. Schedules from the start date: predecessors plus effort, working days in the owner's time zone.
6. Saves each task's end as its baseline.
7. Compares the forecast go-live with the target and shows the gap before the COM confirms.

The COM reviews the generated plan and confirms. Nothing is saved until then.

## 3.6 Status mapping

**Platform project status:** Intake, Active, On hold, Closing, Closed, Cancelled.

| Salesforce `Status__c` | Platform status |
|---|---|
| New, Reviewing | Intake |
| Working, Plan, Build, Testing, Training, Deploy | Active |
| On-Hold, Waiting on Customer | On hold |
| Review & sign-off | Closing |
| Closed | Closed |
| Won't Complete | Cancelled |
| Any unknown value | Shown as is, flagged for review |

Rules:
- The platform status starts from Salesforce, then the COM moves it in the platform.
- When the two disagree, a **mismatch badge** shows both values. Example: closed in the platform, still Working in Salesforce. The badge links to the AC Request (P1).
- **Stale flag** (P6, FB-1028): Salesforce status is New, Working, or another open value, and the go-live target is in the past.
- The current **phase** is calculated from tasks: the earliest phase with unfinished, non-cancelled tasks. Salesforce's `Customer_Stage__c` is legacy and only shown for reference.

## 3.4b Key dates: forecast vs target (D39)

Two dates matter most to the customer and to managers: **go-live** and **handover to the CSM**. Each one has four values.

| Value | Meaning | Set by | Changes |
|---|---|---|---|
| **Target** | The date we committed to | Salesforce (go-live) or the setup form (handover) | Only by the COM, with a reason, logged |
| **Forecast** | The date the plan says we'll reach it | Calculated: planned end of the milestone ("Go-live: {use case}", "Handed over to the CSM") | Every time the plan moves |
| **Baseline** | The first forecast, saved at project creation | Plan generator | Only by a manager re-baseline (5.8) |
| **Actual** | The date it happened | The milestone is marked done | Once |

**Gap** = forecast (or actual, once done) minus target, in working days. Positive means late. Shown everywhere as "Forecast 14 Feb, target 1 Feb, 9 days late".

In a staggered rollout, each wave has its own go-live values; the project go-live is the last wave's. Handover is always once per project.

## 3.7 RAG rules

Calculated per project, per phase, and per task.

| RAG | Task | Project |
|---|---|---|
| 🔴 Red | Blocked, or past planned end and not done | Any red milestone, or the go-live or handover gap is more than five working days |
| 🟠 Amber | Due within three working days and not started, or a predecessor is late | Any amber milestone, or the go-live or handover gap is one to five working days, or more than two red tasks |
| 🟢 Green | Everything else | Everything else |

- The COM can override the project RAG with a reason. The override shows who set it and when, and expires after 14 days unless renewed.
- Salesforce `RAG_Status__c` is shown next to the platform RAG. A mismatch is highlighted, not corrected.
- Its values carry an emoji ("🟢 On Track"). The sync strips the emoji and maps the words to the platform RAG, so the UI shows a Shift UI badge, never the emoji (7.12).
- Thresholds are platform settings, so managers can tune them.

## 3.8 Storage

All platform data lives in the artifact's shared database. Per-user data is in each user's private area.

```
projects/{projectKey}
projects/{projectKey}/usecases/{id}
projects/{projectKey}/tasks/{taskKey}
projects/{projectKey}/people/{id}
projects/{projectKey}/raid/{raidKey}
projects/{projectKey}/raci/{rowId}
projects/{projectKey}/nextsteps/{id}
projects/{projectKey}/comments/{id}
projects/{projectKey}/log/{id}
projects/{projectKey}/snapshots/{id}
projects/{projectKey}/signals/{id}        (5.25: excerpt, source link, proposed change, confidence, state)
reports/{reportId}                        (5.26: report definitions)
time/{userId}/weeks/{weekStart}
```

**Paths as built (2026-12-05).** The list above is the design. These are the paths the code writes, where they differ or add to it:

```
projects/{key}/tasks/{taskKey}/comments/{id}   internal comments (replaces projects/{key}/comments)
projects/{key}/tasks/{taskKey}/links/{id}      https links on a task (D51)
projects/{key}/meta/signals                    { lastScan }
projects/{key}/log/{id}                        the activity log, shown on the Activity tab
templates/{id}, templates/{id}/rows/{key}      the live template and its rows
templates/{id}/versions/{n}                    a copy of each earlier version (D48)
personalSets/{userId}/sets/{id}                task sets saved by a person (D50)
directory/{userId}                             { name, sfId }, so a manager can pick a person (D47)
timeExports/{id}                               who exported whose time, and when (D49)
roles/{userId}                                 { role, active, name, setBy, setAt }. Owner-write.
```

Database rules declared on the artifact: `roles`, `settings`, and `templates` are readable by any viewer and writable by the owner only. Everything else uses the default (any signed-in viewer reads and writes), and the app checks roles. Task and RAID keys are numbered after every key ever used, archived ones included (D52).

```
templates/{templateId}
templates/{templateId}/rows/{rowKey}
catalogues/addons, catalogues/features
roles/{userId}
settings/platform
cache/sf-{acRequestId}
data/users/{userId}/...        (private: settings, saved filters, drafts)
```

Rules for the Salesforce cache:
- Only the fields in 3.4 are stored, with the time they were read and who read them.
- Customer data is never written into the page code (D13).
- Each viewer's connector refreshes the cache when they open a project. Older data shows its age, e.g. "Salesforce data from 2 days ago".

## 3.9 Traceability

| Feedback | Covered by |
|---|---|
| FB-1007 Missing information per ticket | 3.4 mapping, 3.2 Project context |
| FB-1009 Click into the AC Request | 3.2 Project links |
| FB-1013 Phases all full or all empty | 3.6 phase calculated from tasks |
| FB-1023 Won't Complete shown as Not Started, wrong region | 3.6 mapping, 3.4 Region L2 |
| FB-1025 Variance against template estimates | 3.2 Task template source, effort fields |
| FB-1027 Unique RAID IDs | 3.2 RAID key |
| FB-1028 Stale Salesforce statuses | 3.6 stale flag |
| FB-1030 Planned and actual dates on tasks | 3.2 Task dates |
| FB-1035 Templates with importable task sets | 3.2 Template, 3.5 |
| FB-1046, FB-1058 Methodology stages and activities | 3.2 Phase, Template row |
| FB-1050 Dependencies | 3.2 Task predecessors |

## 3.10 Decisions

| # | Decision |
|---|---|
| D20 | When Salesforce has no tier, the COM picks it. Flagging missing tiers to the AE or manager is an improvement (I-01). |
| D21 | The mapping follows the current AC Request schema. Aligning with the CSI-102 redesign is an improvement (I-02). |
| D22 | Digital and Scaled pathways are out of MVP plan generation. They're listed but not planned (I-03). |

## 3.11 Resolved

- **Periscope org link:** `Team__c.Role_ID__c` (e.g. `role_6eb0…`), checked on both Teams. The Team record also holds the Trumpet pod URL and the CSM.
