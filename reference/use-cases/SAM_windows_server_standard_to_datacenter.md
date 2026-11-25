Instance release: Australia patch 5b (glide-australia-02-11-2026__patch5bw46-11-07-2026_11-11-2026_0042) | Plugin versions: sn_samp 1.0.0, sn_itam_samp 4.1.5, sn_sam_workspace 11.0.15 (plugin inventory) | Verified: 2026-11-25

# SAM use case: Windows Server host licensed with Standard, where SAM recommends Datacenter

A Windows Server story for the Software Asset Workspace. A physical host runs many Windows Server VMs on one set of Standard core licences. SAM's Microsoft core license optimization recommends Datacenter as the cheaper edition. A Datacenter licence bought with Software Assurance, whose SA term ends soon, adds the SA and renewal angle.

## Narrative for the ITAM Demo Builder planner

Paste this into the builder's "Or describe it" box.

```text
Windows Server licensing review for a virtualization host ahead of a Microsoft true-up.

The demo opens in the Software Asset Workspace on the Microsoft publisher. The infrastructure team
licensed a two-socket, 32-core Windows host with one set of Windows Server 2022 Standard core
licences, bought as Perpetual without Software Assurance, and then kept adding VMs to it: the host
now runs 14 Windows Server 2022 Standard VMs. The Microsoft core license optimization should show
the host licensed with Standard today and recommend Windows Server 2022 Datacenter as the cheaper
way to license it, with the potential savings.

The organisation also owns a small Windows Server 2022 Datacenter licence bought as Perpetual +
Software Assurance, and its SA term ends in about 45 days, so we can talk about what lapses with
SA (new version rights, licence mobility, per-VM licensing) and the renewal decision.

Run license reconciliation so the platform computes the position and the recommendation.
```

## What it builds

- **Recipe:** ITAM Demo Builder `sam-windows-server-edition` 0.2.0 or later, with its defaults:
  - Windows Server 2022, installs recorded with version `2022`;
  - host 2 x 16 cores, 14 VMs of 4 cores;
  - Standard: 32 cores Perpetual at 74 per core, in 16-core packs, allocated to the host;
  - Datacenter: 16 cores Perpetual + SA at 423 per core, SA started 1050 days ago and ending in 45 days.
- **Servers:** script `129-sam-server-estate.server.js`, `ADAPTER` `default`. A physical `cmdb_ci_win_server` host and VMs Virtualized by it, each with a Windows Server 2022 Standard install.
- **Licences:** created and published on the Software Asset Workspace form (`scripts/ui/sam-create-entitlement-ui.mjs`). The Standard cores are allocated to the host on the Device Allocations form (`scripts/ui/sam-allocate-license-ui.mjs`).
- **Reconciliation:** Execute Now on the job form (`scripts/ui/sam-execute-job-ui.mjs`).

## Prerequisites

1. Software models for the version's Standard and Datacenter editions, or content definitions to create them from (the recipe creates missing ones on the model form).
2. A discovery model for the install's display name and version that the instance already normalizes to the Standard model. Check `cmdb_sam_sw_discovery_model` for `Microsoft.Microsoft Windows Server <version> Standard.<install version>` with status normalized.
3. The Microsoft publisher pack, SAM plugins and Software Asset Workspace, and a SAM admin or admin user.

## What the platform shows afterwards

In `samp_ms_optimization_report` for the host:
- **Current:** "Windows Server 2022 Standard Licenses (32 cores licenses)".
- **Recommended:** "Windows Server 2022 Datacenter Licenses (32 cores licenses)" at the physical layer, cheaper, with potential savings.
- **Conservative:** "Windows Server DC licenses with Software Assurance at Physical layer".

On the Datacenter licence, Active maintenance is on, with the SA start and end dates.

## Traps

- **Datacenter can win on price alone.** Only the allocated Standard cores are costed (the Standard two-VMs-per-set rule is not charged). Datacenter is priced at the weighted average of every Datacenter licence of that version on the instance. On the verified instance that average was below Standard, so Datacenter won regardless of VM count. To make VM density the reason, the Datacenter licences on the instance must cost more per core than Standard; that case is `UNVERIFIED`.
- **The SA term does not reach renewals.** `maintenance_expiration_date` stays empty on a Perpetual + SA licence created on the form (5a and 5b), and the renewals calendar reads it. Tell the renewal story from the licence's end date.
- **Choose the version by normalization.** Windows Server 2025 (version `10.0.26100`) was normalized as `missed`. Use a version whose discovery model the instance already normalizes, or normalize it by hand first.
- **Installs get their software model only from reconciliation.** Before it, check the discovery model's `model`.
- **Windows Server Enterprise no longer exists** (last in 2008 R2). The comparison is Standard against Datacenter.

## Verified

- Run 20261123224948-35eec91f on 2026-11-23 (reconciliation RR0001077) passed all 8 checks. Current Standard 32 cores at 2,368; recommended Datacenter 32 cores at 1,212.80; savings 1,155.20. Records: `../instance-notes/rlwap2_patch5b_reverification.md` ("Microsoft server licensing builds").
- Planner (2026-11-25): the narrative maps to one build of `sam-windows-server-edition` with every parameter at the recipe default (2022, host 2 x 16 cores, 14 VMs of 4 cores, Standard 32 cores at 74, Datacenter 16 cores at 423 with SA ending in 45 days), nothing rejected or not covered. The planner's assumption that these prices make Datacenter cheaper "at 14 VMs" overstates the VM count's part: see the first trap. The build approved from that plan (run 20261125162111-8f546340, RR0001085) passed all 8 checks with the same figures as the first run.

## Related

- The SQL Server side (a cluster where SAM recommends Enterprise licences with SA) is built by recipe `sam-sql-server-sa` 0.4.0: use case `SAM_sql_server_enterprise_sa.md`.
- Software Assurance concepts: `../tables/SAM_Software_Assurance.md`.
