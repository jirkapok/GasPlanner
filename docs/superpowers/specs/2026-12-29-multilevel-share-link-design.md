# AI integration release 2, part 1: multilevel dives, link and QR code — design

Issue: [#141 AI integration/MCP](https://github.com/jirkapok/GasPlanner/issues/141)
Branch: `feature/141-ai-integration-multilevel`
Extends: [AI integration design](2026-11-15-ai-integration-design.md), whose constraints and anti-goals still apply.

## Intent

A diver describes a dive with several depth levels to their AI assistant, gets the same numbers the app's complex view
shows, and can open that dive in the app from a link or a QR code.

## Release 2 order

Release 2 is built in parts, each with its own design, plan and release (owner: multilevel first).
This design is part 1: multilevel dives and Stage 6 (link and QR code). Later: profile chart SVG (Stage 7),
repetitive dives, rebreathers, calculators. *(order of the later parts is the builder's proposal, not confirmed)*

## Goals

- `plan_dive` (MCP tool and Skill command) plans multilevel open circuit dives.
- The AI asks the user for travel times between levels. Travel the input doesn't describe is added by the tool using the
  configured descent or ascent speed.
- Every plan returns a link opening the same dive in <https://dugong.online> and a QR code of that link.

## Non-goals

- Profile chart, repetitive dives, rebreathers, calculators.
- Custom rock bottom (emergency ascent start) time: the app's default, the deepest point, is used.
- Any change of the app UI or of the share URL format.

## Anti-goals

- Release 1 input (`depth` + `bottomTime`) stops working or returns different numbers.
- A multilevel plan differs from the app's complex view for the same rows.
- A two level request is planned as a slow slope between the levels.
- A returned link which the app refuses to load, or which opens a different dive.

## Approaches to the multilevel input

| | Input | Trade-off |
| --- | --- | --- |
| A | Levels `{depth, duration}`, tool adds all travel | Hard to get wrong, can't describe a deliberate slow slope |
| **B (chosen by the owner)** | The app's rows | Expresses everything the app can, the AI has to handle travel times |
| C | Levels with optional travel time | Covers slopes, one more concept than the app has |

The owner chose B, with the AI asking the user for travel times and the tool adding the missing ones.

## Input

`segments` is new and replaces `depth` + `bottomTime`: exactly one of the two forms must be given.

```json
"segments": [
  { "startDepth": 30, "endDepth": 30, "duration": 20 },
  { "startDepth": 15, "endDepth": 15, "duration": 20 }
]
```

- `startDepth`, `endDepth` (m, 0–350), `duration` (min, more than 0), optional `tank` (1-based index into `tanks`,
  default 1). `startDepth` equal to `endDepth` is a stay at that depth, otherwise it is travel.
- `startDepth` is required *(builder's call, adds the app's "From" column to approach B)*: without it a level
  `{endDepth: 15, duration: 20}` after 30 m can't be told apart from a 20 minute slope up to 15 m, so missing travel
  couldn't be detected.
- Errors are readable and name the row and field: both or none of the two forms, unknown tank, total duration over 1440 min.

### Adding missing travel

- Travel is missing when the first row doesn't start at 0 m (added: 0 m to its start) or a row doesn't start where the
  previous one ended (added: previous end to this start).
- Duration = depth difference / speed, rounded up to 0.1 min, as the app computes a descent.
  Down: `descentSpeed`. Up: `ascentSpeed50perc` *(builder's call, the app has three ascent speeds for calculated ascent
  only)*.
- **Added travel is extra time** *(builder's call, reading "they will be added")*: a row's `duration` is exactly what the
  input says. This differs from `bottomTime`, which includes the descent: 30 m for 20 min as a single row runs about
  1.7 min longer than `depth: 30, bottomTime: 20`. The AI instructions say so.
- The added descent is breathed from the tank of the first row, other added travel from the tank of the row before it
  *(builder's call)*.
- The final ascent and decompression after the last row are calculated as today.

### AI instructions (tool description and `SKILL.md`)

- When the user gives levels without travel times, ask for them before planning.
- If the user doesn't know or doesn't care, leave the travel out, and say which travel rows the tool added.
- Say that with `segments` a row's duration is time on that row only, while `bottomTime` includes the descent.

## Output

- `segments`: the rows actually planned (`startDepth`, `endDepth`, `duration`, `gas`, `added`), in both input forms.
- `noDecoDive` with `segments` input: the calculated profile has no ceiling below the surface *(builder's call)*.
  Single depth input keeps today's rule. `noDecoLimit` stays the number the app shows.
- `shareUrl`, `qrCode` (see below). A failed plan has neither.
- The other fields are unchanged.

## Link and QR code (Stage 6 of the original design)

- A pure share URL encoder moves into `scuba-physics` (dive DTOs → query string). `PlanUrlSerialization` delegates to it,
  parsing stays in the app, its existing spec passes unchanged.
- `shareUrl` = `https://dugong.online/?<query>`, always metric.
- `ao` selects the simple view only for single depth input the simple view can hold (one tank, no helium, content within
  its ranges); everything else opens the complex view. This corrects the original design, which said "simple view for a
  single level dive": the app refuses such a link with deco tanks or trimix.
- The app's link validation is stricter than the tool in places (e.g. gas switch duration up to 10 min, the tool allows
  100). When the app would refuse the link, `shareUrl` and `qrCode` are left out and the result says why.
- The recipient's app settings (reserve, maximum density, certification limits) aren't part of the link, so warnings and
  reserve can differ there; the instructions say the link carries the dive, not the settings.
- QR code is a **PNG** *(builder's call, changes the original SVG: AI clients don't accept SVG images from tools)*,
  generated without DOM, canvas or Node APIs. MCP returns it as an image content block; the Skill CLI writes it to a
  file and prints its path. A link too long for a QR code returns the link alone.
- The AI shows the link with every plan and offers the QR code.

## Constraints

- `scuba-physics` and `dugong-mcp/src/core`: no Angular, no Node-only APIs (the CLI entry point may write the QR file).
- Release 1 schema stays valid; this is additive (`feat`, minor version).

## Documentation

`doc/ai.md`, `README.md`, `SKILL.md` and the tool description: multilevel is supported, example prompts, link and QR code.

## Verification

- Library tests: URL encoder; adding travel (missing descent, gap between levels, nothing missing).
- MCP tests: multilevel reference dives equal `PlanningTasks` run the app's way; Release 1 tests pass unchanged.
- Generated links, simple and complex, load in the app as the same dive (planner test); QR code decodes to the link.
- Manual, with Claude: "Plan a dive to 30 m for 20 minutes and then 15 m for 20 minutes on air, 15 l 200 bar" (asks for
  travel times), the link opens the same numbers, the QR code is visible and scannable in Claude Desktop and claude.ai.
  **Risk:** whether these clients show a tool's image to the user isn't verified; if not, the link still works.

## Left to the builder

File and function names, the QR and PNG code, test fixtures, wording of the descriptions.
