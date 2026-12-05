# Certification catalog — research notes

> Supports [`2026-10-02-certification-limits-design.md`](2026-10-02-certification-limits-design.md) (approved 2026-10-13). Issue #67.
> Collected 2026-10-02 from published agency standards, course pages and secondary sources.
> **Rule: no invented values.** Anything not found in a citable source is marked **UNVERIFIED**, and the value next
> to it is only "commonly cited". Adult open-circuit limits only.
>
> **2026-10-13:** per design spec §13 D3/D4, only **V** values go into the catalog (UNVERIFIED/conflicting = omitted,
> no limit), and certified/recommended depths win over training depths. Resulting enforced values: spec §3.1.

## Legend and global caveats

- **V** = verified against the cited source. **UNVERIFIED** = not found in a primary/official source, or found only
  in forums/shop pages without attribution. **n/a** = does not apply (e.g. deco time on a no-stop cert).
- **Training vs certified limit.** Agencies use different terms:
  - PADI calls OW 18 m and AOW 30 m "trained to" depths (recommendations). Tec depths are certification limits.
  - SSI recreational depths are "recommended depth limits after certification". XR certs grant diving "to depths of
    up to X".
  - TDI states no post-course limit. Divers may dive "provided activities approximate those of training", so the
    course max depth is the practical cap. SDI OW is the only one with an explicit post-course depth (18 m).
  - GUE standards give course limits. gue.com confirms them as certified limits for OW/AOW/Master Diver.
- **Number of deco gases.** No agency except SSI (2018: "maximum of two gas switches" for Tech ER) publishes a
  **cap**. The numbers below are what training requires divers to carry or handle. Using them as a hard UI limit is a
  design decision, not an agency rule.
- **Versions drift.** PADI rewrote TecRec in late 2023. SSI changed several XR numbers between 2018 and 2024. GUE v10
  (2025) changed Tech 2 deco time and renamed the recreational ladder. The catalog should record the standards
  edition used.
- **Junior / age variants are excluded.** Examples: PADI Junior OW 12 m (UNVERIFIED), SSI ages 10–11 12 m, SDI Junior
  OW 12 m.
- **ppO2.** Only GUE (1.4 / 1.6, all dives), SSI (EAN 1.4; XR 1.4 bottom / 1.6 deco) and PADI Enriched Air (1.4
  working / 1.6 contingency) publish figures. TDI open-circuit standards give no ppO2 beyond the Nitrox MOD planning
  range of 1.3–1.6.
- **Who checked what.** Research was done by four parallel research passes. Two values were spot-checked by hand
  against the downloaded standards text:
  - TDI Decompression Procedures 45 m, and trimix "not less than 18 percent oxygen".
  - GUE 15 / 30 / 60 / 90 min "unadjusted decompression".

## PADI

Sources:

1. https://blog.padi.com/how-deep-can-open-water-vs-advanced-divers-go/
2. https://blog.padi.com/whats-the-difference-between-the-padi-deep-diver-and-advanced-open-water-diver-courses/
3. https://en.wikipedia.org/wiki/Nitrox (secondary)
4. https://quizlet.com/680756499/padi-enriched-air-diver-review-flash-cards/ (weak: PADI knowledge review)
5. https://blog.padi.com/tec-40-who-what-where-when-why/
6. https://www.rebreatherpro-training.com/padi-tec-40-ptf215
7. https://indepthmag.com/exploring-padis-new-tecrec-update-the-way-more-of-the-world-will-learn-to-tec/ (2023 TecRec update)
8. https://www.padi.com/education/technical-diving
9. https://www.diverightinscuba.com/tec-45.html and https://www.blackturtledive.com/technical-diving-courses/padi-tec-45-diver/
10. https://scubaboard.com/community/threads/new-late-2023-padi-tec-diver-program-vs-tdi.641580/ (forum)
11. https://www.diverightinscuba.com/tec-50.html
12. https://store.padi.com/en-us/ns/courses/tec-trimix-65/p/tec-trimix-65/
13. https://www.rebreatherpro-training.com/padi-tec-65-ptf219
14. https://www.divescotty.com/technical-scuba-diving-courses/padi-tec-trimix-65-courses.php
15. https://store.padi.com/en-us/ns/courses/tec-trimix/p/tec-trimix/
16. https://www.divescotty.com/technical-scuba-diving-courses/padi-tec-trimix-diver-courses.php

| Cert | Max depth | Deco | Max deco time | Gases / max O2 | Min O2 / END | Max ppO2 | # deco gases | Src |
|---|---|---|---|---|---|---|---|---|
| Open Water | 18 m, trained-to (V) | No (V) | n/a | Air. Nitrox needs EA (UNVERIFIED, implied) | n/a | n/a | 0 | 1 |
| Advanced Open Water | 30 m, trained-to (V) | No (V) | n/a | Air (UNVERIFIED, implied) | n/a | n/a | 0 | 1 |
| Deep Diver | 40 m, recreational limit (V) | No, "without decompression stops" (V) | n/a | Air (V). EANx if also EA (UNVERIFIED) | n/a | n/a | 0 | 1, 2 |
| Enriched Air | No depth of its own. Bounded by other cert and MOD (UNVERIFIED) | No (V) | n/a | EANx up to 40 % (V) | n/a | 1.4 working / 1.6 contingency (V, weak sources 3, 4) | 0 | 3, 4 |
| Tec 40 | 40 m (V) | Yes, limited (V) | Pre-2023: 10 min (V). 2023: 10 min on back gas, 15 min with deco gas (V) | Air / EANx; deco gas up to EAN50 (V). 2023 trimix option: min 21 % O2, max 35 % He (V, source 7 only) | END ≤ 30 m recommended (V, 7). Density < 6.3 g/l recommended (V, 7) | UNVERIFIED (1.4 / 1.6 commonly cited) | 1, up to EAN50 (V) | 5, 6, 7 |
| Tec 45 | 45 m (V). padi.com says 150 ft | Yes (V) | No set limit beyond gas carried (V) | **CONFLICT on deco gas:** up to 50 % (7, 2023) vs EANx or 100 % O2 (9, 10, older wording). Trimix option exists (V) | Trimix min O2 UNVERIFIED. END ≤ 30 m recommended (V) | UNVERIFIED | 1 (V) | 7, 8, 9, 10 |
| Tec 50 | 50 m (V) | Yes (V) | No set limit (V) | EANx + O2 deco (V). Normoxic trimix up to 40 % He (V, 7) | END ≤ 30 m recommended (V). Min O2 UNVERIFIED (assumed normoxic) | UNVERIFIED | 2, one up to 100 % O2 (V) | 7, 8, 11 |
| Tec Trimix 65 | 65 m (V) | Yes (V) | UNVERIFIED (none stated) | Trimix ≥ 18 % O2 (V). EANx + O2 deco (V) | Min O2 18 % (V). END UNVERIFIED | UNVERIFIED | Trains with 3–4 deco cylinders (V). Cap UNVERIFIED | 12, 13, 14 |
| Tec Trimix (90) | 90 m (V) | Yes (V) | UNVERIFIED | Hypoxic trimix (< 18 % O2) (V). Travel/deco gases UNVERIFIED | Min O2 / END UNVERIFIED | UNVERIFIED | Up to 4 stage/deco cylinders (V) | 8, 15, 16 |

PADI caveats:

- Official PADI standards (Instructor Manual, Tec Instructor Guides) were not accessible. All Tec ppO2/END/deco-time
  values come from secondary sources.
- The 2023 figures (Tec 40 trimix option, Tec 50 He 40 %) come from InDEPTH only. padi.com confirms a "trimix
  option" exists but gives no numbers.
- Tec Trimix 65 / Tec Trimix were "largely unchanged" in 2023 (7).
- Count: ~33 verified, ~16 UNVERIFIED, 1 conflicting (n/a cells excluded).

## SSI

Sources:

- [OW] https://www.divessi.com/en/get-certified/scuba-diving/open-water-diver
- [AOW] https://www.divessi.com/en/advanced-training/scuba-diving/advanced-open-water-diver
- [AOW-rename] https://www.divessi.com/en/blog/new-ssi-advanced-open-water-diver-2553
- [DD] https://www.divessi.com/en/advanced-training/scuba-diving/deep-diving
- [EAN40] https://www.divessi.com/en/advanced-training/scuba-diving/enriched-air-nitrox-40
- [DECO] https://training.divessi.com/course/scuba-training-standards-and-procedures-20241/continuing-education-programs/dedicated-equipment-specialties/decompression-diving
- [ERN] https://training.divessi.com/course/xr-training-standards-and-procedures-20241/xr-programs/open-circuit-programs/extended-range-nitrox-diving
- [ER] https://training.divessi.com/course/xr-training-standards-and-procedures-20241/xr-programs/open-circuit-programs/extended-range
- [TER] https://training.divessi.com/course/xr-training-standards-and-procedures-20241/xr-programs/open-circuit-programs/technical-extended-range
- [HT] https://training.divessi.com/course/xr-training-standards-and-procedures-20241/xr-programs/open-circuit-programs/hypoxic-trimix
- [BG] https://training.divessi.com/course/xr-training-standards-and-procedures-20241/xr-general-training-standards/equipment-definitions/breathing-gas-xr-programs
- [ERweb] https://www.divessi.com/en/advanced-training/extended-range/open-circuit-diving/extended-range
- [TERweb] https://www.divessi.com/en/advanced-training/extended-range/open-circuit-diving/technical-extended-range
- [HTweb] https://www.divessi.com/en/advanced-training/extended-range/open-circuit-diving/hypoxic-trimix-100m
- [S18] SSI Standards 2018 (Imperial, third-party mirror): https://kmstc.org/wp-content/uploads/2018/09/STANDARDS_English-Imperial_IM.pdf

The table uses the 2024 EMS standards. 2018 values are in parentheses where they differ.

| Cert | Max depth | Deco | Max deco time | Gases / max O2 | Min O2 / END | Max ppO2 | # deco gases | Src |
|---|---|---|---|---|---|---|---|---|
| Open Water Diver | 18 m recommended (V) | No (V) | n/a | Air (V) | n/a | n/a | 0 | OW, S18 |
| Advanced Open Water (was Advanced Adventurer until 2024) | 30 m, only if the Deep adventure dive was done (V) | No (V) | n/a | Air (V) | n/a | n/a | 0 | AOW, AOW-rename, S18 |
| Deep Diving | 40 m (SSI recreational limit) (V) | No (V) | n/a | Air / EAN (V) | n/a | 1.4 when on EAN (V) | 0 | DD, S18 |
| Enriched Air Nitrox / Nitrox 40 | Limited by ppO2. Training 30 m (V) | No (V) | n/a | EAN up to 32 % (EAN) or 40 % (Nitrox 40) (V) | n/a | 1.4 (V) | 0 | EAN40, S18 |
| Decompression Diving (rec specialty) | 40 m training (V) | Yes (V) | 15 min (V) | Bottom up to EAN40, deco gas up to 40 % (V) | n/a | UNVERIFIED | 1 stage (V) | DECO |
| Extended Range Nitrox (was XR Nitrox) | 40 m (V) | Yes, limited (V) | 15 min (V) | Air / EAN, deco gas up to 100 % (V) (2018: 50 %) | n/a | 1.4 / 1.6 (V) | 1 stage, single gas switch (V) | ERN, BG, S18 |
| Extended Range / Extended Range Trimix | 45 m (V) (2018: 150 ft) | Yes (V) | 25 min (V) | Air / EAN + deco up to 100 %. The Trimix track adds normoxic trimix (V) | Min O2 21 %, END 30 m (24 m recommended in poor conditions) (V) | 1.4 / 1.6 (V) | 1 stage, single gas switch (V) | ER, ERweb, BG, S18 |
| Technical Extended Range / TER Trimix | 50 m air/EAN, 60 m trimix (V) (2018: 165 / 198 ft) | Yes (V) | No cert cap. Training 30 / 60 min (V) | EAN + O2. Trimix ≥ 18 % O2 (V) | Min O2 18 %, END 30 m (V) | 1.4 / 1.6 (V) | 2 stages. "Max two gas switches" (S18) (V) | TER, TERweb, BG, S18 |
| Hypoxic Trimix | 100 m, or 80 m if the deepest training dives were not done (V) | Yes (V) | No cert cap. Training 60 / 90 min (V) | Hypoxic trimix, deco up to 100 % (V) | OC min O2 UNVERIFIED (the 5 % figure is CCR). END 30 m (V) | 1.4 / 1.6 (V) | ≥ 3 stages (V) | HT, HTweb, BG, S18 |

SSI caveats:

- XR gas rules apply to all XR programs: ppO2 1.4 / 1.6, END 30 m (24 m recommended).
- The CNS-for-planning wording comes from 2018. Its current OC wording is UNVERIFIED.
- Count: 72 cells, 70 verified (incl. n/a by definition), 2 UNVERIFIED.

## SDI / TDI

Sources (current-year standards on tdisdi.com):

- [S2] SDI Part 2 Diver Standards (v0626): https://www.tdisdi.com/wp-content/uploads/files/sandp/currentYear/SDI/complete_sections/Part%202-SDI%20Diver%20Standards.pdf
- [S3] SDI Part 3 Specialty Standards (v0626): https://www.tdisdi.com/wp-content/uploads/files/sandp/currentYear/SDI/complete_sections/Part%203-SDI%20Specialty%20Standards.pdf
- [T2] TDI Part 2 Diver Standards (v0126): https://www.tdisdi.com/wp-content/uploads/files/sandp/currentYear/TDI/complete_sections/Part%202-TDI%20Diver%20Standards.pdf
- [T1] TDI Part 1 Introduction: https://www.tdisdi.com/wp-content/uploads/files/sandp/currentYear/TDI/complete_sections/Part%201-TDI%20Introduction.pdf

| Cert | Max depth | Deco | Max deco time | Gases / max O2 | Min O2 / END | Max ppO2 | # deco gases | Src |
|---|---|---|---|---|---|---|---|---|
| SDI Open Water Scuba Diver | 18 m certified (V) | No (V) | n/a | Air (V). Nitrox is the separate SDI Computer Nitrox specialty (not researched) | n/a | UNVERIFIED | 0 | S2 §7 |
| SDI Advanced Adventure Diver | No certified limit stated. One training dive at 18–30 m (V) | No (V) | n/a | UNVERIFIED (not stated) | n/a | UNVERIFIED | 0 | S3 §4 |
| SDI Deep Diver | 40 m (V) | No (V) | n/a | UNVERIFIED (not stated) | n/a | UNVERIFIED | 0 | S3 §11 |
| TDI Nitrox | UNVERIFIED (not stated) | No, single gas (V) | n/a | EAN22–EAN40 (V) | 22 % (as stated) | MOD planned at 1.3–1.6 "depending on conditions" (V) | 0 | T2 §6 |
| TDI Advanced Nitrox | 40 m. 45 m when combined with Decompression Procedures (V) | No (V) | n/a | EAN21–100 % (V) | 21 % | UNVERIFIED | UNVERIFIED | T2 §7 |
| TDI Decompression Procedures | 45 m (V) | Yes (V) | **None** (confirmed absent) | Air / nitrox bottom. EAN or O2 deco "within current certification level" (V) | n/a | UNVERIFIED | Trains with 1 stage. Cap UNVERIFIED | T2 §8 |
| TDI Extended Range | 55 m (V) | Yes (V) | None (confirmed absent) | Air bottom. Nitrox / O2 deco (V) | n/a | UNVERIFIED | Trains with 2 stages. Cap UNVERIFIED | T2 §9 |
| TDI Trimix | 60 m (V) | Yes (V) | None (confirmed absent) | Normoxic trimix. Nitrox / O2 deco (V) | O2 ≥ 18 % (V). END 30 m (text says "minimum END of 30 m", read as max: interpretation) | UNVERIFIED | Trains with 2 stages. Cap UNVERIFIED | T2 §12 |
| TDI Advanced Trimix | 100 m (V) | Yes (V) | None (confirmed absent) | Hypoxic trimix allowed. Nitrox / O2 deco (V) | Max END 30 m on training dives (V). Min O2 not stated | UNVERIFIED | Trains with 3 stages. Cap UNVERIFIED | T2 §13 |

SDI/TDI caveats:

- TDI open-circuit standards contain **no deco-time limit**. The only 10-minute limits are for some CCR courses. This
  matches Marshall's premise.
- The often-quoted 1.4 / 1.6 ppO2 is UNVERIFIED as a TDI open-circuit standard.
- Count: 81 cells, 51 verified, 30 UNVERIFIED or "not stated". The deco-time cells are *confirmed absent*, not unknown.

## GUE

Sources:

- [S10] GUE Standards v10.2 (2025): https://www.gue.com/files/Standards_and_Procedures/GUE-Standards-v10.2.pdf
- [S9] GUE Standards v9.1: https://www.gue.com/files/Standards_and_Procedures/GUE-Standards-v9.1.pdf
- [G-AOW] https://www.gue.com/diver-training/explore-gue-courses/recreational/adv-ow
- [G-MD] https://www.gue.com/diver-training/explore-gue-courses/recreational/master-diver
- [G-T2] https://www.gue.com/diver-training/explore-gue-courses/technical/tech-2
- [IDM] https://indepthmag.com/standard-gases-the-advantages-of-having-everyone-singing-the-same-song/ (GUE author, semi-official)

Naming in v10: Rec 1 → Open Water Diver. Rec 2 → Advanced Open Water. Rec 3 → Master Diver. Fundamentals → Basic /
Technical Fundamentals.

General rules (S10 §2.2, same in S9): ppO2 ≤ 1.4 working, ≤ 1.6 resting/deco. END ≤ 30 m, with only helium counted
as non-narcotic. Deco limits are "unadjusted decompression" from GUE DecoPlanner.

| Cert | Max depth | Deco | Max deco time | Gases / max O2 | Min O2 / END | Max ppO2 | # deco gases | Src |
|---|---|---|---|---|---|---|---|---|
| Rec 1 / Open Water | 21 m (V) | No (V) | n/a | Air or nitrox (V). S9: "nitrox 32" | END 30 m. No He (V) | 1.4 / 1.6 (V) | 0 | S10 §3.1.3.4, S9 §2.1.3 |
| Rec 2 / Advanced OW | 30 m (V) | No (V) | n/a | Nitrox 32, or triox 30/30 (optional, after 2 triox dives) (V) | END 30 m (V) | 1.4 / 1.6 (V) | 0 | S10 §3.1.4.4, S9 §2.1.4.4, G-AOW |
| Rec 3 / Master Diver | 40 m (S10). 39 m in S9 (V) | Yes, limited (V) | 15 min unadjusted (V) | Bottom: normoxic 30/30, 21/35 (V). Deco: nitrox, EAN50 UNVERIFIED | END 30 m. Normoxic only (V) | 1.4 / 1.6 (V) | 1 stage (V, from equipment list) | S10 §3.1.5.4, S9 §2.1.5.4, G-MD |
| Fundamentals (Basic / Technical) | Course 18 m (Basic) / 30 m (Tech) (V) | No (V) | n/a | Nitrox; % UNVERIFIED | END 30 m (V) | 1.4 / 1.6 (V) | 0 | S9 §2.2.3.4, S10 §3.1.7.4, §3.2.1.4 |
| Tech 1 | 51 m (V) | Yes (V) | 30 min unadjusted (V) | Normoxic trimix + nitrox/O2 deco (V). Specific 21/35, 18/45, EAN50, O2 UNVERIFIED | END 30 m (V). No hypoxic (implied, UNVERIFIED) | 1.4 / 1.6 (V) | 1 deco stage (V) | S10 §3.2.2.4/9, S9 §2.3.1.4 |
| Tech 2 | 75 m (V) | Yes (V) | **90 min (S10)**; 60 min in S9 (V) | Hypoxic trimix + O2-enriched deco (V). Specific mixes UNVERIFIED | END 30 m (V). Min O2 UNVERIFIED ("hypoxic protocols") | 1.4 / 1.6 (V) | 2 deco + 1 bottom stage (V) | S10 §3.2.3.4/9, S9 §2.3.2.4, G-T2 |

GUE caveats:

- Fundamentals is a rating and a prerequisite, not a depth certification. Including it in the catalog is optional.
- GUE standard gases and their depth bands (IDM) are UNVERIFIED as standards text and conflict with commonly cited
  bands. Don't use them for limits.
- Rec 2 allows **helium without deco** (triox 30/30). "Helium allowed" and "deco allowed" must be independent fields.
- Count: 42 cells, 35 verified, 7 with UNVERIFIED parts.

## Totals

| Agency | Verified | UNVERIFIED / not stated | Conflicts |
|---|---|---|---|
| PADI | ~33 | ~16 | 1 (Tec 45 deco gas O2) |
| SSI | 70 | 2 | 0 |
| SDI/TDI | 51 | 30 | 0 |
| GUE | 35 | 7 | 0 |
| **Total** | **~189** | **~55** | **1** |

## Implications for the data model (feed into the design spec)

- Needs `maxHe` (PADI Tec 40 trimix option 35 %, Tec 50 40 %) in addition to `heliumAllowed`/`minO2`.
- Deco time can be conditional. PADI Tec 40 (2023) allows 10 min on back gas and 15 min with a deco gas.
- `maxDecoTime` exists for PADI Tec 40, SSI ERN/ER/Deco and GUE Rec 3/Tech 1/Tech 2. It is absent for TDI. This
  matches "missing = no limit".
- Deco-gas counts are training requirements, not caps. Use them for UI hiding only if Marshall accepts that.
- Several "max O2" values for recreational certs are implied (air) rather than stated.
- Each catalog entry should store the standards edition, e.g. `GUE v10.2`, `SSI EMS 2024`, `TDI v0126`.
