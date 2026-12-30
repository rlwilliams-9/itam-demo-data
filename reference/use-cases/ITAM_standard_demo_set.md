# ITAM: the standard demo set

Instance release: Brazil patch 1 (rlwhtm) and patch 2 (rlwbz1), read 2026-12-30 | Plugin versions: on rlwbz1 sn_sam_workspace 12.0.2, sn_hamp 16.0.1, sn_itam_common 16.0.0; on rlwhtm sn_sam_workspace 12.0.2 | Verified: 2026-12-30 (loaded once on rlwbz1 through the ITAM Demo Builder; every part verified, Adobe Acrobat's model needed its tag written afterwards). **UNVERIFIED:** scripts 155 and 160 found everything in place there, so adding those records has not been seen on an instance.

One list of people, places, hardware, partners and software that every demo story uses, so a story never stops on a missing value. Loading it adds what an instance lacks and changes what differs. The ITAM Demo Builder loads it with one button (step 2, "Load the standard set"); it can also be run script by script in the order below.

## Run order

| Order | Script | What it sets | Log prefix |
|---|---|---|---|
| 1 | `155-base-manufacturers.server.js` | The five manufacturers script 01 looks up | `BASEMFR` |
| 2 | `157-standard-partners-places.server.js` | Trellwood Asset Recovery and Tidemark Leasing (vendors), UPS and FedEx, three addresses | `STDPART` |
| 3 | `158-standard-people.server.js` | 17 named people, seven departments with heads and groups, about 150 people, access, approver | `STDPEOP` |
| 4 | `159-standard-stockrooms.server.js` | Three stockrooms: address, manager, automatic sourcing, supply routes | `STDROOM` |
| 5 | `01-hardware-models.mjs`, `06-model-costs.mjs`, `07-model-lifecycles.mjs` | 24 hardware models, their prices and support dates | n/a |
| 6 | `160-standard-laptop-catalog.server.js` | Vendor catalog items for both standard laptops, the "Standard Laptop" request item | `STDCAT` |
| 7 | `161-standard-software-models.mjs` | Software models for the everyday products. Needs the Software Asset Workspace and the signed-in browser | n/a |

Every script is idempotent and logs `ADDED`, `CHANGED` (old value -> new value), `REPORT` and `FAIL` lines, so the log is the record of what was there before. Nothing is deleted.

## People

Base sample users, changed to fit the stories. Everyone is at 815 E Street, San Diego, except Don Goodliffe (615 North Bush Street, Santa Ana). Department heads have no manager; everyone else reports to the head.

| Person | Title | Department | Part |
|---|---|---|---|
| Natasha Ingram | Regional Sales Manager | Sales (head) | |
| Mabel Weeden | Customer Support Manager | Customer Support (head) | |
| Fred Luddy | Development Director | Development (head) | |
| Beth Anglin | IT Director | IT (head) | Approves requests over $1,000 and contracts |
| Daniel Zill | Finance Director | Finance (head) | |
| Roger Seid | HR Director | HR (head) | |
| Beverley Bunche | Product Management Director | Product Management (head) | |
| Abel Tuter | Account Executive | Sales | Gets the new laptop |
| Bud Richman | Sales Engineer | Sales | Borrows a loaner |
| Eric Schroeder | Account Executive | Sales | Leaves; laptop reclaimed |
| Allie Pumphrey | UX Designer | Development | Adobe user |
| Adela Cervantsz | Financial Analyst | Finance | Leased laptop |
| Carol Coughlin | Procurement Specialist | Finance | Purchase orders |
| David Loo | IT Asset Manager (`asset`, `itil`) | IT | Runs the hardware work |
| Amelia Caputo | Software Asset Manager (`sam_admin`, `itil`) | IT | Runs the software work |
| Don Goodliffe | Stockroom Manager | IT | Manages the hub |
| Athena Fontanilla | Database Administrator | IT | Owns the servers |

Headcounts: Sales 45, Customer Support 39, Development 34, IT 18, Finance 6, HR 4, Product Management 4 (150). Only people at a US address count, as in scripts 149 and 151. Each department has a group "<Department> Department" without roles.

## Places, hardware, partners

- **Southern California Warehouse** (hub) supplies **San Diego South Warehouse** (branch, at the employees' own address). Both supply **San Diego South Central - Pickup/Dropoff**.
- Standard laptop this year Dell Pro 14 (`PC14250`, $1,400), next year MacBook Air 13-inch (`MBA13-M4`, $1,200). Aged laptop Latitude 7430 (`LAT-7430`, $1,969, bought about November 2022). Desktop for disposal OptiPlex 7090 Micro (`OPT-7090-MFF`, $750, bought about January 2022).
- Trellwood Asset Recovery collects and disposes (pickup contact Pedro Romero); its certificate is `scripts/ui/fixtures/Trellwood Certificate of Disposal.pdf`. Tidemark Leasing owns the leases. Both are made up. Dell Inc. and Apple sell and repair.

## Traps

1. **Who places a request decides the stockroom.** A stockroom supplies people at its own address or its service locations. The builder's drivers place requests as the signed-in user, so script 158 also gives that user the San Diego address when the location is blank, and reports any other location.
2. **State / Province is not written.** The builder refuses any field called `state`. The three addresses ship with the sample data; an address script 157 had to add is reported so CA can be filled in by hand.
3. **A changed stockroom address moves its assets' location** (business rule "Update asset location on location change" on `alm_stockroom`).
4. **Groups are never emptied.** People who left a department, and other approvers of requests over $1,000, are reported, not removed. Where the approver group has more than one member, a request asks every one of them, and its flow starts only when all have approved (rlwbz1, 2026-12-30). For one approval per request, take the others out of the group "Catalog Request Approvers > $1000" by hand.
5. **Software models only.** Licences, installs and usage come with the software stories (scripts 151, 152, 154). Creative Cloud is licensed per user, so a story that sizes rights from install counts (Per Device) cannot use it; that story stays on Photoshop.
6. **Product and publisher names differ between content-library versions:** `zoom.us` on rlwhtm, `Zoom Workplace` on rlwap4 and rlwbz1; Slack is under `Slack Technologies` on rlwhtm and `salesforce.com` on rlwbz1; rlwbz1 lists Box twice (`Box`, linked to a company, and `Box, Inc.`, not linked). rlwhtm has no Alteryx product. Script 161 tries the known names, prefers the linked publisher and reports what is missing.
7. **Job accounts look like people.** On rlwbz1 six active accounts (`bm.scheduler`, `playbook.automation_runner` and others) have a first and last name, `identity_type` unclassified and no service flag. They have no email, so script 158 counts only users with one.
8. **A new Brazil instance has few of the sample people.** rlwbz1 has 2 of the 17 (Abel Tuter, Fred Luddy); the rest are added. Several base users point to a location, department or manager that no longer exists, which script 158 treats as blank.
