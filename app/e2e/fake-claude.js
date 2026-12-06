/* TEST ONLY. A stand-in for window.claude with invented data (D13). Never bundled into the artifact. */
(() => {
  const docs = new Map();
  const req = (id, name, extra = {}) => ({ Id: id, Name: name, Account__c: "001000000000001AAA", Account__r: { Name: "Example Foods" }, Team__c: "a4q000000000001AAA", Team__r: { Name: "Example Foods Team", Trumpet_Pod_Edit_URL__c: "https://example.com/pod", DA_Level_2_Region__c: "UKIMEA" },
    Opportunity__c: "006000000000001AAA", Opportunity__r: { Name: "Example opp", Onboarding_Effort_Category__c: "Standard", Region_Level_2__c: "UKIMEA", Region__c: "EMEA" },
    OwnerId: "005000000000001AAA", Owner: { Name: "Test Owner", Email: "test.owner@example.com" }, Request_Type__c: "Onboarding", Onboarding_Pathway__c: "1:1 Onboarding", Status__c: "Working", RAG_Status__c: "🟢 On Track",
    Onboarding_Start_Date__c: "2026-12-07", Target_Launch_Date__c: "2027-03-12", LaunchPlan__c: "Full Roll Out", Use_Case__c: "Kitchen checks", CSMDetails_Features_utilisation__c: "Inspections, actions and analytics",
    Onboarding_Contact__c: "003000000000001AAA", Customer_Pain_Points__c: "Paper checklists get lost.", Team_ARR__c: 12000, ...extra });
  const mcp = { callTool: async (server, tool, input) => {
    if (window.__sfDown) throw new Error("Connector unavailable");
    if (tool === "search" && input.app === "gong") return { payload: { results: [{ document: { title: "Weekly call", url: "https://gong.example.com/call/111", updatedAt: "2026-12-08T10:00:00Z" }, snippets: ["We need site access sorted before build. IT has not approved it yet."] }] } };
    if (tool === "create_draft") { window.__drafts.push(input); return { payload: { id: "d1", viewUrl: "https://mail.example.com/draft/d1" } }; }
    if (tool === "getUserInfo") return { payload: { identity: { userId: "005000000000001AAA", displayName: "Test Owner", title: "Customer Onboarding Manager", email: "test.owner@example.com" }, manager: { identity: { displayName: "Test Manager" } } } };
    const q = input.q || "";
    if (/FROM Contact/.test(q)) return { payload: JSON.stringify({ totalSize: 1, done: true, records: [{ Id: "003000000000001AAA", Name: "Sam Example", Email: "sam@example.com", Title: "Operations lead" }] }) };
    if (/LIMIT 1/.test(q)) return { payload: { totalSize: 1, done: true, records: [req("a1B000000000001AAA", "AC -90001")] } };
    return { payload: { totalSize: 2, done: true, records: [req("a1B000000000001AAA", "AC -90001"), req("a1B000000000002AAA", "AC -90002", { Account__r: { Name: "Sample Logistics" } })] } };
  } };
  const snap = (v, id) => ({ id, exists: v !== undefined, data: () => v });
  const bad = (p, odd) => { if (p.split("/").length % 2 === (odd ? 0 : 1)) throw new Error("Invalid path: " + p); };
  const db = { doc: (p) => (bad(p, false), { get: async () => snap(docs.get(p), p.split("/").pop()), set: async (v) => { docs.set(p, JSON.parse(JSON.stringify(v))); } }),
    collection: (c) => (bad(c, true), { doc: (id) => db.doc(c + "/" + id), get: async () => ({ docs: [...docs.entries()].filter(([p]) => p.startsWith(c + "/") && p.split("/").length === c.split("/").length + 1).map(([p, v]) => snap(v, p.split("/").pop())) }) }) };
  const user = { id: async () => "user-1", isOwner: async () => true, me: async () => ({ name: "Test Owner", email: "test.owner@example.com" }) };
  window.__saved = [];
  const downloads = { save: async (f) => { window.__saved.push(f); } };
  window.__docs = docs;
  // sample: invented answer built from the first open task in the prompt. It also returns one bad change, to prove the checks drop it.
  const sample = async () => { throw { code: "upstream_error" }; };
  sample.json = async (prompt) => {
    window.__prompts.push(prompt);
    if (window.__badAnswer) return window.__badAnswer;
    if (prompt.includes("<fields>")) return window.__reportDef ?? { title: "Open tasks by phase", description: "Counts open tasks.", collection: "tasks", filters: [{ field: "status", op: "neq", value: "Done" }], groupBy: "phase", measure: { kind: "count", field: null }, visual: "bar", narrative: "Build has the most open work." };
    if (prompt.includes("<customer_view>")) return { summary: "A short update.", email: { subject: "Example Foods update", body: "Hello,\n\nThe project is on track.\n\nBest regards" } };
    if (prompt.includes("<request>")) { const k = /"key":"(AC-[0-9]+-T[0-9]+)"/.exec(prompt)?.[1]; return { summary: "Build moves.", assumptions: ["Two weeks."], options: [{ title: "Delay Build", tradeoff: "Go-live moves.", changes: [{ op: "update_task", key: k, fields: { duration: 4 }, reason: "Longer." }] }] }; }
    if (prompt.includes("<setup>")) return { summary: "Within scope.", warnings: ["One extra use case is over the Standard allowance."], options: [] };
    if (prompt.includes("<sources>")) {
      const k = /"key":"(AC-[0-9]+-T[0-9]+)"/.exec(prompt)?.[1];
      return { signals: [
        { op: "add_raid", fields: { type: "Risk", title: "IT has not approved site access", probability: 4, impact: 4 }, confidence: "high", score: 0.9, evidence: { source: "gong:111", date: "2026-12-08", speaker: "Customer lead", excerpt: "IT has not approved it yet." }, reason: "Said on the call." },
        { op: "add_raid", fields: { type: "Issue", title: "Maybe later" }, confidence: "low", score: 0.2, evidence: { source: "gong:111", date: "2026-12-08", speaker: "Customer lead", excerpt: "Might be a problem." }, reason: "Implied." },
        { op: "add_raid", fields: { type: "Risk", title: "No evidence" }, confidence: "high", score: 0.9, evidence: { source: "gong:999", excerpt: "x" }, reason: "Unknown source." }] };
    }
    const key = /"key":"(AC-[0-9]+-T[0-9]+)"/.exec(prompt)?.[1];
    return { summary: "Two options \u2014 one is quicker.", assumptions: ["The customer confirms access."], missing: [], warnings: [],
      options: [{ title: "Shorten a task", tradeoff: "Less review time.", changes: [
        { op: "update_task", key, fields: { duration: 1 }, reason: "It can be shorter." },
        { op: "update_task", key: "AC-0-T999", fields: { duration: 1 } },
        { op: "add_next_step", fields: { title: "Ask for site access", owner: "Alex", due: "2027-01-12" }, reason: "Unblocks Build." },
        { op: "add_raid", fields: { type: "Risk", title: "Access may slip", probability: 3, impact: 3 }, reason: "Seen in the plan." }] }] };
  };
  window.__prompts = []; window.__drafts = [];
  window.claude = { use: async (n) => (n === "mcp" && window.__noMcp ? null : n === "sample" && window.__noSample ? null : ({ db, user, mcp, downloads, sample })[n] ?? null) };
})();
