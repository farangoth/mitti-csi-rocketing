# 13. Demo checklist and known limits

> Follows the script in 10.3. Check each step on a real project before the demo. What is and is not built is in `14-coverage.md`.

## Before you start

1. Open the artifact on claude.ai (not a copy), signed in as yourself.
2. Allow Claude when the first prompt appears. Press Ask Claude once on any project, so no prompt appears during the demo.
3. Have one AC Request ready on Home, and one started project with some tasks done.
4. Open the Welcome page once as admin. Under Roles, set the managers (Edwin Davidian, Anthony Keogh, Dino Sammarco) after each of them has opened the platform once. Without this they do not see the Team view.

## Steps and what to say

| # | Step | What to check | If it does not work |
|---|---|---|---|
| 1 | Home | My projects by RAG, My tasks, the new AC Request | Say "Salesforce is slow" and go to Projects |
| 2 | Start the project | Setup form pre-filled, badges, tier missing | Use the project that is already started |
| 3 | Plan preview | Forecast against target, then Create | Skip to the started project |
| 4 | Work the plan | Gantt drag moves successors. Mark the kickoff done and the next tasks become Ready. Show the Board with swimlanes by owner | Edit dates in the Plan tab, which does the same |
| 5 | Something goes wrong | Block a task with a reason. RAG changes. Open Details, press Raise an issue | Add the item on the RAID tab |
| 6 | Ask Claude | Recover a late project, then Apply one change. Then Scan now in Signals: accept the risk, leave the customer-visible date for its own click | Show Propose next steps, or read the prepared answer aloud |
| 7 | Customer view | Switch it on: internal data disappears. Create Gmail draft. Copy MAP. Print | Show the customer view only |
| 8 | Timesheet | Log hours by project, then By task | Mode A only |
| 9 | Team | Workload not capped at 100% and filtered by region, unassigned AC Requests, time export for one person | Projects list filtered by region |
| 10 | Make it yours | Templates: open the card, edit a title, preview the plan, publish version 2. New projects use it | Show the preview only |
| 11 | Close | Section 9 (59 pieces of feedback) and section 11 (Rocketlane gap) | None needed |

## Known limits (say them before they are asked)

- Claude only runs on a click, and the first run asks for consent.
- Signals scan on "Scan now". They can change RAID, next steps, owners, dates, and mark tasks Done. Nothing else.
- The Team view lists everyone who owns a started project. It does not filter to the manager's regions. The unassigned list uses the region of the person who created the request (`Created_by_L2_Region__c`), because `Region__c` is empty on most requests.
- People appear in the Roles table and the time export only after they have opened the platform once on the current build.
- Periscope shows seat usage only. It needs the Periscope organization ID on the Team record.
- The Gantt drags with a mouse. The Plan tab is the keyboard alternative.
- Only the artifact owner can publish a template, because the database rule for `templates` is owner-write. Other managers can edit and preview a draft.
- Task sets, the people list, and time export logs live under `personalSets`, `directory`, and `timeExports`. The database lets any signed-in viewer read these paths, so "personal" means kept under your name, not hidden.
- Attachments are https links. The artifact has no file store.
- The Archived panel restores tasks, RAID, next steps, people, and RACI. Archived projects are restored from the Projects page, by managers and admin.
- Edit setup covers region, links, Periscope organization ID, and templates planned. It does not change the tier, dates, or plan.
- Platform settings hold the RAG thresholds only. A project's stored RAG updates when its owner or a manager opens it.
- Not built: create a project by hand, Integration, Content Design, and Assisted Trial templates, Projects I follow, and the Change Request link.

## Release blockers checked (8.8)

Customer view leak test (unit and browser, with an allow-list so nothing shows unless marked shareable), no hard deletes in code, malformed Claude answers rejected, each connector off, names on every control. Database rules at lower access levels must still be checked on the published artifact with a second account.
