# 12. Task naming

> CS&I Delivery Platform. Design document, appendix to section 5.16 (templates).
> Owner: Clément Savalle-Anthonioz. Status: Draft v0.1 (2026-12-05).
> Sources: CSI Methodology Activities Inventory (R1), Offering Tasks & Estimates (R3), Project tracker v2 (R7).

---

## 12.1 What's inconsistent today

Across the three sources, the same activities are named in different ways:

| Problem | Examples from the sources |
|---|---|
| Nouns, not actions: it's unclear what "done" means | "Internal Sync", "Account Config", "Solution Review", "Hypercare" |
| The same activity has several names | "Kick off", "Kick Off Call", "Kick-Off", "Kickoff Meeting" |
| Title Case, "&", "/", and abbreviations | "Go-Live Readiness & Support", "Weekly Project Status Meeting/Updates", "Snr Leadership", "Contractor Mgt", "AE>COM" |
| Two activities in one task | "Go-Live Readiness & Support", "Pilot Review & Feedback", "Solution Development & Testing" |
| Numbers instead of content | "Core Features Training 1", "2", "3" |
| Different words for the same close-out across offerings | "Onboarding Wrap Up", "Engagement Wrap-Up", "Post Go-Live Review", "CSM Handover", "CSM + AE Handover" |
| Lists in brackets | "Account Config (users, sites, groups, permissions)", "Additional Content & Workflow Config (Assets, Issues, Training etc)" |

## 12.2 Naming rules (D38)

1. **Start with a verb, in sentence case.** "Run the kickoff call", not "Kick Off Call".
2. **One task, one outcome.** Split combined activities.
3. **Name the object, not a number.** Repeated tasks carry their use case or feature: "Train key users on Actions", "Build templates for food safety".
4. **Same activity, same name, in every offering.** "Run the kickoff call" for Onboarding, Integrations, and Content Design.
5. **No "&", "/", brackets, or abbreviations.** Roles are the exception (AE, COM, CSE, CSM, IT).
6. **Milestones are states, not actions:** "Design signed off", "Go-live: food safety", "Handed over to the CSM".
7. **Spell the product terms the same way:** kickoff, go-live (noun), go live (verb), set up (verb), setup (noun), Heads Up, SSO.
8. **Templates use placeholders** that the generator fills in: `{use case}`, `{feature}`, `{wave}`.

## 12.3 Onboarding (Foundation, Standard, Advanced)

Type: T task, M meeting, MS milestone. Repeat: once, per use case (UC), per feature (F, within each use case that has it, D37).

| Phase | Today | Proposed | Type | Repeat | Owner |
|---|---|---|---|---|---|
| Initiate | Internal Sync (AE>COM) | Run the internal handover sync (AE to COM) | M | Once | COM |
| Initiate | (tracker: Handover AE to COM) | Review the scope agreement and handover notes | T | Once | COM |
| Initiate | Kick off / Kick Off Call | Run the kickoff call | M | Once | COM |
| Initiate | (tracker: Post-kickoff admin) | Send the kickoff summary and project plan | T | Once | COM |
| Initiate | Weekly Project Status Meeting/Updates | Run the weekly status update | M | Weekly | COM |
| Initiate | | Kickoff done | MS | Once | |
| Design | Solution Scoping & Requirements Gathering | Scope the solution for `{use case}` | M | UC | COM |
| Design | Gather template requirements | Gather template requirements for `{use case}` | T | UC | COM |
| Design | Define asset requirements | Define asset types and fields | T | F: Assets | COM |
| Design | Define Issue categories | Define issue categories | T | F: Issues | COM |
| Design | Gather course requirements | Gather course requirements | T | F: Training | COM |
| Design | | Design signed off: `{use case}` | MS | UC | Customer |
| Build | Account Config (users, sites, groups, permissions) | Set up sites, groups, and permissions | T | Once | COM |
| Build | (part of Account Config) | Send the user list | T | Once | Customer |
| Build | (part of Account Config) | Import users | T | Once | COM |
| Build | Template Creation & Config | Build templates for `{use case}` | T | UC | COM |
| Build | (schedules, in Template Creation) | Set up schedules for `{use case}` | T | F: Schedules | COM |
| Build | Additional Content & Workflow Config | Configure `{feature}` | T | F, once per project | COM |
| Build | (dashboards, R2) | Build dashboards for `{use case}` | T | UC | COM |
| Build | Solution Review | Review the build with the customer | M | UC | COM |
| Build | | Build signed off: `{use case}` | MS | UC | Customer |
| Deploy | Admin Training | Train admins | M | Once | COM |
| Deploy | Template Creation Training | Train template editors | M | Once | COM |
| Deploy | Core Features Training 1, 2, 3 | Train key users on `{feature}` | M | F | COM |
| Deploy | Analytics Training | Train users on analytics | M | F: Analytics | COM |
| Deploy | End User Training | Train end users for `{use case}` | M | UC | COM |
| Deploy | Pilot Readiness Check | Check pilot readiness for `{use case}` | T | UC (Standard, Advanced) | COM |
| Deploy | Pilot Review & Feedback | Run the pilot for `{use case}` | T | UC (Standard, Advanced) | Customer |
| Deploy | (split) | Review pilot feedback for `{use case}` | M | UC (Standard, Advanced) | COM |
| Deploy | Go-Live Readiness & Support | Check go-live readiness for `{use case}` | T | UC | COM |
| Deploy | | Go-live: `{use case}` | MS | UC | |
| Deploy | (split) | Support the first week after go-live | T | UC | COM |
| Transition | Post Go-Live Review | Run the post go-live review | M | Once | COM |
| Transition | Onboarding Wrap Up | Close the onboarding with the customer | M | Once | COM |
| Transition | CSM Handover | Hand over to the CSM | M | Once | COM |
| Transition | | Handed over to the CSM | MS | Once | |

## 12.4 Integrations (CSE)

| Phase | Today | Proposed | Type |
|---|---|---|---|
| Initiate | Internal Sync (AE > CSE) | Run the internal handover sync (AE to CSE) | M |
| Initiate | Kick-Off | Run the kickoff call | M |
| Initiate | Technical Qualification | Qualify the technical requirements | T |
| Initiate | Weekly Project Status Meetings/Updates | Run the weekly status update | M |
| Design | Design Workshop | Run the design workshop | M |
| Design | Build Solution Design Document | Write the solution design document | T |
| Design | Solution Design Walkthrough | Walk the customer through the solution design | M |
| Design | | Design signed off | MS |
| Build | Solution Development & Testing | Build the integration | T |
| Build | (split) | Test the integration | T |
| Build | Build Solution Verification Workbook | Complete the solution verification workbook | T |
| Build | Solution Pilot Review & Feedback | Review the pilot with the customer | M |
| Deploy | Go-Live Readiness | Check go-live readiness | T |
| Deploy | | Go-live | MS |
| Deploy | Hypercare | Support the first two weeks after go-live (hypercare) | T |
| Deploy | Post Go-Live Review | Run the post go-live review | M |
| Transition | Build Handover Documentation | Write the handover documentation | T |
| Transition | Knowledge Transfer Session | Run the knowledge transfer session | M |
| Transition | Engagement Wrap-Up | Close the engagement with the customer | M |
| Transition | CSM + AE Handover | Hand over to the CSM and AE | M |
| Transition | | Handed over to the CSM | MS |

## 12.5 Content Design (CDA)

| Phase | Today | Proposed | Type |
|---|---|---|---|
| Initiate | Internal Sync (AE > LXD) | Run the internal handover sync (AE to Content Design) | M |
| Initiate | Kickoff Meeting | Run the kickoff call | M |
| Design | Outlining & Lesson Credit Estimation | Outline the courses | T |
| Design | (split) | Estimate lesson credits | T |
| Build | Content Build | Build the course content | T |
| Build | Course QA | Check course quality (QA) | T |
| Deploy | Walkthrough Session | Walk the customer through the courses | M |
| Transition | CSAT and Confidence Assessment | Run the CSAT and confidence check | T |
| Transition | CSM Handover | Hand over to the CSM | M |
| Transition | | Handed over to the CSM | MS |

## 12.6 Add-ons

| Add-on (R2) | Task set name |
|---|---|
| Assets | Configure assets |
| Documents | Configure documents |
| Issues | Configure issues |
| Investigations | Configure investigations |
| Training | Configure the training module |
| Lone Worker | Configure Lone Worker |
| Contractor Management | Configure contractor management |
| Sensors | Configure sensors |
| Additional Enablement Session | Run an extra enablement session |
| UAT Support | Support user acceptance testing |
| Process Design | Design the process for `{use case}` |

## 12.7 Effect on hours (R3)

The split tasks share the original estimate, so the tier totals (32, 49, 85 hours) don't change. Examples: "Go-Live Readiness & Support" (2 h, Foundation) becomes "Check go-live readiness" (1 h) and "Support the first week after go-live" (1 h). A CSE and a CDA confirm their splits when they add hours (D28).

## 12.8 Open questions

1. **Review owner.** Should Rebecca (owner of the Methodology Activities Inventory) or Anthony (owner of the estimates sheet) approve these names, so the inventory and the platform use the same words?
