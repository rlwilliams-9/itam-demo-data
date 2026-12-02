Instance release: Australia patch 5b | Plugin versions: sn_samp 1.0.0, sn_itam_samp 4.1.x, sn_sam_saas_int 17.6.0, sn_sam_workspace 11.0.x (see `../instance-notes/rlwap4_plugin_inventory.md`) | Verified: 2026-11-30 (Microsoft facts from web sources, dated below; platform content read-only on the target instance; nothing built)

# Microsoft 365 Copilot and Microsoft 365 E7: the licensing model, Software Assurance, and how SAM content represents it

Purpose: give a demo builder enough of Microsoft's late-2026 licensing model to stage Copilot and E7 data that a SAM buyer will recognise, and record what the SAM content library already holds for it. Part 1 is Microsoft's model (web facts with their source and date; most sources are licensing consultancies, so treat prices as list-price guidance and anything marked `UNVERIFIED` as unconfirmed against Microsoft's own Product Terms). Part 2 is the platform content found on the instance. The demo story built on it is `../use-cases/SAM_microsoft_copilot_e7.md`.


> **Where Microsoft 365 is covered.** Microsoft's licensing model (Copilot, E7, Agent 365, SA): `SAM_Microsoft_Copilot_E7_Licensing.md`. How the M365 feed fills the tables and makes recommendations: `SAM_M365_Feed_and_Recommendations.md`. Profile, Graph permissions, job order and license types: `SAM_SaaS_Microsoft365_Adobe_and_Integrations.md`. Table fields: `SAM_SaaS_Data_Model.md`. The demo story and its build: `../use-cases/SAM_microsoft_copilot_e7.md`.
## Part 1. Microsoft's model (as of 2026-11-30)

### 1.1 The three ways to buy Copilot seats

| Route | What it is | List price (USD per user per month) | Base licence needed |
|---|---|---|---|
| **Microsoft 365 Copilot add-on** | Per-user subscription on top of a qualifying suite | 30 (unchanged on 2026-07-01) | A qualifying Microsoft 365 / Office 365 plan: E3 or E5 (Microsoft Learn lists Copilot as "Available as an add-on" for E3 and E5) |
| **Microsoft 365 E7 "Frontier Suite"** | Suite: Microsoft 365 E5 + Microsoft 365 Copilot + Microsoft Entra Suite + Microsoft Agent 365. GA 2026-05-01 | 99 (about 15% below the parts bought separately: 60 + 30 + 12 + 15 = 117) | None: it is the base |
| **Microsoft Agent 365 standalone** | Per-user governance of agents (Entra Agent ID, agent registry, Purview and Defender controls for agents). Does not build or run agents | 15 | E5, F5 Security + Compliance, or Business Premium (E3 does not qualify) |

Also on the price list: Microsoft Entra Suite 12 (ID Governance, Internet Access, Private Access; needs Entra ID P1), Copilot Business for small tenants (monthly billing; price not confirmed, `UNVERIFIED`).

Microsoft's Product Terms list E7's components more finely: Office 365 E5, Enterprise Mobility + Security E5, Windows 11 Enterprise E5 per user, Microsoft 365 Copilot, Microsoft Agent 365, Microsoft Entra Suite (SAMexpert's reading of the May 2026 Product Terms). E7 is sold with and without Teams (EEA).

### 1.2 What changed in 2026 (renewal pressure)

1. **2026-05-01:** E7 and Agent 365 GA on EA/EAS, MCA-E and CSP.
2. **2026-07-01:** suite list prices rose (Microsoft 365 E3 36 to 39, E5 57 to 60); Copilot Chat folded into the suites; the 30 Copilot add-on did not move. All-in seat: about 69 on E3 + Copilot, 90 on E5 + Copilot, 99 on E7.
3. **EA volume discounts removed** (sources disagree whether from November 2025 or at renewals after 2026-07-01). Existing EAs keep their price until renewal; true-up additions use the agreement's price.
4. **2026-11-01 Product Terms:** "Microsoft 365 E7 Add-On without Copilot" added to EA/EAS. Prerequisites: Microsoft 365 E5 **and** Microsoft 365 Copilot. This is the path for a customer who already pays for E5 + Copilot to reach E7 without re-buying Copilot. Price not published; ordering may need a Microsoft representative. "Without Copilot" does not make the Copilot licence optional.
5. **CSP promotions to 2026-12-31:** E7 10% off annual (10 to 9,999 seats, about 89.10), 15% off annual (100+ seats) or triennial (300+ seats, about 84.15). Copilot CSP discounts of 15% to 40% by seat count; the requirement that 80% of users hold a qualifying licence for the deepest discount was removed in April 2026.

### 1.3 How customers are buying it

- **Add Copilot to an existing EA mid-term.** Copilot is an annual-commitment user subscription. Under an EA, seats added during the year are ordered at the annual **true-up** (order due 60 to 30 days before the anniversary); subscription counts can be reduced only at the anniversary or renewal. Seats cannot be returned mid-year, so unused Copilot seats are paid for until then.
- **Convert at renewal.** Microsoft field teams are reported to be pushing E5 customers to E7 at renewal rather than renewing E5 + the Copilot add-on (consultancy claim, `UNVERIFIED`). E7 is a new SKU, not a renewal of E5.
- **Step up mid-term (E5 + Copilot holders).** Through the E7 Add-On without Copilot (EA/EAS, from 2026-11-01). How it is credited against existing Copilot seats is not described by any source read (`UNVERIFIED`).
- **Move channel.** MCA-E is evergreen with no true-up; CSP offers monthly or annual terms and the promotions above. A move from EA to MCA-E or CSP usually happens at the EA's end date.
- **Mixed estates are normal.** Not every user needs Copilot: a typical tenant has E3 for most users, E5 for some, Copilot on a subset, and now E7 for power users. No source states a rule against E7 and E5 + Copilot coexisting in one tenant (`UNVERIFIED`).

### 1.4 What sits outside the per-seat price (agents and consumption)

- **Copilot Studio** (building agents): capacity packs (reported 200 per tenant per month for 25,000 Copilot Credits) or pay-as-you-go (reported 0.01 per credit through Azure), or pre-purchase plans.
- **Copilot Cowork** (GA 2026-06-16) needs a Microsoft 365 Copilot seat **plus** usage billed in Copilot Credits.
- **Microsoft Foundry**, Windows 365 for Agents, Work IQ API: metered consumption, not in E7.
- **Security Copilot:** included for eligible E5/E7 customers as Security Compute Units (reported 400 SCUs per 1,000 users per month, capped).
- Agent 365 is licensed **per user** (users who interact with, manage or sponsor agents that use premium capabilities), not per agent; basic agent capabilities are free to Microsoft Cloud customers.

For a SAM demo: per-seat Copilot, E7 and Agent 365 are entitlements and subscriptions SAM can reconcile. Consumption (credits, Foundry) is cloud spend, not a seat position; SAM does not model it per user.

### 1.5 Software Assurance: who is affected and how

SA is a layer on **perpetual** licences (see `SAM_Software_Assurance.md`). Microsoft 365, Copilot, E7 and Agent 365 are **user subscription licences (USLs)**, so:

1. **SA is not needed** to buy Copilot or E7, and does not apply to them. No SA benefit carries into a Copilot seat.
2. **Perpetual Office with SA does not qualify for Copilot.** Copilot needs a qualifying cloud suite (E3, E5, Business plans). An organisation still on Office Professional Plus / LTSC with SA must first move users to a Microsoft 365 suite. Whether any perpetual or LTSC licence counts as a Copilot base is `UNVERIFIED` (no source lists one).
3. **From SA USLs are closed to new orders.** "From SA" Microsoft 365 E3/E5 licences, discounted for customers moving perpetual Office + Core CAL Suite + Windows Enterprise with SA to the cloud, could not be ordered new from 2024-02-01; existing From SA licences may still be used and renewed (Microsoft licensing news, "From SA licenses policy update"). Consequences:
   - A customer on **E5 From SA** who moves to E7 gives up the From SA discount: no From SA E7 SKU was found in Microsoft's terms or in the SAM content library (Part 2). The E7 business case must be made against the From SA price, not the full E5 price.
   - Renewing From SA E3/E5 keeps the discount but keeps them off the E7 path, so Copilot is added as the 30 add-on.
   - SA coverage that only existed to keep From SA eligibility may be dropped once the users are on full USLs; SA on server products (SQL Server, Windows Server) is unaffected and still drives License Mobility and per-VM rights.
4. **Step-up is an EA mechanism, not an SA benefit, for subscriptions.** E3 to E5 step-up USLs exist; the E7 Add-On without Copilot plays the same role from E5 + Copilot. SAM's `subscription_step_up` licence type is the natural record for it (`UNVERIFIED`, not built).
5. **True-up timing matters more than SA.** Copilot seats assigned during the year become true-up liability at the anniversary; reclaiming idle seats before the true-up order is the saving.

### 1.6 Questions a prospect asks, mapped to evidence

| Prospect question | Answer in the platform |
|---|---|
| How many Copilot seats do we own, how many are assigned, how many are used? | Entitlement rights vs subscriptions vs Copilot activity (Part 2.3) |
| Who has E5 + Copilot (+ Agent 365 / Entra Suite) and would be cheaper on E7? | Consolidate candidates from the E7 suite definition (Part 2.2) |
| Are we paying twice (E7 plus a standalone Copilot or E5 seat)? | Overlapping (`dual_license`) candidates from the same suite definition |
| Which Copilot seats are idle before the true-up? | Low-usage candidates on Microsoft 365 Copilot |
| Who on E7 does not use Copilot and should drop to E5? | Downgrade candidates, only after a SAM admin adds an E7-to-E5 downgrade configuration (none in content) |
| When is our anniversary, what is the true-up exposure, what expires? | Contract with renewal date, entitlement end dates, reconciliation true-up cost |
| What happens to our SA / From SA licences? | Perpetual + SA and From SA entitlements with end dates; section 1.5 |

## Part 2. What the SAM content library already holds (read 2026-11-30)

### 2.1 Products and subscription definitions

The Microsoft 365 integration maps a Microsoft SKU part number (`samp_sw_subscription_product_definition.external_id`) to an entitlement definition (`samp_sw_entitlement_definition`, a `DMAP` number), which names the product and edition. Content IDs (not instance-specific):

| SKU part number | Subscription title | Product / edition | Suite? | Content version |
|---|---|---|---|---|
| `MICROSOFT_365_E7` | Microsoft 365 Enterprise E7 | Microsoft 365 / Enterprise E7 (`DMAP0300739`) | yes | 20260706 |
| `MICROSOFT_365_E7_WITHOUT_COPILOT` | Microsoft 365 Enterprise E7 without M365 Copilot | Microsoft 365 / Enterprise E7 without M365 Copilot (`DMAP0301340`) | no suite children | 20261019 |
| `SPE_E5` | Microsoft 365 Enterprise E5 | Microsoft 365 / Enterprise E5 (`DMAP0067559`) | yes | 20220706 |
| `SPE_E3` | Microsoft 365 Enterprise E3 | Microsoft 365 / Enterprise E3 (`DMAP0067558`) | yes | 20220706 |
| `Microsoft_365_Copilot`, `M365_Copilot` | Microsoft 365 Copilot | Microsoft 365 Copilot (`DMAP0203669`) | no | 20230719, 20240521 |
| `AGENT_365` | Microsoft Agent 365 | Agent 365 (`DMAP0300192`) | no | 20260526 |
| `MICROSOFT_AGENT_365_TIER_3` | Microsoft Agent 365 Tier 3 | Agent 365 / Tier 3 (`DMAP0301409`) | no | 20260720 |
| `Microsoft_Entra_Suite` | Microsoft Entra Suite | Entra / Suite (`DMAP0295854`) | no | 20250812 |
| `VIRTUAL_AGENT_USL` | Copilot Studio User License | Copilot Studio / User License (`DMAP0294036`) | no | 20250429 |

Also present: Copilot Edu and GCC variants, Copilot for Sales / Service / Finance, Security Copilot. Content products (`samp_sw_product`, `subscription_software` true, licensable): Microsoft 365 Copilot, Agent 365, Copilot Studio, Entra ID Governance, Entra Internet Access, Entra Private Access; Entra Suite and Copilot Cowork are licensable but not flagged as subscription software.

### 2.2 The E7 suite definition

`samp_m2m_suite_entitlement_def` (Suite Definition) for Microsoft 365 Enterprise E7 has four active children, all `Optional`:

```mermaid
flowchart TD
  E7[Microsoft 365 Enterprise E7<br/>MICROSOFT_365_E7] --> E5[Microsoft 365 Enterprise E5]
  E7 --> CP[Microsoft 365 Copilot]
  E7 --> A365[Microsoft Agent 365]
  E7 --> ES[Microsoft Entra Suite]
  E5 --> O365[Office 365 E5, EMS E5, Windows Enterprise E5,<br/>Defender, Purview, Office Professional Plus ...]
```

The same three add-on children (Copilot, Agent 365, Entra Suite) also hang off three other E7 variants: "E7 no Teams", "E7 without Audio Conferencing" and "E7 no Teams without Audio Conferencing". "E7 without M365 Copilot" has no suite children in content.

Why it matters: the Microsoft 365 reclamation logic (`SAM_M365_Feed_and_Recommendations.md` section 3) builds **Overlapping** (`dual_license`) candidates when a user holds a suite and one of its children, and **Consolidate** candidates when a user holds several children of one suite. With this content, a user holding E7 and a standalone Copilot is an overlap, and a user holding E5 + Copilot (+ Agent 365, + Entra Suite) is a consolidation-to-E7 candidate. The candidate logic reads the model-level suite tree `cmdb_m2m_suite_model`. Verified 2026-11-30: when a software model is created on the form with its discovery map, the after-insert rule "Create pre-built suite components" builds those rows from the content suite definition (E7 got E5, Copilot, Agent 365, Entra Suite). Creating the E5 model also made the platform create 124 component and downgrade models of its own; see `../use-cases/SAM_microsoft_copilot_e7.md`, probe P1.

### 2.3 Models, metrics, licence types and downgrades on the instance

- **Software models:** before 2026-11-30 only "Microsoft Office 365 Enterprise E3" and "E5" (2018 base data). The E5, E7, Copilot, Agent 365 and Entra Suite models were then created on the form by `scripts/130-sam-m365-models.mjs` (probe P1).
- **Metric:** `User Subscription` (metric groups Microsoft, Adobe, Subscription) is the metric for all of these.
- **Licence types** (`alm_license.product_type`): Subscription, Subscription Step-up, From SA, Add-on, Step-up, Perpetual + Software Assurance, Software Assurance and others (see `SAM_Software_Assurance.md`).
- **Trap: SAM's "Add-on" is not Copilot's "add-on".** In ServiceNow's Microsoft 365 licence types, "Add-on USL" means cloud rights added to a **perpetual licence with active SA**, and "From SA USL" means moving a perpetual + SA product to its cloud equivalent (ServiceNow docs, "Supported Microsoft 365 license types", Yokohama). Microsoft 365 Copilot bought on top of E3/E5 is a plain **Subscription** (Full USL) entitlement, not SAM's Add-on type.
- **Downgrade configurations** (`saas_downgrade_configuration`, 16 stock rows): E5 to E3, E3 to F1, E3 to Exchange, Office 365 E5 to E3 and others. **None for E7** and none for Copilot. An E7-to-E5 ("not using Copilot") downgrade needs a row added by a SAM admin; that is user configuration, so it is allowed under the real-flow rule.
- **Feed state:** no Microsoft 365 integration profile and no Microsoft 365 subscription rows; the only subscription rows are the Okta SSO ones (Slack, Asana, DocuSign, Smartsheet). Per-user Microsoft 365 data needs a connected tenant (`SAM_M365_Feed_and_Recommendations.md`).

## Sources

Microsoft facts, read 2026-11-30:
- Microsoft Learn, "Compare Copilot in E3, E5, and E7" (updated 2026-11-04): https://learn.microsoft.com/en-us/microsoft-365/copilot/microsoft-365-copilot-license-feature-overview
- Microsoft Product Terms, Microsoft 365 EA/EAS offering (E7 Add-On without Copilot listing): https://www.microsoft.com/licensing/terms/en-US/productoffering/Microsoft365/EAEAS
- Microsoft licensing news, From SA licenses policy update: https://www.microsoft.com/en-us/licensing/news/from-sa-licenses-policy-update
- SAMexpert, Microsoft 365 E7 licensing guide (2026-06-30): https://samexpert.com/microsoft-365-e7-licensing-guide/
- SAMexpert, Product Terms May 2026: https://samexpert.com/microsoft-product-terms-may-2026/
- SAMexpert, Agent 365 licensing: https://samexpert.com/agent-365/
- Orchestry, M365 licensing changes July 2026: https://www.orchestry.com/insight/m365-licensing-changes-july2026
- Redress Compliance, Microsoft 365 E7 guide and EA 2026 guide: https://redresscompliance.com/microsoft-365-e7-complete-guide, https://redresscompliance.com/microsoft-enterprise-agreement-2026-guide
- Windows Latest, July 2026 price rise: https://www.windowslatest.com/2026/07/05/microsoft-365-just-got-a-price-hike-over-continuous-innovation-but-copilot-is-the-ai-tax-on-businesses/
- ServiceNow docs, Supported Microsoft 365 license types (Yokohama): https://www.servicenow.com/docs/r/EdiPWhlSAqBiE0AMK4k9bQ/r6_2tQprAaFVCw4WRRTWUw

Conflicts noted: Agent 365 standalone availability (one comparison table says not sold separately; the rest say 15), the date EA volume discounts ended, Copilot Business price. Re-check list prices before quoting them to a customer.
