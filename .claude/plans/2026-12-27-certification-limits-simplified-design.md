# Certification limits, simplified: design

Rework of PR #149 (`feat/67-certification-limits`, issue #67). It replaces the multi-select, agency-grouped
certification model with one preset dropdown and four editable limits. The earlier design and plan files of
the PR (`2026-10-02-*`, `2026-10-13-certification-limits.md`) are superseded by this document and are not used.

## Intent

A diver picks the certification they hold, or types their own limits. The planner warns when a calculated
dive exceeds them. The model must be small enough to understand from the settings card alone: max depth, max
deco time, gas limit, CCR allowed.

## Goals

- One dropdown of certifications in the Settings certifications card, with a "Use certification" button next to it.
- Four editable limit controls in the same card: max depth, max deco time, gas limit, CCR allowed.
- A check of the calculated dive against these limits, shown in Dive issues.
- Source URLs of the catalog moved out of the code into the docs.

## Non-goals

- Multiple certifications at once, the "closest certification" logic, gas-only (nitrox) certifications.
- Agency, level, edition or id of a certification.
- Checking a plan before its profile is calculated.

## Anti-goals

- Selecting a certification in the dropdown must not change the limits by itself. Only the "Use certification" button does.
- The default state must check nothing.

## Decided by the user

1. **Source URLs** (`CertificationCatalog.ts` lines 5-29) move to a new chapter of `doc/links.md`. The
   `sources` property, the `CertificationSources` type, the `allFrom` helper and the test checking sources
   are removed.
2. **`Certification`** keeps only `name` and `limits`.
3. **`CertificationLimits`**:
   - `maxDepth?: number` in meters.
   - `maxDecoTime?: number` in seconds. `0` means no deco allowed; this replaces `decoAllowed`.
   - `gasLimit?: GasLimit`.
   - `ccrAllowed?: boolean`, whether a rebreather dive (pSCR, mCCR or eCCR) is allowed.
   - `maxDecoTimeBackGasOnly`, `maxO2`, `minO2`, `heliumAllowed` and `maxHe` are removed.
   - `undefined` means not limited, so not checked.
4. **`GasLimit`** enum: `airOnly`, `nitroxMax40`, `nitroxMax100`, `normoxicTrimix`, `hypoxicTrimix`.
5. **Dropdown**: styled as the other dropdowns of the app (readonly `input`, split `dropdown-toggle` button
   and `dropdown-menu`, see `salinity.component.html` or the conservatism dropdown in
   `gradients.component.html`). The first entry is **No limit**, which is the default. Selecting an entry only
   changes the dropdown. A **Use certification** button next to the dropdown copies the selected entry's limits into the
   limit controls. No limit sets all of them to undefined (empty), so nothing is checked.
   **Use certification only updates the UI**: the controls show the selected limits immediately, but nothing is stored
   and no dive is recalculated. The limits are written to the app settings and the storage only by the save
   button of the settings page (the existing **Use** button), together with every other setting. Leaving the
   page without saving discards the limits taken over by "Use certification".
6. **The check runs after the profile is calculated, on the main thread**, as part of the planner
   calculation. It is not computed in a web worker. When the profile calculation fails, no certification
   warning is shown.
7. **CCR**: `ccrAllowed` is a boolean property of `CertificationLimits`. It checks whether the dive uses
   any circuit other than open circuit, so pSCR counts as CCR.

## Proposed calls (made by me, open for correction)

- **Gas limit meaning.** Each value includes all values before it. Fractions use the existing tolerance of
  0.5 % (`GasRules.tolerance`), so air at 20.9 % O2 passes.

  | GasLimit | Allowed gas |
  | --- | --- |
  | `airOnly` | O2 21 %, no helium |
  | `nitroxMax40` | O2 21-40 %, no helium |
  | `nitroxMax100` | O2 0-100 %, no helium (decided by the user) |
  | `normoxicTrimix` | every `nitroxMax100` gas, and gases with helium with O2 at least 18 % |
  | `hypoxicTrimix` | any gas |

  Because `nitroxMax100` allows hypoxic nitrox (O2 below 18 % without helium), `normoxicTrimix` keeps those
  gases too, so that each value still includes all values before it. Only its helium mixes need 18 % O2.

- **CCR check** (decided by the user). A dive counts as CCR when its circuit is any option other than open
  circuit: pSCR, mCCR or eCCR (`circuit !== CircuitType.oc`). Only open circuit dives pass. `ccrAllowed: false`
  with a CCR dive is a violation. `undefined` and `true` both mean allowed, so undefined isn't checked, as the
  other limits. `DiveFacts` gets `isRebreather`, taken from the circuit type of the dive options. Don't use
  `OptionsService.isClosedCircuit`, which excludes pSCR. For a rebreather dive the gas limit is checked against
  the gases of its tanks as breathed in the profile, the same as open circuit gases (bailout included).
- **CCR hiding** (decided by the user). When the CCR limit is enforced, i.e. the "Hide features beyond my
  certifications" switch is on and `ccrAllowed` is `false`, the tanks complex view allows only open circuit:
  the circuit type dropdown in its card header (`#circuitType`, entries OC, pSCR, mCCR, eCCR) is hidden. No
  other dropdown of the app is affected.
  - *My call, following the "a value already used is never hidden" rule:* if the selected dive already uses a
    rebreather circuit (e.g. loaded from storage or a shared URL), the dropdown stays visible, but lists only
    its current circuit and open circuit. The diver can switch to open circuit, but not to another rebreather
    circuit. Once open circuit is selected, the dropdown hides. The plan is never switched to open circuit
    automatically, and the "rebreather dive not allowed" warning stays shown until it is switched.
  - The decision is made by `CertificationsService` (e.g. `circuitTypes(currentCircuit)` returning the
    entries to show, empty when hidden). The component only reads it.
- **Which gases are checked.** Every gas breathed in the calculated profile (bottom gases and deco gases alike)
  is checked against the gas limit. The bottom/deco distinction of `DiveFacts` collapses to one `gases` list.
- **Deco time** (decided by the user): the whole ascent of a deco dive, i.e. the total duration of all
  generated segments, both the mandatory stops and the ascent segments between them and to the surface, minus
  the optional safety stop. The safety stop part is the existing rule: up to 3 minutes of the trailing stop at
  the last stop depth, when the safety stop option adds one for this dive (`DepthLevels.addSafetyStop`).
- **Deco dive** (my call): any ceiling below the surface (`Ceiling.isDecoDive`), as today. A no-deco dive has
  deco time 0, even though it also has ascent segments, so `maxDecoTime: 0` warns only for real deco dives.
  Flat generated stops can't decide it: gas switch stops are flat stops in no-deco dives too.
- **Where the check runs** (my call, revised while planning). `PlannerService.finishDiveInfo`, on the main
  thread, when the dive info result of a calculated profile arrives. It runs only after the profile ended on the
  surface, so a failed calculation shows no certification warning. The ceilings needed for the deco dive
  decision exist only from that point, the profile result doesn't carry them. `finishDiveInfo` builds
  `DiveFacts` from the calculated profile already stored in `DiveResults.profile`, the ceilings of the dive info
  result, the count of user segments (`dive.depths.segments.length`), the dive options and its circuit type. It
  stores facts and check result in `DiveResults`. The `diveFacts` field is removed from `DiveInfoResultDto`
  and from `planning.tasks.ts`, so no worker computes them. The check result is cleared when the calculation
  fails, as now.
- **Warning in Dive issues.** One alert, "Plan exceeds certification limits:", with one line per violation:
  - max depth: the limit and the planned depth, in the current units;
  - no deco allowed;
  - max deco time: the limit and the planned time, in minutes;
  - gas: the gas name and the gas limit name, e.g. "Trimix 18/45 is not allowed by Nitrox up to 40 %";
  - CCR dive not allowed.

  It counts as a warning for the Issues tab icon, as now. It can't be switched off in the ignored issues.
- **Settings card layout.** Top to bottom:
  - the certification dropdown with the "Use certification" button, side by side;
  - max depth input, in the current length units, empty = no limit;
  - max deco time input, in minutes, empty = no limit, 0 = no deco;
  - gas limit dropdown, same style, with a "No limit" entry for undefined;
  - "CCR allowed" switch, styled as the other switches of the settings page. On shows `true` and
    undefined, off shows `false`. Saving stores the switch value; on and undefined behave the same;
  - the existing "Hide features beyond my certifications" switch;
  - the disclaimer.

  The "Most permissive" summary and the hint about combining certifications are removed. Each input
  validates its range (`[class.is-invalid]` + message below, as the O2 field). Empty is valid. All values
  are stored only by the existing **Use** button of the settings page, as every other setting (see decision 5).
- **Storage.** App settings keep `certificationLimits: CertificationLimits` (meters, seconds) and
  `hideBeyondCertifications`. `AppOptionsDto` gets `certificationLimits?` instead of `certifications?`. The PR
  isn't released, so no migration of the old `certifications` id list is needed: it is ignored. The dropdown
  selection itself isn't stored. After a reload the dropdown shows No limit, while the stored limits stay in
  the controls. Limits are still not part of the shared plan URL.
- **Hiding** (when the switch is on and a gas limit is set): helium inputs show only for `normoxicTrimix` and
  `hypoxicTrimix` or when a tank already contains helium. Standard gas lists keep only gases allowed by the gas
  limit, and always air. `EffectiveCapabilities` is removed, and hiding uses the gas limit directly.
  Depth and deco limits hide nothing. For the circuit type dropdown see "CCR hiding" above.
- **Catalog names** include the agency, since the agency field is gone: "PADI Open Water", "SSI Deep Diving",
  "SDI Open Water", "TDI Trimix", "GUE Tech 1". They stay brand names, not translated. The No limit
  entry and the gas limit names are translated (all locales, English fallback). The order stays the current
  catalog order, PADI, SSI, SDI/TDI, GUE, by level.
- **Catalog mapping** from the current values:
  - `decoAllowed: false` becomes `maxDecoTime: 0`.
  - `decoAllowed: true` keeps its `maxDecoTime`, or undefined without one. `maxDecoTimeBackGasOnly` is dropped.
  - The gas limit follows these rules: no gas fields → undefined; helium not allowed → `airOnly` if
    max O2 ≤ 21 %, `nitroxMax40` if ≤ 40 %, otherwise `nitroxMax100`; helium allowed or capped →
    `normoxicTrimix` if a min O2 or max He is set, otherwise `hypoxicTrimix`.
  - The gas-only entries are dropped: PADI Enriched Air, SSI Enriched Air Nitrox, SSI Nitrox 40, TDI Nitrox.
  - `ccrAllowed: false` for every entry. All catalog courses are open circuit courses, so a CCR dive is
    outside each of them. CCR courses can be added to the catalog later with `ccrAllowed: true`.

  | Certification | Max depth [m] | Max deco [min] | Gas limit |
  | --- | --- | --- | --- |
  | PADI Open Water | 18 | 0 | – |
  | PADI Advanced Open Water | 30 | 0 | – |
  | PADI Deep | 40 | 0 | airOnly |
  | PADI Tec 40 | 40 | 15 | normoxicTrimix |
  | PADI Tec 45 | 45 | – | – |
  | PADI Tec 50 | 50 | – | normoxicTrimix |
  | PADI Tec Trimix 65 | 65 | – | normoxicTrimix |
  | PADI Tec Trimix | 90 | – | hypoxicTrimix |
  | SSI Open Water | 18 | 0 | airOnly |
  | SSI Advanced Open Water | 30 | 0 | airOnly |
  | SSI Deep Diving | 40 | 0 | nitroxMax100 |
  | SSI Decompression Diving | 40 | 15 | nitroxMax40 |
  | SSI Extended Range Nitrox | 40 | 15 | nitroxMax100 |
  | SSI Extended Range | 45 | 25 | nitroxMax100 |
  | SSI Extended Range Trimix | 45 | 25 | normoxicTrimix |
  | SSI Technical Extended Range | 50 | – | nitroxMax100 |
  | SSI TER Trimix | 60 | – | normoxicTrimix |
  | SSI Hypoxic Trimix | 100 | – | hypoxicTrimix |
  | SDI Open Water | 18 | 0 | airOnly |
  | SDI Advanced Adventure | 30 | 0 | – |
  | SDI Deep | 40 | 0 | – |
  | TDI Advanced Nitrox | 40 | 0 | nitroxMax100 |
  | TDI Decompression Procedures | 45 | – | nitroxMax100 |
  | TDI Extended Range | 55 | – | nitroxMax100 |
  | TDI Trimix | 60 | – | normoxicTrimix |
  | TDI Advanced Trimix | 100 | – | hypoxicTrimix |
  | GUE Open Water (Rec 1) | 21 | 0 | nitroxMax100 |
  | GUE Advanced Open Water (Rec 2) | 30 | 0 | normoxicTrimix |
  | GUE Master Diver (Rec 3) | 40 | 15 | normoxicTrimix |
  | GUE Tech 1 | 51 | 30 | hypoxicTrimix |
  | GUE Tech 2 | 75 | 90 | hypoxicTrimix |

  Details the new model can't express, rounded by the rules above: Tec 40's 50 % O2 and 35 % He caps, GUE Rec 2's
  32 % O2 and 30 % He caps, Tec 50's 40 % He cap. A few results look off for the real courses (GUE Rec 1 as
  nitroxMax100, GUE Tech 1 as hypoxicTrimix, open water entries without a gas limit). Review the table and
  override any row.
- **`doc/links.md` chapter**: "## Certification limits", one bullet per agency with its source URLs.
- **Help**: `doc/settings.md` and `doc/diveinfo.md` sections are rewritten for the new card and warning. The
  deco time sentence of `doc/diveinfo.md` changes to the new definition: the ascent including the ascent
  segments, without the safety stop.
- **Branch**: the work continues on `feat/67-certification-limits`, the PR branch. The old design and plan files
  stay in the branch untouched.

## Approaches considered

- **Preset dropdown + editable limits (chosen).** Matches the conservatism dropdown pattern of the gradients
  control: a preset fills editable values. It covers divers whose course isn't in the catalog.
- **Dropdown only, the limits read-only.** Less UI, but no way to express a course outside the catalog or a
  personal, stricter limit. Rejected by the request for editable controls.
- **Keep the multi-select model.** Rejected by the request.

## Left to the builder

- Exact ranges of the max depth and max deco time inputs: reuse existing `RangeConstants` ranges where they fit.
- Translation key names, grouped under `settings.*` and `diveIssues.*`.
- Splitting the work into tasks, test-first, following the project conventions in `CLAUDE.md`.
