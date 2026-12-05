# #21 Short segment from URL shows no validation issue — Plan

**Goal:** When a dive plan with a segment shorter than 1 minute is loaded (e.g. from a shared simple-dive URL)
and shown in the complex depths view, the duration field of that row shows its validation error.

**Root cause:** `DepthsComplexComponent` builds the level form controls from the loaded levels. The `duration`
control is invalid (below `ranges.duration[0]` = 1 min), but `InputControls.controlInValid` only reports
errors for `dirty || touched` controls. Freshly created (reloaded) controls are pristine/untouched, so neither
`is-invalid` nor the message is rendered. Import itself is fine.

**Fix:** In `createLevelControl`, mark a newly created level group as touched when it is already invalid, so
loaded invalid values surface immediately (validation wiring only, no computation in the component).

## Tasks

### Task 1: Failing component test reproducing the bug
- [x] Status
- In `depths-complex.component.spec.ts`, set the first (descent) segment duration to 36 s, fire
  `ReloadDispatcher.sendDepthsReloaded(depths)`, detect changes, expect `#durationItem-0` to have
  `is-invalid` and the duration validation message rendered.
- Verify it fails for the expected reason (no `is-invalid`).

### Task 2: Fix — surface validation of loaded invalid levels
- [x] Status
- In `DepthsComplexComponent.createLevelControl`, call `markAllAsTouched()` on the created group when invalid.
- Verify: depths-complex spec green, `npm run lint` no new problems.
