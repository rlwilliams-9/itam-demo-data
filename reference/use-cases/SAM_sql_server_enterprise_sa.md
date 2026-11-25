Instance release: Australia patch 5b (glide-australia-02-11-2026__patch5bw46-11-07-2026_11-11-2026_0042) | Plugin versions: sn_samp 1.0.0, sn_itam_samp 4.1.5, sn_sam_workspace 11.0.15 (plugin inventory) | Verified: 2026-11-25

# SAM use case: SQL Server Enterprise cluster licensed without Software Assurance, where SAM recommends licences with SA

A SQL Server story for the Software Asset Workspace. A virtualization cluster runs SQL Server Enterprise VMs that can move between its hosts. The VMs' cores were bought as Perpetual licences without Software Assurance. SAM's Microsoft core license optimization recommends Enterprise licences **with SA**: SA's License Mobility lets each VM be licensed on its own cores, wherever it runs in the cluster. A small Enterprise licence bought with SA, whose SA term ends soon, adds the renewal angle.

## Narrative for the ITAM Demo Builder planner

Paste this into the builder's "Or describe it" box.

```text
SQL Server licensing review for a database cluster ahead of a Microsoft true-up.

The demo opens in the Software Asset Workspace on the Microsoft publisher. The database team runs
SQL Server 2019 Enterprise on a three-host Nutanix cluster: each host has two 16-core processors and
runs four SQL Server VMs of 4 cores, 12 VMs in all. The VMs move between hosts, but the team bought
their 48 Enterprise cores as Perpetual licences without Software Assurance, in 2-core packs. Without
SA, a VM that moves needs every host it can run on licensed, so the Microsoft core license
optimization should recommend Enterprise licences with Software Assurance (License Mobility) as the
most cost-effective way to license the cluster.

The organisation also owns a small SQL Server 2019 Enterprise licence of 8 cores bought as
Perpetual + Software Assurance, and its SA term ends in about 45 days, so we can talk about what
lapses with SA (License Mobility, licensing per VM, new version rights, failover rights) and the
renewal decision.

Run license reconciliation so the platform computes the position and the recommendation.
```

## What it builds

- **Recipe:** ITAM Demo Builder `sam-sql-server-sa` 0.4.0 or later, with its defaults:
  - SQL Server 2019 Enterprise;
  - 3 hosts of 2 x 16 cores, 4 VMs of 4 cores on each host (12 VMs, 48 cores);
  - without SA: 48 cores Perpetual at 7,562 per core, in 2-core packs;
  - with SA: 8 cores Perpetual + SA at 9,452 per core, SA started 1050 days ago and ending in 45 days.
- **Servers:** script `129-sam-server-estate.server.js`, `ADAPTER` `nutanix`, in the layout Discovery records:
  - a `cmdb_ci_nutanix_cluster` that **Members** each `cmdb_ci_nutanix_host`;
  - per VM, a `cmdb_ci_nutanix_vm_instance` **Registered on** its host and **Hosted on** the cluster;
  - a guest `cmdb_ci_win_server` that **Instantiates** and is **Virtualized by** the VM instance;
  - on each guest, a SQL Server install with `edition` Enterprise and `created_by_application_pattern` true (product entry `...|2019|Enterprise|pattern`).
- **Licences:** created and published on the Software Asset Workspace form (`scripts/ui/sam-create-entitlement-ui.mjs`), metric Per Core, packs of 2. No allocations: SQL Server Per Core on VMs needs none.
- **Reconciliation:** Execute Now on the job form (`scripts/ui/sam-execute-job-ui.mjs`).

## Prerequisites

1. The software model `Microsoft SQL Server <version> Enterprise` (the recipe creates no model).
2. A discovery model for the version with the edition (`...<version> Enterprise.<version>.Enterprise`) that the instance normalizes to that model.
3. The Microsoft Per Core metric (`samp_sw_license_metric` name Per Core, value "per core for microsoft").
4. The Microsoft publisher pack, SAM plugins and Software Asset Workspace, and a SAM admin or admin user.

## Stage ladder

1. Servers in the Nutanix layout above.
2. SQL installs with display name, version, `edition` and `created_by_application_pattern` true. Wait until each sits on the discovery model mapped to the Enterprise model.
3. Licence without SA: Perpetual, Per Core, the VMs' cores, published on the form.
4. Licence with SA: Perpetual + SA, Per Core, SA start and end dates, published on the form.
5. Reconciliation (Execute Now). Wait for a reconciliation created after step 4.
6. Read the cluster's row in `samp_ms_optimization_report`.

## What the platform shows afterwards

In `samp_ms_optimization_report` for the cluster:
- **Current:** "Microsoft SQL Server 2019 Enterprise Licenses (96 cores licenses)": without SA, every host's physical cores (3 x 32).
- **Recommended:** "Microsoft SQL Server 2019 Enterprise Licenses with SA (48 cores licenses)" at the virtual layer, "the most cost-effective decision", with the potential savings.
- **Conservative:** "SQL Server Enterprise licenses with Software Assurance at Physical Layer".

The 12 installs carry the 2019 Enterprise software model. On the SA licence, Active maintenance is on, with the SA start and end dates.

## Traps

- **The first reconciliation can show no saving.** On the first verified build, current consumption was empty and `potential_savings` 0; the next reconciliation rewrote the row with the 96-core current position and the saving. If current consumption is empty, run reconciliation again (cause `UNVERIFIED`).
- **Prices come from the instance.** Each option is priced at the weighted average of every licence of that version and edition on the instance, so the instance's existing licences shape the figures, not only this build's.
- **Set the Discovery pattern flag.** Without `created_by_application_pattern` true, installs normalize and show `is_reconciled` true, but get no software model and the cluster gets no optimization row.
- **Record the edition on SQL installs.** Without `edition`, installs land on a discovery model without the edition and are not reconciled to the Enterprise model. (Windows Server installs are the opposite: no `edition`.)
- **Use the Nutanix layout.** The verified build uses the VM instance between guest and host. A VMware guest linked straight to its ESX host is not optimized; whether the VMware layout works with `cmdb_ci_vmware_instance` in between is `UNVERIFIED`.
- **Installs get their software model only from reconciliation.** Before it, check the discovery model's `model`.
- **The SA term does not reach renewals.** `maintenance_expiration_date` stays empty on a Perpetual + SA licence created on the form, and the renewals calendar reads it. Tell the renewal story from the licence's end date.
- **The workspace form can hide Product Details.** It remembers a collapsed section per user; the entitlement driver expands it.

## Verified

- Run 20261125065457-cf7f53e6 on 2026-11-25 (reconciliation RR0001083), planned from this narrative, passed all 6 checks: current 96 cores at 1,174,001.92, recommended 48 cores with SA at 4,699.47, savings 1,169,302.45.
- Run 20261124204955-373f79ef on 2026-11-24 (RR0001082) passed all 6 checks with the same recommendation but no current consumption and a saving of 0. Records: `../instance-notes/rlwap2_patch5b_reverification.md` ("Microsoft server licensing builds").
- Planner (2026-11-24): the narrative maps to one build of `sam-sql-server-sa` with every parameter at the recipe default (2019, 3 hosts of 2 x 16 cores, 4 VMs of 4 cores per host, SA 8 cores ending in 45 days), nothing rejected or not covered.

## Related

- The Windows Server side (a host on Standard where SAM recommends Datacenter): `SAM_windows_server_standard_to_datacenter.md`.
- SQL Server Per Core over- and under-licensed positions: `SAM_per_core_sql_server.md`.
- Findings: `../tables/SAM_Publisher_Packs_Microsoft.md`, "SQL Server optimization from seeded installs"; Software Assurance concepts: `../tables/SAM_Software_Assurance.md`.
