# AI Integration Release 2, part 1: Multilevel Dives, Link and QR Code (#141) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `plan_dive` (MCP tool and Skill command) plans multilevel open circuit dives and returns a link and QR code opening the same dive in <https://dugong.online>.

**Architecture:** Two pure additions to `scuba-physics`: `ShareUrlEncoder` (moved out of the app's `PlanUrlSerialization`) and `TravelFactory` (adds travel the input doesn't describe). `dugong-mcp/src/core` accepts a second input form (`segments`), builds the app's plan rows from it, and adds the link (with reasons when the app couldn't open the same dive) and a PNG QR code.

**Tech Stack:** TypeScript, zod 4, `@modelcontextprotocol/sdk`, `qrcode` 1.5.4 (matrix only), Vitest, Angular 22 (planner).

**Spec:** `docs/superpowers/specs/2026-12-29-multilevel-share-link-design.md` (extends `2026-11-15-ai-integration-design.md`).

## Global Constraints

- Branch `feature/141-ai-integration-multilevel` (already created). Conventional Commits with `#141` before the summary, ending with `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.
- Before changing a file, fix its existing lint issues (`npx eslint <file>`) and commit that separately (`style:`/`refactor:`).
- `scuba-physics` and `dugong-mcp/src/core` import no `@angular/*`, `lodash` or Node built-ins; `src/core` uses no `Buffer`, `process` or `console`. Only `src/cli.ts`/`src/stdio.ts` use Node APIs and contain no logic.
- Release 1 input (`depth` + `bottomTime`) stays valid and returns the same numbers. Existing specs pass unchanged.
- The share URL format and the app's link loading don't change (mismatches are [#157](https://github.com/jirkapok/GasPlanner/issues/157), not this work). `PlanUrlSerialization.spec.ts` passes unchanged.
- Link base is exactly `https://dugong.online/?`, values always metric.
- Units on the wire: meters, bars, liters, minutes, % for gas content and gradient factors.
- Library specs/tests run after `npm run build-lib` for anything consuming the library. Single runs: library `npx ng test scuba-physics --no-watch --include='**/<name>.spec.ts'`, planner `npx ng test planner --no-watch --include='**/<name>.spec.ts'`, MCP `npx vitest run --config projects/dugong-mcp/vitest.config.mts <name>`.

## Review Focus

1. **Row not longer than the travel added before it** (30 m for 1 min): readable error naming the row and its minimum duration, never a negative or zero duration row (Tasks 2, 4).
2. **Rows returning to the surface** (30 m, 0 m, 20 m, or ending at 0 m): a result with a plan or `errors`, no exception (Task 4).
3. **One travel row only** (0 → 10 m in 20 min): planned, but no link, because the app ignores a plan with one segment (Task 5).
4. **All rows at 0 m**: validation error (Task 3).
5. **User rows after the deepest point at decompression depths** (a stay at 6 m): not listed in `decoStops`, even when the algorithm merges them with calculated segments (Task 4).

---

## File Structure

| File | Responsibility |
| --- | --- |
| Create `projects/scuba-physics/src/lib/workers/ShareUrlEncoder.ts` | Dive DTOs → share URL query. |
| Create `projects/scuba-physics/src/lib/depths/TravelFactory.ts` | Adds missing travel between plan rows. |
| Modify `projects/planner/src/app/shared/PlanUrlSerialization.ts` | Delegates encoding, keeps parsing. |
| Modify `projects/dugong-mcp/src/core/planDiveInput.ts` | `segments` input form. |
| Create `projects/dugong-mcp/src/core/planRows.ts` | Input → app plan `Segments` + `added` flags. |
| Modify `projects/dugong-mcp/src/core/planDive.ts`, `planDiveResult.ts`, `planDive.testing.ts` | Multilevel planning and output. |
| Create `projects/dugong-mcp/src/core/shareLink.ts` | Link, view choice, reasons for leaving it out. |
| Create `projects/dugong-mcp/fixtures/shareUrls.json` | Links checked by both the MCP and planner specs. |
| Create `projects/dugong-mcp/src/core/qrCode.ts`, `qrcode.d.ts` | PNG QR code. |
| Modify `planDiveTool.ts`, `commands.ts`, `src/cli.ts` | Image block, `--qr` option. |
| Modify `skill/SKILL.md`, `manifest.json`, `doc/ai.md`, `README.md` | Instructions. |

---

### Task 1: Share URL encoder in the library
- [ ] Status

**Files:**
- Create: `projects/scuba-physics/src/lib/workers/ShareUrlEncoder.ts`, `ShareUrlEncoder.spec.ts`
- Modify: `projects/scuba-physics/src/public-api.ts`, `projects/planner/src/app/shared/PlanUrlSerialization.ts`

**Interfaces:**
- Produces (exported from `scuba-physics`):
  - `interface ShareDiveDto { tanks: TankDto[]; plan: SegmentDto[]; diver: DiverDto; options: OptionsDto; rebreather?: RebreatherDto; surfaceInterval?: number; rockBottomTime?: number }`
  - `interface ShareViewDto { isComplex: boolean; imperialUnits: boolean }`
  - `class ShareUrlEncoder { static toDiveQuery(dive: ShareDiveDto): string; static toQuery(dive: ShareDiveDto, view: ShareViewDto): string }`. `toQuery` = `toDiveQuery` + `&ao=<0|1>,<0|1>`. `r`, `si`, `rb` are written only when the value is defined.

- [ ] **Step 1: Write the failing test** (a dive of one air tank 15 l/200 bar, rows 0→30 m 102 s and 30→30 m 1098 s, default diver and `DtoSerialization.fromOptions(new Options())`)

```ts
it('encodes the dive in the application url format', () => {
    const query = ShareUrlEncoder.toQuery(dive, { isComplex: false, imperialUnits: false });
    expect(query).toMatch(/^t=1-15-0-200-0\.21-0&de=0-30-102-1,30-30-1098-1&di=20,30&o=/);
    expect(query.endsWith('&ao=0,0')).toBe(true);
    expect(query).not.toMatch(/&(r|si|rb)=/);
});

it('marks only disabled tanks', () => {
    expect(ShareUrlEncoder.toDiveQuery({ ...dive, tanks: [{ ...dive.tanks[0], enabled: false }] })).toContain('t=1-15-0-200-0.21-0-0&');
});

it('writes surface interval and custom rock bottom time', () => {
    expect(ShareUrlEncoder.toDiveQuery({ ...dive, surfaceInterval: 3600, rockBottomTime: 600 })).toContain('&si=3600&rb=600');
});
```

- [ ] **Step 2: Run to verify it fails** — `ShareUrlEncoder` not found.
- [ ] **Step 3: Move** `toTanksParam`, `toDepthsParam`, `toDiverParam`, `toOptionsParam`, `toAirBreakParams`, `toRebreatherParam` into `ShareUrlEncoder`, working on the DTOs, with identical output. In `PlanUrlSerialization.toDiveUrl` build the `ShareDiveDto` with `DtoSerialization` (`fromTanks`, `fromSegments`, `fromDiver`, `fromOptions`); keep the existing conditions for `rebreather`, `surfaceInterval`, `rockBottomTime` there.
- [ ] **Step 4: Verify** — library spec PASS; `npm run build-lib`; `npm run test-ci` PASS with `PlanUrlSerialization.spec.ts` unchanged; `npm run lint`.
- [ ] **Step 5: Commit** — `refactor: #141 share url encoder in scuba-physics`

### Task 2: Missing travel in the library
- [ ] Status

**Files:**
- Create: `projects/scuba-physics/src/lib/depths/TravelFactory.ts`, `TravelFactory.spec.ts`
- Modify: `projects/scuba-physics/src/lib/depths/PlanFactory.ts`, `public-api.ts`

**Interfaces:**
- Produces:
  - `interface PlanRow { startDepth: number; endDepth: number; duration: number /* seconds */; tank: Tank }`
  - `interface PlannedRow extends PlanRow { added: boolean }`
  - `interface ShortRow { index: number /* 0 based input row */; travelDuration: number /* seconds */; depth: number /* travel target */ }`
  - `class TravelFactory { static addMissingTravel(rows: PlanRow[], options: Options): { rows: PlannedRow[]; shortRows: ShortRow[] } }`
  - `PlanFactory.travelDuration(depthDelta: number, speed: number): number` (seconds); `descentDuration` delegates to it, same rounding.

Rules: travel is missing when row 0 doesn't start at 0 m, or a row doesn't start at the previous row's end. Down uses `descentSpeed`, up `ascentSpeed50perc`. The travel is subtracted from the row it leads to. The added descent from the surface uses that row's tank, other added travel the previous row's tank. A row with `duration <= travel` is reported in `shortRows` and `rows` is then empty.

- [ ] **Step 1: Write the failing tests** (`tank` = air, `options` = `new Options()`; `stay(depth, minutes, t = tank)` builds a flat row)

```ts
it('takes the descent from the first row, as the simple plan', () => {
    const rows = TravelFactory.addMissingTravel([stay(30, 20)], options).rows;
    const simple = PlanFactory.createPlan(30, 20, tank, options).items;
    expect(rows.map(r => [r.startDepth, r.endDepth, r.duration, r.added]))
        .toEqual([[0, 30, simple[0].duration, true], [30, 30, simple[1].duration, false]]);
});

it('adds ascent between levels on the previous tank and takes it from the next row', () => {
    const rows = TravelFactory.addMissingTravel([stay(30, 20), stay(15, 20, deco)], options).rows;
    const ascent = rows[2];
    expect([ascent.startDepth, ascent.endDepth, ascent.tank, ascent.added]).toEqual([30, 15, tank, true]);
    expect(ascent.duration).toBe(PlanFactory.travelDuration(15, options.ascentSpeed50perc));
    expect(ascent.duration + rows[3].duration).toBe(Time.toSeconds(20));
});

it('adds nothing to complete rows', () => { /* 0→30 2 min, 30→30 18 min, 30→15 10 min: rows equal input, all added false */ });

it('reports rows not longer than the travel', () => {
    const result = TravelFactory.addMissingTravel([stay(30, 1)], options);
    expect(result.shortRows).toEqual([{ index: 0, depth: 30, travelDuration: PlanFactory.travelDuration(30, options.descentSpeed) }]);
    expect(result.rows).toEqual([]);
});
```

- [ ] **Step 2: Run to verify it fails.**
- [ ] **Step 3: Implement** `travelDuration` and `TravelFactory.addMissingTravel`. Don't mutate the input rows.
- [ ] **Step 4: Verify** — `npm run test-lib-ci` PASS; `npm run build-lib`; `npm run lint`.
- [ ] **Step 5: Commit** — `feat: #141 add missing travel between plan segments`

### Task 3: `segments` input form
- [ ] Status

**Files:**
- Modify: `projects/dugong-mcp/src/core/planDiveInput.ts`, `planDiveInput.spec.ts`, `planDive.ts`, `planDive.testing.ts` (compile fixes only)

**Interfaces:**
- Produces: `PlanDiveInput` with `depth?: number; bottomTime?: number; segments?: { startDepth: number; endDepth: number; duration: number; tank?: number }[]`; `planDiveInputSchema` rejects anything but exactly one form, so after parsing either `segments` or both `depth` and `bottomTime` are defined.

Ranges: `startDepth`, `endDepth` 0–350; `duration` more than 0, at most 1440; `tank` integer from 1; `segments` at least one item. Field descriptions say: `startDepth === endDepth` is a stay, otherwise travel; travel not described is added by the tool and taken from the following segment.

- [ ] **Step 1: Write the failing tests** (`messages(input)` returns `path.join('.') + ': ' + message` of each issue)

```ts
const tanks = [{ size: 15, startPressure: 200, o2: 21 }];
const level = { startDepth: 30, endDepth: 30, duration: 20 };

it('accepts segments', () => expect(planDiveInputSchema.safeParse({ tanks, segments: [level] }).success).toBe(true));
it.each([
    [{ tanks, segments: [level], depth: 30, bottomTime: 20 }],
    [{ tanks }],
    [{ tanks, depth: 30 }]
])('requires exactly one form %#', input => expect(messages(input)[0]).toContain('either depth and bottomTime, or segments'));
it('names unknown tank', () => expect(messages({ tanks, segments: [{ ...level, tank: 2 }] }))
    .toEqual(['segments.0.tank: Unknown tank 2, the number of tanks is 1']));
it('limits total duration', () => expect(messages({ tanks, segments: [{ ...level, duration: 800 }, { ...level, duration: 800 }] })[0])
    .toContain('at most 1440 min'));
it('requires a depth', () => expect(messages({ tanks, segments: [{ startDepth: 0, endDepth: 0, duration: 5 }] })[0])
    .toContain('deeper than 0 m'));
it('rejects zero duration', () => expect(messages({ tanks, segments: [{ ...level, duration: 0 }] })[0])
    .toMatch(/^segments\.0\.duration: /));
```

- [ ] **Step 2: Run to verify it fails.**
- [ ] **Step 3: Implement** with optional fields on the existing `strictObject` and a `superRefine` for the cross field rules.
- [ ] **Step 4: Verify** — `npm run test-mcp-ci` PASS (Release 1 specs unchanged); `npm run lint`.
- [ ] **Step 5: Commit** — `feat: #141 plan_dive segments input`

### Task 4: Multilevel planning
- [ ] Status

**Files:**
- Create: `projects/dugong-mcp/src/core/planRows.ts`
- Modify: `planDive.ts`, `planDiveResult.ts`, `planDiveTool.ts` (output schema), `planDive.testing.ts`, `planDive.spec.ts`

**Interfaces:**
- Consumes: `TravelFactory` (Task 2), `PlanDiveInput` (Task 3).
- Produces:
  - `createPlanRows(input, tanks: Tank[], options: Options): { plan: Segments; added: boolean[]; errors: string[] }`. `depth`/`bottomTime` → `PlanFactory.createPlan` and the existing not enough time message, `added` all false. `segments` → `TravelFactory`; each short row gives `segments.<index>.duration: Must be longer than <min> min, the travel to <depth> m is part of it` (`<min>` rounded up to 0.1).
  - `isComplexDive(tanks: Tank[], plan: Segment[]): boolean`: true unless there is one tank, no helium, O2 at least 21 %, and exactly two rows 0→D and D→D with D > 0. Used for the consumption request and, in Task 5, for the link.
  - `PlanDiveResult.segments: PlannedSegment[]`, `interface PlannedSegment { startDepth: number; endDepth: number; duration: number /* min, 1 decimal */; gas: string; added: boolean }`; empty for a failed plan.

Changes in `planDive`: `decoStops` come from `Segments.fromCollection(profile).partAfter(<plan duration>)` instead of `slice`. `noDecoDive`: unchanged rule for `bottomTime`; for `segments` it is `info.ceilings.every(c => c.depth <= 0)`.

- [ ] **Step 1: Write the failing tests.** Change `appReference(input, plan?: Segments)` in the testing helper to accept rows built by the test the app's way (default stays `createPlan`), and use `isComplex: true` when more than two rows.

```ts
const air = [{ size: 24, startPressure: 200, o2: 21 }];
const stay = (depth: number, duration: number) => ({ startDepth: depth, endDepth: depth, duration });
const twoLevels: PlanDiveInput = { tanks: air, segments: [stay(30, 20), stay(15, 20)] };

it('plans two levels with the added travel', () => {
    expect(planDive(twoLevels).segments.map(s => [s.startDepth, s.endDepth, s.duration, s.added])).toEqual(
        [[0, 30, 1.7, true], [30, 30, 18.3, false], [30, 15, 1.7, true], [15, 15, 18.3, false]]);
});

it('multilevel dive matches the app', () => { /* same four rows built with Segments.add and passed to appReference:
    expect runtime, stops, cns, otu and endPressures equal as in the 'trimix deco dive matches the app' test */ });

it('single level segments equal depth and bottom time', () => {
    const rows = planDive({ tanks: air, segments: [stay(30, 20)] });
    const simple = planDive({ tanks: air, depth: 30, bottomTime: 20 });
    expect({ ...rows, segments: [] }).toEqual({ ...simple, segments: [] });
});

it('reports a row shorter than its travel', () => expect(planDive({ tanks: air, segments: [stay(30, 1)] }).errors)
    .toEqual([expect.stringContaining('segments.0.duration: Must be longer than 1.7 min')]));

it.each([
    [[stay(30, 10), stay(0, 5), stay(20, 10)]],
    [[stay(30, 10), stay(0, 5)]]
])('doesn\'t fail on a return to the surface %#', segments => {
    const result = planDive({ tanks: air, segments });
    expect(result.errors.length > 0 || result.runtime > 0).toBe(true);
});

it('doesn\'t report user rows as deco stops', () => {
    const result = planDive({ tanks: air, segments: [stay(30, 20), stay(6, 10)] });
    const planned = result.segments.reduce((sum, s) => sum + s.duration, 0);
    const stops = result.decoStops.reduce((sum, s) => sum + s.duration, 0);
    expect(planned + stops).toBeLessThanOrEqual(result.runtime + 0.5);
});

it('multilevel dive without ceiling is no deco', () =>
    expect(planDive({ tanks: air, segments: [stay(18, 20), stay(9, 20)] }).noDecoDive).toBe(true));
```

- [ ] **Step 2: Run to verify they fail.**
- [ ] **Step 3: Implement** `planRows.ts`, move `notEnoughTime`/message there, adjust `planDive`, result types and the tool output schema.
- [ ] **Step 4: Verify** — `npm run build-lib`; `npm run test-mcp-ci` PASS; `npm run lint`.
- [ ] **Step 5: Commit** — `feat: #141 plan_dive multilevel dives`

### Task 5: Share link
- [ ] Status

**Files:**
- Create: `projects/dugong-mcp/src/core/shareLink.ts`, `shareLink.spec.ts`, `projects/dugong-mcp/fixtures/shareUrls.json`, `projects/planner/src/app/shared/PlanUrlSerialization.ai.spec.ts`
- Modify: `planDive.ts`, `planDiveResult.ts`, `planDiveTool.ts` (output schema), planner spec tsconfig if JSON import needs `resolveJsonModule`

**Interfaces:**
- Consumes: `ShareUrlEncoder` (Task 1), `isComplexDive` (Task 4).
- Produces:
  - `createShareLink(dive: ShareDiveDto, isComplex: boolean): { shareUrl?: string; reasons: string[] }` with `imperialUnits: false`.
  - `PlanDiveResult.shareUrl?: string`, `shareUrlReasons: string[]` (empty when the URL is present or the plan failed). `summaryText` adds `Open in Dugong: <url>` or `No link to the application: <reasons joined by '; '>`, before the disclaimer.

No URL, with one reason per cause, when the app would refuse or change the dive:

| Cause | Condition |
| --- | --- |
| refused | gas switch duration > 10 min; gradient factor > 100 %; stress RMV > 90 l/min (also the default 1.5 × RMV); a row shorter than 1 s |
| ignored | plan has one row |
| rounded to whole numbers | row depths, tank start pressure, altitude, the four speeds, last stop depth |
| rounded | tank size beyond 1 decimal; RMV or stress RMV beyond 2 decimals |

- [ ] **Step 1: Write the failing tests** (`plan = (extra) => planDive({ ...base, ...extra })`, `base` = 30 m, 20 min, 15 l air 200 bar)

```ts
it('links a simple dive to the simple view', () => expect(plan({}).shareUrl).toMatch(/^https:\/\/dugong\.online\/\?t=.*&ao=0,0$/));
it.each([
    ['deco tank', { tanks: [...base.tanks, { size: 11, startPressure: 200, o2: 50 }] }],
    ['helium', { tanks: [{ size: 15, startPressure: 200, o2: 21, he: 35 }] }],
    ['hypoxic nitrox', { tanks: [{ size: 15, startPressure: 200, o2: 18 }] }]
])('links %s to the complex view', (_, extra) => expect(plan(extra).shareUrl).toMatch(/&ao=1,0$/));

it.each([
    ['gas switch', { options: { gasSwitchDuration: 11 } }],
    ['gradient', { options: { gfHigh: 110 } }],
    ['stress RMV', { diver: { rmv: 61 } }],
    ['pressure', { tanks: [{ size: 15, startPressure: 200.5, o2: 21 }] }],
    ['depth', { depth: 30.5 }],
    ['speed', { options: { descentSpeed: 17.5 } }]
])('has no link for %s', (name, extra) => {
    const result = plan(extra);
    expect(result.shareUrl).toBeUndefined();
    expect(result.shareUrlReasons.join(' ').toLowerCase()).toContain(name.toLowerCase());
    expect(summaryText(result)).toContain('No link to the application');
});

it('has no link for a plan of one segment', () => {
    const result = planDive({ tanks: base.tanks, segments: [{ startDepth: 0, endDepth: 10, duration: 20 }] });
    expect(result.errors).toEqual([]);
    expect(result.shareUrl).toBeUndefined();
});

it.each(fixtures)('creates the link checked by the application: $name', f => expect(planDive(f.input).shareUrl).toBe(f.url));
```

- [ ] **Step 2: Run to verify they fail.**
- [ ] **Step 3: Implement** `shareLink.ts`; build the `ShareDiveDto` in `planDive` from the request DTOs.
- [ ] **Step 4: Add fixtures** `[{ name, input, url }]` for: the simple dive; a multilevel nitrox dive with a deco tank; a trimix dive with changed options. Fill `url` from the output.
- [ ] **Step 5: Write the planner spec** building the SUT like `PlanUrlSerialization.spec.ts` (`createSimpleSut`). For each fixture: `fromUrl(url.split('?')[1])`, then assert on the selected dive: segments `[startDepth, endDepth, duration, tankId]` equal the fixture's `de` rows; tanks' size, start pressure, O2, He equal `input.tanks`; `viewSwitch.isComplex` equals `ao`; `urlSerialization.toUrl()` equals the query of the fixture (nothing rounded or lost).
- [ ] **Step 6: Verify** — `npm run test-mcp-ci` and `npm run test-ci` PASS; `npm run lint`.
- [ ] **Step 7: Commit** — `feat: #141 plan_dive link to the application`

### Task 6: QR code
- [ ] Status

**Files:**
- Create: `projects/dugong-mcp/src/core/qrCode.ts`, `qrCode.spec.ts`, `qrcode.d.ts`
- Modify: `planDiveTool.ts`, `planDiveTool.spec.ts`, `commands.ts`, `commands.spec.ts`, `src/cli.ts`, `package.json`

**Interfaces:**
- Produces:
  - `qrCodePng(text: string): Uint8Array | undefined` (undefined when the text doesn't fit a QR code).
  - MCP response: second content item `{ type: 'image', mimeType: 'image/png', data: <base64 by btoa> }` when `shareUrl` exists; not part of `structuredContent`.
  - `interface QrOutput { file: string; write: (data: Uint8Array) => void }`; `executeCommand(command, readInput, qr?: QrOutput)`; `parseArguments` returns also `qrFile?: string` from `--qr <file>`. JSON output gets `qrCodeFile` after a successful write, `qrCodeError` when the write throws (exit code stays 0).

PNG: 8 bit grayscale, 4 px per module, 4 modules white border, zlib stream of stored (uncompressed) blocks, so no Node or DOM API is needed. Matrix from `qrcode/lib/core/qrcode` `create(text, { errorCorrectionLevel: 'M' })`.

- [ ] **Step 1: Install** — `npm install --save-dev --legacy-peer-deps qrcode@1.5.4 jsqr pngjs @types/pngjs`
- [ ] **Step 2: Write the failing tests**

```ts
it('encodes the link', () => {
    const png = PNG.sync.read(toBuffer(qrCodePng(url)!));   // testing helper in core/testing/, Buffer isn't allowed in src/core
    expect(jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data).toBe(url);
});
it('has no code for too long text', () => expect(qrCodePng('a'.repeat(3000))).toBeUndefined());

// planDiveTool.spec.ts
it('returns the QR code of the link as image', async () => { /* content[1] is image/png and decodes to structuredContent.shareUrl */ });
it('returns no image without link', async () => { /* diver rmv 61: no content item of type image */ });

// commands.spec.ts
it('reads the qr file argument', () => expect(parseArguments(['plan_dive', '--qr', 'q.png', '--input', 'd.json']))
    .toEqual({ command: 'plan_dive', inputFile: 'd.json', qrFile: 'q.png' }));
it('writes the QR code', () => {
    const write = vi.fn();
    const result = executeCommand('plan_dive', () => JSON.stringify(air18m20min), { file: 'q.png', write });
    expect(write).toHaveBeenCalledOnce();
    expect(JSON.parse(result.output)).toEqual({ ...planDive(air18m20min), qrCodeFile: 'q.png' });
});
it('reports a QR code which can\'t be written', () => { /* write throws Error('EACCES'): exitCode 0, qrCodeError contains 'EACCES' */ });
```

- [ ] **Step 3: Run to verify they fail.**
- [ ] **Step 4: Implement** `qrCode.ts`, the image block, the option; `cli.ts` passes `{ file, write: data => writeFileSync(file, data) }` when `qrFile` is set; usage text lists `--qr <file>`.
- [ ] **Step 5: Verify** — `npm run test-mcp-ci` PASS; `npm run lint`; `npm run build-mcp` PASS; then `node dist/dugong-mcp/skill/scripts/dugong.mjs plan_dive --input projects/dugong-mcp/skill/examples/air-30m.json --qr <scratch>/qr.png` prints `shareUrl` and creates a readable PNG.
- [ ] **Step 6: Commit** — `feat: #141 plan_dive QR code of the link`

### Task 7: Instructions and documentation
- [ ] Status

**Files:**
- Modify: `projects/dugong-mcp/src/core/planDiveTool.ts`, `planDiveTool.spec.ts`, `planDiveInput.ts` (schema description), `commands.ts` (usage), `skill/SKILL.md`, `manifest.json` (description, if it says single level), `doc/ai.md`, `README.md`

- [ ] **Step 1: Write the failing test**

```ts
it('instructs about multilevel dives and the link', async () => {
    const description = (await client.listTools()).tools[0].description;
    expect(description).toContain('ask the user for the travel times');
    expect(description).toContain('shareUrl');
    expect(description).not.toContain('Multilevel, repetitive');
});
```

- [ ] **Step 2: Run to verify it fails.**
- [ ] **Step 3: Write the tool description and `SKILL.md`** with these rules (repetitive and rebreather dives stay unsupported):
  - Single depth: `depth` + `bottomTime`. Several levels: `segments`.
  - When the user gives levels without travel times, ask the user for the travel times. If they don't know or don't care, leave the travel out and say which segments were added (`added: true`).
  - Added travel is part of the following segment's duration.
  - Show `shareUrl` with every plan and offer the QR code; when it is missing, tell why (`shareUrlReasons`). The link carries the dive, not the recipient's app settings, so reserve and warnings can differ there.
  - `SKILL.md` also: input and output fields of Tasks 3–6, the two level example, `--qr <file>` (write it outside the Skill folder).
- [ ] **Step 4: Update `doc/ai.md` and `README.md`** — multilevel dives, link and QR code, "Not supported yet" without multilevel, example prompt "Plan a dive to 30 m for 20 minutes and then 15 m for 20 minutes on air with a 15 l tank at 200 bar."
- [ ] **Step 5: Verify** — `npm run test-mcp-ci` PASS; `npm run lint`; `npm run build-mcp` PASS.
- [ ] **Step 6: Commit** — `docs: #141 multilevel dives and link in AI instructions`

---

## Manual testing with Claude (after Task 7, by the owner)

With a local build as in Rounds 1 and 2 of the Release 1 design: the two level prompt above (Claude asks for travel times), the link opens the same stops, runtime and end pressure, and the QR code is visible and scannable in Claude Desktop and claude.ai. Whether these clients show a tool's image isn't verified.
