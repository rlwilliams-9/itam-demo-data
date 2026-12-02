Instance release: Brazil patch 2 (glide-brazil-08-25-2026__patch2-10-22-2026_11-03-2026_2245) | Plugin versions: not read | Verified: 2026-12-02

# rlwbz1 (Brazil patch 2): first ITAM Demo Builder build, and where the laptop refresh stopped

The first build on rlwbz1, a new instance with no ITAM demo data. The recipe was `ham-laptop-refresh` 0.5.0, target stage waiting for approval, run through the ITAM Demo Builder. The reference data built correctly after three base-data fixes. The order step could not run: the order driver does not reach the catalog form on this release, and no other user route starts a refresh for a demo asset. This doc records both, so a later build on a new or Brazil patch 2 instance does not rediscover them.

## What the run produced

| Step | Result |
|---|---|
| Demo hardware models (script 01) | 22 models after the manufacturer fix below; the first attempt created 17 and failed 5 |
| Model costs (script 06) | 22 updated, verify passed |
| Vendor catalog items (script 23) | created for the MacBook Air 13-inch (M4) and Dell Pro 14 |
| Aged laptop (script 128) | one Latitude 7450, In use, assigned to a user, created and verified |
| Refresh order (`ham-refresh-order-ui.mjs`) | **failed:** `catalog item frame not found`. No order was placed |

## 1. A new instance lacks the manufacturers the model script looks up

| What the preflight or script said | Cause on a new instance | What fixed it |
|---|---|---|
| Preflight, vendor catalog items: `core_company: found 0` for the vendor Dell Inc. | The instance had no company named `Dell Inc.` | Created the company |
| Script 01: `manufacturer "Apple" not found` for the five Apple models | `Apple` existed but with **Manufacturer** off; script 01 filters `core_company` on `manufacturer=true` | Set Manufacturer on the existing company |
| Script 01 would fail the same way for `Lenovo`, `Hewlett-Packard`, `Cisco` | The instance had `Hewlett Packard` and `Cisco Systems`, not the exact names script 01 uses, and no Lenovo | Created the three companies |
| Preflight, assigned user: `aaron.price` not on the instance | The recipe default user is a user on the reference instances only | The builder offers "use <a user on this instance>" and rebuilds the preview |

- Script 01 matches manufacturers **by exact name** and requires `manufacturer=true`. Names it uses: `Dell Inc.`, `Apple`, `Lenovo`, `Hewlett-Packard`, `Cisco`.
- The four companies were created with Manufacturer and Vendor on, tagged `source:itam-demo-data` in the company notes. The existing Apple record was changed (one field) and carries no tag.
- The companies were created through the signed-in browser session, not by a repo script, because no building block creates companies. **Open gap:** a base-companies building block (an idempotent script that finds or creates the five manufacturers by name, sets Manufacturer and Vendor, and tags new rows) so a fresh instance passes the preflight without hand fixes.
- The builder's preflight reported the Dell vendor gap and the user gap before anything ran, but not the manufacturer flags. That surfaced only when script 01 ran.

## 2. The classic catalog item page redirects to a portal

Observed on rlwbz1 (read-only, 2026-12-02), item "Hardware Asset Refresh Order":

- `com.glideapp.servicecatalog_cat_item_view.do?sysparm_id=<item>` answers **HTTP 302** to `/catalog?id=sc_cat_item&sys_id=<item>`.
- Adding `v=1` or `sysparm_no_redirect=true` makes no difference. Opening it through `nav_to.do` also ends on the portal page (the classic shell frames the portal).
- `/catalog` is the Service Portal **Legacy Catalog** (`sp_portal`, URL suffix `catalog`). The default portal on the instance is Employee Center (`esc`).
- The item itself is active and has `hide_sp` false, so the redirect is not item configuration.
- No `glide.sc.*` property read (`glide.sc.sp.twostep` is true; the others were builder and category settings) names this redirect. No `sys_properties` row matched `catalog_item_view` or `legacy` with `catalog`. The cause is `UNVERIFIED`.
- **It is not true of every Brazil instance.** The same driver placed this order through the classic frame on a Brazil patch 1 instance on 2026-11-25 (`rlwhtm_brazil_build_notes.md`). Whether the redirect comes from patch 2 or from this instance's configuration is `UNVERIFIED`.

Effect: `scripts/ui/ham-refresh-order-ui.mjs` finds the page by the URL of the classic frame (`itemFrame`), reads the list collector by its classic ids and clears its default condition. On a redirected instance the frame does not exist, so the driver stops with `catalog item frame not found (page is .../catalog?id=sc_cat_item&sys_id=...)`.

## 3. The portal form cannot offer a demo asset

The portal page (`/catalog?id=sc_cat_item&sys_id=<item>`) renders the same item with these fields (ids as seen):

| Field | Portal control | Notes |
|---|---|---|
| Type of refresh (`type_of_refresh`) | choice, default Single model | |
| Location (`location`) | reference | optional |
| Replacement model (`replacement_model`) | reference, select2 (`#s2id_sp_formfield_replacement_model`) | Searches the model's **display name from its start**: `Dell Inc. Dell Pro` finds the Dell Pro models; the model number (`PC14250`) and `Dell Pro` alone find nothing. Setting it works. |
| Assets (`assets`) | **multi-select reference** (`#s2id_sp_formfield_assets`) | No "Lookup using list" control and no filter editor |
| Submit | button | A popup (Otto introduction, **Got it**) covers the form on first load |

- The Assets field applies the item's qualifier, which lists only assets with `eligible_for_refresh` true. A search for the demo laptop's tag returns "No matches found".
- `eligible_for_refresh` is computed, never written. The weekly job **SAM - Calculate Asset Refresh Eligibility** (`SAMRefreshEligibityCalculator`) sets it true where the asset's `sys_created_on` is older than the model's `useful_life` in months (36 for the demo Latitude 7450; the purchase date and install date are not used). Read in full on this instance; the same as `HAM_stage_ladders.md`, "Refresh order: placing it from the catalog".
- A demo asset created in the build is minutes old, so it can never qualify. Zero assets on the instance were eligible when read.
- The classic collector let the driver delete its default condition and load the asset anyway. The portal gives no such route, so **an order for a build-created asset cannot be placed from the portal**.
- Running the eligibility job would not help (the asset is too new) and would set the flag on every older asset on the instance. It was not run.

## 4. No other user route starts a refresh

Checked read-only on the target (2026-12-02):

- **Hardware Asset Workspace, asset record page:** the More actions menu holds Create attestation, Delete Asset Only and Delete. The record tabs (Details, Contracts, Asset Warranties, RMA, Fixed Assets, Device Allocations, Assets, Expense Lines, Inventory availability, AssetLifecycle, Asset TCO, Asset task time summary, Attachment) hold no refresh action. The workspace's top-level pages are Hardware asset overview, Asset analytics, Inventory, Asset estate, Model management, Procurement, Contract management, Success portal and Asset operations (their contents were not read).
- **UI actions on `alm_hardware`, `alm_asset` and `sn_hamp_hw_refresh_line`:** none starts a refresh. The only refresh-named one on these tables is Cancel on a refresh line.
- **Refresh tables:** `sn_hamp_hw_refresh_line`, `sn_hamp_hw_refresh_line_task`, `sn_hamp_ztr_refresh_model`. Refresh lines are created by platform business rules (`HAM_flows.md`, "Refresh line"), not by a user.
- **Zero Touch Asset Refresh Flow:** an unpublished draft (`HAM_flows.md`).
- Inserting a refresh order or line directly would be a shortcut that the real-flow rule forbids. It was not done.

## Open: how to place a refresh order on a redirected instance

`UNVERIFIED` until walked. Candidates, in order of how much real flow they keep:

1. **A different instance.** Place refresh orders where the classic page is not redirected (rlwap4 and rlwap2 on Australia patch 5b; rlwhtm on Brazil patch 1 placed one).
2. **Find out why this instance redirects**, for example by comparing the page routing or portal settings with an instance that does not. A property or setting that restores the classic view would let the existing driver run unchanged.
3. **A portal mode in the driver**, only together with an asset the portal offers: an asset whose model has a short `useful_life` or whose record is older than the useful life. A build cannot back-date `sys_created_on`, so this needs existing old assets, not build-created ones.

## Left on the instance

Tagged: the four companies (notes) and the 22 models with costs, the vendor catalog items, and one aged laptop assigned to a user. Untagged change: the existing Apple company now has Manufacturer on. No refresh order exists. The ITAM Demo Builder run is marked failed at the order step and can be resumed once an order route exists.
