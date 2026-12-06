import { FEATURES, TIER_ALLOWANCE } from "../engine/seed/catalogues";
import type { Rollout, Tier } from "../engine/types";
import { addWorkdays, type ISODate } from "../engine/workdays";

/**
 * Salesforce read model, 3.4. Field names were checked against the live schema on 2026-12-05.
 * Everything from Salesforce is untrusted text (8.3): it is stored and shown as text only.
 */
export type Source = "SF" | "Edited" | "Missing";
export interface Field<T> { value: T | null; source: Source; note?: string }

export type Raw = Record<string, unknown>;
const s = (v: unknown): string => (typeof v === "string" ? v : "");
const rec = (v: unknown): Raw => (typeof v === "object" && v !== null ? (v as Raw) : {});

// ---------- Queries ----------
const ID = /^[A-Za-z0-9]{15,18}$/;
export function checkId(id: string): string {
  if (!ID.test(id)) throw new Error("That is not a Salesforce id. Reload the page and try again.");
  return id;
}
const soqlString = (v: string) => `'${v.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
export const PROJECT_TYPES = ["Onboarding", "Assisted Trial", "Technical", "Content Design"];

const LIST_FIELDS = "Id, Name, Account__c, Account__r.Name, Request_Type__c, Status__c, RAG_Status__c, Onboarding_Pathway__c, Onboarding_Start_Date__c, Date_Assigned__c, Target_Launch_Date__c, Preferred_Completion_Date__c, LaunchPlan__c, Owner.Name";
export function myRequestsQuery(sfUserId: string): string {
  return `SELECT ${LIST_FIELDS} FROM CSM_Requests__c WHERE OwnerId = ${soqlString(checkId(sfUserId))} AND Request_Type__c IN (${PROJECT_TYPES.map(soqlString).join(", ")}) AND Status__c NOT IN ('Closed', ${soqlString("Won't Complete")}) ORDER BY CreatedDate DESC LIMIT 200`;
}

const DETAIL_FIELDS = [
  "Id", "Name", "Account__c", "Account__r.Name", "Team__c", "Team__r.Name", "Opportunity__c", "Opportunity__r.Name", "OwnerId", "Owner.Name", "Owner.Email",
  "Request_Type__c", "Onboarding_Pathway__c", "Status__c", "RAG_Status__c", "Customer_Stage__c", "Created_by_L2_Region__c", "Region__c",
  "Onboarding_Start_Date__c", "Date_Assigned__c", "Target_Launch_Date__c", "Preferred_Completion_Date__c", "LaunchPlan__c",
  "Use_Case__c", "Use_Case_Summary__c", "CSMDetails_Features_utilisation__c",
  "Integration_Request__c", "Technical_worktype_requested__c", "SSO__c", "Content_Design_Required__c", "Consolidation_Required__c", "Bilingual_Support_Needed__c", "Language_Requested__c",
  "Paid_Templates__c", "No_of_Paid_Templates__c", "Training__c", "How_Many_Trainings__c", "Key_areas_of_training__c",
  "Onboarding_Contact__c", "Main_Contact__c", "Content_Contact__c",
  "Success_Criteria_Metrics__c", "Customer_Pain_Points__c", "DealContext__c", "Promised_Functionality__c", "Timing_Expectations_Go_Live_Date__c",
  "Team_ARR__c", "Account_ARR__c", "Link_to_Jira__c", "Handover_Status__c",
  "Opportunity__r.Onboarding_Effort_Category__c", "Opportunity__r.Region_Level_2__c", "Opportunity__r.Region__c", "Opportunity__r.CloseDate",
  "Team__r.Role_ID__c", "Team__r.Trumpet_Pod_Edit_URL__c", "Team__r.CSM_Assigned_Name__c", "Team__r.CSM_Assigned_Email__c", "Team__r.DA_Level_2_Region__c",
];
export function requestDetailQuery(sfId: string): string {
  return `SELECT ${DETAIL_FIELDS.join(", ")} FROM CSM_Requests__c WHERE Id = ${soqlString(checkId(sfId))} LIMIT 1`;
}
export function contactsQuery(ids: string[]): string {
  const list = [...new Set(ids.filter(Boolean).map(checkId))];
  if (list.length === 0) throw new Error("There are no contacts to read.");
  return `SELECT Id, Name, Email, Title FROM Contact WHERE Id IN (${list.map(soqlString).join(", ")}) LIMIT 50`;
}

// ---------- Small mappings ----------
/** Salesforce writes "AC -17470". The platform key is "AC-17470" (3.2). */
export function normaliseKey(name: string): string {
  const m = /^\s*AC\s*-?\s*(\d+)\s*$/i.exec(name);
  if (!m) throw new Error(`"${name}" is not an AC Request number. Open the request in Salesforce and check its number.`);
  return `AC-${m[1]}`;
}
/** Strips emoji and spaces: "🟢 On Track" becomes "On Track" (7.12). */
export function stripEmoji(v: string): string {
  return v.replace(/[\p{Extended_Pictographic}\p{Emoji_Presentation}️‍]/gu, "").replace(/\s+/g, " ").trim();
}
export type Rag = "Green" | "Amber" | "Red";
export function mapSfRag(v: unknown): Rag | null {
  const w = stripEmoji(s(v)).toLowerCase();
  if (w === "on track") return "Green";
  if (w === "at risk") return "Amber";
  if (w === "blocked") return "Red";
  return null;
}
export function mapRollout(v: unknown): Field<Rollout> {
  const w = s(v).toLowerCase();
  if (w.startsWith("full")) return { value: "single", source: "SF" };
  if (w.startsWith("phased")) return { value: "staggeredUseCase", source: "SF", note: "Phased in Salesforce. Choose per use case or per country." };
  return { value: null, source: "Missing" };
}
export function mapTier(v: unknown): { tier: Field<Tier>; notPlanned?: string } {
  const w = s(v);
  if (w === "Foundation" || w === "Standard" || w === "Advanced") return { tier: { value: w, source: "SF" } };
  if (w === "Digital" || w === "Scaled" || w === "Bespoke") return { tier: { value: null, source: "Missing" }, notPlanned: `${w} projects are not planned in this version (D22).` };
  return { tier: { value: null, source: "Missing" } };
}
export function date(v: unknown): ISODate | null {
  const w = s(v).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(w) ? w : null;
}
/** Feature names found in free text, in catalogue order (3.4: features come from free text). */
export function parseFeatures(text: unknown): string[] {
  const t = s(text).toLowerCase();
  return FEATURES.map((f) => f.name).filter((n) => t.includes(n.toLowerCase()));
}
const truthy = (v: unknown) => v === true || (typeof v === "string" && v.trim() !== "" && !/^(no|false|n\/a|none)$/i.test(v.trim()));

// ---------- Rows for the lists ----------
export interface RequestRow {
  sfId: string; key: string; account: string; type: string; sfStatus: string; sfRag: Rag | null; pathway: string;
  startDate: ISODate | null; goLiveTarget: ISODate | null; rollout: string; owner: string;
}
export function toRequestRow(r: Raw): RequestRow {
  return {
    sfId: s(r.Id), key: normaliseKey(s(r.Name)), account: s(rec(r.Account__r).Name), type: s(r.Request_Type__c), sfStatus: s(r.Status__c), sfRag: mapSfRag(r.RAG_Status__c),
    pathway: s(r.Onboarding_Pathway__c), startDate: date(r.Onboarding_Start_Date__c) ?? date(r.Date_Assigned__c), goLiveTarget: date(r.Target_Launch_Date__c) ?? date(r.Preferred_Completion_Date__c),
    rollout: s(r.LaunchPlan__c), owner: s(rec(r.Owner).Name),
  };
}

// ---------- The setup draft (5.4) ----------
export interface Draft {
  sfId: string; key: string; accountId: string; account: string; teamId: string; teamName: string; opportunityId: string; opportunityName: string;
  ownerId: string; ownerName: string; ownerEmail: string;
  type: string; pathway: string; sfStatus: string; sfRag: Rag | null;
  regionL2: Field<string>; regionL1: Field<string>;
  tier: Field<Tier>; notPlanned?: string;
  startDate: Field<ISODate>; goLiveTarget: Field<ISODate>; handoverTarget: Field<ISODate>;
  rollout: Field<Rollout>;
  useCaseText: string; features: string[];
  extras: string[];
  paidTemplates: number | null; trainings: string;
  contactIds: string[];
  /** Internal context (3.4): never shown in the customer view (2.6). */
  context: { successCriteria: string; painPoints: string; dealContext: string; promised: string; timing: string; arr: { team: number | null; account: number | null } };
  links: { jira: string; trumpetPod: string; csmName: string; csmEmail: string; periscopeOrgId: string };
}

export function toDraft(r: Raw, today: ISODate): Draft {
  const opp = rec(r.Opportunity__r), team = rec(r.Team__r), owner = rec(r.Owner);
  const { tier, notPlanned } = mapTier(opp.Onboarding_Effort_Category__c);
  const l2 = s(opp.Region_Level_2__c) || s(team.DA_Level_2_Region__c) || s(r.Created_by_L2_Region__c);
  const l1 = s(opp.Region__c) || s(r.Region__c);
  const start = date(r.Onboarding_Start_Date__c) ?? date(r.Date_Assigned__c);
  const goLive = date(r.Target_Launch_Date__c) ?? date(r.Preferred_Completion_Date__c);
  const startValue = start ?? today;
  const extras: string[] = [];
  if (truthy(r.Integration_Request__c) || truthy(r.Technical_worktype_requested__c)) extras.push("Technical");
  if (truthy(r.Content_Design_Required__c)) extras.push("Content Design");
  if (truthy(r.SSO__c)) extras.push("SSO");
  if (truthy(r.Consolidation_Required__c)) extras.push("Consolidation");
  if (truthy(r.Bilingual_Support_Needed__c)) extras.push("Bilingual support");
  const num = (v: unknown) => (typeof v === "number" ? v : null);
  const suggestedTier: Tier = tier.value ?? "Standard";
  const suggestedGoLive = addWorkdays(startValue, TIER_ALLOWANCE[suggestedTier].weeks * 5);
  const goLiveField: Field<ISODate> = goLive ? { value: goLive, source: "SF" } : { value: suggestedGoLive, source: "Missing", note: "Suggested from the tier duration." };
  return {
    sfId: s(r.Id), key: normaliseKey(s(r.Name)), accountId: s(r.Account__c), account: s(rec(r.Account__r).Name), teamId: s(r.Team__c), teamName: s(team.Name), opportunityId: s(r.Opportunity__c), opportunityName: s(opp.Name),
    ownerId: s(r.OwnerId), ownerName: s(owner.Name), ownerEmail: s(owner.Email),
    type: s(r.Request_Type__c), pathway: s(r.Onboarding_Pathway__c), sfStatus: s(r.Status__c), sfRag: mapSfRag(r.RAG_Status__c),
    regionL2: l2 ? { value: l2, source: "SF" } : { value: null, source: "Missing" }, regionL1: l1 ? { value: l1, source: "SF" } : { value: null, source: "Missing" },
    tier, ...(notPlanned ? { notPlanned } : {}),
    startDate: start ? { value: start, source: "SF" } : { value: today, source: "Missing", note: "Set to today. Check it." },
    goLiveTarget: goLiveField,
    handoverTarget: { value: addWorkdays(goLiveField.value!, 10), source: "Missing", note: "Go-live target plus two weeks. No Salesforce field exists." },
    rollout: mapRollout(r.LaunchPlan__c),
    useCaseText: s(r.Use_Case__c) || s(r.Use_Case_Summary__c),
    features: parseFeatures(r.CSMDetails_Features_utilisation__c),
    extras, paidTemplates: num(r.No_of_Paid_Templates__c), trainings: s(r.Key_areas_of_training__c),
    contactIds: [s(r.Onboarding_Contact__c), s(r.Main_Contact__c), s(r.Content_Contact__c)].filter(Boolean),
    context: { successCriteria: s(r.Success_Criteria_Metrics__c), painPoints: s(r.Customer_Pain_Points__c), dealContext: s(r.DealContext__c), promised: s(r.Promised_Functionality__c), timing: s(r.Timing_Expectations_Go_Live_Date__c), arr: { team: num(r.Team_ARR__c), account: num(r.Account_ARR__c) } },
    links: { jira: s(r.Link_to_Jira__c), trumpetPod: s(team.Trumpet_Pod_Edit_URL__c), csmName: s(team.CSM_Assigned_Name__c), csmEmail: s(team.CSM_Assigned_Email__c), periscopeOrgId: s(team.Role_ID__c) },
  };
}

/** Deep links by record id (4.3). */
export const sfUrl = (object: string, id: string) => `https://safetyculture.lightning.force.com/lightning/r/${object}/${id}/view`;
