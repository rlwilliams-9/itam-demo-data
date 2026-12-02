Instance release: Australia patch 5a (rlwap4, from the Oracle ladder; not re-read) | Plugin versions: sn_itam_samp 4.1.7 (rlwap4, from the Oracle ladder) | Verified: 2026-11-16 (rlwap4 reads, rlwhtm reads; see "Evidence")

> **Possibly stale:** rlwap4 reported Australia patch 5b on 2026-11-16 (see `rlwap4_browser_validation.md`). The stamp above is the release the Oracle ladder was verified on. Re-verify before relying on it.

# Cloud license type on installs: who stamps it, and which tags feed it

How `cmdb_sam_sw_install.cloud_license_type` (choices BYOL, License Included) and `cloud_license_type_source` get their values. This is the platform's stamping job, not a user step. Read for the Oracle BYOL result (`SAM_Oracle_stage_ladder.md`, E-BYOL) and for any demo that shows cloud license type.

## Summary

- The field is written only by the platform job **SAM - Stamp Cloud Installs** (`sysauto_script` `58b6af485330521061e6ddeeff7b1245`, weekly, active on the target instance). It runs `sn_itam_samp.SamStampCloudInstalls.runJob()`.
- The job first clears `cloud_license_type` and `cloud_license_type_source` on Microsoft, Oracle and Red Hat installs whose source is **not** `third_party_integration`. Then it stamps again from the sources below.
- The job skips while SAM software license reconciliation is running.
- **Manual tags feed the field for some products only.** For Oracle Database on a cloud datacenter, the stamp uses discovery tags only. Manual tags apply to Oracle WebLogic and to Microsoft and Red Hat on the CI-or-manual route. See the table below.
- Nothing in the repo or on the target instance has ever shown a stamped Oracle Database BYOL value. This doc records the rule; the stamping result on a real cloud account is `UNVERIFIED`.

## Stamp order (from `SamStampCloudInstalls`)

The script comments name four steps. The code calls these methods in this order:

| Product | Method called | Tags it reads | Applies to |
|---|---|---|---|
| Microsoft SQL Server, Windows Server | `stampUsingAutomaticTags` | Cloud Discovery automatic tags (Azure, AWS, GCP) | Each Microsoft-supported cloud provider |
| Microsoft SQL Server, Windows Server | `stampUsingCIorManualTags` | CI tags or manual tags | Each Microsoft-supported cloud provider |
| Microsoft SQL Server (GCP) | `stampUsingDefaultingLogic` | Defaulting in reconciliation (`defaulted_in_recon`) | Google datacenter CIs |
| **Oracle Database** | `stampUsingDiscoveryTags` | **Discovery tags only** on the Azure datacenter, and on the AWS datacenter with IaaS and with PaaS service types | Oracle Database (Enterprise, per the Oracle option) |
| Oracle WebLogic | `stampUsingAutomaticorManualTags` | Automatic or manual tags | Azure and AWS datacenters, IaaS |
| Red Hat Enterprise Linux | `stampUsingAutomaticTags`, then `stampUsingCIorManualTags` | Automatic tags, then CI or manual tags | Each Microsoft-supported cloud provider |

Source: `SamStampCloudInstalls` (`sn_itam_samp`), read on rlwhtm. The method bodies are in `SamCloudInstallUtil` (`sn_itam_samp.SamCloudInstallUtil`), which returned blank for the `script` field through the API on the Healthcare instance, so the tag-name rules inside it are `UNVERIFIED`.

## What the source choices mean

`cloud_license_type_source` choices on the target instance (`sys_choice` for `cmdb_sam_sw_install`): `cloud_insights`, `third_party_integration`, `sn_discovery`, `defaulted_in_recon`, `manual_tags`. All are platform-set. Do not write them by hand (real-flow rule).

## Tags as stored (key-value table)

- The tag rows are `cmdb_key_value` (form label "Key Value": `configuration_item`, `tag`, `key`, `value`). The Tag lookup is `svc_tag_names` ("CI tag key"). Tag categories are `svc_tag_categories`.
- On the Healthcare instance, the rows are almost all discovery-created: Kubernetes labels (`app.kubernetes.io/...`, `controller-revision-hash`, `helm.sh/chart`), AWS CloudFormation keys (`aws:cloudformation:stack-name`, created by `mid.server`), and `CloudObs Organization` / `CloudObs Project` (created by `system`). None are BYOL keys. The `svc_tag_names` list there has Stage, App, Service, Application, environment, env, app_service, k8s-app and App-Service.
- On the target instance, the cloud host ITD-AZ-ORA01, the Oracle instance ORCLAZ1, the datacenter ITD-AZ-EASTUS and the subscription ITD-AZ-SUB-PROD have **0** key-value rows (read 2026-11-16). So the discovery-tag route for Oracle Database on Azure has no input on rlwap4.

## Trap: a manual tag does not make an Oracle Database install BYOL

The Oracle Database path calls the discovery-tags method only. A manual tag on the cloud host or datacenter is not read for Oracle Database. Adding one would be a write with an expected result of "no change". The test on the target instance has not been run (it needs your confirmation; see the Oracle ladder). The rule above is read from the stamping script, not from a test.

## Evidence

| Check | Where | Result |
|---|---|---|
| Stamp method for Oracle Database | `SamStampCloudInstalls` script, rlwhtm (2026-11-16) | `stampUsingDiscoveryTags` on Azure and AWS datacenter tables, no manual-tag call |
| Stamp job | `sysauto_script` "SAM - Stamp Cloud Installs", rlwap4 (2026-11-16) | active, weekly |
| Source choices | `sys_choice` for `cmdb_sam_sw_install.cloud_license_type_source`, rlwap4 (2026-11-16) | 5 choices as listed |
| Key-value tags on the stand-in cloud parents | `cmdb_key_value` by CI, rlwap4 (2026-11-16) | 0 rows |
| Tag rows on the Healthcare demo | `cmdb_key_value`, rlwhtm (2026-11-16) | discovery-created only, no license keys |
| Installs with a cloud license type | `cmdb_sam_sw_install`, rlwhtm (2026-11-16) and rlwap4 (2026-11-12) | 0 |

## Open

- `UNVERIFIED`: the tag-name rules inside `SamCloudInstallUtil` (not readable through the API on the Healthcare instance).
- `UNVERIFIED`: whether `SamStampCloudInstalls` on the target instance matches the copy read on rlwhtm (same package, different release).
- `UNVERIFIED`: what a real Azure discovery run puts in the datacenter tags, and whether the stamp then sets BYOL. This needs cloud discovery, which is not on rlwap4.
- `UNVERIFIED`: whether reconciliation infers `cloud_license_type` from the host on its own (the Oracle ladder's trap raises this).
