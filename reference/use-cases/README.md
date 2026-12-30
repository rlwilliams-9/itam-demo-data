# Use-case index

Instance release: n/a (index of repo files, no instance read) | Plugin versions: n/a | Verified: 2026-12-30 (links checked against the folder)

Demo stories, each a short recipe: the narrative to give the ITAM Demo Builder planner, what it builds, its prerequisites, what the platform shows afterwards and the traps. Table and flow docs explain how things work; these docs say which story a build serves.

Name docs `<PRODUCT>_<story>.md` and add each one here.

| Doc | Product | Story |
|---|---|---|
| [`SAM_per_core_sql_server.md`](SAM_per_core_sql_server.md) | SAM | Microsoft SQL Server licensed Per Core: one edition over-licensed with cores to spare, another under-licensed with unlicensed installs and a true-up |
| [`SAM_windows_server_standard_to_datacenter.md`](SAM_windows_server_standard_to_datacenter.md) | SAM | Windows Server host on Standard with many VMs, where SAM recommends Datacenter; Datacenter licence with SA ending soon |
| [`SAM_sql_server_enterprise_sa.md`](SAM_sql_server_enterprise_sa.md) | SAM | SQL Server Enterprise cluster licensed without Software Assurance, where SAM recommends licences with SA; SA licence ending soon |
| [`SAM_microsoft_copilot_e7.md`](SAM_microsoft_copilot_e7.md) | SAM | DESIGN: Copilot seat sprawl, paying twice on E7, E5 + Copilot users cheaper on E7, From SA at the EA anniversary; probes and the tenant dependency |
| [`HAM_standard_laptop.md`](HAM_standard_laptop.md) | HAM | One "Standard Laptop" catalog item whose model the ITAM team changes yearly; employee orders on the portal, sourced by transfer and deployed, before and after the model change; the in-flight trap |
| [`ITAM_standard_demo_set.md`](ITAM_standard_demo_set.md) | HAM and SAM | The one list of people, departments, stockrooms, hardware, partners and software every story uses, the scripts that load it (155, 157 to 161, 01, 06, 07) and their order |
| [`HAM_stocked_estate.md`](HAM_stocked_estate.md) | HAM | Everyone has a computer that fits their department, some past their useful life, and two warehouses hold new, loaner, broken and retired stock (scripts 162, 163, 124); why the installed date must be entered |
| [`HAM_working_estate.md`](HAM_working_estate.md) | HAM | The stocked estate with requests, transfers, loaners, repairs, a laptop refresh and disposals under way on its own computers (scripts 164, 165); one computer per story, and how the platform is made to mark old laptops eligible for refresh |
