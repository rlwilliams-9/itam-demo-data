# HAM: the stocked estate

Instance release: Brazil patch 2 (rlwbz1), asset rules read 2026-12-30 | Plugin versions: sn_hamp 16.0.1, sn_itam_common 16.0.0 | Verified: 2026-12-30, run on rlwbz1 with the default settings: 149 laptops and 62 desktops for 151 people and 55 computers in stock, as the dry run had said. `UNVERIFIED`: other sizes.

Everyone in the company has a computer that fits their department, some of them due for replacement, and the two warehouses hold new, loaner, broken and retired stock. No requests, orders or other workflows. It is the simplest of the three ready-made demos of the ITAM Demo Builder, and the inventory the other stories start from: [`HAM_working_estate.md`](HAM_working_estate.md) runs them on these computers.

Load the standard demo set first ([`ITAM_standard_demo_set.md`](ITAM_standard_demo_set.md)): the scripts use its people, stockrooms and models and stop without them.

## Run order

| Order | Script | What it does | Log prefix |
|---|---|---|---|
| 1 | `162-estate-hardware.server.js` with `PART='laptops'`, then `'desktops'`, then `'stock'` | Adds the assets; the platform makes their configuration items | `ESTLAP`, `ESTDESK`, `ESTSTOCK` (`ESTALL` with `PART='all'`) |
| 2 | `163-estate-computer-records.server.js` | Names those configuration items `ITD-LT-`/`ITD-DT-<seq6>` and tags them | `ESTCI` |
| 3 | `124-base-os-by-make.server.js` with `SCOPE='demo'`, `ADD_CHOICES=true` | Gives each new computer an operating system | `BDOS` |

All three are idempotent. A dry run of 162 with `PART='all'` gives the whole plan in one line ("in short: ..."). All 266 computers with their configuration items and operating systems took about 80 seconds (rlwbz1, 2026-12-30).

Narrative for the ITAM Demo Builder planner: *"Give everyone a computer and fill the warehouses."* Recipe: `ham-stocked-estate`.

## What it adds

Sizes on an instance with the standard demo set (about 150 people): about 150 laptops, 60 desktops and 55 computers in stock.

| Who | Laptop | Desktop |
|---|---|---|
| Sales | Mostly Dell Pro 14; Latitude 7450, EliteBook 840 G11, MacBook Air 13-inch | |
| Customer Support | Dell Pro 14 and 16; Latitude 7450, ThinkPad T14 Gen 5 | |
| Development | MacBook Pro 14 and 16-inch, Dell Pro Precision 5 14S, ThinkPad T14 Gen 5 | Mac mini beside a MacBook, else OptiPlex Micro 7020 |
| IT | Latitude 7450, Dell Pro 14, Dell Pro Precision 5 14S, ThinkPad T14 Gen 5 | OptiPlex Micro 7020 |
| Finance | EliteBook 840 G11, Dell Pro 14 | OptiPlex Micro 7020 |
| HR | MacBook Air 13-inch, Dell Pro 14 | |
| Product Management | MacBook Air 15-inch, MacBook Pro 14-inch | Mac mini |

About one laptop in ten, in Sales, Customer Support, IT and Finance, is a Latitude 7430 bought more than three years ago: past its useful life and due for replacement. Named people get the laptop their story needs (Abel Tuter a Latitude 7430 bought about 1,500 days ago, Eric Schroeder a Latitude 7450, Adela Cervantsz a MacBook Pro).

| Stockroom | Available | Other |
|---|---|---|
| Southern California Warehouse | 28: Dell Pro 14 and 16, MacBook Air 13-inch, MacBook Pro 14-inch, Dell Pro Precision, OptiPlex Micro 7020 | 4 loaners (Latitude 7450, asset function Loaner) |
| San Diego South Warehouse | 10: Dell Pro 14, EliteBook 840 G11, ThinkPad T14 Gen 5, OptiPlex Micro 7020 | 3 defective, 3 pending repair, 7 pending disposal (OptiPlex 7090 Micro, Latitude 7430) |

Settings of script 162: `PEOPLE_LIMIT` (0 = everyone; a smaller number takes the named people first, then spreads over the departments), `SECOND_COMPUTER`, `STOCK_LEVEL` (`none`, `small`, `standard`, `large`), `HUB`, `BRANCH`.

## How a device is entered

As on the asset form: model, serial number, cost, vendor, purchase date, warranty (three years), installed date, and the state a user picks (In use with a person, or In stock with a stockroom and substate). Script 162 only inserts, so it never moves an existing asset. Marker in `comments`, which is also the natural key: `purpose:estate-use <user name>#<slot>;` (1 laptop, 2 desktop) or `purpose:estate-stock <room>.<model>.<substate>#<n>;`.

## Traps

1. **A blank Installed date makes an old laptop look new.** On insert the business rule "Set install date hardware & enterprise" fills in today for a device In use, and "Populate End of Useful Life" works out first used and end of useful life from it, once. A laptop bought in 2022 then ends its life in 2029. Script 162 sets Installed ten days after the purchase. Scripts 128 and 149 do not set it: their aged devices show an end of useful life three years after the build (read on rlwbz1, 2026-12-30).
2. **"Eligible for refresh" stays off.** The weekly job looks at when the record was created, not at the purchase, so no new record qualifies. The refresh story has the platform mark them first: script 165, [`HAM_working_estate.md`](HAM_working_estate.md#eligible-for-refresh).
3. **People who already have a computer count.** One In use computer means no new laptop, two mean no desktop. The script reports who they are.
4. **No Mac mini in the hub.** A transfer story described on its own moves a Mac mini it puts there itself; another one could be picked instead. The working estate moves an OptiPlex Micro 7020 that is there.
5. **Standard requests use up stock.** The standard laptop request takes any available Dell Pro 14 in San Diego South Warehouse. Running the estate again puts nothing back: the unit still exists, it only moved to a person.
6. **Moved assets keep their marker.** A laptop that a story reclaimed or retired is still "there" for a re-run, so it is not added again.

## After the run

- `alm_hardware`, `commentsLIKEpurpose:estate-use^install_status=1`: the computers people have. Add `cmn_end_of_useful_life<javascript:gs.beginningOfToday()` for the ones due for replacement.
- `alm_hardware`, `commentsLIKEpurpose:estate-stock`: the stock, by stockroom and substate.
- `cmdb_ci_computer`, `commentsSTARTSWITHsource:itam-demo-data^osISEMPTY`: must be empty.
