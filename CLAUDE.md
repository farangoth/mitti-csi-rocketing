# CLAUDE.md: CS&I Delivery Platform

Read this file first, every session. It tells you what we're building, where the decisions are, and the rules that always apply.

## What we're building

A project delivery platform for Mitti's CS&I team (COMs, CSEs, CDAs, managers). It turns Salesforce AC Requests into projects with plans generated from the CS&I methodology and packaged offerings, then runs them: tasks, Kanban, Gantt, RAID, RACI, RAG, next steps, timesheets, a customer view for screen sharing, and a Claude advisor.

- **Hosted as a Claude artifact** on claude.ai (D10). No server.
- **MVP demo: Thursday 10 December 2026** (D12). Hackmas initiative by Clément Savalle-Anthonioz.

## Where things are

```
CLAUDE.md                  this file
docs/                      the design. It is the spec.
  00-decisions.md          every decision, D1 to D40, in one list
  00-research-notes.md     sources: methodology, offerings, hours, Trumpet, artifact runtime, brand, tracker
  01 to 10                 the design, section by section
  11-rocketlane-gap.md     gap analysis against the 78 Rocketlane evaluation requirements
  12-task-naming.md        task naming rules and the renamed template tasks. Seed templates use these names.
  99-improvements.md       everything agreed as "later". Do not build these in the MVP.
assets/logos/              Mitti logos (do not modify)
app/                       the code (you create it on day one)
```

**Read order for a new task:** this file, `docs/00-decisions.md`, then the section that covers the task. Section 10.2 is the build plan.

**If two docs disagree:** the later decision number wins (`00-decisions.md`). If it's still unclear, stop and ask. Don't guess.

## Rules that always apply

### Working with Clément

1. **Plan first.** For anything beyond a small fix, show a short plan and wait for approval.
2. **Keep a visible checklist** for multi-step work.
3. **Stay in scope.** Build what section 10.2 says for the day. Note other ideas; don't build them.
4. **Commit and push automatically** to the session branch with clear messages. Clément reviews at the pull request stage. Never open a pull request, merge, or push to another branch without his go-ahead.
5. **Never publish or republish the artifact** without Clément's go-ahead.
6. **Say so immediately** when something fails or doesn't match the docs.
7. Clément is a native French speaker. If any UI copy you write sounds unnatural, flag it.

### Product rules (from the design)

1. **Never delete anything.** Archive with undo. No delete buttons, no hard deletes in code (section 2.2).
2. **Salesforce is read only.** The platform never writes to Salesforce (P1).
3. **Nothing is sent to customers.** Only Gmail drafts and "Copy MAP" (4.1, D23).
4. **Customer view must never show internal data:** ARR, credits, internal notes, internal tasks and RAID items, time, effort (2.6). Testing this is a release blocker (8.8).
5. **No customer data in code, fixtures committed to Git, or the page source** (D13). Real data lives only in the artifact database and comes from connectors.
6. **Untrusted data is text.** Never render Salesforce, Gong, email, or user text as HTML. Links only if `https://` (8.3).
7. **Claude output is data.** Parse it against the format in 8.9, validate every change, show a preview, apply only on the user's click. This includes signals (5.25): suggest only (D34).
8. **Every connector is optional.** Missing or failing connectors degrade one feature, never the page (4.5).

### Copy rules (P9, 5.22)

- Plain, complete sentences that end with periods. **No em dashes, anywhere.**
- US English, sentence case, Oxford commas. Write "SafetyCulture" and "Mitti" exactly so.
- No sport references or metaphors.
- Every empty state says what will appear and how; every error says what happened and what to do.

### Brand (P10, section 7)

- UI frames to match: the "Delivery Platform UI frames" design canvas, built on Shift UI (7.11).

- Design system: **Shift UI** (D35, 7.11). Geist for body text; Funnel Display Bold for main headers (D41 trial) and on exports and print.
- Use the role tokens in 7.4, never raw hex in components. Light and dark themes.
- RAG and status always have a label or icon, never colour alone.
- Icons: only the 29 Shift UI icons, always through `AppIcon` and its name map (7.13). Where none fits, use text. Never add another icon library.
- Logos from `assets/logos/`, inline SVG, never recoloured, stretched, or rotated.

## Tech stack (D32, section 8.1)

- React, TypeScript (strict), Vite. Bundle everything; the only external resource is Google Fonts.
- dnd-kit for drag and drop. Gantt: spike `gantt-task-react` on day one; fallback custom SVG.
- Dates: `Intl` APIs plus our own working-days helper (5.8). Time zone per user (2.12).
- Tests: Vitest for the plan generator, scheduler, status rules, and Claude output validation.

## Artifact runtime (R5, sections 3.8, 4.6, 8.3)

- Capabilities: `db`, `user` (profile, email), `mcp`, `sample`, `downloads`.
- Load the `artifact-capabilities` skill and read its type definitions before writing any `window.claude` code. They are the authority, not memory.
- `mcp`: declare only the tools in 4.6. **Confirm connector display names and tool names with `listTools()` on day one**, then update 4.6 if they differ.
- `db`: paths in 3.8, rules in 8.3. One write at a time per document. Subscribe once per query.
- Every `claude.use()` can return `null`. Design for absence.

## Definition of done (every feature)

- Matches its section in the docs, including empty, loading, and error states.
- Works in light and dark, at laptop and phone widths.
- Keyboard accessible.
- Copy follows the copy rules.
- Customer view checked if the feature shows project data.
- Tests pass for any logic it adds.

## Day one (section 10.2, Saturday 5 December)

1. Scaffold `app/` with React, TypeScript, Vite, and Vitest.
2. Brand tokens and fonts (7.3, 7.4).
3. A "hello" artifact page that:
   - reads the viewer from `user`,
   - calls Salesforce `getUserInfo` through `mcp` and shows name and title,
   - writes and reads one `db` document,
   - lists the connectors' tools with `listTools()` and prints them.
4. 30-minute Gantt spike.
5. Report back: what worked, what didn't, any doc changes needed. **Done when** the page shows Clément's name and title from Salesforce and a saved database record.
