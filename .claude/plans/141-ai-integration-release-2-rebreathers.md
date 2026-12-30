# AI integration release 2: rebreathers Implementation Plan

**Goal:** `plan_dive` and the Skill plan pSCR, mCCR and eCCR dives like the application.

**Spec:** [profile parameters design](../../docs/superpowers/specs/2026-12-30-profile-parameters-design.md), part 2.

**Architecture:** Input and checks in `rebreatherInput.ts`, mapping to `Options.rebreather` in `planOptions.ts`,
rebreather only results in `rebreatherResult.ts`. The library already calculates everything.

**Constraints:** metric only; open circuit results unchanged; TDD; files <= 300 lines.

**Review Focus:** tank order mistakes; open circuit only warnings firing on a rebreather; bailout table differing from
the application; link rounding; rebreather events filtered out of the result.

All paths are in `projects/dugong-mcp/src/core`.

## Task 1: input

- [x] Status
- [x] Failing tests in `rebreatherInput.spec.ts`: accepted per circuit; refused cases of the spec with their messages.
- [x] `rebreatherInput.ts`: `rebreatherSchema` (discriminated union on `circuit`), `checkRebreather(input, context)`;
      use both in `planDiveInput.ts`.
- [x] Tests and eslint pass, commit.

## Task 2: planning

- [x] Status
- [x] Failing tests in `planRebreather.spec.ts`: pSCR, mCCR, eCCR results equal `appReference`; eCCR setpoints change
      the stops; no tank gas warning of `decoGasWarnings`; loop ppO2 event message; tank roles.
- [x] `planOptions.ts`: `createOptions(source, rebreather)`; `planDive.ts`: complex view, roles, events;
      `rebreatherResult.ts`: `tankRoles`, `loopMessage`; skip `decoGasWarnings` for rebreathers.
- [x] Tests and eslint pass, commit.

## Task 3: tables and link

- [x] Status
- [x] Failing tests: setpoint in `profileTable`, `bailoutProfileTable` gases, link with `r=`, no link reasons,
      summary text, MCP output schema.
- [x] `profileTable(profile, setpoint?)`, `rebreatherResult.ts`: bailout table; `shareLink.ts`, `planDiveResult.ts`,
      `planDiveTool.ts`.
- [x] Fixtures for the three circuits in `fixtures/shareUrls.json`; `PlanUrlSerialization.ai.spec.ts` passes.
- [x] Tests and eslint pass, commit.

## Task 4: instructions and docs

- [x] Status
- [x] Tool description, `commands.ts` usage, `SKILL.md` with an eCCR example, `doc/ai.md`.
- [x] `npm run test-mcp-ci`, `npm run build-mcp`, plan an eCCR dive with the built Skill command, commit.
