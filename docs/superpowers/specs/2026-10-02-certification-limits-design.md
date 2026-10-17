# Certification limits — design spec

> **Approved 2026-10-13.** Implementation plan: [`../plans/2026-10-13-certification-limits.md`](../plans/2026-10-13-certification-limits.md).
> Issue: jirkapok/GasPlanner#67 "Certification limits should be configurable".
> Companion research: [`2026-10-02-certification-catalog-research.md`](2026-10-02-certification-catalog-research.md).
> Revised 2026-10-13: all decisions D1–D18 final, see §13. Enforced catalog values in §3.1. No open questions.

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
  - One selected dive cert must cover the whole dive; deco gases may be permitted by any selected cert, bottom-gas
    composition additionally by gas-only (nitrox) certs (§4, §13 D1, D5).
  - Deco time = mandatory decompression stop time, excluding the safety stop and ascent travel (§5.2, §13 D2).
  - Only verified catalog values are enforced; unverified ones are omitted (= no limit) (§3, §13 D3).
  - Where an agency publishes both a training and a certified/recommended depth, the certified one is used (§13 D4).
  - Proceed to planning without waiting for upstream acceptance; it is raised in the PR (§13 D6, §15).
  - New user-facing text uses `ngx-translate` keys in `en.json`, with the English text also added to every other
    locale file as fallback (§13 D16).
  - No agency ppO2 checks: ppO2 stays with the existing per-dive max ppO2 settings and high-ppO2 events (§13 D17).
  - No deco-gas counts in v1: `maxDecoGases` is dropped — no stage-count warnings, add-tank button never hidden by
    certs (§13 D18).

### Assumptions

- Limits are advisory. The planner never refuses to calculate and never mutates a plan to fit a cert.
- No certs selected ⇒ exactly today's behaviour (no warnings, nothing hidden).
- CCR is out of scope. Upstream 0.10.0 has a CCR breathing model in `scuba-physics` (stage 1), but the planner UI
  still plans OC only; certs are checked against the OC plan.
- When an agency publishes **only** a course/training max depth (TDI's "approximate those of training" rule, SSI
  Decompression Diving, SDI Advanced Adventure), that depth is used as the limit (§13 D9).

## 2. Glossary

| Term | Meaning |
|---|---|
| Cert | One catalog entry, e.g. `PADI Tec 45`. Identified by a stable string id `padi.tec45`. |
| Limits | Per-cert constraint values (`maxDepth`, `decoAllowed`, `maxDecoTime`, `maxDecoTimeBackGasOnly`, `maxO2`, `minO2`, `heliumAllowed`, `maxHe`). `undefined` = agency imposes no limit, or no verified value exists (D3). No ppO2 (D17) or deco-gas count (D18) fields. |
| Gas limits | The subset `maxO2`, `minO2`, `heliumAllowed`, `maxHe` — what a cert says about a gas's composition. |
| Bottom gas | Any gas breathed in a **user-defined** segment of the plan (bottom, travel, multi-level gases). |
| Deco gas | A gas first breathed in an **algorithm-generated** ascent segment, i.e. never breathed in a user-defined segment. |
| Deco time | Total mandatory decompression stop time excl. safety stop and ascent travel (§5.2). |
| Gas-only cert | A cert that grants gas permissions only, no depth/deco (`gasOnly: true`): `padi.ean`, `ssi.ean`, `ssi.ean40`, `tdi.ean`. Never covers a dive (§13 D5). |
| Dive cert | Any cert that is not gas-only. |
| Covering cert | A selected dive cert C that satisfies all dive-level limits, with every bottom gas allowed by C or a selected gas-only cert (§4). |
| Bottom gas pool | C + all selected gas-only certs, used to check each bottom gas's composition (§4). |
| Deco gas pool | All selected certs, used only to check each deco gas's composition against gas limits (§4). |
| Capabilities | Boolean/numeric UI gates derived from the selected certs (§7). |
| Violation | One limit broken by a calculated dive, e.g. `{ kind: maxDepth, limit: 30, actual: 42 }`. |

## 3. Catalog data model (scuba-physics)

New folder `projects/scuba-physics/src/lib/certifications/`, exported from `public-api.ts`. Pure data + pure
functions, no Angular. Lives in the library because it is domain logic (CLAUDE.md: "push logic into scuba-physics").

```ts
export enum Agency { padi = 'padi', ssi = 'ssi', tdiSdi = 'tdi', gue = 'gue' }

/** All values metric, fractions for gases. undefined = not limited, or no verified value (D3). */
export interface CertificationLimits {
    // dive-level limits: checked against the covering cert only (§4)
    maxDepth?: number;          // m, certified/recommended depth (D4)
    decoAllowed?: boolean;      // false = no-stop diving only
    maxDecoTime?: number;       // s of mandatory stop time (excl. safety stop), see §5.2
    maxDecoTimeBackGasOnly?: number; // s; stricter limit when no deco gas is used (PADI Tec 40 2023: 10 vs 15 min)
    // no ppO2 fields (D17) and no deco-gas count (D18)

    // gas limits: bottom gases vs covering cert, deco gases vs the pool (§4)
    maxO2?: number;             // highest fO2 allowed (e.g. 0.4, 1)
    minO2?: number;             // lowest fO2 allowed (hypoxic limit), e.g. 0.18
    heliumAllowed?: boolean;    // false = no He. Independent of decoAllowed (GUE Rec 2: triox 30/30, no deco)
    maxHe?: number;             // highest fHe allowed (PADI Tec 40 trimix option 0.35, Tec 50 0.40)
}

/** One source URL per defined limit (D3). Keys exactly match the defined keys of `limits`. */
export type CertificationSources = { [K in keyof CertificationLimits]?: string };

export interface Certification {
    id: string;                 // 'padi.tec45' — persisted, never renamed
    agency: Agency;
    name: string;               // display name as the agency spells it, e.g. 'Tec 45'
    level: number;              // ordering inside the agency ladder (UI sorting, closest-cert tie-break)
    edition: string;            // standards edition the values come from, e.g. 'GUE v10.2', 'SSI EMS 2024', 'TDI v0126'
    gasOnly?: boolean;          // true = grants gas permissions only, never covers a dive (D5); dive-level limits unset
    limits: CertificationLimits;
    sources: CertificationSources; // maintainers only, not shown in UI
}

export class CertificationCatalog {
    public static readonly all: Certification[];
    public static byId(id: string): Certification | undefined;
    public static byAgency(agency: Agency): Certification[];   // ordered by level
}
```

Notes:

- **Verified values only (D3).** A limit is set only when the research doc marks it **V**. UNVERIFIED, conflicting,
  "implied" and interpreted values are left out, i.e. the cert does not limit that field. Every defined limit carries
  the URL it was verified from in `sources` under the same key. Adding a value later = add the limit + its source.
- **Certified over training depth (D4).** PADI OW 18 m / AOW 30 m ("trained to", the recommended limits), SSI
  recommended depths, SDI OW 18 m certified. Training-only numbers are not used when a certified/recommended limit
  (or an explicit "no limit", e.g. SSI XR deco time "no cert cap") exists.
- **Enumerated gases.** When a verified source lists the permitted gases (e.g. "air", "air / nitrox"), the limits
  that list implies are treated as verified: "air" ⇒ `maxO2 = 0.21` + `heliumAllowed = false`; a list without
  trimix ⇒ `heliumAllowed = false`; a list of specific trimix mixes ⇒ `maxHe` = highest He in the list. Nothing else
  is derived.
- **One `maxO2` per cert.** The model has no separate bottom vs deco O2 limit. Where a cert allows a richer deco gas
  than its bottom gas (TDI Extended Range "air bottom, nitrox/O2 deco"), `maxO2` is the deco ceiling; the bottom-gas
  restriction is not enforced (§13 D15).
- Each entry encodes only what **that** cert grants. Gas permissions granted by a different cert reach the check
  through the gas pools (§4: deco gases from any cert, bottom gases from gas-only certs), not by copying them into the
  entry. Gas-only entries (`gasOnly: true`, D5) define gas limits only.
- Agency names are proper nouns, not translated; cert display names stay in the catalog (they are brand names, which
  is compatible with the CLAUDE.md "user-facing text in templates" rule because they are data, not UI copy).
  Limit-kind labels, warning text and all other new UI copy go through the existing `ngx-translate` JSON files
  (`projects/planner/src/assets/i18n/*.json`), like all other dive-issues text today: keys added to `en.json` and the
  same English text added under the same keys to `cs`, `de`, `es`, `fr`, `ru`, `zh` as fallback (§13 D16).
- GUE Fundamentals is omitted (a rating/prerequisite, not a depth cert).

### 3.1 Enforced limits after D3/D4

`–` = not enforced (no limit, or no verified value). Depth in m, deco time in min, gases as fractions. Verified
agency ppO2 values and deco-gas/stage counts from the research doc are deliberately not modelled (D17, D18).

| Id | Cert | Depth | Deco | Deco time | O2 | He |
|---|---|---|---|---|---|---|
| `padi.ow` | Open Water | 18 | no | – | – | – |
| `padi.aow` | Advanced Open Water | 30 | no | – | – | – |
| `padi.deep` | Deep | 40 | no | – | ≤ 0.21 | no |
| `padi.ean` | Enriched Air (gas-only) | – | – | – | ≤ 0.40 | no |
| `padi.tec40` | Tec 40 | 40 | yes | 15 (10 back gas only) | 0.21–0.50 | ≤ 0.35 |
| `padi.tec45` | Tec 45 | 45 | yes | – | – | – |
| `padi.tec50` | Tec 50 | 50 | yes | – | ≤ 1.0 | ≤ 0.40 |
| `padi.trimix65` | Tec Trimix 65 | 65 | yes | – | 0.18–1.0 | yes |
| `padi.trimix` | Tec Trimix | 90 | yes | – | – | yes |
| `ssi.ow` | Open Water | 18 | no | – | ≤ 0.21 | no |
| `ssi.aow` | Advanced Open Water | 30 | no | – | ≤ 0.21 | no |
| `ssi.deep` | Deep Diving | 40 | no | – | – | no |
| `ssi.ean` | Enriched Air Nitrox (gas-only) | – | – | – | ≤ 0.32 | no |
| `ssi.ean40` | Nitrox 40 (gas-only) | – | – | – | ≤ 0.40 | no |
| `ssi.deco` | Decompression Diving | 40 † | yes | 15 | ≤ 0.40 | no |
| `ssi.ern` | Extended Range Nitrox | 40 | yes | 15 | ≤ 1.0 | no |
| `ssi.er` | Extended Range | 45 | yes | 25 | ≤ 1.0 | no |
| `ssi.ertx` | Extended Range Trimix | 45 | yes | 25 | 0.21–1.0 | yes |
| `ssi.ter` | Technical Extended Range | 50 | yes | – | ≤ 1.0 | no |
| `ssi.tertx` | TER Trimix | 60 | yes | – | 0.18–1.0 | yes |
| `ssi.hypoxic` | Hypoxic Trimix | 100 ‡ | yes | – | ≤ 1.0 | yes |
| `sdi.ow` | SDI Open Water | 18 | no | – | ≤ 0.21 | no |
| `sdi.adv` | SDI Advanced Adventure | 30 † | no | – | – | – |
| `sdi.deep` | SDI Deep | 40 | no | – | – | – |
| `tdi.ean` | TDI Nitrox (gas-only) | – | – | – | 0.22–0.40 | no |
| `tdi.advean` | TDI Advanced Nitrox | 40 | no | – | 0.21–1.0 | no |
| `tdi.deco` | TDI Decompression Procedures | 45 | yes | – | – | no |
| `tdi.er` | TDI Extended Range | 55 | yes | – | ≤ 1.0 | no |
| `tdi.trimix` | TDI Trimix | 60 | yes | – | 0.18–1.0 | yes |
| `tdi.advtrimix` | TDI Advanced Trimix | 100 | yes | – | ≤ 1.0 | yes |
| `gue.rec1` | Open Water (Rec 1) | 21 | no | – | – | no |
| `gue.rec2` | Advanced Open Water (Rec 2) | 30 | no | – | ≤ 0.32 | ≤ 0.30 |
| `gue.rec3` | Master Diver (Rec 3) | 40 | yes | 15 | ≥ 0.21 | ≤ 0.35 |
| `gue.tech1` | Tech 1 | 51 | yes | 30 | ≤ 1.0 | yes |
| `gue.tech2` | Tech 2 | 75 | yes | 90 | – | yes |

† Training-only depth used as the limit (§13 D9). ‡ 80 m if the deepest training dives were not done; the catalog
uses the full grant (§13 D9). Gas-only rows carry only gas limits: their verified "no deco" figures are dive-level
and never apply, because a gas-only cert never covers (D5).

Consequences of D3/D4/D5 (to be visible in the settings disclaimer and help text):

- **Fewer checks for some certs.** PADI OW/AOW, Tec 45 and Tec Trimix, SDI Advanced Adventure/Deep, TDI
  Decompression Procedures and GUE Tech 2 have no gas limits; e.g. a PADI OW-only diver planning trimix gets only the
  depth/deco warnings. PADI Tec 45 drops the conflicting deco-gas O2 limit; Tec Trimix 65/Tec Trimix drop deco time
  (unstated). No ppO2 checks for any cert (D17); no deco-gas count checks (D18).
- **`tdi.deco` has no `maxO2`.** The earlier draft's `0.40` was inferred from its nitrox prerequisite, so D3 drops
  it. With the real catalog, `tdi.deco` alone allows EAN50/O2 deco; E1/E2 in §4 keep `0.40` as a fixture value to
  illustrate the pool rule.
- **Depth-less certs are gas-only (D5).** `padi.ean`, `ssi.ean`, `ssi.ean40` and `tdi.ean` have no verified depth;
  they only widen bottom/deco gas composition and never cover a dive. PADI OW + EA at 35 m on EAN32 warns (OW 18 m);
  SSI AOW + EAN at 30 m on EAN32 passes (E9). Selecting only gas-only certs warns on every dive (E10).
- **Hiding is weaker.** A cert with an undefined gas limit makes that limit unbounded in the union (§7), so e.g.
  selecting `padi.ow` alone hides nothing gas-related.
- Not modelled even where verified: ppO2 (D17), deco-gas/stage counts (D18), END/density limits (out of scope §12),
  SSI AOW's "only if the Deep adventure dive
  was done" condition, TDI Advanced Nitrox's 45 m "combined with Decompression Procedures".

## 4. Checking a dive against multiple selected certs (decided, §13 D1, D5)

### Why not "most permissive per field"

Taking the max of each field independently can create a combination no single cert grants. GUE Rec 2 (30 m,
triox 30/30 allowed, no deco) + TDI Decompression Procedures (45 m, deco, no helium) ⇒ per-field union yields
"45 m deco dive on trimix", which neither cert covers.

### Rule: one covering dive cert + gas pools

Let S = selected certs, D = dive certs in S (`gasOnly` not set), G = gas-only certs in S. A dive is within limits iff
**some C ∈ D covers it**:

1. **Dive-level limits vs C only:** `maxDepth`, `decoAllowed`, and deco time vs `maxDecoTime` (or
   `maxDecoTimeBackGasOnly` when the dive uses no deco gas — `decoGases` is empty).
2. **Bottom gases vs {C} ∪ G:** every bottom gas is allowed by C **or** by some gas-only cert. Other dive certs are
   **not** consulted for bottom gases, so helium (or any composition) granted only by a dive cert that doesn't cover
   the depth/deco is never borrowed (E4). All v1 gas-only certs have `heliumAllowed = false`, so in practice G only
   widens nitrox O2.
3. **Deco gases vs S (unchanged from D1):** every deco gas is allowed by **at least one** selected cert, dive or
   gas-only, regardless of that cert's depth/deco limits.

In steps 2–3 each gas is tested against one cert at a time — its O2 and He must both be allowed by the same cert,
so a pool never synthesises a mix no cert grants. Depth, deco permission and deco time always come from C alone. With one selected dive cert and no gas-only certs, the rule reduces to "that cert covers the whole
dive". If D is empty, nothing can cover (E10).

`gasAllowed(cert, gas)` ⇔ `fO2 ≤ maxO2` ∧ `fO2 ≥ minO2` ∧ (`fHe = 0` ∨ `heliumAllowed ≠ false`) ∧ `fHe ≤ maxHe`
(each term true when the limit is undefined).

Comparison tolerances (resolved during planning): gas fractions compare with a 0.005 tolerance, because air is
`fO2 = 0.209` (`GasMixtures.o2InAir`) and must pass `minO2 = 0.21`; depth is compared after rounding to whole metres,
so imperial 100 ft (30.48 m) is within a 30 m cert. Deco time compares exactly in seconds.

Accepted edge: a helium-containing deco gas is accepted if any selected cert allows helium (e.g. Rec 2's triox as a
deco gas under TDI Deco). Real plans don't do this; not worth extra rules in v1.

### Reporting when nothing covers

- Step 3 is independent of C, so deco gases not allowed by any selected cert are reported as `decoGas` violations
  (one per gas) in every case.
- D empty (only gas-only certs selected): one `noDiveCert` violation ("Enriched Air does not certify depth or
  decompression — select your diving certification") plus any `decoGas` violations; bottom gases are not checked.
- Otherwise report the step 1–2 violations of the **closest** C ∈ D: fewest step 1–2 violations; tie → highest
  `level`, then catalog order. The warning header names it ("Exceeds TDI Decompression Procedures: …"). A bottom-gas
  violation's `limit` is the most permissive value of that field across {C} ∪ G (e.g. SSI AOW + SSI EAN on EAN36:
  "max O2 32 %", not 21 %).
- `coveredBy` = first covering cert in catalog order when several cover (used only for tests/debug, not shown).

### Worked examples

**Fixture values** (tests use fixtures, not the live catalog). They match §3.1 except `tdi.deco.maxO2 = 0.40`, which
the catalog omits under D3 — with the real catalog E2 is OK:
`tdi.deco` 45 m, deco, no time limit, maxO2 0.40 (fixture), no He · `tdi.advean` 40 m, no deco, O2 0.21–1.0, no He ·
`gue.rec2` 30 m, no deco, maxO2 0.32, He ≤ 0.30 · `padi.tec40` 40 m, deco 10 min back gas / 15 min with deco gas,
O2 0.21–0.50, He ≤ 0.35 · `padi.ow` 18 m, no deco · `ssi.aow` 30 m, no deco, O2 ≤ 0.21, no He ·
`padi.ean` gas-only, O2 ≤ 0.40, no He · `ssi.ean` gas-only, O2 ≤ 0.32, no He.

| # | Selected | Plan | Evaluation | Result |
|---|---|---|---|---|
| E1 | `tdi.deco` + `tdi.advean` | 42 m on EAN25, deco on EAN50 + O2, 25 min deco | C = `tdi.deco`: 42 ≤ 45, deco ok, no time limit, EAN25 ≤ 0.40. Pool: EAN50 and O2 fail `tdi.deco` (> 0.40) but pass `tdi.advean` | **OK**, covered by `tdi.deco` |
| E2 | `tdi.deco` only | same as E1 | C = `tdi.deco` passes steps 1–2. Pool = {`tdi.deco`}: EAN50, O2 not allowed | **Warn**: 2 × `decoGas` (EAN50, O2) |
| E3 | `tdi.advean` only | same as E1 | `tdi.advean`: 42 > 40, deco not allowed. Pool ok | **Warn**, closest `tdi.advean`: maxDepth, decoNotAllowed |
| E4 | `gue.rec2` + `tdi.deco` + `tdi.advean` | 45 m on Trimix 21/35, deco on EAN50, 20 min deco | `gue.rec2`: depth 45 > 30, deco not allowed, He 0.35 > 0.30 (3). `tdi.deco`: He in bottom gas (1) — G is empty and `gue.rec2` is a dive cert, so its helium permission is **not** pooled. `tdi.advean`: depth, deco, He (3). Deco pool: EAN50 ok via `tdi.advean` | **Warn**, closest `tdi.deco`: "helium not allowed (Trimix 21/35)" |
| E5 | `gue.rec2` + `tdi.deco` | 28 m on triox 30/30, no stops | `gue.rec2` covers (28 ≤ 30, no deco, 0.30 ≤ 0.32, He 0.30 ≤ 0.30) | **OK** |
| E6 | `padi.tec40` | 39 m on air, 12 min deco, no deco gas | back-gas-only limit 10 min: 12 > 10 | **Warn**: maxDecoTime 10 min, planned 12 min |
| E7 | `padi.tec40` | 39 m on air, deco on EAN50, 12 min deco | deco gas used ⇒ limit 15 min; EAN50 allowed | **OK** |
| E8 | `padi.ow` + `padi.ean` | 35 m on EAN32, no stops | D = {`padi.ow`}: 35 > 18 (1). `padi.ean` is gas-only, cannot cover | **Warn**, closest `padi.ow`: maxDepth 18 m |
| E9 | `ssi.aow` + `ssi.ean` | 30 m on EAN32, no stops | C = `ssi.aow`: 30 ≤ 30, no deco. EAN32 fails `ssi.aow` (> 0.21) but passes gas-only `ssi.ean` | **OK**, covered by `ssi.aow`. (`padi.aow` + `padi.ean` also OK; `padi.aow` has no gas limits, D3) |
| E10 | `padi.ean` only | 20 m on EAN32, no stops | D empty | **Warn**: `noDiveCert` |
| E11 | `ssi.aow` + `ssi.ean` | 30 m on EAN36, no stops | EAN36 fails `ssi.aow` and `ssi.ean` (> 0.32) | **Warn**, closest `ssi.aow`: maxO2 32 %, planned 36 % |

### API

```ts
export class CertificationLimitsChecker {
    /** Pure. Returns an empty result when certs is empty. */
    public static check(certs: Certification[], facts: DiveFacts): CertificationCheckResult;
}

/** Cert-independent facts about a calculated dive. Built by DiveFactsFactory (§5.1). */
export interface DiveFacts {
    maxDepth: number;            // m
    isDeco: boolean;             // any ceiling below surface (§5.2)
    decoTime: number;            // s, §5.2; 0 when !isDeco
    bottomGases: GasFraction[];  // distinct compositions breathed in user-defined segments
    decoGases: GasFraction[];    // distinct compositions first breathed in generated segments
}
export interface GasFraction { fO2: number; fHe: number; }

export interface CertificationCheckResult {
    coveredBy?: Certification;   // set when the dive is within limits
    closest?: Certification;     // closest dive cert; set when coveredBy is undefined and a dive cert is selected
    violations: CertificationViolation[];   // [] when coveredBy is set
}

export enum ViolationKind {
    maxDepth, decoNotAllowed, maxDecoTime,                      // dive-level, vs closest
    maxO2, minO2, helium, maxHe,                                // bottom gas, vs closest
    decoGas,                                                    // deco gas allowed by no selected cert
    noDiveCert                                                  // only gas-only certs selected (D5)
}
export interface CertificationViolation {
    kind: ViolationKind;
    limit?: number;              // undefined for decoNotAllowed, helium, decoGas, noDiveCert
    actual?: number;
    gas?: GasFraction;           // for gas kinds, so the warning can name the mix
}

export class EffectiveCapabilities {
    public static fromCerts(certs: Certification[]): Capabilities;   // UI hiding only, §7
}
```

Selection hygiene (UI only): selecting a cert does **not** auto-select lower ones (§13 D11). Each entry carries the
full limits it grants itself (e.g. Tec 50 explicitly allows nitrox/O2); deco gases from a separate nitrox cert need
that cert selected too (E1 vs E2). Gas-only certs are listed in their agency group with a hint "nitrox only — combine
with a diving certification".

## 5. Where checks run

### Options considered

| | A. New `EventType`s inside `ProfileEvents` (worker) | B. Pure checker in scuba-physics, invoked app-side (recommended) |
|---|---|---|
| Data needed | Selected certs must go into `EventOptions` + worker DTOs (`serialization.model.ts`, both worker factories) | Certs stay on the main thread. Only cert-independent `DiveFacts` cross the worker boundary (§5.1) |
| Fits "covering cert + pool" | Awkward: events are per-timestamp, the rule is whole-dive | Natural |
| Settings change | Requires recalculation | Re-check from stored facts (settings `use()` recalculates all dives anyway) |
| Ignored-issues filter | Reuses `IgnoredIssuesService` | Needs own "show certification warnings" switch or none |
| Coupling | Grows `EventType` with non-physics concerns | Keeps `ProfileEvents` physics-only |

**Decision: B** (§13 D7). `CertificationLimitsChecker` (pure, in scuba-physics, unit-tested) is called from a
thin new planner class `CertificationLimitsService` (instantiated by `PlannerService` like `IgnoredIssuesService`) in
`PlannerService.finishDiveInfo`
(`projects/planner/src/app/shared/planner.service.ts:159`), storing `CertificationCheckResult` on `DiveResults` (new
field `certificationCheck`). Name clash note: `EventType.maxDepth` already exists (algorithm's tested-range warning,
`CalculatedProfile.ts:38`) — option B avoids overloading it.

### 5.1 Facts extraction

`DiveFactsFactory.fromProfile(profile: Segment[], userSegmentsCount: number, ceilings: Ceiling[], options: Options)`
(pure, scuba-physics) runs inside the **diveInfo worker** (`PlanningTasks.diveInfo`,
`projects/planner/src/app/workers/planning.tasks.ts:31`), because only there are all inputs available unfiltered:
the calculated profile as `Segment[]` (`originalProfile`, line 47), the user plan (`task.plan`, line 43) and
`statistics.ceilings` (line 38). Main-thread events are already filtered by `IgnoredIssuesService`
(`planner.service.ts:167`), so they can't be used for `isDeco`.

- Result travels as a new `DiveFactsDto` on `DiveInfoResultDto` (`serialization.model.ts:96`) and is stored on
  `DiveResults`. Keep `workers.factory.ts` and `serial.workers.factory.ts` in sync (CLAUDE.md).
- `userSegmentsCount` = number of user-defined segments (`task.plan.length`). `BuhlmannAlgorithm.toSimpleProfile`
  calls `mergeFlat(algorithmParams.segments.length)` (`BuhlmannAlgorithm.ts:148`), and `Segments.mergeFlat` only merges
  pairs at index > that count (`Segments.ts:355`), so `profile[0 .. userSegmentsCount-1]` are exactly the user's
  segments and everything after is algorithm-generated. Do **not** use `Segments.startAscentIndex`
  (`Segments.ts:191`): it ends at the deepest part, so a shallower user-defined level would be misread as ascent.
- `bottomGases` = distinct `segment.gas` compositions in user segments; `decoGases` = distinct compositions in
  generated segments not already in `bottomGases`. Unused tanks never appear. A separate air-break tank used only
  during O2 stops counts as a deco gas.
- `maxDepth` = max `endDepth` over the profile.

### 5.2 Deco time (decided, §13 D2)

**Deco time = total mandatory decompression stop time, excluding the safety stop.** Not TTS. Ascent travel time
between stops is excluded.

How the calculated profile represents stops (`BuhlmannAlgorithm.decompression`, `BuhlmannAlgorithm.ts:129-135`): per
stop depth the loop runs `tryGasSwitch` (flat segment of `gasSwitchDuration`, `AlgorithmContext.ts:248-252`),
`stayAtDecoStop` (flat segment, line 199), `stayAtSafetyStop` (flat segment, line 230, only at `lastStopDepth` and
only when `DepthLevels.addSafetyStop` is true, `DepthLevels.ts:63-67`) and `ascentToNextStop` (non-flat segment,
line 285). Air breaks (`swimOxygenStop`, line 251) split a stop into flat segments with alternating gases. Then
`mergeFlat` merges consecutive segments with the same speed and gas (`Segment.contentEquals`, `Segments.ts:163-166`),
so a gas switch + the stop at that depth, and the last deco stop + the safety stop, end up as one segment each.
Provenance is lost; the formula below reconstructs it.

```
decoTime(profile, userSegmentsCount, isDeco, options):
    if !isDeco: return 0
    generated = profile[userSegmentsCount ..]
    stops     = generated where startDepth == endDepth && endDepth > 0      // flat = stop; travel excluded
    total     = Σ stops.duration
    if safetyStopApplies(options, maxDepth):                               // DepthLevels.addSafetyStop(lastStopDepth, maxDepth)
        trailing = Σ duration of the trailing run of stops at options.lastStopDepth
        total   -= min(trailing, Time.safetyStopDuration)                   // 180 s, Time.ts:16
    return total
```

- `isDeco` = `CalculatedProfile.isDecoDive(statistics.ceilings)` (`CalculatedProfile.ts:161`): any ceiling below the
  surface. Same criterion as the existing "no-deco limit exceeded" event (`ProfileEvents.addNdlEnd`,
  `ProfileEvents.ts:339-348`), so the cert warning and the NDL warning agree.
- **Gas switch time counts** as stop time on a deco dive: it is a planned stop at a stop depth, it off-gasses, and it
  is merged with the stop at that depth anyway. On a no-deco dive any gas-switch hover is ignored because `isDeco` is
  false (§13 D14).
- User-defined segments are never deco time, even if flat and shallow.
- Rounding tolerance: `stayAtSafetyStop` rounds via `roundStopDuration` (`AlgorithmContext.ts:265-272`). With
  "round stops to minutes" off (`decoStopDuration` = 1 s, line 117) the safety stop is exactly 180 s. With it on, a
  safety stop not merged with a deco stop can be up to 59 s longer than 180 s; those seconds stay counted
  (conservative: may warn up to 59 s early). Accepted.
- GUE limits are "unadjusted decompression" from GUE DecoPlanner (GF 20/85 reference); the planner compares against
  the user's own plan, so values differ. The help text says so.
- TTS in dive info is the **emergency** ascent (`Segments.duration(emergencyAscent)`), not used here.

## 6. Settings UI

New card in `app-settings.component.html`, same grid classes as the existing cards
(`col col-12 col-sm-7 col-lg-5 col-xl-4 col-xxl-3 mt-3`), title "Certifications":

- For each agency: a collapsible group (MDB accordion or plain list) with one `form-check` checkbox per cert, sorted by
  `level`. Multi-select across agencies.
- Summary line under the list: "Most permissive: max 45 m, deco, nitrox up to 100 %, no helium" (computed by
  `EffectiveCapabilities`, formatted in the component, text pieces from i18n keys). Labelled "most permissive", not
  "effective", because the checker uses the covering-cert rule (§4), not this union.
- Switch "Hide features beyond my certifications" (see §8).
- "Reset to default" clears the selection; "Use" applies, as for all other settings (settings card is the one place
  that doesn't apply immediately — existing behaviour of `AppSettingsComponent.use()`).
- Disclaimer line: values are from published agency material, may be out of date, the user's instructor/agency
  standards win; limits that could not be verified are not checked (D3).
- Mobile: same card, full width at `col-12`.

Form: extend `settingsForm` with `certifications: FormControl<string[]>` (or a `FormGroup` of booleans keyed by id).
No numeric inputs ⇒ no range validation needed.

## 7. UI elements hidden per capability

Hiding uses the per-field **most permissive** union across selected certs: hiding asks "could any of my certs ever
use this input", and the checker (§4) catches combinations nobody covers. This matches the deco gas pool, which also
allows any cert's gas permissions for deco gases. An undefined limit on any selected cert makes that field unbounded
(nothing hidden for it). Gas-only certs take part in the union for gas capabilities only (D5).

Hiding applies only when certs are selected **and** the hide switch is on **and** the current plan doesn't already use
the hidden feature (never hide a field that holds a non-default value — show it and let the warning explain).

| Capability (from union) | When hidden | Component / element |
|---|---|---|
| `heliumAllowed === false` | every selected cert has `heliumAllowed = false` | `tanks-complex.component.html`: He column header, `tankHe` inputs (desktop + mobile accordion), He validation messages; `oxygen-dropdown` gets `[showTrimixGases]="false"` (falls back to `StandardGases.nitroxNames()` and `ranges.nitroxOxygen`) |
| `minO2` (lowest across certs; undefined = any) | no cert allows mixes below 18 % O2 (hypoxic) | `oxygen-dropdown` standard gas list filtered to drop Trimix 15/55, 12/60, 10/70 — needs a new input e.g. `minO2` on `OxygenDropDownComponent` |
| `maxO2` | max over certs | `oxygen-dropdown` / `app-oxygen` (simple): filter standard gases above it (e.g. hide EAN50/O2 when max 40 %). O2 input `max` is **not** clamped — range validation stays the UnitConversion range; exceeding cert is a warning, not an invalid input |
| `maxO2 === 0.21` (air only, e.g. `ssi.ow`, `sdi.ow`, `padi.deep` alone) | no selected cert allows nitrox | Hide gas-mix dropdown menu entries except Air; keep the O2 input visible (user may still type) — see §13 D12 |
| `maxHe` | max over certs | Not hidden. He input keeps `ranges.tankHe`. Exceeding is a warning |
| Deco-gas count | — | Not modelled (D18). "Add tank" button never hidden by certs |
| `decoAllowed === false` | no cert allows deco | No input to hide (deco is a consequence of depth/time) |
| `maxDepth` | — | Not hidden. Depth inputs keep UnitConversion ranges; exceeding is a warning |
| ppO2 | — | Not modelled (D17). `app-diver` ppO2 inputs and high-ppO2 events unchanged |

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

Alternative (Marshall's comment): reuse `isComplex` as the "show everything" toggle. Rejected because it couples two
concepts — a recreational diver who wants multi-level plans would be forced to also see trimix. Decided: separate
switch (§13 D8).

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
- `DiveFacts` are not persisted; they are recalculated with the dive.
- Catalog values are code, not persisted: adding a newly verified value later applies to existing selections.
- Back-compat: no stored certs ⇒ empty selection ⇒ no warnings, no hiding = today.

## 10. Warnings UX

- `dive-issues.component.html`: new block after events, before OTU/CNS, `alert alert-warning`, shown when
  `dive.certificationCheck.violations.length > 0` and dive info is calculated:
  "Plan exceeds your certification (closest: TDI Decompression Procedures):" + one line per violation, e.g. "max depth
  45 m, planned 52 m", "deco time 15 min, planned 22 min", "helium not allowed (Trimix 21/35)", "deco gas EAN50 not
  allowed by any selected certification".
- `decoGas` lines are listed after the closest cert's violations. If the only violations are `decoGas` (E2), the
  header omits "closest" and reads "Plan exceeds your certifications:". With only gas-only certs selected (E10)
  the block shows the `noDiveCert` message instead.
- Units via `UnitConversion` (depth) and `DurationPipe`/minutes, as other issues do. Gas names via `StandardGases`
  naming used elsewhere in dive issues.
- Severity: warning (yellow), consistent with existing high ppO2/MND warnings; never `alert-danger`.
- Dive info tab badge: `DiveResults.hasWarningEvent` drives the warning icon on the dive info issues tab
  (`diveinfo.component.html:198`, `diveinfo.component.ts:187`); it also returns true when certification violations
  exist.
- No "ignore" toggle in the Ignored-issues card: unselecting certs is the off switch.
- Diff view (`diff/`) not changed in v1.

## 11. Testing strategy (TDD per CLAUDE.md)

scuba-physics unit tests (`ng test --project scuba-physics`):

- `CertificationCatalog`:
  - unique ids, non-empty edition, `byAgency` ordering by level.
  - exactly `padi.ean`, `ssi.ean`, `ssi.ean40`, `tdi.ean` are `gasOnly`, and gas-only entries define gas limits only.
  - D3: every defined limit has a source URL under the same key, and no source key without a defined limit.
  - Table-driven test asserting each entry's limits equal §3.1 (catches unverified values slipping in and accidental
    edits; update §3.1 and the test together).
  - Spot checks for D3/D4: `padi.aow.maxDepth === 30` (certified, D4); `padi.tec45.maxO2`, `padi.ow.maxO2`,
    `tdi.deco.maxO2`, `padi.trimix65.maxDecoTime` undefined (unverified/conflicting, D3).
- `CertificationLimitsChecker`:
  - empty certs ⇒ empty result; each `ViolationKind` boundary (equal = OK, above = violation); undefined limit never
    violates.
  - worked examples E1–E11 from §4 as named test cases, using fixture certs (not the live catalog) so catalog edits
    don't break them.
  - bottom gas: pooled from gas-only certs (E9, E11) but never from a non-covering dive cert (E4); deco gas pooled from
    all selected certs (E1); O2 and He of one gas must come from the same cert.
  - gas-only certs never cover (E8); only gas-only certs ⇒ `noDiveCert` (E10); a gas-only cert is never `closest`.
  - bottom-gas violation `limit` = most permissive value across {C} ∪ G (E11).
  - `maxDecoTimeBackGasOnly` applies only when `decoGases` is empty (E6/E7).
  - closest-cert tie-break (fewest violations → highest level → catalog order); `decoGas` violations don't affect it.
- `DiveFactsFactory` (calculated with `BuhlmannAlgorithm.decompression`, not hand-built segments):
  - no-deco dive with safety stop ⇒ `decoTime` 0, `isDeco` false.
  - no-deco dive with a deco gas (switch hover present) ⇒ `decoTime` 0.
  - deco dive, safety stop auto/always ⇒ deco time = sum of stop segments − 180 s; safety stop never ⇒ nothing
    subtracted.
  - ascent travel excluded; gas switch time included on a deco dive; air-break segments included.
  - multi-level plan with a shallow user-defined level ⇒ that level not counted (user segments excluded).
  - bottom vs deco gas classification; unused tank absent; same gas in bottom and ascent ⇒ bottom only.
- `EffectiveCapabilities.fromCerts`: union semantics, undefined dominates; gas-only certs contribute gas capabilities
  only.

planner component/service tests:

- `PlanningTasks.diveInfo` returns `DiveFactsDto`; both worker factories pass it through.
- `ApplicationSettingsService.loadFrom` back-compat (missing fields, unknown ids).
- `PreferencesStore` round trip with certs.
- `AppSettingsComponent`: select certs + use ⇒ settings updated; reset clears.
- `DiveIssuesComponent`: renders violation block with closest cert; `decoGas`-only header; `noDiveCert` message;
  nothing when no certs.
- `TanksComplexComponent` / `OxygenDropDownComponent`: He column hidden/shown per capability and hide switch; never
  hidden when a tank already has He; add-tank button never hidden (D18).
- E2E: none — settings is an existing page (CLAUDE.md: E2E only for new pages).

## 12. Out of scope (v1)

- CCR / SCR certs and planning.
- Agencies beyond PADI, SSI, SDI/TDI, GUE (NAUI, BSAC, CMAS, IANTD, RAID, UTD, …) — model supports adding them.
- User-defined custom limits (jirkapok's "raw depth/deco" alternative) — could be a later "Custom" pseudo-cert.
- Junior / age-based limits, environment specialties (cave, wreck penetration, ice), solo, altitude.
- Enforcing limits in calculators.
- Gas density / END policies per agency (GUE has strong opinions, but kept to existing density/END settings).
- Blocking or auto-fixing plans.
- Showing unverified values in the UI (D3 omits them entirely).
- Agency ppO2 limits (D17) — the existing per-dive max ppO2 options and high-ppO2 events cover it.
- Deco-gas / stage counts (D18) — agencies publish training counts, not caps.
- Combination rules where an agency grants extra depth only for a specific pair (TDI Advanced Nitrox "45 m when
  combined with Decompression Procedures") — covered anyway because `tdi.deco` alone allows 45 m.

## 13. Decisions (2026-10-13)

- **D1 — Combination rule.** A dive is OK only if one selected (dive) cert covers the entire dive (depth, deco, deco
  time, bottom gases; gas-only certs may widen bottom gases, D5). Deco gases may be allowed by any
  selected cert, checked per gas against one cert's gas limits. Marshall's example: TDI Decompression Procedures
  covers the depth/deco, EAN50/O2 permission comes from TDI Advanced Nitrox (E1; with the D3 catalog `tdi.deco`
  has no `maxO2`, so the example holds only with the fixture value). Counter-example GUE Rec 2 + TDI Deco Procedures
  on trimix at 45 m with deco still warns (E4). Hiding (§7) keeps the per-field union. Details §4.
- **D2 — Deco time.** Total mandatory decompression stop time, excluding the safety stop; not TTS; ascent travel
  between stops excluded. Computed from the calculated profile's generated flat segments in the diveInfo worker.
  Details §5.2.
- **D3 — Unverified values omitted.** Catalog values that could not be verified from a citable source (research doc:
  UNVERIFIED, conflicting, implied or interpreted) are left out, i.e. treated as "no limit". Only verified values are
  enforced, each with its source URL (`Certification.sources`, per limit). Consequence: some certs enforce fewer
  limits than divers expect — e.g. PADI Tec 45 / Tec Trimix only depth + deco, PADI OW/AOW no gas limits,
  `tdi.deco` no `maxO2`. Full list §3.1.
- **D4 — Certified over training depth.** When an agency publishes both a training depth and a recommended/certified
  depth (e.g. PADI AOW, 30 m "trained to"), the catalog uses the certified/recommended limit. Applied in §3.1.

- **D5 — Gas-only certs.** Depth-less nitrox certs (`padi.ean`, `ssi.ean`, `ssi.ean40`, `tdi.ean`; `gasOnly: true`)
  add gas permissions only and never cover a dive. The covering cert C is picked from dive certs; depth, deco and deco
  time come from C alone. A bottom gas may be allowed by C or by any selected gas-only cert,
  never by another dive cert (so GUE Rec 2's helium is not borrowed by TDI Deco, E4; nitrox O2 from EA is, E9). Deco
  gases may be allowed by any selected cert (D1). Only gas-only certs selected ⇒ `noDiveCert` warning (E10). PADI
  OW + EA at 35 m warns (E8); AOW + EA at 30 m passes (E9). Details §4.
- **D6 — Upstream acceptance.** Proceed with implementation planning without waiting for the maintainer (jirkapok);
  acceptance of the catalog approach is raised in the PR. See §15.

Initially proposed as draft defaults, confirmed with the spec approval (2026-10-13):

- **D7 — Checks location:** option B (pure checker in scuba-physics, called app-side; `DiveFacts` from the diveInfo
  worker), not new `EventType`s in `ProfileEvents` (§5).
- **D8 — Hiding toggle:** a separate "Hide features beyond my certifications" switch, default on; `isComplex` keeps
  its meaning (§8).
- **D9 — Training-only and conditional depths:** where only a course/training max depth exists (TDI "approximate
  training", SSI Decompression Diving 40 m, SDI Advanced Adventure 30 m) it is the limit; conditional grants (SSI
  Hypoxic 100/80 m, SSI AOW 30 m after the Deep dive) use the full grant (§3.1 †/‡).
- **D10 — Editions:** newest edition wins (GUE v10.2 Tech 2 90 min, SSI EMS 2024); the conflicting PADI Tec 45
  deco-gas `maxO2` is omitted under D3.
- **D11 — No implied certs:** selecting a cert does not auto-select lower certs or nitrox (§4 selection hygiene).
- **D12 — Air-only UI:** when every selected cert caps O2 at 21 %, hide the non-air standard-gas dropdown entries
  only; the O2 input stays visible and unclamped (§7).
- **D13 — Cert list:** specialties (PADI Deep / Enriched Air, SSI Deep / EAN, SDI Deep, TDI Nitrox) are separate
  certs; the v1 list is exactly §3.1.
- **D14 — Gas switch time** counts as deco stop time on deco dives (§5.2).
- **D15 — One `maxO2` per cert:** no separate bottom-gas O2 limit in v1; "air bottom, O2 deco" restrictions (TDI
  Extended Range) are not enforced (§3).

Final decisions by Marshall (2026-10-13):

- **D16 — i18n:** all new user-facing text uses `ngx-translate` keys (`| translate` in templates) in `en.json`; the
  same keys with the English text are added to every other locale file (`cs`, `de`, `es`, `fr`, `ru`, `zh`) as
  fallback until translated. CLAUDE.md is being updated to say this (separate change). (§3)
- **D17 — No agency ppO2 checks.** The catalog has no ppO2 fields and the checker no ppO2 violations; ppO2 stays with
  the existing per-dive max ppO2 options (`app-diver`) and high-ppO2 events, avoiding double warnings. (§3, §4, §7)
- **D18 — No deco-gas counts in v1.** `maxDecoGases` is dropped: no stage-count warnings, and the "add tank" button
  is never hidden based on certs. Agencies publish training counts, not caps. (§3, §4, §7, §12)

## 14. Open questions

None. (Former Q1 ppO2 → D17; Q2 deco-gas counts → D18.)

## 15. Risks

- **Upstream acceptance (D6).** jirkapok asked "how to define uniform limits across agencies"; the catalog approach
  may be rejected or reshaped in PR review. Mitigation: catalog and checker are isolated in
  `scuba-physics/src/lib/certifications/`, so a "custom limits" alternative (§12) could reuse the checker.
- **Catalog maintenance.** Agencies revise standards (PADI TecRec 2023, SSI 2018→2024, GUE v10); values go stale.
  Mitigation: per-limit sources and `edition` (D3), §3.1 table test.
- **False sense of safety.** D3 leaves some certs with few checks (§3.1 consequences); the settings disclaimer and help
  text must say unverified limits are not checked.
- **GUE deco times** are "unadjusted" DecoPlanner values, not comparable 1:1 with the user's GF settings (§5.2).
