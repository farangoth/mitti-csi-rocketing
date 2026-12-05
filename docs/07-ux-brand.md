# 07. UX and brand

> CS&I Delivery Platform. Design document, section 7 of 10.
> Owner: Clément Savalle-Anthonioz. Status: Draft v0.1 (2026-12-05).
> Depends on: P9, P10, section 5, research note R6 (Mitti Brand Guidelines 2026). Logos: `mitti-bysc-dark.svg`, `mitti-bysc-white.svg`, `Mitti_AI_Icon.svg`.

---

## 7.1 Principles

1. **A work tool first.** COMs live in it all day. Dense enough to see a whole plan, calm enough to read for hours. Brand shows through type, colour accents, and the logo, not decoration.
2. **70% white space, 30% colour** (brand rule). Colour carries meaning: actions, status, RAG.
3. **Never colour alone.** Every RAG and status has a label or icon too.
4. **Desktop first, works on a phone.** Designed for a laptop (MacBook Air). On a phone, reading and status changes work; editing plans and the Gantt are desktop tasks.
5. **Light and dark.** Follows the device, switchable in settings.
6. **Safe on a shared screen.** Customer view (5.13) is one click and impossible to miss.

## 7.2 Layout

```
┌───────────┬─────────────────────────────────────────────────┐
│ Logo      │ Top bar: search · My projects · Refresh · AI · Me│
│           ├─────────────────────────────────────────────────┤
│ Home      │ Project header (sticky): name, RAG, go-live,     │
│ Projects  │ phase, customer view switch                      │
│ My tasks  ├─────────────────────────────────────────────────┤
│ Timesheet │ Tabs: Overview · Plan · RAID · RACI · People …   │
│ Team      ├───────────────────────────────┬─────────────────┤
│ Templates │                               │ Drawer: task    │
│ Settings  │ Content                       │ detail, or      │
│           │                               │ Claude advisor  │
└───────────┴───────────────────────────────┴─────────────────┘
```

- **Left navigation:** 240 px, collapsible to icons. Endorsement logo ("Mitti by SafetyCulture") at the top, at least 100 px wide, with clear space of one fifth of its width (R6). Collapsed: the Mitti mark only.
- **Top bar:** 56 px.
- **Right drawer:** 480 px, over the content, closable with Esc. Only one drawer at a time.
- **Content:** fluid, maximum 1440 px for reading pages (Overview, Home); full width for Plan and Timesheet.
- **Phone (under 768 px):** navigation becomes a bottom bar (Home, Projects, My tasks, Timesheet, More); drawers become full screen; 16 px side gutter; tables and the Gantt scroll inside their own container, never the page.

## 7.3 Typography

| Use | Font | Size / line height |
|---|---|---|
| Page title | Funnel Display Bold (D41) | 28 / 36 |
| Big numbers (days to go-live, completion) | Funnel Display Bold | 32 / 40 |
| Section title | Funnel Display Bold (D41 trial) | 18 / 26 |
| Subheading, table header | Geist SemiBold | 14 / 20 |
| Body, table cells | Geist Regular | 14 / 20 |
| Small, metadata | Geist Regular | 12 / 16 |
| Buttons | Geist SemiBold | 14 / 20 |

- Numbers in tables use tabular figures, so columns line up.
- Both fonts load from Google Fonts.
- Sentence case everywhere (5.22).

## 7.4 Colour tokens

Brand colours (R6) mapped to roles. Components use the role tokens, never raw hex values.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | Clearwave #FFFFFF | Baseline #1C1714 | Page |
| `--surface` | #F9F8F8 (Neutral 50) | Baselite #2A221E | Cards, panels |
| `--surface-2` | Cloud #E9E7E7 | #454140 (Neutral 700) | Table header, hover |
| `--border` | #D9D6D6 (Neutral 300) | #454140 | Lines |
| `--text` | Baseline #1C1714 | Clearwave #FFFFFF | Main text |
| `--text-muted` | #666260 (Neutral 600) | #BCB8B8 (Neutral 400) | Metadata |
| `--primary` | Prism #4A42C8 | Prism #4A42C8 | Primary buttons (white text, 7.2:1) |
| `--link` | Prism #4A42C8 | #A49EE8 (Purple 300) | Links on the page background |
| `--focus` | Horizon #5ECEFA | Horizon #5ECEFA | Focus ring, 2 px |
| `--accent` | Spark #FFC800 | Spark #FFC800 | Customer view banner, go-live line, milestones (Baseline text on it) |
| `--accent-soft` | Daybreak #FFE8B0 | #4A2804 (Amber 800) | Highlights, "new" items |

### RAG

Shown as a pill: icon, label, and colour.

| RAG | Icon | Light (text on background) | Dark |
|---|---|---|---|
| Green, "On track" | ● | #257C42 on #F2FAF4 (Moss) | #A5D4B4 on #144524 |
| Amber, "At risk" | ▲ | #844C08 on #FDF8F0 (Amber) | #F0C880 on #643804 |
| Red, "Off track" | ■ | #8E1608 on #FDF3F0 (Ember) | #F2B0A0 on #701106 |

### Task status

| Status | Colour family |
|---|---|
| Not started | Neutral |
| Ready | Blue |
| In progress | Purple |
| Blocked | Ember, with the reason on hover |
| Done | Moss, with a tick |
| Cancelled | Neutral, struck through |

### Plan visuals

| Element | Colour |
|---|---|
| Task bar | Purple 500 (Prism); done tasks Moss 500 |
| Baseline ghost bar | Neutral 300 outline |
| Milestone diamond | Spark, Baseline outline |
| Today line | Ember 500 |
| Go-live target line | Spark, dashed |
| Phase rows | Phase colours not used: phase is shown by grouping and label, to keep colour for status |

### Source badges (setup form)

| Badge | Style |
|---|---|
| SF | Blue 50 background, Blue 700 text (#123070 on #F2F4FC, 11.4:1) |
| Edited | Purple 50 background, Purple 700 text (#2A2478 on #F4F4FC, 11.8:1) |
| Missing | Amber 50 background, Amber 700 text (#643804 on #FDF8F0, 9.4:1) |

**Contrast checked** (WCAG 2.1, 2026-12-05): RAG pills light 4.9 to 8.5:1, dark 6.3 to 6.7:1; muted text 6.0:1 light, 9.0:1 dark; dark-mode link 7.3:1; white on Prism 7.2:1; Baseline on Spark 11.4:1. All pass AA for normal text.

## 7.5 Components

| Component | Spec |
|---|---|
| Buttons | Primary (Prism, white text), secondary (outline, `--text`), ghost (text only), danger is not used: nothing is deleted. Height 36 px, radius 8 px. |
| Inputs | Height 36 px, radius 8 px, `--border`, focus ring Horizon. Labels above, help text below. |
| Tables | Sticky header, row height 36 px (compact 32 px option), inline edit on click, keyboard navigation with arrows, Enter to edit, Esc to cancel. |
| Pills | RAG, status, badges. Height 22 px, radius 11 px. |
| Cards | `--surface`, radius 12 px, 16 px padding, no heavy shadows. |
| Drawer | Right side, 480 px, title bar with close. |
| Data age chip | "Salesforce · 2 h ago", with Refresh. Amber after 24 hours. |
| Connector chip | Connected (Moss), not connected (Neutral), error (Ember). |
| Toasts | Bottom left, 6 seconds. Changes show "Undo" for 10 seconds. |
| Empty states | One sentence on what will appear, one action button. No illustrations in the MVP. |
| Loading | Skeleton rows, not spinners. |
| Claude panel | Mitti AI icon in the header. Suggestions as cards, each change listed with its own Apply button (5.18). Claude content has a thin Prism left border, so it's clearly machine-written. |

## 7.6 Interaction

- **Keyboard:** `/` search, `g h` Home, `g p` Projects, `g t` My tasks, `n` new task (in Plan), `Esc` close the drawer, `?` list of shortcuts.
- **Saving:** changes save straight away. If someone else changed the same item, the user sees both versions and picks one; nothing is overwritten silently.
- **Undo:** every change can be undone for 10 seconds from the toast, and later from the activity log.
- **Archive, never delete** (section 2.2). "Archive" is a secondary action with an undo.
- **Confirmations** only for actions that leave the platform: Gmail draft, Copy MAP, CSV download.
- **Drag and drop** (D32): a grab handle on rows and cards; a drop line shows where it lands; a Gantt drag previews moved successors before release. Every drag has a keyboard alternative.

## 7.7 Accessibility

- WCAG 2.1 AA as the minimum, using the brand's validated pairings (R6). Never white text on Spark, Horizon, or Daybreak.
- Visible focus on everything (Horizon ring).
- RAG and status always have a text label or icon.
- Gantt bars have text alternatives: the task list is always one click away, with the same data.
- Respects "reduce motion": no animated transitions when it's on.
- Target sizes at least 24 px; 44 px on a phone.

## 7.8 Brand assets

| Asset | Where |
|---|---|
| Endorsement logo, dark (`mitti-bysc-dark.svg`) | Navigation in light mode; printed overview; email summary footer |
| Endorsement logo, white (`mitti-bysc-white.svg`) | Navigation in dark mode |
| Mitti AI icon (`Mitti_AI_Icon.svg`) | Claude advisor button and panel header; "Proposed by Claude" labels |

Logos are embedded as inline SVG, never stretched, recoloured, or rotated (R6 misuse rules).

## 7.9 Traceability

| Feedback | Covered by |
|---|---|
| FB-1019 No em dashes, complete sentences | 5.22, 7.5 empty states |
| FB-1029 Saved filters | 7.5 tables (filter bar) |
| FB-1039 Quick access to My projects | 7.2 top bar |
| FB-1042 Easy date editing | 7.5 tables, 7.6 keyboard |

## 7.10 Open questions

1. **Brand palette typo.** The brand guidelines list Ember 100 as #F908D0, which is a bright magenta and almost certainly a typo. I've avoided using Ember 100. Should I flag it to the brand team?

## 7.11 Alignment with Shift UI (Mitti Design System)

The organisation's default design system for Claude designs is **Shift UI, Mitti Design System** (Mitti's product UI kit). The UI frames (2026-12-05) are built on it. It differs from 7.2 to 7.5 in these places:

| Topic | This section (brand guidelines) | Shift UI (product kit) | Proposal |
|---|---|---|---|
| Headings | Funnel Display Bold | Geist only, semibold, tight tracking | Shift UI in the app; Funnel Display only on exports and the printed overview |
| App frame | 240 px nav, 56 px top bar | 248 px sidebar, 60 px top bar | Shift UI |
| Focus ring | Horizon, 2 px | Neutral slate, 3 px | Shift UI |
| Status words | Not started, Ready, In progress, Blocked, Done | Open, In review, Passed, Overdue, Due soon, Draft | Keep ours for tasks (they're delivery states); use Shift UI tones for the badges |
| IDs | Plain | Monospace, prefixed (`INSP-4471`) | Shift UI: `AC-18001`, `T-024`, `R-04` in mono |
| Components | Specified here | Real React components (Button, Badge, Tabs, Card, Input, Select, ProgressBar, Banner, Tag, Avatar, Dialog) | Use Shift UI's components in the React build |
| Logo | Endorsement logo | Placeholder "M" wordmark | Our official endorsement logo |

**Decided (D35, partly reversed by D41):** the proposals above apply, except that Funnel Display Bold is trialled for the main headers (D41). Where 7.2 to 7.5 disagree with this table, this table wins. Funnel Display Bold stays for exports, the printed overview, and the email summary header.

## 7.12 Colors and icons check (2026-12-05)

Checked the UI frames against the Mitti brand guidelines and Shift UI.

**Colors match.** Shift UI tokens use the brand hex values: accent = Prism #4A42C8, text = Baseline #1C1714, grays = the Neutral scale. White on Prism is 7.2:1, link text 9.3:1, and the semantic text colors pass AA on white (positive 5.4:1, negative 7.1:1, info 5.0:1, warning 4.6:1).

| Finding | Fix (D40) |
|---|---|
| Warning text is 4.6:1 on white cards but 4.3:1 on the page background (fails AA) | Warning text only on cards (`surface-card`). On the page background, use a warning Badge instead. |
| Placeholder gray is 2.0:1 | Placeholders only, never labels or helper text. Every field has a visible label. |
| Customer view banner used raw hex values | Add a brand token `--brand-spark: #FFC800` with Baseline text (11.4:1, AAA). Milestone diamonds use the same token. No other raw hex in the app. |
| Salesforce RAG values carry emoji ("🟢 On Track") | Strip on sync and show a Badge (3.7). Emoji never appear in the UI; they render differently on each OS and aren't on brand. |
| Two frames had no navigation icons | Same icon set on every screen: Home `clipboard-check`, Projects `buildings`, My tasks `clipboard-checklist`, Timesheet `clock`, Reports `file`, Team `globe`, Templates `clipboard-lines`, Settings `cog`. |
| Shift UI ships 29 icons; some needs have none (users, chart, list, kanban, Gantt, link, eye, lock, filter) | Use the 29 Shift UI icons only, through one `AppIcon` component (7.13). Where none fits, use a text label. Never mix in another icon library. |
| Names lost their accent ("Clement") | Show names exactly as in Salesforce, accents included. |
| Gantt and timeline colors | Planned = accent, done = green, baseline = gray outline, today = red line, targets = dashed orange lines (go-live and handover). Same on every plan view. |

## 7.13 Icons in the MVP (D40)

The MVP uses only the 29 icons bundled in Shift UI. Every icon in the app goes through one component, `AppIcon`, with a name map. Screens use our names ("drag-handle"), never Shift UI names. To switch to Mitti's full icon library later (`@safetyculture/icons-react`, 405 icons, I-52), you only change the map.

| Need | MVP icon or fallback |
|---|---|
| Home, projects, tasks, timesheet, reports, team, templates, settings | `clipboard-check`, `buildings`, `clipboard-checklist`, `clock`, `file`, `globe`, `clipboard-lines`, `cog` |
| Search, add, close, more actions | `search`, `plus`, `x`, `dots-horizontal` |
| Drag handle | `dots-vertical` |
| Expand, collapse, sort | `chevron-right`, `chevron-down`, `chevrons-up-down` |
| Back, open in Salesforce or Drive | `arrow-left`, `arrow-right` with the visible label "Open in Salesforce" |
| Dates, reminders, notifications | `calendar`, `bell` |
| Done, issue, help | `circle-check`, `circle-exclamation`, `circle-question` |
| Claude advisor, signals | Mitti AI icon (asset), `sparkle` |
| Training tasks, milestones | `graduation-cap`, `star` |
| Risk, urgent | `thunder` |
| List, Kanban, Gantt, Timeline views | Text tabs, no icon |
| People, owners | Avatars, no icon |
| Filter | A "Filters" text button with a count ("Filters 3") |
| Internal only, customer view | Badge "Internal" and the customer view switch, no lock or eye icon |
| Charts | Report names, no icon |

Rules: an icon never stands alone without a label or `aria-label`; one meaning per icon (for example, `star` is only for milestones).

