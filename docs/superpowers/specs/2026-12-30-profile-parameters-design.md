# AI integration release 2, stage 2: profile parameters, rebreathers, imperial units — design

Issue: [#141 AI integration/MCP](https://github.com/jirkapok/GasPlanner/issues/141)
Branch: `feature/141-ai-integration-parameters` (from `feature/141-ai-integration-chart`)
Follows [the AI integration design](2026-11-15-ai-integration-design.md), section "Order of Release 2 stages".

## Intent

A diver gets the same plan from their AI assistant as from the application, whatever options, breathing apparatus
and units they dive with.

## Parts

Each part has its own plan, in this order.

1. Options of the dive options card missing in `plan_dive` (this design).
2. Rebreathers (pSCR, mCCR, eCCR) with diluent, oxygen and bailout tanks and setpoints.
3. Imperial units. Decided by the owner: a `units: "imperial"` setting of each request, all inputs, results, profile
   table, chart and link are in imperial units, as with the switch in the application. The alternative (metric tool,
   the AI converts) was rejected: the AI does the arithmetic and rounding differs from the application.

## Part 1: options

New optional fields of `options`, named as the library `Options`, defaults of a new dive in the application:

| Field | Values | Default |
| --- | --- | --- |
| `maxEND` | m, narcotic depth range of the application (1 - 100) | 30 |
| `oxygenNarcotic` | boolean | true |
| `cnsLimits` | `noaa`, `revised2025` | `noaa` |
| `reserveStrategy` | `all`, `half`, `third` | `all` |
| `airBreaks` | `{ enabled, oxygenDuration?, bottomGasDuration? }`, durations 1 - 100 min | off, 20 / 5 |
| `decoStopDistance` | m, range of the application (1 - 10) | 3 |
| `roundStopsToMinutes` | boolean | false |

- Input only: the output doesn't change. The turn pressure of the half and third strategies isn't part of this work.
- The share link already carries these values. No link, when the application would round them
  (`maxEND`, `decoStopDistance` not in whole meters).
- Not part of it: ignored issues, certification limits, minimum tank reserve, maximum gas density, the
  "Recreational" and "Recommended" buttons (presets of values the AI can set).

## Testing

- Schema: ranges and unknown values are refused with readable errors.
- Plan: each option reaches the calculation and results equal the application planning; air breaks, rounding and
  reserve strategy visibly change the plan.
- Link: a dive with all new options loads in the application unchanged.
