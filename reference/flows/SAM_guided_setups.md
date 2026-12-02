# SAM Guided Setups (Adoption Services)

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_hamp 15.2.0, sn_itam_common 15.1.4; SAM plugin versions not re-read for this doc (`UNVERIFIED`) | Verified: 2026-10-29 (rlwap4, read-only walk in the UI)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

How the SAM guided setups are found, how they are built, and what each task of the Microsoft Windows Server setup tells a SAM admin to do. Walked on rlwap4 with Playwright on a user-signed-in browser (`reference/instance-notes/rlwap4_browser_validation.md`). Nothing was completed, skipped or created; see "Side effects of reading".

This is not the "Guided experiences (sn_sam_playbook)" family in `SAM_flows.md`; those are playbooks inside the workspace. The setups here are the Adoption Services guided setups.

## Where they are

- Not in the legacy module `Guided Setup - Legacy`. The All menu only has `HAM Guided Setup` (module `$guided_setup.do#/content/2a89af97...`) plus ITSM, ITOM and other products. There is no SAM module there.
- SAM setups live in **Adoption Services**: `/now/adoptionservices/home`, tab *All applications* (11 setups on the target instance). Tab *In progress* showed "No pending configurations" for this user even while Windows Server read In Progress on the other tab.
- **They are the `sn_sam_playbook` guided experiences.** The task URL carries `selected-playbook`, `selected-stage`, `selected-activity` ids, and `sys_pd_process_definition` (scope "Software Asset Management Guided Experiences") holds the definitions: `sam_guided_setup` (`5734bbb57f341210b25d94883d866545`), `microsoft_sql_server_license_management_guided_setup_1` (`23c7fac7a4925650f87772b1be5141e0`), `microsoft_m365` (`3ced62317f77021003b894c6dc866552`), `adobe_cloud_saas` (`728198eb7b17121021329b47248cb67a`). Lanes are in `sys_pd_lane`, activities in `sys_pd_activity` (types such as `external_links` and `iframe`). The process-definition and activity-definition sys_ids in the URLs are not the same ids as the setup route (`/setup/<id>` is the `help_guidance` id). The Windows Server definition did not match a name search for "Windows Server" (name not found). The task text lives in activity inputs; it was read in the UI, not decoded from these tables.
- The step content is not in a table found by name: searches of `sys_db_object` by name and label (`guided`, `adoption`, `gs_`, `sn_ads`) and by the `Guided Setup` scope (`sn_ads_setup`) returned no content tables. The only guided-setup tables found are the legacy `gsw_*` family and `guided_setup_configuration*` (one row, "CI Guided Setup Config"). Read the steps in the UI.
- Setup route: `/now/adoptionservices/setup/<setup id>` (Windows Server: `c38e90430f50f910ebd9579ac4767ee4`). Starting a section adds `/params/custom-id/<number>`. Starting a new one is `/now/adoptionservices/create-execution/<id>/params/prev-route/home`.

## SAM-related setups on the list

| Setup | Status on 2026-10-29 | Notes |
|---|---|---|
| Sam Guided Setup | Not Started, Setup history link | "Onboarding a product to support the SAM program". Multi-configuration: each run is a named configuration. Walked 2026-10-29, see its section below (a configuration named `itam-demo-data walkthrough` now exists) |
| Microsoft Windows Server License Management Guided Setup | In Progress | Walked in full, below |
| Microsoft SQL Server License Management Guided Setup | Not Started (before the walk) | Walked, 33 tasks |
| Adobe Cloud | Not Started (before the walk) | Walked, 19 tasks |
| Microsoft 365 | Not Started (before the walk) | Walked, 28 tasks |

The other six on the list are not SAM (Agentic AI Assessment, Multi-factor Authentication, Notify Microsoft Teams pre-published apps, Upgrade management, Service Operations Workspace for ITSM, and one row named "None" for an AI Service Graph connector for Databricks).

## How a setup behaves

- The overview shows sections, each with a status, a task count and a **Start** button; the first section is expanded with a short task list and *View all tasks*.
- Opening a section shows a left list of tasks (each with a status icon) and the task on the right: description, one or more link buttons that open the real page, and **Mark as complete**, **Skip** and **Back**. A category drop-down in the header names the current section.
- The category drop-down lists the sections but selecting one did not switch section in the driver. Switching worked by **Back** to the overview and **Start** on the next section.
- Task bodies are rich text with some embedded `iframe`s (for example Users or Devices accessing Windows Server, client access records, cluster allocations); links point at product docs (`/api/now/v1/context_doc_url/...`) and SAM community blog posts.
- The accessibility tree (`locator('main').ariaSnapshot()`) reads the task text; `innerText` and CSS selectors do not see it (shadow DOM).

## Microsoft Windows Server License Management Guided Setup

Three sections, 7 + 17 + 9 = 33 tasks. Every task is a "go and do it in the workspace or classic UI", with link buttons; none of them calls a flow from the setup itself.

### 1. Prerequisites (7)

1. Create a success goal for Windows Server, System Center and Core Infrastructure Suite (CIS) deployment (button: Create a success goal). **Not done in builds; the user said to skip it.**
2. Activate the SAM publisher pack for Microsoft plugin.
3. Activate the ITOM Discovery plugin. Recommends Service Graph Connector for Microsoft SCCM or ServiceNow Discovery; other discovery sources are allowed.
4. Activate the latest Discovery and Service Mapping Patterns application (from the Store).
5. Configure discovery solutions. Buttons: Run ITOM Discovery Guided Setup, Run Service Graph connector for Microsoft SCCM Guided Setup.
6. Set up environments in the CMDB. Pick the field that tells Production, Development, Test, Failover and Disaster Recovery apart (recommended: the Environment field on the CI). Needed for Windows Server (production only), Visual Studio (non-production), SQL Server passive failover and disaster recovery. Buttons: View CMDB Environments, Create CMDB Environments.
7. Run health checks on Windows Server CMDB configurations: SAM workspace health check, Execute Scan, suite check **Windows Server CMDB**, Execute.

### 2. Software Asset Management Configurations (17)

1. Verify discovered Windows Server and System Center installations (button: Discovered inventory). CIS = Windows Server + System Center.
2. Verify normalization (button: Normalization and content). Normalized publisher, product, version and edition fields in the Discovery Model table drive reconciliation.
3. Verify and manage end-of-life installations (button: Lifecycle management); triggers EOL workflows (see the EOL family in `SAM_flows.md`).
4. Manage entitlements for Windows Server, System Center and CIS. Create from the entitlement list: New, then pick an option in *Create New Entitlement*; the dialog can import from a Microsoft License Statement (MLS) or an import template, or take manual entry. Buttons open the three entitlement lists. (Entitlement build rules are in memory `sam-entitlement-recipe`.)
5. Manage software models for the three products. A PPN-based entitlement creates its software model automatically; manual models are allowed.
6. Set up software suite inferences. Inference percentage or inference number, component products mandatory or optional, and a system property that lets component licenses be used when suite licenses run out.
7. Verify users and devices accessing Windows Server (iframe list, discovered through Discovery). RDS additive CAL usage is not discovered.
8. Verify, edit, add User CAL and Device CAL entitlements. Required only for Per Core (with CAL), Server (per instance) and Server (per server) models; additive CALs (Remote Desktop Services, External Connector) allowed.
9. Verify, edit or add client access records for the same three models.
10. Installation conditions for Windows Server: license in production only (Environment field on the CI). Applies to all Windows Server software models.
11. Installation conditions for CIS: production only.
12. Installation conditions for System Center: server OS consumes Server MLs, client OS consumes Client MLs, Microsoft 365 installs consume on client OS; use the Class or Operating System fields. Check that Endpoint Configuration Manager Client Management is a component of both System Center Datacenter and Standard suites. Three conditions are shipped by default (System Center, Endpoint Configuration Manager Client Management, Microsoft 365).
13. Installation conditions for Visual Studio: development and test environments only.
14. Visual Studio Community edition: create a software model and set *Restricted software* to true (enterprise organisations, 250 or more PCs or $1M revenue, may not use it; it has no entitlements).
15. Disaster recovery installation conditions (button: Launch MS Windows Server Disaster Recovery Models Setup). DR deployments are excluded from license calculation; *License under management* is set to false on the models.
16. Cluster preferences or allocations, if required. Preferred licensing assignments (since Zurich) or direct allocations on entitlements; use one or the other per hypervisor cluster.
17. License consumption rules, if required (button: Create a consumption rule); also the route to SPLA support.

### 3. Verify Software Asset Management Configurations (9)

1. Run Health check, suite check **Windows Server Config**.
2. Add Windows Server to the Published products list (button: Published products).
3. Run reconciliation from the Software asset overview with Publishers set to Microsoft (same button as `scripts/ui/sam-run-reconciliation-ui.mjs`).
4. Review installs requiring action, unlicensed installs and ignored installs (iframe).
5. Review license utilization: node map per install (buttons: Windows Server and System Center license utilization).
6. Review device license consumption (button: Microsoft Server license report).
7. Check the license position report (iframe).
8. View and act on optimizations (button: Microsoft cost optimization report).
9. Create a success goal for maintenance (button: Create Success Goal). Skipped in builds like task 1 of Prerequisites.

## Sam Guided Setup (generic onboarding)

Playbook `sam_guided_setup`. Route `/now/adoptionservices/setup/db34bbb57f341210b25d94883d866543`. Multi-configuration: opening it from the list goes to `create-execution/<id>`, which asks for a **Configuration name** (required) and Description; **Next** creates the execution (the page then shows the name and description as its title). Each run is a separate configuration, so it can be repeated per product. On the target instance the configuration `itam-demo-data walkthrough` (description `source:itam-demo-data;build:sam-gs-walk-2026.10.29 ...`) was created for this walk and left in place.

The overview has four categories, run in order; later ones show **Locked** until the earlier ones finish. Locked categories have a Preview button, which did nothing from the driver:

| Category | Tasks | Notes |
|---|---|---|
| Software Success | 2 | *Create success goal* (opens the New SAM Success Goal form) and *Create Value builder task* (opens the New SAM Value Builder form), each with Mark as complete or Skip. Skipping task 1 unlocks task 2 |
| Configuration | 0 | No tasks for this configuration; the page moved past it |
| Entitlement | 0 | Same |
| Reconciliation | 2 | *Run health check\** (Run Health Check opens the Health Check tab in the Success Portal: Execute Scan, pick the product, Execute, View Results) and *Run reconciliation* (opens License Usage: Run Reconciliation, pick the publisher). The second task appears only after the first is completed or skipped |

Why Configuration and Entitlement had 0 tasks: not determined. The setup carries no product choice on its first screen, so the tasks are probably added by the other product-specific setups. `UNVERIFIED`.

After skipping the success goal, the Value builder task and the health check, the configuration stood on *Run reconciliation* (status In Progress). It was not completed. Skipped tasks show status **Skipped** and a **Next** button in place of Mark as complete and Skip, and the page advances to the next category by itself.

## Microsoft SQL Server License Management Guided Setup

Route `/now/adoptionservices/setup/00f27adb077421102723e7430ad3000f`. Opening it from the list first shows a **pre-checklist** page (`/now/adoptionservices/checklist/<id>`, opens in a new tab) listing required plugins (Software Asset Management Professional for Microsoft `com.snc.samp.microsoft`, Discovery `com.snc.discovery`) and Store apps (Discovery and Service Mapping Patterns, ITAM Health Check), with **Get started**; Get started opens the setup (it creates the execution, see "Side effects"). 3 sections, 8 + 16 + 9 = 33 tasks. Same shape as Windows Server; differences:

- Prerequisites (8): adds *Activate the Service Graph Connector for SCCM plugin*; otherwise success goal, publisher pack, ITOM Discovery, Discovery patterns, configure discovery solutions, CMDB environments, health check (Microsoft SQL Server CMDB).
- SAM Configurations (16): verify discovered installs, normalization, end-of-life, entitlements, software models; then **Server + CAL** work: CAL entitlements, users and devices accessing SQL Server, client access records; installation conditions for SQL Server (production only) and Visual Studio; Visual Studio Community edition; **passive failover installation conditions** (button: Launch Microsoft SQL Server Passive Failover Models setup); **SQL Server Developer edition** (button: Launch MS SQL Server Developer Edition Setup; production installs of Developer edition get a removal candidate); cluster preferences or allocations (Per Core; buttons Cluster license assignments, Device allocations); license consumption rules (SPLA); **Enterprise edition under Server + CAL** (from the Australia release the Per Core model is also offered; buttons for both entitlement lists).
- Verify (9): health check, published products, reconciliation, installs requiring action, license utilization (SQL Server node map), device license consumption, position report, optimizations, success goal (maintenance).
- Task text filled in on the re-read: the success goal tracks onboarding of SQL Server on SAM Pro; the SCCM connector is recommended for **client machines only**, not on-premise clusters or cloud (it lacks infrastructure attributes needed for compliance); the SQL Server health check uses suite check **SQL Server CMDB** (the Verify section uses a separate config check); normalization compares discovered publisher, product, version and edition to the repository and writes the normalized fields in the Discovery Model table; the end-of-life task triggers EOL workflows (same as Windows Server).

## Adobe Cloud guided setup

Route `/now/adoptionservices/setup/328198eb7b17121021329b47248cb67a`. A SaaS integration setup, not discovery-based. No pre-checklist page appeared. 3 sections, 5 + 6 + 8 = 19 tasks; several are marked Optional.

- Prerequisites (5): install Software Asset Management Professional for Adobe (`com.sn_samp_adobe`); install Software Asset Management - SaaS License Management (`sn_sam_saas_int`); verify content updates (Central data service download status); success goal (optional); **set up OAuth Server-to-Server credentials on the Adobe Cloud services portal** (done outside ServiceNow; button Mark Complete).
- SAM configurations (6): **Adobe Cloud integration profile** (Direct Integration Profile; one profile per tenant); user resolution rules (optional; match the Adobe user to `sys_user`, skip non-human accounts); reclamation rules (optional; base rules are created with the profile, thresholds 15/30/90/180 days); **pull subscription data** (scheduled job *SAM - Import Adobe User Subscriptions*; admin can run it on demand); software models (generated from subscriptions; checks for models without DMAP and unidentified identifiers); entitlements (PPN-based entitlements are reused, so no duplicates; check entitlements without PPN).
- Verification (8): complete pull of subscriptions; health check (SaaS and General, optional); software usage pulled from discovery sources such as SCCM (optional); success goal (optional); reconciliation (also runs weekly); license position report filtered to publisher Adobe Systems (optional); unlicensed subscriptions; optimization recommendations on Software asset analytics, publisher Adobe.

## Microsoft 365 guided setup

Route `/now/adoptionservices/setup/fced62317f77021003b894c6dc866551`. Also a SaaS integration, built around Microsoft Entra ID. No pre-checklist page appeared. 3 sections, 6 + 13 + 9 = 28 tasks. Required tasks carry an asterisk in the title.

- Prerequisites (6): install the Microsoft publisher pack, the ITAM Health Check application and the SaaS License Management plugin; install the Microsoft Entra ID Spoke; pull in the latest content (Content scheduled jobs); success goal.
- SAM Configurations (13): register an application on Microsoft Entra ID; configure Power BI service-principal access for usage; prevent anonymous user information in the M365 Admin Center (Microsoft hides subscriber names by default; Mark Complete); **set up a Microsoft 365 integration profile** (Direct Integration Profile, one per tenant); Government plan data; semi-automated import of Visio, Project and Copilot usage from admin-center activity reports (no API); user resolution rules; reclamation rules (30/90/180 days); **run the scheduled jobs on demand in order, each to completion** (Microsoft 365 Scheduled Jobs); software models and entitlements (auto-generated from subscriptions; Mark Complete); special entitlements for **Add On and From SA**, **Step Up**, and **License Reservations** (each Mark Complete; an add-on license must be tied to a perpetual legacy license with active Software Assurance).
- Verify (9): complete pull of subscriptions; health scan (Microsoft 365, SaaS and General); software usage pulled; success goal; add to published products; reconciliation with Publishers set to Microsoft only; license position report; act on unlicensed subscriptions; act on optimizations.

Several M365 and Adobe tasks have no link, only **Mark Complete**; the work is done outside ServiceNow or in the integration profile.

## Side effects of reading

- On 2026-10-29 a Sam Guided Setup configuration `itam-demo-data walkthrough` was created, and on it three tasks were **skipped** (Create success goal, Create Value builder task, Run health check) so the following tasks could be read. Nothing was marked complete and no success goal, value builder, scan or reconciliation was created or run. The configuration stands on *Run reconciliation* (In Progress) and can be left or exited; deleting it was not attempted.

- Opening the task view of Prerequisites showed every task as **In Progress**. This setup was already In Progress on the list before the walk, so which of these states were set by the first open is `UNVERIFIED`. No Mark as complete or Skip was clicked.
- SQL Server, Adobe Cloud and Microsoft 365 were Not Started before the walk (2026-10-29). Their sections were opened, so their executions now exist and their tasks read In Progress; their list status was not re-read afterwards. For SQL Server, Get started on the pre-checklist was clicked. Nothing was marked complete or skipped. A task body read before it finished loading shows "Your activity is running. Please wait for it to progress."; the SQL Server tasks that did this were re-read with a wait and are now covered below.
- Opening the Windows Server setup from the list navigated straight to `/now/adoptionservices/setup/<id>`; no create-execution record was seen for it. For Sam Guided Setup the create-execution page appears first and Next would write.

## What this means for demo data

- A SAM demo that should look "set up" needs, in order: environment on CIs, normalized installs, entitlements and software models for the product, installation conditions, then a reconciliation. The setup does not create any of them itself; it points at pages. The repo builds those through the real UI (see `sam-entitlement-recipe`, `scripts/ui/sam-*.mjs`), so there is nothing here to seed.
- Setup completion state (Mark as complete) is user-driven and has no scripted equivalent here; do not set it by REST.

## Not covered

- The Reconciliation tasks of Sam Guided Setup beyond reading them (not completed), and what makes its Configuration and Entitlement categories hold tasks.
- The Windows Server playbook definition in `sys_pd_process_definition` and decoding the activity inputs from the tables.
- What Skip and Mark as complete write.
- Full text of SQL Server, Adobe Cloud and Microsoft 365 task bodies was captured only as the first 450 characters per task plus the link button names.
- What Mark as complete and Skip write, and where status is stored.
- Whether the same text applies on rlwap2.

## Windows Server setup: tasks completed in the UI (2026-10-29)

Driver `scripts/ui/sam-guided-setup-ui.mjs` (open the setup, press the section's Start/Resume button, click the task in the left list, press **Mark as complete**). Only tasks whose work is really in place on the target instance were completed; the rest were left In Progress / Not Started on purpose (the instance has no Discovery, no success goal, no installation conditions).

| Section | Completed | Why it is true |
|---|---|---|
| Prerequisites | Activate the SAM publisher pack for Microsoft plugin; Set up environments in the CMDB | `com.snc.samp.microsoft` is active; the 16 seeded server CIs carry Environment = Production (script 41) |
| SAM Configurations | Verify discovered Windows Server installs; Verify normalization; Verify and manage end-of-life installs; Manage entitlements; Manage software models; Add cluster preferences or allocations | Installs and models exist and normalized (scripts 41-42); EOL request walked to completed (stage ladders section 3); licenses built through the form (script 57); Datacenter allocations 32 + 32 on ESX01/ESX02 |
| Verify | Run reconciliation | Reconciliation RR0001020 |

Not done (and why): create a success goal (not created), activate ITOM Discovery / Discovery patterns / configure discovery (plugin inactive), run health checks, installation conditions (none created), User/Device CAL and client access records (no CAL data), Published products (read-only list, how rows arrive unknown), and the rest of Verify. Behaviour learned: the section button changes from Start to Resume once opened, so address it by position among Start/Resume/Continue buttons; task rows are `option` elements and each task's button is named "<task title> Mark as complete"; completed tasks show `status completed` on the overview list. The SQL Server, Adobe Cloud, Microsoft 365 and generic Sam Guided Setup were not completed (no matching demo data).
