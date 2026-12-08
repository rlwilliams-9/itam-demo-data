Instance release: Australia patch 5b (glide-australia-02-11-2026__patch5bw46-11-07-2026) | Plugin versions: sn_hamp 15.2.0, sn_itam_common 15.1.4 (last read on patch 5a; not read again) | Verified: 2026-11-17 (rlwap4, patch 5b: the sections listed under "Patch 5b status"; the rest from patch 5a, 2026-10-27 to 2026-11-12)

> **Patch 5b status.** Exercised on rlwap4 on patch 5b (2026-11-17, ITAM Demo Builder runs of disposal, reclamation, the stock order, a SAM reclamation candidate and a loaner, all through `ham-flow-ui.mjs`, `transfer-order-ui.mjs` and the procurement driver attached to Playwright's own Chromium): "Setup that worked" (sign-in by the person, `connectOverCDP`, Playwright Chromium not Google Chrome), "Navigating" (classic forms in the shell, inner frame match, buttons by id), and "Driving HAM forms and catalog items". The Hardware Asset Workspace record route was also opened on another patch 5b instance on 2026-11-19 (`rlwap2_patch5b_reverification.md`). **Not re-verified on patch 5b:** "Background scripts and jobs" (MCP tool behaviour), "What was checked in the UI" (a record of 2026-10-27), "Reading Adoption Services guided setups" and "Running a SAM job or reconciliation by UI".

# rlwap4: Validating and Driving the UI with Playwright

General connection and safety rules for any instance: `Connecting_to_an_instance.md`. This note is the rlwap4-specific method and its gotchas.

How the UI was used on 2026-10-27 to check the stockroom data and to move transfer orders through the real flow. The driver is `scripts/ui/transfer-order-ui.mjs`. Why it exists: some platform behaviour (Close Task on a line task, the workspace screens) can only be confirmed in the UI, and demo data must follow the real flow (see CLAUDE.md, "Real flow only").

## Setup that worked

- Playwright was not an MCP tool in the Claude Code session. Playwright 1.64.1 and Chromium were already on the machine (modules under `~/.npm/_npx/<hash>/node_modules`, browsers under `~/Library/Caches/ms-playwright`). Scripts load the module by path (`PLAYWRIGHT_MODULE_DIR`).
- Sign-in is a person's job. The instance asks for a password and an MFA code; only API (OAuth) credentials are held by the scripts, so the browser is opened for the user to sign in, and nothing about the sign-in is stored in the repo. The browser is started with `--remote-debugging-port=9222` and a persistent profile (`.pw-profile/`, gitignored), then later scripts attach with `connectOverCDP`. The signed-in session survived restarting the browser on the same profile.
- **Use Playwright's own Chromium, not Google Chrome** (2026-11-17): a Google Chrome 154 started with `--remote-debugging-port=9222` and the `.pw-profile` folder refuses `connectOverCDP` from Playwright 1.64.1 with "Browser context management is not supported". Start Playwright's Chromium (`launchPersistentContext`, as `transfer-order-ui.mjs serve` does); if 9222 is already taken, use another port and set `PW_CDP` to match (9223 was used).
- A page-side check of "am I signed in" by calling `/api/now/table/...` from the page returns 401 even with a valid UI session. Test sign-in by title or URL instead (a signed-in page reads `Home | Unified Navigation App | ServiceNow`); an earlier title check that treated the MFA page as signed in closed the window early.

## Navigating

- Classic forms open inside the shell: `/now/nav/ui/classic/params/target/<url-encoded path>`, for example `alm_transfer_order_line_task.do?sysparm_query=number=TOLTASK0001050`. The form is in an inner frame whose URL starts with `<instance>/<table>.do`; the outer frame URL also contains the table name, so match the inner one by prefix.
- Buttons by id worked where role-and-name did not: Close Task is `#close_TOL_task`. Typing into form fields timed out on some sections, so values are set through the form's own `g_form.setValue(field, value)` and then Close Task is clicked.
- Workspaces menu (top bar, "Workspaces"): Hardware Asset Workspace lives at `/now/hardwareassetworkspace/home`. A stockroom opens at `/now/hardwareassetworkspace/record/alm_stockroom/<sys_id>`; tabs Details, Task timeline, Inventory insights, Assets, Hardware and more, with a Stock rules panel on the right. Guessed routes such as `/now/hardware-asset-workspace/...` return "Page not found".
- The Inventory insights chart renders very small at about 1300 px wide; use REST reads of `sn_asset_model_and_stockroom` for the numbers.

## Background scripts and jobs

- A script run through the MCP `SN-Execute-Background-Script` tool runs as `system`, so rows it creates have `sys_created_by` = `system`, the same as some base data. Do not use that field to tell build rows from base rows.
- A scheduled job can be run once from a script: `gs.executeNow(<sysauto_script GlideRecord>)`. Used for "Populate model and stockroom data" (sys_id `9d4bdf15ff346e101bd9ffffffffff0f`) after each stock change; it takes a few seconds.
- Syslog timestamps are UTC; the tool prints the trigger time in Pacific time.

## What was checked in the UI

Task timeline and Inventory insights for Southern California Warehouse and San Diego South Warehouse, the order, line and task forms for `TO0010005`, `TO0010008`, `TO0010009`. Screenshots (gitignored): `captures/scw-timeline.png`, `scw-insights.png`, `sdsw-timeline.png`, `sdsw-insights.png`, `ham-ws-home.png`. The Inventory insights tab of San Diego South Warehouse was captured but not read.

## Driving HAM forms and catalog items (2026-10-27)

Driver: `scripts/ui/ham-flow-ui.mjs` (`inspect`, `act`, `rowaction`, `attach`, `shot`). Findings that apply to every HAM form:

- **Save, then close.** Close Task style actions read the saved record. Set fields, click Update (`#sysverb_update`), then the close button; doing both at once fails with "mandatory fields are not filled in".
- **Frame match:** the outer shell frame URL also contains the table name, so match the inner frame by `startsWith(<instance>/<table>.do)`; `.includes()` picks the shell and `g_form` is undefined there.
- **Fields on other tables** are set dot-walked (`hardware_disposal.vendor`, `loaner_order.asset`, `contract_asset.buyout_amount`). Reference fields take a sys_id with `g_form.setValue`, but a field the form fills by client script (RMA task stockroom) discards a different value.
- **Not every action is a button.** Begin lease expiration process is a form link (related links); list actions ("Verify", "Depart", "Dispose") are in the related list's "Actions on selected rows..." select, with select-all ticked through `input.list_allcheckbox` (click needs `force`); the loaner Reclaim button opens a dialog inside the same frame (type the stockroom slowly and click the suggestion; `offsetParent` is null for it, use a bounding box check).
- **Catalog items** open at `com.glideapp.servicecatalog_cat_item_view.do?sysparm_id=<id>`; variables are set with `g_form.setValue(<variable name>, <value>)` in that frame and **Order Now** (items) or **Submit** (record producers, `#submit_button`) clicked. List collectors need **Run filter** and a click on the move arrow.
- **Approvals:** open `sysapproval_approver.do?sysparm_query=sys_id=<id>` and click `#approve`. The driver accepts `sys_id:<id>` as the record key for tables without a number.
- **zsh gotcha:** `set -- $p` does not word-split in zsh; write each call out or use an array.
- **Flow engine lag:** after the last task closes, a stage can lag a minute or two while the engine retries on a mutex ("Failed to get mutex ... scheduling retry"). Read again before concluding it is stuck.
- **Read-back after a background script:** the MCP background script tool returns no output; log a line with `gs.info('HAMWALK ...')` and read it from `syslog` with a query on the message prefix.
- Dates the user types are in the user's time zone and stored UTC.

## Reading Adoption Services guided setups (2026-10-29)

Detail in `reference/flows/SAM_guided_setups.md`. Method notes:

- The debug browser on port 9222 may be on the login page; the user signs in, then scripts attach with `connectOverCDP('http://localhost:9222')` (the older SAM drivers default to 9223). Playwright resolved from `~/.npm/_npx/<hash>/node_modules` (the hash with a `playwright` folder; not every hash has it).
- The Adoption Services UI is shadow DOM: `document.body.innerText` and `querySelectorAll` return nothing. Use `getByText(...).click({ force: true })` and `locator('main').ariaSnapshot()` to read task text.
- The All menu filter ("guided setup") only shows the legacy setups; SAM setups are at `/now/adoptionservices/home`, tab All applications.
- The section drop-down in a setup does not switch section from the driver; use Back then Start on the next section. Opening a section's task list shows every task as In Progress.

## Running a SAM job or reconciliation by UI (2026-11-12)

- `scripts/ui/sam-execute-job-ui.mjs <sysauto_script sys_id>` clicks **Execute Now** on the job form. It needs no `SN_*` credentials, only the signed-in browser (`PW_CDP`, default port 9222). It refuses to click on a login or MFA page and checks the job name when one is given.
- Read the result with REST through the MCP (`samp_reconciliation_result`, `samp_license_metric_result`, `syslog` on the message prefix). Interim rows are blank or 0 for the first few seconds; read again after the job reports completed, and after a second pass.
- The shell used on 2026-11-12 had no `SN_INSTANCE_URL`, `SN_CLIENT_ID` or `SN_CLIENT_SECRET`, so drivers that call the repo's REST helper (`scripts/lib/servicenow.mjs`) cannot run from that shell until the variables are set. The MCP reads work without them.

- **`sam-run-reconciliation-ui.mjs` closes the browser** (2026-12-07): it ends with `browser.close()`, which on a `connectOverCDP` connection to the `transfer-order-ui.mjs serve` Chromium shut the signed-in window, and the driver's REST polling then failed with a network error. The click may or may not have reached the workspace (no new reconciliation result appeared under the click's time); the scheduled daily run later produced the result. Run it last, and expect to sign in again afterwards.
- **Long UI runs** (2026-12-07, script 154, about 400 form submits): the OAuth access token of the REST helper expired after about an hour (HTTP 401) and a REST read once failed with "other side closed". `scripts/lib/servicenow.mjs` now gets a new token on a 401, and script 154 retries reads.

## Ordering as an employee and impersonation (2026-12-02)

- **Playwright copy:** two npx copies were on the machine. `~/.npm/_npx/9833c18b2d85bc59` is a 1.66 alpha whose Chromium (build 1255) was never downloaded, so `launchPersistentContext` failed with "Executable doesn't exist". `~/.npm/_npx/e41f203b7505f1fb` (Playwright 1.64.1) matches the installed `chromium-1248`; use it as `PLAYWRIGHT_MODULE_DIR`.
- **User menu by role, not by position:** the avatar is the button named "<user name>: Available" (other presence words for other users). A fixed coordinate from a 2000px layout missed in a 2056px viewport (device pixel ratio 2). The shell can take close to a minute to render after a navigation; wait for the button.
- **Ending impersonation of an employee:** a user with no roles is sent to the Service Portal, whose user menu has only Profile and Logout, and the workspace avatar never appears. `sys_unimpersonate.do` did nothing. What worked: from a portal page, `POST /api/now/ui/impersonate/<admin sys_id>` with the page's `X-UserToken` (HTTP 201, session back to admin). `ham-impersonate-ui.mjs end` does this.
- **Portal ordering:** see `../tables/ITAM_Common_Service_Catalog_Items.md` ("Ordering as an employee"): Otto welcome modal, Order Confirmation / Checkout on hardware items, classic catalog view unreachable for employees.
- **Classic Source Request on rlwap4:** the Source Request button opens `$source_request.do` in the classic frame (rlwap2 redirects to the workspace Sourcing page). `ham-procurement-ui.mjs transfer` drives it; pass the destination stockroom for employee requests.
- **Save vs Submit on a new record form:** `#sysverb_insert` (Submit) inserts and returns to the previous page, so the new sys_id never shows in the URL; the form's Save (`gsftSubmit(null, g_form.getFormElement(), 'sysverb_insert_and_stay')`) stays on the record. `sam-create-software-model-ui.mjs` uses Save.
