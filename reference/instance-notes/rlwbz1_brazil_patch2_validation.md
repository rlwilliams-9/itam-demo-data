Instance release: Brazil patch 2 (glide-brazil-08-25-2026__patch2-10-22-2026_11-03-2026_2245) | Plugin versions: sn_hamp 16.0.1, sn_itam_common 16.0.0, sn_itam_workspace 9.0.2, sn_itam_samp 5.1.3, sn_itam_aia 5.1.0, sn_now_assist_ham 5.1.0, sn_now_assist_sam 13.0.0, sn_aia 9.1.9, now_assist_core 30.2.2 | Verified: 2026-12-29 (read-only checks, plus one full repair agent run and five HAM workflows run live)

# rlwbz1 (Brazil patch 2): do this repo's findings and scripts still hold?

The repo was built on rlwap4 (Australia patch 5b). This doc compares it with rlwbz1, and uses rlwhtm (Brazil patch 1) as the control: something missing on rlwbz1 but present on rlwhtm is **not installed**, not removed by Brazil.

**How it was checked:** GET requests, then the main screens opened as admin in Playwright's Chromium (section 6). Those checks wrote nothing. Afterwards, with the user's OK, one repair request was submitted to test the repair agent (section 7) and five HAM workflows were run live (section 8); those are the only writes. Scripts were run in dry run with every write blocked (`.mjs`), or read against the schema (`.server.js`). "Same" for a flow means the same list of steps; step inputs were not compared.

## 1. Result

| Area | Result on Brazil patch 2 |
|---|---|
| HAM tables, fields, states and stages | Hold. No core HAM value was found missing |
| HAM flows | Hold. Same step list for every HAM flow except Asset Repair Flow (section 4). **Run live to completion:** disposal, RMA, loaner, reclamation, lease (section 8), repair (section 7), stock order by transfer and laptop refresh (`rlwbz1_brazil_patch2_first_build.md`) |
| HAM scripts | Run, once their prerequisites exist (section 5) |
| SAM core tables (entitlements, installs, reconciliation) | Hold |
| SAM reclamation data and AI skills | **Changed** (sections 3 and 4) |
| Software Asset Workspace, SaaS License Management, SAM Playbooks, EAM, Oracle GLAS | **Not installed on rlwbz1**, so those findings and scripts cannot be used there |
| HAM request sourcing agent | Works (run on this build on 2026-12-02) |
| HAM repair agents | **Work**: both agents run through to a completed repair order (2026-12-29, as admin, section 7) |
| SAM agents | Configured, **not proven** on this instance (section 2) |

## 2. What the ITAM AI agents and agentic workflows need

### Already in place on rlwbz1

- Otto panel deployment "ServiceNow Otto panel - Platform (default)": active. AI Search: on. Model calls were completing up to the day of the check.
- Five published agentic workflows: Help manage hardware asset requests, Help repair hardware assets (HAM); Help manage software requests, Create software reclamation rule, Evaluate software removal candidate (SAM).
- Repair triggers active. The hardware and software request triggers are inactive; they are not needed when a person starts the workflow.

### What is missing, per workflow

| Workflow | Still needed on rlwbz1 |
|---|---|
| Help manage hardware asset requests | An **available** unit of the requested model in the stockroom serving the requester (the only stocked Dell Pro 14 is Reserved). `RITM0010003` and `RITM0010004` are approved, at fulfilment, not sourced, with their sourcing tasks open, so stock is the only gap for the consume path. For automatic transfer or purchase, turn on `auto_transfer` or `auto_purchase` on the stockroom: both are off on all four. For requesters who are not at a stockroom's own address, add Service locations: there are none |
| Help repair hardware assets | A laptop that is In stock with substate Defective or Pending repair, an Asset Repair request for it, and the troubleshoot task it creates **assigned** to a user with `inventory_user`. The "Task is not assigned" failure seen on rlwap4 did not happen here (section 7) |
| Help manage software requests | Software models, entitlements with free rights, and an approved software request assigned to a `procurement_user`. None exist |
| Create software reclamation rule | A product with installs, usage and spend but no rule. 0 installs, 0 entitlements |
| Evaluate software removal candidate | Ready candidates, recent usage, and a **reclamation summary** (new in this version, section 3). None exist |
| Publisher and product Summarize, suggestion chips | The **Software Asset Workspace** app (`sn_sam_workspace`), which is not installed |
| Help manage / repair enterprise assets (EAM) | The EAM apps (`sn_eam`, `sn_eam_now_assist`), not installed |

### Roles

The agents and workflows check these roles through their access rules:

| To use | Role |
|---|---|
| The Otto panel | `now_assist_panel_user` (contained in `itil` and `sam_user`) |
| Hardware sourcing, transfer order and purchase order agents; software requests | `procurement_user` |
| Repair workflow and its three agents | `inventory_user` |
| Evaluate software removal candidate | `sam_user` |
| Create software reclamation rule | `sam_admin` |

- **No person on rlwbz1 holds `procurement_user`, `inventory_user`, `sam_user` or `sam_admin`**, directly or by inheritance; only service accounts do. The 2026-12-02 sourcing run worked because it was run as admin.
- **Each run is also limited to a fixed set of roles** (`sys_agent_access_role_configuration`, action `limit_to_roles`), the same on rlwap4, rlwbz1 and rlwhtm:

| Workflow | Run limited to |
|---|---|
| Help manage hardware asset requests, and its sourcing agent | `procurement_user`, `itil` |
| Its transfer order and purchase order agents | `procurement_user`, `itil`, `sn_request_write` |
| Help repair hardware assets | `inventory_user` |
| Help manage software requests | `procurement_user`, `itil`, `now_assist_panel_user` |
| Create software reclamation rule | `sam_admin` |
| Evaluate software removal candidate | `sam_user` |

- Shortest route to a demo persona: HAM = `asset` (contains `procurement_user` and `inventory_user`) plus `itil` (contains `sn_request_write` and the panel role). SAM = `sam_admin` (contains `sam_user`, `procurement_user` and the panel role), plus `itil` for software requests. Read from the role setup; a run as a non-admin is `UNVERIFIED` here.
- **"Task is not assigned" (rlwap4, 2026-10-27) is unexplained but did not recur here.** Both were tried as admin. The tool re-reads the task with security on (`GlideRecordSecure`) while the run is limited to `inventory_user`, but the read rules found on the troubleshoot task and its parents let that role read it, and no field rule on the assignee was found.
- The repo's usual persona for approvals and agent runs does not exist on rlwbz1.

### Coming change: newer versions arrive switched off

From ServiceNow's documentation (not seen on an instance):

- HAM: from ServiceNow Otto for HAM 5.3.0 (December 2026, Brazil patch 4) the agentic workflows are **inactive by default**. An admin (`admin` or `sn_aia.admin`) activates the workflow, its triggers, its agents and their dependencies in AI Agent Studio.
- SAM: from version 14.0.0 all skills, agents and workflows are **inactive by default on new installs**. Upgraded instances keep their settings.

rlwbz1 is below both versions. Add "is it active?" to the preflight of any newer instance.

### AI Specialists (new, hidden)

Brazil ships a "SAM Operations AI Specialist" and a "HAM Operations AI Specialist". Query rules hide them from everyone but `maint`. The SAM one needs the feature flag `SAM-OPS-AI-SPECIALIST` (default false) as well as `sn_ai_sam_prime`. No admin switch was found and ServiceNow's pages that were read do not mention it, so treat both as unavailable. What gates the HAM one is `UNVERIFIED`.

## 3. AI behaviour that changed

| What | Change in Brazil patch 2 |
|---|---|
| Hardware sourcing agent | Its fetch tool now **refuses** request items from Hardware Inventory Stock Order and Hardware Asset Refresh Order, and any catalog item with no model ("... is not supported by the Sourcing AI Agent"). Demo it on an ordinary hardware catalog item such as Standard Laptop |
| Transfer and purchase order agents | Offer stockrooms and vendors as choices in the panel instead of a text list |
| Evaluate software removal candidate | Reads `samp_sw_reclamation_summary` and `samp_sw_reclamation_entity` instead of `samp_reclaim_entity_analysis`. For subscription products it asks for a reclamation summary first. The 30-day usage, 7-day activity and 20% limits are unchanged |
| Software normalization, Product match reviewer (skills) | Replaced by Publisher and Product Search Tags Generation, Publisher and Product Match Review, and Product Resolution |
| New SAM skills | Spend transaction software classification, Spend transaction software normalization |
| SaaS user resolution (skill) | Absent on rlwbz1, present on rlwhtm |
| Prime tier | Still blocks the automatic normalization rule on entitlement import errors (`SAM_Now_Assist.md`, section 3.7) |

## 4. Tables, flows and logic

- **Tables:** of the tables this repo names that exist on rlwap4, 284 are missing on rlwbz1. 282 of them exist on rlwhtm, so they are an install gap. Only `sg_tanium_atlas_hardware_software` and `sn_sam_workday_modules_master` are on neither Brazil instance.
- **Field:** `samp_licenses_required_by.required_by_worker_category` is on neither Brazil instance.
- **Apps not installed on rlwbz1:** `sn_sam_workspace`, `sn_sam_saas`, `sn_sam_saas_int`, `sn_sam_playbook`, `sn_samp_master_ws`, `sn_eam`, `sn_eamhc`, `sn_eam_now_assist`, `sn_itam_contlookup`, `sn_itom_pattern`, `sn_itom_oracleglas`.
- **Flows that differ:**
  - Asset Repair Flow: 23 steps instead of 21 (an extra Else If and End).
  - Software Reclamation Flow and its subflows: a new step, "Regenerate reclamation summary".
  - Initiate SAM Operations software request AI agent: now calls "Trigger SAM AI Worker".
  - Assets onboarding flow and Review record list: absent on rlwbz1, present on rlwhtm.
  - New: Software Reclamation AI Worker Flow (active), Software Entitlement Creation AI Worker Flow (inactive).
- **Refresh line:** starts at `plan` when the receiving stockroom has no Pick Task Required (`rlwbz1_brazil_patch2_first_build.md`, section 10). The flow has the same steps as on rlwap4.
- **Reclamation data:** the daily job "SAM - Collect Reclamation Entity Data" and its class `SamReclamationEntityDataUtil` are gone. `sn_itam_samp.SampReclamationEntityDataUtil` replaces them, works on one summary at a time (`generateEntityData(summaryId)`), and no scheduled script calls it.
- **Changed code, effect not analysed:** 28 script includes and 8 business rules named in this repo have different scripts on Brazil. Treat code-level statements about them as `UNVERIFIED` on Brazil.
- **Company sys_ids differ** between the instances (Microsoft, Adobe, Oracle, Dell, Lenovo). Look companies up by name.

## 5. Scripts

**Connection.** The scripts sign in with OAuth client credentials only (`SN_CLIENT_ID`, `SN_CLIENT_SECRET`). No OAuth client for rlwbz1 was configured for this check, so register one there before running any `.mjs` script against it.

| Result | Scripts |
|---|---|
| Verify passes on the existing data | 01, 06, 142. 38 also reports PASS, but only because there is nothing there to check |
| Dry run gives a sensible plan | 02, 03, 07, 12, 30, 33, 34, 36, 39, 46, 52, 57, 59, 65, 72, 131, 137, 152, 154 |
| Needs its mode argument (`recon`, `allocate` or `report`); not tested further | 132 |
| Stops on missing data, not on a Brazil change | 04, 05, 08, 09, 10, 13, 14, 61, 63, 67, 130, 136, 141, 143 to 147, 153 |
| **Breaks: app not installed** | 68 and 134 (SaaS License Management). 64 and 133 plan normally but set subscription profile fields that do not exist there. `ui/sam-run-sso-job-ui.mjs`; probes 73, 105, 110, 115, 116, 118; archived 117 and 119 |
| **Breaks: changed in Brazil** | 140: its class, table and job are gone. Not a rename; it has to be rewritten around reclamation summaries |
| UI drivers | Classic catalog pages redirect to the portal here; the refresh and stock order drivers handle it (`rlwbz1_brazil_patch2_first_build.md`, sections 6, 9 and 10). `ham-flow-ui.mjs` worked for the repair run (section 7). Button ids match for the rest (section 6), but the other drivers were not run in this check |

- Of the `.server.js` scripts, 18, 19, 28, 126 and 128 were **run live** for section 8 and work. The rest were not run; apart from the rows above, every class and table they use exists.
- **Persona:** 18 looks up the usual demo approver by a hard-coded user name and creates nothing where that user is missing, as here (it was run from a copy with `admin`). 126 takes the approver and vendor as settings; its defaults do not exist here either.
- **`ham-loaner-ui.mjs`** has a portal mode since 2026-12-29, used only when the classic form redirects. Its classic path was not re-run after the change.
- **Running a server script through Happy platform:** `SN-Execute-Background-Script` creates the job, then updates it. If the job has already run, the call fails with 404 although the script ran, and an update that lands late could run it twice. Check syslog for the script's summary line before running it again.
- Probe 98 names `samp_sw_product_result`, which exists on neither instance.
- **Safety:** 18, 19, 21, 22 and 23 have no `DRY_RUN` and write as soon as they run. 26, 28 and 29 say "DRY_RUN defaults to true" in their header, but the code sets it to `false`. 144 (server part) is also `false`. Check the flag before running any of these on another instance.

## 6. Screens (opened as admin, 2026-12-29)

| Screen | Result |
|---|---|
| Otto panel | Opens from the header icon (label "Otto") and shows its prompt box. Nothing was typed or sent |
| AI Agent Studio | `/now/agent-studio/create-manage` lists 58 workflows, including the five ITAM ones. Manual test is on the Testing tab (`/now/agent-studio/playground`). `/now/agent-studio/home` does not exist. A banner offers a new Studio layout; the old one still works. The list failed to load once ("Unable to load the list") and loaded on the next try |
| Assistant Designer | Opens; the platform Otto panel assistant is listed |
| Hardware Asset Workspace | Home and stockroom pages open with the tabs the drivers use (Details, Task timeline, Inventory insights). The stockroom form has a section **Sourcing by AI Agents** with Auto-consume, Auto-purchase and Auto-transfer |
| Stockroom map | Shows "This page didn't load Google Maps correctly". It is on the default Details tab, so have an admin check the instance's Google Maps setup before a demo |
| Source Request Items task | Classic form opens; Source Request (`#source_req`) and Close Task (`#close_sc_task`) are shown |
| Standard Laptop order page | Opens on the Service Portal with Order Now and the $1,400 price |
| Classic catalog item page | Still redirects to `/catalog` |
| Software Asset Workspace | Page not found, as the app is not installed |

The button ids the HAM drivers use for Close Task on a transfer task, Approve, Order, Receive, Source Request and Execute Now are defined the same way on rlwbz1 and rlwap4. The buttons that only show on open orders were not seen on screen: the one transfer task opened was already closed.

**Driver trap:** an open Otto panel stays open from page to page and, in a window about 1,000 px wide, covers the form's header buttons. `ham-flow-ui.mjs` then times out with "intercepts pointer events" and saves nothing. Close the panel or widen the window first.

## 7. Repair agent run (2026-12-29, as admin)

| Step | What was done | What the platform did |
|---|---|---|
| 1 | Asset form of `ITD-HW-000005` (Latitude 7450, In stock): Substate Pending disposal to **Pending repair**, Update | CI moved to pending repair |
| 2 | Asset Repair on the Service Portal: stockroom San Diego South Warehouse, that asset, Submit | Repair order `AO0010002`, line `AOL0010001` (stage troubleshoot), task `AT0010017` with no assignee. No AI run |
| 3 | Task form: Assigned to = admin, Update | Agent run created 7 seconds later by the trigger |
| 4 | Nothing | Validation tool returned success with the assignee, model and manufacturer. The Evaluate asset agent ran a web search (26 seconds) and posted an evaluation plan for a Latitude 7450 |
| 5 | In the Otto panel: "Did the troubleshooting steps help identify issues with the asset?" **Yes**, result **Repairable**, then one sentence describing the fault (battery) | The agent wrote the result and the fault to the task and closed it. The platform created repair task `AT0010018` with the same assignee, and the second agent run started 8 seconds after the close, with no assignment by hand |
| 6 | Otto panel, conversation for `AT0010018`: "Did the repair steps help resolve issues with the asset?" **Yes**, result **Repaired** | The Repair asset agent had posted a battery replacement plan built from the described fault. It closed the task; the asset moved to Pending evaluation and evaluation task `AT0010019` was created |
| 7 | Evaluation task form: result **To be disposed**, a work note, Close Task | Line and order completed; the asset and its CI returned to the disposal state they had before the test. No agent covers this step |

- **To show it:** open the task, then the Otto icon. Each task has its own conversation, listed in the chat history as "<task number> - Help repair hardware assets". About 70 seconds pass between the assignment and the first question.
- **Describe a real fault in step 5.** The second agent builds its plan from that sentence.
- The full walk took about 15 minutes, including retries. Ladder with fields and traps: `../flows/HAM_stage_ladders.md`, "Repair".
- **The Assets field is empty unless the laptop qualifies:** In stock, Defective or Pending repair, in the chosen stockroom, no parent asset and not in another process.
- The plan is AI-written from web results; read it before showing it to a customer.
- **Left on the instance:** the completed order, its line and three closed tasks (the evaluation task carries the source tag in a work note; the others are untagged), and two completed agent runs. Nothing is open.

## 8. Five HAM workflows run live (2026-12-29, as admin)

Reclamation, lease, loaner, RMA and disposal were walked to completion with the ladders in `../flows/HAM_stage_ladders.md`. Stages, tasks, required fields and asset results matched the ladders at every step. Afterwards: 28 flow runs, all Complete; no open asset task; asset and CI states agree.

| Workflow | Records | What was covered | End state |
|---|---|---|---|
| Reclamation | `ARR0001001` to `ARR0001003` | Ship, drop-off and pick-up, evaluated Redeployable | Requests closed; laptops In stock / Available. Only Ship makes a shipment |
| Lease | `CNTR0010001` (`ITD-CTR-LSE-BZ1`) | Review, approval, Begin lease expiration, then extend, buyout, and return with settlement (purchase orders `PO0010004` to `PO0010006`) | All three assets completed; extension contract `CNTR0010002` created as a draft; substate cleared |
| Loaner | `LAO0001001` | Portal request, prepare, deploy, Reclaim | Completed; laptop Available |
| RMA | `RMAO0001001` | On-site repair, off-site repair, off-site replace | Request completed; replaced laptop Retired / vendor credit, replacement marked `rma_replacement` |
| Disposal | `HWDIS0001001` | Verify to Documentation, with the certificate attached | Completed; laptop Retired / Disposed |

**What differed from the target instance**

- **Lease shows an access error, and still completes.** "Read operation on table 'sn_cm_core_contract_request_m2m_contract_repository' from scope 'Hardware Asset Management' was denied." It appeared on **Begin lease expiration process** and on closing the **Extension Confirmation** task. Cause: the Contracts Core business rule "Contract Repo Process permission changes" on `ast_contract`, which HAM's code triggers without access. The table exists on both Brazil instances and not on the target instance, so it follows the Contracts Core app; whether Australia with that app shows it is `UNVERIFIED`.
  - `ham-flow-ui.mjs act` reports these two clicks as refused. Read the record back before retrying: the click took effect.
  - The platform logged a restricted caller access request (HAM to Contracts Core, read, status Requested). It was **left unapproved**: allowing it is a security decision for the instance's admin. An audience would see the red message, so have that decided before demoing a lease.
- **Loaner request form redirects to the portal**, like the other catalog items. `ham-loaner-ui.mjs submit` stopped with "catalog item form not found"; it now submits on the Service Portal (section 5).

**Created on the instance:** eight Latitude 7450 laptops, `ITD-HW-000009` to `ITD-HW-000016`, and the records above. The laptops, the lease contract, the RMA request, the disposal order and the loaner justification carry the source tag; the reclamation requests, tasks, purchase orders, shipments and the extension contract do not. `ITD-HW-000010`, `000015` and `000016` are Available for the next demo.

**Not covered:** the cancel paths, loaner waitlist, on-site RMA "not repaired", and reclamation evaluated as Needs repair or Dispose.

## 9. Not checked

- The other answers in the repair workflow: No, Unrepairable, Redeployable.
- A live run of any SAM workflow on Brazil.
- Any screen or agent run as a non-admin user.
- Flow step inputs, and the effect of the changed scripts in section 4.
