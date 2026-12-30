# Dive profile chart (and Skill plugin icon) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** `plan_dive` shows the dive profile chart (MCP Apps view, Skill SVG file) and the Claude.ai Skill zip is also a plugin with the project icon.

**Architecture:** `scuba-physics` builds compact chart data from a calculated profile and renders it to SVG text. The MCP server returns the data and serves a self contained `ui://` view that draws it; the Skill CLI writes the SVG file.

**Tech Stack:** TypeScript, Vitest, `@modelcontextprotocol/ext-apps` 1.x (the SDK is 1.x), esbuild, PowerShell.

**Spec:** `docs/superpowers/specs/2026-12-30-profile-chart-design.md`

## Global Constraints

- Both charts come from one shared function in `scuba-physics`; no DOM or Node API in `scuba-physics` or `projects/dugong-mcp/src/core`.
- The chart shows the same numbers as the text result. Failed plan has no chart.
- Depth grows downwards; ceiling filled area; average depth dotted; gas switches marked and labelled with the gas name; axes in minutes and meters; legend; English; app colors on white.
- Ceilings are sampled (at most 60), the deepest is kept. Existing output fields don't change.
- The view has no network access. The QR image and text result stay as they are.

## Review Focus

- Very long dive (1440 min): chart data stays small and ticks stay readable (Task 1, 2 tests).
- Dive without any ceiling: empty `ceilings`, chart still valid, no `NaN` (Task 1, 2).
- Gas names or numbers never produce broken XML (escaping, Task 2).
- Tool result without chart (failed plan): view draws nothing and doesn't throw (Task 4).
- Skill zip built on Linux CI must contain the hidden `.claude-plugin` folder (Task 6 smoke check).

---

### Task 1: Chart data in scuba-physics
- [ ] Status

**Files:** Create `projects/scuba-physics/src/lib/charts/ProfileChartData.ts`, `ProfileChartData.spec.ts`; modify `src/public-api.ts`.

**Interfaces (Produces):**
```ts
interface ProfileChartData {
    segments: { startDepth: number; endDepth: number; seconds: number; gas: string }[];
    ceilings: { second: number; depth: number }[];
    gasSwitches: { second: number; depth: number; gas: string }[];
}
class ProfileChartDataFactory { static create(segments: Segment[], ceilings: Ceiling[]): ProfileChartData }
const maxCeilingSamples = 60;
```

- [ ] **Step 1: Failing tests:** segments map 1:1 with depths rounded to 2 decimals; gas switch at the start second and depth of the first segment with another gas name, none for one gas; 10000 ceilings give `length <= 60`, ordered by time, containing the deepest; all zero ceilings give `[]`.
- [ ] **Step 2:** `npx ng test scuba-physics --no-watch --include='**/ProfileChartData.spec.ts'` fails.
- [ ] **Step 3:** Implement (equal time buckets, the deepest ceiling of each), export.
- [ ] **Step 4:** Tests pass, `npm run lint`.
- [ ] **Step 5:** Commit `feat: #141 profile chart data`.

### Task 2: SVG rendering in scuba-physics
- [ ] Status

**Files:** Create `lib/charts/ProfileChartSvg.ts`, `chartScale.ts`, `ProfileChartSvg.spec.ts`; modify `public-api.ts`.

**Interfaces:** Consumes `ProfileChartData`. Produces `profileChartSvg(data: ProfileChartData): string` (800x450, `''` for no segments); elements have classes `depth`, `ceiling`, `average-depth`, `gas-switch`.

- [ ] **Step 1: Failing tests** (parse with `DOMParser`): no `parsererror`; `.depth` points match segment ends scaled (first at plot origin, max depth below); `.ceiling` present only with ceilings; `.average-depth` dotted, its last point at `AverageDepth` of the profile; `.gas-switch` text equals gas name, `<` escaped; axis titles `Time [min]`, `Depth [m]`; legend `Depth`, `Avg. depth`, `Ceiling`; 1440 min has at most 13 time ticks; no `NaN`.
- [ ] **Step 2:** Fail. **Step 3:** Implement. **Step 4:** Pass, lint. **Step 5:** Commit `feat: #141 profile chart SVG`.

### Task 3: plan_dive returns chart data
- [ ] Status

**Files:** Modify `projects/dugong-mcp/src/core/planDive.ts`, `planDiveResult.ts`, `planDiveTool.ts` (output schema); tests `planDive.spec.ts`, `planDiveTool.spec.ts`.

**Interfaces:** Produces `PlanDiveResult.chart?: ProfileChartData` (absent for failed plan).

- [ ] **Step 1: Failing tests:** trimix deco dive with EAN50: segment seconds sum equals `runtime`, one gas switch to `EAN50`, max segment depth equals `maxDepth`, ceilings not empty; no-deco dive has empty ceilings; failed plan has no `chart`; structured content passes the schema and contains `chart`.
- [ ] **Step 2:** Fail (`npm run build-lib` then `npm run test-mcp-ci`). **Step 3:** Implement. **Step 4:** Pass, lint. **Step 5:** Commit `feat: #141 chart data in plan_dive result`.

### Task 4: MCP Apps view
- [ ] Status

**Files:** Create `src/view/chartView.ts`, `src/view/chartView.spec.ts`, `src/core/chartViewResource.ts`, `src/core/dugong-chart-view.d.ts`; modify `core/server.ts`, `core/planDiveTool.ts`, `stdio.ts`, `build/build-mcp.ps1`, root `package.json`.

**Interfaces:** Produces `createServer(chartViewScript: string)`, `chartViewUri = 'ui://dugong/profile-chart.html'`, `chartViewHtml(script: string): string`.

- [ ] **Step 1:** `npm install -D @modelcontextprotocol/ext-apps@^1.7.5 --legacy-peer-deps`.
- [ ] **Step 2: Failing tests:** tool `_meta.ui.resourceUri` equals `chartViewUri`; resource read returns mimeType `text/html;profile=mcp-app` containing the script and no `http` `src`/`href`; a script with `</script>` can't close the tag; browser test (esbuild bundle of `chartView.ts`, Playwright Chromium, host page answering `ui/initialize`): posting `ui/notifications/tool-result` draws `svg .depth`, a result without chart draws no `svg`.
- [ ] **Step 3:** Implement with `registerAppTool`, `registerAppResource`, `App`. Build script bundles the view (`--platform=browser --format=iife --minify`) to `dist/dugong-mcp/view/chartView.txt` and bundles stdio with `--alias:dugong-chart-view=<that file> --loader:.txt=text`.
- [ ] **Step 4:** `npm run test-mcp-ci`, `npm run build-mcp`, lint.
- [ ] **Step 5:** Commit `feat: #141 MCP Apps view of the dive profile chart`.

### Task 5: Skill `--chart`
- [ ] Status

**Files:** Modify `core/commands.ts`, `cli.ts`, `commands.spec.ts`.

**Interfaces:** Produces `interface FileOutput { file: string; write: (data: Uint8Array | string) => void }`, `executeCommand(command, readInput, outputs?: { qr?: FileOutput; chart?: FileOutput })`, `CommandLine.chartFile`, result fields `chartFile` / `chartError`.

- [ ] **Step 1: Failing tests:** `--chart c.svg` parsed in any order with `--qr`; written text starts with `<svg`, output has `chartFile`; throwing write gives `chartError` `Chart can't be written: <reason>` and exit 0; failed plan writes nothing.
- [ ] **Step 2:** Fail. **Step 3:** Implement. **Step 4:** Pass, lint, `npm run build-mcp`.
- [ ] **Step 5:** Commit `feat: #141 Skill writes the dive profile chart`.

### Task 6: Plugin manifest with the project icon
- [ ] Status

**Files:** Create `projects/dugong-mcp/skill/.claude-plugin/plugin.json`, `src/skillPlugin.spec.ts`; modify `build/build-mcp.ps1`, `build/bump-version.ps1`, `.releaserc.json`.

`plugin.json`: `name` `dugong-dive-planner`, `displayName` `Dugong Gas Planner`, `version` as `manifest.json`, `description`, `author`, `homepage`, `license` `MIT`, `icon` `./icon.png`. `SKILL.md` stays at the root, so the zip still uploads as a Skill. `icon.png` is copied at build from `projects/planner/src/assets/icons/icon-512x512.png` (no duplicate in git).

- [ ] **Step 1: Failing test:** name equals the `SKILL.md` name, version equals `manifest.json`, `icon` is `./icon.png`.
- [ ] **Step 2:** Fail. **Step 3:** Implement; copy with `-Force` and zip with `[System.IO.Compression.ZipFile]::CreateFromDirectory` (both keep hidden folders on Linux); build fails when the zip misses `SKILL.md`, `.claude-plugin/plugin.json` or `icon.png`. Version bump and release assets include `plugin.json`.
- [ ] **Step 4:** Test, `npm run build-mcp`, `claude plugin validate dist/dugong-mcp/skill`.
- [ ] **Step 5:** Commit `feat: #141 project icon in the Claude plugin of the Skill`.

### Task 7: Documentation
- [ ] Status

**Files:** `doc/ai.md`, `README.md`, `projects/dugong-mcp/skill/SKILL.md`, `manifest.json`, tool description in `planDiveTool.ts`.

- [ ] **Step 1:** Mention the chart and where it is shown (Claude Desktop view; Skill SVG file, opened in the claude.ai side panel); `SKILL.md`: write the chart with every plan and show the file; describe the `chart` field and plugin upload.
- [ ] **Step 2:** `npm run test-mcp-ci`, `npm run lint`, `npm run build-mcp`.
- [ ] **Step 3:** Commit `docs: #141 dive profile chart`.
