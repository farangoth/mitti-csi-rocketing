# 10. Roadmap and build order

> CS&I Delivery Platform. Design document, section 10 of 10.
> Owner: Clément Savalle-Anthonioz. Status: Built (2026-12-05). The plan below is kept as it was written. 10.8 says what happened.
> Demo: Thursday 10 December 2026 (D12). Build with Claude Code from these docs.

---

## 10.1 Principles

1. **De-risk first.** Prove the artifact can read Salesforce, save to the database, and know who's viewing, before building screens.
2. **Vertical slices.** Each day ends with something that works end to end on a real project.
3. **Demo-able core by Tuesday 8 December.** Wednesday is for the features that impress; Thursday morning is for testing.
4. **Cut from the bottom.** If a day slips, cut from the list in 10.4, never from testing.

## 10.2 Build plan

| Day | Goal | Build | Done when |
|---|---|---|---|
| **Sat 5 Dec** (afternoon) | Foundations | Repository with `/docs` and `/app`; React, TypeScript, Vite; `CLAUDE.md` pointing to the docs. A "hello" artifact with `db`, `user`, `mcp` (Salesforce `getUserInfo`). Confirm connector display names with `listTools()`. Brand tokens and fonts. 30-minute spike on the Gantt component. | The artifact shows your name and title from Salesforce, and saves and reads one database record |
| **Sun 6 Dec** | The engine | Data layer (3.8) with activity log and archive. Seed templates: Foundation, Standard, Advanced (R1, R3, R7), add-ons, catalogues. Plan generator (3.5) and scheduler (5.8), with automated tests. | A test setup generates a correct plan with dates, repeats, conditions, and baseline |
| **Mon 7 Dec** | Start a project | Home, Projects list (filters, saved filters, CSV). Start project: Salesforce read, setup form with badges, plan preview with gap to target, create. Overview: header, next steps, at-risk, links, timeline. Role detection and first visit (2.5, 2.5b). | You start a real project from one of your AC Requests |
| **Tue 8 Dec** | Work the plan | Plan List with inline edit, Kanban with drag, task drawer and status rules. RAID, RACI, People. Customer view. **Demo-able core.** | You run a real project for a day without the spreadsheet |
| **Wed 9 Dec** | The wow features | Gantt with drag (half day, then fallback, 10.4). Timesheet, both modes. Claude advisor: "Recover a late project" and "Propose next steps" first. **Signals from calls and emails (5.25), suggest only.** Exports: email draft, Copy MAP. Periscope, Calendar, and Gong cards. Team view. Stretch: Reports made by Claude (5.26). | Every demo step in 10.3 works |
| **Thu 10 Dec** (morning) | Test and ship | Test pass (8.8), with the customer view leak check as a blocker. Publish the Demo artifact and share it with the organisation. Rehearse the demo. | Demo artifact live; rehearsal done |

## 10.3 Demo script (10 minutes)

A real project, start to finish:

1. **Home.** "Here's my week": my projects by RAG, my tasks, a new AC Request waiting.
2. **Start the project.** Setup form pre-filled from Salesforce. Point at the badges: tier **Missing**, as on most deals (3.1).
3. **Plan preview.** The plan is generated from the Standard template and the methodology, showing a forecast 6 working days late. Accept.
4. **Work the plan.** Drag a task on the Gantt; successors move. Mark the kickoff done; the next tasks become Ready on their own.
5. **Something goes wrong.** Block a task: RAG turns amber, an issue is raised in one click.
6. **Ask Claude.** "Recover a late project": two options with trade-offs. Apply one, change by change. Then open **Signals**: from last week's call, Claude proposes a new risk and a go-live date change, each with confidence and the excerpt. Accept the risk; the date waits for a click because it's customer-visible.
7. **Share with the customer.** Switch on customer view: internal data disappears. Create the email draft. Copy the MAP for Trumpet.
8. **Log time.** The weekly timesheet, by project.
9. **Manager view.** Team workload, not capped at 100%, and unassigned AC Requests in the region.
10. **Close.** "59 pieces of feedback from the interim platform: here's where each one went" (section 9). "And the 78 Rocketlane requirements: 31 of the 38 Must Haves covered, the other 7 answered, with no licence and no recurring cost" (section 11, D36). It fits the Delivery Tools theme (CSI-10, CSI-25).

## 10.4 If time runs short

Cut in this order. Each cut has a fallback, so the demo still works.

| Order | Cut | Fallback |
|---|---|---|
| 0 | Reports made by Claude (stretch) | Not shown; Team view covers the manager story |
| 1 | Team view | Projects list filtered by region |
| 2 | Template editor | Seed templates, read only |
| 3 | Claude actions beyond the first two | "Recover" and "Propose next steps" only |
| 4 | Gantt drag (if not solid by Wed 13:00) | Read-only Gantt; dates edited inline in the List (FB-1042 still met) |
| 5 | Timesheet Mode B | Mode A only |
| 6 | Periscope, Calendar, Gong cards | Links only |
| Never | Customer view checks, permissions, archive-not-delete | |

> **Outcome (2026-12-05):** this list was not needed. Nothing was cut, and items 0 and 2 (Reports made by Claude, the template editor) are built.

## 10.5 After Hackmas

Owners: Allie Baxter, Tria Bondoc, Dino Sammarco (D31). Order to agree with them.

| Phase | Theme | Items |
|---|---|---|
| **Phase 2** (Jan 2027) | Reports and sharing | Quarterly flow (I-14), capacity (I-15), variance (I-16), Trumpet MAP push (I-35), RAID links (I-11), team Gantt (I-37), report charts (I-39) |
| **Phase 3** (Feb 2027) | Less admin | Timesheet pre-fill from Claude (I-12), evidence chips (I-30), Gmail activity (I-31), Slack notifications (I-32), nightly refresh (I-33), calendar view (I-13) |
| **Phase 4** (Mar 2027) | Data and scale | Backend with enforced permissions (I-04), Salesforce write-back (I-05), CSI-102 mapping (I-02), tier flagging (I-01), GTM Customer Documents Hub (I-36), Drive sync (I-17, I-34) |
| **Phase 5** (Q2 2027) | Rocketlane parity | Partner-led delivery (I-46), timesheet approvals (I-43), mentions (I-44), scheduled reports (I-45), critical path (I-40) |
| **Phase 6** (H2 2027) | Own platform | Self-hosting with direct API connections (I-48), Mitti API (I-49), customer login (I-50), full Trumpet integration (I-51) |
| **Backlog** | | Digital and Scaled templates (I-03), tags (I-18), scenario planning (I-19), tier from scope agreement (I-20), Google Tasks (I-38) |

## 10.6 Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Artifact capability doesn't behave as expected (database, connectors) | Medium | High | Proved on day one (10.2 Sat) |
| Gantt drag takes longer than half a day | High | Medium | Time box and fallback (10.4) |
| Plan generator logic errors | Medium | High | Automated tests on Sunday; plan preview before saving |
| Customer data shown in customer view | Low | High | Release blocker test (8.8) |
| Connector names or tools differ from the docs | Medium | Low | Checked with `listTools()` on day one |
| Five days, one person | High | High | Demo-able core by Tuesday; cut list; Claude Code does the build |
| Pitch competes with an approved Rocketlane business case (D36) | Medium | High | Lead with "no licence, no recurring cost" and the Must Have answers (11.1); brief Dino before the demo |

## 10.7 Before the build starts

1. Review and approve sections 1 to 10, or mark changes.
2. Optional: review the three open inputs (9.3): Edwin's ARR doc, the CS&I dashboard, Ben Edwards' tool.
3. Create the repository and add `CLAUDE.md`, the docs, and the logos.
4. Start Claude Code on day one's plan (10.2).

## 10.8 Outcome

The whole plan was built by 5 December, ahead of the 10 December demo, with the items marked "stretch" and "cut first" included. What remains, and what still needs a human check on the real connectors, is in `14-coverage.md`. The open improvements from the coverage check are I-53 to I-66 in `99-improvements.md`; put them in the first phase after the demo, before the Phase 2 items above.

Before the demo:

1. Publish the build (Clément decides, then the capabilities are declared and the files published).
2. Open the published artifact, and walk the steps in `13-demo-checklist.md` with the real connectors.
3. Check the open points in section 14.4 of `14-coverage.md`, above all the second-account check of database rules.
