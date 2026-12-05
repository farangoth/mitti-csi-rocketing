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
    await p.evaluate(() => { location.hash = "#projects"; }); await p.waitForSelector("text=Gap is working days");
    must(await p.getByRole("link", { name: "AC-90001" }).isVisible(), `${name}: project in the list`);
    if (name === "light") {
      await p.getByRole("button", { name: "Export CSV" }).click();
      must((await p.evaluate(() => window.__saved.length)) === 1, "CSV export saved one file");
      const leaked = await p.evaluate(() => { const d = window.__docs.get("projects/AC-90001"); return /painPoints|"arr"/i.test(JSON.stringify(d)); });
      must(!leaked, "project document holds no internal context");
      await p.evaluate(() => { location.hash = "#home"; }); await p.waitForSelector("text=My projects");
      must(!(await p.locator('a[aria-label="Start AC-90001"]').count()), "started request leaves the Start list");
    }
    await p.screenshot({ path: `${out}/projects-${name}.png` });
    console.log(name, "errors", errs);
    must(errs.length === 0, `${name}: no console errors`);
  }
  // Salesforce down: the page still works, one feature degrades (rule 8).
  const p = await (await b.newContext()).newPage(); await p.addInitScript(fake); await p.addInitScript(() => { window.__sfDown = true; });
  await p.goto("http://localhost:4173/"); await p.waitForSelector("text=Start a project");
  must(await p.getByText("Salesforce did not answer").first().isVisible().catch(() => false) || await p.getByText(/Salesforce/).first().isVisible(), "Salesforce down: Home still renders with a message");
  await b.close();
})();
