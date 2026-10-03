# Certification limits — design spec

> **DRAFT — not approved.** Written for review by Marshall before `superpowers:writing-plans`.
> Issue: jirkapok/GasPlanner#67 "Certification limits should be configurable".
> Companion research: [`2026-10-02-certification-catalog-research.md`](2026-10-02-certification-catalog-research.md).

## 1. Goal and intent

### What was asked

- Issue #67 (jirkapok): divers have certification limits they intend to respect (e.g. max deco time). Show TTS (already
  done — dive info row "Time to surface"), let the user configure TTS/depth limits, warn when a plan exceeds them.
- jirkapok's follow-up proposal: a settings card; either preset levels (OW/AOW 40 m, normoxic trimix 60 m, hypoxic
  unlimited) or raw depth/deco limits; maybe CCR; warnings and/or hiding UI features.
- Marshall (comment + decisions for this spec):
  - Limits come from a **catalog of certifications keyed by agency + cert**, because agencies differ (e.g. TDI limits
    depth but not deco time). Each cert defines only the limits its agency actually imposes; **missing = no limit**.
  - Agencies in v1: **PADI, SSI, SDI/TDI, GUE**.
  - The user **selects their certs** (multiple).
  - Limits produce **warnings in dive issues** AND **hide UI features beyond the cert** (trimix/He inputs, extra deco
    tanks, hypoxic mixes), with an "advanced mode"-style toggle still able to show everything.

### Assumptions made by this draft (to confirm — see §13)

- Limits are advisory. The planner never refuses to calculate and never mutates a plan to fit a cert.
- No certs selected ⇒ exactly today's behaviour (no warnings, nothing hidden).
- CCR is out of scope (the app is OC-only today).
- Catalog values are only the ones verifiable from published agency sources (see research doc). Unverified values are
  either left out (= no limit) or shipped behind an explicit "unverified" flag — decision in §13.

## 2. Glossary

| Term | Meaning |
|---|---|
| Cert | One catalog entry, e.g. `PADI Tec 45`. Identified by a stable string id `padi.tec45`. |
| Limits | Per-cert constraint values (`maxDepth`, `decoAllowed`, `maxDecoTime`, `maxO2`, `minO2`, `heliumAllowed`, `maxDecoGases`, `maxPpO2`, `maxDecoPpO2`). `undefined` = agency imposes no limit. |
| Effective limits | What the app enforces for the user's selection (§4). |
| Capabilities | Boolean/numeric UI gates derived from effective limits (§7). |
| Violation | One limit broken by a calculated dive, e.g. `{ kind: maxDepth, limit: 30, actual: 42 }`. |

## 3. Catalog data model (scuba-physics)

New folder `projects/scuba-physics/src/lib/certifications/`, exported from `public-api.ts`. Pure data + pure
functions, no Angular. Lives in the library because it is domain logic (CLAUDE.md: "push logic into scuba-physics").

```ts
export enum Agency { padi = 'padi', ssi = 'ssi', tdiSdi = 'tdi', gue = 'gue' }

/** All values metric, fractions for gases. undefined = this agency does not limit it. */
export interface CertificationLimits {
    maxDepth?: number;          // m
    decoAllowed?: boolean;      // false = no-stop diving only
    maxDecoTime?: number;       // seconds of mandatory stop time (excl. safety stop), see §5.2
    maxDecoTimeBackGasOnly?: number; // seconds; stricter limit when no deco gas is used (PADI Tec 40 2023: 10 vs 15 min)
    maxO2?: number;             // highest fO2 allowed in any tank (e.g. 0.4, 1)
    minO2?: number;             // lowest fO2 allowed (hypoxic limit), e.g. 0.18
    heliumAllowed?: boolean;    // false = no He in any tank. Independent of decoAllowed (GUE Rec 2: triox 30/30, no deco)
    maxHe?: number;             // highest fHe allowed (PADI Tec 40 trimix option 0.35, Tec 50 0.40)
    maxDecoGases?: number;      // count of tanks other than the first/bottom tank. Agencies publish training
                                // requirements, not caps (except SSI 2018 "max two gas switches") — see §13 Q12
    maxPpO2?: number;           // bar, working phase — only if the agency states one
    maxDecoPpO2?: number;       // bar, deco phase — only if the agency states one
}

export interface Certification {
    id: string;                 // 'padi.tec45' — persisted, never renamed
    agency: Agency;
    name: string;               // display name as the agency spells it, e.g. 'Tec 45'
    level: number;              // ordering inside the agency ladder (UI sorting, closest-cert tie-break)
    edition: string;            // standards edition the values come from, e.g. 'GUE v10.2', 'SSI EMS 2024', 'TDI v0126'
    limits: CertificationLimits;
    sources: string[];          // URLs from the research doc, for maintainers (not shown in UI)
}

export class CertificationCatalog {
    public static readonly all: Certification[];
    public static byId(id: string): Certification | undefined;
    public static byAgency(agency: Agency): Certification[];
}
```

Notes:

- Catalog values are copied **only** from the research doc's verified cells. A cell marked UNVERIFIED there is
  omitted (= no limit) unless Marshall decides otherwise (§13 Q3).
- Agency names are proper nouns, not translated; cert display names stay in the catalog (they are brand names, which
  is compatible with the CLAUDE.md "user-facing text in templates" rule because they are data, not UI copy).
  Limit-kind labels and warning text go through the existing `ngx-translate` JSON files
  (`projects/planner/src/assets/i18n/*.json`), like all other dive-issues text today. (CLAUDE.md still says "literal
  strings in templates"; the codebase has since moved to `| translate` keys — follow the code, see §13 Q15.)
- A unit test asserts every catalog entry has ≥1 source URL, a non-empty edition and a unique id.
- Proposed v1 cert list (from the research doc), ids in brackets:
  - PADI: Open Water `padi.ow`, Advanced Open Water `padi.aow`, Deep `padi.deep`, Enriched Air `padi.ean`,
    Tec 40 `padi.tec40`, Tec 45 `padi.tec45`, Tec 50 `padi.tec50`, Tec Trimix 65 `padi.trimix65`,
    Tec Trimix `padi.trimix`.
  - SSI: Open Water `ssi.ow`, Advanced Open Water `ssi.aow`, Deep Diving `ssi.deep`, Enriched Air Nitrox (32)
    `ssi.ean`, Nitrox 40 `ssi.ean40`, Decompression Diving `ssi.deco`, Extended Range Nitrox `ssi.ern`,
    Extended Range `ssi.er`, Extended Range Trimix `ssi.ertx`, Technical Extended Range `ssi.ter`,
    Technical Extended Range Trimix `ssi.tertx`, Hypoxic Trimix `ssi.hypoxic`.
  - SDI/TDI: SDI Open Water `sdi.ow`, SDI Advanced Adventure `sdi.adv`, SDI Deep `sdi.deep`, TDI Nitrox `tdi.ean`,
    TDI Advanced Nitrox `tdi.advean`, TDI Decompression Procedures `tdi.deco`, TDI Extended Range `tdi.er`,
    TDI Trimix `tdi.trimix`, TDI Advanced Trimix `tdi.advtrimix`.
  - GUE: Open Water (Rec 1) `gue.rec1`, Advanced Open Water (Rec 2) `gue.rec2`, Master Diver (Rec 3) `gue.rec3`,
    Tech 1 `gue.tech1`, Tech 2 `gue.tech2`. Fundamentals omitted (a rating/prerequisite, not a depth cert).

## 4. Effective limits from multiple selected certs

### Problem with naive "most permissive per field"

Taking the max of each field independently can create a combination no single cert grants. Example from the
research: GUE Rec 2 (30 m, triox 30/30 allowed, no deco) + TDI Decompression Procedures (45 m, deco, no helium) ⇒
per-field union yields "45 m deco dive on trimix", which neither cert covers.

### Recommendation: "any single cert covers the dive"

- **Checking (warnings):** a dive is within limits if **at least one** selected cert has zero violations against it.
  If none does, report the violations of the cert with the **fewest** violations (tie → highest `level`, then catalog
  order), and name that cert in the warning header ("Exceeds PADI Tec 45: …").
- **UI capabilities (hiding):** use the per-field **most permissive** union (§7). Hiding is about "could any of my
  certs ever use this input", so union is correct here; the checker catches combinations nobody covers.

```ts
export class CertificationLimitsChecker {
    /** Pure: returns [] when any cert covers the dive or no certs are given. */
    public static check(certs: Certification[], facts: DiveFacts): CertificationCheckResult;
}

export interface DiveFacts {
    maxDepth: number;           // m, from calculated profile
    decoTime: number;           // s, mandatory stop time, see §5.2
    isDeco: boolean;            // NDL exceeded
    gases: { fO2: number; fHe: number }[];   // tanks actually used in the profile
    decoGasCount: number;       // tanks used besides the first
    maxPpO2Bottom?: number;     // optional, only if ppO2 limits stay in scope
    maxPpO2Deco?: number;
}
// gases[] gives max fO2, min fO2 and max fHe; decoGasCount > 0 selects maxDecoTime vs maxDecoTimeBackGasOnly.

export interface CertificationCheckResult {
    coveredBy?: Certification;         // first cert with no violations
    closest?: Certification;           // set when coveredBy is undefined
    violations: CertificationViolation[];
}

export enum ViolationKind { maxDepth, decoNotAllowed, maxDecoTime, maxO2, minO2, helium, maxHe, decoGases, ppO2, decoPpO2 }
export interface CertificationViolation { kind: ViolationKind; limit: number; actual: number; }

export class EffectiveCapabilities {
    public static fromCerts(certs: Certification[]): Capabilities;   // union, undefined = unlimited
}
```

Selection hygiene (UI only): selecting a cert does **not** auto-select lower ones; the any-cert rule makes that
unnecessary as long as each catalog entry carries its full limits (e.g. Tec 45 explicitly allows nitrox).

## 5. Where checks run

### Options considered

| | A. New `EventType`s inside `ProfileEvents` (worker) | B. Pure checker in scuba-physics, invoked app-side (recommended) |
|---|---|---|
| Data needed | Selected certs must go into `EventOptions` + worker DTOs (`serialization.model.ts`, both worker factories) | Uses data the main thread already has: waypoints, tanks, `noDecoTime` |
| Fits "any cert covers it" | Awkward: events are per-timestamp, the rule is whole-dive | Natural |
| Settings change | Requires recalculation | Re-check without recalculation (but settings `use()` already recalculates all dives) |
| Ignored-issues filter | Reuses `IgnoredIssuesService` | Needs own "show certification warnings" switch or none |
| Coupling | Grows `EventType` with non-physics concerns | Keeps `ProfileEvents` physics-only |

**Recommendation: B.** `CertificationLimitsChecker` (pure, in scuba-physics, unit-tested) is called from a thin new
planner service `CertificationLimitsService` after a dive's profile + dive info are finished
(`PlannerService.finishDiveInfo`), storing `CertificationCheckResult` on `DiveResults` (new field
`certificationCheck`). Name clash note: `EventType.maxDepth` already exists (algorithm's 120 m tested-range warning) —
option B avoids overloading it.

### 5.1 Facts extraction

`DiveFacts` is built in scuba-physics by a pure helper from `Segment[]` (calculated profile), `startAscentIndex`, tanks
and `noDecoTime`, so the planner service only passes data through.

### 5.2 Definition of "deco time" (needs confirmation)

Agencies phrase it as "up to N minutes of decompression". GUE explicitly means "unadjusted decompression" from GUE
DecoPlanner (GF 20/85 reference), so the planner's value with the user's own GF will differ — the warning compares
against the user's plan as calculated, and the help text says so. Proposal: **sum of durations of mandatory decompression stop
segments** in the calculated ascent (flat segments after `startAscentIndex`), **excluding** the automatic safety stop and
ascent travel time. Alternative: TTS minus direct-ascent time. TTS shown in dive info today is the **emergency** ascent
(`Segments.duration(emergencyAscent)` in `planning.tasks.ts`), so it is not a suitable deco-time measure as-is.

## 6. Settings UI

New card in `app-settings.component.html`, same grid classes as the existing cards
(`col col-12 col-sm-7 col-lg-5 col-xl-4 col-xxl-3 mt-3`), title "Certifications":

- For each agency: a collapsible group (MDB accordion or plain list) with one `form-check` checkbox per cert, sorted by
  `level`. Multi-select across agencies.
- Summary line under the list: "Effective: max 45 m, deco, nitrox up to 100 %, no helium" (computed by
  `EffectiveCapabilities`, formatted in the component, text pieces from i18n keys).
- Switch "Hide features beyond my certifications" (see §8).
- "Reset to default" clears the selection; "Use" applies, as for all other settings (settings card is the one place
  that doesn't apply immediately — existing behaviour of `AppSettingsComponent.use()`).
- Disclaimer line: values are from published agency material, may be out of date, the user's instructor/agency
  standards win.
- Mobile: same card, full width at `col-12`.

Form: extend `settingsForm` with `certifications: FormControl<string[]>` (or a `FormGroup` of booleans keyed by id).
No numeric inputs ⇒ no range validation needed.

## 7. UI elements hidden per capability

Hiding applies only when certs are selected **and** the hide switch is on **and** the current plan doesn't already use
the hidden feature (never hide a field that holds a non-default value — show it and let the warning explain).

| Capability (from union) | When hidden | Component / element |
|---|---|---|
| `heliumAllowed === false` | no selected cert allows He | `tanks-complex.component.html`: He column header, `tankHe` inputs (desktop + mobile accordion), He validation messages; `oxygen-dropdown` gets `[showTrimixGases]="false"` (falls back to `StandardGases.nitroxNames()` and `ranges.nitroxOxygen`) |
| `minO2` (lowest across certs; undefined = any) | no cert allows mixes below 18 % O2 (hypoxic) | `oxygen-dropdown` standard gas list filtered to drop Trimix 15/55, 12/60, 10/70 — needs a new input e.g. `minO2` on `OxygenDropDownComponent` |
| `maxO2` | max over certs | `oxygen-dropdown` / `app-oxygen` (simple): filter standard gases above it (e.g. hide EAN50/O2 when max 40 %). O2 input `max` is **not** clamped — range validation stays the UnitConversion range; exceeding cert is a warning, not an invalid input |
| `maxO2 === 0.21` (air only) | no nitrox cert | Hide gas-mix dropdown menu entries except Air; keep the O2 input visible (user may still type) — see §13 Q6 and Q14 |
| `maxHe` | max over certs | Not hidden; He input keeps `ranges.tankHe`. Exceeding is a warning |
| `maxDecoGases` | max over certs (only if Q12 accepts training counts as caps) | `tanks-complex`: hide "add tank" button when `tanks.length >= 1 + maxDecoGases` |
| `decoAllowed === false` | no cert allows deco | No input to hide (deco is a consequence of depth/time). Optionally hide "Max bottom time / Use" helpers? — not proposed |
| `maxDepth` | — | Not hidden. Depth inputs keep UnitConversion ranges; exceeding is a warning |
| ppO2 limits | — | Not hidden. `app-diver` ppO2 inputs unchanged |

Out of view: calculators (nitrox, gas blender, NDL table, etc.) are not filtered.

## 8. Interaction with `isComplex` (simple / extended view)

Today `ViewSwitchService.isComplex` (switch "Extended/Trimix" in `diveoptions` header) swaps
`tanks-simple`↔`tanks-complex` and `depths-simple`↔`depths-complex`, and shows the options tabs. Switching back to simple
calls `DiveSchedules.setSimple()` which truncates to one tank and resets trimix to air.

Recommendation — keep them orthogonal:

- `isComplex` keeps its meaning (multi-tank, multi-level, all options). It is **not** hidden by certs, because
  multi-level plans and conservatism tabs are useful to recreational divers too.
- Cert hiding (§7) applies **inside** whichever view is active, and only when the "Hide features beyond my
  certifications" switch is on. Marshall's "advanced mode shows everything" is satisfied by turning that switch off.
- The simple view already hides helium and extra tanks; the only cert effect there is the filtered nitrox standard-gas
  list (`app-oxygen`).

Alternative (Marshall's comment): reuse `isComplex` as the "show everything" toggle. Rejected in this draft because
it couples two concepts — a recreational diver who wants multi-level plans would be forced to also see trimix. Listed
as open question §13 Q5.

## 9. Persistence

- Local only. Add to `AppSettings` (`shared/models.ts`): `certifications: string[] = []`,
  `hideBeyondCertifications = true`.
- `AppOptionsDto` (`serialization.model.ts`) gains optional `certifications?: string[]` and
  `hideBeyondCertifications?: boolean`. Optional because old stored preferences lack them.
- `ApplicationSettingsService.loadFrom`: `certifications = (source.certifications ?? []).filter(id => CertificationCatalog.byId(id))`
  (drops unknown/renamed ids silently), `hideBeyondCertifications = source.hideBeyondCertifications ?? true`.
- `Preferences.toAppSettings` writes them.
- URL sharing (`PlanUrlSerialization`): **not** serialized. The URL only carries `isComplex,imperial` in `&ao=` and
  fills the rest of `AppOptionsDto` from current local settings — certs follow the same path, so a shared plan is
  evaluated against the **receiver's** certs.
- `SettingsNormalizationService`: nothing to normalize (no numeric values).
- Back-compat: no stored certs ⇒ empty selection ⇒ no warnings, no hiding = today.

## 10. Warnings UX

- `dive-issues.component.html`: new block after events, before OTU/CNS, `alert alert-warning`, shown when
  `dive.certificationCheck.violations.length > 0` and dive info is calculated:
  "Plan exceeds your certification (closest: PADI Tec 45):" + one line per violation, e.g. "max depth 45 m, planned
  52 m", "deco time 15 min, planned 22 min", "helium not allowed (Trimix 18/45)".
- Units via `UnitConversion` (depth) and `DurationPipe`/minutes, as other issues do.
- Severity: warning (yellow), consistent with existing high ppO2/MND warnings; never `alert-danger`.
- Dive info tab badge: whatever drives the current issues-count indicator should include these (check during
  planning).
- No "ignore" toggle in the Ignored-issues card: unselecting certs is the off switch.
- Diff view (`diff/`) not changed in v1.

## 11. Testing strategy (TDD per CLAUDE.md)

scuba-physics unit tests (`ng test --project scuba-physics`):

- `CertificationCatalog`: unique ids, every entry has sources, `byAgency` ordering by level.
- `CertificationLimitsChecker`: empty certs ⇒ no violations; each `ViolationKind` boundary (equal = OK, above =
  violation); undefined limit never violates; any-cert-covers rule incl. the "deep + deco" counter-example; closest-cert
  tie-breaking.
- `DiveFacts` extraction: deco time excludes safety stop and travel; no-deco dive ⇒ 0; unused tanks not counted.
- `EffectiveCapabilities.fromCerts`: union semantics, undefined dominates.

planner component/service tests:

- `ApplicationSettingsService.loadFrom` back-compat (missing fields, unknown ids).
- `PreferencesStore` round trip with certs.
- `AppSettingsComponent`: select certs + use ⇒ settings updated; reset clears.
- `DiveIssuesComponent`: renders violation block; nothing when no certs.
- `TanksComplexComponent` / `OxygenDropDownComponent`: He column hidden/shown per capability and hide switch; never
  hidden when a tank already has He; add-tank hidden at `maxDecoGases`.
- E2E: one happy path — select a cert in settings, plan beyond it, see warning (only if a new page is added; settings
  is existing, so likely component tests suffice per CLAUDE.md).

## 12. Out of scope (v1)

- CCR / SCR certs and planning.
- Agencies beyond PADI, SSI, SDI/TDI, GUE (NAUI, BSAC, CMAS, IANTD, RAID, UTD, …) — model supports adding them.
- User-defined custom limits (jirkapok's "raw depth/deco" alternative) — could be a later "Custom" pseudo-cert.
- Junior / age-based limits, environment specialties (cave, wreck penetration, ice), solo, altitude.
- Enforcing limits in calculators.
- Gas density / END policies per agency (GUE has strong opinions, but kept to existing density/END settings).
- Blocking or auto-fixing plans.

## 13. Open questions for Marshall

1. **Combination rule:** accept "any single cert covers the dive" for warnings + per-field union for hiding (§4)?
2. **Deco time definition** (§5.2): mandatory stop time excl. safety stop, or TTS-based?
3. **Unverified catalog values:** omit (= no limit), ship with an "unverified" marker shown in the settings card, or
   block release until verified?
4. **Training vs certified limits:** several agencies publish a *training* depth (e.g. AOW 30 m) and a *recommended*
   certified depth that differs. Which one goes into the catalog?
5. **Hiding toggle:** separate "Hide features beyond my certifications" switch (draft) vs reusing `isComplex` as
   "advanced mode"?
6. **Air-only certs:** for OW-only users, hide the nitrox dropdown entries only, or also hide/disable the O2 input?
7. **ppO2 limits:** include agency ppO2 limits in checks, or leave ppO2 to the existing per-dive Diver settings and
   existing high-ppO2 events (avoid double warnings)?
8. **Checks location:** confirm option B (app-side, pure checker in lib) over new `EventType`s in `ProfileEvents`.
9. **Junior / age variants and specialties** (e.g. PADI Deep vs AOW): include specialties like Deep/Enriched Air as
   separate certs (draft: yes) — confirm the list in the research doc.
10. **Implied certs:** should selecting `Tec 50` auto-tick `Tec 40/45` and `Enriched Air`? Draft says no (each entry is
    self-contained).
11. **Upstream acceptance:** jirkapok asked "how to define uniform limits across agencies" — confirm the catalog
    approach with the maintainer before implementation, since the data carries a maintenance burden as agencies
    revise standards.
12. **Deco-gas counts:** agencies publish how many stages a course *trains with*, not a cap (except SSI 2018 "max two
    gas switches"). Use them as caps for warnings/hiding the add-tank button, or drop `maxDecoGases` in v1?
13. **Conflicting / version-dependent values:** PADI Tec 45 deco gas (EAN50 vs O2), GUE Tech 2 deco (60 vs 90 min),
    SSI 2018 vs 2024 numbers — draft uses the newest edition and omits the conflicting Tec 45 deco-gas `maxO2`.
14. **Recreational "implied air" limits:** PADI OW/AOW don't *state* "air only"; treat as `maxO2 = 0.21` (nitrox needs
    a separate EA cert) or leave unlimited?
15. **CLAUDE.md drift:** the i18n convention in CLAUDE.md (literal template strings) no longer matches the code
    (`ngx-translate` keys in 7 languages). Confirm new strings go into `en.json` (+ other locales as English fallbacks?).
