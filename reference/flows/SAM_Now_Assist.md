# Now Assist (ServiceNow Otto) for Software Asset Management

Instance release: Australia patch 5b (glide-australia-02-11-2026__patch5bw48-11-20-2026) | Plugin versions: sn_now_assist_sam 10.4.0, sn_ml_contract 1.0.15 (ServiceNow Otto for Contract Analysis), sn_sam_workspace 11.0.18, sn_sam_saas_int 17.6.0, sn_aia 8.3.4, sn_itam_aia 4.7.0, now_assist_core 29.5.11, sn_ai_sam_advanced 2.4.3, sn_ai_sam_prime 2.4.2 | Verified: 2026-11-30 (every skill and agentic workflow run in the signed-in workspace, results read back on the instance; build `sam-na-2026.11.30.1`, scripts 140 and 141)

## How to read this

- Every row marked **RUN** was started in the Software Asset Workspace or the Otto panel on 2026-11-30 and its result read back on the instance (records, states, journals). **NOT RUN** rows say why and give the exact trigger from the code.
- Docs rename the product "ServiceNow Otto for SAM"; older text says "Now Assist for SAM". Same thing (scope `sn_now_assist_sam`).
- Named records each run produced are in `manifests/software-asset-management.md`, section "Now Assist for SAM runs". Screenshots: `captures/sam-na-*.png` (gitignored).
- Companion docs: `reference/flows/HAM_AI_agents.md` (agents, use cases, triggers, panel preflight), `reference/flows/SAM_stage_ladders.md`, `reference/instance-notes/rlwap4_sam_ui_tour.md`.

## 1. Summary: what works, what it needs

| AI feature | Kind | Result on the target instance | Data it needs for a non-empty answer |
|---|---|---|---|
| Publisher compliance summarization | Skill, button **Summarize** on Publisher details | **RUN, works** | A reconciliation result for the publisher |
| Product compliance summarization | Skill, **Summarize** on a product in Publisher details | **RUN, works** (installs and subscription products) | Product results; lifecycle report and health check add detail |
| Recommended actions | Skill, fires with product Summarize (or **Get recommendations** in the sidebar) | **RUN, works** | Remediation options, unlicensed reasons, health check findings, lifecycle report, expiring entitlements, candidates, inactive subscriptions |
| Evaluate software removal candidate | Agentic workflow, Otto panel | **RUN, works** after a usage refresh (section 3.1) | Ready low-usage candidates, usage newer than 30 days (installs) or activity newer than 7 days (subscriptions), candidates at most 20% of installs or subscriptions |
| Create software reclamation rule | Agentic workflow, Otto panel | **RUN, works** | A product with spend and usage but no rule (platform suggestion) |
| Help manage software requests | Agentic workflow, Otto panel | **RUN, works** (device allocation path) | Approved RITM, quantity 1, assigned to the runner (`procurement_user`), catalog item model = a software model with free user or device rights |
| Contract entitlement data extraction | Skill (scope `sn_ml_contract`), button **Import contract document** on a software contract | **RUN, works**, entitlement created | Contract with model Software License; a PDF, JPG or PNG |
| Software normalization (+ Product match reviewer) | Skills on entitlement import errors | **Skill RUN, works; automatic trigger does not fire on this instance** (section 3.7) | Excel import rows whose publisher or product text does not match the content library |
| SaaS user resolution | Skill, automatic | **NOT RUN** (section 3.8) | 10% or more of a SaaS profile type's active subscriptions with no user, after that profile's Download subscriptions job |
| Error log summarization, Error resolution recommendation | Skills, **Troubleshoot** on a failed direct integration profile | **NOT RUN** (section 3.9) | A failed direct integration run with HTTP and flow logs |

Gen AI usage is logged per call in `sys_gen_ai_usage_log`. Summaries are not stored: a reload clears them (verified).

## 2. Prerequisites (verified 2026-11-30)

| Item | State on the target instance |
|---|---|
| Otto panel deployment "ServiceNow Otto panel - Platform (default)" active | Active (see `HAM_AI_agents.md`, "Enabling the panel") |
| 8 skills in `sn_now_assist_sam`, switch rows in `sn_nowassist_skill_config_status` | All 8 `active=true`, `in_product_active=true`. Role gates: Publisher/Product summarization and Recommended actions `sam_user`; SaaS user resolution `sam_integrator`; the rest none |
| Contract entitlement data extraction | Present, in scope **`sn_ml_contract`** ("ServiceNow Otto for Contract Analysis" 1.0.15), not in `sn_now_assist_sam`; status active. UI action **Import contract document** on `ast_contract`. (The 2026-10-28 version of this doc said it was missing: it was looked for in the wrong scope.) |
| 3 SAM use cases (agentic workflows) | Present and usable from the panel; the trigger "Help manage software requests trigger" is inactive and was not needed |
| `com.snc.procurement` | Active |
| AI Search (`glide.ais.enabled`) | true |
| `sn_ai_sam_advanced`, `sn_ai_sam_prime` | Both active. Both are empty tier marker apps (no metadata of their own); code checks them with `GlidePluginManager.isActive`. Having Prime changes behaviour (section 3.7) |
| People | Beth Anglin: `sam_admin`, `sam_user`, `now_assist_panel_user`, `procurement_user`, `itil`. Admin works for skills and the reclamation workflows; the software request workflow must run as the RITM's assignee with `procurement_user` |

## 3. Stage ladders, one per feature

### 3.1 Evaluate software removal candidate (RUN)

Agent: Software removal candidate evaluation AI agent. Tools: Get products for removal candidate, Find removal candidates analysis, Find activity job status of the product, Reclaim removal candidates. Code: `sn_now_assist_sam.SAMAutoReclaimAgentUtil`.

**Start:** Software asset overview > Activity center > AI activity log > Removal candidates > the **"N suggestions"** chip. The panel opens with the objective "Show me the removal candidate suggestions" (also reachable from Publisher details > Removal candidates > Evaluate removal candidates).

| Step | What happens | Rule in the code |
|---|---|---|
| 1 | Panel lists products, highest potential savings first | Products = rows of `samp_reclaim_entity_analysis` (job "SAM - Collect Reclamation Entity Data", daily 22:30, class `SamReclamationEntityDataUtil`); a product has a row only while it has a Ready low-usage candidate. Needs `sam_user` |
| 2 | User picks a product; agent analyses | Installed software: `last_usage_pulled_on` (newest `samp_sw_usage.last_used_time` for the product) must be after 30 days ago, else **"I'm unable to continue - no usage data was found for <product>"**. Subscriptions: `last_subscription_activity_on` after 7 days ago, else **"...haven't found any recent activity for your <product> subscriptions"** |
| 3 | Agent checks the share of candidates | candidates / installs (or subscriptions) must be **20% or less**, else **"The number of removal candidates for <product> represents 35% of its total installations, which is unusually high. Therefore, I am unable to proceed."** |
| 4 | Agent counts eligible candidates and asks | Eligible: state 11 Ready, justification `low_usage`, user set and not VIP, rule set and `include_no_activity` false, assignment group set, `notify_user` true, `days_before_reclamation` > 0. Prompt: "I've identified N removal candidate for <product> - with user notifications enabled, and non VIP users. Would you like to reclaim them now?" Yes/No |
| 5 | Yes: "Reclamation workflow has been initiated for N removal candidate for <product>." | Async job sets the eligible candidates to state **12 Awaiting User**, `source` = `automatic_reclamation_ai_agent`, comment "State has been updated to Awaiting User by the Software removal candidate evaluation AI agent". The candidate's **Software Reclamation Flow** starts as with the Reclaim button: comments "Starting reclamation", "Starting user group approval wait timer", "Adding user approval manually", and an approval is requested from the candidate's user. From here follow `SAM_stage_ladders.md` (reclamation ladder) |

Results 2026-11-30: Photoshop refused (usage 34 days old); Visio passed after script 140 (1 of 5 installs = 20%) and moved its one Ready candidate to Awaiting User; Acrobat refused at 35% (14 of 40).

**Trap: usage ages out.** Demo usage was fed once (script 38, 2026-10-28), so after 30 days every installed product fails step 2. Run `scripts/140-sam-now-assist-usage-refresh.server.js` shortly before a demo: it reports the in-use devices (no open candidate) as used 3 days ago through `SAMPSoftwareUsageDataSourceIntegration` and reruns the entity data job. Stale devices keep their candidates.

**Trap: the 20% rule.** A product where many installs are candidates (Acrobat, Photoshop on the target instance) is refused. Pick or build a product with at most 1 candidate per 5 installs.

**Trap: subscriptions need activity in the last 7 days**, not 30. The Okta demo products (Slack, Asana, DocuSign, Smartsheet) carry activity dates from 2026-10/11 and are refused. `Find activity job status` reads the last run of "SAM - Refresh <profile> Activity" in `sam_saas_job_log`.

**Panel quirk:** after each choice the panel briefly shows "Error - Failed to send message. Click here to try again." The message is delivered and the agent carries on; do not click retry.

### 3.2 Create software reclamation rule (RUN)

Agent: Software reclamation rule creation AI agent. Tools: Get products for reclamation rule, Get reclamation rule suggestions (`SAMReclamationRuleSuggestionAgentUtil`), Create reclamation rule, Update existing reclamation rules with VIP condition. Role `sam_admin`.

| Step | User action | Result |
|---|---|---|
| 1 | Activity center > Reclamation rules > **"N suggestions"** chip (objective "Show me the reclamation rule suggestions") | Products that need a rule, highest spend first (from `samp_reclaim_rule_suggestion`) |
| 2 | Pick a product | Analysis text (utilisation and spend, e.g. "is getting a lot of use, with utilization at 100%, but the total spend is relatively low at $3,645.00") and a proposed rule: name = product, assignment group Software, notify users Yes, create candidates Yes, based on Last Used Date, last used before One Month Ago, install condition `assigned_to.vip=false` ("based on your identified VIP users"). Buttons: Yes, the details look good / I'd like to make changes / No, end the conversation |
| 3 (optional) | **I'd like to make changes**, then type the change in plain words ("Change Create reclamation candidates to No and Last used before to Three Months Ago") | The proposal is redrawn with the changes |
| 4 | **Yes, the details look good** | Rule created (`samp_sw_reclamation_rule`, `source` = `reclamation_rule_creation_ai_agent`, work note "Reclamation rule has been created automatically by the Software reclamation rule creation AI agent for product <product>"), link in the panel |
| 5 | Panel offers: "There are N other reclamation rules that don't have the VIP exclusion condition. Would you like to update them as well?" Answer yes | Each other rule gets `install_condition` `assigned_to.vip=false` and a work note "...updated automatically ... for excluding VIP users from the reclamation process" |

Trap: with "create candidates" Yes, the next identify job makes candidates for every install of the product older than the threshold. On the target instance that would have hit the Windows Server demo servers, so the run set it to No.

### 3.3 Help manage software requests (RUN, device path)

Agents: Software entitlement allocation AI agent (tool License allocation, class `AllocateLicenseAgentUtil`), Microsoft license assignment AI agent, Purchase order creation AI agent (shared with HAM).

| Rung | User action | Result |
|---|---|---|
| 0 | A software catalog item whose `model` is a software model with free rights (script 141 makes "Microsoft Visio" on the demo Visio model, copying the stock software item's catalog, category and flow "Software Procurement Flow") | Item orderable on the Service Portal |
| 1 | Requester orders 1 on the portal (impersonate the requester), Order Now > Checkout | REQ approved automatically (rule "Catalog Request Default Approval", total $1,000 or less, no approval record); RITM stage Fulfillment; flows "Software Procurement Flow" and "Source Request" WAITING; comment "Software procurement flow -> Waiting for item to be sourced." |
| 2 | Assign the RITM to the fulfiller (Requested Items list, Assigned to cell; the field is on no form view) | `assigned_to` = Beth Anglin |
| 3 | As the fulfiller, open the RITM, open the Otto panel and send the workflow description with the number: "Analyze the software request for the given request item number RITM…. Fulfill the request by either allocating the available entitlements, if sufficient rights exist, or generating a purchase order with the necessary line items for the requested software model" | Panel: Using "Help manage software requests"; agent states the quantity and "6 device allocation type are available"; asks "Please select one of the devices associated with your request item" listing the requester's In use, Operational computers |
| 4 | Pick the device | "The requested quantity of 1 license has been fully allocated. Allocation details include 1 allocation for the device. The task has been updated successfully." Records: `alm_entitlement_asset` (device allocation on the Per Device licence), RITM `sourced` true, work note "Software assigned: Microsoft Visio - Per Device" by the fulfiller, flow moves on ("Source item task completed", "Starting configure item task", a configure `sc_task` opens), RITM stage configuration |

Rules from the code: the runner needs `procurement_user`; user rights are used first, device rights next; device must belong to the requester, `install_status` 1, `operational_status` 1; quantity above 1 is refused; if no rights remain the use case moves to the purchase order agent (not run here; the PO agent is the HAM one, see `HAM_AI_agents.md`). Microsoft 365 items go to the Microsoft license assignment agent, which needs a real M365 integration (not run).

### 3.4 Publisher and product summaries, recommended actions (RUN)

| Step | Action | Result |
|---|---|---|
| 1 | License usage > publisher card (or `/now/softwareasset/publisheroverviewresults/<latest samp_publisher_result>`) > **Summarize** | "Publisher compliance summary": Software deployment (installs, top products, normalization rate, EOL counts), License compliance (total spend, top spend products, true-up, compliance %, unlicensed subscriptions, remediation options), Optimization (over-licensed, potential savings, true-up offset), Issues (health check, installs requiring action). Took about 40 seconds |
| 2 | Pick a product in the left tree > **Summarize** | "Product compliance summary" with the same sections for that product; for a subscription product it counts subscriptions, assigned rights, unlicensed and inactive subscriptions and optimizations |
| 3 | Same click | The **Recommended actions** sidebar fills on its own: cards by area (Configuration: health check issues, installs requiring action; Maintenance: end of life, expiring entitlements, remediation options such as Purchase Rights / Remove Allocations; Optimization: removal candidates, inactive subscriptions), each with a "Go to …" link |

Accuracy notes seen: the Windows Server product summary said "2 out of 2 software models are compliant" while the product reads Not compliant (product result vs model results; see `SAM_Windows_Server_Licensing.md`). The Copilot summary said 110 optimizations while Recommended actions said 111 active removal candidates.

### 3.5 Contract entitlement data extraction (RUN)

| Step | Action | Result |
|---|---|---|
| 1 | Open a software contract (contract model Software License) in the workspace > **Import contract document** | Contract analysis record (`IMP…`), three steps: Upload files, Extract entitlements, Review entitlements |
| 2 | **+ Add file** (the record's attachment input, not the Otto panel's), Upload, publisher optional > **Next** | "Processing complete. All your file(s) have been processed successfully." plus a notification |
| 3 | **Next** | Document Intelligence screen: the document left, "Extracted data" right (Agreement type, an Entitlements table with per-column review markers). Fields missing from the document read "Missing in the document". **Submit** > Confirm and submit |
| 4 | **Next** (Review entitlements) | One `samp_entitlement_import` row per extracted line (`data_source` AI, linked to the contract analysis), status Needs review, error "Invalid/missing required fields" when the product could not be matched (product text kept in `excel_row.product_description`) |
| 5 | Open the row, set **Software model** (fills Publisher and Product) and **License type** > **Mark as reviewed**, then **Submit** on the analysis | "Successfully created software entitlement(s)." A new `alm_license` (rights, metric, cost from the document) covered by the contract; the PDF is attached to the contract |

Fixture: `scripts/ui/fixtures/ITD Software Order - Adobe Photoshop.pdf` (fictional one-line order: Adobe Photoshop 2025, Per Device, 2 at $263). Extracted correctly: product description, Per Device, 2, $263, $526, agreement type. Not mapped: software model, publisher part number, licence type.

### 3.6 Normalization of entitlement import errors

The Excel route: Create entitlement > **Import multiple entitlements from an Excel file** > Next > **Download template** (sheet "Page 1": publisher part number, publisher, product, version, edition, …, agreement type, licence type, purchased rights, unit cost, metric group, licence metric, dates, contract number) > attach the filled file > **Import**. Result: Entitlement import (`samp_bulk_import`, `EIMP…`) "Imported with errors", Errors tab lists `samp_entitlement_import` rows.

### 3.7 Software normalization: skill works, automatic trigger blocked by the Prime tier

- The skill is started by the business rule **"Resolve Ent Import Errors"** (`samp_bulk_import`, before update, when status changes to imported_with_errors or partially_completed, `processed_by_ai` false, import type standard). Its condition is: Zurich without `sn_ai_sam_ops`, **or `sn_ai_sam_advanced` active and `sn_ai_sam_prime` not active**. The target instance has both Advanced and Prime, so the rule does not fire and the import ends with "Import errors with AI suggestion 0".
- Probe (2026-11-30): calling the same method the rule calls, `SAMNormalizationSkillProcessor().resolveImportErrors(<import>, false)`, on a row with publisher "Adobe Sys. Inc" and product "Photo-shop CC" (fixture `scripts/ui/fixtures/ITD Entitlement Import - unnormalized names.xlsx`) produced `predicted_manufacturer` Adobe Systems, `predicted_product` Photoshop, `updated_by_ai` true, software model filled, the import's `import_errors_with_ai_suggestion` 1 and status completed_errors. The error form shows "AI has pre-populated recommendations for a few fields. Review the suggested values and proceed with entitlement import." with an AI badge, and an **Import** button. One gen AI call logged ("Software normalization"); Product match reviewer was not needed (it runs only when normalization finds no content match).
- With Prime the processor's other branch auto-creates entitlements (`ai_automation_type` autonomous) and the home tile reads "Entitlement creation: Moved to AI specialist"; what starts that branch on a Prime instance was not found (`UNVERIFIED`). For a demo on a Prime instance, either show the contract extraction path (3.5) or run the probe call before the demo and present the suggestion.

### 3.8 SaaS user resolution (NOT RUN)

Code `SAMPGenerateUserResolutionRule.prepareRuleCreation` (called after a profile's Download subscriptions job): if the skill is active and at least **10%** of the profile type's active subscriptions have an empty user, it starts "SAM - Generate user resolution rule : <profile type>" (log table `samp_user_resolution_rule_log`), samples UPNs, asks the LLM which `sys_user` string or email fields match, and writes a rule with Source "Now Assist" (AI badge); an inactive one shows "Review needed" on the home tile. On the target instance the only direct profile is the mocked Microsoft 365 profile (draft, no download job; the mock feed resolves every user, 0 of 956 unresolved) and one Manual rule exists. Showing it needs subscriptions whose UPNs do not match users (a real tenant, or a mock feed with unmatched UPNs, which would break the Copilot/E7 demo's per-user data).

### 3.9 Error log summarization and resolution (NOT RUN)

Started by **Troubleshoot** on a direct integration profile whose run failed; reads `sys_outbound_http_log`, `sys_flow_context`, action type definitions and the profile, then a second skill adds resolution steps with web search. No separate UI action record exists (the button is part of the profile page). The target instance has no failed direct integration run; the mocked M365 profile was not touched to avoid breaking the Copilot/E7 build. To show it: a throwaway direct profile with placeholder credentials, run it, then Troubleshoot.

## 4. AI activity log tile (home page)

Counters: Reclamation rules (rules created / suggestions), Removal candidates (removals initiated / suggestions), SaaS user resolution, Software request, Contract analysis (entitlements created), Entitlement creation. The card shows "Last refreshed" (daily, 00:01 on the target instance), so counts from a run appear the next day. Agent outcomes are logged through `sn_itam_aia.ITAMAIALogUtil`. `UNVERIFIED` which counters the 2026-11-30 runs move (read after the next refresh).

## 5. What to know before building demo data

1. **Real flow:** agents act on records the normal flow creates; nothing here needs its own data except a software catalog item (script 141) and fresh usage (script 140).
2. **Run script 140 within 30 days of the demo** (and before 22:30 the same day, or call the entity data job as it does).
3. **Keep a product with at most 20% candidates and one Ready candidate** for Evaluate; keep a product with spend and no rule for Create rule (Windows Server now has a rule, so the suggestion list on the target instance will be empty until another product qualifies).
4. **Software request demo:** order quantity 1 as the requester, assign to Beth, start from the RITM's panel with the description phrase. A requester with two computers gets the device question (good for a demo); one computer is used automatically.
5. **Contract extraction:** keep the PDF short and tabular; plan to set the software model and licence type in review.
6. **Not showable on the target instance without more setup:** SaaS user resolution, error skills, Microsoft licence assignment, automatic import normalization (Prime tier).

## 6. Brazil patch 2 differences (read-only check, 2026-12-29)

Read on rlwbz1 (sn_now_assist_sam 13.0.0, sn_itam_samp 5.1.3). No SAM workflow was run there: it has no entitlements or installs. Full list in `../instance-notes/rlwbz1_brazil_patch2_validation.md`.

- **Section 3.1 changes.** `samp_reclaim_entity_analysis`, the job "SAM - Collect Reclamation Entity Data" and the class `SamReclamationEntityDataUtil` are gone. The agent reads `samp_sw_reclamation_summary` and `samp_sw_reclamation_entity`, and asks for a summary on subscription products. The 30-day, 7-day and 20% rules are unchanged.
- **Script 140 does not work on this version.** The replacement class `sn_itam_samp.SampReclamationEntityDataUtil` works on one summary at a time, so the script needs a rewrite, not a rename.
- **Sections 3.6 and 3.7 change.** Software normalization and Product match reviewer are replaced by five skills: Publisher and Product Search Tags Generation, Publisher and Product Match Review, and Product Resolution. The automatic rule is still blocked when `sn_ai_sam_prime` is active.
- Section 3.4 and the suggestion chips need the Software Asset Workspace app; check that it is installed.
- **Newer versions arrive switched off** (ServiceNow documentation, not seen on an instance): from 14.0.0, skills, agents and workflows are inactive by default on new installs.

## Open questions

- What starts the Prime-tier import branch (autonomous entitlement creation) on an instance with `sn_ai_sam_prime`?
- Which AI activity log counters move after the 2026-11-30 runs (read after the nightly refresh)?
- Does the Evaluate agent accept a subscription product once its activity is under 7 days old (no SaaS activity job run since 2026-11-06)?
- Purchase order branch of Help manage software requests when no rights remain (not run; same agent as HAM).
