# #25 Reserve rules — implementation plan

Spec: `docs/superpowers/specs/2026-10-16-25-reserve-rules-design.md`

## Task 1: scuba-physics reserve strategy
- [ ] Status
- `ReserveStrategy` enum + `ReserveRules.apply(strategy, totalVolume, rockBottomVolume)` in `consumptionCommon.ts`, exported.
- `ConsumptionOptions.reserveStrategy?`; applied in `RmvContext.ensureMinimalReserve` (per tank) and `ConsumptionByGas.consume` (per gas).
- Unit tests: helper, `Consumption` per tank thirds, `ConsumptionByGas` thirds, default unchanged.
- Verify: `npm run test-lib-ci`, `npm run lint`.

## Task 2: planner settings, persistence and worker wiring
- [ ] Status
- `AppSettings.reserveStrategy`, `ApplicationSettingsService` accessor + load, normalization (invalid -> all).
- `AppOptionsDto.reserveStrategy?`, preferences save/load, url parse keeps local value.
- `ConsumptionOptionsDto.reserveStrategy?`, `planner.service.ts` request, `planning.tasks.ts` mapping.
- `needsReturn` from setting; remove `Strategies` enum and `Plan` strategy leftovers.
- Tests: preferences round trip + missing value, normalization, planner consumption result needsReturn / reserve.
- Verify: lib build, planner specs, lint.

## Task 3: Settings UI + i18n + docs
- [ ] Status
- Dropdown (`form-select`) in Settings "Limits" card, saved with other settings.
- i18n keys moved to `settings.*` in all locales; remove dead diveoptions code/keys.
- Component test; `doc/settings.md` section.
- Verify: planner specs, lint.
