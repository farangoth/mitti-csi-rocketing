# 02. Users, roles and permissions

> CS&I Delivery Platform. Design document, section 2 of 10.
> Owner: Clément Savalle-Anthonioz. Status: Draft v0.1 (2026-12-05).
> Depends on: section 1 (P1, P2, P4, P7), research notes R2, R4, R5.

---

## 2.1 Who uses the platform

There are two kinds of people: **users**, who open the platform, and **named people**, who appear in plans but never open it.

### Users (open the platform)

| Role | Who | What they do |
|---|---|---|
| **COM** | Customer Onboarding Managers | Run implementation projects. Main user. |
| **CSE** | Customer Success Engineers | Run integration projects, or the technical stream inside an implementation. |
| **CDA** | Content Design team | Run Content Design projects, or the content stream inside an implementation. |
| **Manager** | All CS&I regional leaders: Edwin Davidian (EMEA), Anthony Keogh (APAC), Dino Sammarco (Director, global, and AMER lead) | Oversee projects and people in their regions. Create projects by hand. Manage templates. |
| **Internal viewer** | **Everyone outside CS&I** (AE, CSM, TA, leadership, any other Mitti staff), except the support admins | Read all projects to stay informed. No editing at all (D33). |
| **Admin** | Clément (Hackmas), then the support team: Allie Baxter, Tria Bondoc, Dino Sammarco (D31) | Assign roles, manage platform settings and the template library. |

A person has one role. Admin can be combined with any other role. Allie and Tria are outside CS&I and hold Admin only; they are the only people outside CS&I who can change anything.

### Named people (never open the platform)

| Group | Examples | Where they come from |
|---|---|---|
| **Mitti team on the account** | AE, CSM, TA, CSA, partner contacts | Salesforce account team and opportunity |
| **Customer stakeholders** | Project lead, IT lead, economic buyer, champion, admin, end users | Salesforce contacts and contact roles, then edited by the COM |

Named people can own tasks, hold RACI roles, and own RAID items. They see their tasks only through what the COM shares: screen share in customer view, email summary, or the Trumpet MAP. (FB-1047, FB-1048)

## 2.2 Permissions

✅ allowed, 🔸 own projects only, ❌ not allowed.

"Own projects" means projects where the user is the project owner or a member (section 2.3).

### Projects

| Action | COM / CSE / CDA | Manager | Internal viewer | Admin |
|---|---|---|---|---|
| See all projects | ✅ | ✅ | ✅ | ✅ |
| Start a project from an AC Request assigned to them | ✅ | ✅ | ❌ | ✅ |
| Create a project by hand (no AC Request) | ❌ | ✅ | ❌ | ✅ |
| Edit setup (tier, use cases, rollout, modules) | 🔸 | ✅ | ❌ | ✅ |
| Change project owner or members | ❌ | ✅ | ❌ | ✅ |
| Close a project | 🔸 | ✅ | ❌ | ✅ |
| Archive a project | ❌ | ✅ | ❌ | ✅ |
| Delete a project | ❌ | ❌ | ❌ | ❌ |

Notes:
- **Nothing is ever deleted.** Projects, tasks, and RAID items are archived. Archived items stay searchable and can be restored by a manager.
- Closing a project prompts "Close it in Salesforce too" with a link to the AC Request (P1).
- Projects come from AC Requests (P2). Manual creation is for managers only (FB-1014).

### Plan, tasks and logs

| Action | COM / CSE / CDA | Manager | Internal viewer | Admin |
|---|---|---|---|---|
| Add, edit, reorder, archive tasks | 🔸 | ✅ | ❌ | ✅ |
| Assign tasks to anyone, including named people | 🔸 | ✅ | ❌ | ✅ |
| Update the status of a task assigned to them on another project | ✅ | ✅ | ❌ | ✅ |
| Edit RAID, RACI, RAG, next steps | 🔸 | ✅ | ❌ | ✅ |
| Comment on tasks and RAID items | ✅ | ✅ | ✅ | ✅ |

### Time

| Action | COM / CSE / CDA | Manager | Internal viewer | Admin |
|---|---|---|---|---|
| Log their own time | ✅ | ✅ | ❌ | ✅ |
| See other people's time | ❌ | ✅ | ❌ | ✅ |
| Edit other people's time | ❌ | ❌ | ❌ | ❌ |

Managers see time for their region. Time entries are only edited by the person who logged them, so the record stays theirs.

### Templates and settings

| Action | COM / CSE / CDA | Manager | Internal viewer | Admin |
|---|---|---|---|---|
| Use templates | ✅ | ✅ | ❌ | ✅ |
| Save a project as a personal template | ✅ | ✅ | ❌ | ✅ |
| Edit the official template library | ❌ | ✅ | ❌ | ✅ |
| Edit their own settings and saved filters | ✅ | ✅ | ✅ | ✅ |
| Assign roles, edit platform settings | ❌ | ❌ | ❌ | ✅ |

### Views, exports and Claude

| Action | COM / CSE / CDA | Manager | Internal viewer | Admin |
|---|---|---|---|---|
| Switch to customer view | ✅ | ✅ | ✅ | ✅ |
| Export to CSV | ✅ | ✅ | ✅ | ✅ |
| Generate an email summary (draft only) | 🔸 | ✅ | ❌ | ✅ |
| Copy MAP for Trumpet (D23) | 🔸 | ✅ | ❌ | ✅ |
| Use the Claude advisor | ✅ | ✅ | ✅ | ✅ |
| Team reports (capacity, utilisation) | ❌ | ✅ | ❌ | ✅ |

Notes:
- The platform never sends an email or message to a customer. It produces a draft that the user reviews and sends themselves.
- Copy MAP only includes customer-visible items. When the direct push arrives (I-35), it will always show a preview and need a confirmation click, because a MAP is customer-facing.
- Claude advice and signals are suggestions; the user accepts each change (D34).

## 2.3 Project ownership and membership

Each project has:

| Field | Meaning | Source |
|---|---|---|
| **Owner** | One COM, CSE, or CDA accountable for the project | AC Request owner in Salesforce |
| **Members** | Other users working on it, e.g. a CSE on an onboarding project | Added when an extra stream is in scope (technical, content design), or by a manager |
| **Mitti team** | AE, CSM, TA, and others as named people | Salesforce |
| **Customer stakeholders** | Named people | Salesforce contacts, then edited |

If the AC Request owner changes in Salesforce, the platform shows a banner: "Owner changed in Salesforce to X. Update here?" A manager confirms. The platform never moves ownership silently.

## 2.4 Identity and matching to Salesforce

- The platform knows who is viewing through claude.ai (artifact `user` capability, with email).
- **"My projects"** and default filters match the viewer's **Salesforce user id** (from `getUserInfo`) to the AC Request owner id (`OwnerId`). Email does not work: the artifact `user` email can differ from the Salesforce email (checked 2026-12-05: different domains), and may be not shared. (FB-1008, FB-1039)
- **Region** comes from the AC Request's Level 2 Region, not from the person. Managers can cover several regions. (FB-1001, FB-1023)
- **Active users only.** People inactive in Salesforce don't appear in pickers or the team list. Their past work stays visible with an "inactive" label. (FB-1021, FB-1022)

## 2.5 Roles list

Roles are kept in the platform's database and managed by the admin in Settings.

| Field | Values |
|---|---|
| Person | claude.ai identity, email |
| Role | COM, CSE, CDA, Manager, Internal viewer |
| Admin | Yes or no |
| Regions | One or more Level 2 Regions (managers) |
| Active | Yes or no |

**Role detection.** The platform must work for anyone who opens it, with no admin step first. On first visit, it suggests a role from the person's **Salesforce job title**, not their Salesforce role name. The role names aren't reliable: Anthony Keogh's title is "Manager, Customer Solutions & Implementation", but his Salesforce role is "Manager, Customer Success, APAC, Segment 2".

| Salesforce title contains | Suggested role |
|---|---|
| Customer Onboarding Manager | COM |
| Customer Success Engineer | CSE |
| Content Design, Learning Experience Designer | CDA |
| Manager or Director, Customer Solutions & Implementation | Manager (confirmed by the admin) |
| Anything else, or no match (anyone outside CS&I) | Internal viewer, read only (D33) |

- COM, CSE, CDA, and Internal viewer apply straight away.
- **Manager** needs the admin's confirmation, because it unlocks manual project creation and other people's time. Until then, the person works as a COM, CSE, or viewer.
- The admin can change any role in Settings.
- **Where the role is stored (Monday build).** Resolution order: admin-set `roles/{userId}` first, then the person's own confirmation in the private `data/users/{userId}/profile`, then detection from the Salesforce title. A person who says "This isn't right" on first visit saves their choice to their private profile only. Only the admin can change the shared `roles/{userId}` document.

## 2.5b First visit

Because anyone can open it, the first visit must explain itself.

1. **Welcome:** one screen on what the platform does and what it reads.
2. **Connect your tools:** a checklist of the connectors the platform uses (Salesforce, Drive, Gmail, Calendar, Slack, Glean, Atlassian, Periscope, Trumpet), showing which ones are connected and which are missing. Each feature that depends on a missing connector shows as unavailable, with a short reason. Nothing breaks.
3. **Your role:** the suggested role, with "This isn't right" to flag it to the admin.
4. **Your projects:** AC Requests assigned to them that aren't projects yet, each with a "Start project" button. Internal viewers land on the all-projects list.

Every empty screen says what will appear there and how to get it.

## 2.6 Customer view

The customer view is a **display mode**, not a role (P4). Any user can switch it on, for example before sharing their screen on a call.

| Shown | Hidden |
|---|---|
| Phases, milestones, tasks, dates, owners | ARR, pricing, credits, internal notes |
| Next steps, RAG, RACI | RAID items marked internal |
| Customer-facing comments | Time logged, effort, delay in working days |
| Macro timeline | Internal-only tasks (e.g. internal syncs, Salesforce updates) |
| | Other customers' projects, team and capacity views |

Rules:
- Every task, RAID item, and comment has an **"Internal"** flag. Template tasks such as "Internal Sync" are internal by default.
- A clear banner shows that customer view is on, and it stays on until switched off.
- Customer view works on one project at a time. The project list and search are disabled while it's on, so another customer's name can't appear on screen.

## 2.7 Personal settings

Stored privately per user (artifact per-user storage). (FB-1029)

| Setting | Default |
|---|---|
| Landing page | My projects |
| Default task view | List (or Kanban, Gantt) |
| Timesheet mode | Weekly by project (or weekly task grid). Can be overridden per project. (D4) |
| Saved filters | None |
| Regions | From the role |
| Theme | Follows the device (light or dark) |
| Week starts on | Monday |
| Time zone | From the device (see 2.12) |

## 2.8 Accountability

- **Activity log** per project: who changed what and when. Covers tasks, dates, status, RAID, and setup.
- **Versions:** the plan is snapshotted on every save, so a manager can see or restore an earlier version. (From Project tracker v2, R7.)
- The activity log can't be edited or switched off.

## 2.9 Known limits (Hackmas)

Section 8 covers these in detail. Flagged here because they affect permissions:

1. **Fine-grained rules are enforced in the app, not by the database.** The artifact database controls access by level (view, contribute, edit) and by path. It can't natively check "owner or member of this project" or "manager of this region". The app enforces those rules, and the activity log records every change. For Hackmas this is acceptable. A production build would need a proper backend.
2. **Managers should not be artifact Editors.** Editors can republish the page code. Managers get their extra rights from the roles list instead.
3. **Shared cache.** When one user's connector reads Salesforce, anything saved to the shared database is visible to every platform user. Only the fields the platform needs are stored.
4. **Organisation only.** Viewers outside Mitti get no connector or database access, which matches "no customer login".

## 2.10 Traceability

| Feedback | Covered by |
|---|---|
| FB-1008 Filter by owner, everywhere | 2.4 "My projects", 2.7 saved filters |
| FB-1014 Only managers create projects by hand | 2.2 Projects |
| FB-1015 Don't manipulate source data, but manage work here | 2.2 notes, P1 |
| FB-1021, FB-1022 Leavers and wrong regions in the team list | 2.4 active users, region from Level 2 Region |
| FB-1029 Saved filters | 2.7 |
| FB-1039 Quick access to My projects | 2.4, 2.7 landing page |
| FB-1047, FB-1048 Assign tasks to customer and Mitti stakeholders | 2.1 named people, 2.3 |

## 2.11 Decisions

| # | Decision |
|---|---|
| D16 | Managers are all CS&I regional leaders: Edwin Davidian, Anthony Keogh, and Dino Sammarco. |
| D17 | The platform must be ready for anyone in the organisation to open, with role detection and a first-visit flow. |
| D18 | CDA is a role in the MVP. |
| D19 | Internal viewers see all projects. |
| D33 | Anyone outside CS&I can view but not modify, except the support admins Allie Baxter and Tria Bondoc (D31). |

## 2.12 Time zones

The team works across Sydney, Manila, Manchester, Kansas City, and Austin. Every user has their own time zone (from the device, editable in settings). Due dates, "today", and working days are calculated in the viewer's time zone. The Rocketlane trial flagged a single account-wide time zone as its biggest problem (CSI-10).
