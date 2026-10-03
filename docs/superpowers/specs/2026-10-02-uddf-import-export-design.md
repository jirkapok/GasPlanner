# UDDF plan import/export — design

> **DRAFT — not approved.** Research + proposal for review. No product code exists yet.

- Issue: jirkapok/GasPlanner#34 "Import/Export dive to compare from well known file format" (body only links the `xml-js` npm package).
- Related, out of scope: #78 (logbook / thesis).
- Branch: `feat/34-import-export`.

## 1. Intent

### What the user decided

- First deliverable is **UDDF plan export and import**.
- Not a native Dugong JSON file format, and not import of real logged dives.
- The purpose (from the issue title) is to bring a dive into the app so it can be **compared**.

### Assumptions in this draft (need confirmation)

- A1: Export works on the **selected dive** and also on **all dives** (one file, one UDDF repetition group).
- A2: Import accepts a file with **one or many** dives. Each accepted dive becomes a **new `DiveSchedule`**, added after the existing dives. Existing dives are never overwritten.
- A3: Files that look like a **real dive log** (many dive computer samples) are **rejected** with a clear message. The other option is simplification (see Open questions Q1).
- A4: The comparison UI does not change. `ProfileComparatorService` and `DiffComponent` already compare any two `DiveSchedules`, and they default to dive 1 vs dive 2.
- A5: A file exported by Dugong and imported again restores the plan **exactly** (lossless round trip). Files from other apps are imported **best effort**.

## 2. UDDF research summary

Source of truth: UDDF 3.2.1 spec, https://www.streit.cc/extern/uddf_v321/en/index.html. Element pages are cited in §10.

### 2.1 Format facts that matter

- **SI units everywhere**: depth in m, time in s, pressure in Pa, tank volume in m³, temperature in K, consumption in m³/s, density in kg/m³, gas content as a fraction (0.0–1.0).
- **Top-level order is compulsory**: `generator, mediadata, maker, business, diver, divesite, gasdefinitions, decomodel, profiledata, tablegeneration, divetrip, divecomputercontrol`. Empty sections can be left out, but the order must be kept.
- **Namespace / version**: the spec examples use `<uddf version="3.2.x">` with no namespace. Subsurface writes `xmlns="http://www.streit.cc/uddf/3.2/"` with `version="3.2.0"`. Its importer reads files with no namespace, the 3.2 namespace and the 3.1 namespace. **The reader must match elements by `localName` and ignore the namespace.**
- **Gases**: `gasdefinitions/mix[@id]` holds `o2`, `he`, `n2`, `ar`, `h2` (fractions) and an optional `name`. `maximumpo2` is a per-mix ppO2 limit. If it is given, `maximumoperationdepth` must not be.
- **Dive container**: `profiledata/repetitiongroup[@id]/dive[@id]`. `dive` has `informationbeforedive`, `applicationdata`, `samples`, `tankdata*` and `informationafterdive`.
- **Tanks**: `dive/tankdata[@id]` has `link ref` (to a mix, and/or to an equipment `tank`), `tankvolume` (m³), `tankpressurebegin` (Pa, compulsory), `tankpressureend` and `breathingconsumptionvolume` (m³/s). UDDF has **no working pressure** element.
- **Profile**: `samples/waypoint` needs `depth` and `divetime`. The first waypoint **must** be at depth 0 m, time 0 s, and carry a `switchmix ref`. The last waypoint must also be at the surface. Values are interpolated linearly between waypoints. A profile needs at least 3 waypoints. Simulation programs "should store profiles with the least necessary number of waypoints". `switchmix` points to a **mix, not a tank**.
- **Planned dives have a standard home**: `informationbeforedive/plannedprofile[@startmix,@startdivemode]/waypoint*`. The spec describes it as the profile "planned" before the dive, so that it can be compared with the real one afterwards. Its example is a full plan **including the ascent to the surface**.
  - `informationafterdive/diveplan` is **not** a plan. It is a DAN DL7 keyword (`none | table | dive-computer | another-diver`).
  - `tablegeneration/calculateprofile/profile/inputprofile` is an instruction to compute an ascent from an input profile with a deco model. That matches Dugong's idea well, but no mainstream logbook reads it. It is rejected as the primary carrier.
- **Deco model**: `decomodel/buehlmann[@id]` has `gradientfactorlow` and `gradientfactorhigh` (fractions 0–1) and optional `tissue` rows. A dive points to it with `informationbeforedive/link ref`.
- **Other homes before the dive**: `altitude` (m), `surfacepressure` (Pa), `surfaceintervalbeforedive/passedtime` (s) or `<infinity/>`, and `datetime`.
- **Water density** (salinity) lives only in `divesite/site/sitedata/density` (kg/m³) or in `tablegeneration`. Using it needs a site entity and a link to it.
- **`applicationdata`** (child of `dive`) is the documented extension point for program-specific data. The registered child names are `decotrainer`, `hargikas`, `heinrichsweikamp`, `tausim` and `tautabu`. The spec asks authors to email the maintainer to register a new name. **An unregistered `<dugong>` child will fail strict XSD validation** (see Q4).
- `generator` is compulsory. It has `name`, `type` (`logbook`, `divecomputer`, …), `manufacturer`, `version` and `datetime`.

### 2.2 How other tools emit and read UDDF (quirks)

- **Subsurface** (`xslt/uddf-export.xslt`, `xslt/uddf.xslt`):
  - Exports `version="3.2.0"` in the 3.2 namespace.
  - Mix ids look like `mix(32/0)`, and `o2`/`he` are written as fractions with 2 decimals.
  - `tankvolume` is liters ÷ 1000, and `tankpressurebegin` is bar × 100000.
  - Exports logged samples only. Neither direction reads or writes `plannedprofile`.
  - On import, it takes gases from `tankdata/link → mix` and gas changes from `waypoint/switchmix`.
- **Shearwater Cloud**:
  - Writes `o2` as a fraction (`0.32`).
  - Older exports left out the `tankdata → mix` link. The reader must not assume that link exists.
  - Multiple transmitters appear as several `tankdata`, plus waypoint `tankpressure ref`.
  - Known bug: Fahrenheit temperatures were written as if they were °C. That does not affect us.
  - Shearwater Cloud is reported to reject some third-party UDDF files. Users work around it by round-tripping the file through Subsurface.
  - This is a real dive computer logbook, so its files are **log** files under this design.
- **MacDive**: no public documentation of its UDDF quirks was found. It needs a fixture file (see Q6).
- **Practical takeaways**:
  - Read without regard to namespace.
  - Tolerate a missing `tankdata → mix` link: fall back to the first `switchmix` or to air.
  - Clamp and normalise gas fractions. If `o2 > 1`, treat it as a percentage, and log a warning.
  - Never trust `n2`; derive it.
  - Expect `plannedprofile` only from planners. Expect `samples` from everyone.

### 2.3 Native DOM APIs vs `xml-js`

| | Native `DOMParser` + `XMLSerializer` | `xml-js` 1.6.11 |
|---|---|---|
| Bundle | 0 KB | xml-js plus `sax`, CommonJS. Needs an `allowedCommonJsDependencies` entry and adds bundle size. |
| Maintenance | Browser standard | Last version 1.6.11, CommonJS only |
| Main thread | ✅ | ✅ |
| Web worker | ❌ `DOMParser` is not exposed in workers | ✅ (pure JS) |
| Karma (Chrome) | ✅ | ✅ |
| Namespaces / ordering | Full DOM. `localName` makes namespace-agnostic reads easy, and `createElementNS` writes correct XML. | Converts to a JS object tree. Element order and mixed namespaces are awkward. |

**Recommendation: native DOM, parsing on the main thread.**

- Accepted files are plan-like: tens of waypoints, a few KB. Parsing them on the main thread costs nothing.
- Logs are rejected after a cheap count of `waypoint` elements, so large files never get past that check.
- The workers (`profile`, `diveInfo`, `consumption`) never need XML. They keep getting `DiveDto`/`PlanRequestDto` as they do today.
- `scuba-physics` stays DOM-free, so it stays framework- and environment-agnostic.
- If log import (Q1) ever needs worker parsing of large files, revisit this (a SAX parser in a worker). That is out of scope here.

## 3. Scope

### In scope

- **Export selected dive** → `.uddf` file with one `repetitiongroup` and one `dive`.
- **Export all dives** → `.uddf` file with one `repetitiongroup` and all dives in order. Repetitive dives carry their surface interval.
- **Import** a `.uddf` / `.xml` file → for each dive classified as a **plan**, add a new `DiveSchedule` and select the first imported dive. Report how many dives were imported and how many were skipped, and why.
- Lossless Dugong ↔ Dugong round trip, using `applicationdata`.
- Best-effort import of plan-like UDDF from other planners.

### Out of scope

- Importing real logged dives, and simplifying them (Q1 decides whether that becomes a follow-up).
- Logbook features (#78), dive sites, buddies, equipment catalogue, media.
- Other formats (Subsurface XML, DL7, Shearwater native, CSV) and a native JSON file format.
- CCR/SCR dive modes. Only `opencircuit` is exported, and other modes are rejected on import.
- Changes to the comparison/diff UI.
- Full XSD validation in the browser.

## 4. Mapping: app model ↔ UDDF

The app model is `DiveDto` (`projects/planner/src/app/shared/serialization.model.ts`). It holds `options: OptionsDto`, `diver: DiverDto`, `tanks: TankDto[]`, `plan: SegmentDto[]` and `surfaceInterval?`. Units are metric: m, s, L, bar.

### 4.1 Document level

| UDDF | Value |
|---|---|
| `uddf@version` | `3.2.1` |
| `uddf@xmlns` | `http://www.streit.cc/uddf/3.2/`, the same as Subsurface, for maximum compatibility |
| `generator/name` | `Dugong Gas Planner` |
| `generator/type` | `logbook` (the closest allowed keyword; see Q5) |
| `generator/manufacturer/name` | `Dugong` |
| `generator/version` | app version (the same value stamped into the PWA manifest `id`) |
| `generator/datetime` | export time (ISO) |
| `diver/owner` | `<owner id="owner"/>`. Personal data is never exported. |
| `profiledata/repetitiongroup@id` | `rg1` |

### 4.2 Gases ↔ `gasdefinitions/mix`

- There is one `mix` per **distinct** `(fO2, fHe)` across the exported tanks **and** the calculated profile. The calculated profile can switch to a gas without a separate segment, so its gases count too.
- `mix@id` = `mix-<O2%>-<He%>`, for example `mix-32-0` or `mix-18-45`. It is stable and readable.
- `name` comes from `StandardGases`/`GasNames` (for example `EAN32`, `18/45`).
- `o2` = fO2 and `he` = fHe. `n2 = 1 − o2 − he`, written for the benefit of other readers. `ar` and `h2` are 0.
- `maximumpo2` = `options.maxPpO2` on every mix. This is informative only. The authoritative value lives in `applicationdata`.
- On import: fO2 = `o2`, fHe = `he` (default 0). If `o2 > 1`, divide by 100 and warn. If `o2 + he > 1`, reject the dive.

### 4.3 Tanks ↔ `dive/tankdata`

| `TankDto` | UDDF | Conversion |
|---|---|---|
| `id` (1..n) | `tankdata@id = tank-<id>` | Order is preserved |
| `size` (L water volume) | `tankvolume` | L ÷ 1000 → m³ |
| `startPressure` (bar) | `tankpressurebegin` | bar × 100000 → Pa |
| `gas` | `link ref = mix@id` | |
| `workPressure` (bar, imperial only, otherwise 0) | — (no UDDF home) | `applicationdata` only |
| — | `tankpressureend` | Not exported. A plan has no measured end pressure. |
| — | `breathingconsumptionvolume` | `diver.rmv` (L/min) ÷ 60000 → m³/s, written on every tank so other apps can estimate consumption. On import it is used only when `applicationdata` is missing. |

On import with no `tankdata`, one tank is created per distinct mix used by `switchmix`, with the size and pressure of the default tank. If `tankpressurebegin` is missing, the default is used and a warning is reported.

### 4.4 Profile: segments ↔ waypoints

Background: a Dugong dive is a **plan**. The user defines segments (`depths.segments`): the descent, the levels, and the travel between them. The algorithm then computes the ascent, deco stops and safety stop itself. UDDF requires a profile that **starts and ends at the surface**.

**Export** writes the profile twice, for different readers.

1. `informationbeforedive/plannedprofile startmix=<first mix> startdivemode="opencircuit"`. This is the standard "planned" home, and it holds the **full calculated profile**: the user segments plus the computed ascent, ending at 0 m. This matches the spec example, and it is what a reader expects of a plan.
2. `samples` holds the **same full calculated profile**. Mainstream logbooks (Subsurface and others) only read `samples`, so the dive would otherwise appear empty there.
   - The `samples` copy is what makes other apps useful. Whether a "plan" belongs in `samples` at all is Q3.

Waypoint construction (both copies):

- The first waypoint is depth 0 and divetime 0, with `switchmix ref` set to the first segment's gas.
- For each calculated segment, write one waypoint at `(endDepth, cumulative divetime)`.
- Add `switchmix ref` whenever the gas differs from the previous segment.
- Merge consecutive collinear segments only if they share a gas. That keeps the minimum number of waypoints, as the spec advises.
- Values are written in SI, with depth to 2 decimals and divetime to whole seconds where the profile is already whole seconds.
- Optional `<decostop kind="mandatory|safety" decodepth="m" duration="s"/>` markers on stop waypoints (all three attributes are compulsory) are a nice-to-have, not required (Q7).

The source of the calculated profile is the profile worker's `CalculatedProfileDto.segments`, as kept on `DiveSchedule.diveResult`. Export is enabled only when `diveResult.profileCalculated` is true and the result has no errors.

- `WayPoint` (`shared/wayPoint.ts`) keeps only the gas *name*, not the fractions.
- **Plan-stage check:** confirm that `DiveResults` keeps the calculated `Segment[]` with gases. If it does not, keep them there. That is a small change in `planner`; worker DTOs stay the same.

**The user plan** (the source of truth for Dugong) goes into `applicationdata` as the exact `DiveDto`, so a round trip does not have to recover user segments from a profile that already contains the computed ascent.

**Import** follows this order.

1. If `dive/applicationdata/dugong` is present and parses → use its `DiveDto` directly. This is the lossless path, and the UDDF elements are ignored for that dive.
2. Else if `plannedprofile` is present → classify it (§6). If it is plan-like, convert its waypoints to segments.
3. Else if `samples` is present → classify it (§6). If it is plan-like, convert it; if it is a log, reject it.
4. Else → reject ("no profile").

Converting waypoints to segments for foreign files:

- Each consecutive pair of waypoints `(d₀,t₀) → (d₁,t₁)` becomes `SegmentDto { startDepth: d₀, endDepth: d₁, duration: t₁ − t₀, gas: active mix, tankId: tank whose mix matches }`.
- Drop the **final surfacing segment**, meaning the trailing waypoints at 0 m and the segment that reaches 0 m. Dugong then computes its own ascent from the last remaining depth.
- Any stops the other planner put before the surfacing segment stay in as user levels. The imported dive therefore replays the other planner's profile, and adds only Dugong's last leg.
- Whether to strip the whole foreign ascent instead is Q2.
- Zero-duration pairs (the same `divetime`) are merged. `switchmix` on a pair's end waypoint applies to the next segment.

### 4.5 Options, diver and the rest

| App field | UDDF standard home | Written? | Read from foreign files? |
|---|---|---|---|
| `options.gfLow` / `gfHigh` | `decomodel/buehlmann@id="dugong-gf-<lo>-<hi>"/gradientfactorlow|high` + `informationbeforedive/link ref` | ✅ | ✅ if linked; otherwise the app default |
| `options.altitude` (m) | `informationbeforedive/altitude` | ✅ | ✅ |
| `options.salinity` | `divesite/site/sitedata/density` (1000 / 1020 / 1030 kg/m³) + `informationbeforedive/link ref=site` | ❌ (needs a site entity; see Q8) | ❌ → default |
| `surfaceInterval` (s) | `informationbeforedive/surfaceintervalbeforedive/passedtime`, or `<infinity/>` for the first dive | ✅ | ✅ |
| `options.maxPpO2` | `mix/maximumpo2` (per mix) | ✅ (informative) | ❌ (ambiguous per mix) → default |
| `diver.rmv` | `tankdata/breathingconsumptionvolume` | ✅ | ✅ if all tanks agree; otherwise the default |
| `diver.stressRmv`, `maxDecoPpO2`, `maxEND`, `oxygenNarcotic`, speeds, `safetyStop`, `lastStopDepth`, `decoStopDistance`, `minimumAutoStopDepth`, `gasSwitchDuration`, `roundStopsToMinutes`, `problemSolvingDuration`, `airBreaks`, tank `workPressure` | none (`calculateprofile/maximumascendingrate` exists only under `tablegeneration`) | `applicationdata` only | ❌ → current app defaults |
| plan date/time | `informationbeforedive/datetime` | ❌ (a plan has no date; see Q5) | ignored |
| units (metric/imperial) | none. UDDF is SI only. | ❌ (display preference, not dive data) | n/a |

**`applicationdata` payload:**

```xml
<applicationdata>
  <dugong version="1"><![CDATA[{ ...DiveDto as JSON... }]]></dugong>
</applicationdata>
```

- It reuses the existing `DiveDto` contract. That is the same shape as URL sharing and `PreferencesStore`.
- `version` is the payload schema version, not the app version. It lets future DTO changes migrate.
- It is a single JSON blob, so `PlanValidation` can validate it as is (§7).

## 5. Where the code lives

The pure, framework-agnostic logic goes in `scuba-physics`. DOM, files and Angular go in `planner`.

### `scuba-physics` — new `lib/io/uddf/` (exported via `public-api.ts`)

DOM-free plain TypeScript, unit-tested with Karma like the rest of the lib.

- `uddf.model.ts` holds plain interfaces that mirror the UDDF subset: `UddfDocument { generator, mixes, decoModels, dives }`, `UddfMix`, `UddfTankData`, `UddfWaypoint { depth, divetime, switchMix? }` and `UddfDive { id, tanks, plannedProfile?, samples?, decoModelRef?, altitude?, surfaceInterval?, applicationData? }`. The values are already in SI.
- `uddf.units.ts` converts Pa↔bar, m³↔L, m³/s↔L/min and density↔`Salinity`, and normalises gas fractions.
- `profile.classifier.ts` turns `UddfWaypoint[]` into `{ kind: 'plan' | 'log', reason }` (§6).
- `waypoints.converter.ts` converts waypoints to plain segment records (`{ startDepth, endDepth, duration, mixId }`), with the surfacing tail rule (§4.4). It also converts calculated `Segment[]` to waypoints, with collinear merging.
- No dependency on `DiveDto`, which belongs to `planner`. The lib returns lib-level records (and may use `Segment`/`Gas`). `planner` maps those records to DTOs.

### `planner` — new `projects/planner/src/app/shared/uddf/`

- `uddf-xml.reader.ts` turns a `string` into a `UddfDocument` using `DOMParser` (`application/xml`). It detects `parsererror`, uses namespace-agnostic `localName` lookups, and resolves id → element references.
- `uddf-xml.writer.ts` turns a `UddfDocument` into a `string`. It uses `document.implementation.createDocument(ns, 'uddf')` + `XMLSerializer`, writes elements in compulsory section order, and adds the `<?xml version="1.0" encoding="UTF-8"?>` prolog.
- `uddf-export.service.ts` takes `DiveSchedule`(s) and builds a `UddfDocument`:
  - `Preferences.toDiveFrom(dive)` provides the `applicationdata` `DiveDto`.
  - The calculated segments, through the lib converter, provide the waypoints.
  - The service also builds the tanks, mixes and GF model.
- `uddf-import.service.ts` takes a `UddfDocument` and returns `DiveDto[]` plus an import report. It applies the §4.4 order, validates (§7), and calls `Preferences.addLoaded(dto)` for each accepted dive. It then saves through `PreferencesStore.save()` and selects the first imported dive through `ManagedDiveSchedules.select`.
- `file-transfer.service.ts` reads a `File` as text and downloads or shares a text file (§8). It is also reusable by other features later.
- All of these are registered in the `SERVICES` array in `app.config.ts`.
- Components (menu) stay thin: they call `export...()` / `import(file)` and display the report.

The workers are unchanged. No DTO change is needed in `serial.workers.factory.ts` / `workers.factory.ts`, unless the plan-stage check in §4.4 finds that `DiveResults` drops the calculated segments. Even then, nothing crosses the worker boundary.

## 6. Detecting "log" vs "plan"

The classifier runs per dive, on the profile that will be used (`plannedprofile` first, otherwise `samples`). A profile is a **log** if **any** of these is true:

1. It has more than **100 waypoints**. A complex Dugong plan with deco produces roughly 10–60. (Tune this against fixtures.)
2. More than half of the consecutive waypoint intervals are equal and at most 60 s. That is a fixed sampling rate, the signature of a dive computer.
3. It has measured-only data: `temperature`, `tankpressure`, `measuredpo2`, `heading` or `batterychargecondition` on waypoints.
4. `generator/type` is `divecomputer`. This is a weak signal that only tips borderline cases. It is combined with rule 1 or 2, never used alone.

Otherwise it is a **plan**. A `dugong` `applicationdata` payload skips classification.

When a dive is rejected, the message in the import report says: "Dive _n_ looks like a recorded dive log (_reason_). Only planned dives can be imported."

## 7. Validation and error handling

| Failure | Behaviour |
|---|---|
| The file is not XML (`parsererror`) or its root is not `uddf` | Abort. Message: "Not a UDDF file." Nothing is imported. |
| The file is larger than 5 MB | Abort before parsing. Message: "File too large for a dive plan." This is a cheap guard against loading logs. |
| No `profiledata/.../dive` | Abort. Message: "File contains no dives." |
| A dive is a log (§6), uses a non-OC divemode, has a broken `switchmix`/`link` reference, has `o2+he>1`, or has no profile | Skip the dive and add a reason line to the report |
| The converted `DiveDto` fails validation | Skip the dive and add a reason line |
| All dives are skipped | Show the report. Nothing is imported. |
| The `applicationdata` JSON is corrupt | Fall back to the standard UDDF elements for that dive and warn |

- **Validation reuses `PlanValidation`**.
  - Its public `validate(appDto: AppPreferencesDto)` takes the app wrapper, so the importer wraps each candidate as `{ options: <current app options with isComplex: true>, dives: [dto] }`.
  - It uses `new PlanValidation(units.imperialUnits)`, the same pattern as `PlanUrlSerialization.fromUrl`.
  - `PlanValidation` requires `workPressure === 0` in metric mode. The importer must zero `workPressure` unless the app is in imperial units.
- **Complex mode**: a plan with more than 2 segments or more than 1 tank is only valid in complex mode (`complexModeValid`). If any imported dive needs it, the importer switches `ViewSwitchService.isComplex = true` before `addLoaded`. Switching to simple mode would reduce *all* dives (`DiveSchedules.setSimple()`), so the import never does that.
- Segment durations shorter than 1 s, or depths outside the current unit range, already fail `PlanValidation`. No new range logic is needed.
- Errors are reported in the UI and logged through `Logger.warn`. They are never thrown into the console unhandled.

## 8. UI

### Placement

The **Dive** dropdown in `mainmenu.component.html` (shown only `inPlanner`) gets three new items after "Share", using existing `fa-icon` styling:

- **Export dive (UDDF)**: the selected dive.
- **Export all dives (UDDF)**: hidden when there is only one dive.
- **Import UDDF…**: opens a hidden `<input type="file">`.

The import result appears in a toast in the same style as the share toast (`ShareDiveService.toastVisible`). If any dives were skipped, a small MDB modal lists the reasons. After a successful import, the selected dive switches to the first imported dive. The user can open **Compare dives** (`/diff`) straight away; it defaults to dive 1 vs dive 2.

**Text:** the app's real pattern is `ngx-translate` keys (`'menu.share' | translate`, `assets/i18n/*.json` for en, cs, de, es, fr, ru and zh). The "literal strings in templates" rule in `CLAUDE.md` does not match the current code. **Follow the existing pattern** and add `menu.exportUddf`, `menu.exportAllUddf`, `menu.importUddf` and `uddf.*` messages to `en.json`, with English fallbacks in the other locale files. This conflict should be confirmed (Q9).

### File download / upload in the PWA (incl. iOS)

**Download.** Build `new Blob([xml], { type: 'application/xml' })` and pick a path:

1. If `navigator.canShare?.({ files: [file] })` is true **and** the app is running standalone (`display-mode: standalone`), use `navigator.share({ files: [new File([blob], name)] })`. iOS standalone PWAs historically ignore `a[download]` on blob URLs, or open the file in a dead-end viewer. The share sheet ("Save to Files") is the reliable path there.
2. Otherwise, use `URL.createObjectURL` → a temporary `<a download="dugong-<date>-dive<n>.uddf">` → `click()` → `revokeObjectURL`.

**Upload.** Use a hidden `<input type="file" accept=".uddf,.xml,application/xml,text/xml">` and read it with `File.text()`.

- iOS Files does not know a UTI for `.uddf`, so an `accept` list made only of extensions can grey the file out.
- The mixed list above still lets users pick it. If it does not, drop `accept` on iOS (verify on device).
- The service worker needs no change; nothing goes over the network.
- Offline works, because everything is client-side.

## 9. Testing

TDD per `CLAUDE.md`: write the failing spec first.

- **`scuba-physics` unit specs** (`ng test --project scuba-physics --include='**/io/uddf/**'`):
  - unit conversions, including percentage-o2 normalisation
  - classifier rules 1–4, each with a positive and a negative case
  - waypoints → segments: surfacing-tail rule, `switchmix` handling, zero-duration merge
  - segments → waypoints: surface start and end, collinear merge, `switchmix` only on change
- **`planner` specs**:
  - `uddf-xml.reader`: namespace-free, 3.2 and 3.1 namespaces; missing `tankdata → mix` link; `parsererror`
  - `uddf-xml.writer`: section order and SI values
  - **Round trip**: build a `DiveSchedule` (simple, then complex multi-gas trimix, then 2 repetitive dives) → export → import → `toDiveFrom(imported)` deep-equals `toDiveFrom(original)`
  - `uddf-import.service`:
    - log fixture is rejected with the right reason
    - mixed file yields a partial import plus a report
    - complex mode is switched on
    - metric `workPressure` is zeroed
  - `file-transfer.service`: anchor path vs share path, with `navigator` stubbed
  - menu component: the new items call the service
- **Fixtures** (`projects/planner/src/assets/test/uddf/` or a spec-only folder, decided in the plan):
  - `dugong-*.uddf` (generated, checked in)
  - `subsurface-export.uddf` (exported from a real Subsurface plan or dive)
  - `shearwater-cloud.uddf` (a real log: must be rejected)
  - `macdive.uddf` (Q6)
  - one hand-written minimal `plannedprofile` file that follows the spec example
  - Real exporter files need permission or must be synthetic look-alikes that keep the quirks. Personal data is stripped.
- **Playwright**: one happy-path spec in `e2e/`:
  - load `/`
  - Dive menu → Import UDDF, using `setInputFiles` with a fixture that has one plan dive
  - expect 2 dives
  - go to `/diff` and expect the profile chart and the waypoint comparison table for dive 1 vs dive 2
- `npm run lint` must be clean.

## 10. Sources

- UDDF 3.2.1 spec index — https://www.streit.cc/extern/uddf_v321/en/index.html
- Elements: `uddf.html`, `generator.html`, `mix.html`, `maximumpo2.html`, `tankdata.html`, `tankvolume.html`, `tankpressurebegin.html`, `breathingconsumptionvolume.html`, `dive.html`, `informationbeforedive.html`, `plannedprofile.html`, `informationafterdive.html`, `diveplan.html`, `waypoint.html`, `switchmix.html`, `divemode.html`, `buehlmann.html`, `gradientfactorhigh.html`, `surfacepressure.html`, `surfaceintervalbeforedive.html`, `sitedata.html`, `density.html`, `applicationdata.html`, `sections_tablegeneration.html`, `setdcdata.html` (all under the index URL above)
- Subsurface UDDF XSLTs — `subsurface/subsurface` `xslt/uddf.xslt`, `xslt/uddf-export.xslt` (GitHub)
- Subsurface issue #4360 (Shearwater multi-tank UDDF) — https://github.com/subsurface/subsurface/issues/4360
- Subsurface list "Oxygen % Import for UDDF" (Shearwater `o2` fraction, gas defs vs tank pressure) — https://groups.google.com/g/subsurface-divelog/c/DVR16TaUV9w
- Subsurface list "Moving from Shearwater Cloud to Subsurface" — https://groups.google.com/g/subsurface-divelog/c/qGkPOhPhiWc
- ScubaBoard "SW Cloud & Subsurface - problem!" — https://scubaboard.com/community/threads/sw-cloud-subsurface-problem.571075/
- `xml-js` on npm — https://www.npmjs.com/package/xml-js (1.6.11, depends on `sax`)
- MDN: `DOMParser` is not available in Web Workers (Window-only API)

## 11. Open questions

- **Q1 — Importing real dive logs (undecided).**
  - **(a) Reject.** This is the draft's working assumption. It is simple, it is honest that Dugong is a planner, and it keeps #78 (logbook) separate.
  - **(b) Naive simplification.** Ramer–Douglas–Peucker over `(divetime, depth)` with a depth tolerance (for example 1 m, configurable), then snap durations to whole seconds or minutes. Cap the result at about 30 segments. Use the last waypoint before the final ascent as the plan end, and let Dugong compute the ascent. Map `tankpressure`-linked tanks to `tankdata`.
    - It gives "compare what I planned with what I dived", which is very useful.
    - But the result is only an approximation, and it opens questions about which part of a messy real ascent counts as the "plan".
    - It also probably needs worker-side parsing for big files (§2.3).
  - Recommendation: ship (a) now, and keep the classifier so that (b) can later plug in at the "log" branch.
- **Q2 — Foreign plan ascent.** Keep the other planner's stops as user levels (the draft), or strip the whole ascent (everything after the last bottom level)? The second option compares the two planners' *algorithms* on the same bottom profile. It needs a heuristic for where "bottom" ends, which is ambiguous for multi-level plans. A possible UI: an import option "keep / recompute ascent".
- **Q3 — Write `samples` for a plan?** Writing it makes the plan visible in Subsurface and other logbooks. But it may make the plan look like a logged dive there, and a later import of that file would see `samples`. The `plannedprofile` and `applicationdata` paths come first, so Dugong itself is not confused. Option: put it behind an "Include profile for other logbooks" setting, default on.
- **Q4 — `applicationdata/dugong`.** Register the `dugong` element name with the UDDF maintainer, as the spec requests? Until it is registered, strict XSD validators may reject our files. Alternative: a namespaced child, `<dg:dive xmlns:dg="https://dugong.online/uddf/1">`. Check this against the 3.2.1 XSD, which allows `xs:any` only if it says so.
- **Q5 — `generator/type` and `datetime`.** `logbook` is the nearest allowed keyword for a planner. Some readers may need `informationbeforedive/datetime`. Should export write the export time, or leave it out? Leaving it out is the draft choice; check it against Subsurface import.
- **Q6 — Fixtures.** Can we get real `.uddf` exports from Subsurface (planner and log), MacDive, Shearwater Cloud and divelogs.de, with the owner's consent? Without them, the quirk handling is guesswork.
- **Q7 — Deco markers.** Should export add `decostop` markers on stop waypoints? They are nice in other logbooks but optional.
- **Q8 — Salinity.** Should export add a minimal `divesite/site` + `sitedata/density` so salinity has a standard home, or keep salinity in `applicationdata` only (the draft)?
- **Q9 — i18n rule conflict.** `CLAUDE.md` says to keep literal strings in templates, but the app uses `ngx-translate` keys everywhere. Confirm that new strings follow the existing keys.
- **Q10 — Export when the profile is not calculated or has errors.** The draft disables export in that case. Alternative: export only the `applicationdata` + `plannedprofile` of the user segments, ending at depth. That is invalid UDDF, so it is not recommended.
- **Q11 — Import into the selected dive vs always add new.** The draft always adds new dives. Is "replace selected" ever wanted?
