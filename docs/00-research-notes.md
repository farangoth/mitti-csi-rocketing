# 00. Research notes

> CS&I Delivery Platform. Reference material for the design doc and the Claude Code build.
> Gathered 2026-12-05 through Glean (Confluence, Drive, Jira, Slack) and the attached files. Read only.

---

## R1. CS&I methodology

Source: [CSI Methodology Activities Inventory](https://docs.google.com/spreadsheets/d/1uxIxjnMfiqtAHxJyP8Lfgob19tlGcy_pVorZfUvMfBo) (owner Rebecca Critchley), [CSI Methodology deck](https://docs.google.com/presentation/d/11JqyK4ZNO46-TM8JY4glcGMxSawL3hFz), Jira CSI-3 and CSI-52.

**Phases:** 0 Diagnose (sales-owned), 1 Initiate, 2 Design, 3 Build, 4 Deploy, 5 Transition.

**Activity streams** (rows of the matrix): Project Management, Value Management, Solution Design & Build, Data & Integrations, Change & Enablement, Operational Readiness & Transition.

**Activities per offering type:**

| Phase | Onboarding | Integrations | Content Design |
|---|---|---|---|
| Initiate | Internal Sync (AE to COM), Kick off, Weekly Project Status Meeting/Updates | Internal Sync (AE to CSE), Kick-Off, Technical Qualification, Weekly Project Status Meetings | Internal Sync (AE to LXD), Kickoff Meeting |
| Design | Solution Scoping & Requirements Gathering | Design Workshop, Build Solution Design Document, Solution Design Walkthrough | Outlining & Lesson Credit Estimation |
| Build | Account Config (users, sites, groups, permissions), Template Creation & Config, Additional Content & Workflow Config | Solution Development & Testing, Solution Pilot Review & Feedback, Build Solution Verification Workbook | Content Build, Course QA |
| Deploy | Admin Training, Template Creation Training, Core Features Training, End User Training, Analytics Training, Solution Review, Pilot Readiness Check, Pilot Review & Feedback, Go-Live Readiness & Support | Go-Live Readiness, Hypercare, Post Go-Live Review | Walkthrough Session |
| Transition | Post Go-Live Review, Onboarding Wrap Up, CSM Handover | Build Handover Documentation, Knowledge Transfer Session, Engagement Wrap-Up, CSM + AE Handover | CSAT and Confidence Assessment, CSM Handover |

Optional onboarding extras: Project planning session, COM preparation of project plan, Workflow scoping call, Customer build workshop.

**Activity card fields** (use as the task template schema): Activity owner, Participants, Objective, Process info (steps), Suggested timeframe/effort, Examples/references, Entrance/exit criteria.

**Collateral per activity** (link from template tasks): Kick-Off Deck, CSM Handover deck, End User Training, Scope Agreement, RAID Log, Change Request, Technical Qualification Checklist, Solution Design Document, Solution Verification Workbook. Several are listed as "Doesn't exist" yet, e.g. Status Update Template, Go-Live Readiness Checklist, RACI Log.

## R2. Packaged offerings

Sources: [Implementation Offerings Overview](https://safetyculture.atlassian.net/wiki/spaces/GTMKB/pages/5719851066), [Mitti Packaged Offerings](https://safetyculture.atlassian.net/wiki/spaces/GTMKB/pages/5759270983), Foundation, Standard, Advanced service descriptions, [Scope Agreement Template](https://docs.google.com/document/d/1gMxYa4gLWlgE0rbBC7oXxNnkQhw5n8HaMFJEcnTRk8w), playbooks (Anthony Keogh, Dec 2026).

| | Foundation | Standard | Advanced | Bespoke |
|---|---|---|---|---|
| Solution pillars | 1 | 2 | 3 | 4+ |
| Duration | Up to 8 weeks | Up to 12 weeks | Up to 16 weeks | SOW |
| Templates included | 3 | 5 | 8 | SOW |
| Dashboards included | 2 | 3 | 4 | SOW |
| Add-on credits | 4 | 8 | 12 | SOW |
| Price (USD / GBP / EUR) | $0 if eligible | $8,000 / £4,250 / €5,000 | $14,000 / £7,500 / €8,500 | Custom |

- A standard template is up to 50 questions. A standard dashboard is up to six charts. Bigger ones consume extra units pro rata.
- Standard training sessions: Admin, Templates, Training, Actions & Heads Up, Analytics, End User. One hour each.
- Foundation uses a lightweight shared tracker. No full project plan or RACI expected.
- Integration offerings: Design, or Build (small, medium, large). CSE-owned, up to five weeks.
- Content Design: owned by the Content Design team, scoped in lesson credits.

**Add-on catalogue (credits):** Assets 1, Documents 1, Issues 1, Investigations 1, Training 2, Lone Worker 2, Contractor Management 2, Sensors 3, Additional Enablement Session 1, UAT Support 2, Process Design 3.

## R3. Task hour estimates per tier

Source: [Offering Tasks & Estimates - Onboarding](https://docs.google.com/spreadsheets/d/1evXgklKC8qfA9vSEL1o02E1Cu6E2ztT45a1H8tLlejg) (Anthony Keogh). COM hours. Seed data for templates and for the variance report (FB-1025).

| Phase | Task | Foundation | Standard | Advanced |
|---|---|---|---|---|
| Initiate | Internal Sync | 1 | 1 | 2 |
| Initiate | Kick Off Call | 2 | 2 | 2 |
| Initiate | Weekly Project Status Meeting/Updates | 4 | 6 | 16 |
| Design | Solution Scoping & Requirements Gathering | 2 | 2.5 | 5 |
| Build | Account Config (users, sites, groups, permissions) | 1.5 | 2 | 3 |
| Build | Template Creation & Config | 5 | 7.5 | 15 |
| Build | Additional Content & Workflow Config | 2 | 3 | 5 |
| Deploy | Admin Training | 1.5 | 1.5 | 1.5 |
| Deploy | Template Creation Training | 2 | 2 | 2 |
| Deploy | Core Features Training 1 | 1.5 | 1.5 | 1.5 |
| Deploy | Core Features Training 2 | - | 1.5 | 1.5 |
| Deploy | Core Features Training 3 | - | - | 1.5 |
| Deploy | End User Training | 1 | 1 | 3 |
| Deploy | Analytics Training | 1 | 1 | 1 |
| Deploy | Solution Review | 3 | 5 | 10 |
| Deploy | Pilot Readiness Check | - | 2.5 | 3 |
| Deploy | Pilot Review & Feedback | - | 2 | 3 |
| Deploy | Go-Live Readiness & Support | 2 | 2 | 3 |
| Transition | Post Go-Live Review | 1 | 2 | 2 |
| Transition | Onboarding Wrap Up | 1 | 2 | 2 |
| Transition | CSM Handover | 0.5 | 1 | 2 |
| | **Total** | **32** | **49** | **85** |
| | Average per week | 4.0 | 4.1 | 5.3 |

## R4. Trumpet

Sources: [Trumpet](https://safetyculture.atlassian.net/wiki/spaces/GTMKB/pages/6304531506), [Trumpet FAQs](https://safetyculture.atlassian.net/wiki/spaces/GTMKB/pages/6312788135), [Overview of Digital Rooms](https://safetyculture.atlassian.net/wiki/spaces/GTMKB/pages/6305088280), Jira CSI-118 "Trumpet for CS&I" (backlog, 2026-12-03).

- Launched 2026-11-23, replaces Highspot. COMs and CSEs have User seats.
- A **Customer Pod** is the post-sale digital room, run by the AE and CSM. Onboarding uses the "COM onboarding page" (Foundation, Standard, or Advanced variant).
- A **Mutual Action Plan (MAP)** is a shared checklist of tasks and milestones inside a pod. This is the export target for next steps.
- Trumpet has an MCP server (`https://trumpet.app/api/mcp`) with MAP tools: get, add, add group, add step, update. It is connected in this session, but its tools failed to load.
- Trumpet syncs with Salesforce accounts and can link custom objects such as AC Request, with Enablement and RevOps approval.
- Buyer roles in pods (13): Decision Maker, Economic Buyer, IT Decision Maker, Champion, Coach, End User, Power User, Admin, Operational Leader, and others. Reuse these for customer stakeholders.
- GTM Tech Stack note: Trumpet's org chart and activity tracking are not approved homes. Stakeholders and contact roles stay in Salesforce.

## R5. Artifact hosting

Source: the artifact runtime contract (version 0.2.102) available in this session.

| Capability | Use in the platform |
|---|---|
| `db` | Shared data: projects, tasks, RAID, timesheets, templates. Access rules per path. Per-user private area for settings and saved filters. |
| `mcp` | Calls the viewer's own connectors: Salesforce (read only), Google Drive, Gmail, Google Calendar, Slack, Glean (for Gong), Atlassian (Confluence, Jira), Periscope, Trumpet. Consent asked once. |
| `sample` | Claude advisor inside the page. |
| `user` | Viewer identity, owner or editor checks (manager permissions). |
| `downloads` | CSV and email exports. |
| `comments` | Optional commenting on the page. |
| `assets` | File uploads, later. |

**Limits to design around:**
- No background sync. Data refreshes when someone opens the page. A scheduled Claude task can write to `db` overnight if needed.
- Each viewer sees only what their own connectors allow.
- Viewers outside the organisation get no `mcp` or `db` access.
- Page and each file up to 16 MB.
- Gong has no direct connector here. It is reached through Glean.

## R6. Mitti brand

Source: Mitti Brand Guidelines 2026 skill, attached logos (`mitti-bysc-dark.svg`, `mitti-bysc-white.svg`, `Mitti_AI_Icon.svg`).

- Fonts: Funnel Display Bold (headings), Geist Regular, SemiBold, Bold (body, UI, buttons).
- Hero colours: Prism #4A42C8, Horizon #5ECEFA, Daybreak #FFE8B0, Spark #FFC800, Baseline #1C1714.
- Secondary: Baselite #2A221E, Cloud #E9E7E7, Clearwave #FFFFFF.
- Product scales (for RAG and status): Moss for green, Amber for amber, Ember for red, Neutral for greys.
- Safe pairings: white on Prism or Baseline. Baseline on Horizon, Daybreak, or Spark. Never white on Spark, Horizon, or Daybreak.
- Endorsement logo during the transition, minimum 100 px wide, clear space one fifth of the logo width.

## R7. Project tracker v2 (features only)

Source: `[TEMPLATE] Project tracker v2` (Clément, Google Sheet, PDF export). Only the features are listed here. Its implementation choices are not carried over.

**Project setup**
- Setup form: account, tier, use case scope, rollout option, start date, go-live target (suggested from the tier), use cases, features in scope, features after go-live, extra requests (technical, content design, partner).
- Tier sets the time limit for the plan.
- The plan is generated from a master template, filtered and repeated by the setup answers.

**Template logic**
- Hierarchy: phase, group, task, and milestones. Example group in Initiate: Handover AE to COM, Kickoff, Post-kickoff admin.
- Each template row carries an owner team, effort in days, and predecessors.
- **Repeat rules:** once, per use case, per feature, first use case only, last use case only.
- **Rollout options:** single go-live, staggered per use case, or per country. In a staggered rollout, Design, Build, and Deploy repeat for each use case or wave.
- **Reduced effort in later waves**, e.g. 50% of the first wave's effort.
- **Conditional tasks** ("only if"): a rollout type, a feature in scope, or an extra request. In the platform, features are set per use case (D37).
- **Feature catalogue** with timing (before or after go-live) and "ticked by default": Assets, Actions, AI Assistant, Analytics, Contractors, Documents, Heads Up, Inspections, Investigations, Issues, Lone Worker, Sensors, Schedules, Training.
- Optional streams added on request: Technical (CSE), Content Design (CDA), Partner.

**Task behaviour**
- Statuses: Not started, Ready, In progress, Blocked, Done. **Ready is set automatically** when all predecessors are done.
- Start and end are calculated from predecessors and effort. A typed earliest start overrides the calculated start.
- "Done on" is stamped when a task is set to Done, and successors move.
- **Baseline:** the first planned end is saved once. **Delay in working days** is planned end against actual end.
- Owner, link or deliverable, and comment per task.

**Views**
- Header: account, request, start date, go-live target, planned launch date, **days to go-live**, tier, current phase, tasks done, completion rate, count of red (overdue or blocked) and amber (at risk) tasks.
- Stakeholder list: name, company, role, email.
- **Next steps panel** and **at-risk tasks panel**, both with RAG and owner.
- Timeline: micro (all tasks) and macro (phases and milestones), by days or weeks. The macro view is meant for customer updates.
- Colour keys for phase, group, task, and milestone, done or not done.

**Safety**
- A backup copy is kept on every change, and a "clean up" action repairs the plan and reports what it fixed.

## R8. Related internal work

- **CSI-10 "Delivery Platform Implementation"** (Jira, in progress, under the Delivery Tools epic CSI-25). Scope: business requirements for one tool covering the full CS&I portfolio (**Assisted Trials, Onboarding, Integration/Automation**), assess Gainsight, build a business case if needed. A Rocketlane trial ran in March 2026: judged fit for purpose, with one red flag, **a single account-wide time zone** for a global team. A requirements sheet exists from that trial. Clément commented with the tracker link on 2026-11-11.

- CSI All Hands 2026.11: "Delivery Tools" and "Unified Delivery Governance Solution" are part of the Big 5 themes. This platform fits there.
- CSI-102 AC Request redesign (Clément): new AC Request fields may change the intake mapping. Check before section 3.
- CSI-45 Handovers: AE to COM and COM to CSM handover standards. Feeds the Initiate and Transition templates.
- `com-ac-pm` skill: copies a PM template sheet from an AC Request. Possible prior art for the project model.
- 📦 Onboarding - Minimum Value Product (Confluence, Clément): readiness scoring. Possible input for RAG rules.
