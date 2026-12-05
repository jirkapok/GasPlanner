# #115 Disable tanks in complex tanks view — design

Issue: "Tanks complex view: Add check box to be able enable or disable tanks".

## Goal

User can temporarily remove a tank from the calculation without deleting it from the tanks list
(e.g. optional deco/stage tank: "what if I don't take it").

## Design

### Domain (`scuba-physics`)

- `Tank.enabled: boolean` (default `true`). Pure flag, does not affect volumes/pressures.
- `Tanks.enabled(tanks: Tank[]): Tank[]` returns only enabled tanks (same instances, ids untouched).
- Algorithm/consumption APIs are NOT changed — callers pass the enabled subset.

### Workers / DTOs (`planner`)

- `TankDto.enabled?: boolean` — optional, missing means `true` (backwards compatible preferences/DTOs).
- `DtoSerialization.fromTanks` writes it, `toTanks` restores it (default `true`).
- Workers keep the full tank list for `toSegments` (indexed by tank id) and `toConsumed`
  (result indexed like request), but pass `Tanks.enabled(tanks)` to every calculation
  (gases for decompression, breathing model, consumption, max bottom time, emergency ascent, consumption by gas).
  Disabled tanks therefore stay with zero consumption.

### URL serialization

- Tank param gets optional 7th value: `id-size-workPressure-startPressure-fO2-fHe-enabled` (`1`/`0`).
- Missing value => enabled (old urls keep working).

### Service rules (`TanksService`)

- `canDisable(tank, circuit, usedTanks)`: tank can be disabled only if
  - it is not the first tank (there is always at least one enabled tank; recreational/simple view uses first tank),
  - in mCCR it is not the diluent or oxygen tank (same protected tanks as `canRemove`),
  - it is not used in any segment of the depths list (plan).
- Already disabled tank can always be enabled.
- `setEnabled(tank, enabled)` sends `tankChanged` so the plan is recalculated.
- `enabledTanks` getter for UI pickers; `enoughGas` evaluates only enabled tanks.
- Switching to simple view (`resetToSimple`) keeps only first tank, which is always enabled.

### UI

- Tanks complex view: checkbox (MDB `form-check-input`) in front of each tank, both desktop and mobile
  (mobile: in accordion header next to remove button). Checked = enabled.
  Checkbox is disabled when the tank can't be disabled (used in depths/protected) and it is enabled.
- Disabled tank row is visually marked (`opacity-50`, label "disabled") and its inputs are read-only (form controls disabled).
- Depths (complex) tank dropdown lists only enabled tanks.
- Consumption tab (tank chart) shows only enabled tanks.
- New texts are ngx-translate keys added to all `assets/i18n/*.json`.

## Assumptions (to review)

1. First tank can never be disabled (keeps the dive always breathable, simple view unaffected).
2. "Used in depths" means used by any user-defined segment in the plan (not auto-added deco gas switches).
   Disabled tanks are not offered to the depths dropdown, so the rule stays consistent.
3. Disabled state is persisted in preferences and shared URL.
4. Disabled tank keeps its values; no validation errors are shown for it, but the values are still validated on enable.
5. Gas blender/other calculators are not affected.
6. Removing a tank still works for disabled tanks.
