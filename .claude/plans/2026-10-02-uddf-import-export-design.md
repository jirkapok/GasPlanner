# UDDF import/export (plans and logs) — design

> **DRAFT — not approved.** Research + proposal for review. Open points resolved as explicit assumptions in §13 for review.

- Issue: jirkapok/GasPlanner#34 "Import/Export dive to compare from well known file format" (body only links the `xml-js` npm package).
- Related, out of scope: #78 (logbook / thesis).
- Branch: `feat/34-import-export`.

## 1. Intent

### What the user decided

- First deliverable is **UDDF plan export and import**.
- Not a native Dugong JSON file format.
- **Real dive logs are imported by simplifying their samples into segments, not rejected** (decision D1, §11).
- **An imported log keeps its logged ascent.** It is not cut at the final ascent, and the algorithm does not recompute the ascent (decision D2, §11). The app gets a new kind of dive, the **logged dive** (§6b).
- The purpose (from the issue title) is to bring a dive into the app so it can be **compared**, typically "what I planned" vs "what I dived".

### Assumptions in this draft (need confirmation)

- A1: Export works on the **selected dive** and also on **all dives** (one file, one UDDF repetition group).
- A2: Import accepts a file with **one or many** dives. Each accepted dive becomes a **new `DiveSchedule`**, added after the existing dives. Existing dives are never overwritten.
- A3: Files that look like a **real dive log** (many dive computer samples) are **simplified** into segments (§6, §6a). The **whole** logged profile is kept, including the ascent and stops, and ends at 0 m. The dive is flagged as **logged**: Dugong computes tissues, ceilings, CNS/OTU, consumption and events for it, but adds no ascent (§6b).
- A4: The comparison UI (`ProfileComparatorService`, `DiffComponent`) keeps its layout. It already compares any two `DiveSchedules` and defaults to dive 1 vs dive 2. Only plan-only result rows (no-deco limit, max bottom time, emergency ascent, gas reserve) are hidden when a logged dive is compared (D3, §6b.5).
- A5: A file exported by Dugong and imported again restores the dive **exactly** (lossless round trip), for plans and for logged dives. Files from other apps are imported **best effort**.
- A6: The work ships in **three phases**, each with its own implementation plan (§3). Phase 2 changes the planner core.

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
- **`applicationdata`** (child of `dive`) is the documented extension point for program-specific data. The registered child names are `decotrainer`, `hargikas`, `heinrichsweikamp`, `tausim` and `tautabu`. The spec asks authors to email the maintainer to register a new name. **An unregistered `<dugong>` child will fail strict XSD validation** (see D7).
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
- **MacDive**: no public documentation of its UDDF quirks was found. It has no phase 1 fixture; real files arrive in phase 3 (D5).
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

- Plan files are tens of waypoints, a few KB. Parsing them on the main thread costs nothing.
- Log files are bigger but bounded. A 6 h dive sampled every 2 s is ~10 800 waypoints; at ~200 bytes per waypoint that is ~2 MB. `DOMParser` handles that in well under a second on a phone. The file size guard is 20 MB (§7).
- The parsed waypoints become plain `{ time, depth, switchMix? }` records right away, and the DOM is released. Simplification (§6a) works on those records only, so it is DOM-free and **can** run in a worker if needed.
- Phase 3 measures parse + simplify time on the largest fixture on a mid-range phone. If it is over 200 ms, simplification moves into a worker (parsing stays on the main thread, since workers have no `DOMParser`). A SAX parser in a worker is not planned.
- The existing workers (`profile`, `diveInfo`, `consumption`) never need XML. They keep getting `DiveDto`/`PlanRequestDto` as they do today.
- `scuba-physics` stays DOM-free, so it stays framework- and environment-agnostic.

## 3. Scope

### Phases

The scope is too big for one plan. Keeping the logged ascent (D2) needs a new kind of dive in the planner core, and log simplification is a self-contained algorithm with its own heuristics, fixtures and tuning. The work is split into three phases. Each phase gets its own plan in `.claude/plans/` and is releasable on its own.

- **Phase 1 — export + plan import.** §4, §5 (except the simplifier), §6 classifier, §7, §8, §9 phase 1 tests. Dives classified as **log** are skipped with the message "Importing recorded dive logs is not supported yet." The classifier is built in phase 1, so phase 3 only replaces that branch. No planner core change.
- **Phase 2 — logged dives in the planner core.** §6b, §9 phase 2 tests. Adds the `logged` flag to the dive model, the DTOs and the share URL; skips plan-only calculations in the workers; makes the profile of a logged dive read-only in the UI; and hides plan-only results on the plan page and in `/diff` (D3). It has no UDDF dependency and is testable through a share URL with the new flag. It ships "dark": nothing creates a logged dive yet, except a hand-made URL. Export (§4.4) learns to write logged dives in this phase.
- **Phase 3 — log import by simplification.** §6a, the log rows of §7, §9 phase 3 tests. The "not supported yet" branch is replaced by the simplifier, which produces logged dives (phase 2).

**Risks of phase 2.** It is architectural, not an add-on:

- **Upstream acceptance.** It changes the meaning of a dive in the planner core, and the maintainer (jirkapok) has not agreed to it yet. Implementation planning goes ahead without waiting (D4); the question is raised in the phase 2 PR description. If it is refused, phases 2 and 3 need rework or stay in the fork.
- Many features assume a dive is a plan: no-deco limit, max bottom time, emergency ascent / rock bottom, turn pressure, "not enough time", the simple view, "apply NDL / max duration", "extend deepest". Each needs a defined behaviour for logged dives (§6b.4, §6b.5). Missing one gives wrong numbers silently.
- The read-only rule must be enforced in `DepthsService`, not only in templates. Several paths change segments without a click on the levels table: switching to the simple view, removing a tank, normalization.
- The "no ascent" behaviour depends on the last segment ending at **exactly** 0 m (§6b.2). A logged dive that ends at 0.2 m would silently get a calculated ascent.

### In scope

- **Export selected dive** → `.uddf` file with one `repetitiongroup` and one `dive`. *(phase 1)*
- **Export all dives** → `.uddf` file with one `repetitiongroup` and all dives in order. Repetitive dives carry their surface interval. *(phase 1)*
- **Import** a `.uddf` / `.xml` file → add a new `DiveSchedule` for each accepted dive and select the first imported dive. Report how many dives were imported and how many were skipped, and why. *(phase 1 for plans, phase 3 for logs)*
- Lossless Dugong ↔ Dugong round trip, using `applicationdata`. *(phase 1; logged dives in phase 2)*
- Best-effort import of plan-like UDDF from other planners. *(phase 1)*
- **Logged dives** in the planner core: a dive whose profile already ends at the surface, with no calculated ascent, a read-only profile, and plan-only results hidden (D3). *(phase 2)*
- Import of real logged dives (Subsurface, Shearwater Cloud, …) by simplifying the **whole** profile, ascent and stops included, into segments; gas switches → tanks; splitting at in-dive surface intervals; picking one dive computer. *(phase 3)*

### Out of scope

- Converting a logged dive back into an editable plan (for example "cut at the final ascent and let Dugong compute it"). See D17.
- Creating or editing logged dives by hand in the UI. The only sources are UDDF import and share URLs / stored preferences.
- Logbook features (#78), dive sites, buddies, equipment catalogue, media.
- Importing measured tank pressures, temperatures or ppO2 sensor data as anything other than a classification signal.
- Other formats (Subsurface XML, DL7, Shearwater native, CSV) and a native JSON file format.
- CCR/SCR dive modes. Only `opencircuit` is exported, and other modes are rejected on import.
- Changes to the comparison/diff UI layout. Only hiding plan-only rows is in scope (§6b.5).
- Full XSD validation in the browser.

## 4. Mapping: app model ↔ UDDF

The app model is `DiveDto` (`projects/planner/src/app/shared/serialization.model.ts`). It holds `options: OptionsDto`, `diver: DiverDto`, `tanks: TankDto[]`, `plan: SegmentDto[]` and `surfaceInterval?`. Units are metric: m, s, L, bar.

### 4.1 Document level

| UDDF | Value |
|---|---|
| `uddf@version` | `3.2.1` |
| `uddf@xmlns` | `http://www.streit.cc/uddf/3.2/`, the same as Subsurface, for maximum compatibility |
| `generator/name` | `Dugong Gas Planner` |
| `generator/type` | `logbook` (the closest allowed keyword; see D10) |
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

On import with no `tankdata`, one tank is created per distinct mix used by `switchmix`, with the size and pressure of the default tank. If `tankpressurebegin` is missing, the default is used and a warning is reported. The full gas switch → tank mapping rules, shared by plans and logs, are in §6a.5.

### 4.4 Profile: segments ↔ waypoints

Background: a Dugong dive is usually a **plan**. The user defines segments (`depths.segments`): the descent, the levels, and the travel between them. The algorithm then computes the ascent, deco stops and safety stop itself. A **logged dive** (phase 2, §6b) is different: its segments already end at 0 m and nothing is added. UDDF requires a profile that **starts and ends at the surface**.

**Export of a plan** writes the profile twice, for different readers.

1. `informationbeforedive/plannedprofile startmix=<first mix> startdivemode="opencircuit"`. This is the standard "planned" home, and it holds the **full calculated profile**: the user segments plus the computed ascent, ending at 0 m. This matches the spec example, and it is what a reader expects of a plan.
2. `samples` holds the **same full calculated profile**. Mainstream logbooks (Subsurface and others) only read `samples`, so the dive would otherwise appear empty there.
   - The `samples` copy is what makes other apps useful. Whether a "plan" belongs in `samples` at all: yes, always (D9).

Waypoint construction (both copies):

- The first waypoint is depth 0 and divetime 0, with `switchmix ref` set to the first segment's gas.
- For each calculated segment, write one waypoint at `(endDepth, cumulative divetime)`.
- Add `switchmix ref` whenever the gas differs from the previous segment.
- Merge consecutive collinear segments only if they share a gas. That keeps the minimum number of waypoints, as the spec advises.
- Values are written in SI, with depth to 2 decimals and divetime to whole seconds where the profile is already whole seconds.
- Optional `<decostop kind="mandatory|safety" decodepth="m" duration="s"/>` markers on stop waypoints (all three attributes are compulsory) are a nice-to-have, not required (D13).

The source of the calculated profile is the profile worker's `CalculatedProfileDto.segments`, as kept on `DiveSchedule.diveResult`. Export is enabled only when `diveResult.profileCalculated` is true and the result has no errors.

- `WayPoint` (`shared/wayPoint.ts`) keeps only the gas *name*, not the fractions.
- **Plan-stage check:** confirm that `DiveResults` keeps the calculated `Segment[]` with gases. If it does not, keep them there. That is a small change in `planner`; worker DTOs stay the same.

**The user plan** (the source of truth for Dugong) goes into `applicationdata` as the exact `DiveDto`, so a round trip does not have to recover user segments from a profile that already contains the computed ascent.

**Export of a logged dive** *(phase 2)*:

- `samples` only. `plannedprofile` is **not** written, because the dive is not a plan.
- The waypoints are the logged segments as they are (they already start and end at 0 m), with the same construction rules as above. Since nothing is calculated, the calculated profile equals the user segments.
- `applicationdata` holds the `DiveDto` with `logged: true` (§6b.3), so a Dugong round trip restores a logged dive, not a plan.
- On re-import by Dugong, the `applicationdata` path wins. A foreign reader sees an ordinary log.

**Import** follows this order.

1. If `dive/applicationdata/dugong` is present and parses → use its `DiveDto` directly, including its `logged` flag. This is the lossless path, and the UDDF elements are ignored for that dive.
2. Else if `plannedprofile` is present → classify it (§6). If it is plan-like, convert its waypoints to segments.
3. Else if `samples` is present → classify it (§6). If it is plan-like, convert it as below. If it is a log, simplify it into a logged dive (§6a, §6b; phases 1 and 2 skip it instead).
4. Else → reject ("no profile").

Converting waypoints to segments for foreign **plan** files (logs use §6a):

- Each consecutive pair of waypoints `(d₀,t₀) → (d₁,t₁)` becomes `SegmentDto { startDepth: d₀, endDepth: d₁, duration: t₁ − t₀, gas: active mix, tankId: tank whose mix matches }`.
- Drop the **final surfacing segment**, meaning the trailing waypoints at 0 m and the segment that reaches 0 m. Dugong then computes its own ascent from the last remaining depth.
- Any stops the other planner put before the surfacing segment stay in as user levels. The imported dive therefore replays the other planner's profile, and adds only Dugong's last leg.
- Stripping the whole foreign ascent instead was considered; the draft default is kept (D6).
- Zero-duration pairs (the same `divetime`) are merged. `switchmix` on a pair's end waypoint applies to the next segment.

### 4.5 Options, diver and the rest

| App field | UDDF standard home | Written? | Read from foreign files? |
|---|---|---|---|
| `options.gfLow` / `gfHigh` | `decomodel/buehlmann@id="dugong-gf-<lo>-<hi>"/gradientfactorlow|high` + `informationbeforedive/link ref` | ✅ | ✅ if linked; otherwise the app default |
| `options.altitude` (m) | `informationbeforedive/altitude` | ✅ | ✅ |
| `options.salinity` | `divesite/site/sitedata/density` (1000 / 1020 / 1030 kg/m³) + `informationbeforedive/link ref=site` | ❌ (needs a site entity; see D12) | ❌ → default |
| `surfaceInterval` (s) | `informationbeforedive/surfaceintervalbeforedive/passedtime`, or `<infinity/>` for the first dive | ✅ | ✅ |
| `options.maxPpO2` | `mix/maximumpo2` (per mix) | ✅ (informative) | ❌ (ambiguous per mix) → default |
| `diver.rmv` | `tankdata/breathingconsumptionvolume` | ✅ | ✅ if all tanks agree; otherwise the default |
| `diver.stressRmv`, `maxDecoPpO2`, `maxEND`, `oxygenNarcotic`, speeds, `safetyStop`, `lastStopDepth`, `decoStopDistance`, `minimumAutoStopDepth`, `gasSwitchDuration`, `roundStopsToMinutes`, `problemSolvingDuration`, `airBreaks`, tank `workPressure` | none (`calculateprofile/maximumascendingrate` exists only under `tablegeneration`) | `applicationdata` only | ❌ → current app defaults |
| plan date/time | `informationbeforedive/datetime` | ❌ (a plan has no date; see D10) | ignored |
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
- *(phase 3)* `log.converter.ts` orchestrates §6a for one dive: clean → pick dive computer → split at surface intervals → detect stops → simplify → close at the surface → map gases to tanks. It returns segment records plus a per-dive report (tolerance used, segments, stops kept, warnings).
- No dependency on `DiveDto`, which belongs to `planner`. The lib returns lib-level records (and may use `Segment`/`Gas`). `planner` maps those records to DTOs and sets `logged: true`.

### `scuba-physics` — `lib/depths/` *(phase 3)*

The simplifier is not UDDF-specific (a future logbook, #78, can reuse it), so it lives with the profile model, not under `io`.

- `ProfileSimplifier.ts`: `simplify(points: ProfilePoint[], anchors: number[], options: SimplifyOptions): SimplifyResult`. `ProfilePoint = { time: number /* s */, depth: number /* m */ }`. Pure, no gas or tank knowledge; the caller passes gas-switch indices and stop boundaries as anchors.
- `StopDetector.ts`: finds hover runs (deco and safety stops) in the cleaned samples (§6a.2). Pure, no algorithm dependency.

### `scuba-physics` — `lib/algorithm/` *(phase 2)*

No new algorithm code. `BuhlmannAlgorithm.decompression` already adds no ascent to a profile whose last segment ends at 0 m (§6b.2). Phase 2 adds specs that lock this behaviour in as a contract.

### `planner` — logged dives *(phase 2)*

The touch points are listed in §6b.

### `planner` — new `projects/planner/src/app/shared/uddf/`

- `uddf-xml.reader.ts` turns a `string` into a `UddfDocument` using `DOMParser` (`application/xml`). It detects `parsererror`, uses namespace-agnostic `localName` lookups, and resolves id → element references.
- `uddf-xml.writer.ts` turns a `UddfDocument` into a `string`. It uses `document.implementation.createDocument(ns, 'uddf')` + `XMLSerializer`, writes elements in compulsory section order, and adds the `<?xml version="1.0" encoding="UTF-8"?>` prolog.
- `uddf-export.service.ts` takes `DiveSchedule`(s) and builds a `UddfDocument`:
  - `Preferences.toDiveFrom(dive)` provides the `applicationdata` `DiveDto`.
  - The calculated segments, through the lib converter, provide the waypoints.
  - The service also builds the tanks, mixes and GF model.
- `uddf-import.service.ts` takes a `UddfDocument` and returns `DiveDto[]` plus an import report. It applies the §4.4 order (and §6a for logs, phase 3), validates (§7), and calls `Preferences.addLoaded(dto)` for each accepted dive. It then saves through `PreferencesStore.save()` and selects the first imported dive through `ManagedDiveSchedules.select`.
- `file-transfer.service.ts` reads a `File` as text and downloads or shares a text file (§8). It is also reusable by other features later.
- All of these are registered in the `SERVICES` array in `app.config.ts`.
- Components (menu) stay thin: they call `export...()` / `import(file)` and display the report.

Phase 1 leaves the workers unchanged. No DTO change is needed in `serial.workers.factory.ts` / `workers.factory.ts`, unless the plan-stage check in §4.4 finds that `DiveResults` drops the calculated segments. Even then, nothing crosses the worker boundary. Phase 2 adds one optional field to the worker request DTOs (§6b.4); both factories pass DTOs through unchanged, so they need no code change.

## 6. Detecting "log" vs "plan"

The classifier runs per dive, on the profile that will be used (`plannedprofile` first, otherwise `samples`). A profile is a **log** if **any** of these is true:

1. It has more than **100 waypoints**. A complex Dugong plan with deco produces roughly 10–60. (Tune this against fixtures.)
2. More than half of the consecutive waypoint intervals are equal and at most 60 s. That is a fixed sampling rate, the signature of a dive computer.
3. It has measured-only data: `temperature`, `tankpressure`, `measuredpo2`, `heading` or `batterychargecondition` on waypoints.
4. `generator/type` is `divecomputer`. This is a weak signal that only tips borderline cases. It is combined with rule 1 or 2, never used alone.

Otherwise it is a **plan**. A `dugong` `applicationdata` payload skips classification.

The classification decides the conversion path, not acceptance:

- **plan** → §4.4 conversion (waypoints become segments one to one, only the surfacing tail is dropped).
- **log** → §6a simplification into a logged dive (§6b). The import report says: "Dive _n_ was imported from a recorded dive log (_reason_) and simplified to _k_ segments." In phases 1 and 2 the dive is skipped instead, with "Importing recorded dive logs is not supported yet."

A misclassification is not fatal:

- A plan sent down the log path is mostly unchanged by the simplifier (it already has few waypoints). It keeps its own ascent and becomes a **logged** dive, so it is read-only and has no Dugong ascent. The import report names the reason, so the user can see why.
- A log sent down the plan path is caught by the segment cap: a plan that converts to more than 80 segments (§6a.3) is re-routed to the log path.

## 6a. Log simplification *(phase 3)*

Goal: turn hundreds or thousands of samples into a short segment list that keeps the **whole** dive, descent to surfacing, including the logged ascent and every stop. It must keep what matters for tissue loading, ceilings and gas use, and still fit in a share URL. The result is a logged dive (§6b), so the simplified profile must end at exactly 0 m.

### 6a.1 Pre-processing

1. **Pick one dive computer.** UDDF has no standard way to merge several computers into one `samples` block, so exporters write either separate `dive` elements or one `dive` per computer.
   - Two `dive` elements whose `informationbeforedive/datetime` is within 120 s of each other and whose profiles overlap in time are treated as the same dive recorded by two computers. The first in document order is imported; the others are skipped with "Duplicate recording of dive _n_ from another dive computer."
   - If a dive's own waypoints carry references to more than one computer, the waypoints of the first referenced computer are kept. The exact element that carries that reference must be confirmed against the 3.2.1 spec and a fixture (D5) before the phase 3 plan is written.
2. **Clean the samples.** Sort by `divetime`. Drop waypoints without `depth`. When several waypoints share a `divetime`, keep the last one and merge their `switchmix`. Clamp negative depths to 0. Gas switches stay attached to their waypoint.
3. **Split at surface intervals.** A stretch of at least 10 min at ≤ 1 m depth inside the samples ends the dive. Each part becomes its own imported dive, and the next part's `surfaceInterval` is the length of that stretch. These dives are added in order, so Dugong treats them as repetitive dives. Shorter surface stretches stay in the profile as segments at 0 m. Trailing samples at ≤ 1 m after the last sample deeper than 1 m belong to the surfacing, not to a surface interval (§6a.4).
4. **Reject absurd dives.** A dive (after splitting) longer than 1440 min (the per-segment limit in `PlanValidation` and `UnitConversion.duration`) or deeper than the current unit range is skipped with a reason. Real dives never hit this; it guards against corrupt files.

### 6a.2 Simplification algorithm

Input: the cleaned points `(time s, depth m)` of one dive, from the first sample to surfacing, plus **anchor** indices that must survive. The **whole** profile is simplified the same way, bottom and ascent alike. Nothing is cut (D2).

- **Stop detection (before RDP).** A **stop** is a maximal run of samples, after the last point at maximum depth, whose depth range is at most **1.0 m** and that lasts at least **60 s**. This covers deco stops, safety stops and gas-switch stops; the detector does not need to know which kind it is, and it does not call the algorithm. The first and last sample of each stop become anchors. Each stop becomes **one flat level** at the **time-weighted mean depth** of its samples, rounded to 0.1 m.
  - Mean, not deepest: for a stop, a deeper level would hide a ceiling violation and a shallower one would invent one. The mean is the honest value. A 3 m stop logged with ±0.5 m swell stays a 3 m stop.
  - Stop levels are never changed by the adaptive tolerance (6a.3). Coarsening applies only to the spans between anchors.
- **Anchors:** the first point, the last point (the surfacing, §6a.4), every gas-switch point, the first point at the maximum depth, and the start and end of every stop.
- **Ramer–Douglas–Peucker per span.** Run RDP separately on each span between two consecutive anchors, so anchors are always kept. The distance is the **vertical** depth error: `|depth(p) − chord depth at time(p)|`. A perpendicular distance would mix seconds and metres and is not used. Use the iterative (stack-based) form to avoid deep recursion on long dives.
- **Tolerance ε = 1.0 m by default** (see 6a.3 for why).
- **Snap.** Round each kept point to whole seconds and to 0.1 m depth. Rounding the cumulative time (not each duration) keeps the total time exact to ±1 s. The 0.1 m depth precision matches dive computer resolution and keeps the URL short.
- **Merge near-flat runs into levels** (outside stops). Consecutive segments whose depths all stay within ε of each other, and with no gas switch inside, become one flat level. Before the last point at maximum depth, the level depth is the **deepest original sample** in the run (not just the deepest kept point), which is conservative for tissue loading. After it, the level uses the time-weighted mean, for the same reason as stops. The level keeps the run's total duration. The connecting travel segments are re-joined to the new level depth.
- **Minimum segment duration 10 s.** A segment shorter than 10 s (after snapping) is merged into its longer neighbour. If it is next to a gas-switch anchor, the switch moves to the merged boundary. A stop level is never the one that is absorbed; its travel neighbour is. This avoids the 1 s validation edge.
- **Max depth.** The maximum-depth anchor guarantees the simplified profile reaches the logged maximum depth exactly (to 0.1 m). The flat-merge rule can only make a bottom level deeper, never shallower.
- **Ascent speed.** Travel segments in the ascent keep the logged ascent shape within ε, so a fast ascent of more than ε (for example 10 m in 20 s) survives as its own segment and raises the `highAscentSpeed` event (§6b.2). Speed bursts smaller than ε are smoothed out. Ascent speed events of an imported log are therefore approximate; the import report says so.

### 6a.3 Default tolerance and segment cap

Stops must be kept (D2), so the defaults were reconsidered.

- **Why ε = 1.0 m stays.** Surface swell and buoyancy noise in real logs is typically 0.3–1 m, so 1 m removes noise without removing intent. Deco stops are 3 m apart, so 1 m never merges two stops. At 1 m error the ambient pressure error is at most 0.1 bar: under 3 % at 30 m, and the deepest-point rule biases the bottom toward more loading, not less.
  - At a 3 m stop, 1 m would be a 7–8 % pressure error, which matters for ceilings. That is why stops do not rely on ε: the stop detector anchors them and gives them their mean depth (6a.2), so ε only shapes the travel between stops.
  - A tighter ε in the shallow zone (for example 0.5 m above 10 m) was considered and rejected: swell larger than 0.5 m would be kept as separate segments and blow up the segment count, without making the stops more accurate than the detector already does.
- **Segment cap: 80 segments per dive** (was 50).
  - The old cap had two reasons. URL length still applies. Editing does not: a logged dive is read-only (§6b.6), so "50 rows is the practical limit for editing" no longer holds.
  - Kept stops add segments. A deco dive with stops at 21, 18, 15, 12, 9, 6 and 3 m adds about 14 segments (7 levels, 7 travels); a multi-level cave dive with that deco can pass 50.
  - URL budget: dives are shared by URL, which holds only the selected dive (`PlanUrlSerialization.toDiveUrl`, `PlanUrlSerialization.ts:343`). Each segment is encoded as `start-end-duration-tankId,`, about 17 characters at 0.1 m precision, so 80 segments is about 1 360 characters. Tanks, diver and options add about 250 more, so about 1 610 in total. That is under the 2048 character warning in `startUp.ts` (`maxUrlRecommendedLength`), with room for the `&lg=1` flag (§6b.3).
- **Adaptive tolerance.** If the result has more than 80 segments, ε is multiplied by 1.5 and the simplification repeats, up to ε = 3 m. Stops and other anchors are kept at every step. If it is still over 80, the dive is skipped: "Dive _n_ is too complex to simplify (more than 80 segments at 3 m tolerance)." The ε actually used goes in the import report.
- Anchors count toward the cap. A dive whose anchors alone (stops, gas switches) need more than 80 segments is skipped.

### 6a.4 Closing at the surface

A logged dive is recognised by the algorithm only by its last segment ending at **exactly** 0 m (§6b.2). Dive computers often stop recording at 0.5–1.5 m, or keep recording a few seconds at the surface. So, after simplification:

1. Drop trailing points that are at ≤ 1 m after the last point deeper than 1 m, except the first of them.
2. Set that point's depth to exactly 0 m. If the log ends deeper than 1 m (a truncated recording), append a point at 0 m, reached at the ascent speed set in the app options from the last logged depth, and add a warning: "The recording of dive _n_ ends at _d_ m; the last _t_ s to the surface were added."
3. The result always ends with a segment that reaches 0 m. `PlanValidation` checks this for every logged dive (§6b.3), so a logged dive can never silently get a calculated ascent.

### 6a.5 Gas switches → tanks (plans and logs)

These rules apply to foreign plans too, so they are built in **phase 1**.

- **Mix → tank.** Each mix used by the profile maps to a tank. Prefer the first `tankdata` linked to that mix. Two tanks with the same mix (doubles, sidemount) are both imported; segments use the first one, so consumption is drawn from that tank only.
- **Tanks without a mix link** (older Shearwater exports): assign them, in document order, to the mixes used by `switchmix` that have no tank yet. If no mix is left, the tank is dropped with a warning.
- **Mixes without a tank:** a tank is created with the default size and pressure, with a warning.
- **Tanks without pressure data:** `tankpressurebegin` missing → the default start pressure, with a warning. `tankpressureend` and waypoint `tankpressure` are ignored; Dugong computes consumption.
- **Deco gases** of a log are used where the log switched to them (`switchmix`), because the logged ascent is kept. Dugong never chooses a gas for a logged dive. For a foreign plan, deco gases used only in the dropped surfacing tail (§4.4) are still imported as tanks, and Dugong's own ascent switches to them as it would in any plan.
- **Unused tanks** linked to a mix that the profile never uses (bailout, stage carried but not breathed) are imported, since they matter for gas planning.
- **Segment tank:** every segment gets the tank of the mix active at its start. A gas switch at an anchor applies from the next segment.

### 6a.6 Very long dives

- Simplification is linear in the number of samples on typical profiles; worst-case RDP is quadratic per span. Splitting at anchors keeps spans short in practice.
- A 6 h cave dive at 1 s sampling (21 600 points) is the largest expected input. It must stay within the §2.3 time budget.
- Long dives rely more on adaptive tolerance (6a.3). If the cap still is not met, the dive is skipped with a reason, never truncated silently.
- The logged dive is then calculated like any dive: `decompressionStatistics` swims the profile second by second (`BuhlmannAlgorithm.ts:96-104`). A 6 h dive is 21 600 steps, the same order as a long deco plan today, so no new performance risk is expected. Phase 2 confirms it with a performance spec.

## 6b. Logged dives in the planner core *(phase 2)*

A **logged dive** is a dive whose segments are the whole dive, from the surface back to the surface. Dugong evaluates it but does not plan it: it adds no ascent, no stops and no gas switches, and the user cannot edit its profile.

### 6b.1 Options considered

1. **Per-dive `logged` flag, no algorithm change (recommended).** Details below.
2. **Store the log as a plan cut at the final ascent** (the earlier draft). Rejected by D2.
3. **A separate `LoggedDive` model beside `DiveSchedule`.** Every service (`DiveSchedules`, `PlannerService`, `/diff`, preferences, URL) would need a second code path. Far more change for the same result.
4. **A flag inside `scuba-physics` `Options` that disables the ascent loop.** Not needed, because the loop already stops at the surface (6b.2). It would also leak a UI concept into every algorithm call.

### 6b.2 What the algorithm already does

The finding that makes option 1 small: **`BuhlmannAlgorithm.decompression` already adds nothing to a profile that ends at 0 m.**

- `BuhlmannAlgorithm.ts:122-125` swims the user segments (`swimPlan`), then the ascent loop at `BuhlmannAlgorithm.ts:129` runs only `while (nextStop >= 0 && !context.isAtSurface)`.
- `AlgorithmContext.ts:120-122`: `isAtSurface` is `segments.last().endDepth === 0`.
- So deco stops, the safety stop (`stayAtSafetyStop` is inside the loop) and gas switches (`tryGasSwitch`, also inside the loop) are all skipped. The result is the user segments merged by `mergeFlat` (`toSimpleProfile`, `BuhlmannAlgorithm.ts:147`).
- `decompressionStatistics` (`BuhlmannAlgorithm.ts:96-104`) only swims the given profile, so tissues, ceilings, tissue over-pressures and the tissue history are computed for the logged profile as they are.
- `ProfileEvents.fromProfile` (`ProfileEvents.ts:193-221`) checks every segment. `addBrokenCeiling` (`ProfileEvents.ts:212-213`, `317`) compares each segment with the computed ceilings, so **a logged ascent that crosses the ceiling becomes a `brokenCeiling` event and is not "fixed"**. `addHighAscentSpeed` (`ProfileEvents.ts:224`) reports fast ascents the same way. The doc comment at `ProfileEvents.ts:316` ("only user defined segments") stays true, since every logged segment is a user segment.
- `isBeforeDecoAscent` (`ProfileEvents.ts:101-103`) uses `Segments.startAscentIndex` (`Segments.ts:191`, `deepestPart` at `Segments.ts:417`): after the last point at maximum depth, the high ppO2 check uses `maxDecoPpO2`. That is the same rule as for plans and is accepted for logs.
- CNS, OTU, density and average depth (`planning.tasks.ts:47-55`) use the calculated profile, which is the logged profile. Consumption (`planning.tasks.ts:93-134`) draws the logged profile from the tanks.

So any plan whose last segment ends at 0 m is already treated as a complete profile today. Phase 2 makes that an **explicit, validated** dive kind, and fixes the features that assume a plan. Phase 2 also adds `scuba-physics` specs that lock this behaviour in: a profile ending at 0 m gets no added segment, a ceiling crossing gives `brokenCeiling`, and a fast logged ascent gives `highAscentSpeed`.

### 6b.3 Model and serialization (back-compatible)

| Where | Change | Back compatibility |
|---|---|---|
| `DiveDto` (`serialization.model.ts:26-32`) | add `logged?: boolean` | Missing means `false`. Old stored preferences and old `applicationdata` payloads load as plans, as today. An old app ignores the extra field. |
| `DiveSchedule` (`dive.schedules.ts:14`) | add `isLogged` (read-only after creation) | n/a |
| `Preferences.addLoaded` (`preferences.ts:78`) / `toDiveFrom` (`preferences.ts:136`) | copy the flag in both directions | `PreferencesStore` and the UDDF `applicationdata` both use this DTO. |
| Share URL, `PlanUrlSerialization.toDiveUrl` (`PlanUrlSerialization.ts:343`) / `parseDto` (`:357`) | add `&lg=1` only when the dive is logged | `URLSearchParams` ignores unknown keys, so an older app opens the link as a plan that ends at 0 m. By 6b.2 it then shows the **same profile, events and consumption**; only the plan-only results (6b.4) differ and the profile is editable. A missing `lg` means a plan, so old links are unchanged. |
| `PlanValidation` | a dive with `logged: true` must have at least 2 segments, start at 0 m and end at exactly 0 m | Otherwise the flag would be a lie: the algorithm would add an ascent. Invalid → the dive is rejected like any invalid DTO. |

### 6b.4 Hidden plan-only results (D3)

Plan-only results make no sense for a dive that already happened: they answer "how long could I stay" or "what if I had a problem at the deepest point". Computing them on a logged profile gives misleading numbers. For a logged dive they are **not calculated and hidden** (D3):

- **no-deco limit**;
- **max bottom time**;
- **emergency ascent / rock bottom**, including the time to surface derived from it (`timeToSurface` is the emergency ascent duration, `planning.tasks.ts:120-121`);
- **gas reserve and its warnings** (the reserve bars and the "not enough gas" alert).

Consumption itself stays: consumed gas per tank and per gas, remaining pressure, and turn pressure / turn time (they are not on the D3 list; default, revisit in review).

**Workers** (`projects/planner/src/app/workers/planning.tasks.ts`):

- `PlanRequestDto` (`serialization.model.ts:63-70`) and `ConsumptionRequestDto` (`serialization.model.ts:147`) get `isLogged?: boolean`. `PlannerService.createPlanRequest` (`planner.service.ts:132`) sets it from `DiveSchedule.isLogged`. Optional, so the synchronous fallback (`serial.workers.factory.ts`) and the browser workers (`workers.factory.ts`) need no change.
- `calculateDecompression` (`:17-29`): no change (6b.2).
- `diveInfo`: skip `noDecoLimit` (`:41-44`) and return "not applicable". Everything else (statistics, events, CNS/OTU, density, surface gradient, offgassing start) stays.
- `calculateConsumption`:
  - skip `calculateMaxBottomTime` (`:117`); it extends the bottom of a plan;
  - skip `PlanFactory.emergencyAscent` (`:119`, `PlanFactory.ts:43-65`). For a logged dive it would rebuild the whole logged ascent through `addUserDefinedAscent` (`PlanFactory.ts:83-91`, every logged segment has a tank) plus the problem-solving time, which is meaningless. The emergency ascent is passed as empty, so `consumeFromTanks2` (`:122`) and `ConsumptionByGas` (`:124`) compute only what the logged profile used.

**Results model and services:**

- `PlannerService.finishConsumption` (`planner.service.ts:191-222`): handles the empty emergency ascent, and passes `notEnoughGas = false` for a logged dive instead of `!tanks.enoughGas` (`:216`).
- `DiveResults` (`shared/diveresults.ts`): `showMaxBottomTime` (`:269-271`) is false for a logged dive. A new `isLogged`-aware getter (for example `showPlanOnlyResults`) drives the templates below, so the components keep only template wiring.

**UI (plan page):**

- `plan/diveinfo/diveinfo.component.html`: hide the rows time to surface (`:27-34`), rock bottom at (`:43-51`), no-deco limit with its "use" button (`:52-65`) and max bottom time (`:66-80`, already behind `dive.showMaxBottomTime`).
- `plan/dive-issues/dive-issues.component.html`: hide the "not enough gas" alert (`:17-28`, already false through `notEnoughGas`) and the no-deco info alert that prints the limit (`:116-124`).
- `plan/tank-chart/tank-chart.component.html`: hide the rock bottom label (`:10`) and the reserve bar (`:15-18`); the consumed bar (`:22`) stays, always in the neutral colour.
- `plan/gas-chart/gas-chart.component.html`: hide the reserve label (`:6`) and the reserve bar (`:16-17`); the consumed bar (`:20-22`) stays.
- `plan/profilechart/profilechart.component.html:12`: hide the "emergency ascent" toggle; `chartPlotter.ts:175` then has nothing to plot.
- `plan/depths-simple/depths-simple.component.html:15-21`: the no-deco hint and "apply NDL" button are hidden (the inputs are read-only anyway, 6b.6).

### 6b.5 `/diff`

- **Results table** (`diff/diveresults/table/diff-diveresults-table.component.html`): hide the rows time to surface (`:54-74`), rock bottom at (`:96-117`), no-deco limit (`:118-140`) and max bottom time (`:141-163`) when **either** dive is logged. A difference against a hidden value means nothing. `ResultsComparisonService` (`results-comparison.service.ts:70-79`, `timeToSurface`, `emergencyAscentStart`, `noDeco`, `maxTime`) gets a "comparable" flag per row that the template uses.
- **Gas consumed** (`diff/gasconsumed/diff-gas-consumed/tank-chart/diff-gas-consumed-tank-chart.component.html`): hide the reserve difference (`:62-76`), the reserve values (`:84`, `:92`) and the reserve bars (`:99`, `:106-111`) when either dive is logged; consumed gas is still compared.
- The profile chart and the waypoint table (`ProfileComparatorService`) need no change: they compare waypoints, and a logged dive has waypoints like any dive.
- What the comparison now answers: plan (Dugong's ascent) vs reality (the diver's ascent), including where the real ascent broke the ceiling or ascended too fast. That is the question D2 chose.
- A badge "Logged dive" next to the dive name in the dive selector and in `/diff` headers, so the user knows which side is which.

### 6b.6 Editing: read-only profile

- The **profile** of a logged dive is read-only: the levels table (`plan/depths-complex`), the simple depth/duration inputs (`plan/depths-simple`), and the "apply max / NDL duration" and "extend deepest" actions (`plan/diveinfo`) are disabled or hidden, with the hint "Profile of a logged dive cannot be edited".
- The rule is enforced in **`DepthsService`**, not only in templates: `addSegment` (`depths.service.ts:113`), `removeSegment` (`:119`), `applyMaxDuration` / `applyNdlDuration` / `applyMaxDepth` (`:125-141`), `extendDeepest*` (`:143-155`), `plannedDepth` / `planDuration` setters (`:101-111`) and `setSimple` (`:173`) do nothing for a logged dive.
- **Simple view:** switching to the simple view calls `DiveSchedules.setSimple()` for all dives (`viewSwitchService.ts:18-22` → `dive.schedules.ts:218-224` → `DiveSchedule.setSimple` at `dive.schedules.ts:111-114`), which would reduce a logged profile to two segments. Logged dives are skipped there and stay complete. The simple view shows a logged dive read-only (D16).
- **Tanks:** size and start pressure stay editable ("what if I had taken a 15 L?"); consumption is recalculated. Removing a tank that a logged segment uses is blocked, because `Plan.resetSegments` (`plan.service.ts:103`) would silently move those segments to another gas.
- **Options:** gradient factors, salinity, altitude and the rest stay editable. They change ceilings, events, CNS/OTU and consumption, never the profile. "Was my ascent OK under GF 30/70?" is a valid question.
- **Diver:** RMV stays editable; it changes consumption only.
- Turning a logged dive back into a plan is out of scope (D17).

## 7. Validation and error handling

| Failure | Behaviour |
|---|---|
| The file is not XML (`parsererror`) or its root is not `uddf` | Abort. Message: "Not a UDDF file." Nothing is imported. |
| The file is larger than 20 MB | Abort before parsing. Message: "File too large." 20 MB is about ten times the largest expected single-dive log (§2.3). |
| No `profiledata/.../dive` | Abort. Message: "File contains no dives." |
| A dive uses a non-OC divemode, has a broken `switchmix`/`link` reference, has `o2+he>1`, or has no profile | Skip the dive and add a reason line to the report |
| A dive is a log (§6) | Phases 1 and 2: skip ("not supported yet"). Phase 3: simplify (§6a) into a logged dive (§6b) and add an info line (segments, tolerance, stops kept). |
| A log recording ends deeper than 1 m (§6a.4) | Import it, add the missing surfacing at the ascent speed, and add a warning line |
| A log is a duplicate from another dive computer, is longer than 1440 min, or still has more than 80 segments at 3 m tolerance (§6a) | Skip the dive and add a reason line |
| A log contains a surface interval of 10 min or more | Split into repetitive dives (§6a.1) and add an info line |
| The converted `DiveDto` fails validation | Skip the dive and add a reason line |
| An `applicationdata` `DiveDto` has `logged: true` but does not start and end at 0 m (§6b.3) | Skip the dive and add a reason line. (A share URL with the same problem is rejected by the existing invalid-URL path in `PlanUrlSerialization.fromUrl`.) |
| All dives are skipped | Show the report. Nothing is imported. |
| The `applicationdata` JSON is corrupt | Fall back to the standard UDDF elements for that dive and warn |

- **Validation reuses `PlanValidation`**.
  - Its public `validate(appDto: AppPreferencesDto)` takes the app wrapper, so the importer wraps each candidate as `{ options: <current app options with isComplex: true>, dives: [dto] }`.
  - It uses `new PlanValidation(units.imperialUnits)`, the same pattern as `PlanUrlSerialization.fromUrl`.
  - `PlanValidation` requires `workPressure === 0` in metric mode. The importer must zero `workPressure` unless the app is in imperial units.
- **Complex mode**: a plan with more than 2 segments or more than 1 tank is only valid in complex mode (`complexModeValid`). If any imported dive needs it, the importer switches `ViewSwitchService.isComplex = true` before `addLoaded`. Switching to simple mode would reduce *all* dives (`DiveSchedules.setSimple()`), so the import never does that.
- Segment durations shorter than 1 s or longer than 1440 min, or depths outside the current unit range, already fail `PlanValidation`. No new range logic is needed. The simplifier's 10 s minimum and 1440 min dive limit (§6a) keep its output inside those limits.
- Simplified logs almost always have more than 2 segments, so they switch the app into complex mode as described above. Logged dives are never reduced by the simple view (§6b.6, D16).
- Errors are reported in the UI and logged through `Logger.warn`. They are never thrown into the console unhandled.

## 8. UI

### Placement

The **Dive** dropdown in `mainmenu.component.html` (shown only `inPlanner`) gets three new items after "Share", using existing `fa-icon` styling:

- **Export dive (UDDF)**: the selected dive.
- **Export all dives (UDDF)**: hidden when there is only one dive.
- **Import UDDF…**: opens a hidden `<input type="file">`.

The import result appears in a toast in the same style as the share toast (`ShareDiveService.toastVisible`). If any dives were skipped, split or simplified, a small MDB modal lists the reason and info lines. After a successful import, the selected dive switches to the first imported dive. The user can open **Compare dives** (`/diff`) straight away; it defaults to dive 1 vs dive 2.

### Logged dives *(phase 2)*

The UI rules for logged dives (badge, read-only profile, hidden plan-only results, `/diff` rows) are in §6b.5 and §6b.6. They follow the existing patterns: disabled MDB inputs and a hint text below the levels table, no new layout and no custom media queries.

**Text (D18):** all new user-facing text uses `ngx-translate` keys through the `translate` pipe (`'menu.share' | translate` pattern, `assets/i18n/*.json` for en, cs, de, es, fr, ru and zh). Keys: `menu.exportUddf`, `menu.exportAllUddf`, `menu.importUddf`, `uddf.*` (import report, skip reasons, warnings) and `loggedDive.*` (badge, read-only and "not available" hints). Texts go into `en.json`; every other locale file gets the same keys with the English text as fallback. Report lines with values (dive number, segment count, tolerance) use `translate` parameters, not string concatenation in TypeScript. The English texts quoted in this spec are the `en.json` values.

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

### Phase 1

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
    - log fixture is skipped with the phase 1 "not supported yet" reason
    - mixed file yields a partial import plus a report
    - complex mode is switched on
    - metric `workPressure` is zeroed
  - `file-transfer.service`: anchor path vs share path, with `navigator` stubbed
  - menu component: the new items call the service
- **Fixtures** (spec-only folder `projects/planner/src/app/shared/uddf/fixtures/`, loaded as strings in specs; not shipped in `assets`). Phases 1 and 2 use **synthetic** files only (D5):
  - `dugong-*.uddf` (generated by the exporter, checked in)
  - `subsurface-like.uddf`: hand-written, with the documented Subsurface quirks (§2.2: 3.2 namespace, `mix(32/0)` ids, 2-decimal fractions, `samples` only)
  - `shearwater-like.uddf`: hand-written log look-alike (fixed 2 s sampling, `tankpressure` on waypoints, a `tankdata` without mix link); skipped in phases 1 and 2
  - one hand-written minimal `plannedprofile` file that follows the spec example
  - MacDive has no documented quirks, so it has no phase 1 fixture.
  - Real exporter files are a phase 3 input, supplied by Marshall (D5). Personal data is stripped before they are checked in.
- **Playwright**: one happy-path spec in `e2e/`:
  - load `/`
  - Dive menu → Import UDDF, using `setInputFiles` with a fixture that has one plan dive
  - expect 2 dives
  - go to `/diff` and expect the profile chart and the waypoint comparison table for dive 1 vs dive 2
- `npm run lint` must be clean.

### Phase 2

- **`scuba-physics` contract specs** (`BuhlmannAlgorithm`, `ProfileEvents`):
  - a profile whose last segment ends at 0 m: `decompression` returns exactly the given segments (after `mergeFlat`), with no stop, safety stop or gas switch added;
  - a logged ascent that skips a required stop: `brokenCeiling` event at the right time, and no stop inserted;
  - a logged ascent faster than the ascent speed: `highAscentSpeed` event;
  - a profile ending at 0.2 m still gets a calculated ascent (documents why §6a.4 forces exactly 0 m).
- **`planner` specs**:
  - `PlanValidation`: `logged: true` with a profile not starting or not ending at 0 m is invalid; without the flag, the same profile is valid (back compatibility).
  - `PlanUrlSerialization`: `&lg=1` round trip; a URL without `lg` loads a plan; a URL with `lg=1` and a profile not ending at 0 m is rejected.
  - `Preferences` / `PreferencesStore`: the flag survives save and load; stored data without the field loads as a plan.
  - `PlanningTasks` (through the synchronous worker factory): for a logged dive, no-deco limit, max time and emergency ascent are not calculated, while CNS, OTU, events and consumption equal the values computed for the same segments without the flag.
  - `DepthsService`: every mutating method (§6b.6) leaves a logged profile unchanged; `DiveSchedules.setSimple()` skips logged dives; removing a tank used by a logged segment is blocked.
  - `ResultsComparisonService` and the `/diff` templates: plan-only rows and reserve parts are hidden when either dive is logged (§6b.5).
  - components: levels table and simple inputs are disabled, the "Logged dive" badge shows, and the plan-only rows, reserve bars, "not enough gas" alert and emergency ascent toggle listed in §6b.4 are not rendered.
  - export round trip of a logged dive: `samples` only, no `plannedprofile`, and the flag survives `applicationdata`.
- **Performance**: a spec in the existing `performanceTests.spec.ts` style runs `decompressionStatistics` and `diveInfo` on a 6 h logged profile of 80 segments within the existing budget.
- No new Playwright spec: no page is added, and nothing in the UI creates a logged dive yet.

### Phase 3

- **Simplifier fixtures** (`scuba-physics`, `lib/depths/ProfileSimplifier.spec.ts`). Synthetic profiles generated in the spec from a few parameters plus seeded noise, so they need no files:
  - **Square profile**: descent to 30 m, 25 min at 30 m with ±0.4 m noise every 2 s, ascent with a 3 min stop at 5 m. Expect descent, one level at 30 m, the ascent, one stop level at 5 m, and the final ascent to 0 m; ≤ 6 segments.
  - **Multilevel**: 30 m → 20 m → 12 m levels with noise. Expect three levels, each within ε of its true depth.
  - **Sawtooth**: 10 m ↔ 18 m excursions of 2 min each. With 10 cycles, expect every excursion kept at ε = 1 m (they are larger than ε). With 30 cycles, expect the adaptive tolerance to run up to 3 m and the dive to be skipped as "too complex", since 8 m excursions cannot be merged.
  - **Gas switches**: a trimix dive with switches to EAN50 at 21 m and O2 at 6 m. Expect a segment boundary exactly at each switch time.
  - **Short spikes**: a 4 s spike to 2 m deeper. Expect it merged by the 10 s minimum, while the max-depth anchor still holds if the spike is the deepest point.
- **Property-like checks**, run over every fixture and over 50 seeded random profiles:
  - max depth preserved to 0.1 m;
  - total time preserved to ±1 s;
  - every original sample is within ε + 0.1 m (the ε used, plus snapping) of the simplified profile, except samples inside segments removed by the 10 s minimum; inside a merged bottom level (before the last point at maximum depth), every sample is within 2ε of the level and none is deeper than it; inside a stop or a level after that point, every sample is within 2ε of the level (stops: within 1.0 m);
  - every gas-switch time is a segment boundary;
  - every detected stop survives as one flat level, within 0.1 m of its time-weighted mean depth and within 1 s of its start and end, at every ε step;
  - the profile starts at 0 m and ends at exactly 0 m;
  - every segment lasts ≥ 10 s and ≤ 1440 min; segment count ≤ 80.
- **`StopDetector`**: deco dive with stops at 9, 6 and 3 m with ±0.5 m swell (three stops at their mean depths); safety stop of 3 min at 5 m (one stop); a 40 s hover (not a stop, under 60 s); a slow continuous ascent at 3 m/min (no stop); multilevel dive ending with a 20 min level at 5 m (one stop, since it is a hover after the deepest point).
- **Surface closing (§6a.4)**: a log ending at 0.8 m (last point set to 0 m); a log with 30 s of surface samples (trimmed); a log truncated at 4 m (surfacing appended, warning).
- **`log.converter`**: duplicate dive computers (second dive skipped); in-dive surface interval of 15 min (split into two repetitive dives with the right `surfaceInterval`), and of 3 min (kept as a 0 m segment); tanks without mix links; missing `tankpressurebegin`; deco gas switched to in the logged ascent (segments after the switch use its tank).
- **`planner`**: `uddf-import.service` imports the Shearwater and Subsurface log fixtures as logged dives, switches to complex mode, produces a report with segment count, tolerance and stops kept, and the resulting URL (with `&lg=1`) is under 2048 characters.
- **Performance**: a spec in the existing `performanceTests.spec.ts` style simplifies a 21 600-point profile within the §2.3 budget.
- **Playwright**: extend the phase 1 happy path, or add a second spec, that imports one log fixture and opens `/diff`.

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

## 11. Decisions

### Decided by Marshall

- **D1 (2026-10-13) — Real dive logs are imported by simplification, not rejected.** Former Q1. UDDF files with many samples (Subsurface, Shearwater Cloud, …) are simplified into segments (§6a). Rejecting them was the earlier working assumption; it is dropped because "compare what I planned with what I dived" is the main value of #34. Delivered in phase 3 (§3); phases 1 and 2 skip logs with a "not supported yet" message.
- **D2 (2026-10-13) — Imported logs keep the logged ascent.** Former Q12. This reverses the draft's recommendation to cut the log at the start of the final ascent and let Dugong compute the ascent.
  - The whole logged profile is kept, including the ascent, the stops and the gas switches, and it ends at 0 m (§6a).
  - The algorithm does not recompute or "fix" the ascent. A logged ascent that crosses the ceiling or ascends too fast becomes a `brokenCeiling` / `highAscentSpeed` event (§6b.2).
  - Consequences: a new **logged dive** kind in the planner core (§6b), with a back-compatible flag in `DiveDto` and the share URL; plan-only results hidden (D3); a read-only profile; a new phase 2 (§3); stop-preserving simplification with an 80-segment cap (§6a.2, §6a.3). The `FinalAscentDetector` of the earlier draft is dropped.
  - Why: `/diff` then shows the diver's real ascent against the plan, which answers "did I follow my deco?". Comparing like with like is given up on purpose.
- **D3 (2026-10-13) — Plan-only results are hidden for logged dives.** Former Q3. No-deco limit, max bottom time, emergency ascent / rock bottom (with the time to surface derived from it) and the gas reserve with its warnings are not calculated and not shown, on the plan page and in `/diff`. Consumption itself stays. Touch points in §6b.4 and §6b.5.
- **D4 (2026-10-13) — Implementation planning does not wait for upstream acceptance.** Was the open question "Upstream acceptance of logged dives". The question is raised in the phase 2 PR description. Listed as a risk in §3.
- **D5 (2026-10-13) — Fixtures.** Former Q2. Phases 1 and 2 use synthetic fixtures that reproduce the documented quirks (§9). Marshall supplies the real exporter files (Subsurface planner and log, Shearwater Cloud, a file with two dive computers, long deco dives) for phase 3. The phase 3 plan is written once they are available.
- **D18 (2026-10-13) — i18n: `ngx-translate` keys.** Was the open question "i18n rule conflict". New user-facing text uses `ngx-translate` keys via the `translate` pipe, with the text in `en.json` and English fallback text in all other locale files (§8). `CLAUDE.md` is updated to say this, replacing the "literal strings in templates" rule.

### Defaults adopted from the draft (default, revisit in review)

These questions do not block an implementation plan. The draft answer is taken so planning can start.

- **D6 — Foreign plan ascent** (former Q6). Keep the other planner's stops as user levels and drop only the surfacing segment (§4.4). Alternatives (strip the whole ascent; import a foreign plan as a logged dive) are revisited in review.
- **D7 — `applicationdata` payload** (former Q7). `<applicationdata><dugong version="1">` with a CDATA JSON `DiveDto`, unregistered and not namespaced. The phase 1 plan includes one task that checks the file against the 3.2.1 XSD; if `applicationdata` does not allow foreign content, it switches to the namespaced form `<dg:dive xmlns:dg="https://dugong.online/uddf/1">`. Registering the name with the UDDF maintainer is a later, non-code step.
- **D8 — Simplification thresholds** (former Q8, phase 3). ε = 1.0 m (max 3 m), 80 segments, 10 s minimum segment, stop = ≤ 1.0 m range for ≥ 60 s after the deepest point, 1 m surfacing threshold, 10 min / 1 m surface split, 120 s duplicate-computer window. Tuned against Marshall's fixtures in phase 3.
- **D9 — Plans also write `samples`** (former Q9). Always, with no setting, so plans show up in Subsurface and other logbooks. Logged dives write only `samples` (§4.4).
- **D10 — `generator/type` and dates** (former Q11). `generator/type` = `logbook`; no `informationbeforedive/datetime` on export; the date of an imported log is not kept (the app model has no date).
- **D11 — Export needs a calculated profile** (former Q12). Export is disabled while the profile is not calculated or has errors.
- **D12 — Salinity** (former Q13). Kept in `applicationdata` only; no `divesite` is written. Foreign files get the app default.
- **D13 — No `decostop` markers** (former Q14) on exported waypoints.
- **D14 — Import always adds new dives** (former Q15); it never replaces the selected dive.
- **D15 — Fixed tolerance** (former Q16). No user choice in the import dialog; the adaptive fallback (§6a.3) is enough.
- **D16 — Simple view with logged dives** (former Q4). `DiveSchedules.setSimple()` skips logged dives (§6b.6). In the simple view, a logged dive shows its max depth and total duration in disabled inputs, with the "logged dive" hint. Switching views is never blocked.
- **D17 — No "convert logged dive to plan"** (former Q5). Out of scope; a follow-up issue can add a "Use as plan" action that cuts the log at the final ascent.

## 12. Open questions

None currently block writing the implementation plans for phase 1 or phase 2. Phase 3 planning waits for the real fixtures (D5), not for a decision. The defaults D6–D17 are revisited in the spec review.

## 13. Assumptions resolved for planning (2026-10-16, for Marshall's review)

The remaining open points were resolved with these decisions so the phase 1 plan could be written. Each one is a default; overrule any in review.

- **AS1 — A1–A6 confirmed as written.** The phase 1 plan treats A1 (export selected + all), A2 (import adds new dives), A5 (lossless Dugong round trip) and A6 (three phases, only phase 1 planned now) as decided.
- **AS2 — Plan-stage check (§4.4) result: `DiveResults` does NOT keep the calculated `Segment[]`.** It keeps only `WayPoint[]`, which hold the gas *name*, not fractions. Decision: `PlannerService` stores `calculatedProfile.segments` on `DiveResults` as a new read-only `calculatedSegments` (set next to `updateProfile`). No worker DTO change.
- **AS3 — Where the gas name → mix mapping comes from.** Export takes the fractions from `Segment.gas` (AS2), never from `WayPoint.gasName`.
- **AS4 — D7 XSD check is deferred to the end of phase 1** (its own task, last in the plan). Until then the unnamespaced `<dugong version="1">` payload is used. The reader accepts both the plain and the namespaced form, so switching later does not break files already exported.
- **AS5 — Lib scope in phase 1.** `lib/io/uddf/` contains only DOM-free records and pure functions: `UddfUnits`, `ProfileClassifier`, `WaypointsConverter` (both directions) and `GasToTankMapper` (§6a.5). Lib records use metres/seconds/fractions and plain `{ startDepth, endDepth, duration, mixId }` segment records; they do not depend on `Tank`/`Gas` classes, so the lib stays easy to test.
- **AS6 — Mix id format on export** is `mix-<O2%>-<He%>` with O2/He rounded to whole percent (§4.2). Two tanks whose gases round to the same percentages share one mix.
- **AS7 — Collinear merge tolerance** for segments → waypoints is 0.01 m of depth error and equal gas; anything else is a separate waypoint.
- **AS8 — Classifier constants** (§6) are exported constants (`maxPlanWaypoints = 100`, `maxSampleInterval = 60`, fixed-rate share > 0.5) so phase 3 can tune them without API change.
- **AS9 — Import report** is a plain record `{ imported: number, skipped: { diveIndex, reasonKey, params }[], warnings: { diveIndex, reasonKey, params }[] }`, carrying `ngx-translate` keys (D18), never English text, so services stay text-free.
- **AS10 — File names on export**: `dugong-<yyyy-mm-dd>-dive<n>.uddf` for one dive, `dugong-<yyyy-mm-dd>-all.uddf` for all dives.
- **AS11 — iOS `accept`**: the mixed `accept` list of §8 ships; on-device verification is a manual check in the PR description, not a plan task.
- **AS12 — Phase 2 and phase 3 plans are not written now.** Phase 2 waits for phase 1 review; phase 3 waits for fixtures (D5).

## 14. XSD check result (Task 14, D7, AS4)

An exported file was validated with `xmllint --schema uddf_3.2.1.xsd` (UDDF 3.2.1 XSD, last change 06.01.2013; the streit.cc download link is dead, a copy is in `bubbletrail/bubbletrail` `doc/uddf_3.2.1.xsd`). Local check only, the XSD is not part of the repository or CI.

Fixed in the writer, because they cost nothing:

- `tankdata@id` is not allowed: the writer no longer writes it (the reader still accepts it).
- `generator/manufacturer@id` is required: written as `dugong`.
- `diver/owner` requires `personal` data: the optional `diver` section is not written at all (personal data is never exported anyway).
- `informationbeforedive` order: `surfaceintervalbeforedive` before `altitude`.
- `informationafterdive` with `greatestdepth` and `diveduration` is required on every dive: written from the exported profile.

Still rejected by the XSD, needing a decision:

- **`applicationdata/dugong`**: `applicationdataType` is an `xs:all` of the registered children only (`decotrainer`, `hargikas`, `heinrichsweikamp`, `tausim`, `tautabu`), each holding `##other` content. The namespaced fallback `<dg:dive xmlns:dg="https://dugong.online/uddf/1">` is rejected the same way, so switching to it (D7) does not help. Kept as `<dugong version="1">`. Strict validation needs `dugong` registered with the UDDF maintainer (non-code step), or moving the payload out of `applicationdata`.
- **`informationbeforedive/datetime` is compulsory**: D10 says a plan has no date, so it is not written. Writing the export time would satisfy the XSD.
- **`decomodel/buehlmann` requires at least one `tissue` row** before the gradient factors. Writing the 16 ZHL-16C compartments (half-times, a/b) would satisfy it; not done in phase 1.
