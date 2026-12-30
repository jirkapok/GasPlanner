# AI integration release 2, part 2: dive profile chart — design

Issue: [#141 AI integration/MCP](https://github.com/jirkapok/GasPlanner/issues/141)
Branch: `feature/141-ai-integration-chart`
Follows [the AI integration design](2026-11-15-ai-integration-design.md) and replaces its
[Stage 7](2026-11-15-ai-integration-design.md#stage-7--dive-profile-chart-as-svg).

## Intent

A diver who plans a dive with their AI assistant sees the profile of the dive, not only its numbers: where the depth
changes, where the stops and gas switches are and how close the profile gets to the ceiling.

## Goals

- MCP server: every successful `plan_dive` shows the profile chart in the chat, in clients supporting MCP Apps.
- Skill: the command writes the chart as an SVG file.
- Both charts come from one shared function in `scuba-physics`.

## Non-goals

- Emergency ascent line, tissue heat map, hovering over the chart, zoom.
- Chart as PNG image, chart as image block of the tool result.
- Replacing the Plotly chart of the application.
- Charts of repetitive and rebreather dives beyond what the plan itself supports (later stages).

## Anti-goals (failure even if it works)

- The chart shows other numbers than the text result or than the application for the same dive.
- A client without MCP Apps gets a worse result than today (the text result stays complete).
- The chart multiplies the tokens of a plan, e.g. by ceilings of every second.
- `scuba-physics` or the MCP core gain a dependency on the DOM or Node-only APIs.

## Constraints

- AI clients don't accept SVG images from tools.
- The MCP core can't use Plotly, which needs a DOM.
- The display test of 2026-12-30 (see
  [the results](2026-11-15-ai-integration-design.md#display-test-of-images-2026-12-30)): Claude Desktop draws an MCP
  Apps view with SVG in the chat, claude.ai opens an SVG file of a Skill in its side panel. MCP Apps in claude.ai
  and in other clients were not tested.

## Approaches

| Approach | Trade-off |
| --- | --- |
| **A. MCP Apps view (server), SVG file (Skill)** | No image conversion. Clients without MCP Apps show no chart, the Skill chart needs a click to open. |
| B. A plus PNG file of the Skill | Chart directly in the chat, but SVG has to be turned into PNG incl. text without DOM or Node APIs, which is a lot of work or a heavy dependency. |
| C. PNG image block of the tool result | Works without MCP Apps, needs the same conversion as B, costs tokens with every plan. |

**The owner chose A**: it works in both tested clients with the least code.

## Design

```
scuba-physics   chart data (profile, ceilings, gas switches) → SVG text
MCP server      plan_dive → text and structured result (as today) + view ui://…, which draws the SVG
Skill           plan_dive --chart <file.svg> → SVG file, its path in the output
```

### Chart content

- Depth over time of the whole calculated profile, incl. the ascent, stops and the safety stop; depth grows downwards.
- Ceiling as a filled area, average depth as a dotted line.
- Gas switches marked and labelled with the gas name.
- Axes with ticks in minutes and meters, a legend. English texts, as the rest of the AI results.
- Colors as the application chart, on a white background, so it is readable in dark clients.
- A failed plan has no chart.

### Data

`plan_dive` output gains the chart data: the calculated profile segments (with their gas), the ceilings and the gas
switches. Ceilings are sampled, so their count stays small for long dives; the sampling keeps the deepest ceiling.
The average depth is computed from the profile. The fields are documented in the output schema as chart data, existing
fields don't change.

Changed by the owner after the implementation: the MCP server sends the chart data in the `_meta` of the tool result,
read by the view only, not in the structured result and its output schema, so the AI doesn't pay for them with tokens.
The Skill output doesn't contain them either, only the path of the written SVG file.

### MCP server

- `plan_dive` refers to a `ui://` resource, a self contained HTML view (no network access) with the chart function.
  The view draws the chart from the structured result of the tool.
- Uses `@modelcontextprotocol/ext-apps`, the official MCP Apps package (about 230 KB added to the bundle).
- The QR code image and the text result stay as they are.

### Skill

- `--chart <file>` writes the SVG, behaving as `--qr`: the output gets the file path, or the reason it can't be written.
- `SKILL.md` tells the AI to write the chart with every plan and show the file.

### Documentation

`doc/ai.md`, `README.md`, `SKILL.md`, `manifest.json` and the tool description mention the chart and where it is shown.

## Testing

- Chart function: well formed SVG with the profile, ceiling, average depth, gas switches and axes of reference dives;
  the drawn points match the profile of the plan.
- Ceiling sampling: bounded count, the deepest ceiling kept.
- MCP server: the tool declares the view, the resource returns it, the view draws the chart from a tool result
  (in a browser, as in the display test).
- Skill command: the file is written, a write failure is reported without failing the plan.
- Manual: a decompression dive with a gas switch in Claude Desktop (MCP server) and claude.ai (Skill).

## Left to the builder

File and function names, chart size and tick spacing, sampling of the ceilings, how the view is bundled.
