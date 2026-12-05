# 13. Demo checklist and known limits

Written on Thursday 10 December 2026 for the rehearsal. It follows the script in 10.3. Check each step on the real project before the demo.

## Before you start

1. Open the artifact on claude.ai (not a copy), signed in as yourself.
2. Allow Claude when the first prompt appears. Press Ask Claude once on any project, so no prompt appears during the demo.
3. Have one AC Request ready on Home, and one started project (AC-17470) with some tasks done.

## Steps and what to say

| # | Step | What to check | If it does not work |
|---|---|---|---|
| 1 | Home | My projects by RAG, My tasks, the new AC Request | Say "Salesforce is slow" and go to Projects |
| 2 | Start the project | Setup form pre-filled, badges, tier missing | Use the project that is already started |
| 3 | Plan preview | Forecast against target, then Create | Skip to the started project |
| 4 | Work the plan | Gantt drag moves successors. Mark the kickoff done and the next tasks become Ready | Edit dates in the Plan tab, which does the same |
| 5 | Something goes wrong | Block a task with a reason. RAG changes. Open Details, press Raise an issue | Add the item on the RAID tab |
| 6 | Ask Claude | Recover a late project, then Apply one change. Then Scan now in Signals: accept the risk, leave the customer-visible date for its own click | Show Propose next steps, or read the prepared answer aloud |
| 7 | Customer view | Switch it on: internal data disappears. Create Gmail draft. Copy MAP | Show the customer view only |
| 8 | Timesheet | Log hours by project, then By task | Mode A only |
| 9 | Team | Workload not capped at 100%, unassigned AC Requests | Projects list filtered by region |
| 10 | Close | Section 9 (59 pieces of feedback) and section 11 (Rocketlane gap) | None needed |

## Known limits (say them before they are asked)

- Claude only runs on a click, and the first run asks for consent.
- Signals scan on "Scan now", not on project open. Edit is available for RAID items and next steps. Date changes can be accepted or dismissed.
- The Team view lists everyone who owns a started project. It does not yet filter to the manager's regions, and the unassigned list uses the region of the person who created the request (`Created_by_L2_Region__c`), because `Region__c` is empty on most requests.
- Periscope shows seat usage only. It needs the Periscope organization ID on the Team record.
- The Gantt can be dragged with a mouse. The Plan tab is the keyboard alternative.
- Built since the first list: print from the customer view, archived items with Restore, baseline ghost bars on the Gantt, time per task and "Export my time CSV", import tasks from CSV, task comments, Reports made by Claude, and the template editor.
- Template editor: rows can be edited, added, and reordered, never deleted. Publishing needs write access to the `templates` database path, which the rules give to the artifact owner only. Other managers can edit and preview a draft but the publish will say it was not saved. Integration, Content Design, and Assisted Trial templates are not built.
- Also built: Kanban swimlanes (owner, phase, group), time CSV for other people (managers and admin only, hours only, each export logged in `timeExports`), task sets (save a group or plan as a personal set, add sets or add-ons to a project), and links on tasks.
- Task sets and the people list for the time export are stored in `personalSets/{userId}/sets` and `directory/{userId}`. The database default lets any signed-in viewer read these paths, so "personal" means kept under your name, not hidden.
- Attachments are https links only. The artifact has no file store, so files cannot be uploaded. Links are internal and never in the customer view.
- Not built: publishing a task set or template to a shared library for the whole team (the `templates` path is owner-write), Integration, Content Design, and Assisted Trial templates.

## Release blockers checked (8.8)

Customer view leak test (unit and browser), no hard deletes in code, malformed Claude answers rejected, each connector off, names on every control. Database rules at lower access levels must still be checked on the published artifact with a second account.
