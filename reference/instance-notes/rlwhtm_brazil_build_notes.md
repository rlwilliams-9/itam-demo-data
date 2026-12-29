Instance release: Brazil patch 1 (glide-brazil-08-25-2026__patch1-09-21-2026_10-05-2026_1244) | Plugin versions: not read (sys_store_app not readable as admin over session REST) | Verified: 2026-11-25

# rlwhtm (Brazil patch 1): first ITAM Demo Builder build

The first build on rlwhtm. `rlwhtm_seeded_data.md` (2026-11-16) described it as reference-only; on 2026-11-25 the user chose to build the laptop refresh here.

## REST access roles

- rlwhtm has **no role `snc_basic_auth_api_access`**. `sys_user_role` holds only `snc_platform_rest_api_access` (created 2017). After the user added it to `admin` and signed in again, session REST reads worked.
- A session signed in before the role was added kept failing every read until the user signed in again.
- The ITAM Demo Builder preflight now requires only the REST roles the instance defines.

## Laptop refresh run (ITAM Demo Builder `ham-laptop-refresh` 0.5.0, run 20261125172300-a7c7ab42)

What the run built (all through the builder, tagged):
- the 22 demo hardware models (script 01) with costs (script 06; Dell Pro 14 at 1400) and the vendor catalog items (script 23);
- two aged Latitude 7450 laptops assigned to `aaron.price` (script 128), and two refresh orders from the catalog.

What the platform did:

| Order | RITM | Price | Result |
|---|---|---|---|
| order-a (target waiting for approval) | RITM0010115 / REQ0010037 | $1,400 | Stage Waiting Approval; request approval Requested for the three members of Catalog Request Approvers > $1000 (Eric Schroeder, Casey Kuhn, Maria Davies). Check passed. |
| order-b (target fulfillment) | RITM0010116 / REQ0010038 | $1,400 | Approved as Eric Schroeder (the other two became No Longer Required). The RITM then stayed at stage **Request Approved** with no `flow_context` and no Source Request Items task; the run failed after two 300-second waits. |

RITM0010116 itself has **no approver**: no `sysapproval_approver` or `sysapproval_group` row on the RITM, only the three on its request. Its history shows one change at 09:27:14 by admin (the request approval): `approval` not requested to requested, `stage` waiting_for_approval to request_approved. Its **Hardware Asset Refresh Flow** context was created at 09:26:48, when the order was placed, and is still Queued. That flow is what handles the RITM's own approval (on the Australia instances it skips its placeholder approval and moves the RITM to fulfillment, `../flows/HAM_stage_ladders.md`, "Catalog flows" step 3), so with the flow queued no RITM approver exists and the stage stays at request_approved. Do not add an approver by hand: on Australia that changed nothing for the flow.

Why: every recent `sys_flow_context` on rlwhtm was **Queued** (the oldest from 09:03 instance time that day, including timer triggers), so the item's Hardware Asset Refresh Flow never started. The flow engine was not processing contexts. Cause `UNVERIFIED`. Until it runs flows, no catalog order on rlwhtm can pass request approval. **Read again 2026-12-29 (read-only):** still so for catalog orders. The newest `sys_flow_context` rows for `sc_req_item` and `sc_request` (2026-12-07) are Queued and were never updated, and timer-trigger contexts from the last 24 hours are Queued too, while scheduled-job contexts from the same hour are Complete. So some flows run and catalog flows do not. A usable test is `state=QUEUED` with `sys_created_on` between 24 hours and 15 minutes ago; how many such rows a healthy instance has is `UNVERIFIED`.

## Traps

- **Task numbers repeat.** `SCTASK0010021` and `SCTASK0010022` are 2024 "Source Request Items" tasks whose request display values match the new REQ0010037 and REQ0010038. Look tasks up by request sys_id, never by number.
- **Session after a role change:** sign in again before re-running the preflight.

## Left on the instance

Tagged: 22 models (now costed), the vendor catalog items, two aged laptops, and two open refresh orders (RITM0010115 at Waiting Approval, RITM0010116 at Request Approved). Order-c was not placed.
