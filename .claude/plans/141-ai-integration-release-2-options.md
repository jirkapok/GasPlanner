# AI Integration Release 2, stage 2 part 1: Dive Options (#141) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** `plan_dive` (MCP tool and Skill command) accepts every option of the application dive options card.

**Architecture:** The zod schema of `dugong-mcp/src/core` gains seven fields. Building `Options` moves from `planDive.ts`
to a new `planOptions.ts`. No library or application change, the calculation and share URL already support the values.

**Tech Stack:** TypeScript, zod 4, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-30-profile-parameters-design.md` (part 1).

## Global Constraints

- Conventional Commits with `#141` before the summary, ending with `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.
- Before changing a file, fix its existing lint issues (`npx eslint <file>`), committed separately.
- `dugong-mcp/src/core` imports no `@angular/*`, `lodash` or Node built-ins.
- Input without the new fields returns the same numbers as before. Existing specs pass unchanged.
- MCP tests: `npx vitest run --config projects/dugong-mcp/vitest.config.mts <name>`.

## Review Focus

1. Air breaks `enabled: false` with durations given: no air breaks, no error.
2. Air breaks enabled on a dive without oxygen: the plan equals the one without air breaks.
3. `decoStopDistance` different from `lastStopDepth` (e.g. 10 and 3): a plan, no exception.
4. `maxEND` given in decimals: planned, no link, reason told.
5. Skill input is validated by the same schema: unknown `cnsLimits` value gives a readable error.

---

### Task 1: Schema
- [x] Status

**Files:** Modify `projects/dugong-mcp/src/core/planDiveInput.ts`, `planDiveInput.spec.ts`

**Interfaces:** Produces `PlanDiveInput['options']` with `maxEND?: number`, `oxygenNarcotic?: boolean`,
`cnsLimits?: 'noaa' | 'revised2025'`, `reserveStrategy?: 'all' | 'half' | 'third'`,
`airBreaks?: { enabled: boolean; oxygenDuration?: number; bottomGasDuration?: number }`,
`decoStopDistance?: number`, `roundStopsToMinutes?: boolean`.

- [x] Failing tests: all seven fields accepted; `maxEND: 101`, `decoStopDistance: 0`, `airBreaks.oxygenDuration: 101`,
  `cnsLimits: 'other'`, `reserveStrategy: 'quarter'` refused with the path of the field.
- [x] Add the fields with `ranges.narcoticDepth`, `ranges.decoStopDistance`, `duration100Range`, defaults from
  `OptionDefaults` in the descriptions.
- [x] Tests pass, lint, commit `feat: #141 all dive options in the plan_dive input`.

### Task 2: Plan with the options
- [x] Status

**Files:** Create `projects/dugong-mcp/src/core/planOptions.ts`, `planOptions.spec.ts`;
modify `planDive.ts`, `planDive.testing.ts`, `shareLink.ts`, `shareLink.spec.ts`, `fixtures/shareUrls.json`

**Interfaces:** Produces `createOptions(source?: PlanDiveInput['options']): Options`.

- [x] Failing tests in `planOptions.spec.ts`:
  - each new field reaches `Options`; empty input equals today's defaults (air breaks off).
  - `planDive`: results equal `appReference` for a 40 m EAN28 dive with an oxygen deco tank and all new options;
    air breaks add back gas segments; `roundStopsToMinutes` gives whole minute stops; `reserveStrategy: 'third'`
    raises `reservePressure`; Review Focus 1-3.
- [x] Failing tests in `shareLink.spec.ts`: `maxEND` 30.5 gives reason `maximum narcotic depth is not in whole meters`,
  `decoStopDistance` 2.5 gives `deco stop distance is not in whole meters`.
- [x] Move `createOptions` to `planOptions.ts` (short methods), map the enums, extend `appReference` and the reasons.
- [x] Add fixture "nitrox with all advanced options" to `fixtures/shareUrls.json`; run
  `npx ng test planner --no-watch --include='**/PlanUrlSerialization.ai.spec.ts'`, the app loads it unchanged.
- [x] Tests pass, lint, commit `feat: #141 plan_dive plans with all dive options`.

### Task 3: Instructions
- [x] Status

**Files:** Modify `projects/dugong-mcp/skill/SKILL.md`, `doc/ai.md`, `README.md` (only if it lists the options)

- [x] Document the seven fields with values and defaults in `SKILL.md`; mention them in `doc/ai.md`.
- [x] `npm run test-mcp-ci`, `npm run build-mcp`, plan one dive with the built Skill command and the new options.
- [x] Commit `docs: #141 dive options in AI instructions`.
