# #115 Disable tanks Implementation Plan

**Goal:** Let user disable a tank (exclude it from calculation) in complex tanks view while keeping it in the list.

**Architecture:** `Tank.enabled` flag in `scuba-physics`; workers pass only enabled tanks to calculations;
DTO/URL carry optional flag; `TanksService` owns rules; component only wires checkbox.

Spec: `.claude/plans/2026-10-16-115-disable-tanks-design.md`

## Task 1: Tank.enabled in scuba-physics

- [x] Status
- Files: `projects/scuba-physics/src/lib/consumption/Tanks.ts`, `Tanks.spec.ts`
- Test: new tank enabled by default; `Tanks.enabled` filters disabled tanks; `copy`/`loadFrom` keep the flag.
- Implement `enabled = true` field, `Tanks.enabled()`.
- Verify: `ng test scuba-physics --no-watch --include='**/Tanks.spec.ts'`, lint.

## Task 2: DTO + worker calculation uses enabled tanks only

- [x] Status
- Files: `shared/serialization.model.ts`, `shared/dtoSerialization.ts`, `workers/*`, `shared/planner.service.spec.ts`
- Test: dto round trip keeps disabled flag, missing flag => enabled; planner with disabled deco tank produces no gas switch to it
  and its consumption is zero.
- Verify: build-lib, planner spec, lint.

## Task 3: URL serialization

- [x] Status
- Files: `shared/PlanUrlSerialization.ts`, spec
- Test: disabled tank survives url round trip; old url without flag loads enabled.

## Task 4: TanksService rules

- [x] Status
- Files: `shared/tanks.service.ts`, spec
- Test: `canDisable` false for first tank, mCCR protected tanks, tanks used in segments; true otherwise;
  `setEnabled` toggles and dispatches change; `enabledTanks`; `enoughGas` ignores disabled.

## Task 5: Tanks complex UI checkbox

- [x] Status (checkbox desktop+mobile, excluded tank form controls and size/gas menus disabled, row faded, mobile header marked "(excluded)", used-tanks rule moved to `DiveSchedule.canDisableTank`; bailout group skips excluded tanks; switching to closed circuit re-enables loop tanks)
- Files: `plan/tanks-complex/*`, `assets/i18n/*.json`
- Test (component): checkbox toggles tank enabled; checkbox disabled for tank used in depths; disabled tank inputs disabled.

## Task 6: Depths dropdown + consumption tab show enabled tanks only

- [x] Status (depths dropdown + consumption tab tanks list in diveinfo show only enabled tanks)
- Files: `plan/depths-complex/*`, `plan/tank-chart/*`
- Test (component): disabled tank not offered in depths and not rendered in tank chart.
