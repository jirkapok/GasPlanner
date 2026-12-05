# #25 Restore 1/2 and 1/3 rule reserve strategies — design

Issue: jirkapok/GasPlanner#25 "Gas consumption adjustment", remaining item
"Restore 1/2 rule and 1/3 rule reserve strategies for consumption".

## History findings

- 2018 (`b2fcc479` "Changed strategy to dropdown", `4969f8d8` "fixed calculations for gas consumption"):
  `Plan.strategy` enum `ALL=1, HALF=2, THIRD=3` selected in plan options dropdown
  ("All usable" / "Half usable" / "Thirds usable").
  Available gas = `(totalVolume - rockBottom) * usablePart`, where `usablePart = 2/3` for THIRD, else `1`.
  `4969f8d8` deliberately changed HALF from "divide by 2" to `1`, because the planned profile already
  contains the return leg. HALF/THIRD only additionally enabled turn pressure / turn time
  (`a79bfba9`, `29d2cea4` "hidden turn info for all usable strategy"), turn pressure = start - consumed / 2.
- `210d03f8` / `b2a08fc7` moved `Plan` into `DepthsService`; strategy switching was commented out
  (`// TODO restore Strategy`, `// TODO move strategy to Consumption algorithm selection`)
  when consumption moved into `scuba-physics` with the rock bottom (emergency ascent) reserve model.
  Leftovers today: `Strategies` enum (models.ts), `Plan.strategy/availablePressureRatio/needsReturn`,
  commented methods in `diveoptions.component.ts`, unused i18n keys `diveOptions.{all,half,third}Usable`,
  `DiveResults.needsReturn` + turn pressure/time rows in `diveinfo.component.html` (never shown).

## Decisions / assumptions

1. **Semantics follow the 2018 corrected model, applied on top of the current rock bottom reserve**:
   - `all` (default) — reserve = rock bottom (emergency ascent, at least min. tank reserve). Unchanged behavior.
   - `half` — reserve = rock bottom (profile already contains the way back); turn pressure and turn time shown.
   - `third` — reserve = rock bottom + 1/3 of the gas above rock bottom
     (`reserve = rb + (start - rb) / 3`, `rb` if tank has less than `rb`); turn pressure and turn time shown.
2. Rule is applied per tank (all tanks, incl. stages) in `Consumption` and per gas mixture in
   `ConsumptionByGas` (total of all tanks with that gas), via one pure helper in `scuba-physics`.
   Max. bottom time and "not enough gas" use the reserve, so they follow automatically.
3. Strategy is a **global application setting** next to primary/stage tank reserve
   (`AppSettings.reserveStrategy`), edited on the Settings page "Limits" card, persisted in preferences.
   Rationale: it is a reserve policy like the min. reserves; avoids changing per-dive URL format.
   Like the min. reserves it is not part of the shared URL (url parse keeps the local value).
4. New `scuba-physics` enum `ReserveStrategy { all = 1, half = 2, third = 3 }` (values match history),
   `ConsumptionOptions.reserveStrategy?` optional (defaults to `all`) for backwards compatibility.
   Planner `Strategies` enum and `Plan` strategy leftovers are removed; `needsReturn` comes from the setting
   (still only for single tank, as today in `planner.service.ts`).
5. DTO backwards compatibility: `AppOptionsDto.reserveStrategy?` and `ConsumptionOptionsDto.reserveStrategy?`
   optional; missing/invalid value normalizes to `all`.
6. i18n: labels move to `settings.allUsable/halfUsable/thirdUsable` + new `settings.reserveStrategyLabel`
   in all locales; dead `diveOptions.*Usable` keys removed.

## Out of scope

Per-dive strategy, multi tank turn pressure, URL sharing of the strategy.
