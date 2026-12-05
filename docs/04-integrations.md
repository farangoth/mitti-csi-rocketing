# 04. Integrations

> CS&I Delivery Platform. Design document, section 4 of 10.
> Owner: Clément Savalle-Anthonioz. Status: Draft v0.1 (2026-12-05).
> Depends on: section 1 (P1, P3, P4, hosting), section 3 (3.3, 3.4, 3.8), research notes R4, R5.
> Tool names below were checked against the connectors available on 2026-12-05. Exact connector display names for the artifact manifest are confirmed at build time with `listTools()`.

---

## 4.1 Rules for every integration

1. **Read only by default.** Only two writes exist in the MVP: a Gmail **draft** and a Trumpet **MAP push**. Both need the user's click, and the Trumpet push shows a preview first. Nothing is ever sent to a customer by the platform.
2. **Every connector is optional.** If a viewer hasn't connected a tool, or denies access, the features that need it show as unavailable with a one-line reason. The rest of the platform works.
3. **The viewer's own access applies.** The platform calls each connector as the person viewing the page. Two people may see different Gmail or Slack results. Shared data comes from the database, not from someone else's connector.
4. **Refresh on open, plus a Refresh button.** There is no background sync (R5). Every cached value shows its age.
5. **Ask for the least.** The artifact declares only the tools it calls (4.6). Consent is asked once, at first use, not on load.
6. **Links first.** Where a link is enough for the MVP, the platform links instead of syncing (P3).

## 4.2 Overview

| Source | What it gives the platform | Direction | When | MVP |
|---|---|---|---|---|
| **Salesforce** | AC Requests, Opportunity, Team, contacts, users | Read | Open, Refresh | ✅ Core |
| **Periscope** | Org overview, seats, users, templates, SSO, training | Read | Project open | ✅ Overview card |
| **Trumpet** | Customer pod, Mutual Action Plan | Link, copy (MVP); write MAP later | On click | ✅ Link and "Copy MAP" |
| **Claude** | Advisor, extraction, proposals | In-page | On click | ✅ |
| **Google Calendar** | Upcoming and past customer meetings | Read | Project open | ✅ List |
| **Gmail** | Email summary drafts; threads for signals | Write draft; read | On click; project open | ✅ Draft and signals |
| **Gong** (through Glean) | Calls and call content | Read | Project open, advisor, signals | ✅ List, advisor context, signals |
| **Google Drive** | Client folder | Read | Project open | ✅ Link |
| **Slack** | Account channel | Read | Project open | ✅ Link |
| **Confluence** | Account pages, methodology and playbooks | Read | Project open | ✅ Links |
| **Jira** | Linked technical tickets | Read | Project open | ✅ Link |

## 4.3 Connector by connector

### Salesforce (read only)

Connector: Salesforce Read only. Tools: `soqlQuery`, `getUserInfo`.

| Use | Query |
|---|---|
| Who am I, my role | `getUserInfo` (title, email, manager) |
| My AC Requests not yet projects | `CSM_Requests__c` where `OwnerId` = me, `Request_Type__c` in (Onboarding, Assisted Trial, Technical, Content Design), status not Closed or Won't Complete |
| Setup pre-fill | The AC Request fields in 3.4, plus `Opportunity`, `Team__c` by ID |
| Stakeholders | `Contact` by the IDs on the AC Request; Opportunity owner (AE); Team CSM |
| Role detection, active users | `User` by email: `Title`, `IsActive` |
| Manager views | AC Requests by `Created_by_L2_Region__c` or Opportunity Level 2 Region |

Rules:
- Always select named fields and use a `LIMIT`. Never `SELECT *`-style reads of 198 fields.
- Batch by ID with `IN (...)` to avoid one call per project.
- Deep links use the record ID: `https://safetyculture.lightning.force.com/lightning/r/{Object}/{Id}/view`.

### Periscope (read only)

Connector: Periscope (production, all regions). Org ID from `Team__c.Role_ID__c`.

| Use | Tool |
|---|---|
| Overview card: subscription, seats, restrictions | `get_org_overview` with `include = details,subscription,seats` |
| Seats used against bought | `get_seat_usage` |
| Templates in the org (feeds the scope meter as evidence) | `list_org_templates` |
| Users and last seen (adoption) | `get_org_users`, `list_users_last_seen` |
| SSO status | `get_org_sso_settings` |
| Training module | `get_org_training_overview` |
| Integrations in place | `list_integrations` |

**Evidence chips (MVP: overview only; on tasks later, I-30).** Periscope facts can be shown next to related tasks as evidence, for example "SSO: configured" on an SSO task, or "12 templates in the org" on Template Creation. Evidence never completes a task. The owner does.

### Trumpet

Link: `Team__c.Trumpet_Pod_Edit_URL__c`. MCP server `https://trumpet.app/api/mcp` (R4).

| Use | Tool |
|---|---|
| Find the MAP in the pod | `get-mutual-action-plan-from-pod` |
| Create a MAP if none | `add-mutual-action-plan` |
| Add or update groups and steps | `add-group-to-mutual-action-plan`, `add-step-to-mutual-action-plan`, and the update tools |

**MVP (D23):**
- A link to the pod from the Team record.
- A **"Copy MAP"** button: next steps, milestones, and RACI owners as formatted text, grouped by phase, ready to paste into the pod. Only customer-visible items are included (section 2.6).

**Later (I-35), direct MAP push:**
1. The user clicks "Update Trumpet MAP" on a project.
2. The platform reads the current MAP and shows a **preview**: steps to add, change, and leave alone.
3. Only customer-visible items are included. Internal items never leave.
4. The user confirms. The platform writes and records the push in the activity log.
5. Groups map to phases. Steps map to next steps and milestones, with owner and due date.

The Trumpet connector's tools failed to load on 2026-12-05, which is why the push is not in the MVP.

### Claude (in-page)

Artifact `sample` capability. Uses:
- **Advisor** (D8): late-project recovery, proposed next steps, plan adaptation. Input: the project's plan, RAG, RAID, dates, and recent call and email context. Output: suggestions, each with an "Apply" button that shows the exact change first.
- **Extraction:** stakeholders from free-text Salesforce fields; use cases from `Use_Case__c` (3.4).
- **Summaries:** email summary drafts and MAP wording.

Rules:
- Each call states its instructions and data in full; Claude keeps no memory between calls.
- Claude changes data only when the user applies a suggestion (D34).
- Section 5 specifies the advisor prompts and outputs.

### Google Calendar (read only)

Tool: `list_events` with `fullText` = the customer's email domain (from Salesforce contacts), from 30 days back to 30 days ahead.

- Project page: next and last customer meetings, with links.
- Suggests links between meetings and tasks with matching names (e.g. "Kick off", "Admin Training"). The user accepts each link.

### Gmail (draft only in the MVP)

Tool: `create_draft`.

- "Email summary" produces a draft in the user's Gmail: next steps, RAG, RACI, and milestones, in the customer view rules. The user reviews and sends it themselves.
- Recipients are pre-filled only from the project's customer stakeholders, and shown for review. Nothing is sent.
- **Reading threads is in the MVP for signals (5.25):** `search_threads` with the customer's domain since the last scan, then `get_thread` for the matching threads. Read for the viewer's own mailbox only. Bodies are sent to Claude and never stored.
- Activity history and the timesheet pre-fill stay later (I-31, I-12).

### Gong, through Glean (read only)

Tools: `meeting_lookup` and `search` with `app = gong` and the account name; `read_document` for a transcript when the advisor needs it.

- Project page: last calls with date, title, and link.
- Advisor context: summaries of the last calls, read only when the user asks for advice.
- Signals (5.25): transcripts of calls newer than the last scan, through `read_document`, sent to Claude and never stored.

### Google Drive (read only)

Tool: `search_files` with the account name, scoped to the CS&I client folder root (D24):
`https://drive.google.com/drive/folders/1EwvnMWoUH3bB1V6D2FHWoa2v14PB83cD`
Query shape: `'1EwvnMWoUH3bB1V6D2FHWoa2v14PB83cD' in ancestors and mimeType = 'application/vnd.google-apps.folder' and title contains '<account>'`.

- Project page: link to the client folder. If several match, the user picks once and the choice is saved.
- Moving to the GTM Customer Documents Hub (Account, Team, Phase structure) is later (I-36).
- Task deliverable links are typed in by the user (MVP).

### Slack (read only)

Tool: `slack_search_channels`. Channels follow `{region}_{team}_onboarding` (D25), e.g. `#emea_hex_onboarding` for The Hex Group.

- Region is the Level 1 region in lowercase (`emea`, `apac`, `amer`).
- The team part is a short name, not the full Salesforce name, so search with keywords `[region, "onboarding"]` plus the main word of the account name.
- Project page: link to the channel, confirmed once and saved.
- No posting in the MVP.

### Confluence and Jira (read only)

Tools: `searchConfluence`, `getConfluenceContent`; `getJiraIssue`, `searchJiraIssuesUsingJql`.

- Project page: link to the account's ONBOARD Team page if one exists.
- Template tasks: links to the methodology collateral and playbooks (R1).
- Jira: link from `Link_to_Jira__c`.

## 4.4 Matching a project to other tools

| Tool | Key | Match method |
|---|---|---|
| Salesforce | AC Request ID | Exact |
| Periscope | `Team__c.Role_ID__c` | Exact |
| Trumpet | `Team__c.Trumpet_Pod_Edit_URL__c` | Exact |
| Calendar, Gmail | Customer email domain | From Salesforce contacts; editable |
| Gong | Account name | Search, confirmed once |
| Drive | Account name | Search under the root folder, confirmed once, then saved |
| Slack | Region and account name | `{region}_{team}_onboarding` search, confirmed once, then saved |
| Confluence | Account name | Search, confirmed once, then saved |

Saved matches are stored on the project, so the next viewer doesn't repeat the search.

## 4.5 Failure handling

| State | What the user sees |
|---|---|
| Not connected | "Connect Gmail to draft emails." Link to the first-visit checklist (2.5b). |
| Access denied by the viewer | Feature hidden for this visit. No repeat prompts. |
| Temporary error | "Couldn't reach Periscope. Showing data from 3 hours ago." Retry button, only for retryable errors. |
| Not found (no pod, no channel) | "No Trumpet pod for this Team yet." No error styling. |
| Policy block | Feature shown as unavailable, no retry. |

No connector failure blocks another one, or blocks editing the plan.

## 4.6 Artifact manifest (MVP)

The page declares `db`, `user` (with profile and email), `sample`, `downloads`, and `mcp` with only these tools. Server names are the connector display names on claude.ai, checked 2026-12-05 (note the parentheses in "Salesforce (Read only)"):

| Server | Tools |
|---|---|
| Salesforce (Read only) | `soqlQuery`, `getUserInfo` |
| Periscope | `get_org_overview`, `get_seat_usage`, `list_org_templates`, `get_org_users`, `list_users_last_seen`, `get_org_sso_settings`, `get_org_training_overview`, `list_integrations` |
| Google Calendar | `list_events` |
| Gmail | `create_draft`, `search_threads`, `get_thread` |
| Glean | `search`, `meeting_lookup`, `read_document` |
| Google Drive | `search_files` |
| Slack | `slack_search_channels` |

**Declared on 9 Dec 2026 (verified against the live connectors):** `Gmail` (`create_draft`, `search_threads`, `get_thread`), `Glean` (`search`), `Periscope` (`get_seat_usage`), `Google Calendar` (`list_events`), and `sample`. The other tools in this table are declared when the feature that uses them is built (Drive, Slack, Atlassian MCP, the other Periscope tools).
| Atlassian MCP | `searchConfluence`, `getConfluenceContent`, `getJiraIssue` |

## 4.7 Load and limits

- Salesforce is read per screen, not per row: one query for "My AC Requests", one batched read per project.
- Periscope, Calendar, Gong, Drive, and Slack are read only when a project page opens, and cached with their age.
- The project list uses the database only, so it loads fast for anyone.
- Claude calls run only on a click.

## 4.8 Traceability

| Feedback | Covered by |
|---|---|
| FB-1009 Click into the AC Request | 4.3 Salesforce deep links |
| FB-1033, FB-1041 Share RAID and next steps | 4.3 Trumpet MAP, Gmail draft, CSV (P5) |
| FB-1051 Link with the client folder | 4.3 Drive |
| FB-1053 Connectors: Calendar, Claude, Glean | 4.3 Calendar, Claude, Gong through Glean |
| FB-1054 Links to Salesforce, Periscope, Drive | 4.4 |
| FB-1059 Timesheet pre-fill from email and Gong | I-12, using the same Gmail and Glean tools |

## 4.9 Decisions

| # | Decision |
|---|---|
| D23 | Trumpet in the MVP is a pod link and a "Copy MAP" button. Direct MAP push is an improvement (I-35). |
| D24 | Drive search is scoped to the CS&I client folder root. The GTM Customer Documents Hub is an improvement (I-36). |
| D25 | Slack channels follow `{region}_{team}_onboarding`. Checked against `#emea_hex_onboarding`. |
