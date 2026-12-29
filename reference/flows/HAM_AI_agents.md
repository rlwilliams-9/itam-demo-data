# HAM AI Agents and Agentic Workflows (sn_now_assist_ham, sn_itam_aia)

Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_hamp 15.2.0, sn_itam_common 15.1.4, sn_itam_aia 4.1.0, sn_now_assist_ham (version not read) | Verified: 2026-10-27 (rlwap4; configuration read in full, two live runs of the repair use case)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

## How to read this

- **Configuration** (use cases, teams, agents, tools, triggers, instructions) was read from rlwap4 tables `sn_aia_*`. Instructions and tool scripts are quoted in substance, not copied.
- **Runtime behaviour** comes from two real runs on 2026-10-27, both started by the platform when a troubleshooting task was assigned (below). Nothing else has ever run on rlwap4: before those runs `sn_aia_execution_plan`, `sn_aia_execution_task`, `sn_aia_message` and `sn_aia_tools_execution` were all empty.
- Anything not exercised is marked `UNVERIFIED`.
- Terms: **use case** = agentic workflow (`sn_aia_usecase`), run by a **team** (`sn_aia_team`) of **agents** (`sn_aia_agent`), each with **tools** (`sn_aia_tool`), planned by the **strategy** "ReActive Planner" (`sn_aia_strategy`). A **trigger** (`sn_aia_trigger_configuration`) starts a use case from a record change ("proactive"); a user can also start one by asking in the Now Assist panel ("Otto panel" in the agent text, `now_assist_panel_user` role).

## What exists

Two HAM use cases, both published, scope `sn_now_assist_ham`, both using the ReActive Planner strategy:

| Use case | Purpose (from the record) | Team (agents) | Starts from |
|---|---|---|---|
| Help repair hardware assets | Troubleshooting and repair guidance for asset managers returning assets to service | Asset next best action AI agent, Evaluate asset AI agent, Repair asset AI agent | Triggers "Resolve troubleshooting task" and "Resolve repair task" (active) |
| Help manage hardware asset requests | Fulfil a requested hardware item by consuming local stock, transferring from a stockroom, or purchasing from a vendor | Hardware asset management sourcing AI agent (sn_now_assist_ham), Transfer order creation AI agent, Purchase order creation AI agent (sn_itam_aia) | Trigger "Source hardware requested item" (**inactive**), or a user asking in the Now Assist panel (UNVERIFIED) |

A third agent set exists in `sn_itam_aia` but belongs to the enterprise (EAM) use cases in `sn_eam_now_assist` ("Help manage enterprise asset requests", "Help repair enterprise assets"): Asset Sourcing AI agent and the same repair agents. Not covered here.

### Triggers (all run as the task's `assigned_to`, notifications shown to that user)

| Trigger | Table | Condition (summary) | Objective text | Active |
|---|---|---|---|---|
| Resolve troubleshooting task | `sn_itam_common_troubleshoot_task` | `assigned_to` changes to a non-empty value, asset model is a hardware or consumable product model, not an OT entity, state not 3/4/7 | "Help me resolve troubleshooting task ${number}" | yes |
| Resolve repair task | `sn_itam_common_repair_task` | same | "Help me resolve repair task ${number}" | yes |
| Source hardware requested item | `sc_req_item` | `assigned_to` changes to non-empty, `sourced`=false, request sourceable and approved, catalog item model is a hardware or consumable model (not EAM) | not read | **no** |

Trigger strategy is `every` (fires on every matching change, so re-assigning a task starts a new run), implemented as a record create-or-update flow.

### Agents and what each does

| Agent | Role | Tools | Behaviour from its instructions |
|---|---|---|---|
| Asset next best action | Router for a repair-order task | Get task details and perform validation | Takes the task number, validates the task (assigned, not closed, user role, model and manufacturer present), shows task details, then hands to the Evaluate agent for a troubleshooting task or the Repair agent for a repair task. Ends with an error message if validation fails |
| Evaluate asset | Troubleshooting help | AIA Web Search, "Repair Order - Troubleshooting result" topic | One web search for an evaluation plan from the manufacturer's site, shows numbered steps, asks "Did the troubleshooting steps help identify issues with the asset?", asks for more detail if not, records the troubleshoot result and completes the task on confirmation. Invoked once per task |
| Repair asset | Repair help | AIA Web Search, "Repair Order - Repair result" topic | Same pattern with a repair plan and parts list for the stated issue; records the repair result and completes the repair task on confirmation. Invoked once per task |
| Hardware asset management sourcing | Source one requested item | Fetch the details of the requested item, Generate auto / guided / user input source plan, Validate the source plan, Consume (and Auto consume) the assets, Validate the sourcing status | Runs three plans in order and stops as soon as the item is sourced. **Auto**: a plan with `auto_consume`, `auto_transfer`, `auto_purchase` parts, executed with no questions. **Guided**: shows the plan (consume / transfer / purchase lines) and asks to continue; the user may not edit it. **Input**: asks before each transfer or purchase for the remainder. Hands transfer and purchase to the two creation agents with the requested item id and a flag (`auto_source_flag`, `guided_source_flag`, `input_source_flag`). Consume itself creates consume tasks. Ends by checking `sourced` on the RITM and telling the user whether quantity is left to source manually |
| Transfer order creation | Create a transfer order | Get Destination Stockrooms, Get Source Stockrooms, Create transfer order with guided source plan / using input source plan / for auto-source | Asks for a destination stockroom when more than one, a source stockroom when more than one, then creates the order |
| Purchase order creation | Create a PO | Get Destination Stockrooms for requested item, Get Vendors for requested item, Create purchase order for requested item, Generate guided purchase order plan and create PO, Purchase Order Auto-Completion (plus a license-metric topic for software) | Asks for a stockroom and a vendor when more than one; auto flow completes without questions |

### What the plans depend on (read from the tool scripts)

- The plan tools return nothing unless the running user has the **`procurement_user`** role.
- Consume is offered from stockrooms that serve the requester's location (channel stockrooms), counting assets `In stock` / `available` for the catalog item's model, using only assets whose asset function allows sourcing.
- **Auto** consume and auto transfer use only stockrooms flagged for it: `auto_consume` and `auto_transfer` on the stockroom (with channel stockrooms as transfer sources); auto purchase needs a vendor catalog item. If none is configured the agent says: no stockroom is set up for automatic sourcing, or the configured stockroom is out of stock, or there are no vendor catalog items.
- The agent stops with a "configuration changed" message if the stockroom or vendor setup changed after the conversation started.

## What was verified at runtime (2026-10-27)

Walk: Asset Repair record producer (stockroom San Diego North Central - Pickup/Dropoff, asset `ITD-HW-000020`) created repair order `AO0010004` (stage draft) and, through the Asset Repair Flow, troubleshoot task `AT0010079` with **no assignee**. Nothing AI-related ran at that point (no trigger condition match). Then the task was assigned in the UI (twice: to `admin`, then to Beth Anglin).

1. **Assigning starts a run within seconds.** Each assignment created one execution plan (`sn_aia_execution_plan`, objective "Help me resolve troubleshooting task AT0010079", use case Help repair hardware assets, created by the assignee). The plan record is created by the platform; nothing was inserted.
2. **Order of work.** Access verification task first (checks the use case, each agent and each tool for the user; all `isAccessAllowed` true), then the Orchestrator (planner) chose the Asset next best action agent, which called the tool "Get task details and perform validation". Each LLM step is logged as a `gen_ai` execution task (about 4 to 7 seconds and 170 to 330 response tokens per step; detail in `sys_gen_ai_log_metadata`). A whole run took about 30 seconds.
3. **Result on the target instance for both runs: the validation tool returned "Task is not assigned."**, the agent displayed "Hi there! I'm your Asset Repair AI Agent. For the repair order task number AT0010079: Task is not assigned. Please update the asset information or contact your administrator for assistance." and the plan ended `completed`. Evaluate and Repair agents were never reached.
4. **This is not a data problem.** The task was assigned at that moment (`assigned_to` set, state Open, asset a ThinkPad T14 Gen 5 with a manufacturer). Calling the same function (`sn_itam_aia.ITAMAIARepairOrderUtility.identifyRepairTaskTable`) from a background script, as system and while impersonating Beth Anglin (role `inventory_user`) and the `itam` user, returned success with full task details. So inside the agent run the secure read of the task's `assigned_to` came back empty. Cause not found (not a missing `inventory_user` role: Beth has it; the signed-in `admin` has none of the HAM roles, which would also fail the role check later). `UNVERIFIED` which context the tool runs in; candidates are the AI runtime user or scope. Until this is resolved the repair use case cannot be shown past its first step on this instance.
5. **Messages** (`sn_aia_message`): the run stores the user utterance, a user profile (name, title, department), the agent hand-offs, the tool result and the final message. Five messages per run.
6. **Role needs seen in the code:** repair router needs `inventory_user` (HAM asset) or `sn_eam.asset_technician` (EAM asset); sourcing plan tools need `procurement_user`; the Now Assist panel needs `now_assist_panel_user`. Beth Anglin holds `inventory_user`, `procurement_user`, `now_assist_panel_user` and `asset`, so she is the persona to assign tasks to.

Records left by the runs: repair order `AO0010004`, troubleshoot task `AT0010079` (Open, assigned to Beth Anglin), two execution plans, one for admin and one for beth.anglin.

## What this means for demo data

- **No data is needed for the agents themselves**; the data they act on must exist and follow the real flow. For repair: a repair order (Asset Repair catalog producer) creates the troubleshoot task; **assigning that task to a user with the HAM roles is the stage that starts the AI run**. Assign a repair task the same way (after a troubleshoot result of `repairable`).
- **For sourcing:** the trigger is inactive, so nothing starts on assignment of a request item. Enabling it is a configuration change (`active` on trigger "Source hardware requested item"); a user can instead start the use case from the Now Assist panel (UNVERIFIED on rlwap4). Either way the plans need stockrooms set up for it (`auto_consume`, `auto_transfer`, channel stockrooms), vendor catalog items for the model (script 23 adds two) and a requester whose location is served by a stockroom.
  - Update 2026-10-27: the trigger was switched on (`scripts/archive/25-enable-ham-sourcing-trigger.server.js`) and assigning `RITM0010011` fired it, but no plan started. It was switched off again at the user's request (`scripts/archive/27-disable-ham-sourcing-trigger.server.js`, verified `active` = false). The Now Assist panel and Agent Studio are used instead. The repair agent was dropped the same day: its tool looks a task up by number in the troubleshoot and repair task tables, and the panel passed the asset tag as the number ("No matching task record found in known task tables").
- **Interactive stages** (the agent asking "Did the steps help?", "Do you wish to continue with the plan?") need a person answering in the Now Assist panel; the agent waits. A build cannot move past them without a user turn, which fits the rule that nothing is seeded at a stage.
- Every assignment change re-fires the trigger, so re-assigning a task during a build starts a new run each time.

## Enabling the panel and the ITAM agents (rlwap4, 2026-10-27)

**Preflight for every demo build** (also in memory): check each item, report, then build.

1. **Panel deployment.** `sys_now_assist_deployment` `7bd9820f14475650f87711349c1171be` "ServiceNow Otto panel - Platform (default)" (scope `now_assist_core`, `assistant_type` nap, "the default OOTB assistant on the Unified Navigation App Shell"). It was `active=false`; its channel rows (`sys_now_assist_deployment_channel`) were already active. **It is turned on from Assistant Designer**, not from AI Admin Hub: All > Conversational Interfaces > Assistant Designer (`/now/conversational-studio/`), card "ServiceNow Otto panel - Platform (default)" (shows Inactive, "Unified Navigation app shell"), Edit, **Activate**. Activated 2026-10-27 as admin: the deployment went `active=true` and a user's header then showed the sparkle icon with "Search or ask AI". AI Admin Hub > AI Experiences > ServiceNow Otto Panel reported "turned on" the whole time and does not control this deployment.
2. **Entitlement and plugins already present:** Now Assist Core 29.5.11, ServiceNow Otto AI Agents (`sn_aia` 8.3.4), Conversational Catalog Requests, Otto for Platform Prime, AI Search Otto, `sn_nowassist_admin` properties set; the LLM ran (30-second runs). Documentation lists Pro Plus or Enterprise entitlement, sn_aia.admin, sn_nowassist_admin.nsa_admin as admin roles (not verified on rlwap4).
3. **Use cases (agentic workflows) and their triggers.** All 7 are published, `execution_mode` copilot (user-facing in the panel):

| Product | Use case | Scope | Trigger | Trigger active |
|---|---|---|---|---|
| HAM | Help manage hardware asset requests | sn_now_assist_ham | Source hardware requested item (sc_req_item) | **no** |
| HAM | Help repair hardware assets | sn_now_assist_ham | Resolve troubleshooting task, Resolve repair task | yes |
| EAM | Help manage enterprise asset requests | sn_eam_now_assist | Source enterprise requested items (sc_req_item) | **no** |
| EAM | Help repair enterprise assets | sn_eam_now_assist | Resolve enterprise troubleshooting task, Resolve enterprise repair task | yes |
| SAM | Help manage software requests | sn_now_assist_sam | Help manage software requests trigger (sc_req_item) | **no** |
| SAM | Create software reclamation rule Agentic workflow | sn_now_assist_sam | none | n/a |
| SAM | Evaluate software removal candidate Agentic workflow | sn_now_assist_sam | none | n/a |

   Teams and agents: HAM repair and sourcing (see above); EAM sourcing and repair reuse the `sn_itam_aia` agents; SAM has Microsoft license assignment, Software entitlement allocation, Software reclamation rule creation and Software removal candidate evaluation AI agents (`sn_now_assist_sam`). The agent studio also lists 35 workflows in total (platform ones such as Generate my work plan, Classify tasks, Explain SLA).
4. **Channel per workflow.** In AI Agent Studio (All > AI Agent Studio > Create and manage > the workflow > Select channels and status) each workflow has "Engage via the Otto panel" (Display toggle) and "Engage via UI actions on specific records". "Help manage hardware asset requests" already has the Otto panel display on, user access = Allow if role `procurement_user`, and data access = Dynamic user with approved roles `itil`, `procurement_user`. The workflows are read-only there ("Global is the current application", protection policy), so changes to their access or channels need to be made from the owning application scope.
5. **Triggers that start work without a person** (proactive): only the two repair triggers (HAM, EAM) are on. The three request-sourcing triggers are off and run for the assigned user when switched on; leaving them off keeps sourcing a conversation started by a person in the panel.
6. **Who can see and use it:** `now_assist_panel_user` for the panel, `procurement_user` for the sourcing workflows, `inventory_user` (HAM) or `sn_eam.asset_technician` (EAM) for repair. Beth Anglin holds `now_assist_panel_user`, `procurement_user`, `inventory_user`, `asset`.

### First panel runs as Beth Anglin (2026-10-27, after activation)

- The panel opens from the sparkle icon in the header (first use shows a 7-step onboarding tour). It lists the earlier conversation "AT0010079 - Help repair hardware assets" with the "Task is not assigned" reply, so proactive runs show up there.
- Asked "Help me source requested item RITM0010010", "Source hardware requested item RITM0010010" and a longer sentence (also from the RITM form, which gives the panel record context): the panel looked the item up, then either said "Hmm, I don't understand this request." or answered from general search ("I do not have item-specific details", suggesting the Hardware Inventory Stock Order, Reclaim Asset and Asset RMA Order catalog items). **The "Help manage hardware asset requests" workflow was not selected**, so none of the sourcing agents ran. Which phrase routes to it was not found; the workflow's description is "Analyse and fulfil the requested hardware item by consuming ... transferring ... procuring", and its trigger objective text is "Source hardware requested item ${number}" (used by the inactive trigger, which sets the objective directly instead of routing).
- Next options to try (not yet done): switch on the HAM, EAM and SAM request triggers so the run starts from assigning the RITM to the user (objective supplied by the trigger, no routing needed), or test the workflow from AI Agent Studio > Testing.

### Style 1: Agent Studio test (admin) and style 2: trigger (2026-10-27)

**Agent Studio test works.** AI Agent Studio > Testing > Start manual test > "AI agent or workflow" > Help manage hardware asset requests > Task "Source hardware requested item RITM0010010" ran the whole workflow in about 90 seconds and left an execution plan (state completed, created by admin). Order seen on the map and in the decision log: Access verification, Orchestrator, then the Hardware asset management sourcing AI agent used the tools Fetch the details of the requested item, Generate auto source plan, Generate guided source plan, Validate the sourcing status, Generate user input plan, then Communicator and End. It found "RITM0010010 includes a request for MacBook Pro 15" of quantity 2". Every plan came back empty and it replied "no available stockroom or vendor" because the test ran as admin, who has no `procurement_user` role (the plan tools return nothing without it). **Correction (2026-10-27):** the empty plans were caused by the missing stockroom Service location, not by the admin lacking `procurement_user`. After the user added the service location, the same Agent Studio test run as admin produced a real plan and sourced the item. Admin can run it.

**Trigger style.** Switching on "Source hardware requested item" (`scripts/archive/25-enable-ham-sourcing-trigger.server.js`) generated and published a flow "Requested Item - Use case: Help manage hardware asset requests - ..." (scope `sn_now_assist_ham`, trigger on `sc_req_item` create or update, one action "AIA Trigger Use Case"). A second request was ordered as Mabel Weeden (`RITM0010011`, 1 x Apple MacBook Pro 15", 815 E Street, San Diego), approved as admin and assigned to Beth Anglin. The trigger flow context ran to COMPLETE for that RITM about 3 minutes after assignment, but **no execution plan was created** and no messages or tasks appeared. Not yet explained; checks done: model class is a hardware product model, request approved and sourceable, item not sourced, assignee set. Candidate causes to test: the action may need the assignee to be a licensed or entitled AI user, the trigger's run-as user (`assigned_to`, Beth) lacking a role the plan creation needs, or the condition's EAM-class exclusion (`ITAMAIACommonUtils.getEAMModelClasses()`) matching. A person can also reassign the item to re-fire it.
- **Assigning a RITM in the UI:** Assigned to is on no RITM form view and no default list. Add it with the list gear (Personalize List Columns > Assigned to, a per-user setting on the admin), then double-click the cell, type the name and click the green tick. Left in place: the admin's Requested Items list now has an Assigned to column.

### Service locations and distribution channels are required (confirmed by the user, 2026-10-27)

**A requester's location must match a Service location on a stockroom (for consume and purchase), or a Distribution channel (for transfers from other stockrooms), or the sourcing agents find nothing.** `sn_itam_common_m2m_stockroom_location` was empty on the target instance, so every plan came back blank ("no available stockroom or vendor") even though the stockroom's own address matched the requester's location and stock existed. After the user added a Service location (815 E Street, San Diego, CA) to San Diego South Warehouse (stockroom record > Service locations tab, an Add button), the agentic workflow ran as expected. Earlier text in this doc that says a stockroom's own address also serves a requester is not reliable on this instance: set a service location explicitly. Service locations are stored in `sn_itam_common_m2m_stockroom_location`; distribution channels in `sn_itam_common_m2m_stockroom_channel` (source stockrooms for transfers).

Build rule for HAM, EAM and SAM sourcing demos: for every stockroom the agents should use, add the Service location(s) of the demo requesters, and add Distribution channels from the stockrooms that should be transfer sources. Check these in the preflight. The failed trigger test (`RITM0010011`) ran before the service location existed, so the trigger style may well work now; not re-tested.

### Re-test after the service location (2026-10-27)

- **The user's own run on `RITM0010011` worked as designed** (two plans, created by admin, objective "Help source RITM0010011"): the auto source plan came back `auto_consume`, "Auto consume the assets for the requested hardware items" succeeded, the catalog task "Source Request Items" (`SCTASK0010007`) closed, and the item went to `sourced` = true, stage awaiting delivery, `quantity_sourced` 1. A second run then found the item already sourced (auto and guided plans empty). So the trigger condition `sourced=false` can no longer match that item.
- **How the user ran it:** from AI Agent Studio (Testing > manual test, task text "Help source RITM0010011"), signed in as admin, not through the Now Assist panel and not through the trigger. **The working, verified way to start the HAM sourcing workflow is the Agent Studio manual test.** The panel (routing) and the trigger (no plan after assignment) were not made to start it.
- **Trigger re-test on a fresh item:** `RITM0010012` (1 x Apple MacBook Pro 15", ordered as Dwain Cuttitta, request approved, stage Fulfillment, sourceable). Assigned to Beth Anglin (assigned in the list; it must be approved first, otherwise the condition fails), then cleared and re-assigned to Beth: **no execution plan was created** after 2 minutes. The trigger flow ran for the earlier item but never produced a plan. The attempt to change the assignee to the System Administrator in the list did not save, so assignment to admin was not tested. Ask the user how the admin-triggered run was started (which screen or phrase) before trying more.

### Kicking off the sourcing workflow from the Now Assist panel (verified 2026-10-27)

**It works, with three things in place:** (1) the panel assistant is active (Assistant Designer > Activate, see "Enabling the panel"); (2) the stockroom has a Service location (or Distribution channel) for the requester's location; (3) the user's message **matches the workflow's description**, because the panel's router picks an agentic workflow by its name and description, not by a command word.

- The panel assistant "ServiceNow Otto panel - Platform (default)" already lists "Help manage hardware asset requests" under Information sources > Agentic workflow (17 workflows, including the HAM, EAM and SAM ones) and under Asset visibility > Discoverable (32) and Visible (34). No change was needed there. Nothing else has to be switched on: the sourcing trigger is not needed for the panel.
- **Phrases that did NOT start it** (the panel answered from general search and suggested a "General request" catalog item): "Help me source requested item RITM0010010", "Source hardware requested item RITM0010010", "Source the requested hardware item RITM0010010 by consuming, transferring or purchasing", "Help source RITM0010012".
- **Phrase that DID start it** (signed in as admin, record `RITM0010012` open in the form, panel opened with the sparkle icon): "Analyse and fulfil the requested hardware item RITM0010012 by consuming the assets from a local stockroom, transferring from a stockroom or procuring from a vendor" (the workflow description's own words plus the number). The panel replied "I will analyze hardware request RITM0010012 and attempt fulfillment from stockroom inventory, stock transfer, or vendor procurement", the Hardware asset management sourcing AI agent introduced itself ("I found that RITM0010012 includes a request for MacBook Pro 15" of quantity 1"), created the consume task, and said "I've sourced the requested quantity of item." The RITM got a work note from AI ("1 asset(s) consumed automatically from stockroom San Diego South Warehouse"), `sourced` = true and stage Awaiting Delivery. It ran in about 70 seconds.
- To make a shorter phrase work, the workflow's description (or trigger phrases, as the Guardian and Multilingual workflows have) would have to be edited; the HAM workflow is read-only from Global (protection policy), so that would need a copy or the owning app scope. Not done.
- The panel also keeps each request as a conversation (shown by the assigned task or record number), and the earlier repair conversation "AT0010079" is still in the list.

## Follow-up findings (2026-10-27, later)

**Starting the sourcing agent** (from the user): ask the agent in the Now Assist panel to help source the requested item (RITM number). The inactive trigger does not need to be switched on for this. **The panel was not available on the target instance as originally configured (now activated, see "Enabling the panel"):** the deployment `ServiceNow Otto panel - Platform (default)` (`sys_now_assist_deployment` `7bd9820f14475650f87711349c1171be`, "the default OOTB assistant on the Unified Navigation App Shell") is `active=false`, and the Hardware Asset Workspace and Service Operations Workspace headers show no assistant icon for Beth Anglin (only discussions, help and notifications). Active deployments: Otto panel - Developer (Studio), AI Agent Background, AIA Assistant, UI Builder Now Assist, AI Agent A2A. The "AIA Assistant" deployment is the candidate surface for the agents; where a user opens it was not found. The panel runs as the signed-in user, so that user needs `procurement_user` for the plan tools, `inventory_user`-type access to the request, and `now_assist_panel_user`; the `admin` user has none of these, Beth Anglin has all of them.

**Repair order line assignment.** The line is `AOL0010001` (the order is `AO0010004`; there is no line `AOL0010004`). Its `assigned_to` can be set from the line form and saved (done: Beth Anglin). It does **not** reach tasks that already exist and starts no AI run; tasks copy the line's assignee only when they are created, and the Asset Repair producer creates the line with no assignee, so the troubleshoot task is always created unassigned. Clearing and re-assigning the task afterwards (with the line already assigned) started a third run with the same "Task is not assigned" result, so the line assignment is not the cause.

**Seeding a hardware request for the sourcing agent.**
- A requester is "served" by a stockroom when the user's location is in the stockroom's supported locations (`sn_itam_common_m2m_stockroom_location`, empty on the target instance) or equals the stockroom's own location. Every stockroom on the target instance already has `auto_consume`, `auto_transfer` and `auto_purchase` on, so the auto plan can use any of them.
- Users at `815 E Street, San Diego, CA` (San Diego South Warehouse's address), for example Dwain Cuttitta, are served by that stockroom, which holds `MacBook Pro 15"` stock; the catalog item **Apple MacBook Pro 15"** (`pc_hardware_cat_item`, model MacBook Pro 15") is the matching item.
- **The request has to be ordered by or for the user at checkout.** `sc_req_item.requested_for` is a stored value set when the item is created. Editing the request's Requested for afterwards changes the request and the catalog task but not the item, and the platform's Source Request page and the agent read the item, so they still see the original requester (0 local stock). Walked: `RITM0010009` (2 x Apple MacBook Pro 15", ordered as admin, request `REQ0010009` edited to Dwain Cuttitta and approved) therefore still shows the System Administrator as requester; it is a worked example of the pitfall, not a usable seed.
- Ordering as another user needs impersonation or that user's own session. The user authorised impersonation on 2026-10-27; `RITM0010009` was deleted with its request, catalog task and approval (script 24) and reordered as Dwain Cuttitta through impersonation (`scripts/ui/ham-impersonate-ui.mjs`).
- **Seeded request:** `RITM0010010` (`REQ0010010`), 2 x Apple MacBook Pro 15", ordered by and for Dwain Cuttitta (815 E Street, San Diego, CA), request approval done as admin, stage Fulfillment, `sourced` false, request sourceable. Stock at the serving stockroom (San Diego South Warehouse) is MacBook Pro 15" assets; the Source Request page for it should now show local stock. Ready for the agent.

## Brazil patch 2 run of "Help manage hardware asset requests" (2026-12-02)

The sourcing workflow ran end to end on a new Brazil patch 2 instance from an Agent Studio manual test ("Help source RITM0010002"): plan Completed in about 90 seconds, the four tool calls (fetch the item, generate the auto source plan, auto consume, validate) ran in order, the "Source Request Items" task closed, the item went to Awaiting Delivery with one unit sourced and the stocked asset Reserved for the requester. It needed the same preconditions as above (a unit in the stockroom that serves the requester's location, Auto-consume on) plus catalog request approval, which a fresh instance did not have. Setup, the Agent Studio click path and the read-back: `../instance-notes/rlwbz1_brazil_patch2_first_build.md`, sections 5 to 8.

### Brazil patch 2 differences (read-only check, 2026-12-29)

Read from the configuration of sn_now_assist_ham 5.1.0 and sn_itam_aia 5.1.0 on rlwbz1; full list in `../instance-notes/rlwbz1_brazil_patch2_validation.md`.

- **The sourcing agent refuses some requests.** Items ordered through Hardware Inventory Stock Order or Hardware Asset Refresh Order, and any catalog item with no model, are answered with "... is not supported by the Sourcing AI Agent". Use an ordinary hardware catalog item.
- The transfer and purchase order agents offer stockrooms and vendors as choices instead of a text list.
- The repair code shows no change that would fix "Task is not assigned". A live run on Brazil is `UNVERIFIED`.
- **Newer versions arrive switched off** (ServiceNow documentation, not seen on an instance): from ServiceNow Otto for HAM 5.3.0 (Brazil patch 4) an admin must activate the workflows, their triggers and their agents in AI Agent Studio. Add this to the preflight.

## Open items

- Why the validation tool sees no assignee inside the run (runtime context, scope or ACL).
- Whether the Evaluate and Repair agents complete a task end to end, and what the web search returns on this instance (outbound call, Now Assist entitlement).
- The sourcing use case end to end (plan generation, consume tasks, transfer and purchase creation) and whether starting it from the panel works with the trigger inactive.
- Whether the trigger "Source hardware requested item" is inactive by design or because it needs the sourcing configuration above.
- Versions: only the Asset Sourcing, Transfer order creation and Purchase order creation agents have `sn_aia_version` rows on this instance (all published, V1); the use cases and the other agents have none.
