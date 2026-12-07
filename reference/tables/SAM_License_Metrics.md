Instance release: Australia patch 5a (glide-australia-02-11-2026__patch5aw42-10-08-2026_10-13-2026_1247) | Plugin versions: sn_itam_samp 4.1.7, sn_samp 1.0.0 | Verified: 2026-10-29 (rlwap4: structure, mandatory flags and counts re-read; first written from rlwap2 on 2026-10-22)

> **Possibly stale (checked 2026-11-16):** rlwap4 now reports Australia patch 5b. This doc was verified on patch 5a. Re-verify before relying on it.

# SAM License Metrics and Metric Groups

Instance the target instance (re-read 2026-10-29; first written from the reference instance on 2026-10-22), read-only. Row counts are the target instance and drift as other builds run. Content-style lookup tables; a build references them, it does not create them.

## Tables

| Table | Label | Parent | Scope | Rows |
|---|---|---|---|---|
| `samp_sw_license_metric` | License Metric | none | global | 172 |
| `samp_sw_metric_group` | Metric Group | none | global | 13 |

No mandatory fields on either (verified on rlwap4 2026-10-29); the child `samp_sw_license_metric_custom` (0 rows) has one, `table_source`. `samp_sw_license_metric` has a `sys_class_name` (custom metrics: `samp_sw_license_metric_custom`, a child table, verified on rlwap4).

## samp_sw_license_metric (own fields)

| Field | Type | Reference | Notes |
|---|---|---|---|
| `name` | translated_text | | Label, e.g. "Per Named User". **Not unique:** "Per Core" appears twice (value `per core` and `per core for redhat`). |
| `value` | string | | Internal key, e.g. `per named user`, `per processor for oracle`. Prefer this over `name` when matching. |
| `metric_group` | glide_list | `samp_sw_metric_group` | A metric can belong to several groups. |
| `entitlement_type` | string | | Seen: `workstation`, `user`, `other`. |
| `rank_allocated`, `rank_unallocated` | integer | | Ordering when reconciliation chooses between metrics; blank on some. |
| `description` | translated_text | | |
| `script` | script | | Calculation hook (not read). |

Sample (first 25 of 169 on the reference instance): Per Named User (`per named user`, user, rank 4000/4010), Per Named Device (`per named device`, workstation, 4020/4030), Per Core (4050), Per Processor (Oracle), Server (Per Server) (Microsoft), Per Core (with CAL), PVU Sub-capacity, Named User (SAP), Authorized User Value Unit (IBM), Resource Consumption, Sensor Subscription.

## samp_sw_metric_group

One own field: `name`. Rows on the target instance: Common, Microsoft, Oracle, IBM, SAP, Adobe, Citrix, VMware, Red Hat, CrowdStrike, Consumption, Subscription, Custom.

## Where metrics are used

- `alm_license.license_metric` references `samp_sw_license_metric` (mandatory there); see `alm_license_Table_Reference.md`. That doc lists `metric_group` on `alm_license` as a reference to `samp_sw_metric_group`; not re-checked.
- `samp_sw_product_definition.license_metric` carries the content-library default metric (see `SAM_Content_Library.md`).
- `samp_license_metric_result.license_metric` records the metric a result was calculated for.

## How populated

Metrics and groups arrive with content (SAM content download; SAP license metrics have their own download job). No job a demo needs; no build creation. A build looks up by `value`.

## Restamp notes (rlwap4, 2026-10-29)

- 172 metrics, 13 groups. The group "Concurrent Licenses" listed for the reference instance is not on rlwap4.
- `entitlement_type` values on the target instance: `other` 126, `workstation` 30, `user` 16.
- "Per Core" appears four times on the target instance, not twice: values `per core`, `per core for redhat`, `per core for microsoft` and one with an empty value. Match on `value`, and note the workspace license form offers only `Per Core` and `Per Core (with CAL)` for a Windows Server model (see `../../manifests/software-asset-management.md`).
- Own fields re-read and unchanged: `name`, `value`, `metric_group`, `entitlement_type`, `rank_allocated`, `rank_unallocated`, `description`, `script`.

## Metrics the workspace entitlement form offers, by model publisher (rlwap4, patch 5b, 2026-12-07)

Read on the Software Asset Workspace "Create entitlement" standard form, License type Subscription, by typing into License metric (nothing saved; probe in the session that built script 152). The list depends on the software model's publisher:

| Model (publisher) | "Per" offers | "User" offers |
|---|---|---|
| Microsoft Visio Online (Microsoft) | Per Core, Per Device, Per Core (with CAL), Per Processor, Per User | User Subscription, User CAL |
| Adobe Systems Acrobat (Adobe Systems) | Per Device, Per User | User Subscription |
| Alteryx Designer (Alteryx), Autodesk AutoCAD (Autodesk) | Per Device, Per Core, Per Named Device, Per Named User, Per Processor, Per User | User CAL, User/Device CAL |
| Zoom Workplace (Zoom Communications), Box (Box), Slack (salesforce.com) | none | User Subscription only |

Trap: for SaaS-classified publishers (Zoom, Box, Slack here) the only metric is User Subscription, whose consumption comes from user allocations or a subscription integration (SSO, direct), never from installs. Installing their desktop clients does not consume an entitlement.

Total cost on a Subscription entitlement is not rights x unit cost: Sales Cloud 55 x 1,980 showed 109,198.36, Alteryx 15 x 5,195 showed 78,138.49 (start 200 days before, end 165 days after the run). `UNVERIFIED` how the platform derives it (proration by days or currency rounding).
