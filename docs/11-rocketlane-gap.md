# 11. Gap analysis with Rocketlane

> CS&I Delivery Platform. Design document, appendix to section 10.
> Owner: Clément Savalle-Anthonioz. Status: Draft v0.1 (2026-12-05).
> Baseline: Dino Sammarco's **Requirements and evaluation - CS&I Project Portfolio Tooling** (78 requirements, MoSCoW), where Rocketlane is rated Full on all 78. Context: **Business case: Delivery Platform** (Dino, updated 2026-08-07) and CSI-10. The Rocketlane trial notes sheet from CSI-10 could not be opened (no access).

---

## 11.1 The strategic point first

The business case asks to **procure Rocketlane** (contract up to $110k AUD, phased rollout from Q1 FY27, July 2026). The August All Hands notes an interim tool "to be replaced by Rocketlane once funding is approved". I found no evidence in what I could read that funding was approved or refused.

So this platform overlaps a tool CS&I has already chosen. That is not a reason to stop, but it changes how to pitch it:

| Option | Pitch | Fits |
|---|---|---|
| **A. Bridge** | Run delivery now, on our methodology, until Rocketlane is funded. Templates, RAID, and plans export to CSV for migration. | No procurement conflict. Lowest risk. |
| **B. Prototype of requirements** | Show how a Mitti-native tool covers the Must Haves, and where AI on our own data adds value Rocketlane can't, to sharpen the Rocketlane configuration. | Strengthens the Rocketlane rollout. |
| **C. Alternative** | Build instead of buy. | Needs the 7 Must Have gaps below closed, a support team, and Dino's agreement. Highest risk. |

**Decision (D36): option C.** The platform is pitched as an alternative to Rocketlane: no licence and no recurring cost.

### The case for C

| | Rocketlane | This platform |
|---|---|---|
| Licence | Contract up to $110k AUD (business case) | None |
| Runs on | Rocketlane's cloud | claude.ai, already used across GTM (GTM Tech Stack) |
| Recurring cost | The contract | No licence. Claude usage sits inside existing Claude seats. |
| One-off cost | Implementation and configuration | Hackmas build, then Claude Code changes |
| Fit to our methodology | Configured by us | Built on it (P8, P8b) |
| Known red flag | One time zone for the whole account (CSI-10) | None found; per-user time zones (2.12) |

**Say it precisely:** "no licence and no recurring cost". Support time (D31) and build time are real costs in people's hours, so the pitch should name them before someone else does.

### Answers to the 7 Must Have gaps

| Gap | Answer for the pitch |
|---|---|
| CC-003 Customer portal | Trumpet, already licensed for COMs, is the customer-facing space. The platform feeds it (Copy MAP now, direct push later, I-35). |
| EO-001, EO-003, EO-005 Partner-led delivery | Phase 2 scope (I-46). Partners stay outside Mitti systems, as the requirement itself asks. |
| IN-002 Finance integration | Packaged offerings are fixed price and billed from Salesforce quotes, so delivery doesn't need Zuora for the MVP. Revisit for Bespoke. |
| NF-005 Multi-currency | Same reason: no project financials in the platform. ARR is shown in its Salesforce currency. |
| IN-004 Open API | Data is readable by Claude (reports, 5.26) and exportable to CSV. A database-backed API comes with the backend (I-04). |

## 11.2 Summary

| Status | All 78 | Must Have (38) |
|---|---|---|
| Full in the MVP design | 22 | 15 |
| Partial | 24 | 16 |
| Later (in the backlog) | 7 | 0 |
| Gap (not designed) | 25 | 7 |

**Must Have gaps:**

| ID | Requirement | Why it's a gap |
|---|---|---|
| CC-003 | Customer portal to see progress and act on tasks | By design (D3): no customer login. Trumpet covers it. |
| EO-001, EO-003, EO-005 | Partner-led delivery: registration, delivery signals, partner access | Partner delivery is out of scope. |
| IN-002 | Two-way finance integration (Zuora, Maxio) | No financials in the design. |
| IN-004 | Open API | An artifact has no API; data is reachable only through Claude. |
| NF-005 | Multi-currency | No financials. |

The gaps cluster in three areas Rocketlane is built for and this platform isn't: **partner oversight, financials, and a customer portal**.

## 11.3 Where this platform is ahead

| Area | This platform | Rocketlane (from the sources) |
|---|---|---|
| Time zones | Per user (2.12) | One account-wide time zone: the trial's biggest red flag (CSI-10) |
| Methodology and offerings | Plans generated from the CS&I methodology, tier hours, repeat rules, and the scope meter (P8, P8b, 5.17) | Generic templates, configured by us |
| Mitti data | Periscope, Gong, Slack, Drive, and the Team record joined per project (section 4) | Salesforce native; others through integrations |
| AI on our own calls and emails | Signals from Gong and Gmail propose RAID, RACI, and date changes (5.25) | Rocketlane agents exist, but were not enabled on our trial account |
| Cost and lead time | No licence, available now | Up to $110k AUD, procurement pending |

## 11.4 Requirement by requirement

Status key: **Full** in the MVP design · **Partial** part covered · **Later** in the backlog · **Gap** not designed.

| ID | MoSCoW | Requirement | Status | How this design covers it |
|---|---|---|---|---|
| PM-001 | Must | Support creation of standardized project templates with milestones, dependencies, and auto-generated timelines; and creation of a customer project from a template. | Full | Templates and plan generator (3.5, 5.16) |
| PM-002 | Must | Enable real-time project tracking with progress visualization (e.g., Gantt or Kanban) and critical path indicators. | Partial | Gantt and Kanban (5.6). Critical path highlight not designed (I-40) |
| PM-003 | Must | Allow configurable workflows/task flows per project type (e.g., Small/Medium/Large onboarding; Trial vs Onboarding vs integration support). | Full | Project types and tier templates (3.2, 5.16) |
| PM-004 | Must | Enable assignment of owners and due dates on tasks. | Full | Task owner and dates (5.7) |
| PM-005 | Must | Provide centralized portfolio view across all active and upcoming customer projects. | Full | Projects list (5.3) |
| PM-006 | Should | Provide project-level health indicators (e.g., Red/Amber/Green status) with defined business rules. | Full | RAG rules (3.7) |
| PM-007 | Should | Offer automated alerts for overdue or at-risk milestones. | Partial | In-app badges and at-risk panel only. Alerts later (I-32) |
| PM-008 | Should | Track and manage a RAID log (Risks, Actions, Issues, Decisions) with assignment and due dates for each object type | Full | RAID (5.9) |
| RC-001 | Must | Provide resource availability view across all projects, teams, and roles. | Partial | Team workload (5.19). Cross-project view later (I-15, I-37) |
| RC-002 | Should | Enable capacity vs. demand forecasting by skill, region, and timeframe. | Later | Capacity against demand (I-15) |
| RC-003 | Could | Support configurable billable utilization targets and variance alerts. | Gap | No billable targets (I-41) |
| RC-004 | Should | Allow assignment of resources based on role, skillset, or location filters. | Gap | No skills or location matching. Tags later (I-18) |
| RC-005 | Could | Provide visual âwhat-ifâ scenarios for resource allocation and pipeline forecasting. | Later | Scenario planning (I-19) |
| RC-006 | Could | Integrate with EmploymentHero for holiday leave calendar. | Gap | No leave calendar (I-42) |
| RC-007 | Could | Integrate with Google Calendar for task and activity orientation. | Partial | Calendar meetings read (4.3). No task sync |
| TT-001 | Must | Allow team members to log time against project activities and non-project activities. | Full | Project time, plus non-project rows added (5.15) |
| TT-002 | Should | Support flexible time entry duration (daily or weekly) and time entry mechanism (web and mobile interface). | Full | Daily cells in a weekly grid; web and phone layout (5.15, 7.2) |
| TT-003 | Could | Enable approval workflows for time submissions by project managers or managers. | Gap | No approval flow (I-43) |
| TT-004 | Could | Track billable vs non-billable time, utilization %, and variance from targets. | Gap | No billable or non-billable split (I-41) |
| TT-005 | Could | Provide automated reminders for unsubmitted or overdue timesheets. | Later | Reminders with notifications (I-32) |
| TT-006 | Should | Export time data for reporting or financial reconciliation. | Full | CSV (5.14) |
| FN-001 | Must | Capture and manage project budgets (hours, costs, revenue). | Partial | Hours budget and scope credits (5.17). No cost or revenue |
| FN-002 | Could | Support financial forecasting and variance tracking vs actuals. | Later | Hours variance (I-16). No money |
| FN-003 | Should | Enable configurable billing models (fixed-fee, T&M, milestone-based). | Gap | No billing models |
| FN-004 | Could | Provide profitability reporting at project, customer, and portfolio levels. | Gap | No profitability |
| FN-005 | Could | Integrate with finance/ERP systems (e.g., Maxio, Zuora) for invoicing and revenue recognition. | Gap | No finance or ERP integration |
| FN-006 | Could | Allow tagging of cost centers, departments, or business units for analysis. | Gap | No cost centre tags |
| CC-001 | Must | Provide centralized communication thread per project with activity feed and comments. | Full | Comments and activity log (5.7, 2.8) |
| CC-002 | Should | Enable automated email or in-app notifications for status updates and task changes. | Later | Notifications (I-32) |
| CC-003 | Must | Support customer access via direct links to a secure portal for progress visibility and to take action on tasks, with a way to hide specific internal-only tasks. | Gap | No customer portal by design (D3). Customer view, email draft, Copy MAP; Trumpet covers it |
| CC-004 | Could | Support document storage, versioning, and sharing within projects. | Partial | Drive links (4.3). Sync later (I-34) |
| CC-005 | Must | Offer customizable dashboards for internal and external stakeholders. | Partial | Internal: Claude-made reports (6.7). External: customer view |
| CC-006 | Could | Enable tagging and mentions to notify specific team members. | Gap | No mentions (I-44) |
| RA-001 | Must | Provide configurable dashboards for delivery, utilization, and financial performance. | Partial | Claude-made reports (6.7); prebuilt reports later (I-14 to I-16) |
| RA-002 | Must | Provide prebuilt and ad-hoc report capabilities. | Partial | Ad hoc via Claude-made reports (6.7); prebuilt later |
| RA-003 | Should | Support scheduled and automated report distribution (email or export). | Gap | No scheduled distribution (I-45) |
| RA-004 | Must | Allow role-based visibility into KPIs and metrics. | Partial | Roles and Team view (2.2, 5.19) |
| RA-005 | Must | Enable data export via API or CSV for BI integration. Two specific examples: Customer-facing project completion report; Post-Onboarding handover from onboarding > Success | Partial | CSV and printed overview (5.14). No API |
| RA-006 | Should | Support historical trend analysis and benchmarking. | Later | Trends and variance (I-16, R-E) |
| ST-001 | Must | Enable templated onboarding workflows per customer segment. | Full | Templates per offering and tier (5.16) |
| ST-002 | Must | Track customer progress and phase completion status in real-time. | Full | Phase status from tasks (3.6) |
| ST-003 | Must | Allow visibility into blockers, dependencies, and assigned owners. | Full | Blocked reasons, dependencies, owners (5.7) |
| ST-004 | Should | Support configurable customer communications (e.g., welcome, kickoff, go-live). | Partial | Claude email drafts (5.14, 5.18). No email templates per milestone |
| ST-005 | Must | Provide time-to-value tracking from contract signature to go-live. | Full | Contract signed to go-live: close date added (3.4) |
| ST-006 | Could | Support an automated trigger to begin staffing of Customer Success Manager when the Onboarding reaches a certain project phase. | Gap | No CSM staffing trigger |
| ST-007 | Should | Trigger integration to CS tool (e.g., Gainsight) for key milestones and notifications. | Gap | No Gainsight integration |
| IS-001 | Must | Provide standardized intake integration from CRM for new project creation (e.g., CS Request in Salesforce). | Full | Start from AC Request (5.4) |
| IS-002 | Should | Support workflow-based approvals and prioritization before kickoff. | Partial | Handover status shown (3.4). No approval workflow |
| IS-003 | Must | Capture required project data (scope, customer, estimated hours, dependencies). | Full | Setup form (5.4) |
| IS-004 | Should | Provide audit trail of scope changes or approvals. | Partial | Activity log records scope changes. No approvals |
| EO-001 | Must | Support mandatory registration of all partner-led implementations, capturing customer, partner, onboarding tier, use cases, estimated seats, and planned go-live date | Gap | Partner-led delivery not in scope |
| EO-002 | Could | Enforce onboarding tier eligibility and partner readiness (certification / autonomy level) before a partner-led implementation can proceed | Gap | Partner-led delivery not in scope |
| EO-003 | Must | Capture a small, standardized set of delivery signals from partners (e.g., planned vs actual go-live, phase status, blockers/risks) without exposing or requiring task-lev | Gap | Partner-led delivery not in scope |
| EO-004 | Should | Provide workflows to flag, review, and intervene when partner-led implementations breach defined thresholds (timeline, scope, risk), including escalation and re-scoping | Gap | Partner-led delivery not in scope |
| EO-005 | Must | Enforce role-based access so partners only see what is relevant to their engagements, and explicitly do not require partners to manage tasks, time, or billing in the syst | Gap | Partner-led delivery not in scope |
| EO-006 | Could | Track and report partner delivery performance (on-time go-live, escalation rate, customer outcomes) at engagement and portfolio levels. | Gap | Partner-led delivery not in scope |
| IN-001 | Must | Integrate with CRM (e.g., Salesforce) for project initiation and customer data sync. | Full | Salesforce read (4.3) |
| IN-002 | Must | Bi-directional integration with finance system (e.g., Maxio, Zuora). | Gap | No Zuora or Maxio |
| IN-003 | Should | Integrate with support/ticketing system (e.g., Intercom). | Gap | No Intercom |
| IN-004 | Must | Provide open API access for data extraction and automation. | Gap | No open API. Data readable only through Claude (6.7) |
| IN-005 | Must | Enable SSO via SAML 2.0 and SCIM provisioning. | Partial | Mitti sign-in through claude.ai. No SCIM of its own |
| IN-006 | Should | Support data export to BI/data warehouse tools (e.g., Tableau). | Partial | CSV only |
| IN-007 | Could | Integrate with Gong for customer data capture and analysis | Full | Gong through Glean (4.3), plus call signals (5.25) |
| IN-008 | Could | Integrate with Periscope for viewing product usage data | Full | Periscope (4.3) |
| KP-001 | Must | Track time-to-value per customer onboarding. | Partial | Data captured; report later (I-14) |
| KP-002 | Must | Measure project delivery on-time % and on-budget %. | Partial | On-time from baseline; on-budget in hours later (I-14, I-16) |
| KP-003 | Should | Monitor resource utilization vs targets. | Later | Utilisation (I-15) |
| KP-004 | Should | Track backlog and pipeline capacity vs availability. | Partial | Unassigned and workload (5.19) |
| KP-005 | Could | Send customer satisfaction surveys at project completion (CSAT/NPS) and summarize responses/sentiment. | Gap | No CSAT surveys |
| KP-006 | Must | Provide portfolio-level performance dashboards. | Partial | Claude-made reports (6.7); prebuilt later |
| NF-001 | Must | Demonstrate scalability to support 10x growth in projects and users. | Partial | Artifact database limits at 10x not proven |
| NF-002 | Must | Offer configurable permissions and role-based access controls. | Partial | Roles enforced in the app, not the database (2.9) |
| NF-003 | Must | Provide relevant data privacy compliance (e.g., GDPR, SOC2, ISO 27001). | Partial | Runs on claude.ai; needs a Mitti security review |
| NF-004 | Must | Support multi-region and multi-time-zone operations. | Full | Per-user time zones (2.12). Rocketlane's red flag in CSI-10 |
| NF-005 | Must | Supports multi-currency operations | Gap | No currencies (no financials) |
| NF-006 | Must | Provide configurable project workflows without requiring custom code. | Full | Template editor (5.16) |
| NF-007 | Must | Maintain predefined uptime and robust disaster recovery mechanisms. | Partial | Depends on claude.ai availability; no own recovery |
| NF-008 | Should | Demonstrate the UI for internal and customer users to be intuitive, responsive, and mobile-accessible. | Full | Section 7 |

## 11.5 Changes made to the design from this check

| Change | Requirement | Where |
|---|---|---|
| Non-project time rows in the timesheet (admin, internal initiatives, training, leave) | TT-001 (Must) | 5.15 |
| Contract signed date from the Opportunity close date, for time to value | ST-005 (Must) | 3.4 |
| New backlog items I-40 to I-45 | Various | `99-improvements.md` |

## 11.6 Open questions

1. **Rocketlane status.** Still unknown. Knowing it before 10 December avoids surprising Dino, who wrote the business case and is a proposed support owner (D31).
