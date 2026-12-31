# Scripts index

Instance release: n/a (index of repo files, no instance read) | Plugin versions: n/a | Verified: 2026-12-30 (script header comments only)

Every script is in one of the groups below. Run order is by number prefix. Numbers are never reused, so a gap means the script moved to a subfolder (or was never written).

**Folders** (moved 2026-12-02, numbers and names unchanged; the findings docs cite the new paths):

- `scripts/` (top level): the build, verify and base-data steps, plus the stand-in 72 that the Demo Builder runs. This is what a normal build runs.
- `scripts/probes/`: probes and stand-ins, the research behind the findings docs (45, 47 to 49, 51, 54, 55, 73, 75 to 105, 109, 110, 112, 113, 115, 116, 118, 120 to 122). Do not run them to build a demo.
- `scripts/archive/`: one-off cleanups and toggles that have already run (11, 15, 17, 24, 25, 27, 56, 62, 106, 108, 114, 117, 119) and build steps that were superseded (32, 35, 41, 43, 50). Kept for history; do not re-run.
- `scripts/ui/`: Playwright drivers, listed at the end.
- `scripts/lib/`: shared helpers. Scripts in `probes/` and `archive/` import them as `../lib/`.

**Brazil:** which scripts work, stop or break on Brazil patch 2, and which ones write without a dry run: [`rlwbz1_brazil_patch2_validation.md`](../reference/instance-notes/rlwbz1_brazil_patch2_validation.md), section 5.

- **Build**: a reusable step of the demo build. Creates or updates demo records, idempotent by natural key. Run in number order.
- **Verify**: read-only. Compares the instance with the manifest and the real flow. Safe to run any time.
- **Cleanup / toggle**: a one-off removal or a switch that was flipped for a single run. Do not re-run as part of a normal build.
- **Probe**: research, to find out how the platform behaves. Results go into the findings docs, not into the demo dataset. Do not run these to build a demo.
- **Stand-in**: writes simulated input (not the real flow), so a later step has data to read. Flagged in the table; the real input comes from a connector, discovery or a user.

**Shared numbers.** Most shared numbers are the two halves of one step (`NN-x.mjs` and `NN-x.server.js`). Two numbers hold two different steps; run them in the order the tables below list them: **08** (`08-hardware-contracts.mjs` creates the drafts, then `08-activate-contracts.server.js` takes them through approval) and **12** (`12-stockroom-models-rules.mjs`, then `12-stock-rules.server.js`).

A `.server.js` file is a background script. It runs through the happy-platform MCP (`SN-Execute-Background-Script`) or another background-script runner, and it is paired with a `.mjs` file where one exists. The `.mjs` file is the REST-side part of the same step, or its verify.

## Hardware Asset Management (HAM)

| Script | Group | Notes |
|---|---|---|
| `01-hardware-models.mjs` | Build | Hardware product models. Run first. |
| `02-hardware-assets.mjs` | Build | Hardware assets (`alm_hardware`) for the models from 01. |
| `03-hardware-cis.mjs` | Build | Links each asset to its CI. |
| `04-library-rows.mjs` | Build | Pair. `04-library-rows.server.js` writes the library rows (REST returns 403). |
| `04-library-rows.server.js` | Build | Background-script half of 04. |
| `05-library-links.mjs` | Build | Links demo models to the content library. |
| `06-model-costs.mjs` | Build | Sets model costs. Updates only. |
| `07-model-lifecycles.mjs` | Build | Internal lifecycle rows. |
| `08-hardware-contracts.mjs` | Build | Warranty, maintenance and lease contracts with rate cards. |
| `08-activate-contracts.server.js` | Build | Takes the 08 drafts through the approval path. |
| `09-expired-contracts.mjs` | Build | Three past-dated contracts. |
| `09-expired-contracts.server.js` | Build | Background-script half of 09. |
| `10-contract-expense-lines.mjs` | Verify | Read-only check of expense lines from 08 and 09. |
| `10-contract-expense-lines.server.js` | Build | Runs the cost processor to create expense lines. |
| `archive/11-cleanup-orphan-rate-card-assets.server.js` | Cleanup / toggle | Deletes 15 orphan rate-card links left by a failed run. |
| `12-stockroom-models-rules.mjs` | Build | Confirms stocked models are linked to the warehouse. |
| `12-stock-rules.server.js` | Build | Stock rules. REST returns 403, so background script. |
| `13-stockroom-settings.mjs` | Build | Stockroom manager and task settings. Edits existing stockrooms. |
| `14-stockroom-activity.mjs` | Verify | Read-only check of stockroom activity. |
| `14-stockroom-activity.server.js` | Build | Schedules work activities and asset audits. |
| `archive/15-cleanup-empty-transfer-orders.server.js` | Cleanup / toggle | Removes three empty transfer orders from a failed run. |
| `16-seed-transfer-orders.server.js` | Build | Seeds and requests transfer orders. Movement is then done through the UI (`scripts/ui/transfer-order-ui.mjs`). |
| `archive/17-remove-direct-staged-data.server.js` | Cleanup / toggle | Removes rows written outside the real flow, with the user's confirmation. |
| `18-disposal-order.server.js` | Build | One disposal order, left in Draft. |
| `19-rma-request.server.js` | Build | One RMA request with three lines. Waits for the assessment task of each line; when the flow ran before the lines were there and made none, cancels it and starts it again with the platform's own functions (that restart is `UNVERIFIED`). |
| `20-loaner-assets.server.js` | Build | Flags stocked assets as loaners (`TAGS` setting, default two Latitude 7450s; `DRY_RUN`, summary line). |
| `21-reclamation-request.server.js` | Build | One reclamation request. |
| `22-shipping-carriers.server.js` | Build | Reference data: carriers. |
| `23-vendor-catalog-items.server.js` | Build | Reference data: vendor catalog items. |
| `archive/24-delete-ritm0010009.server.js` | Cleanup / toggle | Deleted one request item, with confirmation. |
| `archive/25-enable-ham-sourcing-trigger.server.js` | Cleanup / toggle | Switches on the sourcing trigger. |
| `26-distribution-channels.server.js` | Build | Stockroom distribution channels. |
| `archive/27-disable-ham-sourcing-trigger.server.js` | Cleanup / toggle | Switches the sourcing trigger back off (undoes 25). |
| `28-reclamation-dropoff-pickup.server.js` | Build | Two reclamation requests, drop-off and pick-up. |
| `29-disposal-cancel-orders.server.js` | Build | Three disposal orders for the cancel paths. |
| `69-unique-ci-names.server.js` | Build | Gives duplicate-named hardware CIs unique names. Scope: `cmdb_ci_hardware` and its child classes only (includes OT device classes; excludes AI Function / AI digital-asset CIs, which also carry an asset). Class rule: `reference/tables/CMDB_cmdb_ci_and_Classes.md`. |

## Software Asset Management (SAM)

| Script | Group | Notes |
|---|---|---|
| `30-sam-installs.server.js` | Build | Writes installs (`cmdb_sam_sw_install`). REST is denied by ACL. |
| `30-sam-installs.mjs` | Verify | Read-only check of 30. |
| `31-sam-software-models.server.js` | Build | Software models for discovered products. |
| `archive/32-sam-licenses.mjs` | Build (superseded) | Inserted licenses over REST. Superseded by `57-sam-licenses-ui.mjs`. Do not use for new builds. |
| `33-sam-run-jobs.server.js` | Build | Runs the platform's jobs once, on demand. |
| `33-sam-run-jobs.mjs` | Verify | Read-only check of the license position after 30 to 33. |
| `34-sam-reclamation-rules.mjs` | Build | Reclamation rule and its products. |
| `archive/35-sam-usage.server.js` | Build (superseded) | Usage rows (`cmdb_sam_sw_usage`). Note 62 removes these. |
| `36-sam-reclamation-candidates.mjs` | Build | Reclamation candidates, created as on the form. |
| `37-sam-roles-and-lifecycle-log.server.js` | Build | Grants SAM roles and sets lifecycle logging. |
| `38-sam-software-usage.server.js` | Build | Feeds `samp_sw_usage` through the platform's integration. |
| `38-sam-software-usage.mjs` | Verify | Read-only check of 38. |
| `39-sam-eol-request.server.js` | Build | End of Life request, through the platform's class. |
| `39-sam-eol-request.mjs` | Verify | Read-only check of 39 and 40. |
| `40-sam-eol-close-architecture.server.js` | Build | Closes the architecture child tasks. |
| `archive/41-sam-winserver-hosts.server.js` | Build (superseded) | Windows Server host and VM estate. |
| `42-sam-winserver-models.server.js` | Build | Windows Server editions as software models. |
| `archive/43-sam-winserver-licenses.server.js` | Build (superseded) | Windows Server licenses, bought wrong on purpose. Superseded for entry by 57 (UI). |
| `44-sam-winserver-run-jobs.server.js` | Build | Runs the reconciliation once. |
| `probes/45-sam-winserver-perdevice-license.server.js` | Probe | Experiment on the Per Device path. Not part of the demo. |
| `46-sam-properties.mjs` | Build | Turns on the SAM system properties. |
| `probes/47-sam-ire-install-probe.mjs` | Probe | One-CI probe of the third-party IRE install route. |
| `probes/48-sam-sccm-sgc-probe.mjs` | Probe | One-device probe of the SCCM connector. Stand-in input. |
| `probes/49-sam-jamf-tanium-probe.mjs` | Probe | One-device probes of the Jamf and Tanium connectors. Stand-in input. |
| `archive/50-sam-os-and-rehost.server.js` | Build (superseded) | Aligns computer OS with hardware make. |
| `probes/51-sam-sccm-windows-laptop.mjs` | Probe | Repeat of 48 on a Windows laptop. |
| `52-sam-os-verify.mjs` | Verify | Read-only check of 50 and 51. |
| `53-sam-os-choices.server.js` | Build | Adds current operating systems to the OS choice list. |
| `probes/54-sam-entitlement-probe.mjs` | Probe | Probes how entitlement types are built. Creates tagged probe licenses. |
| `probes/55-sam-entitlement-probe-links.mjs` | Probe | Second entitlement probe (related entitlements). |
| `archive/56-sam-probe-cleanup.mjs` | Cleanup / toggle | Removes probe licenses from 54, 55 and the UI tests. |
| `57-sam-licenses-ui.mjs` | Build | Creates the demo licenses through the real Software Asset Workspace flow. Use this for licenses, not 32. |
| `58-sam-estate-weekly-job.server.js` | Build | Runs the weekly estate snapshot once. |
| `59-sam-analytics-indicators.mjs` | Verify | Read-only list of PA indicators from the SAM jobs. |
| `60-sam-pa-jobs.server.js` | Build | Runs the two SAM PA collection jobs once. |
| `61-sam-adobe-user-subscription.mjs` | Build | Adobe user-subscription entitlement and assignments, through the real flow. |
| `archive/62-sam-usage-cleanup.server.js` | Cleanup / toggle | Removes the 86 unused `cmdb_sam_sw_usage` rows written by 35. |
| `63-sam-renewal-contracts.mjs` | Build | Three Adobe software contracts for the renewals calendar. |
| `63-sam-renewal-contracts.server.js` | Build | Takes the 63 drafts through the approval path. |
| `64-sam-okta-subscription-profile.mjs` | Build | Plan and verify for the Okta SSO integration profile. The profile itself is built in `scripts/ui/`. |
| `65-sam-okta-software-model.mjs` | Build | Okta company and software model. |
| `66-okta-run-directory-jobs.server.js` | Build | Runs the Okta profile's directory jobs once. |
| `67-sam-okta-app-entitlements.mjs` | Build | One user-subscription entitlement per Okta app, through the real flow. |
| `68-sam-okta-subscription-activity.mjs` | Build (deviation) | Sets `last_activity` on Okta subscription rows. **Not the real flow** (user's decision, 2026-10-29); the platform does not fill it from the source. |
| `70-sam-advisor-ci-attributes.server.js` | Build | Completes host CI attributes the CMDB SAM advisor counts. |
| `71-sam-advisor-collect.server.js` | Build | Runs the CMDB advisor collection once. |
| `72-sam-server-discovery-attributes.mjs` | Stand-in | Simulates what a Discovery run would write on server CIs. No real Discovery in this demo. |
| `probes/73-sam-sso-user-resolution-test.mjs` | Probe | Confirms how the SSO user resolution job behaves. |
| `probes/75-sam-oracle-probe.server.js` | Probe | Oracle probe A. See `reference/flows/SAM_Oracle_stage_ladder.md`. |

## Oracle probes and stand-ins (SAM)

These scripts (in `probes/` and `archive/`, except 111 at the top level) are the research behind `reference/flows/SAM_Oracle_stage_ladder.md`. Their results are recorded there. Do not run them to build a demo. Stand-ins write simulated collector input.

| Script | Group | Notes |
|---|---|---|
| `probes/76-sam-oracle-nup-client-access.server.js` | Probe | Named User Plus client access rows (probe B). |
| `probes/77-sam-oracle-nup-link-clients.server.js` | Probe | Corrects client access rows (probe C, step 1). |
| `probes/78-sam-oracle-nup-assign-users.server.js` | Probe | Assigns users to client access rows (probe C, step 2). |
| `probes/79-sam-oracle-probe-retire-pp.server.js` | Probe | Sets a Per Processor probe license status. |
| `probes/80-sam-oracle-probe-host2.server.js` | Probe | Second host and Standard edition instance (option 3). |
| `probes/81-sam-oracle-probe-host2-nup.server.js` | Probe | NUP license and client access on the Standard model. |
| `probes/82-sam-oracle-probe-set-license-status.server.js` | Probe | Generalised form of 79. |
| `probes/83-sam-oracle-nup-ee-counts.server.js` | Probe | Sets Enterprise client access counts for the NUP count. |
| `probes/84-sam-oracle-reclamation-inputs.server.js` | Probe | Inputs for a reclamation candidate on an Oracle install (A9). |
| `probes/85-sam-oracle-standard-recent-usage.server.js` | Probe | Recent usage for the Standard install (A9d). |
| `probes/86-sam-oracle-probe-host3-se2.server.js` | Probe | Third host, Standard Edition 2 (socket cap). |
| `probes/87-sam-oracle-probe-host4-ready-candidate.server.js` | Probe | Fourth host, base install for a Ready candidate (A9e). |
| `probes/88-sam-oracle-ready-candidate-inputs.server.js` | Probe | Inputs for a Ready (state 11) candidate (A9e). |
| `probes/89-sam-oracle-probe-se2-edition-string.server.js` | Probe | Edition string that normalises to SE2. |
| `probes/90-sam-oracle-probe-options.server.js` | Probe | Option usage rows (probe D). |
| `probes/91-sam-oracle-probe-option-model.server.js` | Probe | Software model for one Oracle option (D2). |
| `probes/92-sam-oracle-probe-multitenant.server.js` | Probe | Multitenant PDB counts (E1). |
| `probes/93-sam-oracle-probe-multitenant-option.server.js` | Probe | Multitenant option usage row (E1b). |
| `probes/94-sam-oracle-probe-multitenant-pdb-steps.server.js` | Probe | Steps the PDB count (E1c). |
| `probes/95-sam-oracle-probe-option-model-multitenant.server.js` | Probe | Multitenant option model (E1d). |
| `probes/96-sam-oracle-probe-option-resend-usage.server.js` | Probe | Re-sends option feature-usage fields (E1e). |
| `probes/97-sam-oracle-probe-pdb-type.server.js` | Probe | Sets PDB type on PDB CIs (E1f). |
| `probes/98-sam-oracle-probe-multitenant-license.server.js` | Probe | Tags a Multitenant Per Processor license (E1e). |
| `probes/99-sam-oracle-probe-multitenant-inputs.server.js` | Probe | Untried multitenant inputs, one rung at a time (E2). |
| `probes/100-sam-oracle-probe-vmware.server.js` | Probe | VMware soft partitioning (E2). |
| `probes/101-sam-oracle-probe-e2-manual-install.server.js` | Probe | Manual install stand-in for the VMware probe. |
| `probes/102-sam-oracle-probe-reconlevel.server.js` | Probe | Sets the reconciliation level between runs (E2b). |
| `probes/103-sam-oracle-probe-diagnostics-model.server.js` | Probe | Diagnostics Pack software model (D-DIAG). |
| `probes/104-sam-oracle-probe-second-option-host.server.js` | Probe | Second option row on an Enterprise instance (OPT-2). |
| `probes/105-sam-oracle-probe-dba-users.server.js` | Probe | Database user inventory (probe F seeding). |
| `archive/106-sam-oracle-probe-f-delete-user-allocation.server.js` | Cleanup / toggle | Deletes a user allocation created by mistake (probe F). |
| `archive/108-sam-oracle-probe-f-delete-manual-nup-rows.server.js` | Cleanup / toggle | Deletes hand-entered NUP rows (probe F). |
| `probes/109-sam-oracle-probe-insert-path.server.js` | Probe | Insert path for a new host with no allocation (track 1). |
| `probes/110-sam-oracle-glas-standin.server.js` | Stand-in | Simulated GLAS collector output. |
| `111-sam-oracle-audit-reports.server.js` | Build | Creates the Oracle audit report set. |
| `probes/112-sam-oracle-glas-middleware-standin.server.js` | Stand-in | Simulated GLAS middleware input. |
| `probes/113-sam-oracle-glas-weblogic-ire.server.js` | Probe | Retests identification of the simulated WebLogic CI. |
| `archive/114-sam-oracle-glas-weblogic-dedupe.server.js` | Cleanup / toggle | Removes the duplicate WebLogic CI from 113. |
| `probes/115-sam-oracle-multitenant-glas-standin.server.js` | Stand-in | Simulated multitenant GLAS feature-usage input (rung E). |
| `probes/116-sam-oracle-hard-partition-probe.server.js` | Probe | Does partitioning method change Enterprise consumption (rung E). |
| `archive/117-sam-oracle-hard-partition-revert.server.js` | Cleanup / toggle | Reverts the 116 probe value. |
| `probes/118-sam-oracle-hard-partition-detail-standin.server.js` | Stand-in | Second partitioning probe on the GLAS detail table. |
| `archive/119-sam-oracle-hard-partition-detail-revert.server.js` | Cleanup / toggle | Reverts the 118 probe value. |
| `probes/120-sam-oracle-cloud-byol-ire.server.js` | Probe | Cloud BYOL, IRE build step (rung E). |
| `probes/121-sam-oracle-cloud-byol-parents.server.js` | Stand-in | Completes the cloud parent chain. Documented deviation. |
| `probes/122-sam-oracle-cloud-byol-host-standin.server.js` | Stand-in | Azure cloud host and Oracle instance for the BYOL probe. |

## Base data (realistic values on untagged CIs)

Fixes for base data (rows without the source tag), rules in `reference/tables/CMDB_Base_Data_Realism.md`. Background scripts, ES5, with top-level `var DRY_RUN = true;` and `var SCOPE = 'base';` ('base', 'demo' or 'all'). No deletes, no computed fields; bulk updates on base data, so each live run needs the user's confirmation (`reference/instance-notes/source_tag_convention.md`, "Exception: base-data fixes"). Script 69 (unique CI names) is the other base-data fix.

| Script | Group | Notes |
|---|---|---|
| `123-base-cpu-ram.server.js` | Build (base data) | Fill-only CPU and RAM fields on servers and install hosts, deterministic profiles by class, CPU maker and make. Log prefix `BDCPU`. |
| `124-base-os-by-make.server.js` | Build (base data) | Fills a blank OS by class and make; corrects real Macs showing Windows; reports wrong-manufacturer rows. With `ADD_CHOICES = true` it first adds the OS choices those rows need (a new Brazil instance lacks them). The OS phase of 50 without deletes. Log prefix `BDOS`. |
| `125-base-host-env-owner.server.js` | Build (base data) | Fill-only `environment` (name rule) and `assigned_to` (asset, owner, server owner, next free user) on install hosts. Log prefix `BDHOST`. |
| `126-lease-contract.server.js` | Build | One fresh Lease contract as a draft over chosen assets (settings: contract number, tags, day offsets); activation and lease expiration are UI steps. |
| `127-stock-top-up.server.js` | Build (fallback) | One `ITD-HW-` asset of a model, In stock / Available, in a stockroom with no available unit, so a catalog order can be sourced by Consume or Transfer. Idempotent per `TOP_UP_KEY`; skips when the stockroom has stock. Log prefix `STOCKTOPUP`. Declares `real-flow: initial-values install_status,substatus on insert`: it sets the new asset's state as on the asset form and updates nothing. |
| `128-provision-assets.server.js` | Build | The hardware assets one build walks, created fresh for it: `COUNT` assets of a model (`MODEL_NUMBER`), entered as on the asset form either In stock / Available in a stockroom (optionally asset function `loaner`) or In use assigned to a user, with a purchase date `PURCHASED_DAYS_AGO` before the run. Each asset carries `purpose:provision <PROVISION_KEY>#<n>;` in `comments`; a re-run with the same key creates nothing. Used by the Demo Builder's RMA, disposal, reclamation, loaner, lease, laptop refresh and stock order recipes instead of picking demo assets by position. Log prefix `PROVISION`. Declares `real-flow: initial-values install_status,substatus,assigned_to,stockroom on insert`; it updates nothing. Script 126 takes `PROVISION_KEY` in place of `TAGS` to lease the assets made under that key. |
| `129-sam-server-estate.server.js` | Build | The server estate one Microsoft server licensing build needs, created fresh for it, as Discovery would record it: `HOSTS` physical hosts (`ADAPTER` `default`: `cmdb_ci_win_server`; `vmware`: `cmdb_ci_esx_server` members of one `cmdb_ci_vcenter_cluster` under a `cmdb_ci_vcenter`), `VMS_PER_HOST` VMs each (`cmdb_ci_win_server`, `virtual` true) linked by Virtualized by, and installs (`VM_PRODUCTS`, `HOST_PRODUCTS`, `display name|version[|edition[|pattern]]`; edition and `pattern` (sets `created_by_application_pattern`) only for SQL Server, both needed for SQL reconciliation) on each. CIs carry `purpose:estate <ESTATE_KEY>;` in `comments`, installs `instance_key` `itd-estate:<ESTATE_KEY>`; a re-run with the same key creates nothing. Generalises script 41. Used by the Demo Builder's Windows Server edition and SQL Server SA recipes. `ADAPTER` `default` (verified for Windows Server), `nutanix` (copies rlwap2's Discovery layout) or `vmware` (do not use: its installs were not reconciled). Log prefix `ESTATE`. Declares `real-flow: initial-values install_status on insert`; it updates nothing. Verified live on rlwap2 2026-11-23 (default adapter: 1 host, 14 VMs, 15 Windows Server 2022 Standard installs). Record install versions the way the instance already normalizes them: Windows Server 2025 with 10.0.26100 was normalized as `missed`. |
| `130-sam-m365-models.mjs` | Build (probe P1) | Microsoft 365 E5, Copilot, Agent 365, Entra Suite and E7 software models on the model form (driver `ui/sam-create-software-model-ui.mjs`), each with its content discovery map, E7 last so its suite components link; tags `description`. Natural key: discovery map. Creating E5 makes the platform create 124 more component and downgrade models (untagged, platform-made). |
| `131-sam-m365-entitlements.mjs` | Build (probe P2) | Five User Subscription entitlements on the workspace form (driver `ui/sam-create-entitlement-ui.mjs`, `--period Annually`): E5 600, Copilot 400, E7 50, Agent 365 80 (Subscription), E5 200 (From SA); term ends 45 days after the run. Natural key: model + `role:m365-<key>` at the end of `comments`; adopts an untagged record of the same model, type and end date. |
| `132-sam-m365-allocations-recon.mjs` | Build (probe P3) | `allocate`: 23 user allocations on the User Allocations form in three patterns (E7 + Copilot, E5 + Copilot + Agent 365, E5 + Copilot), users from `lib/allocation-targets.mjs`; `recon`: Execute Now on reconciliation and print the positions; `report`: read the latest run. |
| `133-sam-m365-profile.mjs` | Build (mock feed P4a) | Microsoft 365 integration profile "ITAM Demo - Microsoft 365 (mock feed)" on the workspace form (driver `ui/sam-create-m365-profile-ui.mjs`) with PLACEHOLDER connection values (no tenant), reclaim off. Natural key: display name. |
| `134-sam-m365-mock-feed.server.js` | Build (mock feed) | MOCK FEED. Stand-in for Microsoft Graph only: runs `SampO365Admin` import and usage steps with a Graph-shaped REST client stub. Settings (top-level vars, set by the Demo Builder recipe `sam-m365-copilot-e7`): users per licence pattern `E7_COPILOT`, `E7_ONLY`, `E5_COPILOT_AGENT`, `E5_COPILOT`, `E5_ONLY`, `IDLE_COPILOT`, purchased units `PURCHASED_*`. Users are active people from `sys_user` (email names the person; shared mailboxes skipped) in a fixed order; Graph user id = the user's sys_id as a GUID. A run replaces the mocked tenant. Copilot activity goes through the CSV attachment path. Writes the profile's mocked `validate_connection` only; the platform writes subscriptions, discovered users, purchased details, rules and usage. Log prefix `M365MOCK`, ends with `verify: PASS/FAIL`. Defaults (500 users) verified by dry run 2026-11-30. |
| `136-sam-m365-consolidate-allocations.mjs` | Build | Allocates the E5, Copilot and Agent 365 demo licences (role tags) to every mocked-tenant user holding an AGENT_365 subscription, on the User Allocations form (driver `ui/sam-allocate-user-license-ui.mjs`). Without it, reconciliation suite-infers those users' Copilot + Agent 365 as E7 and no Consolidate-to-E7 candidate appears. Idempotent per user and licence. Run by the recipe `sam-m365-copilot-e7` after the feed. |
| `137-currency-display-two-decimals.mjs` | Instance setting | Sets `glide.currency_price.use_all_fraction_digits` to false so currency and price fields display to the nearest penny (`--revert` sets true). Display only; instance-wide, so get the instance owner's OK before `DRY_RUN=0`. Skips when already false or absent; verify reads it back. See `reference/tables/ITAM_Common_Currency_Display.md`. |
| `140-sam-now-assist-usage-refresh.server.js` | Refresh (server side) | Fresh software usage pull for the Now Assist "Evaluate removal candidates" demo products (Visio, Acrobat by default): demo installs with no open candidate get `last_used` = 3 days before the run and the same date goes through `SAMPSoftwareUsageDataSourceIntegration` (as script 38); then `SamReclamationEntityDataUtil().process()`. The agent refuses a product whose newest usage is older than 30 days. Deliberately moves dates on each run (it is the refresh). Log prefix `SAMNAUSE`, verify prints each product's analysis row against the agent's 30-day and 20% checks. See `reference/flows/SAM_Now_Assist.md` 3.1. |
| `141-sam-now-assist-software-cat-item.mjs` | Build | One software catalog item "Microsoft Visio" (`pc_software_cat_item`, $250) on the demo Visio software model, copying the stock "Acrobat" item's catalog, category and "Software Procurement Flow", for the "Help manage software requests" agent. Tag in `meta`; natural key name + tag. The request, RITM and allocation come from the real flow. See `SAM_Now_Assist.md` 3.3. |
| `142-ham-standard-laptop-cat-item.mjs` | Build | "Standard Laptop" hardware catalog item (`pc_hardware_cat_item`) on the Dell Pro 14 demo model, bound to the `sn_hamp` flow Standard Hardware Asset Request, catalog and category from the stock item; deactivates the stock plain "Standard Laptop". Tag in `meta`. See `reference/use-cases/HAM_standard_laptop.md`. |
| `143-ham-standard-laptop-swap-model.mjs` | Build | The yearly change: `MODEL=<model number>` points Standard Laptop at another demo model (model, price, vendor, "Current standard" text). Requests not yet sourced follow the new model (trap in the use-case doc). |
| `144-sam-software-request-check.mjs` | Build | Existing software check for software catalog requests: script include `ITAMSoftwareRequestCheck`, variable set "Software entitlement check" (4 variables, 3 catalog client scripts), async business rule writing the result to the RITM work notes, set linked to Microsoft Visio. Idempotent; re-run updates the scripts in place. See `reference/flows/SAM_software_request_check.md`. |
| `144-sam-software-request-check.server.js` | Build | Background-script half of 144: binds the onChange client script to `sw_requested_for` (`cat_variable`, which a REST write drops). |
| `145-sam-software-check-personas.mjs` | Build | The requesters for the four answers of the check, built through the UI drivers: Visio 2016 Standard model + Per Device entitlement allocated to Angelique Schermerhorn's laptop (version), Lucidchart model + User Subscription allocated to Angelo Ferentz (similar); checks Avery Parbol (same) and Aileen Mottern (none). Needs the signed-in browser. |
| `146-sam-software-cat-items.mjs` | Build | Four software catalog items on demo SAM models (Adobe Acrobat, Microsoft Project, Adobe Photoshop, Lucidchart), copying the stock Acrobat item's catalog, category and Software Procurement Flow; price from the entitlement's cost per right. Tag in `meta`. Script 144 imports the list and attaches the check. |
| `147-sam-software-check-personas-more.mjs` | Build | Version and similar requesters for Adobe Acrobat, Microsoft Project and Adobe Photoshop (six users), built through the UI drivers: three earlier-version models (Acrobat 2017 Standard, Project 2016 Standard, Photoshop CS6) and Lightroom, their entitlements, and allocations; Microsoft Word and Smartsheet use the existing platform models. Needs the signed-in browser. |
| `148-base-user-titles.server.js` | Build (base data) | Job title by department on every active person (586 on rlwap4, dry run 2026-12-07); excludes 38 system/service accounts; clears the leftover `itam-demo-data` marker title on a non-person account. Real titles kept. Bulk update on base users: live run needs the user's confirmation. |
| `149-ham-enterprise-in-use.server.js` | Build | 200 In-use assets on the newer models for the 142 US users (laptop each; desktop for Development, IT, Product Management, Finance), entered as on the asset form; CI renamed `ITD-<type>-<seq6>` and tagged. Marker `purpose:ent-inuse <user>#<slot>;`. |
| `150-ham-enterprise-in-stock.server.js` | Build | 100 In-stock assets over the 9 California stockrooms: 80 Available, 8 Defective, 7 Pending repair, 5 Pending disposal (substate entered on the form). Marker `purpose:ent-stock <room>.<model>.<substate>#<n>;`. |
| `151-sam-enterprise-installs.server.js` | Stand-in | 876 installs of 12 products on the 149 devices, by department (discovery feed stand-in, as script 30). `PHASE` probe/full. |
| `152-sam-enterprise-entitlements.mjs` | Build | 12 subscription entitlements sized for over/under/compliant positions, through the workspace UI (needs the signed-in browser). Dry run lists candidate models and entitlements already on them. |
| `153-sam-enterprise-software-models.mjs` | Build | Seven software models for the enterprise set (Planner and Project, Creative Cloud, Zoom Workplace, Sales Cloud, Alteryx Designer, Box, AutoCAD) through the record form (`sam-create-software-model-ui.mjs`), tagged in `description`. Skips a product that already has a model. Needs the signed-in browser. Run before 152. |
| `154-sam-enterprise-allocations.mjs` | Build | User allocations for the enterprise User Subscription entitlements (Creative Cloud, Sales Cloud, DocuSign, Slack, Box, Zoom), one form submit per user (`sam-allocate-user-license-ui.mjs`, about 17 s each). Users: owners of the devices with the product's installs, or US users by department; capped at the rights (users without a seat are logged). Needs the signed-in browser. |
| `155-base-manufacturers.server.js` | Build (base data) | Finds or creates the five manufacturers script 01 looks up by exact name (Dell Inc., Apple, Lenovo, Hewlett-Packard, Cisco) and turns on Manufacturer and Vendor where they are off. For a new instance. Log prefix `BASEMFR`. Run on an instance that already had all five (2026-12-30, nothing to change); creating one is `UNVERIFIED`. |
| `156-catalog-request-approval.server.js` | Build (base data, instance-wide) | Approver group, two approval rules and the property `glide.approval_engine.sc_request`, only where the instance has no approval workflow and only what is missing. Applies to every catalog request on the instance: a live run needs the user's confirmation. Log prefix `CATAPPR`. `UNVERIFIED`: not run on an instance yet. |
| `157-standard-partners-places.server.js` | Build (standard set) | Trellwood Asset Recovery and Tidemark Leasing (made up; Vendor on, Manufacturer off), carriers UPS and FedEx, the three San Diego region addresses. Log prefix `STDPART`. Run on rlwbz1 (Brazil patch 2) 2026-12-30. See `reference/use-cases/ITAM_standard_demo_set.md`. |
| `158-standard-people.server.js` | Build (standard set, base data) | The 17 named people, seven departments with heads and groups, blanks filled on other people, departments topped up to about 150 people, access for two people, the approver of requests over $1,000. Bulk update on base users: a live run needs the user's confirmation. Log prefix `STDPEOP`. Run on rlwbz1 (Brazil patch 2) 2026-12-30. |
| `159-standard-stockrooms.server.js` | Build (standard set, base data) | Three stockrooms: address, manager, Auto-consume/transfer/purchase, inbound channels. Log prefix `STDROOM`. Run on rlwbz1 (Brazil patch 2) 2026-12-30. |
| `160-standard-laptop-catalog.server.js` | Build (standard set) | Vendor catalog items for `PC14250` and `MBA13-M4` and the "Standard Laptop" request item (the records of 23 and 142, by the same natural keys); turns the plain "Standard Laptop" off. Log prefix `STDCAT`. Run on an instance that already had all three records (2026-12-30, nothing to change); creating them is `UNVERIFIED`. |
| `161-standard-software-models.mjs` | Build (standard set) | Software models for Acrobat, Creative Cloud, Zoom, Slack, Box and Alteryx through the record form, found by name (153 uses sys_ids of one instance). Needs the signed-in browser. Run on rlwbz1 (Brazil patch 2) 2026-12-30: eight models. |
| `162-estate-hardware.server.js` | Build | The stocked estate: a computer for everyone in the seven departments (a desktop as well in four of them) and stock in the two warehouses, entered as on the asset form, insert only. `PART`, `PEOPLE_LIMIT`, `SECOND_COMPUTER`, `STOCK_LEVEL`. Needs the standard set. Marker `purpose:estate-use <user>#<slot>;` or `purpose:estate-stock <room>.<model>.<substate>#<n>;`. Log prefix by part: `ESTLAP`, `ESTDESK`, `ESTSTOCK`, `ESTALL`. Run on rlwbz1 (Brazil patch 2) 2026-12-30 with the default settings: 266 assets. See `reference/use-cases/HAM_stocked_estate.md`. |
| `163-estate-computer-records.server.js` | Build | Names and tags the configuration items the platform made for the assets of 162 (name and comments only), or for those of one build (`MARKER`). Run 124 with `SCOPE='demo'` after it for the operating systems. Log prefix `ESTCI`. Run on rlwbz1 (Brazil patch 2) 2026-12-30; `MARKER` is newer and `UNVERIFIED`. |
| `164-estate-claim-computer.server.js` | Build | Picks one free computer of the stocked estate for a story and adds the marker of script 128 to its comments, so that the story runs on it instead of on a new asset. `CLAIM_KEY`, `NEED` (`loaner`, `broken`, `for_disposal`, `past_life`), `MODEL_NUMBERS`, `STOCKROOM_NAME`, `PREFER_PERSON`. Changes comments only. Log prefix `ESTUSE`. `UNVERIFIED`: not run on an instance yet. See `reference/use-cases/HAM_working_estate.md`. |
| `165-refresh-eligibility.server.js` | Build | Has the platform mark the assets of one model Eligible for refresh: sets the model's `useful_life` to 0, runs `SAMRefreshEligibityCalculator`, puts it back. `MODEL_NUMBER`, `USEFUL_LIFE_MONTHS`. Marks every asset of the model, for good. Log prefix `REFELIG`. `UNVERIFIED`: not run on an instance yet; the same steps were done by hand on rlwbz1. |

## Shared helpers (`scripts/lib/`)

Not runnable steps.

- `servicenow.mjs`: connection and `DRY_RUN` handling. The default is dry run (`DRY_RUN !== '0'`).
- `hardware-set.mjs`, `software-set.mjs`, `allocation-targets.mjs`: the demo data sets the scripts share.

## UI drivers (`scripts/ui/`)

Playwright drivers that move records through the real UI. They open a headed browser, and the user signs in and completes MFA. See `reference/instance-notes/rlwap4_browser_validation.md`.

**Build (writes through the UI, as a user would):**
Record arguments: the HAM drivers (`ham-flow-ui`, `ham-procurement-ui`, `transfer-order-ui`, `ham-sourcing-ui`, `ham-loaner-ui`) take a record number or `sys_id:<id>`; pass sys_id, because record numbers can repeat on an instance.

`change-asset-action-ui.mjs`, `change-step-ui.mjs`, `ham-flow-ui.mjs`, `ham-loaner-ui.mjs` (submits the Loaner Asset Request producer, on the Service Portal where the classic form redirects, prints `ordered: <LAO> <sys_id>`; fills and confirms the order's Reclaim dialog), `ham-procurement-ui.mjs` (`receive ... next 1` takes the next free tag and prints `tags: ...`; every record argument may be `sys_id:<id>`), `ham-refresh-order-ui.mjs` (places a Hardware Asset Refresh Order: list collector via Run filter and the add arrow, or on a portal-redirected release the Assets select2; prints `ordered: <RITM> <sys_id>`), `ham-sourcing-ui.mjs` (Sourcing page in Hardware Asset Workspace: consume, transfer or purchase, then Submit; DRY_RUN on by default), `ham-stock-order-ui.mjs` (prints `request: <sys_id>` after Order Now), `okta-add-app-ui.mjs`, `okta-add-groups-ui.mjs`, `okta-add-people-ui.mjs`, `okta-assign-app-ui.mjs`, `sam-add-relation-ui.mjs`, `sam-allocate-license-ui.mjs`, `sam-allocate-user-license-ui.mjs`, `sam-contract-rate-card-ui.mjs`, `sam-create-entitlement-ui.mjs` (`--pack <rights per pack>` for Microsoft Per Core, `--pack 0` for none), `sam-create-okta-sso-profile-ui.mjs`, `sam-create-oracle-instance-ui.mjs`, `sam-create-resource-value-ui.mjs`, `sam-create-separation-request-ui.mjs`, `sam-create-software-model-ui.mjs`, `sam-eol-close-task-ui.mjs`, `sam-execute-job-ui.mjs`, `sam-guided-setup-ui.mjs`, `sam-link-related-entitlement-ui.mjs`, `sam-run-reconciliation-ui.mjs`, `sam-run-sso-job-ui.mjs`, `sam-set-entitlement-end-date-ui.mjs`, `sam-set-field-ui.mjs`, `sam-set-number-field-ui.mjs`, `sam-update-allocation-ui.mjs`, `sam-update-license-rights-ui.mjs`, `transfer-order-ui.mjs`.

**Session helper:** `ham-impersonate-ui.mjs` starts or ends impersonation through the admin menu (see the impersonation note in the build scripts). `end` also works for employees without roles, who land on the portal (it impersonates the admin back through the UI's own endpoint).

**Ordering as an employee:** `sp-catalog-order-ui.mjs <item> <label> [--order] [--justify "<text>"]` opens a catalog item on the Service Portal as the (impersonated) user, closes the Otto welcome modal, handles the Order Confirmation / Checkout dialog, reads the existing software check when the item has it, and prints `ordered: <REQ> <sys_id>` or `blocked: ...`. Screenshots `captures/<label>.png`.

**Writes a job row or sends email (needs the user's approval each run):** `glas-run-download-ui.mjs`.

**Destructive (deletes or deactivates; confirm first):** `okta-delete-person-ui.mjs` (deactivates one sandbox user), `sam-delete-allocation-ui.mjs` (removes one device allocation).

**Read-only (view or list):** `glas-view-download-ui.mjs`, `okta-list-assignments-ui.mjs`, `okta-list-user-apps-ui.mjs`, `sam-inspect-install-form-ui.mjs`, `sam-open-license-cost-ui.mjs`, `sam-verify-probe-f-ui.mjs` (Probe F records), `sam-view-oracle-reports-ui.mjs`, `sam-view-reclaim-suggestions-ui.mjs`, `sam-view-workbench-oracle-ui.mjs`.

**Stale:** `sam-view-oracle-audit-reports-ui.mjs`. Its four audit reports were deleted on 2026-11-12 at the user's request. It exits unless given `--force`: recreate the reports with `scripts/111-sam-oracle-audit-reports.server.js`, put their new sys_ids in the driver, then run it with `--force`.
