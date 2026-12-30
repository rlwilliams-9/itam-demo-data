# HAM: the working estate

Instance release: Brazil patch 2 (rlwbz1), read 2026-12-30 | Plugin versions: sn_hamp 16.0.1, sn_itam_common 16.0.0 | Verified: 2026-12-30 (reads only). **UNVERIFIED: scripts 164 and 165 have not run on an instance.** Each workflow below ran on its own on an instance before, on computers made for it.

The [stocked estate](HAM_stocked_estate.md) with work under way: requests, stock transfers, loaners, repairs, a laptop refresh and disposals, each at a different stage, on the computers people already have and the stock already in the warehouses. It is the second of the three ready-made demos of the ITAM Demo Builder.

Narrative for the ITAM Demo Builder planner: *"Show a working hardware estate, with every process part-way through."* It is not one recipe: the builder runs `ham-stocked-estate` and then the builds below, in this order.

## What runs on what

| Story | Stages left behind | Computers used |
|---|---|---|
| Standard laptop requests | Completed; awaiting delivery (from the other warehouse); waiting for approval | Dell Pro 14 in stock in San Diego South and Southern California |
| Stock transfer, two orders | Completed; in transit | OptiPlex Micro 7020 in Southern California, going to San Diego South |
| Loaner laptops | Completed; deployed; new | Latitude 7450 loaners in Southern California |
| Repairs (RMA) | Replaced by the vendor; at the vendor for repair; repair on site | Latitude 7450, defective or pending repair, in San Diego South |
| Laptop refresh | Completed; scheduled; awaiting delivery; waiting for approval | Latitude 7430 past its useful life, in use; Abel Tuter's first when it is one |
| Disposal, vendor Trellwood Asset Recovery | Completed with its certificate; in transit; waiting for a pickup date | OptiPlex 7090 Micro, pending disposal, in San Diego South |

New assets appear only where the story is about getting one: the laptops a refresh order buys, and the replacement a vendor sends for a broken one. They are named, tagged and given an operating system at the end of their build (script 163 with `MARKER` set to the build tag, then 124).

Not part of it: asset reclamation and lease expiry. Both are separate builds.

## One computer, one story

Script `164-estate-claim-computer.server.js` picks the computer. It looks for one in the state the story starts from (`NEED`), leaves out every computer that is in other work already, and adds the marker `purpose:provision <run id>.<item key>#1;` to its comments. That is the marker script 128 gives an asset it makes for a story, so everything after it works the same way for both. Only the comments change; the story's own flow moves the computer.

| `NEED` | State it looks for | Left out |
|---|---|---|
| `loaner` | In stock / Available, asset function Loaner | reserved, on a request line or a transfer |
| `broken` | In stock / Defective or Pending repair | on an RMA line |
| `for_disposal` | In stock / Pending disposal | on a disposal order |
| `past_life` | In use with a person, end of useful life before today | on a refresh line, or named in a refresh order that is not received yet |

A computer that carries a `purpose:provision` marker is never picked again. When nothing is free the script says so and changes nothing, and the build enters a new asset with script 128. A second working estate on the same instance therefore runs, but its repairs need new computers: the stocked estate holds three Latitude 7450s to repair.

Requests and stock transfers do not use script 164. Their own sourcing step picks an available computer in the warehouse.

## Eligible for refresh

On Brazil patch 2 the Hardware Asset Refresh Order form offers only assets with **Eligible for refresh** on. The platform sets that flag, never a user or a script. Its weekly job (`SAMRefreshEligibityCalculator`) compares the day the *record was created* with the model's useful life, so a laptop entered today as bought in 2022 does not qualify, although its end of useful life is in the past.

Script `165-refresh-eligibility.server.js` sets the useful life of one model to 0, runs the platform's calculator once, and puts the useful life back. Know before running it:

- It marks **every** asset of that model, also one that is not old. The script reports those. In the stocked estate every Latitude 7430 is past its useful life.
- The calculator goes over all models, so other assets that are due by the platform's own rule are marked too, as the next weekly run would do.
- The platform never clears the flag, so the marks stay after the useful life is back.
- With nothing left to mark it does nothing.

The same three steps were done by hand on rlwbz1 on 2026-12-02 and 2026-12-03 (`reference/instance-notes/rlwbz1_brazil_patch2_first_build.md`).

## After the run

- `alm_hardware`, `commentsLIKEpurpose:estate-^commentsLIKEpurpose:provision`: the computers of the estate that are part of a story. No asset holds two `purpose:provision` markers.
- `cmdb_hardware_product_model`, `model_number=LAT-7430`: `useful_life` is 36 again.
- Undoing a story does not delete a computer of the estate.
