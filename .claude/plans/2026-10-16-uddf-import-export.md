# UDDF Import/Export — Phase 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Export the selected / all dives to UDDF 3.2.1 and import plan-like UDDF files as new dives (phase 1 of #34; logs are skipped with "not supported yet").

**Architecture:** Pure, DOM-free conversion logic (units, classifier, waypoints ↔ segments, gas → tank mapping) lives in `scuba-physics/src/lib/io/uddf/`. DOM parsing/serialization, DTO mapping, file I/O and the menu live in `planner/src/app/shared/uddf/`. Lossless Dugong round trip goes through `applicationdata/dugong` carrying the `DiveDto` JSON.

**Tech Stack:** TypeScript, Angular standalone, Vitest (browser mode), native `DOMParser`/`XMLSerializer`, `ngx-translate`, Playwright.

**Spec:** `.claude/plans/2026-10-02-uddf-import-export-design.md` (phase 1 = §3; assumptions §13).

## Global Constraints

- UDDF `version="3.2.1"`, namespace `http://www.streit.cc/uddf/3.2/`; reader matches by `localName`, ignores namespace (§2.1).
- SI in the file: m, s, Pa, m³, m³/s, fractions 0–1 (§2.1).
- Top-level section order: `generator, mediadata, maker, business, diver, divesite, gasdefinitions, decomodel, profiledata, tablegeneration, divetrip, divecomputercontrol` (§2.1).
- Mix id `mix-<O2%>-<He%>` (§4.2, AS6). Tank id `tank-<id>`. Repetition group `rg1`. GF model id `dugong-gf-<lo>-<hi>`.
- `scuba-physics` stays DOM-free and does not import planner DTOs (§5).
- File size guard 20 MB; log classifier: > 100 waypoints, fixed rate ≤ 60 s on > 50 % intervals, measured-only data, `divecomputer` only as tie-breaker (§6).
- All user-facing text via `ngx-translate` keys `menu.exportUddf`, `menu.exportAllUddf`, `menu.importUddf`, `uddf.*`, in `en.json` + every other locale with English fallback (D18).
- Commits: Conventional Commits with `#34` before the summary.
- Run each task's spec + `npm run lint` (no new problems) before ticking Status.

## Review Focus

- File with `o2` written as percentage (`32`) → treated as 0.32 with a warning (Task 1 test).
- Foreign file with a `tankdata` that has no mix `link` (older Shearwater) → still imports (Task 5 test).
- Plan profile whose waypoints repeat the same `divetime` → zero-length segments merged, no 0 s segment that fails `PlanValidation` (Task 3 test).
- Import in metric mode of a Dugong file exported in imperial mode → `workPressure` zeroed so validation passes (Task 10 test).
- File that is not XML / not `uddf` root → "Not a UDDF file", nothing imported (Task 7 test).

---

## Library (`scuba-physics`)

### Task 1: UDDF model and unit conversions

- [x] Status

**Files:**
- Create: `projects/scuba-physics/src/lib/io/uddf/uddf.model.ts`, `uddf.units.ts`, `uddf.units.spec.ts`
- Modify: `projects/scuba-physics/src/public-api.ts`

**Interfaces — Produces:**
- `uddf.model.ts`: `UddfWaypoint { depth: number; divetime: number; switchMix?: string; measured?: boolean }`, `UddfMix { id: string; name?: string; o2: number; he: number }`, `UddfTankData { id: string; mixRef?: string; volume?: number /* m³ */; pressureBegin?: number /* Pa */; consumption?: number /* m³/s */ }`, `UddfDive { id: string; tanks: UddfTankData[]; plannedProfile?: UddfWaypoint[]; samples?: UddfWaypoint[]; diveMode?: string; decoModelRef?: string; altitude?: number; surfaceInterval?: number; applicationData?: string }`, `UddfBuehlmann { id: string; gfLow: number; gfHigh: number }`, `UddfGenerator { name: string; type: string; version: string; datetime?: string }`, `UddfDocument { generator: UddfGenerator; mixes: UddfMix[]; decoModels: UddfBuehlmann[]; dives: UddfDive[] }`.
- `UddfUnits` static: `barToPascal(bar)`, `pascalToBar(pa)`, `litersToCubicMeters(l)`, `cubicMetersToLiters(m3)`, `litersPerMinuteToCubicMetersPerSecond(lpm)`, `cubicMetersPerSecondToLitersPerMinute(m3s)`, `normalizeFraction(value): { fraction: number; wasPercent: boolean }` (value > 1 → /100), `mixId(fO2, fHe): string`.

- [ ] Steps: failing specs (`2 bar → 200000 Pa`, `15 L → 0.015 m³`, `20 L/min → 0.000333… m³/s`, `normalizeFraction(32) → {0.32, true}`, `normalizeFraction(0.32) → {0.32,false}`, `mixId(0.18,0.45) → 'mix-18-45'`, `mixId(0.209,0) → 'mix-21-0'`), implement, export from `public-api.ts`, run `ng test scuba-physics --no-watch --include='**/io/uddf/**'`, lint, commit `feat(scuba-physics): #34 uddf model and unit conversions`.

### Task 2: Profile classifier

- [x] Status

**Files:** Create `lib/io/uddf/profile.classifier.ts` + spec.

**Interfaces — Produces:** `type ProfileKind = 'plan' | 'log'`; `ProfileClassifier.classify(waypoints: UddfWaypoint[], generatorType?: string): { kind: ProfileKind; reason: string }`; constants `ProfileClassifier.maxPlanWaypoints = 100`, `maxSampleInterval = 60`, `fixedRateShare = 0.5`. Reasons: `'waypoints'`, `'fixedRate'`, `'measuredData'`, `''` for plan.

- [ ] Steps: specs per §6 rule (101 waypoints → log/waypoints; 100 irregular → plan; 20 waypoints every 10 s → log/fixedRate; 20 waypoints every 120 s → plan; any `measured: true` → log/measuredData; typical 8-waypoint plan + `divecomputer` → plan (rule 4 never alone)). Rule 4: `divecomputer` lowers the fixed-rate share threshold to 0.3. Implement, test, lint, commit.

### Task 3: Waypoints → segment records

- [x] Status

**Files:** Create `lib/io/uddf/waypoints.converter.ts` + spec.

**Interfaces — Produces:** `SegmentRecord { startDepth: number; endDepth: number; duration: number; mixId: string }`; `WaypointsConverter.toSegments(waypoints: UddfWaypoint[], startMix: string, dropSurfacing: boolean): SegmentRecord[]`.

- [ ] Steps: specs — `0/0(mix-21-0) → 30/120 → 30/1320 → 5/1500 → 5/1680 → 0/1740` with `dropSurfacing=true` gives 4 segments ending at 5 m; `dropSurfacing=false` keeps 5; trailing waypoints at 0 m all dropped; a `switchMix` on the end waypoint of a pair applies to the next segment; duplicate `divetime` pairs merged (no 0-duration record). Implement, test, lint, commit.

### Task 4: Calculated segments → waypoints

- [x] Status

**Files:** Modify `waypoints.converter.ts` + spec.

**Interfaces — Produces:** `WaypointsConverter.fromSegments(segments: SegmentRecord[]): UddfWaypoint[]` — first waypoint `0/0` with `switchMix` = first record's mix; one waypoint per record at cumulative time; `switchMix` only on change; consecutive collinear records with same mix merged (depth error ≤ 0.01 m, AS7); depths rounded to 2 decimals, time to whole seconds when whole.

- [ ] Steps: specs — descent 0→30 in 2 min split into two 1 min records merges into one waypoint; same split with different mix does not merge; gas switch appears once; ends at 0 m. Implement, test, lint, commit.

### Task 5: Gas → tank mapping

- [x] Status

**Files:** Create `lib/io/uddf/gas-tank.mapper.ts` + spec.

**Interfaces — Produces:** `MappedTank { mixId: string; volume?: number; pressureBegin?: number; created: boolean }`; `GasTankMapper.map(tanks: UddfTankData[], usedMixIds: string[]): { tanks: MappedTank[]; tankIndexByMix: Map<string, number>; warnings: string[] }`. Rules §6a.5: first linked tank per mix wins; unlinked tanks assigned in order to used mixes without tank (warning `'tankWithoutMix'`), dropped if none left (`'tankDropped'`); used mix without tank → created (`created: true`, warning `'mixWithoutTank'`); unused linked tanks kept.

- [ ] Steps: specs for each rule, implement, test, lint, commit.

## Planner

### Task 6: Keep calculated segments on DiveResults (AS2)

- [x] Status

**Files:** Modify `projects/planner/src/app/shared/diveresults.ts`, `planner.service.ts` (+ specs).

**Interfaces — Produces:** `DiveResults.profile: Segment[]` (read-only getter, `[]` until calculated or on errors). Upstream #106 (0.14.0) already added this as `profile`, set via `diveResult.updateProfile(wayPoints, finalTissues, profile)` from `calculatedProfile.segments`; this task only adds the specs.

- [ ] Steps: failing spec in `planner.service.spec.ts`: after `calculate()`, `selected.diveResult.profile.length > 0` and last `endDepth === 0`. Implement, `npm run build-lib`, test, lint, commit.

### Task 7: UDDF XML reader

- [x] Status

**Files:** Create `projects/planner/src/app/shared/uddf/uddf-xml.reader.ts` + spec, `fixtures/*.ts` (fixtures as exported string constants).

**Interfaces — Produces:** `UddfXmlReader.read(xml: string): UddfDocument` (throws `UddfReadError` with `key: 'uddf.notUddf' | 'uddf.noDives'`). Resolves `tankdata/link` to mix ids, `informationbeforedive/link` to buehlmann id, `applicationdata/dugong` text (plain or namespaced). Waypoint `measured = true` if it has `temperature|tankpressure|measuredpo2|heading|batterychargecondition`.

- [ ] Steps: specs — no namespace, 3.2 ns, 3.1 ns all parse the same; `subsurface-like` (`mix(32/0)` ids); missing tank mix link → `mixRef` undefined; `parsererror` → `uddf.notUddf`; root other than `uddf` → `uddf.notUddf`; no dive → `uddf.noDives`. Implement, test, lint, commit.

### Task 8: UDDF XML writer

- [x] Status

**Files:** Create `shared/uddf/uddf-xml.writer.ts` + spec.

**Interfaces — Produces:** `UddfXmlWriter.write(doc: UddfDocument): string` with prolog, ns, sections in compulsory order, `plannedprofile` + `samples`, `applicationdata/dugong version="1"` CDATA.

- [ ] Steps: specs — section order; SI values; `reader.read(writer.write(doc))` deep-equals `doc`. Implement, test, lint, commit.

### Task 9: Export service

- [x] Status

**Files:** Create `shared/uddf/uddf-export.service.ts` + spec; register in `app.config.ts` `SERVICES`.

**Interfaces — Produces:** `UddfExportService.exportSelected(): string`, `exportAll(): string`, `canExport: boolean` (all exported dives `profileCalculated` and no errors, D11). Uses `Preferences.toDiveFrom`, `DiveResults.profile`, `WaypointsConverter.fromSegments`, `UddfXmlWriter`.

- [x] Steps: specs on parsed output (one dive / all dives, mixes distinct, tank Pa/m³, GF link, surface interval `infinity` for first dive). Implement, test, lint, commit.

### Task 10: Import service

- [x] Status

**Files:** Create `shared/uddf/uddf-import.service.ts` + spec; register in `SERVICES`.

**Interfaces — Produces:** `UddfImportReport { imported: number; skipped: ReportLine[]; warnings: ReportLine[] }`, `ReportLine { diveIndex: number; key: string; params?: Record<string, unknown> }`; `UddfImportService.import(xml: string): UddfImportReport`. Order §4.4; classifier → log skipped `uddf.logNotSupported`; validation via `PlanValidation` (§7); metric zeroes `workPressure`; switches to complex when needed; `Preferences.addLoaded`, `PreferencesStore.save`, select first imported dive.

- [x] Steps: specs — round trip (simple, trimix multi-gas, 2 repetitive dives) deep-equal via `toDiveFrom`; log fixture skipped; mixed file partial import; complex mode on; corrupt applicationdata falls back with warning. Implement, test, lint, commit.

### Task 11: File transfer service

- [x] Status

**Files:** Create `shared/uddf/file-transfer.service.ts` + spec; register.

**Interfaces — Produces:** `FileTransferService.download(content: string, fileName: string, mime: string): Promise<void>` (share path when `navigator.canShare({files})` and standalone, else anchor), `readText(file: File): Promise<string>` (rejects over 20 MB with `uddf.fileTooLarge`).

- [x] Steps: specs with stubbed `navigator`/`matchMedia`. Implement, test, lint, commit.

### Task 12: Menu items, report toast, i18n

- [x] Status

**Files:** Modify `mainmenu.component.html/.ts` (+spec), `assets/i18n/*.json`.

- [x] Steps: component spec — items present, export-all hidden with one dive, import input calls service; add keys to all locales; implement thin handlers; test, lint, commit.

### Task 13: E2E happy path

- [x] Status

**Files:** Create `e2e/uddfImport.spec.ts`.

- [x] Steps: `/` → Dive menu → Import (setInputFiles with one-plan fixture) → 2 dives → `/diff` shows chart + table. Run `npm run e2e`, commit.

### Task 14: XSD check of `applicationdata` (D7, AS4)

- [ ] Status

- [ ] Steps: validate an exported file against the UDDF 3.2.1 XSD (xmllint, local only). If foreign content is rejected, switch writer to `<dg:dive xmlns:dg="https://dugong.online/uddf/1">` (reader already accepts both). Commit result note in spec.
