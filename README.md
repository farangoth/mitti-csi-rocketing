# CS&I Delivery Platform

Project delivery for Mitti's Customer Solutions & Implementation team. A Hackmas 2026 initiative by Clément Savalle-Anthonioz. It runs as a Claude artifact on claude.ai, with no server of its own.

It turns a Salesforce AC Request into a project with a plan generated from the CS&I methodology, then runs the project: plan (list, board with swimlanes, Gantt), RAID, RACI, next steps, a customer view you can screen share and print, timesheets, reports, templates, a Team view for managers, and a Claude advisor that suggests changes and applies them only when you click.

**Status (5 December 2026):** the MVP and all stretch items are built and tested. The demo is Thursday 10 December 2026. See [`docs/14-coverage.md`](docs/14-coverage.md) for what is built, what is not, and what still needs a human check on the published artifact.

## Rules the platform keeps

- Nothing is ever deleted. Items are archived, with Undo.
- Salesforce is read only. Nothing is sent to a customer: the platform creates Gmail drafts and copies text.
- The customer view shows only what is marked shareable. Internal data (ARR, credits, internal tasks and risks, time, effort, comments, links) never reaches it.
- Text from Salesforce, Gong, email, and Claude is treated as untrusted. Claude's suggestions are checked, previewed, and applied on a click.
- Every connector is optional. A missing one switches off one feature.

## Where things are

| Path | What |
|---|---|
| `CLAUDE.md` | Instructions for Claude Code: state, code map, commands, rules. Read first. |
| `docs/` | The design, the decisions (`00-decisions.md`), the build state (`13-demo-checklist.md`, `14-coverage.md`), and later ideas (`99-improvements.md`). |
| `app/` | The code: React, TypeScript, Vite. |
| `assets/logos/` | Mitti logos. Do not modify. |

Related: CSI-10 Delivery Platform Implementation, CSI-25 Delivery Tools. Feedback source: the Interim Delivery Platform feedback sheet (FB-1001 to FB-1059).

## Run and test

From `app/`:

```bash
npm install
npm run typecheck
npm test
npm run build
```

The screens are tested with a Playwright script against a fake Claude with invented data:

```bash
npx vite preview --port 4173 &
NODE_PATH=$(npm root -g) node e2e/run.cjs /tmp/e2e
```

The script prints `ok:` and `FAIL:` lines and saves screenshots in light, dark, and phone widths.

## Publish

Only Clément decides when to publish. Build with `npm run build`, declare the capabilities (database rules, downloads, sample, the five connectors with their listed tools), then publish `app/dist`. After publishing, walk through [`docs/13-demo-checklist.md`](docs/13-demo-checklist.md) with the real connectors.

## Help

Support after Hackmas: Allie Baxter, Tria Bondoc, and Dino Sammarco (D31).
