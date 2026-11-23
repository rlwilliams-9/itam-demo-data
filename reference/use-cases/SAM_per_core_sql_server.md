Instance release: Australia patch 5b (glide-australia-02-11-2026__patch5bw46-11-07-2026_11-11-2026_0042) | Plugin versions: sn_samp 1.0.0, sn_itam_samp 4.1.5, sn_sam_workspace 11.0.15 (plugin inventory) | Verified: 2026-11-23

# SAM use case: Microsoft SQL Server Per Core compliance

A server software story for the Software Asset Workspace. One SQL Server edition is over-licensed on Per Core and another is under-licensed with a true-up. Both positions are computed by the platform's reconciliation from the servers' core counts.

## Narrative for the ITAM Demo Builder planner

Paste this into the builder's "Or describe it" box. It is written for the planner, which picks the recipe and settings from it.

```text
Server software compliance review for Microsoft SQL Server ahead of a vendor audit, licensed Per Core.

The demo opens in the Software Asset Workspace on the Microsoft publisher. The database platform team
over-bought core licences for SQL Server 2017 Enterprise during a consolidation project:
"Microsoft SQL Server 2017 Enterprise" should show as over-licensed, with Per Core rights to spare
and no unlicensed installs, so we can talk about reharvesting cores or trimming the next renewal.
Add a small top-up of 5 cores in 2-core packs at about 7,500 per core.

At the same time, application teams have been spinning up SQL Server 2019 Enterprise VMs without
going through procurement: "Microsoft SQL Server 2019 Enterprise" should show as under-licensed on
Per Core, with unlicensed installs and a true-up cost on the publisher's position, even after a
recent purchase. Buy cores in 2-core packs at about 7,500 per core, leaving it short.

Use the Per Core metric with license packs of 2. Run license reconciliation so the platform computes
both positions from the servers' core counts, not entered by hand.
```

## What it builds

- **Recipe:** ITAM Demo Builder `sam-publisher-position` 1.2.2 or later. Settings:
  - publisher Microsoft;
  - metric Per Core, `pack_size` 2;
  - over-licensed product Microsoft SQL Server 2017 Enterprise, surplus 5;
  - under-licensed product Microsoft SQL Server 2019 Enterprise;
  - unit cost about 7,500.
- **Steps:** each entitlement is created and published on the Software Asset Workspace form (`scripts/ui/sam-create-entitlement-ui.mjs ... "Per Core" ... --pack 2`). Then reconciliation runs with Execute Now on the job form (`scripts/ui/sam-execute-job-ui.mjs`). The over-licensed entitlement is created first, then the under-licensed one, and reconciliation runs last.
- **Sizing:** rights are sized from the platform's last reconciliation, not the install count. See "Per Core entitlements: how many rights to buy" in `../tables/SAM_Entitlement_Records.md`.

## Prerequisites

1. Both products exist as software models of the Microsoft publisher, with installs on servers that carry core counts (`cpu_count`, `cpu_core_count`).
2. Each product already has a Per Core entitlement and a completed reconciliation, so `samp_license_metric_result` has a Per Core row for it. The recipe reads cores consumed and rights owned from that row.
3. The SAM plugins and the Software Asset Workspace (`sn_samp`, `sn_itam_samp`, `sn_sam_workspace`), a SAM admin or admin user, and the job "SAM - Software License Reconciliation".

## What the platform shows afterwards

- **SQL Server 2017 Enterprise:** rights to spare on every Per Core row, and no unlicensed installs.
- **SQL Server 2019 Enterprise:** unlicensed installs and a true-up cost on at least one Per Core row.

The build promises those directions, not exact numbers. Reconciliation writes **one Per Core result row per entitlement group** (the existing entitlements and the new one), and the cores consumed move between reconciliations. So "short by exactly N cores" cannot be built. The narrative asks only for "rights to spare" and "unlicensed installs with a true-up", which is what the recipe's checks test.

## Traps

- **Windows Server is not part of this story.** Windows Server Per Core is licensed on the physical host (see `../tables/SAM_Windows_Server_Licensing.md` and `../tables/SAM_Software_Assurance.md`). An estate where Windows Server runs only on VMs with no host gives no Windows Server Per Core position. SQL Server Per Core works on VMs without allocation.
- **Pick the exact metric.** The form's metric picker is a contains search: "Per Core" lists "Per Core (with CAL)" first. The driver picks the exact option. An entitlement on the wrong metric creates its own result and pulls installs onto it.
- **Reconciliation must start after both entitlements are published,** or the positions do not include them.
- **Re-running on the same instance buys nothing new.** The recipe skips a product that already has a source-tagged entitlement it made, and only reconciles. Remove the earlier build's entitlements with the builder's Undo first to buy again.
- **Unit price:** about 7,500 per core is close to SQL Server Enterprise list price per core. A 2-core pack is two rights at that price each.

## Verified

- A build on these two products, with surplus 5 and a 12-core shortfall, completed on 2026-11-23. The over-licensed product showed rights to spare on both Per Core rows. The under-licensed product showed unlicensed installs and a true-up on its existing row, with a few rights to spare on the new row. Records and figures: `../instance-notes/rlwap2_patch5b_reverification.md` (SAM Per Core section).
- **Planner check (2026-11-23):** the narrative above, pasted as it is, gave one build of `sam-publisher-position`, with nothing rejected or uncovered. Settings:
  - publisher Microsoft, metric Per Core, `pack_size` 2;
  - SQL Server 2017 Enterprise over-licensed, surplus 5, unit cost 7500;
  - SQL Server 2019 Enterprise under-licensed, unit cost 7500, shortfall left at the recipe default (10).

  Its stated assumptions:
  - the publisher name is "Microsoft";
  - the 5-core top-up rounds up to 6 cores;
  - the default shortfall applies;
  - both products need an earlier Per Core entitlement and reconciliation result.

  The read-only preview passed with 5 planned writes. On an instance where this story was already built, both creates show "skip (exists)", and the run only tags and reconciles.
- **Planner build run live (2026-11-23, recipe 1.2.2):** on an instance where the story was already built, the run created and updated nothing: 7 steps were skipped, both entitlements were found by their source tag, and the latest reconciliation, started after the entitlements, was reused. All 10 checks passed. The over-licensed product had 2 Per Core rows with rights to spare and none with unlicensed installs. The under-licensed product had 1 row with unlicensed installs.
- `UNVERIFIED`: why reconciliation splits Per Core results by entitlement group, and why consumption rises after a new entitlement. A 1.2.2 run that buys new entitlements and then runs its own reconciliation has not been done yet (on a fresh instance, or after removing these entitlements with Undo).
