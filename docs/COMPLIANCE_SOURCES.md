# Compliance sources

Every compliance rule in the kit is traced to the CMA's *Veterinary Services Market Investigation Order 2026*
(the "Order", published 22 Sep 2026), its Schedules/Annexes, or the RCVS Undertakings. The in-app citations come
from `packages/shared/src/sources.ts`; the rules live in `packages/shared/src` (`template.ts`, `pricelist.ts`,
`parasiticides.ts`, `careplans.ts`, `practice.ts`, `compliance.ts`, `deadline.ts`, `rcvs.ts`).

## Source documents

| Short name | Document | URL |
|---|---|---|
| Publication page | Order 2026 and RCVS Undertakings 2026 | https://www.gov.uk/government/publications/veterinary-services-market-investigation-order-2026-and-veterinary-services-market-investigation-royal-college-of-veterinary-surgeons-undertakings-202 |
| Order | Veterinary Services Market Investigation Order 2026 | https://assets.publishing.service.gov.uk/media/6ab237c14c0f475de0a66b27/__Veterinary_Services_Market_Investigation_Order_2026__.pdf |
| Schedule 1 | Price List Schedule | https://assets.publishing.service.gov.uk/media/6ab140b36f33840efbeb540b/schedule_1_price_list_schedule.pdf |
| Annex 1 | Indicative price list | https://assets.publishing.service.gov.uk/media/6ab14ba94c0f475de0a66b04/annex_1_indicative_price_list__1_.pdf |
| Annex 2 | Pet Care Plans illustrative example | https://assets.publishing.service.gov.uk/media/6ab141ef1d3e9dd2a4a560b2/annex_2_pet_care_plans_illustrative_example__1_.pdf |
| Explanatory note | Explanatory note to the Order | https://assets.publishing.service.gov.uk/media/6ab14876d52ca1fccea560af/explanatory_note__2_.pdf |
| Small business guidance | Small veterinary businesses: complying with the CMA's Order | https://www.gov.uk/guidance/small-veterinary-businesses-complying-with-the-cmas-order |
| RCVS Undertakings | RCVS Undertakings 2026 (Section 4, "Find a Vet") | via the publication page above |
| Bank holidays | GOV.UK bank holidays feed | https://www.gov.uk/bank-holidays.json |

Article references below are to the Order unless stated. "Where in the kit" names the main code/UI location.

## Deadlines (Art 3, Art 10)

| Requirement | Source | Where in the kit |
|---|---|---|
| Small businesses comply with Arts 5–9 from the *next Working Day after* 22 March 2027 → Tuesday 23 March 2027 | Art 3(1) table | `deadline.ts` `smallBusinessComplianceDate()`, dashboard countdown |
| "Working Day" excludes Sat, Sun, Christmas Day, Good Friday, UK bank holidays | Art 2(1) definition | `deadline.ts` `isWorkingDay()` + England & Wales bank-holiday list |
| Art 10 (RCVS submission): 3 months after the RCVS has fully complied with Undertakings para 4.1, or 22 Sep 2027, whichever is later | Art 3(1) table; RCVS Undertakings 4.1 | `article10ComplianceDate()`; the RCVS web-form go-live date is an optional input |

## Art 5 — Ownership Information

| Requirement | Source | Where in the kit |
|---|---|---|
| Ownership Information = name of Main Entity (or its Trading Name for the group) and, where used, group logo/branding | Art 5(1)(a) | Ownership page; `practice.ts` `ownershipDisplayName` |
| Displayed Clear and Prominent on each FOP website | Art 5(3) | Public page header, homepage snippet |
| Name on the homepage, and in metadata of all pages | Art 5(4)(a)–(b) | `jsonld.ts`, `<head>` meta snippet (Website page) |
| Search results / online maps (only where the business controls them) | Art 5(4)(c)–(d), 5(5) | Checklist reminder only — not automatable |
| Displayed at premises, incl. signage; in Pet Owner Communications | Art 5(6)–(7) | Reception PDF; checklist reminders |
| Name at least equal in prominence to other names | Art 5(8) | Public page/PDF render the name at heading level |

## Art 6 — Practice Information

| Requirement | Source | Where in the kit |
|---|---|---|
| Publish on the practice website and display at premises; update within one week of a change | Art 6(1) | Public "practice information" section, reception PDF, audit log |
| Practice Information contents: qualifications of long-term staff, RCVS PSS accreditations/awards (with link to RCVS PSS information), outsourced OOH provider details | Definition of "Practice Information" in Art 2(1) | Practice page; `practice.ts`; `SOURCES.rcvsPss` |

## Art 7 — Price List (and Schedule 1)

| Requirement | Source | Where in the kit |
|---|---|---|
| Exactly the 36 Schedule 1 items in 5 categories, using Schedule names, no free text | Art 7(1), 7(2)(a); Schedule 1 | `template.ts` `SCHEDULE_SERVICES`; test asserts 36 items |
| Variants shown as separate items, standard option indicated | Art 7(2)(b) | `variant` + `isStandardOption` on price items |
| Species/weight bands: cat; small dog <10 kg; medium 10–<25 kg; large 25–<40 kg; XL 40–<60 kg; giant 60 kg+ | Art 7(2)(c) | `PRICE_BANDS`, `pricingMode = BY_SPECIES_WEIGHT` |
| Typical charge, incl. essential components | Art 7(2)(d) | Editor help text |
| `*` items (dental assessment, castration, spays) show 7 component checkboxes (general/local anaesthesia, sedation, post-op pain relief, hospitalisation & monitoring, pre-op blood tests, post-op check-ups) | Art 7(2)(e) | `SURGICAL_COMPONENTS`; public page and PDF checkboxes; checklist rule |
| Prices include VAT; prices up to date | Art 7(2)(f)–(g) | Money stored as integer pence inc. VAT |
| OOH prices alongside where different | Art 7(2)(h) | `oohPricePence`, `oohBandPrices` |
| Outsourced OOH: consultation price + link to provider price list | Art 7(2)(i) | `**` item "Out-of-hours consultation": third-party name + URL |
| Cremation communal and individual; link to third-party price list where referred | Art 7(2)(j) | `**` items; checklist rule |
| Third-party fees included in the displayed price | Art 7(2)(k) | Editor help text |
| "Typical case, prices may increase in more complex cases" statement | Art 7(2)(l) | `STATEMENTS.typicalCase`, rendered on page/widget/PDF/export |
| Mobile FOP: price-increase factors | Art 7(2)(m) | `isMobile`, `mobilePriceFactors` |
| Publish on website; available at premises; first booking-confirmation email must carry consultation price + link | Art 7(3) | Public page, PDF; checklist reminder for the email (not automatable) |
| ≤1 click from homepage; page uses "price/prices/pricing/fees" in navigation and metadata | Art 7(4) | Homepage link snippet; public page `<title>`/meta contain "prices" |
| Update before a changed price is charged | Art 7(5) | Audit log gives dated evidence |
| Mobile cremation prices by region | Art 7(6) | Not modelled separately (see Limitations in README) |
| Items not offered but referred on: say so on website and premises | Art 7(7) | Status `REFERRED` / `NOT_OFFERED`, rendered as "referred to a third party" |
| Extra info per Schedule 1: appointment duration (first/nurse consultation, physio, laser), additional-animal charge (animal health certificate), link to pet care plan info | Schedule 1 | `durationMinutes`, `additionalAnimalPricePence`, `infoUrl` |

## Art 8 — Parasiticide Price List

| Requirement | Source | Where in the kit |
|---|---|---|
| Publish list + link to VMD Register of Online Retailers; make available at premises | Art 8(1) | Public "parasiticides" section, PDF; `SOURCES.vmdRegister` |
| Keep up to date; update before a changed price is charged | Art 8(2) | Audit log |
| Per-product fields (full authorised name, brand, Own Brand Medicine, active ingredients, amount, strength/dosage size, additional charges, price inc. VAT / VAT) | Definition of "Parasiticide Price List" in Art 2(1) | `Parasiticide` model, `parasiticides.ts` |
| Prominent statement to consult the vet/SQP; they prescribe/recommend on clinical judgement | Same definition | `STATEMENTS.parasiticideAdvice` |
| "Most Common Parasiticides": ≥100 units sold last financial year, or if fewer than 10 such products, the top 10 by sales | Art 2(1) definition | `parasiticides.ts` `selectParasiticidesForList` / most-common helper |

## Art 9 — Pet Care Plans

| Requirement | Source | Where in the kit |
|---|---|---|
| Publish Pet Care Plan Standard Information on the main plans page; provide in writing at premises | Art 9(3) | Public "care-plans" section, PDF |
| Standard Information: included items; times accessible without extra payment; once-in-lifetime items; timeframe; monthly and annual price; standalone price per item; cancellation terms | Definition in Art 2(1) | `CarePlan`, `careplans.ts` validation |
| If parasiticides included: link to Parasiticide Price List; which are included; advice statement; indicative standalone 12-month price (single example, no product named, includes dispensing fees) | Art 9(4) | Care plan fields `includedParasiticides`, `parasiticideAnnualPricePence`, `parasiticideExampleDescription` |
| Savings claims: quantified claim → give the Art 9(7) information alongside; general claim → link to it | Art 9(1)–(2), 9(5)–(6) | `savingsClaim` = NONE/GENERAL/QUANTIFIED |
| Savings calculation shown; one-off items flagged; comparison excluding one-off items with equal prominence | Art 9(7); Annex 2 | `computeCarePlanSavings` |
| Exclude items needing additional payment; use the indicative parasiticide price; unlimited services use mean usage or ≤2 consultations/yr | Art 9(8) | `computeCarePlanSavings` (`savingsUse`, `unlimited`) |

## Art 10 — RCVS Find a Vet

| Requirement | Source | Where in the kit |
|---|---|---|
| Provide Basic Information, Practice Information, Price List, Parasiticide Price List, Pet Care Plan Standard Information (+ included parasiticides), and public URLs for each | Art 10(1) | `rcvs.ts` `buildRcvsExport`; see `docs/RCVS_FIND_A_VET.md` |
| Include the Main Entity / group Trading Name | Art 10(4) | `ownership` block of the export |
| Submit via the RCVS Find a Vet Web Form or an approved alternative | Art 10(5); RCVS Undertakings 4.1 | **Format not yet published** — see assumptions |
| Accurate, and updated (price changes before they take effect) | Art 10(6) | Audit log; export carries `effectiveFrom` |
| Web form must let businesses state the date information takes effect | RCVS Undertakings 4.1 | `effectiveFrom` field |

## What the kit cannot check

Search-engine/online-map display (Art 5(4)(c)–(d)), premises signage (5(6)), Pet Owner Communications (5(7)),
the booking-confirmation email (7(3)(c)) and the accuracy of the prices themselves depend on the practice. The
checklist lists them as manual confirmations. This is a tooling aid, not legal advice; check the Order and the
GOV.UK guidance for your situation.
