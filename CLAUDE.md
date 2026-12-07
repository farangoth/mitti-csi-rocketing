# CLAUDE.md: CS&I Delivery Platform

Read this file first, every session. It tells you what this is, what state it is in, where things are, and the rules that always apply.

## What this is

A project delivery platform for Mitti's CS&I team (COMs, CSEs, CDAs, managers). It turns Salesforce AC Requests into projects with plans generated from the CS&I methodology, then runs them: tasks, Board with swimlanes, Gantt, RAID, RACI, RAG, next steps, timesheets, templates, reports, a customer view for screen sharing, and a Claude advisor.

- **Hosted as a Claude artifact** on claude.ai (D10). No server. The data lives in the artifact database.
- **MVP demo: Thursday 10 December 2026** (D12). Hackmas initiative by Clément Savalle-Anthonioz.

## State (updated 2026-12-05)

The MVP and every item that was agreed as "stretch" are built. `docs/14-coverage.md` lists feature by feature what is built, partly built, and not built, and what still needs a human check on the published artifact. Read it before you plan any work.

- Branch: `claude/dazzling-noether-kihdbi`. Artifact: "CS&I Delivery Platform (build)", slug `ab3ad001-2861-418f-8dcd-0a122445befc`. Owner-only.
- Publishing is always Clément's call (rule 5 below).

## Where things are

```
CLAUDE.md                  this file
README.md                  short overview, how to run and test
docs/                      the design, plus the state of the build
  00-decisions.md          every decision, D1 to D68, in one list
  00-research-notes.md     sources: methodology, offerings, hours, Trumpet, artifact runtime, brand
  01 to 10                 the design, section by section (10 is the plan and the outcome)
  11-rocketlane-gap.md     gap analysis against the 78 Rocketlane evaluation requirements
  12-task-naming.md        task naming rules. Seed templates use these names.
  13-demo-checklist.md     the demo steps, fallbacks, and known limits
  14-coverage.md           built, partly, not built, and what needs a human check
  99-improvements.md       everything agreed as "later". Do not build these unasked.
assets/logos/              Mitti logos (do not modify)
app/                       the code
```

Code map (`app/src`):

| Folder | What is in it |
|---|---|
| `engine/` | Pure logic with no UI: working-day maths, scheduler, plan generator, seed templates and catalogues, the database store (archive, never delete). |
| `domain/` | Rules and data shapes: plan changes, status, RAG, summary, customer projection, advisor and signal parsing, exports, CSV, reports, templates, task sets, team, time. Each has a `.test.ts`. |
| `ui/` | React pages and panels. `ui/pages/` has one file per screen. `Shell.tsx` is the frame and navigation. |
| `lib/` | `claude.ts` (the `window.claude` wrapper), `untrusted.ts` (text, https links, emails), `payload.ts`. |
| `e2e/` (in `app/`) | A Playwright script and a fake `window.claude` with invented data. |

**Read order for a new task:** this file, `docs/14-coverage.md`, `docs/00-decisions.md`, then the section that covers the task.

**If two docs disagree:** the later decision number wins (`00-decisions.md`). `14-coverage.md` and `13-demo-checklist.md` describe the built state and win over the design sections for "what exists". If it is still unclear, stop and ask. Don't guess.

## Commands

Run from `app/`:

```bash
npm run typecheck     # tsc strict
npm test              # Vitest, all unit tests
npm run build         # typecheck, then Vite build into dist/
npx vite preview --port 4173 &                               # serve dist for the browser tests
NODE_PATH=$(npm root -g) node e2e/run.cjs /tmp/e2e           # browser tests, light, dark, phone, with screenshots
```

All three must pass before a commit. The browser tests print `ok:` and `FAIL:` lines. If `vite preview` died, restart it and run again.

## Rules that always apply

### Working with Clément

1. **Plan first.** For anything beyond a small fix, show a short plan and wait for approval.
2. **Keep a visible checklist** for multi-step work.
3. **Stay in scope.** Build what was asked. Write other ideas into `docs/99-improvements.md`; don't build them.
4. **Commit and push automatically** to the session branch with clear messages. Clément reviews at the pull request stage. Never open a pull request, merge, or push to another branch without his go-ahead.
5. **Never publish or republish the artifact** without Clément's go-ahead. He says "Publish". Declare the capabilities first, then publish with `publish_files` from `app/dist`.
6. **Say so immediately** when something fails or doesn't match the docs.
7. Clément is a native French speaker. If any UI copy you write sounds unnatural, flag it.

### Product rules (from the design)

1. **Never delete anything.** Archive with undo. The database store has no delete method. No delete buttons, no hard deletes in code (section 2.2). New keys (tasks, RAID) are numbered after archived ones, so an archived item is never overwritten.
2. **Salesforce is read only.** The platform never writes to Salesforce (P1). Closing a project reminds the user to close it in Salesforce.
3. **Nothing is sent to customers.** Only Gmail drafts and "Copy MAP" (4.1, D23). The Gmail send tools are not declared.
4. **Customer view must never show internal data:** ARR, credits, internal notes, internal tasks and RAID items, time, effort, delay, baseline, comments, links, signals, reports (2.6). The projection is an allow-list: an item appears only when it is marked shareable. Testing this is a release blocker (8.8). Anything sent out (email, MAP) is built from a customer view read just before.
5. **No customer data in code, fixtures committed to Git, or the page source** (D13). Real data lives only in the artifact database and comes from connectors. Test data is invented.
6. **Untrusted data is text.** Never render Salesforce, Gong, email, or user text as HTML. Links only if `https://` (8.3). Use `asText` and `safeHttpsUrl`.
7. **Claude output is data.** Parse it against a fixed format, validate every change, show a preview, apply only on the user's click. Signals suggest only (D34) and can touch only RAID, next steps, owners, dates, and Done.
8. **Every connector is optional.** Missing or failing connectors degrade one feature, never the page (4.5).
9. **Only managers and admin** see the Team view, export someone else's time, and edit templates. The owner (admin) alone can write the `roles` and `templates` database paths.

### Copy rules (P9, 5.22)

- Plain, complete sentences that end with periods. **No em dashes, anywhere.**
- US English, sentence case, Oxford commas. Write "SafetyCulture" and "Mitti" exactly so.
- No sport references or metaphors.
- Every empty state says what will appear and how; every error says what happened and what to do.

### Brand (P10, section 7)

- Design system: **Shift UI** (D35, 7.11). Geist for body text; Funnel Display Bold for main headers (D41 trial, `--font-display`) and on exports and print.
- Use the role tokens in 7.4, never raw hex in components. The print stylesheet uses system colors. Light and dark themes.
- RAG and status always have a label or icon, never color alone.
- Icons: only the 29 Shift UI icons, always through `AppIcon` and its name map (7.13). Where none fits, use text. Never add another icon library.
- Logos from `assets/logos/`, inline SVG, never recolored, stretched, or rotated.

## Tech stack (D32, section 8.1)

- React, TypeScript (strict), Vite. Bundle everything; the only external resource is Google Fonts.
- dnd-kit for drag and drop. Gantt: `gantt-task-react`, with the Plan tab as the keyboard alternative.
- Dates: `Intl` APIs plus our own working-days helper (5.8). Dates are `YYYY-MM-DD`, end dates are exclusive, working days are Monday to Friday. Time zone per user (2.12).
- Tests: Vitest for logic, a Playwright script for the screens.

## Artifact runtime (R5, sections 3.8, 4.6, 8.3)

- Capabilities: `db`, `user` (profile, email), `mcp`, `sample`, `downloads`. Declared servers: Salesforce (Read only) `getUserInfo` and `soqlQuery`; Gmail `create_draft`, `search_threads`, `get_thread`; Glean `search`; Periscope `get_seat_usage`; Google Calendar `list_events`.
- Load the `artifact-capabilities` skill and read its type definitions before writing any `window.claude` code. They are the authority, not memory. Declare capabilities (`declare_capabilities`, with `base_version`) before publishing.
- `db`: an even number of path segments is a document, an odd number is a collection. `store.get` returns the document itself (not `{ data }`); `store.list` returns `{ id, data }` items. One write at a time per document. `listLive` hides archived items, so use `store.list` when you need every key.
- `sample`: never pass a function value straight to React `setState` (use `setX(() => fn)`). Every `claude.use()` can return `null`. Design for absence.
- Hash routes use only letters, digits, and hyphens.

## Definition of done (every feature)

- Matches its section in the docs, including empty, loading, and error states.
- Works in light and dark, at laptop and phone widths.
- Keyboard accessible, with a name on every control.
- Copy follows the copy rules.
- Customer view checked if the feature shows project data.
- Tests pass for any logic it adds, and the browser script covers the screen.
- `docs/14-coverage.md` and the demo checklist are updated if the built state changed.

## Lessons from the build

- Two independent reviews of the code in the last session found real bugs in code the tests passed. Review new data-writing code for: overwriting archived keys, using the wrong shape of `store.get`, stale state after a route change (key components by project), double clicks, and customer-view leaks.
- Browser tests run against a fake `window.claude`. A green run does not prove the real connector payloads work. Check those on the published artifact.
