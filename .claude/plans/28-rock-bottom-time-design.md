# #28 Custom rock bottom time — design

## Problem
Rock bottom (reserve) is always calculated from an emergency ascent starting at the end of the deepest part
of the dive. For multilevel dives the critical point may be elsewhere (e.g. 30 m, then 29 m: the end of the
29 m segment is the worst moment, but the reserve is calculated from 30 m).

## Decisions / assumptions (no interactive brainstorming, made explicitly)
1. **Stored value**: `rockBottomTime` in seconds since dive start, per dive. `0` = "Deepest point" (default, current behavior).
2. **UI**: dropdown in the depths card, **extended (complex) view only**. Options: "Deepest point" + "End of level N (mm:ss)"
   for each user defined level. Arbitrary times are not offered by the UI, but the library accepts any runtime.
3. **Validation**: a custom time must be `> 0` and `<= planned (user defined) dive duration`. When levels change and the
   stored time is out of range, the dropdown is marked `is-invalid` with a message below it and the calculation falls
   back to the deepest point (library does the same fallback, so results are never broken).
4. **Simple view**: the custom time is ignored (deepest point is used), stored value kept.
5. **Emergency ascent semantics** (unchanged except for start point): profile is cut at rock bottom time (segment
   containing that time is split, end depth interpolated), problem solving duration is added at that depth, then
   following user defined segments (with tank assigned) are followed (overhead environment rule as today), then the
   algorithm calculates the ascent.
6. **Results reflecting it**: reserve (tanks/gases consumption), "rock bottom at" in dive info / diff table
   (`emergencyAscentStart`), emergency ascent line in the profile chart (waypoints offset by the start), time to surface.
7. **Persistence**: `DiveDto.rockBottomTime?` (optional, missing = 0 for backwards compatibility). URL sharing: optional
   trailing parameter, old URLs load with default.
8. **Worker DTO**: `ConsumptionRequestDto.rockBottomTime` (seconds). Both worker factories share `PlanningTasks`, so no
   factory change needed.

## Library API
- `Segments.partUntil(runtime: number): Segment[]` — copies up to runtime, splitting the containing segment.
- `PlanFactory.rockBottomStart(plan: Segment[], rockBottomTime?: number): number` — effective start (custom when valid, otherwise end of deepest part).
- `PlanFactory.isValidRockBottomTime(plan: Segment[], rockBottomTime: number): boolean`.
- `PlanFactory.emergencyAscent(..., surfaceInterval?, rockBottomTime?)` — uses the custom start when valid.
