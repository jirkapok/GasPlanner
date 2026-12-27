# Simplified Certification Limits Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the multi-select certification model of PR #149 with one certification preset dropdown and four
editable limits (max depth, max deco time, gas limit, CCR allowed), checked on the main thread after each dive
calculation.

**Architecture:** `scuba-physics` holds the model (`CertificationLimits`, `GasLimit`), the catalog, the gas rules,
the facts of a calculated dive and the pure checker. `planner` stores the limits in app settings, computes facts and
violations in `PlannerService.finishDiveInfo` (main thread), shows them in Dive issues, hides tank features through
`CertificationsService`, and edits the limits in the Settings certifications card.

**Tech Stack:** Angular 22 standalone + zoneless + signals, MDB UI kit, ngx-translate, Vitest browser mode.

**Spec:** `.claude/plans/2026-12-27-certification-limits-simplified-design.md`

## Global Constraints

- `CertificationLimits`: `maxDepth?` [m], `maxDecoTime?` [s] (0 = no deco), `gasLimit?: GasLimit`, `ccrAllowed?: boolean`. `undefined` = not checked.
- `GasLimit` enum values in this order: `airOnly`, `nitroxMax40`, `nitroxMax100`, `normoxicTrimix`, `hypoxicTrimix`.
- `Certification` has only `name` and `limits`.
- Gas fraction tolerance 0.005 (`GasRules.tolerance`).
- A rebreather dive is any circuit other than `CircuitType.oc` (`OptionsService.isRebreather`), pSCR included.
- Deco time = sum of all generated segments (stops and ascents) of a deco dive, minus up to `Time.safetyStopDuration` of the trailing stop at `lastStopDepth` when `DepthLevels.addSafetyStop` is true; 0 for a no-deco dive. Deco dive = `Ceiling.isDecoDive(ceilings)`.
- No certification fact or check is computed in a web worker.
- Limits are stored only by the settings page **Use** button. "Use certification" only patches the form.
- All new user-facing text through `translate` keys, added to en, cs, de, es, fr, ru, zh (English text as fallback). Removed keys are removed from all seven files.
- Every task: tests of the touched project + `npm run lint` (the 9 pre-existing errors in `realGasBlender.ts` and `compressibility.ts` come from master and are out of scope), then a Conventional Commit with `#67` prefix and the `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` trailer.
- Planner tests run against the built library: run `npm run build-lib` before planner tests whenever the library changed.

## Review Focus

1. Imperial units: a max depth typed in feet is stored in meters and shown back in feet after reload and after switching units (`reLoad`). Test in Task 3.
2. Empty vs 0 deco time: empty means not checked, 0 means no deco allowed; a no-deco dive never violates `maxDecoTime: 0`. Tests in Task 1 (checker) and Task 3 (form).
3. Gas boundaries: air 20.9 % passes `airOnly`, EAN40 passes `nitroxMax40`, hypoxic nitrox 10 % passes `nitroxMax100`, Trimix 15/55 fails `normoxicTrimix`. Tests in Task 1.
4. A rebreather dive already in the plan with `ccrAllowed: false` keeps a circuit dropdown with only its own circuit and OC. Test in Task 2.
5. A failed calculation clears the violations, settings saved by **Use** recalculate all dives and refresh the warning. Tests in Task 2.

---

### Task 1: Library model, gas rules, catalog, checker and dive facts

- [x] Status

**Files:**
- Modify: `projects/scuba-physics/src/lib/certifications/Certification.ts`
- Modify: `projects/scuba-physics/src/lib/certifications/GasRules.ts`, `GasRules.spec.ts`
- Modify: `projects/scuba-physics/src/lib/certifications/CertificationCatalog.ts`, `CertificationCatalog.spec.ts`
- Modify: `projects/scuba-physics/src/lib/certifications/CertificationLimitsChecker.ts`, `CertificationLimitsChecker.spec.ts`
- Modify: `projects/scuba-physics/src/lib/certifications/DiveFactsFactory.ts`, `DiveFactsFactory.spec.ts`
- Modify: `projects/scuba-physics/src/lib/certifications/CertificationFixtures.testing.ts`
- Delete: `projects/scuba-physics/src/lib/certifications/EffectiveCapabilities.ts`, `EffectiveCapabilities.spec.ts`
- Modify: `projects/scuba-physics/src/public-api.ts` (drop the EffectiveCapabilities export)
- Modify: `doc/links.md`

**Interfaces:**
- Produces (all exported from `scuba-physics`):
  - `enum GasLimit { airOnly, nitroxMax40, nitroxMax100, normoxicTrimix, hypoxicTrimix }` (string values equal to the names)
  - `interface GasFraction { fO2: number; fHe: number }` (kept)
  - `interface CertificationLimits { maxDepth?: number; maxDecoTime?: number; gasLimit?: GasLimit; ccrAllowed?: boolean }`
  - `interface Certification { name: string; limits: CertificationLimits }`
  - `enum ViolationKind { maxDepth, decoNotAllowed, maxDecoTime, gas, ccr }`
  - `interface CertificationViolation { kind: ViolationKind; limit?: number; actual?: number; gas?: GasFraction; gasLimit?: GasLimit }`
  - `GasRules.tolerance = 0.005`, `GasRules.allowed(gasLimit: GasLimit | undefined, gas: GasFraction): boolean`
  - `CertificationCatalog.all: Certification[]`
  - `interface DiveFacts { maxDepth: number; isDeco: boolean; decoTime: number; gases: GasFraction[]; isRebreather: boolean }`
  - `CertificationLimitsChecker.check(limits: CertificationLimits, facts: DiveFacts): CertificationViolation[]`
  - `DiveFactsFactory.fromProfile(profile: Segment[], userSegmentsCount: number, ceilings: Ceiling[], options: Options, isRebreather: boolean): DiveFacts`
- Removed: `Agency`, `CertificationSources`, `CertificationCheckResult`, `GasRules.firstViolation`, `GasRules.mostPermissive`, `CertificationCatalog.byId/byIds/byAgency/agencies/agencyName`, `EffectiveCapabilities`, `Capabilities`.

- [x] **Step 1: Rewrite `GasRules.spec.ts` (failing)**

`it.each` over `[gasLimit, gas, expected]`, using the fixtures `air` (0.209/0), `ean32`, `oxygen`, `trimix2135`, plus `ean40 = {0.4, 0}`, `hypoxicNitrox = {0.1, 0}`, `trimix1555 = {0.15, 0.55}`, `trimix1845 = {0.18, 0.45}`:
- `undefined` allows `trimix1555` → true
- `airOnly`: `air` true, `ean32` false, `trimix2135` false, `hypoxicNitrox` false
- `nitroxMax40`: `air` true, `ean40` true, `{0.41, 0}` false, `hypoxicNitrox` false, `trimix2135` false
- `nitroxMax100`: `oxygen` true, `hypoxicNitrox` true, `trimix2135` false
- `normoxicTrimix`: `hypoxicNitrox` true, `trimix1845` true, `{0.176, 0.45}` true (tolerance), `trimix1555` false
- `hypoxicTrimix`: `trimix1555` true

- [x] **Step 2: Rewrite `CertificationCatalog.spec.ts` (failing)**

- `all` has 31 entries, names unique and non-empty.
- every entry has `ccrAllowed: false`.
- spot rows from the design table: `PADI Open Water` → `{ maxDepth: 18, maxDecoTime: 0, ccrAllowed: false }` (no gasLimit key); `PADI Tec 40` → `{ maxDepth: 40, maxDecoTime: 900, gasLimit: normoxicTrimix, ccrAllowed: false }`; `SSI Decompression Diving` → `{ 40, 900, nitroxMax40 }`; `TDI Advanced Trimix` → `{ 100, undefined, hypoxicTrimix }`; `GUE Tech 2` → `{ 75, 5400, hypoxicTrimix }`.
- first name is `PADI Open Water`, last is `GUE Tech 2` (catalog order).
- no name contains `Enriched Air`, `Nitrox 40` or equals `TDI Nitrox` (gas-only entries dropped).

- [x] **Step 3: Rewrite `CertificationLimitsChecker.spec.ts` (failing)**

Helper `facts(overrides: Partial<DiveFacts>): DiveFacts` with defaults `{ maxDepth: 18, isDeco: false, decoTime: 0, gases: [air], isRebreather: false }`.
- empty limits → `[]` for a 100 m deco trimix rebreather dive.
- `maxDepth: 30`: depth 30.4 → `[]` (rounded), depth 31 → `[{ kind: maxDepth, limit: 30, actual: 31 }]`.
- `maxDecoTime: 0`: `isDeco: false` → `[]`; `isDeco: true, decoTime: 60` → `[{ kind: decoNotAllowed }]`.
- `maxDecoTime: 900`: decoTime 900 → `[]`; decoTime 901 → `[{ kind: maxDecoTime, limit: 900, actual: 901 }]`; `isDeco: false, decoTime: 0` → `[]`.
- `gasLimit: nitroxMax40`, gases `[air, ean50, trimix2135]` → two violations `{ kind: gas, gas: ean50, gasLimit: nitroxMax40 }` and the same for `trimix2135`, in gases order.
- `ccrAllowed: false`: `isRebreather: true` → `[{ kind: ccr }]`; `isRebreather: false` → `[]`. `ccrAllowed: true` or undefined with `isRebreather: true` → `[]`.
- all violated at once → order `maxDepth, decoNotAllowed|maxDecoTime, gas…, ccr`.

- [x] **Step 4: Rewrite `DiveFactsFactory.spec.ts` (failing)**

Keep the `calculate` helper, now also passing `isRebreather = false` and returning `ceilings`; `generatedTotal(c)` = sum of `c.profile.slice(c.userCount)` durations.
- no-deco 18 m / 20 min, safety stop always: `isDeco` false, `decoTime` 0, `maxDepth` 18.
- no-deco 18 m / 15 min with EAN50: `isDeco` false, `decoTime` 0.
- deco 40 m / 25 min air, safety stop never: `decoTime === generatedTotal(result)`.
- same, safety stop always and auto: `decoTime === generatedTotal(result) - Time.safetyStopDuration`.
- gases: 40 m / 25 min with air, EAN32, EAN50 → `gases` equals `[air, ean32, ean50]` compositions in first-breathed order, each once.
- `isRebreather` argument `true` → `facts.isRebreather` true.

- [x] **Step 5: Run the library tests to verify they fail**

Run: `ng test scuba-physics --no-watch --include='**/certifications/*.spec.ts'`
Expected: FAIL (compile errors on the removed/renamed members).

- [x] **Step 6: Implement the model and the rules**

- `Certification.ts`: the interfaces and enums listed in Interfaces; delete `Agency`, `CertificationSources`.
- `GasRules.ts`: `allowed(gasLimit, gas)`; helium present means `gas.fHe > 0`. Ranges per design table: `airOnly` O2 within 0.21 ± tolerance; `nitroxMax40` O2 0.21-0.40 ± tolerance; `nitroxMax100` any O2; `normoxicTrimix` helium mixes need O2 ≥ 0.18 - tolerance, mixes without helium always pass; `hypoxicTrimix` and `undefined` always pass.
- `CertificationCatalog.ts`: delete lines 5-29 (URLs), `allFrom`, `cert` signature becomes `(name, limits)`, edition constants and `agencyNames` removed. Values exactly as in the design's mapping table (minutes via `Time.oneMinute`), `ccrAllowed: false` on every entry, a `gasLimit`/`maxDecoTime` key only where the table has a value.
- `doc/links.md`: append `## Certification limits` with one sub-bullet list per agency (PADI, SSI, SDI/TDI, GUE) holding the removed URLs verbatim, as `<url>`.
- `CertificationFixtures.testing.ts`: drop the `Fixtures` class, keep the gas constants, add `ean40`, `hypoxicNitrox`, `trimix1555`, `trimix1845`.
- Delete `EffectiveCapabilities.ts` and its spec, remove its `public-api.ts` export.

- [x] **Step 7: Implement `CertificationLimitsChecker.check` and `DiveFactsFactory.fromProfile`**

Checker: depth compared as `Precision.round(facts.maxDepth) > limits.maxDepth`; `maxDecoTime === 0` gives `decoNotAllowed`, a positive value gives `maxDecoTime` when `decoTime > maxDecoTime`, both only when `facts.isDeco`; one `gas` violation per gas with `!GasRules.allowed`; `ccr` when `ccrAllowed === false && facts.isRebreather`.
Facts: `gases` = distinct compositions of the whole profile in order; `decoTime` = `isDeco ? sum(generated durations) - min(trailingStopsAtLastStop, safetyStopDuration) (only when addSafetyStop) : 0`. Keep the existing `trailingStopsAtLastStop` helper.

- [x] **Step 8: Run the library tests to verify they pass**

Run: `npm run test-lib-ci`
Expected: all pass.

- [x] **Step 9: Lint and commit**

Run: `npx eslint projects/scuba-physics/src/lib/certifications projects/scuba-physics/src/public-api.ts` → no errors.
Commit: `feat: #67 simplify certification limits model to depth, deco time, gas limit and CCR`

---

### Task 2: Planner storage, main-thread check, Dive issues warning and tank hiding

- [x] Status

**Files:**
- Modify: `projects/planner/src/app/shared/models.ts` (AppSettings), `ApplicationSettings.ts` (+spec), `serialization.model.ts`, `preferences.ts`, `preferencesStore.spec.ts`, `PlanUrlSerialization.ts`
- Modify: `projects/planner/src/app/shared/certificationLimits.service.ts` (+spec), `certifications.service.ts` (+spec)
- Modify: `projects/planner/src/app/shared/diveresults.ts` (+spec), `planner.service.ts` (+spec), `projects/planner/src/app/workers/planning.tasks.ts`
- Modify: `projects/planner/src/app/shared/TextConstants.ts`
- Modify: `projects/planner/src/app/plan/dive-issues/dive-issues.component.{ts,html,spec.ts}`
- Modify: `projects/planner/src/app/plan/tanks-complex/tanks-complex.component.{ts,html,spec.ts}`, `tanks-complex.rebreather.spec.ts`
- Modify: `projects/planner/src/app/app-settings/app-settings.component.{ts,html,spec.ts}` (only remove the old multi-select, see Step 7)
- Modify: `projects/planner/src/assets/i18n/*.json`

**Interfaces:**
- Consumes: Task 1 exports.
- Produces:
  - `AppSettings.certificationLimits: CertificationLimits = {}`; `ApplicationSettingsService.certificationLimits` get/set (read and written through the existing `_certificationsVersion` signal), `hideBeyondCertifications` unchanged.
  - `AppOptionsDto.certificationLimits?: CertificationLimits` replaces `certifications?`; `DiveInfoResultDto.diveFacts` and `DiveFactsDto` removed.
  - `CertificationLimitsService.check(facts: DiveFacts): CertificationViolation[]`.
  - `DiveResults.certificationViolations: CertificationViolation[]`, `hasCertificationViolations: boolean`, `updateCertificationViolations(violations: CertificationViolation[]): void`; `diveFacts` / `updateDiveFacts` kept; `certificationCheck`, `certificationClosestExceeded`, `certificationNoDiveCert`, `updateCertificationCheck` removed.
  - `CertificationsService`: `readonly certifications: Certification[]` (= `CertificationCatalog.all`), `readonly gasLimits: GasLimit[]` (enum order), `showHelium(tanks: { he: number }[]): boolean`, `standardGases(showTrimix: boolean): string[]`, `circuitTypes(current: CircuitType): CircuitType[]`. `capabilitiesFor` and `toggled` removed.
  - `TextConstants.gasLimitName(limit?: GasLimit): string` returning `gasLimit.noLimit` or `gasLimit.<enum value>`.

- [x] **Step 1: Write the failing service and storage tests**

- `ApplicationSettings.spec.ts`: `loadFrom` with `certificationLimits: { maxDepth: 30, gasLimit: GasLimit.nitroxMax40 }` → getter returns it; without the field → `{}`; old `certifications: ['padi.ow']` field is ignored.
- `preferencesStore.spec.ts`: "Certification limits are loaded after save" (`{ maxDepth: 40, maxDecoTime: 900, gasLimit: normoxicTrimix, ccrAllowed: false }`, `hideBeyondCertifications: false`) replaces the ids test.
- `certificationLimits.service.spec.ts`: limits `{ maxDepth: 18 }` + facts at 30 m → one `maxDepth` violation; default settings → `[]`.
- `certifications.service.spec.ts` (with `hideBeyondCertifications` on unless stated):
  - `showHelium`: gasLimit `nitroxMax100` → false; `normoxicTrimix` → true; `nitroxMax40` with a tank `he: 20` → true; gasLimit undefined → true; switch off → true.
  - `standardGases(true)` with `nitroxMax40` contains `Air`, `EAN32`, `EAN36`, not `Oxygen`, no trimix; with `airOnly` equals `['Air']`; without gasLimit equals `StandardGases.allNames()`; same array instance on two calls until settings change.
  - `circuitTypes`: `ccrAllowed` undefined → `[oc, pscr, mccr, eccr]`; `false` and current `oc` → `[]`; `false` and current `mccr` → `[oc, mccr]`; switch off with `false` → all four.
- `diveresults.spec.ts`: `updateCertificationViolations([...])` sets `hasCertificationViolations`, which makes `hasWarningEvent` true; `endFailed()` clears violations and facts.
- `planner.service.spec.ts`: in `Dive facts` (`beforeEach(calculateDefaultDive)`): `dive.diveFacts?.gases` equals `[air]`, `isRebreather` false; a 40 m / 30 min dive has `isDeco` true and `decoTime > 0`. `Certification check`: limits `{ maxDepth: 18 }` then `planner.calculate(1)` → `dive.certificationViolations[0].kind === ViolationKind.maxDepth`; default settings → no violations; a spy on `PlanningTasks.diveInfo` result has no `diveFacts` property.

- [x] **Step 2: Write the failing component tests**

- `dive-issues.component.spec.ts` (renderOnPush, set violations through `dive.updateCertificationViolations` and `await fixture.whenStable()`): `#certificationWarning` shows "Plan exceeds certification limits:" and lines `Max. depth 18 m, planned 30 m`, `Decompression stops are not allowed`, `Max. deco time 15 min, planned 20 min`, `EAN50 is not allowed by Nitrox up to 40 %`, `Rebreather dives are not allowed`; no violations → no `#certificationWarning`; imperial units show the depth in ft.
- `tanks-complex.component.spec.ts`: with `ccrAllowed: false` + hide on and an OC dive, `#circuitType` is absent; with an mCCR dive the menu holds only `#circuitOc` and `#circuitMccr`; without limits all four entries exist. Helium column tests switch from certification ids to `gasLimit`.

- [x] **Step 3: Run the planner tests to verify they fail**

Run: `npm run build-lib`, then `ng test planner --no-watch --include='**/{ApplicationSettings,preferencesStore,certificationLimits.service,certifications.service,diveresults,planner.service,dive-issues.component,tanks-complex.component}.spec.ts'`
Expected: FAIL (compile errors / assertions).

- [x] **Step 4: Implement storage and services**

`AppSettings`, `ApplicationSettingsService` (`loadFrom` copies only the four known fields of `source.certificationLimits`), `Preferences` save, `PlanUrlSerialization.fromAppSettingsParam` (receiver's current `certificationLimits`), DTOs, `CertificationLimitsService`, `CertificationsService` (hiding active for gases when the switch is on and `gasLimit !== undefined`; for the circuit when the switch is on and `ccrAllowed === false`; air is always kept in gas lists; `circuitTypes` returns OC first), `TextConstants.gasLimitName`.

- [x] **Step 5: Implement the main-thread check**

`planning.tasks.ts`: remove `DiveFactsFactory` and the `diveFacts` field. `PlannerService.finishDiveInfo`: build facts with `DiveFactsFactory.fromProfile(diveResult.profile, dive.depths.segments.length, diveInfoResult.ceilings, dive.optionsService.getOptions(), dive.optionsService.isRebreather)`, then `updateDiveFacts` and `updateCertificationViolations(this.certificationLimits.check(facts))` before `updateDiveInfo`. `DiveResults`: the violations signal replaces the check result signal, cleared where the check result was cleared.

- [x] **Step 6: Implement the Dive issues warning and the circuit hiding**

- Dive issues: one alert `#certificationWarning`, heading `diveIssues.certExceeds`, one `<li>` per violation kind as in Step 2; helpers `depth(meters?)`, `minutes(seconds?)`, `gasName(gas?)`, `gasLimitName(limit?)` (delegates to `TextConstants`).
- Tanks complex: getter `circuitTypes` delegating to `certifications.circuitTypes(this.schedules.selectedOptions.circuit)`, `readonly circuits = CircuitType`; wrap the `#circuitType` dropdown in `@if (circuitTypes.length > 0)` and each `<li>` in `@if (circuitTypes.includes(...))`.

- [x] **Step 7: Strip the old settings multi-select so the app compiles**

Remove from `app-settings`: the agency/checkbox loop, the "Most permissive" summary, the `certifications` form control and the members `agencies`, `selectedCertifications`, `capabilities`, `certificationsOf`, `agencyName`, `isCertificationSelected`, `certificationToggled`, `maxDepthDisplay`, `o2Percent`, plus their spec cases. Keep the card with the hint, the hide switch and the disclaimer (Task 3 adds the new controls).

- [x] **Step 8: Translations**

en: `gasLimit.noLimit` "No limit", `gasLimit.airOnly` "Air only", `gasLimit.nitroxMax40` "Nitrox up to 40 %", `gasLimit.nitroxMax100` "Nitrox up to 100 %", `gasLimit.normoxicTrimix` "Normoxic trimix", `gasLimit.hypoxicTrimix` "Hypoxic trimix"; `diveIssues.certExceeds` "Plan exceeds certification limits:", `diveIssues.certGasNotAllowed` "is not allowed by", `diveIssues.certCcr` "Rebreather dives are not allowed". Remove `diveIssues.certExceedsClosest`, `certNoDiveCert`, `certMaxO2`, `certMinO2`, `certHelium`, `certMaxHe`, `certDecoGas` and `settings.gasOnlyHint`, `mostPermissive`, `maxDepth`, `noDepthLimit`, `decoAllowed`, `noDeco`, `o2UpTo`, `anyO2`, `helium`, `noHelium` from all seven locales; add the new keys to all seven (English fallback, existing translations kept where the meaning stays).

- [x] **Step 9: Run all planner tests and lint**

Run: `npm run test-ci` → all pass. `npm run lint` → only the 9 pre-existing master errors.

- [x] **Step 10: Commit**

`feat: #67 check simplified certification limits on the main thread`

---

### Task 3: Settings certifications card

- [ ] Status

**Files:**
- Modify: `projects/planner/src/app/app-settings/app-settings.component.{ts,html,spec.ts}`
- Modify: `projects/planner/src/app/shared/certifications.service.ts` (+spec)
- Modify: `projects/planner/src/app/shared/UnitConversion.ts` (`decoTime` range in both range classes), `ValidatorGroups.ts`
- Modify: `projects/planner/src/assets/i18n/*.json`

**Interfaces:**
- Consumes: `CertificationsService.certifications`, `gasLimits`, `TextConstants.gasLimitName`, `ApplicationSettingsService.certificationLimits`.
- Produces:
  - `interface CertificationLimitsForm { maxDepth: number | null; maxDecoTime: number | null; gasLimit: GasLimit | null; ccrAllowed: boolean }` in `certifications.service.ts`.
  - `CertificationsService.toForm(limits: CertificationLimits): CertificationLimitsForm` (depth in current units rounded by `Precision.round`, deco time in minutes, `ccrAllowed: limits.ccrAllowed !== false`) and `fromForm(values: CertificationLimitsForm): CertificationLimits` (null → key absent, depth `units.toMeters`, minutes → seconds).
  - `RangeConstants.decoTime: [number, number] = [0, 1440]`, `decoTimeLabel`.
  - `ValidatorGroups.optionalRangeFor(range: [number, number]): ValidatorFn[]` (min/max without required), getters `certificationDepth` (`ranges.depth`) and `certificationDecoTime` (`ranges.decoTime`).

- [ ] **Step 1: Write the failing service tests**

`certifications.service.spec.ts`: `toForm({})` → `{ maxDepth: null, maxDecoTime: null, gasLimit: null, ccrAllowed: true }`; `toForm({ maxDepth: 30, maxDecoTime: 900, gasLimit: nitroxMax40, ccrAllowed: false })` metric → `{ 30, 15, nitroxMax40, false }`; imperial maxDepth 30 m → 98 ft; `fromForm` of the metric example → the original limits; `fromForm({ null, null, null, true })` → `{ ccrAllowed: true }`; imperial `fromForm` maxDepth 98 ft → ≈ 29.87 m (`toBeCloseTo(29.87, 2)`).

- [ ] **Step 2: Write the failing component tests**

`app-settings.component.spec.ts`:
- the certification dropdown `#certificationName` shows "No limit" initially; its menu lists "No limit" first, then the 31 catalog names.
- selecting `PADI Tec 40` changes only the dropdown text: `#certMaxDepth` stays empty, app settings unchanged.
- pressing `#useCertification` fills `#certMaxDepth` 40, `#certMaxDecoTime` 15, `#certGasLimit` "Normoxic trimix", `#certCcrAllowed` unchecked; app settings still unchanged.
- then pressing the page **Use** button stores `{ maxDepth: 40, maxDecoTime: 900, gasLimit: normoxicTrimix, ccrAllowed: false }`.
- selecting "No limit" and `#useCertification` empties the fields, switch on; Use stores `{ ccrAllowed: true }`.
- `#certMaxDepth` 400 → `is-invalid` and the message below; empty → valid; `#certMaxDecoTime` -1 → invalid, 0 → valid.
- imperial: stored `maxDepth: 30` shows 98; after switching units and Use, the field shows the converted value (Review Focus 1).
- reset to default clears the four limit fields and resets the dropdown to "No limit".

- [ ] **Step 3: Run them to verify they fail**

Run: `ng test planner --no-watch --include='**/{app-settings.component,certifications.service}.spec.ts'` → FAIL.

- [ ] **Step 4: Implement**

- Form controls `certMaxDepth`, `certMaxDecoTime`, `certGasLimit`, `certCcrAllowed` initialized from `certifications.toForm(appSettings.certificationLimits)`; `use()` writes `appSettings.certificationLimits = certifications.fromForm(...)`; `reLoad()` re-patches `certMaxDepth`; `resetToDefault()` patches `toForm({})` and clears the dropdown selection.
- Component field `selectedCertification?: Certification` (undefined = No limit), thin handlers `selectCertification(cert?)`, `useCertification()`, `selectGasLimit(limit?)`.
- Template, top to bottom: hint, the certification dropdown (`#certificationName`, salinity-style input-group with readonly input + split toggle + menu) with the `#useCertification` button (`btn btn-secondary`) in the same input group, the max depth input [units.length], the max deco time input [min], the gas limit dropdown `#certGasLimit` (same style, "No limit" first, then `gasLimits`), the `#certCcrAllowed` form switch, the hide switch, the disclaimer. Each input with `[class.is-invalid]` and a `text-danger` message below using `validation.needsNumber` + range label. Layout in `col-12` rows like the limits card.
- Translations (all seven locales, English fallback): `settings.certificationsHint` "Select your certification and press Use certification, or enter your own limits. Empty fields are not checked, deco time 0 means no decompression stops.", `settings.certificationLabel` "Certification", `settings.useCertification` "Use certification", `settings.certMaxDepthLabel` "Max. depth", `settings.certMaxDecoTimeLabel` "Max. deco time", `settings.certGasLimitLabel` "Gas limit", `settings.certCcrAllowedLabel` "Rebreather dives allowed".

- [ ] **Step 5: Run tests and lint**

Run: `npm run test-ci` → all pass; `npm run lint` → only the pre-existing master errors.

- [ ] **Step 6: Commit**

`feat: #67 certification preset dropdown and editable limits in settings`

---

### Task 4: Help documents

- [ ] Status

**Files:**
- Modify: `doc/settings.md` (section "Certifications"), `doc/diveinfo.md` (section "Certification limits")

- [ ] **Step 1: Rewrite both sections**

settings.md: the dropdown with "No limit" default, "Use certification" fills the fields only, the four fields (empty = not checked, deco 0 = no deco, gas limit values and what each allows, rebreather switch incl. pSCR), the hide switch (helium inputs, standard gases, circuit type dropdown, values in use stay visible), saved by **Use**, the disclaimer. diveinfo.md: the checks and the new deco time definition (whole ascent of a deco dive including ascent segments, without the safety stop), warning shown only for a calculated dive, link to settings.

- [ ] **Step 2: Verify**

Re-read both sections against the design; no removed concept (agencies, multiple certifications, gas-only
certifications, "Most permissive") is mentioned. Relative links `./settings.md` and `./diveinfo.md` keep their
file names.

- [ ] **Step 3: Commit**

`docs: #67 describe simplified certification limits`

---

### Task 5: Final branch review

- [ ] Status

- [ ] **Step 1:** Dispatch a fresh code-reviewer subagent on the most capable model over `git merge-base master HEAD..HEAD` restricted to the commits of this plan (from `b9668fd1`), passing this plan, its Review Focus and the design.
- [ ] **Step 2:** Fix Critical and Important findings test-first, commit each fix, then stop for the user's review.
