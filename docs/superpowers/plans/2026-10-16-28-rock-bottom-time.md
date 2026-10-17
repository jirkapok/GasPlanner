# #28 Custom rock bottom time — implementation plan

Spec: `docs/superpowers/specs/2026-10-16-28-rock-bottom-time-design.md`.
Each task: failing test first, implement, `npm run lint`, commit `feat: #28 ...`.

## Task 1: Library – `Segments.partUntil`
- [x] Status
- Unit tests in `Segments.spec.ts`: empty, runtime <= 0, runtime at boundary, inside segment (split + interpolated depth, tank kept), beyond duration.

## Task 2: Library – rock bottom start in `PlanFactory`
- [x] Status
- `isValidRockBottomTime`, `rockBottomStart`, `emergencyAscent(..., rockBottomTime?)`.
- Tests: default equals deepest point; custom later time on 30 m -> 29 m dive gives deeper reserve need/longer ascent start; invalid time falls back.

## Task 3: Planner – state in `Plan` / `DepthsService`
- [x] Status
- `rockBottomTime` (seconds), `rockBottomOptions` (levels end times), `rockBottomTimeValid`, `rockBottomStart` delegating to `PlanFactory`.
- Setting fires `levelChanged` (recalculation).

## Task 4: Planner – worker DTO + planner service
- [ ] Status
- `ConsumptionRequestDto.rockBottomTime`, `PlanningTasks.calculateConsumption` passes it, `PlannerService` sends it (0 in simple view) and uses `rockBottomStart` for `emergencyAscentStart` and emergency waypoints.

## Task 5: Planner – persistence and URL
- [ ] Status
- `DiveDto.rockBottomTime?` load/save in `PreferencesStore`/`Preferences`; URL serialization optional parameter; backwards compatible tests.

## Task 6: Planner – UI dropdown in depths card + i18n
- [ ] Status
- Dropdown in `depths-complex` component, validation message, keys in every `assets/i18n/*.json`, component test.

## Task 7: Docs
- [ ] Status
- Mention in help doc (`doc/`), describing the option.
