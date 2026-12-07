# 00. Decisions index

> Every decision made while writing the design, in one list. Where two disagree, the higher number wins.
> Source section in brackets. Updated 2026-12-05 (D44 to D52 record the judgement calls made while building).

| # | Decision | Section |
|---|---|---|
| D1 | The design is written as Markdown files, as input for the Claude Code build. | 1.6 |
| D2 | A personal Hackmas initiative, not a mandated replacement for the Interim Delivery Platform. | 1.6 |
| D3 | External stakeholders are named assignees with no login. The customer view is a display switch, with exports for email and Trumpet. | 1.6 |
| D4 | The timesheet has two modes. Default set per user, overridable per project. | 1.6 |
| D5 | Zoom and Teams are out of scope for now. | 1.6 |
| D6 | Superseded by D12. | 1.6 |
| D7 | Periscope sync covers all useful org data, read only. | 1.6 |
| D8 | Claude is an in-app advisor: late-project recovery, next steps, plan adaptation. | 1.6 |
| D9 | Trumpet export targets the pod's Mutual Action Plan. MVP form set by D23. | 1.6 |
| D10 | Hosted as a Claude artifact. | 1.6 |
| D11 | The UI follows the Mitti 2026 brand guidelines. | 1.6 |
| D12 | MVP demo on 10 December 2026. | 1.6 |
| D13 | Real customer data in the demo; none in page code. Artifact private until shared. | 1.6 |
| D14 | Project tracker v2 is prior art for features only. | 1.6 |
| D15 | The setup form is pre-filled from Salesforce; the COM confirms and completes it. | 1.6 |
| D16 | Managers: Edwin Davidian, Anthony Keogh, Dino Sammarco. | 2.11 |
| D17 | Ready for anyone in the organisation, with role detection and a first-visit flow. | 2.11 |
| D18 | CDA is a role in the MVP. | 2.11 |
| D19 | Internal viewers see all projects. | 2.11 |
| D20 | No tier in Salesforce: the COM picks it. Flagging is I-01. | 3.10 |
| D21 | Mapping follows the current AC Request schema. CSI-102 alignment is I-02. | 3.10 |
| D22 | Digital and Scaled pathways are not planned in the MVP (I-03). | 3.10 |
| D23 | Trumpet in the MVP: pod link and "Copy MAP". Direct push is I-35. | 4.9 |
| D24 | Drive search is scoped to the CS&I client folder root. GTM Customer Documents Hub is I-36. | 4.9 |
| D25 | Slack channels follow `{region}_{team}_onboarding`. | 4.9 |
| D26 | Eight hours of active work per day. Default duration: effort divided by eight, rounded up, minimum one day. | 5.24 |
| D27 | Assisted Trial is COM-owned; template drafted from COM collateral. | 5.24 |
| D28 | Integration and Content Design templates ship with durations only; a CSE and a CDA add hours. | 5.24 |
| D29 | Weekly capacity is 40 hours for everyone. | 5.24 |
| D30 | Fiscal year runs July to June. | 6.6 |
| D31 | Support after Hackmas: Allie Baxter, Tria Bondoc, Dino Sammarco, as Admins. | 8.11 |
| D32 | React with TypeScript and Vite, with drag and drop in the MVP (Kanban, list, Gantt). | 8.11 |
| D33 | Anyone outside CS&I can view but not modify, except Allie Baxter and Tria Bondoc. | 2.11 |
| D34 | Signals are suggest only: nothing is applied without a click. Auto-apply is I-47. | 5.25 |
| D35 | The app follows Shift UI (Mitti Design System) where it differs from section 7; Funnel Display only on exports. | 7.11 |
| D36 | Pitch: an alternative to Rocketlane, with no licence and no recurring cost. | 11.1 |
| D37 | Features are set per use case: before go-live, after go-live, or not in scope. The generator repeats feature tasks per use case. | 3.2, 5.4 |
| D38 | Task names follow one convention: verb first, one outcome per task, same name in every offering, milestones as states. | 12 |
| D39 | Go-live and handover each have a target, forecast, baseline, and actual. Forecast vs target shows on the header, list, plan, customer view, and reports, and both gaps drive the RAG. | 3.4b |
| D40 | Colors only through Shift UI tokens plus one brand token (Spark); the 29 Shift UI icons only, through one `AppIcon` component, with text where none fits; no emoji in the UI; warning text only on cards. | 7.12, 7.13 |
| D41 | Trial: Funnel Display Bold is used for the main headers (page title and section titles) in the app, reversing part of D35. Body text stays Geist. One token (`--font-display`) switches it back. Confirm or revert after the demo. | 7.11 |
| D42 | Plan length follows the effort data (D26 durations), not the tier window. A plan can finish well before the target date, and the gap to target shows it as early. Padding plans to the tier window is parked in 99-improvements.md. | 3.5, 3.4b |
| D43 | The plan starts from the Salesforce start date, even when it is in the past. Tasks that should already have happened show as overdue, and the project RAG reflects that. A "reset plan to today" action is parked in 99-improvements.md. | 3.4, 5.4 |
| D44 | The customer view is a mode on the project page, not a separate link. It is built only from one projection, and the projection is an allow-list: tasks and RAID items appear only when marked shareable. Anything sent out is built from a customer view read just before. | 5.13 |
| D45 | Signals scan when the user presses Scan now. They can only suggest RAID items and updates, next steps, owner and date changes, and Done. | 5.25 |
| D46 | The Team view lists everyone who owns a started project and does not filter to the manager's regions. Unassigned requests use the creator's L2 region (`Created_by_L2_Region__c`), because `Region__c` is mostly empty. | 5.19 |
| D47 | The artifact owner is the admin. Roles are set on the Welcome page and stored in `roles/{userId}`, which only the owner can write. People appear there after they first open the platform (`directory/{userId}`). | 2.5, 5.20 |
| D48 | Only the owner can publish a template (database rule). Each publish makes the next version and keeps the old rows under `templates/{id}/versions/{n}`. Seeding never overwrites a version published from the editor. A publish from a stale copy is refused. | 5.16 |
| D49 | Time can be exported for another person by managers and admin only, hours only, with each export logged in `timeExports`. | 5.14 |
| D50 | Task sets are saved under the user's name (`personalSets/{userId}/sets`). Add-ons are ready-made sets. Publishing a set to a team library is not built. "Personal" means kept under your name. The database lets any signed-in viewer read it. | 5.16 |
| D51 | Attachments are https links with a label, internal only. The artifact has no file store. | 5.7 |
| D52 | Task and RAID keys are numbered after every key ever used, archived ones included, so an archived item is never overwritten. | 3.2 |
| D53 | Plan changes read the stored tasks and project again just before writing, and the project document is re-read before the summary is saved. A stale page can no longer overwrite a newer status, owner, or module change. Two people editing the same task at the same moment can still overwrite each other (I-64, smaller now). | 8.3 |
| D54 | Modules (RAID, RACI, Gantt, Next steps, Time tab) can be switched off per project by managers and admin. The data is kept and only the tab or block is hidden. RAG and the other flags are stored and still not switchable. | 5.1 |
| D55 | A project can be archived by managers and admin, from its Overview, and restored from the Archived projects panel on Projects. It leaves every list. Nothing is deleted and Salesforce is not changed. | 2.2, 5.5 |
| D56 | Top bar search finds projects by key, account, owner, or region. Tasks are found in each project's Plan tab. | 5.1 |
| D57 | The project Overview shows the age of the Salesforce copy and a Refresh button. Refresh re-reads the AC Request (read only) and updates the Salesforce status, RAG, links, and regions. It never changes the plan, the platform status, or the owner. | 5.1, 3.8 |
| D58 | The stored summary (RAG, gaps, progress) is recomputed when an owner, manager, or admin opens a project, and written only if it changed. Viewers do not write. | 3.4b |
| D59 | Task cards have a description, a deliverable link, and a collateral link, all internal and never in the customer view. No methodology text was invented, so cards start empty. | 5.7 |
| D60 | My tasks is a page (all open tasks for your team in projects you own). The project Time tab shows only the signed-in person's own hours on that project. | 5.1 |
| D61 | Project details (region, wider region, Periscope organization ID, Jira link, Trumpet Pod link, templates planned) can be edited by the owner, managers, and admin. Tier, dates, and the plan cannot. Links must be https. | 5.4 |
| D62 | Platform settings hold the RAG thresholds in `settings/platform`. Only the artifact owner writes them (database rule). A missing or broken document gives the defaults. | 5.20 |
| D63 | The Team workload table can be filtered by project region. | 5.19 |
| D64 | The look follows the UI frames (`Delivery_Platform_UI_frames.pdf`, light mode): grey page, white cards with 12px corners, indigo active item in the sidebar, pill badges, underline tabs with counts (hidden in the customer view, because counts would reveal internal tasks), a two-column Overview, Home project cards, and a Start project page with a side preview. Nav icons were not added, because no Shift UI icon paths are bundled (D40). The theme switch (Light, Dark, System) sits in the top bar and is saved in the profile as `theme`. System follows the device. | 7.1, 7.4, 7.5 |
| D65 | Task lists are grouped by project, one collapsible group per project (name, key, RAG pill, count), with one tidy row per task. The Plan list has collapsible phase and group headings with Expand all and Collapse all, kept while moving between tabs. | 5.1, 5.7 |
| D66 | The Overview shows four tiles (Go-live, Handover, Progress, RAG), Next steps, At risk (top 5), and Timeline. Signals, Meetings and calls, Mitti org, Internal context, Scope, Links, and Archived items are collapsed sections that load only when opened. Status and owner, Project details, Modules, and Archive project moved to a Settings tab (owners, managers, admin; never in the customer view). Export is a link at the bottom that opens the panel in place. | 5.5 |
| D67 | Templates are a grid of cards (name, version, rows, status). A card opens `#template-<id>`, a page with the editor, preview, and publish. Templates that are not built yet show as muted cards. The editor table scrolls sideways and keeps the Task column in view. | 5.16 |
| D68 | The use-case name at the Start form is cut to about 40 characters at a word boundary (still editable). Existing projects are unchanged. | 5.3 |
