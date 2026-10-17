# Certification Limits Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
> **Project override (CLAUDE.md):** implement ONE task per request, run its verification (tests + lint), tick its
> `- [ ] Status` checkbox, then STOP for Marshall's review. Do not continue to the next task without explicit go-ahead.

**Goal:** Let divers select their certifications (PADI, SSI, SDI/TDI, GUE) in settings, warn in dive issues when a
calculated plan exceeds them, and hide UI features (helium, out-of-cert standard gases) beyond them.

**Architecture:** Pure catalog + checker + facts extraction + capabilities live in a new
`scuba-physics/src/lib/certifications/` folder. The diveInfo worker extracts cert-independent `DiveFacts` from the
calculated profile; the main thread (`PlannerService.finishDiveInfo`) checks them against the selected certs and
stores the result on `DiveResults`. An injectable `CertificationsService` drives settings-card helpers and UI hiding.

**Tech Stack:** Angular 21 standalone components, TypeScript, Karma/Jasmine, ngx-translate, mdb-angular-ui-kit.

**Spec:** [`docs/superpowers/specs/2026-10-02-certification-limits-design.md`](../specs/2026-10-02-certification-limits-design.md)
(approved 2026-10-13) and its research companion
[`2026-10-02-certification-catalog-research.md`](../specs/2026-10-02-certification-catalog-research.md).

## Global Constraints

- Branch `feat/67-certification-limits`, rebased onto `upstream/master` (0.10.0) in Task 0. All paths below are the
  upstream layout.
- Toolchain: every npm command runs as `volta run --node 26.9.0 --bundled-npm npm …`; install with
  `volta run --node 26.9.0 --bundled-npm npm ci --legacy-peer-deps`. Abbreviated below as `$NPM` (e.g.
  `$NPM run lint`). Never `npx` (org rule) — use `$NPM exec -- ng …`.
- Single lib spec: `$NPM exec -- ng test --project scuba-physics --browsers=ChromeHeadless --no-watch --include='<glob>'`.
- Single planner spec: `$NPM run build-lib && $NPM exec -- ng test --project planner --browsers=ChromeHeadless --no-watch --include='<glob>'`
  (`tsconfig.json` maps `scuba-physics` to `dist/`, so **rebuild the lib before any planner test** after a lib change).
- Full suites per task: `$NPM run test-lib-ci` (lib tasks) / `$NPM run build-lib && $NPM run test-ci` (planner tasks).
- Lint: `$NPM run lint`. Baseline on upstream master = **161 problems (scuba-physics) + 26 (planner)**. No new
  problems allowed: the counts must not increase; new files must have zero problems.
- TDD for every task (superpowers:test-driven-development): failing test first, then minimal code, then refactor.
  scuba-physics → unit tests; planner → component/service tests. No E2E (no new page — spec §11).
- Commits: Conventional Commits with `#67` before the summary, e.g. `feat(scuba-physics): #67 certification catalog`.
- i18n (spec D16): all new user-facing text = ngx-translate keys used via `| translate` in templates. Add each key to
  `projects/planner/src/assets/i18n/en.json` **and** the same key with the same English text to `cs.json`, `de.json`,
  `es.json`, `fr.json`, `ru.json`, `zh.json`. Specs assert keys (the test translate loader returns keys).
  Cert names and agency names are catalog data, not UI copy.
- No ppO2 fields/checks (D17). No deco-gas counts, add-tank button never hidden (D18).
- Limits are advisory: never block calculation, never mutate the plan. No certs selected ⇒ today's behaviour.
- Thin components (CLAUDE.md): computation goes to `scuba-physics` or a `shared/` service; components only format,
  wire forms and delegate.
- Validation pattern: no new numeric inputs are introduced, so no new range validation; existing inputs keep
  `[class.is-invalid]` + sibling message unchanged.
- Layout: new settings card uses the existing card grid `col col-12 col-sm-7 col-lg-5 col-xl-4 col-xxl-3 mt-3`
  (full width on mobile). Tank grid changes keep the existing `d-md-none` (mobile accordion) / `d-none d-md-block`
  (desktop) split. No custom media queries.
- Register new injectables in `app.config.ts` `SERVICES` (not `STANDALONE`).

## Review Focus

1. **Air is fO2 0.209, not 0.21.** `StandardGases.air` uses `GasMixtures.o2InAir` (0.209). A plan on air with
   `minO2 = 0.21` (TDI Advanced Nitrox, GUE Rec 3, PADI Tec 40, SSI ER Trimix) must not warn. Gas fraction comparisons
   use a 0.005 tolerance (`GasRules.tolerance`) — test in Task 2.
2. **Imperial depths.** 100 ft = 30.48 m must not exceed a 30 m cert, 130 ft = 39.62 m must not exceed 40 m. Depth is
   compared after rounding to whole metres (`Precision.round(maxDepth) > limit`) — test in Task 2.
3. **Stored unknown cert id** (renamed/removed entry in an old localStorage blob) is dropped silently on load and never
   crashes the checker — test in Task 7.
4. **Hiding never hides a value in use.** He column stays visible when any tank already has He even with the hide
   switch on and no helium cert — test in Task 11.
5. **Settings change without recalculation glitches.** Unselecting all certs after a warning was shown removes the
   warning after `Use` (recalculation via `sendSetSimple`) — test in Task 10.

---

## File Structure

scuba-physics (`projects/scuba-physics/src/lib/certifications/`, all exported from `src/public-api.ts`):

| File | Responsibility |
|---|---|
| `Certification.ts` | `Agency`, `CertificationLimits`, `CertificationSources`, `Certification`, `GasFraction` types |
| `CertificationCatalog.ts` | The 34 catalog entries (spec §3.1) + lookup (`all`, `byId`, `byIds`, `byAgency`, `agencies`, `agencyName`) |
| `GasRules.ts` | `GasRules.firstViolation`/`allowed`/`mostPermissive` — per-gas limit tests shared by checker and capabilities |
| `CertificationLimitsChecker.ts` | `DiveFacts`, `ViolationKind`, `CertificationViolation`, `CertificationCheckResult`, `CertificationLimitsChecker.check` |
| `DiveFactsFactory.ts` | Extracts `DiveFacts` from a calculated profile (spec §5.1, §5.2) |
| `EffectiveCapabilities.ts` | `Capabilities` + per-field most-permissive union for UI hiding (spec §7) |

planner (`projects/planner/src/app/`):

| File | Change |
|---|---|
| `shared/serialization.model.ts` | `DiveFactsDto` on `DiveInfoResultDto`; optional cert fields on `AppOptionsDto` |
| `workers/planning.tasks.ts` | `diveInfo` returns `diveFacts` |
| `shared/diveresults.ts` | Stores `diveFacts` + `certificationCheck`; warning badge includes violations |
| `shared/models.ts` | `AppSettings.certifications`, `hideBeyondCertifications` |
| `shared/ApplicationSettings.ts` | Accessors + `loadFrom` back-compat |
| `shared/preferences.ts`, `shared/PlanUrlSerialization.ts` | Write/fill the new settings |
| `shared/certificationLimits.service.ts` (new) | Plain class: selected ids → catalog certs → checker |
| `shared/planner.service.ts` | Calls the check in `finishDiveInfo` |
| `shared/certifications.service.ts` (new, injectable) | Capabilities, selection toggle, `showHelium`, `standardGases` |
| `plan/dive-issues/*` | Certification warning block |
| `app-settings/*` | Certifications card |
| `controls/oxygen-dropdown/*`, `controls/oxygen/*` | Optional `gasNames` input |
| `plan/tanks-complex/*`, `plan/tanks-simple/*` | Hide He column, filter standard gases |
| `assets/i18n/*.json` (7 files) | New keys |
| `doc/settings.md`, `doc/diveinfo.md` (repo root `doc/`) | Help text |

---

### Task 0: Rebase onto upstream/master

- [x] Status

**Files:** none edited (history only). The branch currently has one commit `fbe8f400 docs: #67 draft certification
limits design and catalog research` plus the uncommitted spec/plan edits.

- [ ] **Step 1: Commit the approved spec + plan** (only after Marshall approves this plan)

```bash
git add docs/superpowers/specs/2026-10-02-certification-limits-design.md \
        docs/superpowers/specs/2026-10-02-certification-catalog-research.md \
        docs/superpowers/plans/2026-10-13-certification-limits.md
git commit -m "docs: #67 approve certification limits design and add implementation plan"
```

- [ ] **Step 2: Rebase**

```bash
git fetch upstream
git rebase upstream/master
```

Expected: no conflicts (the branch touches only `docs/superpowers/`). Upstream `.gitattributes` renormalised line
endings; if git reports CRLF/LF noise in `docs/`, run `git add --renormalize docs && git rebase --continue`.

- [ ] **Step 3: Install and verify the baseline**

```bash
volta run --node 26.9.0 --bundled-npm npm ci --legacy-peer-deps
$NPM run test-lib-ci
$NPM run build-lib && $NPM run test-ci
$NPM run lint
```

Expected: all tests pass; lint reports 161 (scuba-physics) + 26 (planner) problems. Record the exact numbers in the
task review note — they are the "no new problems" baseline for all later tasks.

- [ ] **Step 4: Confirm upstream facts the plan relies on**

```bash
grep -n "fallbackLang" projects/planner/src/app/app.config.ts
grep -n "hasWarningEvent" projects/planner/src/app/shared/diveresults.ts
grep -n "isDecoDive" projects/scuba-physics/src/lib/algorithm/CalculatedProfile.ts
```

Expected: each prints a match. No commit (rebase only; spec+plan commit is Step 1).

---

### Task 1: Certification model and catalog (scuba-physics)

- [x] Status

**Files:**
- Create: `projects/scuba-physics/src/lib/certifications/Certification.ts`
- Create: `projects/scuba-physics/src/lib/certifications/CertificationCatalog.ts`
- Test: `projects/scuba-physics/src/lib/certifications/CertificationCatalog.spec.ts`
- Modify: `projects/scuba-physics/src/public-api.ts` (append exports)

**Interfaces:**
- Produces: `Agency`, `CertificationLimits`, `CertificationSources`, `Certification`, `GasFraction`;
  `CertificationCatalog.all: Certification[]`, `byId(id): Certification | undefined`,
  `byIds(ids: string[]): Certification[]` (catalog order, unknown ids dropped), `byAgency(agency): Certification[]`
  (level order), `agencies(): Agency[]` (`padi, ssi, tdiSdi, gue`), `agencyName(agency): string`.
  Deco times are **seconds**, depths metres, gases fractions.

- [ ] **Step 1: Write the failing test**

`CertificationCatalog.spec.ts`:

```ts
import { Agency, Certification, CertificationLimits } from './Certification';
import { CertificationCatalog } from './CertificationCatalog';
import { Time } from '../physics/Time';

type Row = [id: string, maxDepth?: number, decoAllowed?: boolean, maxDecoTimeMin?: number,
    backGasOnlyMin?: number, minO2?: number, maxO2?: number, heliumAllowed?: boolean, maxHe?: number];

// Spec §3.1 — update this table and the spec together.
const expected: Row[] = [
    ['padi.ow', 18, false],
    ['padi.aow', 30, false],
    ['padi.deep', 40, false, undefined, undefined, undefined, 0.21, false],
    ['padi.ean', undefined, undefined, undefined, undefined, undefined, 0.40, false],
    ['padi.tec40', 40, true, 15, 10, 0.21, 0.50, undefined, 0.35],
    ['padi.tec45', 45, true],
    ['padi.tec50', 50, true, undefined, undefined, undefined, 1, undefined, 0.40],
    ['padi.trimix65', 65, true, undefined, undefined, 0.18, 1, true],
    ['padi.trimix', 90, true, undefined, undefined, undefined, undefined, true],
    ['ssi.ow', 18, false, undefined, undefined, undefined, 0.21, false],
    ['ssi.aow', 30, false, undefined, undefined, undefined, 0.21, false],
    ['ssi.deep', 40, false, undefined, undefined, undefined, undefined, false],
    ['ssi.ean', undefined, undefined, undefined, undefined, undefined, 0.32, false],
    ['ssi.ean40', undefined, undefined, undefined, undefined, undefined, 0.40, false],
    ['ssi.deco', 40, true, 15, undefined, undefined, 0.40, false],
    ['ssi.ern', 40, true, 15, undefined, undefined, 1, false],
    ['ssi.er', 45, true, 25, undefined, undefined, 1, false],
    ['ssi.ertx', 45, true, 25, undefined, 0.21, 1, true],
    ['ssi.ter', 50, true, undefined, undefined, undefined, 1, false],
    ['ssi.tertx', 60, true, undefined, undefined, 0.18, 1, true],
    ['ssi.hypoxic', 100, true, undefined, undefined, undefined, 1, true],
    ['sdi.ow', 18, false, undefined, undefined, undefined, 0.21, false],
    ['sdi.adv', 30, false],
    ['sdi.deep', 40, false],
    ['tdi.ean', undefined, undefined, undefined, undefined, 0.22, 0.40, false],
    ['tdi.advean', 40, false, undefined, undefined, 0.21, 1, false],
    ['tdi.deco', 45, true, undefined, undefined, undefined, undefined, false],
    ['tdi.er', 55, true, undefined, undefined, undefined, 1, false],
    ['tdi.trimix', 60, true, undefined, undefined, 0.18, 1, true],
    ['tdi.advtrimix', 100, true, undefined, undefined, undefined, 1, true],
    ['gue.rec1', 21, false, undefined, undefined, undefined, undefined, false],
    ['gue.rec2', 30, false, undefined, undefined, undefined, 0.32, undefined, 0.30],
    ['gue.rec3', 40, true, 15, undefined, 0.21, undefined, undefined, 0.35],
    ['gue.tech1', 51, true, 30, undefined, undefined, 1, true],
    ['gue.tech2', 75, true, 90, undefined, undefined, undefined, true],
];

const toLimits = (r: Row): CertificationLimits => {
    const all: CertificationLimits = {
        maxDepth: r[1], decoAllowed: r[2],
        maxDecoTime: r[3] === undefined ? undefined : Time.oneMinute * r[3],
        maxDecoTimeBackGasOnly: r[4] === undefined ? undefined : Time.oneMinute * r[4],
        minO2: r[5], maxO2: r[6], heliumAllowed: r[7], maxHe: r[8]
    };
    // drop undefined keys, so toEqual compares only defined limits
    return Object.fromEntries(Object.entries(all).filter(([, v]) => v !== undefined)) as CertificationLimits;
};

describe('CertificationCatalog', () => {
    const all = CertificationCatalog.all;

    it('contains exactly the spec §3.1 certifications in order', () => {
        expect(all.map(c => c.id)).toEqual(expected.map(r => r[0]));
    });

    expected.forEach(row => {
        it(`${row[0]} has the spec §3.1 limits`, () => {
            const cert = CertificationCatalog.byId(row[0]) as Certification;
            expect(cert.limits).toEqual(toLimits(row));
        });
    });

    it('ids are unique', () => {
        expect(new Set(all.map(c => c.id)).size).toBe(all.length);
    });

    it('every cert has a name and edition', () => {
        all.forEach(c => {
            expect(c.name.length).withContext(c.id).toBeGreaterThan(0);
            expect(c.edition.length).withContext(c.id).toBeGreaterThan(0);
        });
    });

    it('every defined limit has a source url and no source exists without a limit (D3)', () => {
        all.forEach(c => {
            const limitKeys = Object.keys(c.limits).sort();
            const sourceKeys = Object.keys(c.sources).sort();
            expect(sourceKeys).withContext(c.id).toEqual(limitKeys);
            Object.values(c.sources).forEach(url => expect(url).withContext(c.id).toMatch(/^https:\/\//));
        });
    });

    it('exactly the nitrox certs are gas-only and define gas limits only (D5)', () => {
        const gasOnly = all.filter(c => c.gasOnly).map(c => c.id);
        expect(gasOnly).toEqual(['padi.ean', 'ssi.ean', 'ssi.ean40', 'tdi.ean']);
        const gasKeys = ['maxO2', 'minO2', 'heliumAllowed', 'maxHe'];
        all.filter(c => c.gasOnly).forEach(c =>
            Object.keys(c.limits).forEach(k => expect(gasKeys).withContext(c.id).toContain(k)));
    });

    it('spot checks D3/D4', () => {
        expect(CertificationCatalog.byId('padi.aow')?.limits.maxDepth).toBe(30);
        expect(CertificationCatalog.byId('padi.tec45')?.limits.maxO2).toBeUndefined();
        expect(CertificationCatalog.byId('padi.ow')?.limits.maxO2).toBeUndefined();
        expect(CertificationCatalog.byId('tdi.deco')?.limits.maxO2).toBeUndefined();
        expect(CertificationCatalog.byId('padi.trimix65')?.limits.maxDecoTime).toBeUndefined();
    });

    it('byAgency returns the agency certs ordered by level', () => {
        const padi = CertificationCatalog.byAgency(Agency.padi);
        expect(padi.map(c => c.id)).toEqual(
            ['padi.ow', 'padi.aow', 'padi.deep', 'padi.ean', 'padi.tec40', 'padi.tec45', 'padi.tec50',
                'padi.trimix65', 'padi.trimix']);
        const levels = padi.map(c => c.level);
        expect(levels).toEqual([...levels].sort((a, b) => a - b));
    });

    it('SDI and TDI share one agency group', () => {
        const ids = CertificationCatalog.byAgency(Agency.tdiSdi).map(c => c.id);
        expect(ids[0]).toBe('sdi.ow');
        expect(ids).toContain('tdi.advtrimix');
    });

    it('byIds keeps catalog order and drops unknown ids', () => {
        const found = CertificationCatalog.byIds(['tdi.deco', 'unknown.cert', 'padi.ow']);
        expect(found.map(c => c.id)).toEqual(['padi.ow', 'tdi.deco']);
    });

    it('byId returns undefined for unknown id', () => {
        expect(CertificationCatalog.byId('nope')).toBeUndefined();
    });

    it('agency display names', () => {
        expect(CertificationCatalog.agencies()).toEqual([Agency.padi, Agency.ssi, Agency.tdiSdi, Agency.gue]);
        expect(CertificationCatalog.agencyName(Agency.tdiSdi)).toBe('SDI/TDI');
    });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `$NPM exec -- ng test --project scuba-physics --browsers=ChromeHeadless --no-watch --include='**/certifications/**/*.spec.ts'`
Expected: compilation FAIL — `Cannot find module './Certification'`.

- [ ] **Step 3: Write the model**

`Certification.ts`:

```ts
export enum Agency {
    padi = 'padi',
    ssi = 'ssi',
    tdiSdi = 'tdi',
    gue = 'gue'
}

/** Composition of a breathing gas as fractions 0-1. */
export interface GasFraction {
    fO2: number;
    fHe: number;
}

/**
 * All values metric, deco times in seconds, gases as fractions.
 * undefined = not limited by the agency, or no verified value exists (spec D3).
 * No ppO2 (D17) and no deco gas count (D18) fields.
 */
export interface CertificationLimits {
    /** m, certified/recommended depth (D4) */
    maxDepth?: number;
    /** false = no-stop diving only */
    decoAllowed?: boolean;
    /** s of mandatory stop time, excluding safety stop */
    maxDecoTime?: number;
    /** s, stricter limit when no deco gas is used */
    maxDecoTimeBackGasOnly?: number;
    maxO2?: number;
    /** lowest fO2 allowed (hypoxic limit) */
    minO2?: number;
    /** false = no helium. Independent of decoAllowed */
    heliumAllowed?: boolean;
    maxHe?: number;
}

/** One source URL per defined limit (D3). Keys exactly match the defined keys of limits. */
export type CertificationSources = { [K in keyof CertificationLimits]?: string };

export interface Certification {
    /** persisted, never rename */
    id: string;
    agency: Agency;
    /** display name as the agency spells it (brand name, not translated) */
    name: string;
    /** ordering inside the agency ladder */
    level: number;
    /** standards edition the values come from */
    edition: string;
    /** grants gas permissions only, never covers a dive (D5) */
    gasOnly?: boolean;
    limits: CertificationLimits;
    /** maintainers only, not shown in UI */
    sources: CertificationSources;
}
```

- [ ] **Step 4: Write the catalog**

Source URLs are copied verbatim from the research doc; the constant names match its source labels
(`[OW]`, `[T2]`, PADI numbers…). Each entry uses the row's verifying source for every limit.

`CertificationCatalog.ts`:

```ts
import { Time } from '../physics/Time';
import { Agency, Certification, CertificationLimits, CertificationSources } from './Certification';

const padi1 = 'https://blog.padi.com/how-deep-can-open-water-vs-advanced-divers-go/';
const padi2 = 'https://blog.padi.com/whats-the-difference-between-the-padi-deep-diver-and-advanced-open-water-diver-courses/';
const padi3 = 'https://en.wikipedia.org/wiki/Nitrox';
const padi5 = 'https://blog.padi.com/tec-40-who-what-where-when-why/';
const padi7 = 'https://indepthmag.com/exploring-padis-new-tecrec-update-the-way-more-of-the-world-will-learn-to-tec/';
const padi8 = 'https://www.padi.com/education/technical-diving';
const padi11 = 'https://www.diverightinscuba.com/tec-50.html';
const padi12 = 'https://store.padi.com/en-us/ns/courses/tec-trimix-65/p/tec-trimix-65/';
const padi13 = 'https://www.rebreatherpro-training.com/padi-tec-65-ptf219';
const padi15 = 'https://store.padi.com/en-us/ns/courses/tec-trimix/p/tec-trimix/';
const ssiOw = 'https://www.divessi.com/en/get-certified/scuba-diving/open-water-diver';
const ssiAow = 'https://www.divessi.com/en/advanced-training/scuba-diving/advanced-open-water-diver';
const ssiDd = 'https://www.divessi.com/en/advanced-training/scuba-diving/deep-diving';
const ssiEan40 = 'https://www.divessi.com/en/advanced-training/scuba-diving/enriched-air-nitrox-40';
const ssiS18 = 'https://kmstc.org/wp-content/uploads/2018/09/STANDARDS_English-Imperial_IM.pdf';
const ssiDeco = 'https://training.divessi.com/course/scuba-training-standards-and-procedures-20241/continuing-education-programs/dedicated-equipment-specialties/decompression-diving';
const ssiErn = 'https://training.divessi.com/course/xr-training-standards-and-procedures-20241/xr-programs/open-circuit-programs/extended-range-nitrox-diving';
const ssiEr = 'https://training.divessi.com/course/xr-training-standards-and-procedures-20241/xr-programs/open-circuit-programs/extended-range';
const ssiTer = 'https://training.divessi.com/course/xr-training-standards-and-procedures-20241/xr-programs/open-circuit-programs/technical-extended-range';
const ssiHt = 'https://training.divessi.com/course/xr-training-standards-and-procedures-20241/xr-programs/open-circuit-programs/hypoxic-trimix';
const ssiBg = 'https://training.divessi.com/course/xr-training-standards-and-procedures-20241/xr-general-training-standards/equipment-definitions/breathing-gas-xr-programs';
const sdiS2 = 'https://www.tdisdi.com/wp-content/uploads/files/sandp/currentYear/SDI/complete_sections/Part%202-SDI%20Diver%20Standards.pdf';
const sdiS3 = 'https://www.tdisdi.com/wp-content/uploads/files/sandp/currentYear/SDI/complete_sections/Part%203-SDI%20Specialty%20Standards.pdf';
const tdiT2 = 'https://www.tdisdi.com/wp-content/uploads/files/sandp/currentYear/TDI/complete_sections/Part%202-TDI%20Diver%20Standards.pdf';
const gueS10 = 'https://www.gue.com/files/Standards_and_Procedures/GUE-Standards-v10.2.pdf';

const minutes = (count: number): number => Time.oneMinute * count;

/** Same source for every defined limit */
const allFrom = (url: string, limits: CertificationLimits): CertificationSources =>
    Object.fromEntries(Object.keys(limits).map(k => [k, url])) as CertificationSources;

const cert = (id: string, agency: Agency, name: string, level: number, edition: string,
    limits: CertificationLimits, sources: CertificationSources, gasOnly = false): Certification => {
    const result: Certification = { id, agency, name, level, edition, limits, sources };
    if (gasOnly) {
        result.gasOnly = true;
    }
    return result;
};

const padiRec = 'PADI 2026';
const padiTec = 'PADI TecRec 2023';
const ssi = 'SSI EMS 2024';
const sdi = 'SDI v0626';
const tdi = 'TDI v0126';
const gue = 'GUE v10.2';

const tec40: CertificationLimits = {
    maxDepth: 40, decoAllowed: true, maxDecoTime: minutes(15), maxDecoTimeBackGasOnly: minutes(10),
    minO2: 0.21, maxO2: 0.5, maxHe: 0.35
};
const tec50: CertificationLimits = { maxDepth: 50, decoAllowed: true, maxO2: 1, maxHe: 0.4 };
const trimix65: CertificationLimits = { maxDepth: 65, decoAllowed: true, minO2: 0.18, maxO2: 1, heliumAllowed: true };

const entries: Certification[] = [
    // PADI
    cert('padi.ow', Agency.padi, 'Open Water', 1, padiRec,
        { maxDepth: 18, decoAllowed: false }, { maxDepth: padi1, decoAllowed: padi1 }),
    cert('padi.aow', Agency.padi, 'Advanced Open Water', 2, padiRec,
        { maxDepth: 30, decoAllowed: false }, { maxDepth: padi1, decoAllowed: padi1 }),
    cert('padi.deep', Agency.padi, 'Deep', 3, padiRec,
        { maxDepth: 40, decoAllowed: false, maxO2: 0.21, heliumAllowed: false },
        { maxDepth: padi1, decoAllowed: padi1, maxO2: padi2, heliumAllowed: padi2 }),
    cert('padi.ean', Agency.padi, 'Enriched Air', 4, padiRec,
        { maxO2: 0.4, heliumAllowed: false }, { maxO2: padi3, heliumAllowed: padi3 }, true),
    cert('padi.tec40', Agency.padi, 'Tec 40', 5, padiTec, tec40, {
        maxDepth: padi5, decoAllowed: padi5, maxDecoTime: padi7, maxDecoTimeBackGasOnly: padi5,
        minO2: padi7, maxO2: padi5, maxHe: padi7
    }),
    cert('padi.tec45', Agency.padi, 'Tec 45', 6, padiTec,
        { maxDepth: 45, decoAllowed: true }, { maxDepth: padi8, decoAllowed: padi8 }),
    cert('padi.tec50', Agency.padi, 'Tec 50', 7, padiTec, tec50,
        { maxDepth: padi8, decoAllowed: padi8, maxO2: padi11, maxHe: padi7 }),
    cert('padi.trimix65', Agency.padi, 'Tec Trimix 65', 8, padiTec, trimix65,
        { maxDepth: padi12, decoAllowed: padi12, minO2: padi12, maxO2: padi13, heliumAllowed: padi12 }),
    cert('padi.trimix', Agency.padi, 'Tec Trimix', 9, padiTec,
        { maxDepth: 90, decoAllowed: true, heliumAllowed: true },
        { maxDepth: padi15, decoAllowed: padi15, heliumAllowed: padi15 }),
    // SSI
    ...ssiEntries(),
    // SDI / TDI
    ...tdiEntries(),
    // GUE
    ...gueEntries()
];

function ssiEntries(): Certification[] {
    const ow: CertificationLimits = { maxDepth: 18, decoAllowed: false, maxO2: 0.21, heliumAllowed: false };
    const aow: CertificationLimits = { maxDepth: 30, decoAllowed: false, maxO2: 0.21, heliumAllowed: false };
    const deep: CertificationLimits = { maxDepth: 40, decoAllowed: false, heliumAllowed: false };
    const ean: CertificationLimits = { maxO2: 0.32, heliumAllowed: false };
    const ean40: CertificationLimits = { maxO2: 0.4, heliumAllowed: false };
    const deco: CertificationLimits = { maxDepth: 40, decoAllowed: true, maxDecoTime: minutes(15), maxO2: 0.4, heliumAllowed: false };
    const ern: CertificationLimits = { maxDepth: 40, decoAllowed: true, maxDecoTime: minutes(15), maxO2: 1, heliumAllowed: false };
    const er: CertificationLimits = { maxDepth: 45, decoAllowed: true, maxDecoTime: minutes(25), maxO2: 1, heliumAllowed: false };
    const ertx: CertificationLimits = {
        maxDepth: 45, decoAllowed: true, maxDecoTime: minutes(25), minO2: 0.21, maxO2: 1, heliumAllowed: true
    };
    const ter: CertificationLimits = { maxDepth: 50, decoAllowed: true, maxO2: 1, heliumAllowed: false };
    const tertx: CertificationLimits = { maxDepth: 60, decoAllowed: true, minO2: 0.18, maxO2: 1, heliumAllowed: true };
    const hypoxic: CertificationLimits = { maxDepth: 100, decoAllowed: true, maxO2: 1, heliumAllowed: true };
    return [
        cert('ssi.ow', Agency.ssi, 'Open Water', 1, ssi, ow, allFrom(ssiOw, ow)),
        cert('ssi.aow', Agency.ssi, 'Advanced Open Water', 2, ssi, aow, allFrom(ssiAow, aow)),
        cert('ssi.deep', Agency.ssi, 'Deep Diving', 3, ssi, deep, allFrom(ssiDd, deep)),
        cert('ssi.ean', Agency.ssi, 'Enriched Air Nitrox', 4, ssi, ean, allFrom(ssiS18, ean), true),
        cert('ssi.ean40', Agency.ssi, 'Nitrox 40', 5, ssi, ean40, allFrom(ssiEan40, ean40), true),
        cert('ssi.deco', Agency.ssi, 'Decompression Diving', 6, ssi, deco, allFrom(ssiDeco, deco)),
        cert('ssi.ern', Agency.ssi, 'Extended Range Nitrox', 7, ssi, ern, allFrom(ssiErn, ern)),
        cert('ssi.er', Agency.ssi, 'Extended Range', 8, ssi, er, allFrom(ssiEr, er)),
        cert('ssi.ertx', Agency.ssi, 'Extended Range Trimix', 9, ssi, ertx,
            { ...allFrom(ssiEr, ertx), minO2: ssiBg }),
        cert('ssi.ter', Agency.ssi, 'Technical Extended Range', 10, ssi, ter, allFrom(ssiTer, ter)),
        cert('ssi.tertx', Agency.ssi, 'TER Trimix', 11, ssi, tertx, allFrom(ssiTer, tertx)),
        cert('ssi.hypoxic', Agency.ssi, 'Hypoxic Trimix', 12, ssi, hypoxic, allFrom(ssiHt, hypoxic))
    ];
}

function tdiEntries(): Certification[] {
    const sdiOw: CertificationLimits = { maxDepth: 18, decoAllowed: false, maxO2: 0.21, heliumAllowed: false };
    const sdiAdv: CertificationLimits = { maxDepth: 30, decoAllowed: false };
    const sdiDeep: CertificationLimits = { maxDepth: 40, decoAllowed: false };
    const ean: CertificationLimits = { minO2: 0.22, maxO2: 0.4, heliumAllowed: false };
    const advEan: CertificationLimits = { maxDepth: 40, decoAllowed: false, minO2: 0.21, maxO2: 1, heliumAllowed: false };
    const deco: CertificationLimits = { maxDepth: 45, decoAllowed: true, heliumAllowed: false };
    const er: CertificationLimits = { maxDepth: 55, decoAllowed: true, maxO2: 1, heliumAllowed: false };
    const trimix: CertificationLimits = { maxDepth: 60, decoAllowed: true, minO2: 0.18, maxO2: 1, heliumAllowed: true };
    const advTrimix: CertificationLimits = { maxDepth: 100, decoAllowed: true, maxO2: 1, heliumAllowed: true };
    return [
        cert('sdi.ow', Agency.tdiSdi, 'SDI Open Water', 1, sdi, sdiOw, allFrom(sdiS2, sdiOw)),
        cert('sdi.adv', Agency.tdiSdi, 'SDI Advanced Adventure', 2, sdi, sdiAdv, allFrom(sdiS3, sdiAdv)),
        cert('sdi.deep', Agency.tdiSdi, 'SDI Deep', 3, sdi, sdiDeep, allFrom(sdiS3, sdiDeep)),
        cert('tdi.ean', Agency.tdiSdi, 'TDI Nitrox', 4, tdi, ean, allFrom(tdiT2, ean), true),
        cert('tdi.advean', Agency.tdiSdi, 'TDI Advanced Nitrox', 5, tdi, advEan, allFrom(tdiT2, advEan)),
        cert('tdi.deco', Agency.tdiSdi, 'TDI Decompression Procedures', 6, tdi, deco, allFrom(tdiT2, deco)),
        cert('tdi.er', Agency.tdiSdi, 'TDI Extended Range', 7, tdi, er, allFrom(tdiT2, er)),
        cert('tdi.trimix', Agency.tdiSdi, 'TDI Trimix', 8, tdi, trimix, allFrom(tdiT2, trimix)),
        cert('tdi.advtrimix', Agency.tdiSdi, 'TDI Advanced Trimix', 9, tdi, advTrimix, allFrom(tdiT2, advTrimix))
    ];
}

function gueEntries(): Certification[] {
    const rec1: CertificationLimits = { maxDepth: 21, decoAllowed: false, heliumAllowed: false };
    const rec2: CertificationLimits = { maxDepth: 30, decoAllowed: false, maxO2: 0.32, maxHe: 0.3 };
    const rec3: CertificationLimits = { maxDepth: 40, decoAllowed: true, maxDecoTime: minutes(15), minO2: 0.21, maxHe: 0.35 };
    const tech1: CertificationLimits = { maxDepth: 51, decoAllowed: true, maxDecoTime: minutes(30), maxO2: 1, heliumAllowed: true };
    const tech2: CertificationLimits = { maxDepth: 75, decoAllowed: true, maxDecoTime: minutes(90), heliumAllowed: true };
    return [
        cert('gue.rec1', Agency.gue, 'Open Water (Rec 1)', 1, gue, rec1, allFrom(gueS10, rec1)),
        cert('gue.rec2', Agency.gue, 'Advanced Open Water (Rec 2)', 2, gue, rec2, allFrom(gueS10, rec2)),
        cert('gue.rec3', Agency.gue, 'Master Diver (Rec 3)', 3, gue, rec3, allFrom(gueS10, rec3)),
        cert('gue.tech1', Agency.gue, 'Tech 1', 4, gue, tech1, allFrom(gueS10, tech1)),
        cert('gue.tech2', Agency.gue, 'Tech 2', 5, gue, tech2, allFrom(gueS10, tech2))
    ];
}

const agencyNames = new Map<Agency, string>([
    [Agency.padi, 'PADI'],
    [Agency.ssi, 'SSI'],
    [Agency.tdiSdi, 'SDI/TDI'],
    [Agency.gue, 'GUE']
]);

export class CertificationCatalog {
    public static readonly all: Certification[] = entries;

    public static byId(id: string): Certification | undefined {
        return CertificationCatalog.all.find(c => c.id === id);
    }

    /** Catalog order, unknown ids dropped. */
    public static byIds(ids: string[]): Certification[] {
        return CertificationCatalog.all.filter(c => ids.includes(c.id));
    }

    public static byAgency(agency: Agency): Certification[] {
        return CertificationCatalog.all
            .filter(c => c.agency === agency)
            .sort((a, b) => a.level - b.level);
    }

    public static agencies(): Agency[] {
        return Array.from(agencyNames.keys());
    }

    public static agencyName(agency: Agency): string {
        return agencyNames.get(agency) ?? agency;
    }
}
```

Note: the `function` declarations are hoisted, so `entries` can call them; if the `no-use-before-define` lint rule
complains, move the three functions above `entries`.

- [ ] **Step 5: Export from public API** — append to `projects/scuba-physics/src/public-api.ts`:

```ts
export * from './lib/certifications/Certification';
export * from './lib/certifications/CertificationCatalog';
```

- [ ] **Step 6: Run tests to verify they pass**

Run the Step 2 command. Expected: PASS (all catalog specs). Then `$NPM run test-lib-ci` and `$NPM run lint`
(no new problems).

- [ ] **Step 7: Commit**

```bash
git add projects/scuba-physics/src/lib/certifications projects/scuba-physics/src/public-api.ts
git commit -m "feat(scuba-physics): #67 certification catalog"
```

---

### Task 2: Gas rules and covering-cert check (scuba-physics)

- [x] Status

Implements spec §4 steps 1–3 for the **OK** path: `coveredBy` is set when one selected dive cert covers the dive.
Violation reporting details (closest cert, decoGas, noDiveCert) come in Task 3; here a non-covered dive only needs
`coveredBy === undefined` and a non-empty `violations`.

**Files:**
- Modify: `projects/scuba-physics/src/lib/certifications/Certification.ts` (add `ViolationKind`, `CertificationViolation`
  — kept here, not in the checker, so `GasRules` and the checker don't import each other)
- Create: `projects/scuba-physics/src/lib/certifications/GasRules.ts`
- Create: `projects/scuba-physics/src/lib/certifications/CertificationLimitsChecker.ts`
- Test: `projects/scuba-physics/src/lib/certifications/GasRules.spec.ts`
- Test: `projects/scuba-physics/src/lib/certifications/CertificationLimitsChecker.spec.ts`
- Test helper: `projects/scuba-physics/src/lib/certifications/CertificationFixtures.spec.ts` (fixture certs, spec §4)
- Modify: `projects/scuba-physics/src/public-api.ts`

**Interfaces:**
- Consumes: `Certification`, `CertificationLimits`, `GasFraction` (Task 1).
- Produces:
  - `GasRules.tolerance = 0.005`; `GasRules.firstViolation(limits: CertificationLimits, gas: GasFraction): ViolationKind | undefined`
    (check order: `helium`, `maxHe`, `maxO2`, `minO2`); `GasRules.allowed(limits, gas): boolean`;
    `GasRules.mostPermissive(limits: CertificationLimits[]): CertificationLimits` (gas fields only).
  - `Certification.ts`: `enum ViolationKind { maxDepth, decoNotAllowed, maxDecoTime, maxO2, minO2, helium, maxHe, decoGas, noDiveCert }`,
    `interface CertificationViolation { kind: ViolationKind; limit?: number; actual?: number; gas?: GasFraction }`
  - `CertificationLimitsChecker.ts`: `interface DiveFacts { maxDepth: number; isDeco: boolean; decoTime: number; bottomGases: GasFraction[]; decoGases: GasFraction[] }`
  - `interface CertificationCheckResult { coveredBy?: Certification; closest?: Certification; violations: CertificationViolation[] }`
  - `CertificationLimitsChecker.check(certs: Certification[], facts: DiveFacts): CertificationCheckResult` — certs
    must be in catalog order (use `CertificationCatalog.byIds`).

- [ ] **Step 1: Write the fixtures** — `CertificationFixtures.spec.ts` (a `.spec.ts` so it is excluded from the
  library build; it contains no `describe`):

```ts
import { Time } from '../physics/Time';
import { Agency, Certification, CertificationLimits, GasFraction } from './Certification';

const fixture = (id: string, agency: Agency, level: number, limits: CertificationLimits, gasOnly = false): Certification => ({
    id, agency, name: id, level, edition: 'fixture', limits, sources: {}, gasOnly
});

/** Spec §4 fixture values. tdiDeco.maxO2 = 0.40 differs from the live catalog on purpose. */
export class Fixtures {
    public static readonly tdiDeco = fixture('tdi.deco', Agency.tdiSdi, 6,
        { maxDepth: 45, decoAllowed: true, maxO2: 0.4, heliumAllowed: false });
    public static readonly tdiAdvEan = fixture('tdi.advean', Agency.tdiSdi, 5,
        { maxDepth: 40, decoAllowed: false, minO2: 0.21, maxO2: 1, heliumAllowed: false });
    public static readonly gueRec2 = fixture('gue.rec2', Agency.gue, 2,
        { maxDepth: 30, decoAllowed: false, maxO2: 0.32, maxHe: 0.3 });
    public static readonly padiTec40 = fixture('padi.tec40', Agency.padi, 5, {
        maxDepth: 40, decoAllowed: true, maxDecoTime: Time.oneMinute * 15,
        maxDecoTimeBackGasOnly: Time.oneMinute * 10, minO2: 0.21, maxO2: 0.5, maxHe: 0.35
    });
    public static readonly padiOw = fixture('padi.ow', Agency.padi, 1, { maxDepth: 18, decoAllowed: false });
    public static readonly ssiAow = fixture('ssi.aow', Agency.ssi, 2,
        { maxDepth: 30, decoAllowed: false, maxO2: 0.21, heliumAllowed: false });
    public static readonly padiEan = fixture('padi.ean', Agency.padi, 4, { maxO2: 0.4, heliumAllowed: false }, true);
    public static readonly ssiEan = fixture('ssi.ean', Agency.ssi, 4, { maxO2: 0.32, heliumAllowed: false }, true);
}

export const air: GasFraction = { fO2: 0.209, fHe: 0 };
export const ean25: GasFraction = { fO2: 0.25, fHe: 0 };
export const ean32: GasFraction = { fO2: 0.32, fHe: 0 };
export const ean36: GasFraction = { fO2: 0.36, fHe: 0 };
export const ean50: GasFraction = { fO2: 0.5, fHe: 0 };
export const oxygen: GasFraction = { fO2: 1, fHe: 0 };
export const trimix2135: GasFraction = { fO2: 0.21, fHe: 0.35 };
export const triox3030: GasFraction = { fO2: 0.3, fHe: 0.3 };

export const minutes = (count: number): number => Time.oneMinute * count;
```

- [ ] **Step 2: Write the failing GasRules test** — `GasRules.spec.ts`:

```ts
import { GasRules } from './GasRules';
import { ViolationKind } from './Certification';
import { air, ean32, ean36, trimix2135, triox3030 } from './CertificationFixtures.spec';

describe('GasRules', () => {
    it('undefined limits allow any gas', () => {
        expect(GasRules.allowed({}, trimix2135)).toBeTrue();
    });

    it('equal to maxO2 is allowed, above is maxO2', () => {
        expect(GasRules.firstViolation({ maxO2: 0.32 }, ean32)).toBeUndefined();
        expect(GasRules.firstViolation({ maxO2: 0.32 }, ean36)).toBe(ViolationKind.maxO2);
    });

    it('air (0.209) passes minO2 0.21 within tolerance', () => {
        expect(GasRules.allowed({ minO2: 0.21 }, air)).toBeTrue();
    });

    it('below minO2 is minO2', () => {
        expect(GasRules.firstViolation({ minO2: 0.21 }, { fO2: 0.18, fHe: 0.45 })).toBe(ViolationKind.minO2);
    });

    it('helium not allowed wins over other kinds', () => {
        expect(GasRules.firstViolation({ heliumAllowed: false, maxO2: 0.2 }, trimix2135)).toBe(ViolationKind.helium);
    });

    it('He equal to maxHe is allowed, above is maxHe', () => {
        expect(GasRules.firstViolation({ maxHe: 0.3 }, triox3030)).toBeUndefined();
        expect(GasRules.firstViolation({ maxHe: 0.3 }, trimix2135)).toBe(ViolationKind.maxHe);
    });

    it('mostPermissive takes the widest gas limits, undefined dominates', () => {
        const result = GasRules.mostPermissive([
            { maxO2: 0.21, heliumAllowed: false, minO2: 0.21 },
            { maxO2: 0.32, heliumAllowed: false, minO2: 0.18 }
        ]);
        expect(result).toEqual({ maxO2: 0.32, minO2: 0.18, heliumAllowed: false });
        expect(GasRules.mostPermissive([{ maxO2: 0.21 }, {}])).toEqual({});
    });
});
```

- [ ] **Step 3: Write the failing checker test** — `CertificationLimitsChecker.spec.ts`:

```ts
import { CertificationLimitsChecker, DiveFacts } from './CertificationLimitsChecker';
import {
    Fixtures, air, ean25, ean32, ean50, oxygen, triox3030, minutes
} from './CertificationFixtures.spec';

const facts = (overrides: Partial<DiveFacts>): DiveFacts => ({
    maxDepth: 20, isDeco: false, decoTime: 0, bottomGases: [air], decoGases: [], ...overrides
});

describe('CertificationLimitsChecker - covering cert', () => {
    it('empty certs returns empty result', () => {
        const result = CertificationLimitsChecker.check([], facts({ maxDepth: 100 }));
        expect(result).toEqual({ violations: [] });
    });

    it('E1: tdi.deco covers, deco gases pooled from tdi.advean', () => {
        const result = CertificationLimitsChecker.check([Fixtures.tdiAdvEan, Fixtures.tdiDeco], facts({
            maxDepth: 42, isDeco: true, decoTime: minutes(25), bottomGases: [ean25], decoGases: [ean50, oxygen]
        }));
        expect(result.coveredBy).toBe(Fixtures.tdiDeco);
        expect(result.violations).toEqual([]);
    });

    it('E5: gue.rec2 covers triox no-stop dive', () => {
        const result = CertificationLimitsChecker.check([Fixtures.gueRec2, Fixtures.tdiDeco], facts({
            maxDepth: 28, bottomGases: [triox3030]
        }));
        expect(result.coveredBy).toBe(Fixtures.gueRec2);
    });

    it('E7: tec40 with deco gas uses 15 min limit', () => {
        const result = CertificationLimitsChecker.check([Fixtures.padiTec40], facts({
            maxDepth: 39, isDeco: true, decoTime: minutes(12), decoGases: [ean50]
        }));
        expect(result.coveredBy).toBe(Fixtures.padiTec40);
    });

    it('E9: bottom gas pooled from gas-only cert', () => {
        const result = CertificationLimitsChecker.check([Fixtures.ssiAow, Fixtures.ssiEan], facts({
            maxDepth: 30, bottomGases: [ean32]
        }));
        expect(result.coveredBy).toBe(Fixtures.ssiAow);
    });

    it('depth equal to limit is covered, rounded imperial 100 ft (30.48 m) too', () => {
        expect(CertificationLimitsChecker.check([Fixtures.ssiAow], facts({ maxDepth: 30 })).coveredBy)
            .toBe(Fixtures.ssiAow);
        expect(CertificationLimitsChecker.check([Fixtures.ssiAow], facts({ maxDepth: 30.48 })).coveredBy)
            .toBe(Fixtures.ssiAow);
    });

    it('deco time equal to limit is covered', () => {
        const result = CertificationLimitsChecker.check([Fixtures.padiTec40], facts({
            maxDepth: 39, isDeco: true, decoTime: minutes(10)
        }));
        expect(result.coveredBy).toBe(Fixtures.padiTec40);
    });

    it('undefined limit never violates', () => {
        const result = CertificationLimitsChecker.check([Fixtures.padiOw], facts({ maxDepth: 18, bottomGases: [ean50] }));
        expect(result.coveredBy).toBe(Fixtures.padiOw);
    });

    it('not covered when depth exceeded', () => {
        const result = CertificationLimitsChecker.check([Fixtures.padiOw], facts({ maxDepth: 19 }));
        expect(result.coveredBy).toBeUndefined();
        expect(result.violations.length).toBeGreaterThan(0);
    });
});
```

- [ ] **Step 4: Run tests to verify they fail**

Run: `$NPM exec -- ng test --project scuba-physics --browsers=ChromeHeadless --no-watch --include='**/certifications/**/*.spec.ts'`
Expected: compilation FAIL — `Cannot find module './GasRules'` / `'./CertificationLimitsChecker'`.

- [ ] **Step 5: Implement `GasRules.ts`**

```ts
import { CertificationLimits, GasFraction, ViolationKind } from './Certification';

export class GasRules {
    /** Fractions tolerance, e.g. air is 0.209 but must pass minO2 0.21 */
    public static readonly tolerance = 0.005;

    public static allowed(limits: CertificationLimits, gas: GasFraction): boolean {
        return GasRules.firstViolation(limits, gas) === undefined;
    }

    public static firstViolation(limits: CertificationLimits, gas: GasFraction): ViolationKind | undefined {
        const t = GasRules.tolerance;
        if (gas.fHe > 0 && limits.heliumAllowed === false) {
            return ViolationKind.helium;
        }
        if (limits.maxHe !== undefined && gas.fHe > limits.maxHe + t) {
            return ViolationKind.maxHe;
        }
        if (limits.maxO2 !== undefined && gas.fO2 > limits.maxO2 + t) {
            return ViolationKind.maxO2;
        }
        if (limits.minO2 !== undefined && gas.fO2 < limits.minO2 - t) {
            return ViolationKind.minO2;
        }
        return undefined;
    }

    /** Widest gas limits of all; any undefined value makes that field unbounded. */
    public static mostPermissive(all: CertificationLimits[]): CertificationLimits {
        const result: CertificationLimits = {};
        const maxOf = (values: (number | undefined)[]): number | undefined =>
            values.some(v => v === undefined) ? undefined : Math.max(...(values as number[]));
        const minOf = (values: (number | undefined)[]): number | undefined =>
            values.some(v => v === undefined) ? undefined : Math.min(...(values as number[]));
        const maxO2 = maxOf(all.map(l => l.maxO2));
        const minO2 = minOf(all.map(l => l.minO2));
        const maxHe = maxOf(all.map(l => l.maxHe));
        if (maxO2 !== undefined) { result.maxO2 = maxO2; }
        if (minO2 !== undefined) { result.minO2 = minO2; }
        if (maxHe !== undefined) { result.maxHe = maxHe; }
        if (all.length > 0 && all.every(l => l.heliumAllowed === false)) {
            result.heliumAllowed = false;
        }
        return result;
    }
}
```

- [ ] **Step 5b: Add the violation types to `Certification.ts`** (append):

```ts
export enum ViolationKind {
    maxDepth,
    decoNotAllowed,
    maxDecoTime,
    maxO2,
    minO2,
    helium,
    maxHe,
    /** deco gas allowed by no selected cert */
    decoGas,
    /** only gas-only certs selected (D5) */
    noDiveCert
}

export interface CertificationViolation {
    kind: ViolationKind;
    /** undefined for decoNotAllowed, helium, decoGas, noDiveCert */
    limit?: number;
    actual?: number;
    /** for gas kinds */
    gas?: GasFraction;
}
```

- [ ] **Step 6: Implement `CertificationLimitsChecker.ts`** (covering logic + a simple violation list for the
  non-covered case; Task 3 refines reporting)

```ts
import { Precision } from '../common/precision';
import { Certification, CertificationViolation, GasFraction, ViolationKind } from './Certification';
import { GasRules } from './GasRules';

/** Cert-independent facts about a calculated dive, see DiveFactsFactory. */
export interface DiveFacts {
    /** m */
    maxDepth: number;
    /** any ceiling below surface */
    isDeco: boolean;
    /** s of mandatory stop time excluding safety stop; 0 when !isDeco */
    decoTime: number;
    /** distinct compositions breathed in user-defined segments */
    bottomGases: GasFraction[];
    /** distinct compositions first breathed in generated segments */
    decoGases: GasFraction[];
}

export interface CertificationCheckResult {
    /** set when the dive is within limits */
    coveredBy?: Certification;
    /** closest dive cert when not covered and a dive cert is selected */
    closest?: Certification;
    /** [] when coveredBy is set */
    violations: CertificationViolation[];
}

export class CertificationLimitsChecker {
    /**
     * Pure. Returns an empty result when certs is empty.
     * @param certs selected certifications in catalog order (CertificationCatalog.byIds)
     */
    public static check(certs: Certification[], facts: DiveFacts): CertificationCheckResult {
        if (certs.length === 0) {
            return { violations: [] };
        }

        const gasOnly = certs.filter(c => c.gasOnly);
        const diveCerts = certs.filter(c => !c.gasOnly);
        const decoGasViolations = facts.decoGases
            .filter(gas => !certs.some(c => GasRules.allowed(c.limits, gas)))
            .map(gas => ({ kind: ViolationKind.decoGas, gas }));

        const evaluated = diveCerts.map(cert => ({
            cert,
            violations: CertificationLimitsChecker.coverageViolations(cert, gasOnly, facts)
        }));
        const covering = evaluated.find(e => e.violations.length === 0);

        if (covering && decoGasViolations.length === 0) {
            return { coveredBy: covering.cert, violations: [] };
        }

        // Task 3 replaces this with closest-cert reporting
        const first = evaluated[0];
        return {
            closest: first?.cert,
            violations: [...(first?.violations ?? []), ...decoGasViolations]
        };
    }

    /** Spec §4 steps 1-2 against one dive cert C and the gas-only pool G. */
    private static coverageViolations(cert: Certification, gasOnly: Certification[], facts: DiveFacts): CertificationViolation[] {
        const limits = cert.limits;
        const result: CertificationViolation[] = [];
        const depth = Precision.round(facts.maxDepth);

        if (limits.maxDepth !== undefined && depth > limits.maxDepth) {
            result.push({ kind: ViolationKind.maxDepth, limit: limits.maxDepth, actual: facts.maxDepth });
        }

        if (facts.isDeco && limits.decoAllowed === false) {
            result.push({ kind: ViolationKind.decoNotAllowed });
        }

        const decoLimit = facts.decoGases.length === 0 && limits.maxDecoTimeBackGasOnly !== undefined ?
            limits.maxDecoTimeBackGasOnly : limits.maxDecoTime;
        if (facts.isDeco && decoLimit !== undefined && facts.decoTime > decoLimit) {
            result.push({ kind: ViolationKind.maxDecoTime, limit: decoLimit, actual: facts.decoTime });
        }

        const pool = [cert, ...gasOnly];
        facts.bottomGases
            .filter(gas => !pool.some(c => GasRules.allowed(c.limits, gas)))
            .forEach(gas => result.push(CertificationLimitsChecker.bottomGasViolation(cert, pool, gas)));

        return result;
    }

    /** Reports the most permissive value across {C} ∪ G; falls back to C's own limit for mixed combinations. */
    private static bottomGasViolation(cert: Certification, pool: Certification[], gas: GasFraction): CertificationViolation {
        const permissive = GasRules.mostPermissive(pool.map(c => c.limits));
        const permissiveKind = GasRules.firstViolation(permissive, gas);
        const limits = permissiveKind === undefined ? cert.limits : permissive;
        const kind = permissiveKind ?? GasRules.firstViolation(cert.limits, gas) as ViolationKind;

        switch (kind) {
            case ViolationKind.maxO2:
                return { kind, limit: limits.maxO2, actual: gas.fO2, gas };
            case ViolationKind.minO2:
                return { kind, limit: limits.minO2, actual: gas.fO2, gas };
            case ViolationKind.maxHe:
                return { kind, limit: limits.maxHe, actual: gas.fHe, gas };
            default:
                return { kind, gas };
        }
    }
}
```

If lint flags the `as ViolationKind` assertion (upstream fixed "type assertion" rules), replace with an explicit
`?? ViolationKind.helium` fallback — `firstViolation` is never undefined there because the gas failed `cert`.

- [ ] **Step 7: Export** — append to `public-api.ts`:

```ts
export * from './lib/certifications/GasRules';
export * from './lib/certifications/CertificationLimitsChecker';
```

- [ ] **Step 8: Run tests to verify they pass** — Step 4 command, then `$NPM run test-lib-ci`, `$NPM run lint`.
Expected: PASS, no new lint problems.

- [ ] **Step 9: Commit**

```bash
git add projects/scuba-physics/src/lib/certifications projects/scuba-physics/src/public-api.ts
git commit -m "feat(scuba-physics): #67 check dive against covering certification"
```

---

### Task 3: Violation reporting — closest cert, deco gases, gas-only only (scuba-physics)

- [x] Status

Implements spec §4 "Reporting when nothing covers" and worked examples E2–E4, E6, E8, E10, E11.

**Files:**
- Modify: `projects/scuba-physics/src/lib/certifications/CertificationLimitsChecker.ts`
- Test: `projects/scuba-physics/src/lib/certifications/CertificationLimitsChecker.spec.ts` (append)

**Interfaces:**
- Consumes/Produces: unchanged signatures from Task 2. Behaviour: `violations` = closest cert's step 1–2
  violations followed by `decoGas` violations; only gas-only certs ⇒ `[{ kind: noDiveCert }, ...decoGas]`, `closest`
  undefined. Closest = fewest step 1–2 violations, tie → highest `level`, then first in input (catalog) order.

- [ ] **Step 1: Write the failing tests** — append to `CertificationLimitsChecker.spec.ts` (also import
  `ViolationKind` from `./Certification` and `trimix2135`, `ean36` from the fixtures):

```ts
describe('CertificationLimitsChecker - reporting', () => {
    const e1Plan = facts({
        maxDepth: 42, isDeco: true, decoTime: minutes(25), bottomGases: [ean25], decoGases: [ean50, oxygen]
    });

    it('E2: deco gases allowed by no cert are reported, closest has no own violations', () => {
        const result = CertificationLimitsChecker.check([Fixtures.tdiDeco], e1Plan);
        expect(result.coveredBy).toBeUndefined();
        expect(result.closest).toBe(Fixtures.tdiDeco);
        expect(result.violations).toEqual([
            { kind: ViolationKind.decoGas, gas: ean50 },
            { kind: ViolationKind.decoGas, gas: oxygen }
        ]);
    });

    it('E3: depth and deco reported against tdi.advean', () => {
        const result = CertificationLimitsChecker.check([Fixtures.tdiAdvEan], e1Plan);
        expect(result.closest).toBe(Fixtures.tdiAdvEan);
        expect(result.violations).toEqual([
            { kind: ViolationKind.maxDepth, limit: 40, actual: 42 },
            { kind: ViolationKind.decoNotAllowed }
        ]);
    });

    it('E4: helium from a non-covering dive cert is never borrowed', () => {
        const result = CertificationLimitsChecker.check([Fixtures.gueRec2, Fixtures.tdiAdvEan, Fixtures.tdiDeco], facts({
            maxDepth: 45, isDeco: true, decoTime: minutes(20), bottomGases: [trimix2135], decoGases: [ean50]
        }));
        expect(result.closest).toBe(Fixtures.tdiDeco);
        expect(result.violations).toEqual([{ kind: ViolationKind.helium, gas: trimix2135 }]);
    });

    it('E6: tec40 back gas only uses 10 min limit', () => {
        const result = CertificationLimitsChecker.check([Fixtures.padiTec40], facts({
            maxDepth: 39, isDeco: true, decoTime: minutes(12)
        }));
        expect(result.violations).toEqual([{ kind: ViolationKind.maxDecoTime, limit: minutes(10), actual: minutes(12) }]);
    });

    it('E8: gas-only cert never covers and is never closest', () => {
        const result = CertificationLimitsChecker.check([Fixtures.padiOw, Fixtures.padiEan], facts({
            maxDepth: 35, bottomGases: [ean32]
        }));
        expect(result.closest).toBe(Fixtures.padiOw);
        expect(result.violations).toEqual([{ kind: ViolationKind.maxDepth, limit: 18, actual: 35 }]);
    });

    it('E10: only gas-only certs selected', () => {
        const result = CertificationLimitsChecker.check([Fixtures.padiEan], facts({ bottomGases: [ean32] }));
        expect(result.closest).toBeUndefined();
        expect(result.violations).toEqual([{ kind: ViolationKind.noDiveCert }]);
    });

    it('E10 + deco gas: noDiveCert followed by decoGas', () => {
        const result = CertificationLimitsChecker.check([Fixtures.padiEan], facts({ decoGases: [oxygen] }));
        expect(result.violations).toEqual([
            { kind: ViolationKind.noDiveCert },
            { kind: ViolationKind.decoGas, gas: oxygen }
        ]);
    });

    it('E11: bottom gas limit is the most permissive across C and gas-only certs', () => {
        const result = CertificationLimitsChecker.check([Fixtures.ssiAow, Fixtures.ssiEan], facts({
            maxDepth: 30, bottomGases: [ean36]
        }));
        expect(result.closest).toBe(Fixtures.ssiAow);
        expect(result.violations).toEqual([{ kind: ViolationKind.maxO2, limit: 0.32, actual: 0.36, gas: ean36 }]);
    });

    it('closest: fewest violations wins over level', () => {
        // padiOw: depth only (1). tdiAdvEan (higher level): depth + deco (2)
        const result = CertificationLimitsChecker.check([Fixtures.padiOw, Fixtures.tdiAdvEan], facts({
            maxDepth: 42, isDeco: true, decoTime: minutes(5)
        }));
        expect(result.closest).toBe(Fixtures.padiOw);
        expect(result.violations.length).toBe(1);
    });

    it('closest: tie broken by highest level', () => {
        // both exceed depth only: padiOw level 1, ssiAow level 2
        const result = CertificationLimitsChecker.check([Fixtures.padiOw, Fixtures.ssiAow], facts({ maxDepth: 35 }));
        expect(result.closest).toBe(Fixtures.ssiAow);
    });

    it('closest: equal level tie broken by input order', () => {
        const otherLevel2 = { ...Fixtures.gueRec2, id: 'x.rec2' };
        const result = CertificationLimitsChecker.check([Fixtures.gueRec2, otherLevel2], facts({ maxDepth: 35 }));
        expect(result.closest).toBe(Fixtures.gueRec2);
    });

    it('decoGas violations do not affect closest selection', () => {
        // both exceed depth only and are level 2; oxygen is allowed by neither (maxO2 0.21 / 0.32)
        const result = CertificationLimitsChecker.check([Fixtures.ssiAow, Fixtures.gueRec2], facts({
            maxDepth: 35, decoGases: [oxygen]
        }));
        expect(result.closest).toBe(Fixtures.ssiAow);
        expect(result.violations.map(v => v.kind)).toEqual([ViolationKind.maxDepth, ViolationKind.decoGas]);
    });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `$NPM exec -- ng test --project scuba-physics --browsers=ChromeHeadless --no-watch --include='**/certifications/**/*.spec.ts'`
Expected: FAIL on E4 (closest is gue.rec2, first in input), E10 (no noDiveCert), tie-break tests.

- [ ] **Step 3: Implement reporting** — in `check`, replace the block after `covering` with:

```ts
        if (diveCerts.length === 0) {
            return { violations: [{ kind: ViolationKind.noDiveCert }, ...decoGasViolations] };
        }

        if (covering && decoGasViolations.length === 0) {
            return { coveredBy: covering.cert, violations: [] };
        }

        const closest = CertificationLimitsChecker.closest(evaluated);
        return {
            closest: closest.cert,
            violations: [...closest.violations, ...decoGasViolations]
        };
```

and add:

```ts
    /** Fewest violations, then highest level, then input (catalog) order. evaluated is never empty. */
    private static closest(evaluated: { cert: Certification; violations: CertificationViolation[] }[]):
        { cert: Certification; violations: CertificationViolation[] } {
        return evaluated.reduce((best, current) => {
            const fewer = current.violations.length < best.violations.length;
            const sameCount = current.violations.length === best.violations.length;
            const higher = current.cert.level > best.cert.level;
            return fewer || (sameCount && higher) ? current : best;
        });
    }
```

Move the `diveCerts.length === 0` check before `evaluated` is used for `covering` (order: empty → decoGas list →
noDiveCert → evaluate → covered → closest).

- [ ] **Step 4: Run tests** — Step 2 command, then `$NPM run test-lib-ci`, `$NPM run lint`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add projects/scuba-physics/src/lib/certifications
git commit -m "feat(scuba-physics): #67 report closest certification violations"
```

---

### Task 4: DiveFactsFactory (scuba-physics)

- [ ] Status

Implements spec §5.1/§5.2: facts from the calculated (merged) profile.

**Files:**
- Create: `projects/scuba-physics/src/lib/certifications/DiveFactsFactory.ts`
- Test: `projects/scuba-physics/src/lib/certifications/DiveFactsFactory.spec.ts`
- Modify: `projects/scuba-physics/src/public-api.ts`

**Interfaces:**
- Consumes: `DiveFacts`, `GasFraction` (Tasks 1–2); `Segment`, `Ceiling`, `Options`, `CalculatedProfile.isDecoDive`,
  `DepthLevels.addSafetyStop`, `DepthConverterFactory`, `Time.safetyStopDuration`.
- Produces: `DiveFactsFactory.fromProfile(profile: Segment[], userSegmentsCount: number, ceilings: Ceiling[], options: Options): DiveFacts`.

- [ ] **Step 1: Write the failing test** — `DiveFactsFactory.spec.ts`:

```ts
import { DiveFactsFactory } from './DiveFactsFactory';
import { BuhlmannAlgorithm } from '../algorithm/BuhlmannAlgorithm';
import { AlgorithmParams } from '../algorithm/BuhlmannAlgorithmParameters';
import { OptionExtensions } from '../algorithm/Options.spec';
import { Options, SafetyStop } from '../algorithm/Options';
import { Gases } from '../gases/Gases';
import { Segment, Segments } from '../depths/Segments';
import { StandardGases } from '../gases/StandardGases';
import { Salinity } from '../physics/pressure-converter';
import { Time } from '../physics/Time';
import { DiveFacts } from './CertificationLimitsChecker';

interface Calculated { facts: DiveFacts; profile: Segment[]; userCount: number }

const calculate = (plan: Segments, gases: Gases, options: Options): Calculated => {
    const algorithm = new BuhlmannAlgorithm();
    const profile = algorithm.decompression(AlgorithmParams.forMultilevelDive(plan, gases, options)).segments;
    const statistics = algorithm.decompressionStatistics(
        AlgorithmParams.forMultilevelDive(Segments.fromCollection(profile), gases, options));
    const userCount = plan.length;
    return { facts: DiveFactsFactory.fromProfile(profile, userCount, statistics.ceilings, options), profile, userCount };
};

/** Flat stops in generated part, the definition from spec §5.2 before safety stop subtraction */
const generatedStops = (c: Calculated): number => c.profile.slice(c.userCount)
    .filter(s => s.startDepth === s.endDepth && s.endDepth > 0)
    .reduce((sum, s) => sum + s.duration, 0);

const singleLevel = (depth: number, minutes: number, gas = StandardGases.air): Segments => {
    const segments = new Segments();
    segments.add(depth, gas, Time.oneMinute * 2);
    segments.addFlat(gas, Time.oneMinute * minutes);
    return segments;
};

const createOptions = (safetyStop: SafetyStop): Options => {
    const options = OptionExtensions.createOptions(0.4, 0.85, 1.4, 1.6, Salinity.fresh);
    options.safetyStop = safetyStop;
    options.lastStopDepth = 3;
    return options;
};

describe('DiveFactsFactory', () => {
    const airOnly = new Gases();
    airOnly.add(StandardGases.air);

    it('no-deco dive with safety stop: not deco, decoTime 0', () => {
        const result = calculate(singleLevel(18, 20), airOnly, createOptions(SafetyStop.always));
        expect(result.facts.isDeco).toBeFalse();
        expect(result.facts.decoTime).toBe(0);
        expect(result.facts.maxDepth).toBe(18);
    });

    it('no-deco dive with deco gas: decoTime 0 even with gas switch hover', () => {
        const gases = new Gases();
        gases.add(StandardGases.air);
        gases.add(StandardGases.ean50);
        const result = calculate(singleLevel(18, 15), gases, createOptions(SafetyStop.always));
        expect(result.facts.isDeco).toBeFalse();
        expect(result.facts.decoTime).toBe(0);
    });

    describe('deco dive 40 m / 25 min on air', () => {
        const plan = (): Segments => singleLevel(40, 25);

        it('is deco and has positive deco time', () => {
            const result = calculate(plan(), airOnly, createOptions(SafetyStop.never));
            expect(result.facts.isDeco).toBeTrue();
            expect(result.facts.decoTime).toBeGreaterThan(0);
        });

        it('safety stop never: decoTime = all generated flat stops (ascent travel excluded)', () => {
            const result = calculate(plan(), airOnly, createOptions(SafetyStop.never));
            expect(result.facts.decoTime).toBe(generatedStops(result));
        });

        it('safety stop always: 180 s subtracted', () => {
            const result = calculate(plan(), airOnly, createOptions(SafetyStop.always));
            expect(result.facts.decoTime).toBe(generatedStops(result) - Time.safetyStopDuration);
        });

        it('safety stop auto at 40 m subtracts 180 s', () => {
            const result = calculate(plan(), airOnly, createOptions(SafetyStop.auto));
            expect(result.facts.decoTime).toBe(generatedStops(result) - Time.safetyStopDuration);
        });
    });

    it('gas switch time and air breaks are included in deco time', () => {
        const gases = new Gases();
        gases.add(StandardGases.air);
        gases.add(StandardGases.oxygen);
        const options = createOptions(SafetyStop.never);
        options.lastStopDepth = 6;
        options.airBreaks.enabled = true;
        options.airBreaks.oxygenDuration = 20;
        options.airBreaks.bottomGasDuration = 5;
        const result = calculate(singleLevel(50, 30), gases, options);
        expect(result.facts.decoTime).toBe(generatedStops(result));
        expect(result.facts.decoGases).toEqual([{ fO2: 1, fHe: 0 }]);
    });

    it('shallow user-defined level is not counted as deco time', () => {
        const segments = singleLevel(40, 20);
        segments.add(3, StandardGases.air, Time.oneMinute * 4);
        segments.addFlat(StandardGases.air, Time.oneMinute * 10);
        const result = calculate(segments, airOnly, createOptions(SafetyStop.never));
        // the 10 min user level at 3 m is not part of generated stops
        expect(result.facts.decoTime).toBe(generatedStops(result));
    });

    it('bottom vs deco gas classification, same gas in both only counts as bottom', () => {
        const gases = new Gases();
        gases.add(StandardGases.air);
        gases.add(StandardGases.ean50);
        gases.add(StandardGases.ean32); // unused tank never appears
        const result = calculate(singleLevel(40, 25), gases, createOptions(SafetyStop.never));
        expect(result.facts.bottomGases).toEqual([{ fO2: StandardGases.air.fO2, fHe: 0 }]);
        expect(result.facts.decoGases).toEqual([{ fO2: 0.5, fHe: 0 }]);
    });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `$NPM exec -- ng test --project scuba-physics --browsers=ChromeHeadless --no-watch --include='**/certifications/DiveFactsFactory.spec.ts'`
Expected: FAIL — `Cannot find module './DiveFactsFactory'`.

- [ ] **Step 3: Implement `DiveFactsFactory.ts`**

```ts
import { Ceiling, CalculatedProfile } from '../algorithm/CalculatedProfile';
import { Options } from '../algorithm/Options';
import { DepthLevels } from '../depths/DepthLevels';
import { Segment } from '../depths/Segments';
import { DepthConverterFactory } from '../physics/depth-converter';
import { Time } from '../physics/Time';
import { GasFraction } from './Certification';
import { DiveFacts } from './CertificationLimitsChecker';

export class DiveFactsFactory {
    /**
     * @param profile calculated profile merged by BuhlmannAlgorithm (mergeFlat keeps user segments intact)
     * @param userSegmentsCount number of user-defined segments at the start of the profile
     * @param ceilings ceilings of the calculated profile
     * @param options options the profile was calculated with
     */
    public static fromProfile(profile: Segment[], userSegmentsCount: number, ceilings: Ceiling[], options: Options): DiveFacts {
        const userSegments = profile.slice(0, userSegmentsCount);
        const generated = profile.slice(userSegmentsCount);
        const maxDepth = profile.reduce((max, s) => Math.max(max, s.endDepth), 0);
        const isDeco = CalculatedProfile.isDecoDive(ceilings);
        const bottomGases = DiveFactsFactory.distinctGases(userSegments, []);
        const decoGases = DiveFactsFactory.distinctGases(generated, bottomGases);
        const decoTime = isDeco ? DiveFactsFactory.decoTime(generated, maxDepth, options) : 0;
        return { maxDepth, isDeco, decoTime, bottomGases, decoGases };
    }

    private static distinctGases(segments: Segment[], excluded: GasFraction[]): GasFraction[] {
        const result: GasFraction[] = [];
        const same = (a: GasFraction, b: GasFraction): boolean => a.fO2 === b.fO2 && a.fHe === b.fHe;
        segments.forEach(s => {
            const gas = { fO2: s.gas.fO2, fHe: s.gas.fHe };
            if (!excluded.some(e => same(e, gas)) && !result.some(r => same(r, gas))) {
                result.push(gas);
            }
        });
        return result;
    }

    /** Spec §5.2: flat generated stops, minus the safety stop part of the trailing stops at lastStopDepth. */
    private static decoTime(generated: Segment[], maxDepth: number, options: Options): number {
        const isStop = (s: Segment): boolean => s.startDepth === s.endDepth && s.endDepth > 0;
        let total = generated.filter(isStop).reduce((sum, s) => sum + s.duration, 0);
        const depthConverter = new DepthConverterFactory(options).create();
        const levels = new DepthLevels(depthConverter, options);

        if (levels.addSafetyStop(options.lastStopDepth, maxDepth)) {
            total -= Math.min(DiveFactsFactory.trailingStopsAtLastStop(generated, options), Time.safetyStopDuration);
        }

        return total;
    }

    private static trailingStopsAtLastStop(generated: Segment[], options: Options): number {
        let trailing = 0;
        for (let index = generated.length - 1; index >= 0; index--) {
            const segment = generated[index];
            const atLastStop = segment.startDepth === segment.endDepth && segment.endDepth === options.lastStopDepth;
            if (atLastStop) {
                trailing += segment.duration;
            } else if (trailing > 0) {
                break;
            }
        }
        return trailing;
    }
}
```

Verify import paths with `grep -n "export class DepthConverterFactory" -r projects/scuba-physics/src/lib/physics`
and `grep -n "export class Ceiling" -r projects/scuba-physics/src/lib/algorithm` before running.

- [ ] **Step 4: Export** — append `export * from './lib/certifications/DiveFactsFactory';` to `public-api.ts`.

- [ ] **Step 5: Run tests** — Step 2 command, then `$NPM run test-lib-ci`, `$NPM run lint`. Expected: PASS.
If a "safety stop" test fails because rounding puts extra seconds into the merged last stop, check
`options.roundStopsToMinutes` is false (default) — spec §5.2 accepts up to 59 s only when rounding is on.

- [ ] **Step 6: Commit**

```bash
git add projects/scuba-physics/src/lib/certifications projects/scuba-physics/src/public-api.ts
git commit -m "feat(scuba-physics): #67 extract dive facts for certification checks"
```

---

### Task 5: EffectiveCapabilities (scuba-physics)

- [ ] Status

Implements spec §7 union semantics for UI hiding and the settings summary line.

**Files:**
- Create: `projects/scuba-physics/src/lib/certifications/EffectiveCapabilities.ts`
- Test: `projects/scuba-physics/src/lib/certifications/EffectiveCapabilities.spec.ts`
- Modify: `projects/scuba-physics/src/public-api.ts`

**Interfaces:**
- Consumes: `Certification`, `GasFraction`, `GasRules.mostPermissive`.
- Produces:
  - `interface Capabilities { maxDepth?: number; decoAllowed: boolean; minO2?: number; maxO2?: number; heliumAllowed: boolean; maxHe?: number }`
    (undefined = unbounded).
  - `EffectiveCapabilities.fromCerts(certs: Certification[]): Capabilities`
  - `EffectiveCapabilities.allowsGas(capabilities: Capabilities, gas: GasFraction): boolean` (O2 range and helium
    only; `maxHe` is never used for hiding — spec §7).

- [ ] **Step 1: Write the failing test**

```ts
import { EffectiveCapabilities } from './EffectiveCapabilities';
import { CertificationCatalog } from './CertificationCatalog';
import { Certification } from './Certification';

const certs = (...ids: string[]): Certification[] => CertificationCatalog.byIds(ids);

describe('EffectiveCapabilities', () => {
    it('no certs: everything unbounded', () => {
        expect(EffectiveCapabilities.fromCerts([])).toEqual({ decoAllowed: true, heliumAllowed: true });
    });

    it('ssi.ow alone: air only, no helium, 18 m, no deco', () => {
        expect(EffectiveCapabilities.fromCerts(certs('ssi.ow'))).toEqual({
            maxDepth: 18, decoAllowed: false, maxO2: 0.21, heliumAllowed: false
        });
    });

    it('union takes the widest value per field', () => {
        const result = EffectiveCapabilities.fromCerts(certs('ssi.aow', 'ssi.ean40', 'tdi.deco'));
        expect(result.maxDepth).toBe(45);
        expect(result.decoAllowed).toBeTrue();
        expect(result.heliumAllowed).toBeFalse();
        // tdi.deco has no maxO2 => unbounded
        expect(result.maxO2).toBeUndefined();
    });

    it('undefined limit on any cert dominates (padi.ow hides nothing gas related)', () => {
        const result = EffectiveCapabilities.fromCerts(certs('padi.ow'));
        expect(result.heliumAllowed).toBeTrue();
        expect(result.maxO2).toBeUndefined();
        expect(result.minO2).toBeUndefined();
    });

    it('gas-only certs contribute gas capabilities only', () => {
        const result = EffectiveCapabilities.fromCerts(certs('ssi.aow', 'ssi.ean'));
        expect(result.maxO2).toBe(0.32);
        expect(result.maxDepth).toBe(30);
        expect(result.decoAllowed).toBeFalse();
    });

    it('only gas-only certs: dive fields unbounded', () => {
        const result = EffectiveCapabilities.fromCerts(certs('padi.ean'));
        expect(result.maxDepth).toBeUndefined();
        expect(result.decoAllowed).toBeTrue();
        expect(result.maxO2).toBe(0.4);
    });

    it('allowsGas: O2 range and helium, air passes minO2 0.21', () => {
        const caps = EffectiveCapabilities.fromCerts(certs('tdi.advean'));
        expect(EffectiveCapabilities.allowsGas(caps, { fO2: 0.209, fHe: 0 })).toBeTrue();
        expect(EffectiveCapabilities.allowsGas(caps, { fO2: 1, fHe: 0 })).toBeTrue();
        expect(EffectiveCapabilities.allowsGas(caps, { fO2: 0.21, fHe: 0.35 })).toBeFalse();
        const hypoxicCaps = EffectiveCapabilities.fromCerts(certs('tdi.trimix'));
        expect(EffectiveCapabilities.allowsGas(hypoxicCaps, { fO2: 0.15, fHe: 0.55 })).toBeFalse();
        expect(EffectiveCapabilities.allowsGas(hypoxicCaps, { fO2: 0.18, fHe: 0.45 })).toBeTrue();
    });
});
```

- [ ] **Step 2: Run to verify failure** —
`$NPM exec -- ng test --project scuba-physics --browsers=ChromeHeadless --no-watch --include='**/certifications/EffectiveCapabilities.spec.ts'`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

```ts
import { Certification, GasFraction } from './Certification';
import { GasRules } from './GasRules';

/** Per-field most permissive union of selected certs; undefined = unbounded. UI hiding only (spec §7). */
export interface Capabilities {
    maxDepth?: number;
    decoAllowed: boolean;
    minO2?: number;
    maxO2?: number;
    heliumAllowed: boolean;
    maxHe?: number;
}

export class EffectiveCapabilities {
    public static fromCerts(certs: Certification[]): Capabilities {
        const diveCerts = certs.filter(c => !c.gasOnly);
        const gas = GasRules.mostPermissive(certs.map(c => c.limits));
        const result: Capabilities = {
            decoAllowed: diveCerts.length === 0 || diveCerts.some(c => c.limits.decoAllowed !== false),
            heliumAllowed: gas.heliumAllowed !== false
        };

        const depths = diveCerts.map(c => c.limits.maxDepth);
        if (depths.length > 0 && depths.every(d => d !== undefined)) {
            result.maxDepth = Math.max(...(depths as number[]));
        }
        if (gas.minO2 !== undefined) { result.minO2 = gas.minO2; }
        if (gas.maxO2 !== undefined) { result.maxO2 = gas.maxO2; }
        if (gas.maxHe !== undefined) { result.maxHe = gas.maxHe; }
        return result;
    }

    public static allowsGas(capabilities: Capabilities, gas: GasFraction): boolean {
        return GasRules.allowed({
            minO2: capabilities.minO2,
            maxO2: capabilities.maxO2,
            heliumAllowed: capabilities.heliumAllowed ? undefined : false
        }, gas);
    }
}
```

Note `GasRules.mostPermissive([])` returns `{}`, so no certs ⇒ helium allowed. If the `as number[]` assertion
trips lint, filter with a type guard: `depths.filter((d): d is number => d !== undefined)` and compare lengths.

- [ ] **Step 4: Export** — append `export * from './lib/certifications/EffectiveCapabilities';`.

- [ ] **Step 5: Run tests** — Step 2 command, `$NPM run test-lib-ci`, `$NPM run lint`. Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add projects/scuba-physics/src/lib/certifications projects/scuba-physics/src/public-api.ts
git commit -m "feat(scuba-physics): #67 certification capabilities for ui hiding"
```

---

### Task 6: Dive facts through the diveInfo worker into DiveResults (planner)

- [ ] Status

**Files:**
- Modify: `projects/planner/src/app/shared/serialization.model.ts` (`DiveInfoResultDto`)
- Modify: `projects/planner/src/app/workers/planning.tasks.ts` (`diveInfo`)
- Modify: `projects/planner/src/app/shared/diveresults.ts`
- Modify: `projects/planner/src/app/shared/planner.service.ts` (`finishDiveInfo`)
- Test: `projects/planner/src/app/shared/planner.service.spec.ts` (append)

`workers.factory.ts` (browser `Worker`) and `serial.workers.factory.ts` both just forward the
`PlanningTasks.diveInfo` result object, so they need **no code change**; the spec below runs through the serial factory
and the browser worker serialises the same plain object (`DiveFacts` contains only numbers/booleans/arrays).

**Interfaces:**
- Consumes: `DiveFactsFactory.fromProfile`, `DiveFacts` (Task 4).
- Produces: `DiveInfoResultDto.diveFacts: DiveFactsDto` where `export type DiveFactsDto = DiveFacts;`;
  `DiveResults.diveFacts: DiveFacts | undefined`; `DiveResults.updateDiveFacts(facts: DiveFacts): void`.

- [ ] **Step 1: Write the failing test** — append inside `describe('PlannerService')` in `planner.service.spec.ts`
  (the shared `beforeEach` plans 30 m with safety stop and calls `planner.calculate(1)`):

```ts
    describe('Dive facts', () => {
        it('are calculated for certification checks', () => {
            const facts = dive.diveFacts;
            expect(facts).toBeDefined();
            expect(facts?.maxDepth).toBe(30);
            expect(facts?.bottomGases).toEqual([{ fO2: StandardGases.air.fO2, fHe: 0 }]);
            expect(facts?.decoGases).toEqual([]);
        });

        it('deco dive has deco time', () => {
            depthsService.plannedDepth = 40;
            depthsService.planDuration = 30;
            planner.calculate(1);
            expect(dive.diveFacts?.isDeco).toBeTrue();
            expect(dive.diveFacts?.decoTime).toBeGreaterThan(0);
        });
    });
```

(If `depthsService.planDuration` has no setter in upstream, use the setter the existing specs use for bottom time —
`grep -n "planDuration\|assignDuration" projects/planner/src/app/shared/depths.service.ts`.)

- [ ] **Step 2: Run to verify failure**

Run: `$NPM run build-lib && $NPM exec -- ng test --project planner --browsers=ChromeHeadless --no-watch --include='**/shared/planner.service.spec.ts'`
Expected: compilation FAIL — `Property 'diveFacts' does not exist on type 'DiveResults'`.

- [ ] **Step 3: DTO** — in `serialization.model.ts` add `DiveFacts` to the `scuba-physics` import and:

```ts
/** Plain data, safe to pass through the worker boundary as is */
export type DiveFactsDto = DiveFacts;
```

and in `DiveInfoResultDto` add the field:

```ts
    /** cert-independent facts for certification checks */
    diveFacts: DiveFactsDto;
```

- [ ] **Step 4: Worker** — in `PlanningTasks.diveInfo` (`planning.tasks.ts`) add `DiveFactsFactory` to the
  `scuba-physics` import, after `const events = …`:

```ts
        // plan contains only the user defined segments, the calculated profile starts with them
        const diveFacts = DiveFactsFactory.fromProfile(originalProfile, task.plan.length,
            statistics.ceilings, parameters.options);
```

and add `diveFacts: diveFacts` to the returned object.

- [ ] **Step 5: DiveResults** — in `diveresults.ts` add `DiveFacts` to the import, a field, getter and updater:

```ts
    private _diveFacts?: DiveFacts;

    /** Undefined until dive info is calculated */
    public get diveFacts(): DiveFacts | undefined {
        return this._diveFacts;
    }

    public updateDiveFacts(facts: DiveFacts): void {
        this._diveFacts = facts;
    }
```

In `emptyDiveInfo()` reset `this._diveFacts = undefined;`.

- [ ] **Step 6: PlannerService** — in `finishDiveInfo`, before `diveResult.updateDiveInfo(`:

```ts
        diveResult.updateDiveFacts(diveInfoResult.diveFacts);
```

- [ ] **Step 7: Run tests** — Step 2 command, then `$NPM run test-ci`, `$NPM run lint`. Expected: PASS, no new lint
  problems.

- [ ] **Step 8: Commit**

```bash
git add projects/planner/src/app
git commit -m "feat: #67 calculate dive facts in dive info worker"
```

---

### Task 7: Persist selected certifications (planner)

- [ ] Status

Implements spec §9.

**Files:**
- Modify: `projects/planner/src/app/shared/models.ts` (`AppSettings`)
- Modify: `projects/planner/src/app/shared/serialization.model.ts` (`AppOptionsDto`)
- Modify: `projects/planner/src/app/shared/ApplicationSettings.ts`
- Modify: `projects/planner/src/app/shared/preferences.ts` (`toAppSettings`)
- Modify: `projects/planner/src/app/shared/PlanUrlSerialization.ts` (`fromAppSettingsParam`)
- Test: `projects/planner/src/app/shared/ApplicationSettings.spec.ts`, `projects/planner/src/app/shared/preferencesStore.spec.ts`

**Interfaces:**
- Consumes: `CertificationCatalog.byId` (Task 1).
- Produces: `AppSettings.certifications: string[] = []`, `AppSettings.hideBeyondCertifications = true`;
  `AppOptionsDto.certifications?: string[]`, `AppOptionsDto.hideBeyondCertifications?: boolean`;
  `ApplicationSettingsService.certifications` (get/set `string[]`) and `.hideBeyondCertifications` (get/set `boolean`).

- [ ] **Step 1: Write the failing tests** — append to `ApplicationSettings.spec.ts`:

```ts
    describe('Certifications', () => {
        const baseDto = (): AppOptionsDto => ({
            imperialUnits: false, isComplex: false, consumptionInLiters: false, language: 'en',
            maxDensity: 5.7, primaryTankReserve: 30, stageTankReserve: 20,
            icdIgnored: false, densityIgnored: false, noDecoIgnored: false, missingAirBreakIgnored: false
        });

        it('defaults to no certifications and hiding enabled', () => {
            expect(sut.certifications).toEqual([]);
            expect(sut.hideBeyondCertifications).toBeTrue();
        });

        it('loads old preferences without certification fields', () => {
            sut.certifications = ['padi.ow'];
            sut.hideBeyondCertifications = false;
            sut.loadFrom(baseDto());
            expect(sut.certifications).toEqual([]);
            expect(sut.hideBeyondCertifications).toBeTrue();
        });

        it('drops unknown certification ids on load', () => {
            sut.loadFrom({ ...baseDto(), certifications: ['padi.ow', 'removed.cert'], hideBeyondCertifications: false });
            expect(sut.certifications).toEqual(['padi.ow']);
            expect(sut.hideBeyondCertifications).toBeFalse();
        });
    });
```

(import `AppOptionsDto` from `./serialization.model`). Append to `preferencesStore.spec.ts` inside
`describe('Preferences')`:

```ts
        it('Certifications are loaded after save', inject([ApplicationSettingsService],
            (appSettings: ApplicationSettingsService) => {
                appSettings.certifications = ['tdi.deco', 'tdi.advean'];
                appSettings.hideBeyondCertifications = false;

                sut.save();
                appSettings.certifications = [];
                appSettings.hideBeyondCertifications = true;
                sut.load();

                expect(appSettings.certifications).toEqual(['tdi.deco', 'tdi.advean']);
                expect(appSettings.hideBeyondCertifications).toBeFalse();
            }));
```

- [ ] **Step 2: Run to verify failure**

Run: `$NPM run build-lib && $NPM exec -- ng test --project planner --browsers=ChromeHeadless --no-watch --include='**/shared/{ApplicationSettings,preferencesStore}.spec.ts'`
Expected: compilation FAIL — `Property 'certifications' does not exist`.

- [ ] **Step 3: Implement**

`models.ts` `AppSettings`:

```ts
    /** selected certification catalog ids */
    public certifications: string[] = [];
    public hideBeyondCertifications = true;
```

`serialization.model.ts` `AppOptionsDto`:

```ts
    /** optional, missing in preferences stored before certifications existed */
    certifications?: string[];
    hideBeyondCertifications?: boolean;
```

`ApplicationSettings.ts` (import `CertificationCatalog` from `scuba-physics`):

```ts
    public get certifications(): string[] {
        return this.appSettings.certifications;
    }

    public get hideBeyondCertifications(): boolean {
        return this.appSettings.hideBeyondCertifications;
    }

    public set certifications(newValue: string[]) {
        this.appSettings.certifications = newValue;
    }

    public set hideBeyondCertifications(newValue: boolean) {
        this.appSettings.hideBeyondCertifications = newValue;
    }
```

(place getters with getters and setters with setters to satisfy member-ordering lint) and in `loadFrom`:

```ts
        this.settings.certifications = (source.certifications ?? [])
            .filter(id => CertificationCatalog.byId(id) !== undefined);
        this.settings.hideBeyondCertifications = source.hideBeyondCertifications ?? true;
```

`preferences.ts` `toAppSettings()` add:

```ts
            certifications: settings.certifications,
            hideBeyondCertifications: settings.hideBeyondCertifications
```

`PlanUrlSerialization.ts` `fromAppSettingsParam` (not part of the url, receiver's certs win — spec §9) add:

```ts
            certifications: this.appSettings.settings.certifications,
            hideBeyondCertifications: this.appSettings.settings.hideBeyondCertifications,
```

- [ ] **Step 4: Run tests** — Step 2 command, then `$NPM run test-ci`, `$NPM run lint`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add projects/planner/src/app/shared
git commit -m "feat: #67 persist selected certifications"
```

---

### Task 8: Check calculated dives against selected certifications (planner)

- [ ] Status

**Files:**
- Create: `projects/planner/src/app/shared/certificationLimits.service.ts`
- Modify: `projects/planner/src/app/shared/planner.service.ts`
- Modify: `projects/planner/src/app/shared/diveresults.ts`
- Test: `projects/planner/src/app/shared/certificationLimits.service.spec.ts`
- Test: `projects/planner/src/app/shared/diveresults.spec.ts`, `projects/planner/src/app/shared/planner.service.spec.ts`

**Interfaces:**
- Consumes: `ApplicationSettingsService.certifications` (Task 7), `CertificationCatalog.byIds`,
  `CertificationLimitsChecker.check` (Tasks 1–3), `DiveResults.updateDiveFacts` (Task 6).
- Produces:
  - `class CertificationLimitsService { constructor(appSettings: ApplicationSettingsService); check(facts: DiveFacts): CertificationCheckResult }`
    — plain class, instantiated by `PlannerService` like `IgnoredIssuesService` (no DI registration needed).
  - `DiveResults.certificationCheck: CertificationCheckResult` (default `{ violations: [] }`),
    `updateCertificationCheck(check)`, `hasCertificationViolations: boolean`,
    `certificationClosestExceeded: boolean` (closest cert has own violations, i.e. any kind other than `decoGas`/`noDiveCert`),
    `certificationNoDiveCert: boolean`. `hasWarningEvent` includes `hasCertificationViolations`.

- [ ] **Step 1: Write the failing tests**

`certificationLimits.service.spec.ts`:

```ts
import { TestBed } from '@angular/core/testing';
import { DiveFacts, ViolationKind } from 'scuba-physics';
import { ApplicationSettingsService } from './ApplicationSettings';
import { UnitConversion } from './UnitConversion';
import { CertificationLimitsService } from './certificationLimits.service';

describe('CertificationLimitsService', () => {
    let appSettings: ApplicationSettingsService;
    let sut: CertificationLimitsService;
    const facts: DiveFacts = {
        maxDepth: 35, isDeco: false, decoTime: 0, bottomGases: [{ fO2: 0.209, fHe: 0 }], decoGases: []
    };

    beforeEach(() => {
        TestBed.configureTestingModule({ providers: [ApplicationSettingsService, UnitConversion] });
        appSettings = TestBed.inject(ApplicationSettingsService);
        sut = new CertificationLimitsService(appSettings);
    });

    it('no certifications selected: no violations', () => {
        expect(sut.check(facts)).toEqual({ violations: [] });
    });

    it('checks against selected catalog certifications', () => {
        appSettings.certifications = ['padi.aow'];
        const result = sut.check(facts);
        expect(result.closest?.id).toBe('padi.aow');
        expect(result.violations).toEqual([{ kind: ViolationKind.maxDepth, limit: 30, actual: 35 }]);
    });

    it('covered dive returns coveredBy', () => {
        appSettings.certifications = ['padi.aow', 'padi.deep'];
        expect(sut.check(facts).coveredBy?.id).toBe('padi.deep');
    });
});
```

Append to `diveresults.spec.ts` (follow its existing `sut` setup):

```ts
    describe('Certification check', () => {
        it('no violations by default', () => {
            expect(sut.hasCertificationViolations).toBeFalse();
            expect(sut.certificationCheck.violations).toEqual([]);
        });

        it('violations raise the warning badge', () => {
            sut.updateCertificationCheck({ violations: [{ kind: ViolationKind.maxDepth, limit: 18, actual: 20 }] });
            expect(sut.hasCertificationViolations).toBeTrue();
            expect(sut.certificationClosestExceeded).toBeTrue();
            expect(sut.hasWarningEvent).toBeTrue();
        });

        it('deco gas only violations are not closest exceeded', () => {
            sut.updateCertificationCheck({ violations: [{ kind: ViolationKind.decoGas, gas: { fO2: 1, fHe: 0 } }] });
            expect(sut.certificationClosestExceeded).toBeFalse();
            expect(sut.certificationNoDiveCert).toBeFalse();
        });

        it('no dive cert', () => {
            sut.updateCertificationCheck({ violations: [{ kind: ViolationKind.noDiveCert }] });
            expect(sut.certificationNoDiveCert).toBeTrue();
            expect(sut.certificationClosestExceeded).toBeFalse();
        });
    });
```

Append to `planner.service.spec.ts`:

```ts
    describe('Certification check', () => {
        it('warns when plan exceeds selected certification', inject([ApplicationSettingsService],
            (appSettings: ApplicationSettingsService) => {
                appSettings.certifications = ['padi.ow'];
                planner.calculate(1);
                expect(dive.certificationCheck.closest?.id).toBe('padi.ow');
                expect(dive.hasCertificationViolations).toBeTrue();
            }));

        it('no warning without certifications', () => {
            expect(dive.hasCertificationViolations).toBeFalse();
        });
    });
```

- [ ] **Step 2: Run to verify failure**

Run: `$NPM run build-lib && $NPM exec -- ng test --project planner --browsers=ChromeHeadless --no-watch --include='**/shared/{certificationLimits.service,diveresults,planner.service}.spec.ts'`
Expected: compilation FAIL — module `./certificationLimits.service` not found / missing `DiveResults` members.

- [ ] **Step 3: Implement the service**

```ts
import {
    CertificationCatalog, CertificationCheckResult, CertificationLimitsChecker, DiveFacts
} from 'scuba-physics';
import { ApplicationSettingsService } from './ApplicationSettings';

/** Checks calculated dives against the selected certifications. Created by PlannerService. */
export class CertificationLimitsService {
    constructor(private appSettings: ApplicationSettingsService) {
    }

    public check(facts: DiveFacts): CertificationCheckResult {
        const selected = CertificationCatalog.byIds(this.appSettings.certifications);
        return CertificationLimitsChecker.check(selected, facts);
    }
}
```

- [ ] **Step 4: DiveResults**

```ts
    private _certificationCheck: CertificationCheckResult = { violations: [] };

    public get certificationCheck(): CertificationCheckResult {
        return this._certificationCheck;
    }

    public get hasCertificationViolations(): boolean {
        return this._certificationCheck.violations.length > 0;
    }

    /** The closest certification has own violations (not only deco gases) */
    public get certificationClosestExceeded(): boolean {
        return this._certificationCheck.violations
            .some(v => v.kind !== ViolationKind.decoGas && v.kind !== ViolationKind.noDiveCert);
    }

    public get certificationNoDiveCert(): boolean {
        return this._certificationCheck.violations.some(v => v.kind === ViolationKind.noDiveCert);
    }

    public updateCertificationCheck(check: CertificationCheckResult): void {
        this._certificationCheck = check;
    }
```

`hasWarningEvent` becomes:

```ts
        return this.otuExceeded || this.cnsExceeded || this.hasCertificationViolations ||
            this._events.some(e => e.isWarning);
```

`emptyDiveInfo()` adds `this._certificationCheck = { violations: [] };`.

- [ ] **Step 5: PlannerService** — field `private certificationLimits: CertificationLimitsService;`, in the
  constructor next to `IgnoredIssuesService`:

```ts
        this.certificationLimits = new CertificationLimitsService(this.appSettings);
```

and in `finishDiveInfo` after `updateDiveFacts`:

```ts
        diveResult.updateCertificationCheck(this.certificationLimits.check(diveInfoResult.diveFacts));
```

- [ ] **Step 6: Run tests** — Step 2 command, `$NPM run test-ci`, `$NPM run lint`. Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add projects/planner/src/app/shared
git commit -m "feat: #67 check calculated dives against selected certifications"
```

---

### Task 9: Certification warnings in dive issues (planner)

- [ ] Status

Implements spec §10.

**Files:**
- Modify: `projects/planner/src/app/plan/dive-issues/dive-issues.component.ts`
- Modify: `projects/planner/src/app/plan/dive-issues/dive-issues.component.html`
- Test: `projects/planner/src/app/plan/dive-issues/dive-issues.component.spec.ts`
- Modify: `projects/planner/src/assets/i18n/{en,cs,de,es,fr,ru,zh}.json`
- Modify: `doc/diveinfo.md` (help: "Certification limits" paragraph)

**Interfaces:**
- Consumes: `DiveResults.certificationCheck`, `hasCertificationViolations`, `certificationClosestExceeded`,
  `certificationNoDiveCert`, `diveInfoCalculated` (Task 8); `CertificationCatalog.agencyName`; `GasNames.nameFor`.
- Produces: component members `kinds = ViolationKind`, `closestName: string`, `depth(meters?: number): number`,
  `minutes(seconds?: number): number`, `percent(fraction?: number): number`, `gasName(gas?: GasFraction): string`.

i18n keys (section `diveIssues`), English text in all 7 files:

| Key | Text |
|---|---|
| `certExceedsClosest` | `Plan exceeds your certification. Closest certification:` |
| `certExceeds` | `Plan exceeds your certifications:` |
| `certNoDiveCert` | `Selected certifications cover only breathing gases. Select your diving certification in settings.` |
| `certMaxDepth` | `Max. depth` |
| `certPlanned` | `planned` |
| `certDecoNotAllowed` | `Decompression stops are not allowed` |
| `certMaxDecoTime` | `Max. deco time` |
| `certMaxO2` | `Max. O2` |
| `certMinO2` | `Min. O2` |
| `certHelium` | `Helium is not allowed` |
| `certMaxHe` | `Max. He` |
| `certDecoGas` | `Deco gas not allowed by any selected certification:` |

- [ ] **Step 1: Write the failing test** — extend `dive-issues.component.spec.ts` (keep the existing `should create`):

```ts
    describe('Certification warnings', () => {
        let dive: DiveResults;

        const render = (check: CertificationCheckResult): HTMLElement | null => {
            dive = TestBed.inject(DiveSchedules).selectedResult;
            spyOnProperty(dive, 'diveInfoCalculated').and.returnValue(true);
            dive.updateCertificationCheck(check);
            fixture.detectChanges();
            return fixture.nativeElement.querySelector('#certificationWarning') as HTMLElement | null;
        };

        it('nothing rendered without violations', () => {
            expect(render({ violations: [] })).toBeNull();
        });

        it('renders closest cert header and violation lines', () => {
            const closest = CertificationCatalog.byId('tdi.deco');
            const element = render({
                closest,
                violations: [
                    { kind: ViolationKind.maxDepth, limit: 45, actual: 52 },
                    { kind: ViolationKind.helium, gas: { fO2: 0.21, fHe: 0.35 } },
                    { kind: ViolationKind.decoGas, gas: { fO2: 0.5, fHe: 0 } }
                ]
            });
            const text = element?.textContent ?? '';
            expect(text).toContain('diveIssues.certExceedsClosest');
            expect(text).toContain('SDI/TDI TDI Decompression Procedures');
            expect(text).toContain('diveIssues.certMaxDepth 45 m, diveIssues.certPlanned 52 m');
            expect(text).toContain('diveIssues.certHelium (Helitrox 21/35)');
            expect(text).toContain('diveIssues.certDecoGas EAN50');
        });

        it('deco gas only uses generic header', () => {
            const text = render({
                closest: CertificationCatalog.byId('tdi.deco'),
                violations: [{ kind: ViolationKind.decoGas, gas: { fO2: 1, fHe: 0 } }]
            })?.textContent ?? '';
            expect(text).toContain('diveIssues.certExceeds');
            expect(text).not.toContain('diveIssues.certExceedsClosest');
        });

        it('no dive cert message', () => {
            const text = render({ violations: [{ kind: ViolationKind.noDiveCert }] })?.textContent ?? '';
            expect(text).toContain('diveIssues.certNoDiveCert');
        });

        it('deco time in minutes', () => {
            const text = render({
                closest: CertificationCatalog.byId('padi.tec40'),
                violations: [{ kind: ViolationKind.maxDecoTime, limit: 600, actual: 720 }]
            })?.textContent ?? '';
            expect(text).toContain('diveIssues.certMaxDecoTime 10 min, diveIssues.certPlanned 12 min');
        });
    });
```

Imports: `CertificationCatalog, CertificationCheckResult, ViolationKind` from `scuba-physics`, `DiveResults` from
`../../shared/diveresults`. Gas names come from `GasNames.nameFor` (21/35 → `Helitrox 21/35`, 0.5 → `EAN50`).
Whitespace between interpolations may differ; normalise with `text.replace(/\s+/g, ' ')` before `toContain`.

- [ ] **Step 2: Run to verify failure**

Run: `$NPM run build-lib && $NPM exec -- ng test --project planner --browsers=ChromeHeadless --no-watch --include='**/dive-issues/*.spec.ts'`
Expected: FAIL — `#certificationWarning` not found.

- [ ] **Step 3: Component** — add to `DiveIssuesComponent`:

```ts
    public readonly kinds = ViolationKind;

    public get closestName(): string {
        const closest = this.dive.certificationCheck.closest;
        return closest ? `${CertificationCatalog.agencyName(closest.agency)} ${closest.name}` : '';
    }

    public depth(meters?: number): number {
        return this.units.fromMeters(meters ?? 0);
    }

    public minutes(seconds?: number): number {
        return Precision.round(Time.toMinutes(seconds ?? 0));
    }

    public percent(fraction?: number): number {
        return Precision.round((fraction ?? 0) * 100);
    }

    public gasName(gas?: GasFraction): string {
        return gas ? GasNames.nameFor(gas.fO2, gas.fHe) : '';
    }
```

(imports from `scuba-physics`: `CertificationCatalog, GasFraction, GasNames, Precision, Time, ViolationKind`).

- [ ] **Step 4: Template** — insert after the events `@for` block and before the OTU block, inside `@if (!dive.hasErrors)`:

```html
  @if (dive.diveInfoCalculated && dive.hasCertificationViolations) {
    <div class="alert alert-warning" id="certificationWarning">
      <fa-icon [icon]="warning" class="me-2"></fa-icon>
      @if (dive.certificationNoDiveCert) {
        <span>{{ 'diveIssues.certNoDiveCert' | translate }}</span>
      } @else if (dive.certificationClosestExceeded) {
        <span>{{ 'diveIssues.certExceedsClosest' | translate }} {{ closestName }}</span>
      } @else {
        <span>{{ 'diveIssues.certExceeds' | translate }}</span>
      }
      <ul class="mb-0">
        @for (violation of dive.certificationCheck.violations; track $index) {
          @switch (violation.kind) {
            @case (kinds.maxDepth) {
              <li>{{ 'diveIssues.certMaxDepth' | translate }} {{ depth(violation.limit) | number:'1.0-0' }} {{ units.length }},
                {{ 'diveIssues.certPlanned' | translate }} {{ depth(violation.actual) | number:'1.0-0' }} {{ units.length }}</li>
            }
            @case (kinds.decoNotAllowed) {
              <li>{{ 'diveIssues.certDecoNotAllowed' | translate }}</li>
            }
            @case (kinds.maxDecoTime) {
              <li>{{ 'diveIssues.certMaxDecoTime' | translate }} {{ minutes(violation.limit) }} min,
                {{ 'diveIssues.certPlanned' | translate }} {{ minutes(violation.actual) }} min</li>
            }
            @case (kinds.maxO2) {
              <li>{{ 'diveIssues.certMaxO2' | translate }} {{ percent(violation.limit) }} %,
                {{ 'diveIssues.certPlanned' | translate }} {{ percent(violation.actual) }} % ({{ gasName(violation.gas) }})</li>
            }
            @case (kinds.minO2) {
              <li>{{ 'diveIssues.certMinO2' | translate }} {{ percent(violation.limit) }} %,
                {{ 'diveIssues.certPlanned' | translate }} {{ percent(violation.actual) }} % ({{ gasName(violation.gas) }})</li>
            }
            @case (kinds.helium) {
              <li>{{ 'diveIssues.certHelium' | translate }} ({{ gasName(violation.gas) }})</li>
            }
            @case (kinds.maxHe) {
              <li>{{ 'diveIssues.certMaxHe' | translate }} {{ percent(violation.limit) }} %,
                {{ 'diveIssues.certPlanned' | translate }} {{ percent(violation.actual) }} % ({{ gasName(violation.gas) }})</li>
            }
            @case (kinds.decoGas) {
              <li>{{ 'diveIssues.certDecoGas' | translate }} {{ gasName(violation.gas) }}</li>
            }
          }
        }
      </ul>
    </div>
  }
```

`noDiveCert` deliberately has no `@case` (its message is the header).

- [ ] **Step 5: i18n** — add the keys from the table to `diveIssues` in all 7 files with `jq` (org rule), keeping key
  order and 2-space indent:

```bash
KEYS='{"certExceedsClosest":"Plan exceeds your certification. Closest certification:","certExceeds":"Plan exceeds your certifications:","certNoDiveCert":"Selected certifications cover only breathing gases. Select your diving certification in settings.","certMaxDepth":"Max. depth","certPlanned":"planned","certDecoNotAllowed":"Decompression stops are not allowed","certMaxDecoTime":"Max. deco time","certMaxO2":"Max. O2","certMinO2":"Min. O2","certHelium":"Helium is not allowed","certMaxHe":"Max. He","certDecoGas":"Deco gas not allowed by any selected certification:"}'
for f in projects/planner/src/assets/i18n/*.json; do
  jq --indent 2 --argjson k "$KEYS" '.diveIssues += $k' "$f" > "$f.tmp" && mv "$f.tmp" "$f"
done
git diff --stat projects/planner/src/assets/i18n
```

Expected: each file shows ~12 insertions and 0–1 deletions (trailing comma). If jq reformats unrelated lines (e.g.
escaped unicode or a missing final newline), revert that file and add the keys by hand instead.

- [ ] **Step 6: Help** — append to `doc/diveinfo.md` (issues section) a short paragraph: what the certification warning
  means, that only one selected diving certification must cover depth/deco/deco time/bottom gases while deco gases may
  come from any selected certification, that only verified limits are checked, and that GUE deco limits are
  "unadjusted" DecoPlanner values (spec §5.2).

- [ ] **Step 7: Run tests** — Step 2 command, `$NPM run test-ci`, `$NPM run lint`. Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add projects/planner/src/app/plan/dive-issues projects/planner/src/assets/i18n doc/diveinfo.md
git commit -m "feat: #67 show certification limit warnings in dive issues"
```

---

### Task 10: Certifications settings card (planner)

- [ ] Status

Implements spec §6.

**Files:**
- Create: `projects/planner/src/app/shared/certifications.service.ts`
- Test: `projects/planner/src/app/shared/certifications.service.spec.ts`
- Modify: `projects/planner/src/app/app.config.ts` (`SERVICES`: add `CertificationsService`)
- Modify: `projects/planner/src/app/app-settings/app-settings.component.{ts,html}`
- Test: `projects/planner/src/app/app-settings/app-settings.component.spec.ts`
- Modify: `projects/planner/src/assets/i18n/*.json` (section `settings`)
- Modify: `doc/settings.md` (new `## Certifications` section)

**Interfaces:**
- Consumes: `CertificationCatalog`, `EffectiveCapabilities`, `Capabilities` (Tasks 1, 5),
  `ApplicationSettingsService.certifications/hideBeyondCertifications` (Task 7).
- Produces (`@Injectable() CertificationsService`, ctor `(appSettings: ApplicationSettingsService)`):
  - `capabilitiesFor(ids: string[]): Capabilities`
  - `toggled(ids: string[], id: string, selected: boolean): string[]` (catalog order, no duplicates)
  - Task 11/12 add `showHelium` and `standardGases`.

i18n keys (section `settings`):

| Key | Text |
|---|---|
| `certificationsCardTitle` | `Certifications` |
| `certificationsHint` | `Select all your certifications. Calculated plans are checked against them.` |
| `gasOnlyHint` | `nitrox only, combine with a diving certification` |
| `hideBeyondCertificationsLabel` | `Hide features beyond my certifications` |
| `mostPermissive` | `Most permissive:` |
| `maxDepth` | `max.` |
| `noDepthLimit` | `no depth limit` |
| `decoAllowed` | `deco` |
| `noDeco` | `no deco` |
| `o2UpTo` | `O2 up to` |
| `anyO2` | `any O2` |
| `helium` | `helium` |
| `noHelium` | `no helium` |
| `certificationsDisclaimer` | `Values come from published agency material and may be out of date. Your instructor's and agency's standards always win. Limits that could not be verified are not checked.` |

- [ ] **Step 1: Write the failing service test** — `certifications.service.spec.ts`:

```ts
import { TestBed } from '@angular/core/testing';
import { ApplicationSettingsService } from './ApplicationSettings';
import { UnitConversion } from './UnitConversion';
import { CertificationsService } from './certifications.service';

describe('CertificationsService', () => {
    let sut: CertificationsService;

    beforeEach(() => {
        TestBed.configureTestingModule({ providers: [CertificationsService, ApplicationSettingsService, UnitConversion] });
        sut = TestBed.inject(CertificationsService);
    });

    it('capabilities of selection', () => {
        expect(sut.capabilitiesFor(['ssi.ow']).maxDepth).toBe(18);
    });

    it('toggle on keeps catalog order', () => {
        expect(sut.toggled(['tdi.deco'], 'padi.ow', true)).toEqual(['padi.ow', 'tdi.deco']);
    });

    it('toggle on twice does not duplicate', () => {
        expect(sut.toggled(['padi.ow'], 'padi.ow', true)).toEqual(['padi.ow']);
    });

    it('toggle off removes', () => {
        expect(sut.toggled(['padi.ow', 'tdi.deco'], 'padi.ow', false)).toEqual(['tdi.deco']);
    });
});
```

- [ ] **Step 2: Write the failing component tests** — extend `AppSettingsPage` and add specs in
  `app-settings.component.spec.ts` (provide `CertificationsService` in the `TestBed` providers; reuse the existing
  setup):

```ts
    // AppSettingsPage additions
    public certCheckbox(id: string): HTMLInputElement {
        return this.fixture.debugElement.query(By.css(`[id="cert-${id}"]`)).nativeElement as HTMLInputElement;
    }

    public get hideBeyondSwitch(): HTMLInputElement {
        return this.fixture.debugElement.query(By.css('#hideBeyondCertifications')).nativeElement as HTMLInputElement;
    }
```

```ts
    describe('Certifications', () => {
        it('lists every catalog certification', () => {
            CertificationCatalog.all.forEach(c => expect(page.certCheckbox(c.id)).withContext(c.id).toBeTruthy());
        });

        it('use applies selected certifications and hide switch', inject([ApplicationSettingsService],
            (appSettings: ApplicationSettingsService) => {
                page.certCheckbox('padi.aow').click();
                page.certCheckbox('padi.ean').click();
                page.hideBeyondSwitch.click();
                page.useButton.click();
                expect(appSettings.certifications).toEqual(['padi.aow', 'padi.ean']);
                expect(appSettings.hideBeyondCertifications).toBeFalse();
            }));

        it('reset to default clears selection after use', inject([ApplicationSettingsService],
            (appSettings: ApplicationSettingsService) => {
                appSettings.certifications = ['padi.ow'];
                appSettings.hideBeyondCertifications = false;
                component.ngOnInit();
                fixture.detectChanges();
                page.resetToDefault.click();
                page.useButton.click();
                expect(appSettings.certifications).toEqual([]);
                expect(appSettings.hideBeyondCertifications).toBeTrue();
            }));

        it('use triggers recalculation of all dives', inject([ReloadDispatcher],
            (dispatcher: ReloadDispatcher) => {
                const spy = spyOn(dispatcher, 'sendSetSimple');
                page.certCheckbox('padi.ow').click();
                page.useButton.click();
                expect(spy).toHaveBeenCalled();
            }));

        it('shows most permissive summary for current form selection', () => {
            page.certCheckbox('ssi.ow').click();
            fixture.detectChanges();
            const text = (fixture.nativeElement as HTMLElement).querySelector('#certificationsSummary')?.textContent ?? '';
            expect(text).toContain('settings.mostPermissive');
            expect(text).toContain('18');
            expect(text).toContain('settings.noDeco');
            expect(text).toContain('settings.noHelium');
        });
    });
```

(Use the existing `page`, `component`, `fixture` variable names in that spec; import `CertificationCatalog` from
`scuba-physics`. The recalculation test covers Review Focus #5: `use()` → `sendSetSimple` recalculates all dives, so
the warning disappears when certs are cleared.)

- [ ] **Step 3: Run to verify failure**

Run: `$NPM run build-lib && $NPM exec -- ng test --project planner --browsers=ChromeHeadless --no-watch --include='**/{certifications.service,app-settings.component}.spec.ts'`
Expected: FAIL — module `./certifications.service` not found.

- [ ] **Step 4: Implement `CertificationsService`**

```ts
import { Injectable } from '@angular/core';
import { Capabilities, CertificationCatalog, EffectiveCapabilities } from 'scuba-physics';
import { ApplicationSettingsService } from './ApplicationSettings';

/** UI side of certifications: selection helpers and capabilities for hiding. */
@Injectable()
export class CertificationsService {
    constructor(private appSettings: ApplicationSettingsService) {
    }

    public capabilitiesFor(ids: string[]): Capabilities {
        return EffectiveCapabilities.fromCerts(CertificationCatalog.byIds(ids));
    }

    public toggled(ids: string[], id: string, selected: boolean): string[] {
        const withoutId = ids.filter(i => i !== id);
        const next = selected ? [...withoutId, id] : withoutId;
        return CertificationCatalog.byIds(next).map(c => c.id);
    }
}
```

Register `CertificationsService` in `app.config.ts` `SERVICES` next to `ApplicationSettingsService`.

- [ ] **Step 5: Component** — `AppSettingsComponent`:
  - inject `private certifications: CertificationsService`;
  - form type gains `certifications: FormControl<string[]>; hideBeyondCertifications: FormControl<boolean>;`;
  - `ngOnInit` group adds `certifications: [this.appSettings.certifications]` and
    `hideBeyondCertifications: [this.appSettings.hideBeyondCertifications, [Validators.required]]`;
  - `use()` adds (before `this.units.imperialUnits = …`):

```ts
        this.appSettings.certifications = newValues.certifications ?? [];
        this.appSettings.hideBeyondCertifications = Boolean(newValues.hideBeyondCertifications);
```

  - `resetToDefault()` patch adds `certifications: [], hideBeyondCertifications: true`;
  - members:

```ts
    public readonly agencies = CertificationCatalog.agencies();

    public get capabilities(): Capabilities {
        return this.certifications.capabilitiesFor(this.selectedCertifications);
    }

    public get selectedCertifications(): string[] {
        return this.settingsForm.controls.certifications.value;
    }

    public certificationsOf(agency: Agency): Certification[] {
        return CertificationCatalog.byAgency(agency);
    }

    public agencyName(agency: Agency): string {
        return CertificationCatalog.agencyName(agency);
    }

    public isCertificationSelected(id: string): boolean {
        return this.selectedCertifications.includes(id);
    }

    public certificationChanged(id: string, selected: boolean): void {
        const ids = this.certifications.toggled(this.selectedCertifications, id, selected);
        this.settingsForm.controls.certifications.setValue(ids);
    }

    public maxDepthDisplay(meters: number): number {
        return Precision.round(this.units.fromMeters(meters));
    }

    public o2Percent(fraction: number): number {
        return Precision.round(fraction * 100);
    }
```

- [ ] **Step 6: Template** — new card after the "Ignored issues" card, inside the `<form>`:

```html
        <div class="col col-12 col-sm-7 col-lg-5 col-xl-4 col-xxl-3 mt-3">
            <div class="card">
                <app-card-header
                    [cardTitle]="'settings.certificationsCardTitle' | translate"
                    [headerIcon]="diverIcon"
                    helpDocument="settings">
                </app-card-header>
                <div class="card-body">
                    <p class="small">{{ 'settings.certificationsHint' | translate }}</p>
                    @for (agency of agencies; track agency) {
                        <h6 class="mt-3">{{ agencyName(agency) }}</h6>
                        @for (cert of certificationsOf(agency); track cert.id) {
                            <div class="form-check">
                                <input type="checkbox" class="form-check-input" [id]="'cert-' + cert.id"
                                       [checked]="isCertificationSelected(cert.id)"
                                       (change)="certificationChanged(cert.id, $any($event.target).checked)" />
                                <label class="form-check-label" [for]="'cert-' + cert.id">{{ cert.name }}
                                    @if (cert.gasOnly) {
                                        <small class="text-muted">({{ 'settings.gasOnlyHint' | translate }})</small>
                                    }
                                </label>
                            </div>
                        }
                    }
                    @if (selectedCertifications.length > 0) {
                        <p class="mt-3 mb-1" id="certificationsSummary">
                            {{ 'settings.mostPermissive' | translate }}
                            @if (capabilities.maxDepth !== undefined) {
                                {{ 'settings.maxDepth' | translate }} {{ maxDepthDisplay(capabilities.maxDepth) }} {{ units.length }},
                            } @else {
                                {{ 'settings.noDepthLimit' | translate }},
                            }
                            {{ (capabilities.decoAllowed ? 'settings.decoAllowed' : 'settings.noDeco') | translate }},
                            @if (capabilities.maxO2 !== undefined) {
                                {{ 'settings.o2UpTo' | translate }} {{ o2Percent(capabilities.maxO2) }} %,
                            } @else {
                                {{ 'settings.anyO2' | translate }},
                            }
                            {{ (capabilities.heliumAllowed ? 'settings.helium' : 'settings.noHelium') | translate }}
                        </p>
                    }
                    <div class="form-check form-switch mt-3">
                        <input type="checkbox" class="form-check-input" id="hideBeyondCertifications"
                               formControlName="hideBeyondCertifications" mdbCheckbox />
                        <label class="custom-control-label" for="hideBeyondCertifications">{{ 'settings.hideBeyondCertificationsLabel' | translate }}</label>
                    </div>
                    <p class="small text-muted mt-3 mb-0">{{ 'settings.certificationsDisclaimer' | translate }}</p>
                </div>
            </div>
        </div>
```

If `$any(...)` is rejected by template lint, add a thin handler `certificationToggled(id: string, event: Event)` that
reads `(event.target as HTMLInputElement).checked` and calls `certificationChanged`.

- [ ] **Step 7: i18n** — same `jq` loop as Task 9 Step 5 with `.settings += $k` and the keys from the table above.

- [ ] **Step 8: Help** — add `## Certifications` to `doc/settings.md` (before `## Action buttons`): selecting certs,
  gas-only (nitrox) certs need a diving cert, the "most permissive" summary, the hide switch (and that fields already
  holding a value stay visible), the disclaimer text, and that changes apply after `Use`.

- [ ] **Step 9: Run tests** — Step 3 command, `$NPM run test-ci` (fix any spec that now fails with
  `NullInjectorError: No provider for CertificationsService` by adding it to that spec's providers), `$NPM run lint`.
  Expected: PASS.

- [ ] **Step 10: Commit**

```bash
git add projects/planner/src/app projects/planner/src/assets/i18n doc/settings.md
git commit -m "feat: #67 certifications settings card"
```

---

### Task 11: Hide helium inputs beyond certifications (planner)

- [ ] Status

Implements spec §7 row `heliumAllowed === false` and §8 (hiding inside the active view, only with the switch on).

**Files:**
- Modify: `projects/planner/src/app/shared/certifications.service.ts`
- Test: `projects/planner/src/app/shared/certifications.service.spec.ts`
- Modify: `projects/planner/src/app/plan/tanks-complex/tanks-complex.component.{ts,html}`
- Test: `projects/planner/src/app/plan/tanks-complex/tanks-complex.component.spec.ts`

**Interfaces:**
- Consumes: `ApplicationSettingsService.certifications/hideBeyondCertifications`, `CertificationsService.capabilitiesFor`.
- Produces: `CertificationsService.hidingActive: boolean` (certs selected and switch on),
  `CertificationsService.showHelium(tanks: { he: number }[]): boolean`; `TanksComplexComponent.heliumVisible: boolean`.

- [ ] **Step 1: Write the failing service tests** — append:

```ts
    describe('Helium visibility', () => {
        let appSettings: ApplicationSettingsService;
        const noHe = [{ he: 0 }];

        beforeEach(() => {
            appSettings = TestBed.inject(ApplicationSettingsService);
        });

        it('visible without certifications', () => {
            expect(sut.showHelium(noHe)).toBeTrue();
        });

        it('hidden when no selected cert allows helium', () => {
            appSettings.certifications = ['ssi.aow', 'ssi.ean'];
            expect(sut.showHelium(noHe)).toBeFalse();
        });

        it('visible when hide switch is off', () => {
            appSettings.certifications = ['ssi.aow'];
            appSettings.hideBeyondCertifications = false;
            expect(sut.showHelium(noHe)).toBeTrue();
        });

        it('visible when a tank already contains helium', () => {
            appSettings.certifications = ['ssi.aow'];
            expect(sut.showHelium([{ he: 0 }, { he: 35 }])).toBeTrue();
        });

        it('visible when any cert allows helium', () => {
            appSettings.certifications = ['ssi.aow', 'tdi.trimix'];
            expect(sut.showHelium(noHe)).toBeTrue();
        });
    });
```

- [ ] **Step 2: Write the failing component tests** — append to `tanks-complex.component.spec.ts` (add
  `CertificationsService` to its providers; use the spec's existing `fixture`/`component` names):

```ts
    describe('Certifications hide helium', () => {
        const heInputs = (): number => fixture.debugElement.queryAll(By.css('[id^="heItem-"]')).length;

        it('He inputs shown without certifications', () => {
            expect(heInputs()).toBeGreaterThan(0);
        });

        it('He inputs hidden for nitrox-only certifications', inject([ApplicationSettingsService],
            (appSettings: ApplicationSettingsService) => {
                appSettings.certifications = ['ssi.aow', 'ssi.ean'];
                fixture.detectChanges();
                expect(heInputs()).toBe(0);
            }));

        it('He inputs stay visible when a tank already has helium', inject([ApplicationSettingsService, DiveSchedules],
            (appSettings: ApplicationSettingsService, schedules: DiveSchedules) => {
                schedules.selected.tanksService.firstTank.tank.he = 35;
                appSettings.certifications = ['ssi.aow'];
                fixture.detectChanges();
                expect(heInputs()).toBeGreaterThan(0);
            }));
    });
```

(If `tanksService.firstTank` differs upstream, use `tanks[0].tank.he` via `component.tanks[0].tank.he = 35`.)

- [ ] **Step 3: Run to verify failure**

Run: `$NPM run build-lib && $NPM exec -- ng test --project planner --browsers=ChromeHeadless --no-watch --include='**/{certifications.service,tanks-complex.component}.spec.ts'`
Expected: FAIL — `showHelium` is not a function / He inputs still rendered.

- [ ] **Step 4: Service**

```ts
    /** Hiding applies only when certs are selected and the hide switch is on */
    public get hidingActive(): boolean {
        return this.appSettings.hideBeyondCertifications && this.appSettings.certifications.length > 0;
    }

    private get capabilities(): Capabilities {
        return this.capabilitiesFor(this.appSettings.certifications);
    }

    /** Never hides helium already used by a tank */
    public showHelium(tanks: { he: number }[]): boolean {
        if (!this.hidingActive || tanks.some(t => t.he > 0)) {
            return true;
        }

        return this.capabilities.heliumAllowed;
    }
```

(keep public members before private ones if member-ordering lint requires it).

- [ ] **Step 5: Component** — inject `private certifications: CertificationsService` and add:

```ts
    public get heliumVisible(): boolean {
        return this.certifications.showHelium(this.tanks);
    }
```

- [ ] **Step 6: Template** (`tanks-complex.component.html`):
  - Mobile accordion: wrap the whole `heItemB-{{ i }}` column `<div class="col col-12 col-sm-6 …">` in
    `@if (heliumVisible) { … }`.
  - Desktop header: wrap `<div class="col col-2 m-0 px-1">{{ 'tanksComplex.he' | translate }} [%]</div>` in
    `@if (heliumVisible)`, and make the O2 header/cell width absorb the He column (12-column row stays full):

    Use these exact bindings on both the O2 header `div` and the O2 cell `div` (replacing `[class.col-4]="!units.imperialUnits"`):

```html
     [class.col-4]="(!units.imperialUnits && heliumVisible) || (units.imperialUnits && !heliumVisible)"
     [class.col-6]="!units.imperialUnits && !heliumVisible"
```

  - Desktop row: wrap the `heItem-{{ i }}` cell `div` in `@if (heliumVisible)`.
  - Validation messages: wrap the `gasHeInvalid(i)` `<small>` in `@if (heliumVisible && gasHeInvalid(i))`.
  - Both `app-oxygen-dropdown` usages: `[showTrimixGases]="heliumVisible"` (spec §7: falls back to nitrox names and
    `ranges.nitroxOxygen`).

  The form control `tankHe` stays in the form group (value 0), only its input is not rendered.

- [ ] **Step 7: Run tests** — Step 3 command, `$NPM run test-ci` (add `CertificationsService` to providers of any spec
  failing with `NullInjectorError`: `grep -rln "TanksComplexComponent" projects/planner/src --include=*.spec.ts`),
  `$NPM run lint`. Expected: PASS. Manually check desktop and mobile widths with `$NPM start` (metric + imperial,
  certs on/off) — row stays 12 columns, no wrap.

- [ ] **Step 8: Commit**

```bash
git add projects/planner/src/app
git commit -m "feat: #67 hide helium inputs beyond certifications"
```

---

### Task 12: Filter standard gases beyond certifications (planner)

- [ ] Status

Implements spec §7 rows `minO2`, `maxO2`, `maxO2 === 0.21` (D12): the standard-gas dropdown lists only gases some
selected cert allows; the O2 input stays visible and unclamped.

**Files:**
- Modify: `projects/planner/src/app/shared/certifications.service.ts` (+ spec)
- Modify: `projects/planner/src/app/controls/oxygen-dropdown/oxygen-dropdown.component.ts` (+ spec)
- Modify: `projects/planner/src/app/controls/oxygen/oxygen.component.{ts,html}`
- Modify: `projects/planner/src/app/plan/tanks-complex/tanks-complex.component.{ts,html}`
- Modify: `projects/planner/src/app/plan/tanks-simple/tanks-simple.component.{ts,html}` (+ spec)

**Interfaces:**
- Consumes: `EffectiveCapabilities.allowsGas`, `StandardGases.allNames/nitroxNames/byName`, `hidingActive` (Task 11).
- Produces: `CertificationsService.standardGases(showTrimix: boolean): string[]`;
  `OxygenDropDownComponent` / `OxygenComponent` `@Input() gasNames?: string[]` (when set, replaces the default list).
  Calculators don't pass `gasNames`, so they stay unfiltered (spec §7).

- [ ] **Step 1: Write the failing tests**

Service (append to `certifications.service.spec.ts`):

```ts
    describe('Standard gases', () => {
        let appSettings: ApplicationSettingsService;

        beforeEach(() => {
            appSettings = TestBed.inject(ApplicationSettingsService);
        });

        it('all names without certifications', () => {
            expect(sut.standardGases(true)).toEqual(StandardGases.allNames());
            expect(sut.standardGases(false)).toEqual(StandardGases.nitroxNames());
        });

        it('air only certification keeps only air', () => {
            appSettings.certifications = ['ssi.ow'];
            expect(sut.standardGases(false)).toEqual([GasNames.airName]);
        });

        it('max O2 40 % drops EAN50 and oxygen', () => {
            appSettings.certifications = ['ssi.aow', 'ssi.ean40'];
            const names = sut.standardGases(false);
            expect(names).toContain('EAN32');
            expect(names).not.toContain('EAN50');
            expect(names).not.toContain(GasNames.oxygenName);
        });

        it('normoxic trimix cert drops hypoxic mixes', () => {
            appSettings.certifications = ['tdi.trimix'];
            const names = sut.standardGases(true);
            expect(names).toContain('Trimix 18/45');
            expect(names).not.toContain('Trimix 15/55');
        });

        it('hide switch off keeps all names', () => {
            appSettings.certifications = ['ssi.ow'];
            appSettings.hideBeyondCertifications = false;
            expect(sut.standardGases(true)).toEqual(StandardGases.allNames());
        });
    });
```

Dropdown (append to `oxygen-dropdown.component.spec.ts`):

```ts
    it('uses provided gas names instead of defaults', () => {
        component.gasNames = ['Air', 'EAN32'];
        expect(component.standardGases).toEqual(['Air', 'EAN32']);
    });

    it('defaults to nitrox names without gas names', () => {
        component.gasNames = undefined;
        component.showTrimixGases = false;
        expect(component.standardGases).toEqual(StandardGases.nitroxNames());
    });
```

Tanks simple (append to `tanks-simple.component.spec.ts`, add `CertificationsService` to providers):

```ts
    it('standard gas list follows certifications', inject([ApplicationSettingsService],
        (appSettings: ApplicationSettingsService) => {
            appSettings.certifications = ['ssi.ow'];
            expect(component.standardGases).toEqual([GasNames.airName]);
        }));
```

- [ ] **Step 2: Run to verify failure**

Run: `$NPM run build-lib && $NPM exec -- ng test --project planner --browsers=ChromeHeadless --no-watch --include='**/{certifications.service,oxygen-dropdown.component,tanks-simple.component}.spec.ts'`
Expected: FAIL — `standardGases` / `gasNames` missing.

- [ ] **Step 3: Service**

```ts
    public standardGases(showTrimix: boolean): string[] {
        const names = showTrimix ? StandardGases.allNames() : StandardGases.nitroxNames();
        if (!this.hidingActive) {
            return names;
        }

        const capabilities = this.capabilities;
        return names.filter(name => {
            const gas = StandardGases.byName(name);
            return gas !== null && EffectiveCapabilities.allowsGas(capabilities, gas);
        });
    }
```

(`Gas` exposes `fO2`/`fHe`, so it satisfies `GasFraction` structurally.)

- [ ] **Step 4: Dropdown + oxygen** — `OxygenDropDownComponent`:

```ts
    /** When set, replaces the default standard gas list (filtered by certifications) */
    @Input() public gasNames?: string[];

    public get standardGases(): string[] {
        if (this.gasNames) {
            return this.gasNames;
        }

        if (this.showTrimixGases) {
            return StandardGases.allNames();
        }

        return StandardGases.nitroxNames();
    }
```

`OxygenComponent`: `@Input() public gasNames?: string[];` and in its template add `[gasNames]="gasNames"` to
`app-oxygen-dropdown`.

- [ ] **Step 5: Plan components**
  - `TanksComplexComponent`: `public get standardGases(): string[] { return this.certifications.standardGases(this.heliumVisible); }`
    and `[gasNames]="standardGases"` on both `app-oxygen-dropdown` usages.
  - `TanksSimpleComponent`: inject `private certifications: CertificationsService`,
    `public get standardGases(): string[] { return this.certifications.standardGases(false); }`, and
    `[gasNames]="standardGases"` on `<app-oxygen …>` in `tanks-simple.component.html`.

- [ ] **Step 6: Run tests** — Step 2 command, `$NPM run test-ci` (add `CertificationsService` to providers of
  any newly failing spec, e.g. dashboard/plan tabs that render tanks), `$NPM run lint`. Expected: PASS. Manual check via
  `$NPM start`: SSI OW selected → dropdown shows only Air; switch off → full list; NDL calculator unchanged.

- [ ] **Step 7: Commit**

```bash
git add projects/planner/src/app
git commit -m "feat: #67 filter standard gases beyond certifications"
```

---

## Spec coverage

| Spec | Task |
|---|---|
| §3, §3.1 catalog, D3/D4/D5/D9/D10/D13/D15 | 1 |
| §4 rule, gasAllowed, E1/E5/E7/E9, boundaries | 2 |
| §4 reporting, closest, E2–E4/E6/E8/E10/E11 | 3 |
| §5.1, §5.2, D2/D14 | 4 |
| §7 union, D12 | 5, 11, 12 |
| §5 option B, worker DTO, D7 | 6, 8 |
| §9 persistence | 7 |
| §10 warnings UX, badge | 8, 9 |
| §6 settings card, D8, D11 | 10 |
| §7/§8 hiding | 11, 12 |
| D16 i18n | 9, 10 |
| D17 no ppO2, D18 no deco-gas count | 1 (model has no fields), 2 (no kinds), 11/12 (add-tank untouched) |
| §11 E2E none | — |
