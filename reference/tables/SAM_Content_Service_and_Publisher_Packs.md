Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_samp 1.0.0, sn_itam_samp 4.1.7, sn_itam_contlookup 4.1.1, sn_samp_adobe/citrix/ibm/sap/vmware 1.0.0 | Verified: 2026-10-28

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

# SAM Content Service, content updates and publisher packs (concept)

Extends `SAM_Content_Library.md` (table-level detail, written on the reference instance). Sources: c_SAMContentService, sam-content-updates, content-job-progress, content-search-portal, manage-sam-software-library, sam-publisher-packs, opt-in / spend-detection content service docs; the target instance reads 2026-10-28.

## How content gets to the instance

```mermaid
flowchart LR
  CDS[ServiceNow Content Data Service] -- twice weekly deltas, first run full --> J[cds_client_schedule jobs<br/>Download Software Content ...]
  J --> STG[staging columns on samp_* content tables]
  STG --> A[SAM - Apply latest content changes] --> T[target columns + downstream records]
  A --> AUD[sam_content_audit]
  T --> S[SAM - Create suites for a software model]
  I[Opt-in: unnormalized discovery models, lifecycles, PPNs/DMAPs, processor names, license exception rules] -. SAM Premium Content Upload .-> CDS
```

- **Download:** `cds_client_schedule` (child of `sysauto`, 65 rows on the target instance) per target table. Offline instances use Administration > Manage Software Library (Import Software Library Content File zip; rows in `samp_import_file`, progress in `asset_job_log`). Role `cds_client_admin` for job progress.
- **Apply:** "SAM - Apply latest content changes" moves staged values to target columns, finds transactional data affected, updates it. Content types in an update: categories, discovery maps, normalization suggestions, product classifications, product license exception rules, product names, product types, publishers, suite definitions, model lifecycles, software model suggestions, custom product suggestions, CPE normalization rules. Custom products and custom DMAPs are never changed by updates.
- **Software models** follow content unless the model's **Allow automated content updates** flag is cleared. Lifecycle rows added by content have source "ServiceNow" and can be deactivated, not deleted. Report: Software models with deactivated discovery maps.
- **Audit:** `sam_content_audit` (parent `asset_content_audit`, 43,537 rows on the target instance) records content changes.
- **Content lookup portal** (Store app `sn_itam_contlookup`, needs AI Search `com.glide.ais`): search/browse publishers, products, DMAPs, lifecycles, PPNs; reads `samp_sw_product`, `samp_sw_entitlement_definition` (the DMAP table) and others. First visit shows empty charts until the Historical Data Collection jobs run.

## Opt-in (sharing back)

- Default: **not opted in**. Opt-in at Software Asset > Content Service Setup (sam_admin), with per-KPI toggles: Software Discovery Models (only statuses match-not-found, publisher/partially/manually normalized, and normalized-with-empty-version; ML-normalized models included), Software Model Lifecycles, Part Numbers and Discovery Maps, Processor Names, Product License Exception Rules, Custom Software Products; Software Spend Transactions is separate and off by default.
- Opt-out per record with `exclude_from_content_service` on a discovery model, custom product or custom part number. **For fictional demo software tick it** so nothing is sent off-instance.
- No PII shared. Opt-in state storage table: UNVERIFIED (not located; likely a property or `sys_properties`).
- NSC DOD IL5: download only; submit software content requests manually.

## Custom content (the builder's escape hatch for invented products)

| Table | Label | Parent | Rows | Created by |
|---|---|---|---|---|
| `samp_custom_sw_publisher` | Custom Software Publisher | `samp_sw_publisher` | 0 | User/UI |
| `samp_custom_sw_product` | Custom Software Product | `samp_sw_product` | 0 | User (License operations > Content > Custom software products): publisher, product, subscription software, product type (Child, Driver, Licensable, Not Licensable, Patch, Unknown), UNSPSC classification, active, exclude from content service. Immediately usable by normalization and reconciliation. If not excluded, a content request goes to ServiceNow and a later content update maps the product |
| `samp_custom_sw_product_definition` | Custom Part Number | `samp_sw_product_definition` | 0 | User (Administration > Custom Part Numbers): publisher part number, entitlement definition (DMAP), license type (Full/Upgrade), license metric, exclude flag. Resolves "Publisher Part Number not found" import errors |
| `samp_sw_license_metric_custom` | Custom License Metric | `samp_sw_license_metric` | 0 | User or script (custom metrics run in reconciliation when `recon.enablecustommetrics`) |
| `samp_sw_part_number_suggestion` | Part number suggestion | none | 0 | Job "SAM - Find Product Definition Suggestions" after a content update finds a content PPN/DMAP matching a custom one (needs non-excluded custom PPNs). sam_admin accepts: entitlements get the content PPN, downgrade rights overwritten, model DMAP replaced, custom suite components and lifecycles overwritten |
| `samp_sw_product_rel_parent_child` | Software Product Parent-Child Relationship | none | 0 | User (sam_admin, Content > Parent-Child Relationship). `parent_product` (mandatory, ref `samp_sw_product`), `child_product` (empty = blanket for all products of the parent's publisher), `active`, `exclusion` (carve a child out of a blanket). Child inherits lifecycle dates only in `sam_sw_product_lifecycle_report` (5 rows), not in `sam_sw_product_lifecycle`, and only if the child has no dates of its own |

Matching a custom product to ours: normalization finds it through pattern rules or manual normalization; there is no auto-match for names the content library does not know.

## Publisher packs

Seven add-on plugins (request from ServiceNow; installed on rlwap4): Adobe `com.sn_samp_adobe`, Citrix `com.sn_samp_citrix`, IBM `com.sn_samp_ibm` (also Red Hat Enterprise Linux), Microsoft `com.snc.samp.microsoft`, Oracle `com.snc.samp.oracle`, SAP `com.sn_samp_sap`, VMware `com.sn_samp_vmware`; plus Engineering `com.sn_samp_eng_app`. Each adds publisher-specific license metrics (metric group) and reconciliation logic; each has Software Publisher Analytics dashboards. Pack properties (IBM region, RHEL threshold, Windows Server threshold 4.59, Oracle recon level and host affinity, Citrix license period 90 days) are listed in `SAM_Overview_and_Administration.md` and `rlwap4_sam_baseline.md`. Rlwap4 inventory: Microsoft/Oracle packs are not listed as separate entries in the inventory line (windows server licensing runs via `sn_itam_samp`, see `SAM_Windows_Server_Licensing.md`); Oracle pack presence UNVERIFIED.

## Demo-data levers

- Builder creates: nothing in the six content tables. For invented products create `samp_custom_sw_product` (publisher via `samp_custom_sw_publisher` or `core_company`), with `exclude_from_content_service` true.
- Platform produces: all downloaded content, audit rows, suggestions.
- Needed for content to matter: content jobs have completed (the target instance: yes, ~580k products); real vendor names in install strings so wide-net/product maps match (see normalization doc).
- Phase-wise rollout (`samp_published_products`) is a presentation filter: needs property true plus rows; reconcile afterward.
