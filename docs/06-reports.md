# 06. Reports and analytics

> CS&I Delivery Platform. Design document, section 6 of 10.
> Owner: Clément Savalle-Anthonioz. Status: Draft v0.1 (2026-12-05).
> Depends on: sections 3 and 5. Most reports are improvements (I-14 to I-16); this section defines them now so the MVP stores the right data.

---

## 6.1 Principle

The MVP has **no report pages**, apart from the Team view (5.19). It does have **report-ready data**: every field the later reports need is captured from day one, so nothing has to be rebuilt.

| Later report | Data the MVP already captures |
|---|---|
| Quarterly created, open, closed | Project created, closed, and cancelled dates; type; owner; region |
| Capacity | Planned effort per task and owner; time entries; 40-hour capacity |
| Demand | Unassigned AC Requests from Salesforce (5.19) |
| Variance by template | Template source and version per task; planned effort and duration; baseline and actual dates; hours logged |
| Delivery health | RAG history from the activity log; delay per task |

## 6.2 Common rules

These apply to every report, in the MVP Team view and later.

1. **Filters:** multi-select region (L2), role (COM, CSE, CDA), owner, type, tier. The region filter applies to every block on the page and is never reset by a click (FB-1001, FB-1003 to FB-1006).
2. **Time frame:** last quarter, this quarter, next quarter, or custom. Fiscal quarters follow Mitti's fiscal year (6.6). Figures without a date range, such as "oldest open item", stay visible whatever the time frame (FB-1020).
3. **Every number links to its list.** Clicking "5 created" opens the five projects (FB-1002).
4. **Same source as the lists.** Reports count the same records the project list shows, with the same filters, so numbers always match.
5. **Export:** every report table exports to CSV (P5).

## 6.3 Report specs (later)

### R-A. Quarterly flow (I-14, FB-1002)

For the selected quarter, split by COM, CSE, and Content Design:

| Measure | Definition |
|---|---|
| Created | Projects created in the quarter |
| Open | Projects open at any point in the quarter: carried over plus created |
| Closed | Projects closed in the quarter |
| Cancelled | Projects cancelled in the quarter |
| Median time to go-live | Start to actual go-live, for projects closed in the quarter |
| On-time go-live | Share of closed projects whose actual go-live was on or before the go-live target (3.4b) |
| On-time handover | Share of closed projects whose actual handover was on or before the handover target |
| Forecast slip | For open projects: median gap between forecast and target, go-live and handover |

### R-B. Capacity and utilisation (I-15, FB-1028)

Per person, per week, for the next eight weeks and the last four:

| Measure | Definition |
|---|---|
| Planned | Effort of tasks they own that are scheduled that week (effort spread evenly across the task's duration) |
| Logged | Hours from time entries |
| Capacity | 40 hours (D29) |
| Planned and logged utilisation | Planned or logged divided by capacity. **Not capped at 100%.** |

Data quality note shown on the page: open projects past their go-live target are listed separately, because they distort planned hours (FB-1028 note).

### R-C. Capacity against demand (I-15, FB-1043)

Per region: free capacity over the next eight weeks (capacity minus planned) next to unassigned AC Requests and their estimated effort from the tier template.

### R-D. Variance by template (I-16, FB-1025)

Per template and version, for closed projects:

| Measure | Definition |
|---|---|
| Projects | Number closed with this template |
| Effort | Average hours logged against template effort |
| Duration | Average start-to-go-live against template duration |
| By task | The same comparison per template row, to show which activities run over |

Useful once each template has at least five closed projects. The page says so when there are fewer.

### R-E. Delivery health

Portfolio view for managers: projects by RAG, by phase, and by days late; the top risks across projects; blocked tasks by reason.

## 6.4 MVP: the Team view

As specified in 5.19. Its numbers follow the rules in 6.2: region filter on everything, numbers link to lists, workload not capped.

## 6.5b Reports made by Claude (MVP stretch)

Any report, including the ones in 6.3, can be created by Claude as a report definition and rendered by the platform with live data (5.26). This gives ad hoc reports in the MVP without building each report page, and the prebuilt reports in 6.3 can start life as Claude-made definitions that a manager publishes to the team.

## 6.5 Traceability

| Feedback | Covered by |
|---|---|
| FB-1001 Multi-region filter | 6.2 rule 1 |
| FB-1002 Quarterly created, open, closed with links | R-A, 6.2 rule 3 |
| FB-1003 to FB-1006 Filters not applied or reset | 6.2 rules 1 and 4 |
| FB-1020 Time frames, keep undated figures | 6.2 rule 2 |
| FB-1025 Variance by template | R-D |
| FB-1028 Capacity above 100% | R-B |
| FB-1043 Capacity against demand | R-C |

## 6.6 Decisions

| # | Decision |
|---|---|
| D30 | Fiscal year runs July to June. Q1 is July to September. FY27 runs from July 2026 to June 2027. |
