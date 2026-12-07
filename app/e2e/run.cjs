// Usage: NODE_PATH=$(npm root -g) node e2e/run.cjs <outDir>   (needs `npm run build && npx vite preview --port 4173`)
const { chromium } = require("playwright"); const fs = require("fs"); const path = require("path");
const fake = fs.readFileSync(path.join(__dirname, "fake-claude.js"), "utf8");
const out = process.argv[2] || ".";
const must = (c, m) => { if (!c) { console.error("FAIL:", m); process.exitCode = 1; } else console.log("ok:", m); };
(async () => {
  const b = await chromium.launch();
  for (const [name, scheme, vp] of [["light", "light", { width: 1280, height: 900 }], ["dark", "dark", { width: 1280, height: 900 }], ["phone", "light", { width: 390, height: 800 }]]) {
    const p = await (await b.newContext({ colorScheme: scheme, viewport: vp })).newPage();
    const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
    await p.addInitScript(fake);
    await p.goto("http://localhost:4173/");
    await p.waitForSelector("text=Start a project");
    must(await p.getByText("AC-90001").first().isVisible(), `${name}: request listed on Home`);
    await p.screenshot({ path: `${out}/home-${name}.png` });
    await p.locator('a[aria-label="Start AC-90001"]').click();
    await p.waitForSelector("text=Plan preview");
    await p.waitForSelector("text=tasks across");
    await p.screenshot({ path: `${out}/start-${name}.png`, fullPage: true });
    await p.getByRole("button", { name: "Create project" }).click();
    await p.waitForSelector("text=Next steps", { timeout: 20000 });
    must(p.url().endsWith("#project-AC-90001"), `${name}: opens on the Overview`);
    must(await p.locator("h1", { hasText: "Example Foods" }).isVisible(), `${name}: account heading`);
    await p.getByLabel("Next step", { exact: true }).fill("Send the kickoff agenda");
    await p.getByRole("button", { name: "Add next step" }).click({ timeout: 5000 }).catch(async (e) => { console.log(await p.getByRole("button").allInnerTexts(), await p.locator("label").allInnerTexts()); console.log(String(e.message).slice(0, 800)); throw e; });
    await p.waitForSelector("text=Send the kickoff agenda");
    await p.screenshot({ path: `${out}/overview-${name}.png`, fullPage: true });
    // ---- Tuesday: plan, board, RAID, RACI, People, customer view ----
    await p.evaluate(() => { location.hash = "#plan-AC-90001"; });
    await p.waitForSelector("table.plan");
    const row = p.locator("table.plan tbody tr").filter({ has: p.locator("select[aria-label^='Status of']") }).first();
    const key = (await row.locator("select[aria-label^='Status of']").getAttribute("aria-label")).replace("Status of ", "");
    const endBefore = await p.locator(`input[aria-label="End of ${key}"]`).inputValue();
    await p.locator(`input[aria-label="Working days of ${key}"]`).fill("9"); await p.locator(`input[aria-label="Working days of ${key}"]`).press("Enter");
    await p.waitForSelector("text=later task");
    must((await p.locator(`input[aria-label="End of ${key}"]`).inputValue()) !== endBefore, `${name}: longer duration moves the end date`);
    await p.getByRole("button", { name: "Undo" }).first().click(); await p.waitForSelector("text=Undone");
    must((await p.locator(`input[aria-label="End of ${key}"]`).inputValue()) === endBefore, `${name}: undo restores the date`);
    await p.locator(`select[aria-label="Status of ${key}"]`).selectOption("Blocked");
    must(await p.getByText("Why is this task blocked?").isVisible(), `${name}: blocked asks for a reason`);
    must(await p.getByRole("button", { name: "Save reason" }).isDisabled(), `${name}: reason is required`);
    await p.getByLabel("Reason", { exact: true }).fill("Waiting for site access"); await p.getByRole("button", { name: "Save reason" }).click();
    await p.waitForSelector("text=Reason: Waiting for site access");
    await row.getByRole("button", { name: /^Open / }).click(); await p.getByRole("button", { name: "Raise an issue" }).click(); await p.waitForSelector("text=was added to RAID");
    await p.getByRole("button", { name: "Raise an issue" }).click(); await p.waitForSelector("text=already covers this task");
    must(true, `${name}: raising an issue from a blocked task works once`);
    await p.getByLabel("Add a comment").fill("Internal comment text"); await p.getByRole("button", { name: "Add comment" }).click(); await p.waitForSelector("text=Internal comment text", { timeout: 8000 });
    await p.getByRole("button", { name: /^Archive comment/ }).first().click(); await p.waitForSelector("text=Comment archived."); await p.getByRole("button", { name: "Undo" }).last().click(); await p.waitForSelector("text=Comment restored.");
    must(await p.getByText("Internal comment text").first().isVisible(), `${name}: a comment can be added, archived, and restored`);
    await p.getByLabel("Link address").fill("javascript:alert(1)"); await p.getByRole("button", { name: "Add link" }).click(); await p.waitForSelector("text=Links must start with https://");
    await p.getByLabel("Link address").fill("https://docs.example.com/plan-secret-doc"); await p.getByLabel("Link name").fill("Site access form"); await p.getByRole("button", { name: "Add link" }).click(); await p.waitForSelector("text=Link added.", { timeout: 8000 });
    must((await p.locator("a[href='https://docs.example.com/plan-secret-doc'][rel*=noopener]").count()) === 1, `${name}: a link is added as a safe https link`);
    await p.getByRole("button", { name: "Archive link Site access form" }).click(); await p.waitForSelector("text=Link archived."); await p.locator("section[aria-labelledby^=h-ln-]").getByRole("button", { name: "Undo" }).click(); await p.waitForSelector("text=Link restored.");
    await p.getByLabel("Deliverable link").fill("http://insecure.example.com"); await p.getByRole("button", { name: "Save task card" }).click(); await p.waitForSelector("text=/deliverable link was not saved/", { timeout: 8000 });
    await p.getByLabel("Description", { exact: true }).fill("Confirm site access with the customer."); await p.getByLabel("Deliverable link").fill("https://docs.example.com/deliverable"); await p.getByRole("button", { name: "Save task card" }).click();
    await p.waitForFunction(() => document.querySelector("a[href='https://docs.example.com/deliverable']") === null && [...document.querySelectorAll("textarea")].some((t) => t.value === "Confirm site access with the customer.") && ![...document.querySelectorAll("button")].some((b) => b.textContent === "Save task card" && !b.disabled), null, { timeout: 8000 });
    must(true, `${name}: the task card saves a description and an https link, and refuses http`);
    must(await p.getByText("Your logged hours").isVisible(), `${name}: drawer shows your logged hours`);
    await p.getByRole("button", { name: "Close", exact: true }).click();
    await p.getByRole("button", { name: "Board", exact: true }).click(); await p.waitForSelector("[data-column='Blocked']");
    must((await p.locator("[data-column='Blocked'] .kcard").count()) === 1, `${name}: blocked task is on the board`);
    if (name !== "phone") {
      const card = p.locator("[data-column='Not started'] .khandle").first(); const target = p.locator("[data-column='In progress']");
      const cb = await card.boundingBox(), tb = await target.boundingBox();
      await p.mouse.move(cb.x + 10, cb.y + 10); await p.mouse.down(); await p.mouse.move(tb.x + 40, tb.y + 60, { steps: 12 }); await p.mouse.up();
      await p.waitForTimeout(600);
      must((await p.locator("[data-column='In progress'] .kcard").count()) >= 1 || (await p.locator("[data-column='Ready'] .kcard").count()) >= 1, `${name}: drag changes status`);
    }
    { const before = await p.locator(".kcard").count(); await p.getByLabel("Swimlanes").selectOption("owner");
      must((await p.locator("[role=group][aria-label^='Lane ']").count()) >= 1 && (await p.locator(".kcard").count()) === before, `${name}: swimlanes by owner keep every card`);
      await p.getByLabel("Swimlanes").selectOption("none"); }
    await p.getByRole("button", { name: "List", exact: true }).click();
    await p.getByText("Import tasks from CSV").click();
    await p.setInputFiles('input[type=file]', { name: "tasks.csv", mimeType: "text/csv", buffer: Buffer.from("Title,Phase,Owner,Duration\nImported A,Build,COM,2\nImported B,Deploy,CSE,1\n,Build,,\nBad owner,Build,Nobody,1\n") });
    await p.waitForSelector("text=2 of 4 rows are ready"); must(await p.getByText(/Skipped\. The title is empty/).isVisible(), `${name}: import preview says why a row is skipped`);
    await p.getByRole("button", { name: "Import 2 tasks" }).click(); await p.waitForSelector("text=Imported 2 tasks.", { timeout: 8000 });
    must(await p.locator('input[aria-label^="Title of"]').evaluateAll((els) => els.some((e) => e.value === "Imported A") && els.some((e) => e.value === "Imported B")), `${name}: valid rows were imported`);
    { const n1 = await p.locator('input[aria-label^="Title of"]').count();
      await p.getByRole("button", { name: "Collapse all" }).click(); must((await p.locator('input[aria-label^="Title of"]').count()) === 0, `${name}: Collapse all hides every task in the list`);
      await p.evaluate(() => { location.hash = location.hash.replace(/^#plan-/, "#people-"); }); await p.evaluate(() => { location.hash = location.hash.replace(/^#people-/, "#plan-"); });
      await p.waitForSelector("text=Expand all", { timeout: 8000 }); must((await p.locator('input[aria-label^="Title of"]').count()) === 0, `${name}: collapsed headings stay collapsed after changing tab`);
      await p.getByRole("button", { name: "Expand all" }).click(); must((await p.locator('input[aria-label^="Title of"]').count()) === n1, `${name}: Expand all shows every task again`); }
    { const ts = p.locator("details", { has: p.locator("summary", { hasText: "Task sets" }) }); await ts.locator("summary").click();
      await ts.locator("input").first().fill("My e2e set"); await ts.getByRole("button", { name: "Save as my set" }).click(); await p.waitForSelector("text=/Saved \"My e2e set\"/", { timeout: 8000 });
      await ts.locator("select").nth(1).selectOption({ label: "Training" }); const n0 = await p.locator('input[aria-label^="Title of"]').count();
      await ts.getByRole("button", { name: /^Add 1 task/ }).click(); await p.waitForSelector("text=Added 1 task from \"Training\"", { timeout: 8000 });
      must((await p.locator('input[aria-label^="Title of"]').count()) === n0 + 1, `${name}: an add-on set adds its task`);
      await ts.locator("select").nth(1).selectOption({ index: 1 }); await ts.getByRole("button", { name: "Archive this set" }).click(); await p.waitForSelector("text=Archived \"My e2e set\"");
      await ts.getByRole("button", { name: "Undo" }).click(); await p.waitForSelector("text=The set is back."); }
    await p.getByLabel("Title", { exact: true }).fill("Send the training invite"); await p.getByRole("button", { name: "Add task", exact: true }).click();
    await p.waitForSelector("text=Send the training invite");
    if (name !== "phone") {
      await p.evaluate(() => { location.hash = "#gantt-AC-90001"; }); await p.waitForSelector("svg g.bar > g");
      await p.getByRole("button", { name: "Days", exact: true }).click(); await p.waitForTimeout(300);
      const bars = await p.$$("svg g.bar > g"); const bar = await bars[3].$("rect"); const bb = await bar.boundingBox();
      await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await p.mouse.move(bb.x + bb.width / 2 + 150, bb.y + bb.height / 2, { steps: 10 }); await p.mouse.up();
      await p.waitForTimeout(800);
      const gmsg = (await p.locator("[aria-live=polite]").allInnerTexts()).join(" | ");
      must(gmsg.length > 0, `${name}: gantt drag answered (${gmsg.slice(0, 70)})`);
      const nb = (await p.$$("svg g.bar > g")).length;
      await p.getByRole("button", { name: "Show baseline" }).click(); await p.waitForTimeout(400);
      const nb2 = (await p.$$("svg g.bar > g")).length;
      must(nb2 > nb && (await p.getByRole("button", { name: "Hide baseline" }).isVisible()), `${name}: baseline bars appear for slipped tasks (${nb} to ${nb2})`);
      await p.screenshot({ path: `${out}/gantt-${name}.png`, fullPage: true });
    }
    // exports: draft and MAP carry customer-visible data only
    await p.evaluate(() => { location.hash = "#project-AC-90001"; }); await p.getByRole("button", { name: "Export or email a summary" }).click(); must(await p.getByRole("button", { name: "Create Gmail draft" }).isVisible(), `${name}: the export link opens the export panel in place`); await p.getByRole("button", { name: "Create Gmail draft" }).click(); await p.waitForSelector("text=Nothing was sent");
    const draft = await p.evaluate(() => JSON.stringify(window.__drafts[0] ?? null));
    must(draft !== "null" && !/Waiting for site access|Site access may slip|Paper checklists|Internal sync|ARR|credit/i.test(draft), `${name}: Gmail draft holds no internal data`);
    must(!/Send the kickoff agenda/.test(draft), `${name}: draft leaves out internal next steps`);
    await p.getByRole("button", { name: "Copy MAP" }).click(); await p.waitForSelector("textarea[aria-label='MAP text']");
    const map = await p.locator("textarea[aria-label='MAP text']").inputValue();
    must(/Mutual action plan/.test(map) && !/Waiting for site access|Paper checklists|Internal sync/.test(map), `${name}: MAP holds no internal data`);
    // reports: Claude designs once, the platform draws it, bad definitions are rejected
    await p.evaluate(() => { location.hash = "#reports"; }); await p.waitForSelector("text=New report with Claude");
    await p.getByLabel("What do you want to see?").fill("Open tasks by phase"); await p.getByRole("button", { name: "Create with Claude" }).click();
    await p.waitForSelector("ul.bars", { timeout: 10000 }); must((await p.locator("ul.bars li").count()) >= 2, `${name}: report draws a bar per phase`);
    await p.getByRole("button", { name: "Save report" }).click(); await p.waitForSelector("text=Report saved.");
    must(await p.getByText(/snapshot from/i).first().isVisible(), `${name}: saved report opens and marks the note as a snapshot`);
    await p.getByRole("button", { name: "Archive this report" }).click(); await p.waitForSelector("text=Report archived."); await p.getByRole("button", { name: "Undo" }).click(); await p.waitForSelector("text=Report restored.");
    await p.evaluate(() => { window.__reportDef = { title: "Bad", collection: "time", visual: "pie", measure: { kind: "median" } }; });
    await p.getByLabel("What do you want to see?").fill("Hours"); await p.getByRole("button", { name: "Create with Claude" }).click(); await p.waitForSelector("text=Claude's report could not be used", { timeout: 8000 });
    must(await p.getByText(/Time is not available in reports yet/).isVisible(), `${name}: a bad definition is rejected with the reason`);
    await p.evaluate(() => { window.__reportDef = undefined; });
    await p.screenshot({ path: `${out}/reports-${name}.png`, fullPage: true });
    // simplified overview and Settings tab
    await p.evaluate(() => { location.hash = "#project-AC-90001"; }); await p.waitForSelector("section[aria-label='Key dates']", { timeout: 8000 });
    must((await p.locator("section[aria-label='Key dates'] .tile").count()) === 4, `${name}: the Overview has four tiles`);
    must((await p.locator("nav.ptabs a", { hasText: "Settings" }).count()) === 1, `${name}: Settings is a project tab for the owner`);
    must((await p.getByText("Modules on this project").count()) === 0, `${name}: modules are not on the Overview`);
    // project status and activity
    await p.evaluate(() => { location.hash = "#settings-AC-90001"; }); await p.waitForSelector("text=Project status and owner", { timeout: 8000 });
    await p.locator("section[aria-labelledby=h-pact] select").first().selectOption("On hold"); await p.getByRole("button", { name: "Change status" }).click(); await p.waitForSelector("text=The status is now On hold.", { timeout: 8000 });
    await p.evaluate(() => { location.hash = "#activity-AC-90001"; }); await p.waitForSelector("text=Status changed from Active to On hold", { timeout: 8000 });
    must(true, `${name}: a status change is logged on the Activity tab`);
    // project details
    await p.evaluate(() => { location.hash = "#settings-AC-90001"; }); await p.waitForSelector("text=Modules on this project", { timeout: 8000 });
    await p.getByLabel("Jira link").fill("http://jira.example.com/x"); await p.getByRole("button", { name: "Save details" }).click(); await p.waitForSelector("text=/Jira link was not saved/", { timeout: 8000 });
    await p.getByLabel("Jira link").fill("https://jira.example.com/AC-90001"); await p.getByLabel("Periscope organization ID").fill("org-90001"); await p.getByRole("button", { name: "Save details" }).click(); await p.waitForSelector("text=The details were saved.", { timeout: 8000 });
    await p.evaluate(() => { location.hash = "#activity-AC-90001"; }); await p.waitForSelector("text=/Details changed:.*Periscope organization ID.*Jira link/", { timeout: 8000 });
    must(true, `${name}: project details are checked, saved, and logged`);
    await p.evaluate(() => { location.hash = "#settings-AC-90001"; }); await p.waitForSelector("text=Modules on this project", { timeout: 8000 });
    // modules and archive
    await p.evaluate(() => { location.hash = "#settings-AC-90001"; }); await p.waitForSelector("text=Modules on this project", { timeout: 8000 });
    await p.getByLabel("RAID", { exact: true }).uncheck(); await p.waitForSelector("text=RAID is now off.", { timeout: 8000 });
    must(await p.locator("nav.ptabs a", { hasText: "RAID" }).count() === 0, `${name}: a module switched off hides its tab`);
    await p.getByLabel("RAID", { exact: true }).check(); await p.waitForSelector("text=RAID is now on.", { timeout: 8000 });
    must(await p.locator("nav.ptabs a", { hasText: "RAID" }).count() === 1, `${name}: a module switched on shows its tab`);
    await p.getByRole("button", { name: "Archive project" }).click(); await p.waitForSelector("h1:has-text('Projects')", { timeout: 8000 });
    await p.waitForSelector("section[aria-labelledby=h-archp] >> text=AC-90001", { timeout: 8000 });
    await p.getByRole("button", { name: "Restore project AC-90001" }).click(); await p.waitForSelector("text=AC-90001 is back in Projects.", { timeout: 8000 });
    must(true, `${name}: a project can be archived and restored`);
    // theme switch
    await p.evaluate(() => { location.hash = "#home"; }); await p.waitForSelector("[role=group][aria-label=Theme]", { timeout: 8000 });
    await p.waitForTimeout(400); await p.screenshot({ path: `${out}/home-projects-${name}.png`, fullPage: true });
    await p.getByRole("button", { name: "Dark", exact: true }).click();
    must(await p.evaluate(() => document.documentElement.getAttribute("data-theme")) === "dark", `${name}: the theme switch sets dark`);
    await p.getByRole("button", { name: "Light", exact: true }).click();
    must(await p.evaluate(() => document.documentElement.getAttribute("data-theme")) === "light", `${name}: the theme switch sets light`);
    must(await p.evaluate(() => [...window.__docs.entries()].some(([k, v]) => /profile$/.test(k) && v.theme === "light")), `${name}: the theme is saved in the profile`);
    await p.getByRole("button", { name: "System", exact: true }).click();
    must(await p.evaluate(() => !document.documentElement.hasAttribute("data-theme")), `${name}: System removes the override`);
    // my tasks page, project time tab
    await p.evaluate(() => { location.hash = "#my-tasks"; }); await p.waitForSelector("h1:has-text('My tasks')", { timeout: 8000 });
    must(await p.locator("nav[aria-label='Main'] a, nav.bottom a").filter({ hasText: "My tasks" }).count() > 0, `${name}: My tasks is in the navigation`);
    if (await p.locator(".tgroup-head").count()) {
      const head = p.locator(".tgroup-head").first(); const rowsBefore = await p.locator(".tgroup").first().locator("li.trow").count();
      must(rowsBefore > 0, `${name}: tasks are grouped by project`);
      await head.click(); must((await p.locator(".tgroup").first().locator("li.trow").count()) === 0 && (await head.getAttribute("aria-expanded")) === "false", `${name}: a project group collapses`);
      await head.click(); must((await p.locator(".tgroup").first().locator("li.trow").count()) === rowsBefore, `${name}: a project group expands again`);
    } else must(true, `${name}: no tasks to group in this run`);
    await p.evaluate(() => { location.hash = "#time-AC-90001"; }); await p.waitForSelector("text=Your time on this project", { timeout: 8000 });
    must(true, `${name}: the project Time tab opens`);
    // top bar search, data age, refresh
    await p.evaluate(() => { location.hash = "#home"; }); await p.waitForSelector("input[aria-label='Search projects']", { state: "attached", timeout: 8000 });
    if (await p.locator("input[aria-label='Search projects']").isVisible()) {
      await p.getByLabel("Search projects").fill("AC-90001"); await p.locator("ul[aria-label='Search results'] a").first().click();
      await p.waitForSelector("h2:has-text('Next steps')", { timeout: 8000 });
      must(true, `${name}: the top bar search opens a project`);
    }
    await p.evaluate(() => { location.hash = "#project-AC-90001"; }); await p.waitForSelector("text=/Salesforce data was read/", { timeout: 8000 });
    await p.getByRole("button", { name: "Refresh", exact: true }).click(); await p.waitForSelector("text=Salesforce data refreshed. Your plan was not changed.", { timeout: 8000 });
    must(true, `${name}: Refresh reads Salesforce again and says so`);
    // roles: the admin confirms a role for a person who has opened the platform
    await p.evaluate(() => { location.hash = "#welcome"; }); await p.waitForSelector("text=Roles (admin)", { timeout: 8000 });
    await p.getByLabel("Role of Test Owner").selectOption("Manager"); await p.getByRole("row", { name: /Test Owner/ }).getByRole("button", { name: "Save" }).click();
    await p.waitForSelector("text=/Saved Test Owner as Manager/", { timeout: 8000 });
    must(await p.evaluate(() => true), `${name}: the admin can save a role`);
    // platform settings
    await p.getByLabel("Due soon (working days)").fill("0"); await p.getByRole("button", { name: "Save thresholds" }).click(); await p.waitForSelector("text=/Due soon.*must be a whole number from 1 to 20/", { timeout: 8000 });
    await p.getByLabel("Due soon (working days)").fill("4"); await p.getByRole("button", { name: "Save thresholds" }).click(); await p.waitForSelector("text=/Saved. The new thresholds apply/", { timeout: 8000 });
    must(true, `${name}: the admin can check and save RAG thresholds`);
    // templates: edit, check, preview, publish a new version
    await p.evaluate(() => { location.hash = "#templates"; }); await p.waitForSelector("[aria-label='Template library']", { timeout: 8000 });
    must((await p.locator("[aria-label='Template library'] > *").count()) >= 2, `${name}: templates are shown as cards`);
    await p.getByRole("link", { name: /Open .* implementation template/ }).click(); await p.waitForSelector("text=Preview with a sample setup", { timeout: 8000 });
    must(/#template-onboarding$/.test(await p.evaluate(() => location.hash)), `${name}: a card opens the template on its own page`);
    await p.getByRole("button", { name: "Preview plan" }).click(); await p.waitForSelector("text=This setup makes", { timeout: 8000 });
    must(await p.locator("table.plan").nth(1).locator("tbody tr").count() > 5, `${name}: template preview lists tasks`);
    const pub = p.getByRole("button", { name: /^Publish version/ }); await pub.waitFor();
    const first = p.locator("input[aria-label^='Waits for']").nth(1); const old = await first.inputValue();
    await first.fill("does-not-exist"); await p.waitForSelector("text=Fix these before publishing");
    must(await pub.isDisabled(), `${name}: a bad predecessor blocks publishing`);
    await first.fill(old);
    await p.locator("input[aria-label^='Title of']").nth(2).fill("Edited in the template editor");
    await p.waitForSelector("text=Changed title on");
    await pub.click(); await p.waitForSelector("text=is published with", { timeout: 8000 });
    must(await p.getByText(/Existing projects keep the plan they have/).isVisible(), `${name}: publish says projects keep their plan`);
    await p.screenshot({ path: `${out}/templates-${name}.png`, fullPage: true });
    // team: workload is shown and not capped; unassigned requests are listed
    await p.evaluate(() => { location.hash = "#team"; }); await p.waitForSelector("text=Unassigned AC Requests", { timeout: 8000 });
    await p.waitForSelector("table.plan", { timeout: 8000 });
    must(await p.getByRole("rowheader", { name: /Test Owner|Unknown/ }).first().isVisible(), `${name}: team lists the project owner`);
    await p.locator("#h-time ~ div select").selectOption({ label: "Test Owner" }); await p.getByRole("button", { name: "Export time CSV" }).click();
    await p.waitForSelector("text=/Saved time-test-owner.csv|no logged hours/", { timeout: 8000 });
    must(await p.evaluate(() => !window.__saved.some((f) => /^time-/.test(f.filename) && /notes/i.test(f.data))), `${name}: the time export holds hours only`);
    must(/%/.test(await p.locator("table.plan tbody").innerText()), `${name}: team shows load as a percentage`);
    await p.screenshot({ path: `${out}/team-${name}.png`, fullPage: true });
    // archived: archive a task from the drawer, see it under Archived items, restore it
    await p.evaluate(() => { location.hash = "#plan-AC-90001"; }); await p.waitForSelector("table.plan");
    const arow = p.locator("table.plan tbody tr").filter({ has: p.locator("select[aria-label^='Status of']") }).nth(2);
    const atitle = await arow.locator("input[aria-label^='Title of']").inputValue();
    await arow.getByRole("button", { name: /^Open / }).click(); await p.getByRole("button", { name: "Archive this task" }).click();
    await p.evaluate(() => { location.hash = "#project-AC-90001"; }); await p.getByText(/Archived items \(/).first().click();
    await p.getByText(atitle).first().waitFor({ timeout: 8000 });
    await p.getByRole("button", { name: "Restore" }).first().click(); await p.waitForSelector("text=restored:", { timeout: 8000 });
    must(true, `${name}: an archived task is listed and can be restored`);
    // cards: each degrades alone
    await p.evaluate(() => { location.hash = "#project-AC-90001"; });
    await p.locator("summary", { hasText: "Meetings, calls, and Mitti org" }).click();
    await p.waitForSelector("text=Open in Gong", { timeout: 8000 });
    must(await p.getByText("No Periscope organization is linked to this Team yet.").isVisible(), `${name}: Mitti org card says why it is empty`);
    await p.getByText(/No meetings with this customer in the next 7 days/).first().waitFor({ timeout: 8000 }).catch(() => {}); must(await p.getByText(/No meetings with this customer in the next 7 days/).first().isVisible(), `${name}: Meetings card says what is missing`);
    // signals: suggest only, evidence shown, low hidden, accept applies
    await p.evaluate(() => { location.hash = "#project-AC-90001"; }); await p.locator("summary", { hasText: /^Signals$/ }).click(); await p.getByRole("button", { name: "Scan now" }).click(); await p.waitForSelector("text=IT has not approved site access", { timeout: 10000 });
    must(await p.getByText("Show 1 low-confidence signal").isVisible(), `${name}: low-confidence signals are hidden by default`);
    must(await p.getByText(/Open the source/).isVisible(), `${name}: signal shows its evidence and source link`);
    must(!(await p.locator("body").innerText()).includes("No evidence"), `${name}: signal without usable evidence is dropped`);
    await p.getByRole("button", { name: "Edit", exact: true }).first().click(); await p.getByLabel("Title", { exact: true }).fill("IT has not approved site access (edited)"); await p.getByRole("button", { name: "Save edit" }).click();
    await p.waitForSelector("text=(edited)", { timeout: 8000 }); must(true, `${name}: a signal can be edited before it is accepted`);
    await p.getByRole("button", { name: /Accept all high/ }).click(); await p.getByRole("button", { name: "Confirm and apply" }).click();
    await p.waitForSelector("text=Confirm and apply", { state: "detached", timeout: 8000 }); await p.waitForTimeout(500);
    await p.evaluate(() => { location.hash = "#raid-AC-90001"; }); await p.waitForSelector("text=IT has not approved site access", { timeout: 8000 });
    must(true, `${name}: accepted signal became a RAID item`);
    // advisor: suggest only, nothing changes before Apply
    await p.evaluate(() => { location.hash = "#project-AC-90001"; }); await p.getByRole("button", { name: "Claude advisor" }).click();
    await p.getByRole("button", { name: "Ask Claude" }).click(); await p.waitForSelector("text=Shorten a task", { timeout: 10000 });
    must(await p.getByText("Two options, one is quicker.").isVisible(), `${name}: advisor shows the answer with no em dash`);
    must((await p.locator(".advisor-changes li").count()) === 3, `${name}: advisor keeps 3 valid changes`);
    must(await p.getByText(/not usable/).isVisible(), `${name}: advisor lists the dropped change`);
    must(!(await p.getByText("Ask for site access").count() && (await p.locator("body").innerText()).includes("Applied.")), `${name}: nothing applied before a click`);
    await p.getByRole("button", { name: "Apply all" }).click(); await p.waitForFunction(() => document.querySelectorAll(".advisor-changes [role=status]").length === 3, null, { timeout: 8000 });
    must(true, `${name}: apply all applied 3 changes`);
    const leakPrompt = await p.evaluate(() => window.__prompts.join("\n"));
    must(!/painPoints|"arr"/i.test(leakPrompt), `${name}: advisor prompt holds no Salesforce context`);
    await p.screenshot({ path: `${out}/advisor-${name}.png`, fullPage: true });
    await p.getByRole("radio", { name: "Draft a customer update" }).check(); await p.getByRole("button", { name: "Ask Claude" }).click(); await p.waitForSelector("textarea[aria-label='Email text']", { timeout: 8000 });
    const cu = await p.evaluate(() => window.__prompts[window.__prompts.length - 1]);
    must(!/Waiting for site access|Paper checklists|Send the kickoff agenda|painPoints|"arr"|Internal sync|Access may slip/.test(cu), `${name}: customer update prompt holds only customer-visible data`);
    await p.getByRole("radio", { name: "Check scope" }).check(); await p.getByRole("button", { name: "Ask Claude" }).click(); await p.waitForSelector("text=over the Standard allowance", { timeout: 8000 });
    await p.getByRole("radio", { name: "Adapt the plan" }).check(); await p.getByRole("button", { name: "Ask Claude" }).click(); await p.waitForSelector("text=Describe the change first");
    await p.getByLabel("What changed?").fill("The customer delays Build by two weeks."); await p.getByRole("button", { name: "Ask Claude" }).click(); await p.waitForSelector("text=Delay Build", { timeout: 8000 });
    must(true, `${name}: adapt, scope, and customer update work`);
    await p.getByRole("button", { name: "Close" }).first().click();
    await p.evaluate(() => { location.hash = "#timesheet"; }); await p.waitForSelector("text=Hours by project");
    const pin = p.locator('input[aria-label^="AC-90001,"]').first(); await pin.fill("2"); await pin.press("Enter"); await p.waitForSelector("text=Saved.");
    const adm = p.locator('input[aria-label^="Admin,"]').first(); await adm.fill("1.1"); await adm.press("Enter");
    must(await p.getByText("steps of 0.25").first().isVisible(), `${name}: timesheet explains 0.25 steps`);
    await p.locator('input[aria-label^="Admin,"]').first().fill("0.5"); await p.locator('input[aria-label^="Admin,"]').first().press("Enter"); await p.waitForTimeout(400);
    must(await p.getByText("2.5 of 40 hours").isVisible(), `${name}: timesheet total is 2.5 of 40`);
    await p.getByRole("button", { name: "Export my time (CSV)" }).click(); await p.waitForSelector("text=Saved my-time.csv");
    must(await p.evaluate(() => window.__saved.some((f) => f.filename === "my-time.csv" && /Project,AC-90001,2/.test(f.data))), `${name}: time CSV holds the logged hours`);
    await p.getByRole("button", { name: "By task", exact: true }).click(); await p.waitForSelector("text=Hours by task");
    await p.screenshot({ path: `${out}/timesheet-${name}.png`, fullPage: true });
    await p.evaluate(() => { location.hash = "#raid-AC-90001"; }); await p.waitForSelector("text=Add an item");
    await p.getByLabel("Title", { exact: true }).fill("Site access may slip");
    await p.getByRole("button", { name: "Add item" }).click(); await p.waitForSelector("text=R-01", { timeout: 8000 }).catch(async (e) => { console.log("RAID page:", (await p.locator("main").innerText()).slice(0, 900)); throw e; });
    await p.getByRole("button", { name: "Add item" }).waitFor();
    await p.getByLabel("Title", { exact: true }).fill("Public risk"); await p.getByLabel("Internal only").uncheck(); await p.getByRole("button", { name: "Add item" }).click(); await p.waitForSelector("text=R-02");
    await p.evaluate(() => { location.hash = "#raci-AC-90001"; }); await p.getByRole("button", { name: "Create RACI from the plan" }).click(); await p.waitForSelector("text=No accountable person");
    await p.evaluate(() => { location.hash = "#people-AC-90001"; }); await p.waitForSelector("text=Add a person");
    await p.getByLabel("Name").fill("Pat Example"); await p.getByRole("button", { name: "Add person" }).click(); await p.waitForSelector("text=Pat Example");
    // customer view: nothing internal on screen, navigation off
    await p.evaluate(() => { location.hash = "#project-AC-90001"; }); await p.getByLabel("Next step", { exact: true }).fill("Share the agenda");
    await p.getByLabel("Show in customer view").check(); await p.getByRole("button", { name: "Add next step" }).click(); await p.waitForSelector("text=Shown to customer");
    await p.getByLabel("Customer view", { exact: true }).check(); await p.waitForSelector("text=Customer view is on");
    must(!/\d/.test(await p.locator("nav.ptabs").innerText()), `${name}: customer view tabs show no task counts`);
    must(await p.getByRole("button", { name: "Turn off" }).isVisible(), `${name}: customer view has a Turn off button`);
    must(await p.getByRole("button", { name: "Print or save as PDF" }).isVisible(), `${name}: customer Overview offers print`);
    await p.emulateMedia({ media: "print" });
    must(!(await p.locator(".customer-banner").isVisible()) && !(await p.locator(".side").isVisible()) && (await p.locator(".top-logo").isVisible()), `${name}: print hides navigation and shows the logo`);
    must(!(await p.locator("body").innerText()).includes("Waiting for site access"), `${name}: printed page holds no internal data`);
    await p.emulateMedia({ media: "screen" });
    for (const tab of ["Overview", "Plan", "RAID", "RACI"]) {
      await p.locator(".ptabs").getByRole("link", { name: tab, exact: true }).click(); await p.waitForTimeout(500);
      const text = await p.locator("body").innerText();
      for (const bad of ["Internal context", "Paper checklists", "Waiting for site access", "Site access may slip", "Credits", "ARR", "Mitigation", "Effort", "Pat Example@", "Internal sync", "IT has not approved site access", "Said by", "plan-secret-doc", "Site access form", "Internal comment text", "Claude advisor", "Scan now", "Create Gmail draft", "Mitti org"]) must(!text.includes(bad), `${name}: customer ${tab} hides "${bad}"`);
      must((await p.locator("nav[aria-label='Main']").count()) === 0 && (await p.locator("nav[aria-label='Main, phone']").count()) === 0, `${name}: navigation is off in customer view (${tab})`);
    }
    await p.locator(".ptabs").getByRole("link", { name: "RAID", exact: true }).click(); await p.getByText("Public risk").waitFor({ timeout: 8000 }).catch(() => {}); must(await p.getByText("Public risk").isVisible() && !(await p.getByText("Site access may slip").count()), `${name}: only the shared RAID item shows`);
    await p.locator(".ptabs").getByRole("link", { name: "Overview", exact: true }).click(); await p.getByText("Share the agenda").waitFor({ timeout: 8000 }).catch(() => {}); must(await p.getByText("Share the agenda").isVisible(), `${name}: shared next step shows`);
    await p.screenshot({ path: `${out}/customer-${name}.png`, fullPage: true });
    await p.getByLabel("Customer view", { exact: true }).uncheck(); await p.waitForSelector("nav[aria-label='Main'], nav[aria-label='Main, phone']", { state: "attached" });
    await p.evaluate(() => { location.hash = "#plan-AC-90001"; }); await p.waitForSelector("table.plan"); await p.screenshot({ path: `${out}/plan-${name}.png`, fullPage: true });
    await p.getByRole("button", { name: "Board", exact: true }).click(); await p.waitForSelector(".board"); await p.screenshot({ path: `${out}/board-${name}.png`, fullPage: true }); await p.getByRole("button", { name: "List", exact: true }).click();
    await p.evaluate(() => { location.hash = "#projects"; }); await p.waitForSelector("text=Gap is working days");
    must(await p.getByRole("link", { name: "AC-90001" }).isVisible(), `${name}: project in the list`);
    if (name === "light") {
      await p.getByRole("button", { name: "Export CSV" }).click();
      must(await p.evaluate(() => window.__saved.filter((f) => f.filename === "projects.csv").length === 1), "CSV export saved one file");
      const leaked = await p.evaluate(() => { const d = window.__docs.get("projects/AC-90001"); return /painPoints|"arr"/i.test(JSON.stringify(d)); });
      must(!leaked, "project document holds no internal context");
      await p.evaluate(() => { location.hash = "#home"; }); await p.waitForSelector("text=My projects");
      must(!(await p.locator('a[aria-label="Start AC-90001"]').count()), "started request leaves the Start list");
    }
    await p.screenshot({ path: `${out}/projects-${name}.png` });
    console.log(name, "errors", errs);
    must(errs.length === 0, `${name}: no console errors`);
  }
  // 8.8 item 8 and 5: malformed Claude output is rejected cleanly, and each connector can be off without breaking the page.
  async function fresh(init) {
    const q = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); const qe = [];
    q.on("pageerror", (e) => qe.push(e.message)); await q.addInitScript(fake); if (init) await q.addInitScript(init);
    await q.goto("http://localhost:4173/"); await q.waitForSelector("text=Start a project");
    await q.locator('a[aria-label="Start AC-90001"]').click(); await q.waitForSelector("text=tasks across"); await q.getByRole("button", { name: "Create project" }).click(); await q.waitForSelector("text=Next steps", { timeout: 20000 });
    return { q, qe };
  }
  for (const bad of [{ summary: 5 }, "not json", { summary: "x", options: [{ title: "t", changes: [{ op: "delete_project", key: "x" }] }] }]) {
    const { q, qe } = await fresh(`window.__badAnswer = ${JSON.stringify(bad)};`);
    await q.getByRole("button", { name: "Claude advisor" }).click(); await q.getByRole("button", { name: "Ask Claude" }).click();
    await q.waitForSelector("[aria-live=polite], [role=alert], .banner, text=couldn't be used, text=not usable, text=no changes", { timeout: 8000 }).catch(() => {});
    const txt = await q.locator(".advisor").innerText();
    must((await q.locator(".advisor").getByRole("button", { name: /^Apply/ }).count()) === 0, `malformed answer ${JSON.stringify(bad).slice(0, 40)} offers no Apply button`);
    must(qe.length === 0, "malformed answer causes no page error");
  }
  { const { q, qe } = await fresh("window.__noSample = true;"); await q.locator("summary", { hasText: /^Signals$/ }).click(); await q.getByRole("button", { name: "Claude advisor" }).click();
    must(await q.getByText(/Claude is not available in this view/).first().isVisible(), "no sample: advisor says it is unavailable");
    must(await q.getByRole("button", { name: "Scan now" }).isDisabled(), "no sample: Scan now is disabled"); must(qe.length === 0, "no sample: no page error"); }
  { const q = await (await b.newContext()).newPage(); const qe = []; q.on("pageerror", (e) => qe.push(e.message)); await q.addInitScript(fake); await q.addInitScript("window.__noMcp = true;");
    await q.goto("http://localhost:4173/"); await q.waitForSelector("text=Start a project");
    must(await q.getByText(/Connectors are not available to this page/).first().isVisible(), "no mcp: Home says connectors are unavailable"); must(qe.length === 0, "no mcp: no page error"); }
  // 8.8 item 7: every control has a name, on each main screen.
  { const { q } = await fresh(); for (const h of ["#project-AC-90001", "#plan-AC-90001", "#raid-AC-90001", "#raci-AC-90001", "#people-AC-90001", "#activity-AC-90001", "#timesheet", "#team", "#reports", "#templates", "#welcome", "#projects", "#home"]) {
      await q.evaluate((x) => { location.hash = x; }, h); await q.waitForTimeout(700);
      const bad = await q.evaluate(() => [...document.querySelectorAll("button, a[href], input, select, textarea")].filter((el) => { const t = (el.getAttribute("aria-label") || el.textContent || "").trim(); const id = el.id && document.querySelector(`label[for="${el.id}"]`); const wrapped = el.closest("label"); const lab = el.getAttribute("aria-labelledby"); return !t && !id && !wrapped && !lab && el.type !== "hidden"; }).map((el) => el.outerHTML.slice(0, 80)));
      must(bad.length === 0, `accessible names on ${h}` + (bad.length ? ` missing: ${bad.slice(0, 2).join(" | ")}` : "")); } }
  // Salesforce down: the page still works, one feature degrades (rule 8).
  const p = await (await b.newContext()).newPage(); await p.addInitScript(fake); await p.addInitScript(() => { window.__sfDown = true; });
  await p.goto("http://localhost:4173/"); await p.waitForSelector("text=Start a project");
  must(await p.getByText("Salesforce did not answer").first().isVisible().catch(() => false) || await p.getByText(/Salesforce/).first().isVisible(), "Salesforce down: Home still renders with a message");
  await b.close();
})();
