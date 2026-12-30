---
name: dugong-dive-planner
description: Plans recreational and technical open circuit and rebreather (pSCR, mCCR, eCCR) scuba dives with the Dugong Gas Planner (Bühlmann ZHL-16C with gradient factors) - decompression stops, runtime, gas consumption and reserve per tank, oxygen toxicity (CNS, OTU), gas density and warnings. Use it when the user asks to plan a dive (single level or multilevel), check if the gas is enough or which decompression stops a dive needs.
---

# Dugong dive planner

Version: 0.34.0

Calculates a dive plan with the same code as the Dugong Gas Planner application (<https://dugong.online>).
Never calculate the plan yourself, always run the bundled command.

## When to use

- The user wants to plan an open circuit or rebreather scuba dive: a single depth, or several depth levels, and tanks.
- The user asks about decompression stops, the no decompression limit, gas consumption, reserve or oxygen toxicity of such a dive.

Not supported in this version: repetitive dives (surface interval) and
the application calculators (SAC, nitrox, blending, ...). Say so instead of guessing.

## How to run

Node.js 20 or newer is required. Write the input JSON to a file and run from this Skill directory:

```bash
node scripts/dugong.mjs plan_dive --input dive.json
```

or pass the JSON on the standard input: `node scripts/dugong.mjs plan_dive < dive.json`.
Add `--chart <file>` to write the chart of the dive profile as SVG image and `--qr <file>` to write the QR code of the link
as PNG image, choose files outside of this Skill folder:

```bash
node scripts/dugong.mjs plan_dive --input dive.json --chart /tmp/dive-chart.svg --qr /tmp/dive-qr.png
```

Exit code 0 prints the plan as JSON, exit code 1 prints `{ "errors": ["field: message", ...] }`: fix the input
(or ask the user) and run again.

## Input

All units are metric. Example: [examples/air-30m.json](examples/air-30m.json).

Define the profile in one of two forms, never both:

- Single depth:
  - `depth`: maximum depth in meters, more than 0 up to 350.
  - `bottomTime`: minutes from the start of the dive (including the descent) to the start of the ascent, 1 - 1440.
- Several levels:
  - `segments`: parts of the dive in order, without the final ascent and decompression.
    - `startDepth`, `endDepth`: meters, 0 - 350. Equal values are a stay at that depth, different ones are travel.
    - `duration`: minutes, more than 0, total of all segments at most 1440.
    - `tank` (optional): number of the breathed tank, the order in `tanks` starting at 1, default 1.

Example of 20 minutes at 30 m followed by 20 minutes at 15 m:

```json
{
  "tanks": [{ "size": 24, "startPressure": 200, "o2": 21 }],
  "segments": [
    { "startDepth": 30, "endDepth": 30, "duration": 20 },
    { "startDepth": 15, "endDepth": 15, "duration": 20 }
  ]
}
```

Travel, which the segments don't describe (the descent to the first one, or a gap between two depths), is added with
the descent or ascent speed. Its duration is taken from the following segment, so the total time doesn't change.
A segment has to be longer than the travel leading to it.

Other fields:

- `tanks` (required, at least one): the first tank is the bottom gas, the others are decompression gases.
  - `size`: water volume in liters, 1 - 50 (e.g. 15, or 24 for twin 12 l).
  - `startPressure`: pressure of the filled tank in bars, 1 - 350.
  - `o2`: oxygen content in %, 1 - 100 (21 for air, 32 for EAN32, 50 for EAN50, 100 for oxygen).
  - `he`: helium content in %, 0 - 99, default 0. `o2` + `he` must not exceed 100.
- `options` (optional, defaults are the same as for a new dive in the application):
  - `gfLow`, `gfHigh`: gradient factors in %, 10 - 120, default 40 / 85, `gfLow` must not be higher than `gfHigh`.
  - `salinity`: `fresh` (default), `brackish` or `salt`.
  - `altitude`: altitude of the dive site in meters, 0 - 5000, default 0.
  - `maxPpO2`, `maxDecoPpO2`: maximum oxygen partial pressure at the bottom / during decompression in bars, default 1.4 / 1.6.
  - `ascentSpeed50perc`, `ascentSpeed50percTo6m`, `ascentSpeed6m`, `descentSpeed`: meters/minute, default 9, 3, 3, 18.
  - `lastStopDepth`: last decompression stop in meters, 3 - 6, default 3.
  - `safetyStop`: `never`, `auto` (default, dives deeper than 10 m) or `always`.
  - `gasSwitchDuration`, `problemSolvingDuration`: minutes, 1 - 100, default 2 / 1.
  - `maxEND`: maximum narcotic depth in meters, 1 - 100, default 30. Deeper use of a gas is reported in `events`.
  - `oxygenNarcotic`: count oxygen as narcotic gas, default `true`.
  - `cnsLimits`: oxygen toxicity limits, `noaa` (default) or `revised2025`.
  - `reserveStrategy`: `all` (default, everything above the rock bottom is usable), `half` (half out, half back, the
    numbers are the same as `all`) or `third` (third out, third back, third kept as reserve). The result has no turn
    pressure or turn time, don't calculate them and don't present `reservePressure` as turn pressure. The application
    shows them for a dive with one tank.
  - `airBreaks`: `{ "enabled": true, "oxygenDuration": 20, "bottomGasDuration": 5 }`, durations in minutes 1 - 100
    (defaults shown), air breaks are disabled by default.
  - `decoStopDistance`: distance between decompression stops in meters, 1 - 10, default 3.
  - `roundStopsToMinutes`: round decompression stops up to whole minutes, default `false`.
- `rebreather` (optional, omit for open circuit), see [Rebreathers](#rebreathers).
- `diver` (optional): `rmv` respiratory minute volume in liters/minute, 5 - 90, default 20; `stressRmv` default 1.5 x `rmv`.

## Rebreathers

`rebreather` has the `circuit` and optionally the values of that circuit only, defaults shown:

- `pscr`: `injectionRatio` 8 (4 - 20), `metabolicO2` 1 l/min (0.5 - 4). The tank of a segment is the supply gas.
- `mccr`: `setpoint` 1.3 bar (0.4 - 1.6), `o2Flow` 0.8 l/min (0.3 - 3), `loopVolume` 6 l (2 - 10), `metabolicO2`.
- `eccr`: `descentSetpoint` 0.7, `bottomSetpoint` 1.1, `decoSetpoint` 1.3 bar (0.4 - 1.6, descent not above bottom),
  `setpointSwitchDepth` 20 m (3 - 30), `loopVolume`, `metabolicO2`.

For `mccr` and `eccr` tank 1 is the diluent and tank 2 the oxygen (`o2` 100), all other tanks are bailout gases.
The emergency ascent and the reserve are open circuit from all tanks. For `pscr` tanks not used by the segments are
bailout gases, or gases to switch to during decompression.

```json
{
  "depth": 30,
  "bottomTime": 20,
  "tanks": [
    { "size": 3, "startPressure": 200, "o2": 21 },
    { "size": 3, "startPressure": 200, "o2": 100 },
    { "size": 11, "startPressure": 200, "o2": 32 }
  ],
  "rebreather": { "circuit": "eccr", "bottomSetpoint": 1.2, "decoSetpoint": 1.3 }
}
```

## Output

- `segments`: the planned profile `{ startDepth, endDepth, duration, gas, added }`, `added` is travel added by the planner.
- `noDecoDive`, `noDecoLimit` (min, `null` when there is no practical limit at the depth, i.e. 1000 min or more, e.g. shallow dives), `runtime` (min), `timeToSurface` (min, emergency ascent), `maxDepth`, `averageDepth` (m).
- `decoStops`: `{ depth, duration, gas }` of the ascent incl. gas switches and the safety stop.
- `tanks`: per tank `startPressure`, `endPressure`, `reservePressure` (bar), `consumedVolume` (l), `hasReserve`.
- `cns` (%), `otu`, `maxDensity` (g/l at depth).
- `shareUrl`: opens the dive in the application. Missing when the application can't open the same dive,
  `shareUrlReasons` tells why, e.g. decimals the application rounds.
- `qrCodeFile`: written QR code image with `--qr`, or `qrCodeError` when it can't be written.
- `chartFile`: written chart with `--chart`, or `chartError` when it can't be written.
- `profileTable`: markdown table of the whole profile as the application shows it: symbol (↓ descent, ↑ ascent,
  → swim at the depth, ⇄ gas switch), depth, duration, run time and gas.
- Rebreathers only: `circuit`, `role` of each tank (`diluent`, `oxygen`, `supply`, `bailout`),
  `bailoutProfileTable` (the dive till the problem at the bottom and the open circuit ascent). `profileTable` shows the
  held setpoint (SP) of mCCR and eCCR, `decoStops` are on the loop, `timeToSurface` is of the bailout ascent.
- `events`: warnings and errors with a message, e.g. `lowPpO2`, `highPpO2`, `highGasDensity`, `noDecoEnd`. A rebreather
  loop reports `ppO2OutOfRange` instead of the two ppO2 ones.
- `errors`: the plan was not calculated when not empty.
- `disclaimer`: text to show to the user.

## Rules

- For a rebreather ask the user for the gases and tanks (mCCR and eCCR: diluent, oxygen, bailout) and for mCCR and
  eCCR the setpoints, don't invent tanks. Tell which settings were used and show the `bailoutProfileTable` as it is.
- On mCCR and eCCR the planner counts the emergency ascent on the diluent and oxygen first, the same as the
  application. `hasReserve: false` on them means the ascent counts on more gas than they keep after the dive, report
  it. The `reservePressure` of the other bailout tanks is then not the gas a bailout needs from them: never derive
  bailout tank sizes from it and never call them enough because of it.
- When the user gives depth levels without travel times, ask the user for the travel times first. If they don't know
  or don't care, leave the travel out and tell which segments were added (`added: true`), and that their duration is
  part of the following segment.
- Write the chart with every plan (`--chart`) and give the user the file to open. It shows depth, ceiling,
  average depth and gas switches, don't draw your own chart.
- Show the `profileTable` with every plan as it is, with all its columns, don't shorten or rebuild it.
- Show the `shareUrl` with every plan and offer the QR code. Without `shareUrl` tell why (`shareUrlReasons`).
  The link carries the dive, not the settings of the recipient's application, so reserve and warnings can differ there.

- Always show the `disclaimer` to the user with the plan.
- Never present the plan as authoritative: it is for planning and education, the diver verifies it with their training and dive computer.
- Always report tanks with `hasReserve: false` and all `events` to the user.
