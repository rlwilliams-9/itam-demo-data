# Now Assist (ServiceNow Otto) for Software Asset Management

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_now_assist_sam 10.4.0, sn_sam_workspace 11.0.18, sn_samp 1.0.0, sn_itam_samp 4.1.7, sn_aia 8.3.4, sn_itam_aia 4.7.0, now_assist_core 29.5.11, sn_ai_sam_advanced 2.4.3, sn_ai_sam_prime 2.4.2 | Verified: 2026-10-28 (rlwap4; read-only)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

## How to read this

- Sources: the public Australia SAM docs (named in each section) and read-only queries on rlwap4 (`sn_aia_*`, `sn_nowassist_skill_config*`, `sys_one_extend_capability`, `sys_now_assist_deployment`, `sys_scope`), plus the Software Asset Workspace in a signed-in browser. Tool scripts quoted in substance, not copied.
- Nothing was run: no skill was triggered ("Summarize" etc. not clicked) and no agentic workflow was started. Whether each one answers well on rlwap4's data is `UNVERIFIED` unless stated.
- Docs rename the product "ServiceNow Otto for SAM"; older text says "Now Assist for SAM". Same thing (scope `sn_now_assist_sam`).
- Companion docs: `reference/flows/HAM_AI_agents.md` (how agents, use cases, triggers and the Otto panel work, and the panel preflight), `reference/flows/SAM_flows.md`, `reference/instance-notes/rlwap4_sam_ui_tour.md` (which screen hosts each AI button).

## 1. What exists, by type

Two kinds of AI asset: **generative AI skills** (single prompt, run from a button or automatically) and **agentic workflows** (use case + team + agents + tools, run from the Otto panel or a trigger). Plus AI-guided configuration and AI features in other products that touch SAM.

### 1.1 Generative AI skills (8 installed on rlwap4)

Config in `sn_nowassist_skill_config` (state 1), capability in `sys_one_extend_capability`, switch and roles in `sn_nowassist_skill_config_status`. On rlwap4 all 8 capabilities are `active=true` and all 8 status rows are `active=true`, `in_product_active=true`, `in_mobile_active=false`. The config records themselves show `active=false`; this is the template flag, not the switch (see "Where the switch is"). Role gate in the status row:

| Skill | Role gate on rlwap4 | Trigger | Where it appears | Reads (doc: now-assist-sam-skills-inputs) |
|---|---|---|---|---|
| Publisher compliance summarization | `sam_user` | User: **Summarize** on Publisher details | Workspace > License usage > publisher | Reconciliation results; `sam_sw_product_lifecycle_report`; dashboards (Discovered inventory, Normalization and content, Health check) |
| Product compliance summarization | `sam_user` | User: **Summarize** on a product (also fires Recommended actions) | Publisher details > product | Same as above plus Optimization and Savings dashboard; SAP tables (`samp_sap_document_type`, `samp_sap_digital_access_usage`, `samp_sap_sw_client_access`, `samp_sap_system_user`); `samp_sw_subscription`; `samp_purchased_subscription_details`; `cmdb_sam_sw_install` |
| Recommended actions | `sam_user` | User: Get recommendations icon on the Recommended actions sidebar, or Summarize on a product | Publisher details sidebar | Configuration: `scan_finding` (health check), `samp_install_unlicensed_reason`, discovery models (normalization rate), `samp_normalization_suggestion`. Maintenance: `samp_remediation_option`, `sam_sw_product_lifecycle_report` (end of life, missing EOL dates), `alm_license` (expiring). Optimization: `samp_sw_reclamation_candidate`; Microsoft: `samp_sw_subscription`, `samp_purchased_subscription_details`, `samp_ms_optimization_report`; Adobe: `samp_sw_subscription`; Red Hat: `samp_license_optimization_summary`; SAP: `samp_sap_system_user`, `samp_license_metric_result`, candidates |
| SaaS user resolution | `sam_integrator` | Auto, when the skill is activated and subscription data arrives | License operations > SaaS license management > User resolution rules (rule Source = AI) | `sys_user` string and email fields |
| Error log summarization | none set | User: **Troubleshoot** on a failed SaaS integration profile | License operations > User subscription > Direct integration profiles | `sys_outbound_http_log`, `sys_flow_context`, `sys_hub_action_type_definition`, `samp_sw_subscription_profile`, step execution reports |
| Error resolution recommendation | none set | Auto, after the error summary | Same | Error summary + web search results |
| Software normalization | none set | Entitlement import (standard Excel) when Publisher/Product do not match the content library | Entitlement import error review | Raw Publisher and Product strings from the Excel file |
| Product match reviewer | none set | After Software normalization if it finds no match | Same | AI Search results over the content library |

Doc notes: the first three are "available by default in Australia; no extra plugin"; model defaults from Australia Patch 4 (Publisher summary: Google Gemini; Product summary, Recommended actions, Error skills: AWS Claude; SaaS user resolution and Contract extraction: Azure OpenAI). Summaries are not stored: closing or reloading the page loses them. Health-check detail in product summaries covers only Windows Server, SQL Server and Oracle Database. With reconciliation grouping on, summaries exist only for parent products. When `com.snc.samp.manage.published.products` is true the Summarize button is unavailable for the "all products" results (property is `false` on rlwap4).

**Documented skills NOT present on rlwap4 (no config row found):**

| Skill | Doc | Needs | Status on rlwap4 |
|---|---|---|---|
| Contract entitlement data extraction | extract-entitlements-from-contracts-now-assist-sam | Button **Import contract document** on a software contract (`ast_contract`, contract model a software license); upload PDF/JPG/PNG up to 4 MB, 25 pages PDF; Document Intelligence; role `sam_user` (creating contracts needs `sam_admin`) | No `sn_nowassist_skill_config` named for it in `sn_now_assist_sam` (8 configs only). Home tile "Contract analysis: 0 entitlements created" still shows. `UNVERIFIED` whether the button is present; doc says Australia Patch 1 / app 7.0.0 and rlwap4 has 10.4.0, so it may live under a different capability or scope |
| Resolve entitlement import errors | resolve-entitlement-import-error | Same as "Software normalization" + "Product match reviewer" (they are its two skills) | Present as those two |
| Spend transaction software classification and normalization | spend-detection-ai-enhancements, classify-normalize-software-spend-transactions | Store app Software Asset Management - Spend Detection (`com.sn_sam_spend`), table `sam_spend_transaction`, scheduled job "SAM - Label Spend Transactions" | **Not installed**: `sam_spend_transaction` does not exist on rlwap4 (count query errored) and no scope matched. The "Software spend" tile on the home page is from license metric results, not Spend Detection |
| Manage contract repository agentic workflow (metadata and obligation extraction) | configure-manage-contract-repository-agentic-workflow | Plugin ServiceNow Otto for Contract Management Pro (`sn_cm_gen_ai`), role `sn_cm_gen_ai.ai_contract_admin`; button "Initiate contract extraction" on contract | **Not installed** (no scope matched `sn_cm_gen_ai`) |
| ML normalization of discovery models | ml-learning-sam | Plugin Software Asset Management - Machine Learning Normalization (`com.sn_sam_ml_normalization`), property `com.snc.samp.enable.ml_normalization`, job "SAM-Normalize discovery models using machine learning" | **Not installed** (no scope; property not found). Not a Now Assist skill: opt-in ML for version, full version, edition |

Where the switch is: docs (configure-now-assist-sam) say that from Zurich Patch 4 SAM skills are active by default and that a deactivated skill is reactivated in All > AI Admin Hub > Skills > Technology > SAM > Activate skill (General details, Display toggle, role, Review and activate). The Display toggle maps to `sn_nowassist_skill_config_status.in_product_active`; roles to `in_product_roles` (`sam_user` etc.). Active in the status table on rlwap4 is therefore the effective state. The skill needs an LLM provider (Now LLM, Azure OpenAI, Google Gemini or Anthropic Claude on AWS) allowed in AI Control Tower and chosen in AI Admin Hub; which provider rlwap4 has selected was not read (`UNVERIFIED`).

### 1.2 Agentic workflows (3 use cases, 4 agents in `sn_now_assist_sam` + 1 shared)

All three use cases: scope `sn_now_assist_sam`, `execution_mode` copilot, strategy ReActive Planner, `sys_policy` read (protected: copy to customise), each has a **use case config override with `active=true`** (created 2025-10-09, admin). Doc quirk: "Help manage software request" in docs; the record is named **Help manage software requests**.

| Use case | Team (agents) | Starts from | Trigger | Roles |
|---|---|---|---|---|
| Help manage software requests (`4a132c7b9f331210bcfb60bbca0a1c50`) | Software entitlement allocation AI agent; Microsoft license assignment AI agent; Purchase order creation AI agent (the shared `sn_itam_aia` agent, run with `software_model=true`) | Otto panel on an approved software RITM, or trigger | "Help manage software requests trigger" on `sc_req_item`, **inactive**, runs as `assigned_to`, strategy `once`, objective "Help me resolve ${number}" | Fulfiller needs `procurement_user` (the tool enforces it) plus `now_assist_panel_user`; `itil` too if Otto for ITSM is installed |
| Create software reclamation rule Agentic workflow (`30b91ea4ed4da210f8777554554d240f`) | Software reclamation rule creation AI agent | Otto panel, started from Activity center "Reclamation rules > suggestions", a product's Removal candidates tab "Create reclamation rule", or Administration > Reclamation Rules > Create reclamation rule | None | `sam_admin` |
| Evaluate software removal candidate Agentic workflow (`d74fe79aff4da210ecaeffffffffffd8`) | Software removal candidate evaluation AI agent | Otto panel, started from License usage > Removal candidates (or Publisher details > Removal candidates, or a product's software model results) > **Evaluate removal candidates** | None | `sam_user`/`sam_admin` (UNVERIFIED which; doc says Otto panel access) |

The docs say to activate the workflow, all its agents and (to run automatically) the trigger, and that the Create-rule agent is "on by default". On rlwap4 the use cases and agents exist; no `active`/state field is exposed by `sn_aia_usecase` or `sn_aia_agent` over the Table API (`sn_aia_version` returned 403), so "activated" is `UNVERIFIED` apart from the override rows. Seven use cases in total are visible on rlwap4 (HAM, EAM, SAM); `HAM_AI_agents.md` lists them.

**No run has ever happened for any SAM use case:** `sn_aia_execution_plan` filtered to the three SAM use cases returns 0 (16 plans exist overall, all HAM).

#### Agents and tools (`sn_aia_agent_tool_m2m`, all active)

| Agent | Tools (type) | What each does (from the tool script or description) |
|---|---|---|
| Software entitlement allocation | License allocation (script); Get devices for a user topic (topic) | Validates the RITM then allocates rights. See "Data it needs" below. Returns `isAssignmentRequest` for Microsoft 365 items so the use case hands to the Microsoft agent; asks the user to pick a device when several |
| Microsoft license assignment | Microsoft License Assignment (script); AssignLicenseToUser (script); ReviewExistingEntraIDGroups (script) | Checks M365 admin center licence availability, group licences first (asks which Entra ID group when several), then individual, else reserves an existing entitlement through a reservation order and a catalog task, else a catalog task to create the entitlement |
| Purchase order creation (shared, scope `sn_itam_aia`) | See `HAM_AI_agents.md`; with `software_model` set it also asks for a metric group and license metric | Creates a PO line for the software model; asks sequentially for stockroom, vendor, metric group, license metric when more than one |
| Software reclamation rule creation | Get products for reclamation rule (topic); Get reclamation rule suggestions (script, `SAMReclamationRuleSuggestionAgentUtil.getReclamationRuleSuggestionsForProduct`: has_process, utilization_percent, spend_value, spend_percentile); Create reclamation rule (script); Update existing reclamation rules with VIP condition (script) | Lists products that need a rule, fetches the suggestion, shows the proposed rule name and assignment group, creates the rule on the user's confirmation only if none exists. Ends without action when there is no product, no suggestion, a rule already exists, or the user declines |
| Software removal candidate evaluation | Get products for removal candidate (topic); Find removal candidates analysis (script, `SAMAutoReclaimAgentUtil.getReclaimEntityAnalysisData`); Find activity job status of the product (script); Reclaim removal candidates (script) | Checks the product's job status and usage within a period, counts eligible candidates (notification enabled, excluding VIP users), reports findings, reclaims on confirmation. Candidates in state **Ready** can be reclaimed; the candidate's Activity tab gets work notes |

## 2. Data it needs for a non-empty answer

Derived from the tool scripts (Help manage software requests, Create reclamation rule, Evaluate removal candidate) and the skill-input doc. Current state is from rlwap4 (2026-10-28 counts and workspace screens).

### 2.1 Help manage software requests (allocation path)

The "License allocation" tool, step by step:
1. `com.snc.procurement` must be active (`UNVERIFIED` on rlwap4; an `sc_req_item` list and 13 requests exist).
2. RITM found by number; **`assigned_to` equals the running user** ("not yet assigned to you" otherwise); user holds `procurement_user`; `request.approval` = approved; **`cat_item.model` class is `cmdb_software_product_model`** (the catalog item must point to a software model); not already `sourced`; **quantity 1 only** (more returns an error).
3. Availability: sums `allocations_available` on `alm_license` for that model, `install_status` 1 (In use), `product_type` not maintenance/software_assurance/add_on/from_sa, and **`license_metric.entitlement_type` user or workstation**. User-based rights allocate to the requester; device-based rights need a device.
4. Device path: if only device rights exist it takes the device from the catalog variable `device_name`, or the requester's single `cmdb_ci_computer` with `assigned_to` = requester, `install_status` 1 and `operational_status` 1; several devices makes it ask; none ends with "no devices associated".
5. If nothing is available: "Insufficient licenses available", use case moves to the purchase order flow (needs a stockroom, a vendor, a metric group; same `procurement_user` and service-location rules as HAM sourcing).
6. M365 items: needs the SaaS License Management app, an active Microsoft 365 integration (credentials; avoided in this repo) and the item flagged as an assignment request.

State on rlwap4: the SAM licenses built by scripts 32 and 45 use metric "Per Device", whose `entitlement_type` was not read (`UNVERIFIED` that it is `workstation`). There is no software catalog item or software RITM seeded yet (not checked in detail). The trigger is inactive; the HAM experience (trigger fired but produced no plan; panel needs the exact workflow description) suggests starting from the Otto panel or AI Agent Studio test (`HAM_AI_agents.md`).

Result written by the platform: licence allocations (`alm_entitlement_user` or `_asset` rows via `AllocateLicenseAgentUtil.autoAllocateRights`), update of the request and its task; counted on the home page "AI activity log" tile (link "Licenses allocated" opens procurement request items).

### 2.2 Create software reclamation rule

Needs a product that has usage and spend data but no reclamation rule: `samp_sw_usage`, `samp_license_metric_result` / `samp_product_result` (spend, utilisation), and **no `samp_sw_reclamation_rule` covering the product**. Suggestions come from the platform (Activity center tile "Reclamation rules: N suggestions"; the suggestion job "SAM - Generate Reclamation Rule Suggestions" is daily). Runs as `sam_admin`. Beth Anglin holds `sam_admin` (and `now_assist_panel_user`).

State on rlwap4: `samp_sw_usage` 86, `samp_license_metric_result` 69, `samp_product_result` 59, `samp_sw_reclamation_rule` 1 (covers Acrobat, Photoshop, Visio, Project). The workspace home reads **"Reclamation rules: 0 rules created, 2 suggestions"** (it read 3 suggestions earlier in the same session, so the number moves as the suggestion job and rules change). So the workflow has candidates to offer (Office is the likely product with no rule; `UNVERIFIED`). To get the "no product available" ending instead, cover every suggested product with a rule.

### 2.3 Evaluate software removal candidate

Needs removal candidates (`samp_sw_reclamation_candidate`) for a product with a rule, usage data in the period, notification enabled, and users who are not VIPs; candidates must be **Ready** (state 11) to be reclaimed; the agent also checks the product's activity-job status. State on rlwap4: 21 candidates, of which RCC0000003-8 and platform-created ones are Ready (workspace alert "6 removal candidates identified", tile "Removal candidates: 0 removals initiated, 4 suggestions"). RCC0000001 (Closed Canceled) and RCC0000002 (Awaiting Revocation) are past Ready. Reclaiming through the agent should drive the same state ladder as `SAM_stage_ladders.md` (UNVERIFIED that the agent's "Reclaim removal candidates" tool takes the same route as the Reclaim button).

### 2.4 Summaries and recommended actions

Need a reconciliation result with product results for the publisher (Publisher details lists Product Results, Software Model Results, Removal candidates, Entitlements, Remediation options, Product install analysis). On rlwap4: reconciliation RR0001015 completed 2026-10-28 09:35; Microsoft shows 50% compliant (Office, Windows Server not compliant; Project, Visio compliant), Adobe Systems 50% (1/2); remediation options 142; install unlicensed reasons 97; `samp_install_consumption_nodes` 287; lifecycle reports 5; health check data present (`scan_finding` 77,176; "92 issues found", health check passed 93.94%). So publisher and product summaries and recommended actions have inputs. Gaps that make parts of a summary empty: no subscriptions (`samp_sw_subscription` 0, `samp_purchased_subscription_details` 0), no Microsoft optimization report rows (`samp_ms_optimization_report` 0), no Red Hat optimization (0), no SAP data (0), no normalization suggestions (`samp_normalization_suggestion` 0). Product summaries mention health check only for Windows Server, SQL Server, Oracle; Windows Server exists on rlwap4 (script 41-44), SQL Server and Oracle do not.

### 2.5 Other skills

| Skill | Needs | State |
|---|---|---|
| SaaS user resolution | Subscription data from a SaaS integration (credentials), role `sam_integrator` | Not reachable: `samp_sw_subscription` 0, `samp_sw_subscription_profile` 0, `samp_user_resolution_rule` 0. Home tile shows "SaaS user resolution: Review needed" text, unrelated to any rule (UNVERIFIED) |
| Error log and error resolution | A failed direct integration profile and its HTTP log | No profiles |
| Software normalization / Product match reviewer | A failed entitlement import row with unmatched publisher or product text, from the Excel import path | `samp_entitlement_import` 0, `samp_bulk_import` 0; needs AI Search activated |
| Contract extraction | A software contract and a document upload | `ast_contract` 119 rows; skill not found (above) |

## 3. Plugins, roles, switches and prerequisites

| Item | Needed by | rlwap4 |
|---|---|---|
| `sn_now_assist_sam` (Otto for SAM) with dependencies `com.snc.samp`, `sn_sam_workspace`, Now Assist for Platform (`sn_genai_platform`), `sn_aia`, `sn_itam_aia` | everything | Present: 10.4.0, 11.0.18, `sn_aia` 8.3.4, `sn_itam_aia` 4.7.0, `now_assist_core` 29.5.11. `sn_genai_platform` scope not found by name (UNVERIFIED; core is `now_assist_core`) |
| `sn_ai_sam_advanced` 2.4.3 and `sn_ai_sam_prime` 2.4.2 ("Software Asset Management AI Advanced / Prime") | Appear to be the AI tier packs (docs: Foundation / Advanced / Prime). Contents not read | Present |
| `com.snc.procurement` | Help manage software requests | UNVERIFIED |
| SaaS License Management `sn_sam_saas_int` 17.6.0 + M365 integration | Microsoft agent, SaaS skills | App present, no integration configured |
| Otto panel deployment "ServiceNow Otto panel - Platform (default)" | Starting any agentic workflow | `active=true` (since 2026-10-27, see `HAM_AI_agents.md`). Other active deployments: Developer panel, AIA Assistant, UI Builder, AI Agent Background, AI Agent A2A. Voice and Virtual Agent deployments inactive |
| AI Search activated (All > AI Search > AI Search Status > Request AI Search; up to 24 h) | Agents that search records, Product match reviewer, AI-guided configuration | UNVERIFIED |
| LLM provider allowed (AI Control Tower) and chosen (AI Admin Hub) | all skills and agents | Runs worked for HAM on 2026-10-27, so a provider is active |
| Roles | `sam_user` (summaries, recommended actions, contract extraction); `sam_integrator` (SaaS skills); `sam_admin` (reclamation-rule workflow, content service setup); `procurement_user` (request workflow); `now_assist_panel_user` (open the panel; contained in `sam_user`). Docs: `sam_user` contains `sn_nowassist_admin.user` for read-only AI Admin Hub | Beth Anglin: `sam_admin`, `sam_user` (inherited), `now_assist_panel_user`, plus HAM roles incl. `procurement_user`. `SAM PA Jobs Scheduler`: `sam_admin`. `admin` has no SAM role (see `rlwap4_roles.md`) |
| Property `com.snc.samp.manage.published.products` | Summarize button on "all products" results | `false` |
| Domain separation | Supported; no work needed | n/a |

## 4. AI-guided configuration (admin, not demo data)

Docs configure-sam-using-ai, configure-sam-team-using-ai, configure-content-service-otto: in the Configuration Console (Admin > Admin Home > Manage your products > Software Asset Management > Configure) the **Configure with AI** button opens the Otto panel with a guided flow for three items marked "Otto automation available": Content service setup (opt in, choose shared data types; roles `sam_admin` + `sn_ia_config.ia_user`), Groups, Users (assign users to groups/roles, create groups, org chart, import users by file or LDAP; role `admin`). Needs the Otto panel on, AI Search active, `sn_now_assist_sam`. `UNVERIFIED` on rlwap4 (not opened; the Content Service data on rlwap4 is already downloaded by scheduled jobs, so the opt-in has effectively happened). `sn_ia_now_assist` ("ServiceNow Otto for Setup Core" 4.0.10) is installed and is likely the backing scope.

Other mentions: Now Mobile app for SAM (assigned hardware and software, not AI; doc now-moile-app-for-sam); Virtual Agent for software requests (separate from these agents); the workspace Activity center shows an "AI activity log" card summarising agent outcomes (see tour doc).

## 5. Where the AI surfaces appear in the workspace

| Place | AI element | Kind |
|---|---|---|
| Software asset overview > Activity center | AI activity log: Reclamation rules (rules created / suggestions), Removal candidates (removals initiated / suggestions), SaaS user resolution, Software request ("Moved to AI specialist"), Contract analysis (entitlements created), Entitlement creation ("Moved to AI specialist") | Counters from the agents and skills |
| License usage > publisher > Publisher details | **Summarize** (publisher), **Summarize** per product, Recommended actions sidebar | Skills |
| License usage > Removal candidates, Publisher details > Removal candidates | **Evaluate removal candidates** / **Create reclamation rule** | Workflows (open the Otto panel) |
| License operations > Administration > Reclamation Rules | **Create reclamation rule** | Workflow |
| License operations > Contracts > Software contracts | **Import contract document** | Skill (not found on rlwap4) |
| License operations > User subscription > Direct integration profiles | **Troubleshoot** | Error skills |
| License operations > SaaS license management > User resolution rules | Rules with Source = AI | SaaS user resolution skill |
| Header sparkle icon | Otto panel (shows earlier conversations; on 2026-10-28 it listed a hardware repair chat) | Entry for workflows |

## 6. What to know before building demo data

1. **Nothing here needs its own data**; the agents act on records the normal flow creates (see "Real flow only" in CLAUDE.md). The demo needs the underlying SAM state: installs, models, entitlements, usage, reclamation rule and candidates, a reconciliation result. Most of that already exists (manifest `manifests/software-asset-management.md`).
2. **A software request seed is the missing piece for the request workflow:** a software catalog item whose `model` is a `cmdb_software_product_model`, a requester with one In use / Operational computer assigned, an approved request of quantity 1, assigned to a user holding `procurement_user` (Beth), and unused rights on a licence for the same model with a user or workstation metric. Start it from the Otto panel (workflow description phrase) or AI Agent Studio > Testing, as HAM did; the trigger is off and did not produce plans for HAM.
3. **Quantity 1 only** for the allocation tool; change in the request breaks the demo.
4. **Reclamation workflows work today** on the existing rule, usage and candidates; keep a product with no rule to show "Create reclamation rule", keep Ready candidates to show "Evaluate". Counters on the home page change as these run.
5. **Skills are on but unproven here.** The first Summarize click on rlwap4 will be the first SAM generative AI call; it records usage (`sys_one_extend_usage` already has 20 rows overall from HAM runs) but stores no summary. Recommended-actions content depends on remediation options, unlicensed reasons, health check findings and lifecycle reports, which exist.
6. **Cannot be shown without credentials or add-ons:** SaaS user resolution, error skills, M365 assignment, Spend Detection skills, Contract Management Pro extraction, ML normalization.

## Open questions

- Which skill/agent config rows does a user actually see in AI Admin Hub (all show active in the status table; the config rows show `active=false`)? Confirm in the UI.
- Does a Contract entitlement extraction skill exist under another scope on rlwap4, and is "Import contract document" on the software contract form?
- Is the `Per Device` license metric's `entitlement_type` `workstation` (needed by the allocation tool)?
- Is `com.snc.procurement` active, and is AI Search activated?
- Which LLM provider is selected for the SAM skills?
- What do `sn_ai_sam_advanced` and `sn_ai_sam_prime` add (entitlement tiers, extra skills)?
- Does the Otto panel router pick the SAM workflows from natural phrases (HAM needed the workflow description verbatim)?
