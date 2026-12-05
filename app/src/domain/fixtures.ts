import type { Raw } from "./salesforce";

/** Invented AC Request in the shape Salesforce returns (checked 2026-12-05). No real data (D13). */
export function sfRequest(over: Raw = {}): Raw {
  return {
    attributes: { type: "CSM_Requests__c" }, Id: "a1B000000000001AAA", Name: "AC -90001", Account__c: "001000000000001AAA", Account__r: { Name: "Example Foods" },
    Team__c: "a4q000000000001AAA", Team__r: { Name: "Example Foods Team", Role_ID__c: "role_example", Trumpet_Pod_Edit_URL__c: "https://example.com/pod", CSM_Assigned_Name__c: "Sam CSM", CSM_Assigned_Email__c: "sam@example.com", DA_Level_2_Region__c: null },
    Opportunity__c: "006000000000001AAA", Opportunity__r: { Name: "Example opp", Onboarding_Effort_Category__c: null, Region_Level_2__c: "UKIMEA", Region__c: "EMEA", CloseDate: "2026-11-01" },
    OwnerId: "005000000000001AAA", Owner: { Name: "Test Owner", Email: "test.owner@example.com" },
    Request_Type__c: "Onboarding", Onboarding_Pathway__c: "1:1 Onboarding", Status__c: "Working", RAG_Status__c: "🟢 On Track",
    Onboarding_Start_Date__c: "2026-11-25", Target_Launch_Date__c: "2027-02-01", LaunchPlan__c: "Full Roll Out",
    Use_Case__c: "Kitchen checks", CSMDetails_Features_utilisation__c: "Inspections, actions and analytics", Onboarding_Contact__c: "003000000000001AAA",
    Team_ARR__c: 12000, Account_ARR__c: 50000,
    ...over,
  };
}
