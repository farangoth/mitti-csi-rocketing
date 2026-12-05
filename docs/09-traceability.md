# 09. Feedback traceability matrix

> CS&I Delivery Platform. Design document, section 9 of 10.
> Owner: Clément Savalle-Anthonioz. Status: Draft v0.1 (2026-12-05).
> Source: Interim Delivery Platform feedback sheet, FB-1001 to FB-1059 (FB-1060 to FB-1089 are empty). Every item is listed once.

**Status key:** **MVP** in the Hackmas build · **Partial** part in the MVP, the rest later · **Later** in `99-improvements.md` · **Principle** handled as a design rule · **Out** deliberately not built · **Open** needs input before it can be placed.

---

## 9.1 Matrix

| ID | Who | Feedback (short) | Status | Where |
|---|---|---|---|---|
| FB-1001 | Edwin | Regions as multi-select tickboxes | MVP | 5.3, 6.2 |
| FB-1002 | Edwin | Quarterly created, open, closed, with links, split by COM, CSE, Content | Later | I-14, 6.3 R-A |
| FB-1003 | Edwin | Clicking a row resets the region filter | MVP | 5.3, 6.2 |
| FB-1004 | Edwin | "Escalated on hold" box ignores the region filter | Partial | Filter rule 6.2 (MVP); on-hold counts in R-E (later) |
| FB-1005 | Edwin | "Unassigned requests" box ignores the region filter | MVP | 5.19 Unassigned, 6.2 |
| FB-1006 | Edwin | "Unassigned by region" pie ignores the filter | Partial | 5.19 count per region (MVP); chart later |
| FB-1007 | Edwin | Open requests table missing information | MVP | 3.4, 5.3 |
| FB-1008 | Brooke | Filter by owner on every tab | MVP | 2.4, 5.3, 5.6 |
| FB-1009 | Edwin | Click into the Salesforce AC Request | MVP | P3, 4.3, 5.3 |
| FB-1010 | Edwin | How is ARR derived? | Open | Team ARR from Salesforce (3.4, internal). Edwin's ARR method not yet reviewed (9.3). |
| FB-1011 | Edwin | Default projects view: not complete | MVP | 5.3 |
| FB-1012 | Edwin | Star rating: what is it? | Out | Not included |
| FB-1013 | Edwin | Phases all full or all empty | MVP | 3.6, 5.6 |
| FB-1014 | Edwin | Only managers raise projects by hand | MVP | P2, 2.2, 5.4 |
| FB-1015 | Edwin | Surface insights, link to source; manage work here | Principle | P1, 2.2 |
| FB-1016 | Edwin | Intake shows already-assigned accounts | MVP | 5.2: only AC Requests assigned to me in Salesforce; no assignment in the platform |
| FB-1017 | Edwin | Task filter button does nothing | MVP | 5.6 |
| FB-1018 | Edwin | Same task twice for one person | MVP | 5.4 plan preview, wave labels on repeated tasks |
| FB-1019 | Edwin | No em dashes; complete sentences | Principle | P9, 5.22 |
| FB-1020 | Edwin | Reports by time frame; reuse the CS&I dashboard | Partial | 6.2 (rules, MVP data); CS&I dashboard not yet reviewed (9.3) |
| FB-1021 | Edwin | Leavers in the team list | MVP | 2.4 |
| FB-1022 | Edwin | People in the wrong region | MVP | 2.4, 3.4 |
| FB-1023 | Edwin | "Won't complete" shown as not started; wrong region | MVP | 3.6, 3.4 |
| FB-1024 | Dino | Timesheet: weekly hours by project | MVP | 5.15 Mode A |
| FB-1025 | Dino | Time variance by template | Partial | Data captured (3.2, 6.1); report later (I-16) |
| FB-1026 | Brooke, John | Relate RAID items to each other and to tasks | Partial | Task links (MVP, 5.9); RAID to RAID later (I-11) |
| FB-1027 | Brooke, John | Unique RAID IDs | MVP | 3.2, 5.9 |
| FB-1028 | Brooke | Capacity above 100%; stale Salesforce statuses | Partial | Not capped in timesheet and Team view, stale flag (MVP); full report later (I-15) |
| FB-1029 | John | Saved filters | MVP | 2.7, 5.3, 5.15 |
| FB-1030 | John | Planned and actual dates on tasks | MVP | 3.2, 5.7 |
| FB-1031 | John | Export to CSV | MVP | P5, 5.14 |
| FB-1032 | John | Share or collaborate on plans with customers | Out | Trumpet (D3). Customer view and Copy MAP in the MVP. |
| FB-1033 | John | Share RAID with customers, export first | MVP | 5.9, 5.14 |
| FB-1034 | John | Timesheet: one weekly page of tasks, filterable, saved filters | MVP | 5.15 Mode B |
| FB-1035 | John | Reusable templates, importable task sets | MVP | 5.16, 5.6 |
| FB-1036 | John | Import and export projects with CSV | MVP | 5.14 |
| FB-1037 | John | Who supports the tool? | MVP | 8.7, D31 |
| FB-1038 | Brian | Customer-facing version | Out | Trumpet (D3). Customer view in the MVP. |
| FB-1039 | Brian | Quick way to My projects | MVP | 5.1, 5.2 |
| FB-1040 | Brian | Simple Gantt of my projects and my teammates' | Partial | Project Gantt (MVP, 5.6); team Gantt across projects later (I-37) |
| FB-1041 | Brian | Extract RAID for Gainsight and CSMs | MVP | 5.14 |
| FB-1042 | Brian | Easy date editing: inline table or drag in a Gantt | MVP | 5.6 List and Gantt (D32) |
| FB-1043 | Brian | Team capacity against demand | Partial | Unassigned list and workload (MVP, 5.19); report later (I-15) |
| FB-1044 | Brian | Tags for industry and skills | Later | I-18 |
| FB-1045 | Brian | Scenario planning | Later | I-19 |
| FB-1046 | Clément | Stages: Initiate, Design, Build, Deploy, Transition | MVP | P8, 3.2 |
| FB-1047 | Clément | Assign tasks to customer stakeholders | MVP | 2.1, 5.11 |
| FB-1048 | Clément | Stakeholder list, Mitti and customer | MVP | 3.2, 5.11 |
| FB-1049 | Clément | Simple shareable Gantt; ready-to-start tasks by owner | MVP | 5.6, 5.7 Ready status, 5.13 |
| FB-1050 | Clément | Dependencies; effective launch date; tasks ready | MVP | 5.7, 5.8 |
| FB-1051 | Clément | Link to the client folder in the CS&I drive | MVP | 4.3 Drive (link); sync later (I-17, I-34) |
| FB-1052 | Clément | Milestones in templates, on the timeline | MVP | 3.2, 5.6 |
| FB-1053 | Clément | Connectors: Calendar, Google Tasks, Claude, Glean | Partial | Calendar, Claude, Glean (MVP, 4.3); Google Tasks later (I-38) |
| FB-1054 | Clément | Links to Salesforce, Periscope, Drive | MVP | P3, 4.4 |
| FB-1055 | Clément | Walk through Project tracker v2 | MVP | R7, P8b |
| FB-1056 | Edwin | Ben Edwards' project tracking tool | Open | Not yet reviewed (9.3) |
| FB-1057 | Dino | Multi-select filters on Projects | MVP | 5.3 |
| FB-1058 | Anthony | Template wording from the methodology inventory | MVP | R1, 5.16 |
| FB-1059 | Dino | Claude pre-fills the timesheet | Later | I-12 |

## 9.2 Summary

| Status | Count |
|---|---|
| MVP | 39 |
| Partial | 9 |
| Principle | 2 |
| Later | 4 |
| Out | 3 |
| Open | 2 |
| **Total** | **59** |

Counted from the matrix rows. Every feedback item is placed; none is silently dropped. Partial items are in the MVP for the part users touch daily, with the rest in the backlog.

## 9.2b New features checked against the feedback

Checked on 2026-12-05 after adding signals (5.25) and reports made by Claude (5.26).

| Feedback | Match or conflict | Resolution |
|---|---|---|
| FB-1015 (Edwin): "You should not be able to ... manipulate data in this tool" | **Possible conflict** with Claude changing data | Edwin's point is about **source systems** (Salesforce); his own note accepts managing work in the tool. Signals change platform data only, never Salesforce, and only on the user's click (D34). |
| FB-1031 (John): reporting needs "Claude is too expensive to use regularly" | **Conflict** with Claude-made reports | Claude designs a report **once**; the platform renders it with live data at no Claude cost. Signals run only on new content or on "Scan now". CSV export stays for anything else. |
| FB-1002 (Edwin): every number links to its list | Match | Claude-made reports follow 6.2, including links (5.26). |
| FB-1020 (Edwin): time frames, and reuse the best of the CS&I dashboard | Match | Report definitions expose time frame filters; the dashboard's reports can be rebuilt as definitions. |
| FB-1019 (Edwin): no em dashes, complete sentences | **Risk** in Claude output | Every prompt states the rule (8.9), and validation replaces any em dash before display. |
| FB-1026 (Brooke, John): link RAID items and tasks | Match | Signals match existing RAID items and propose updates instead of duplicates. |
| FB-1028 (Brooke, Kyran): data gaps from stale statuses | Match | Signals catch "task done" and date changes from calls that Salesforce never shows. |
| FB-1059 (Dino): Claude pre-fills timesheets | Match, later | Signals use the same Gong and Gmail reading, so I-12 reuses it. |
| FB-1033, FB-1041 (John, Brian): share RAID | Match | Signal excerpts are internal and never exported in customer-facing exports. |

**Result:** two conflicts (FB-1015, FB-1031), both resolved in the design. One risk (FB-1019), handled by validation.

## 9.3 Open items before the build

Two items are Open (FB-1010, FB-1056), and FB-1020 is Partial because one of its inputs is unreviewed. None blocks the start of the build.

| Item | What's needed |
|---|---|
| FB-1010 | Edwin's ARR calculation doc, to check that Team ARR from Salesforce matches his method |
| FB-1020 | The recent CS&I dashboard, to reuse its best report ideas in section 6 |
| FB-1056 | Ben Edwards' project tracking tool, to compare features with R7 |
