# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Dugong Gas Planner — a client-side web app for recreational scuba divers to plan dive gas consumption,
decompression, and related calculations (Bühlmann ZHL-16C with gradient factors, RMV/SAC, Nitrox/Trimix,
NDL tables, etc). Runs fully offline as a PWA; no backend. Live instance: https://dugong.online/.

## Commands

Build order matters: the `scuba-physics` library must be built before the `planner` app consumes it.

- `npm run build-lib` — production build of the `scuba-physics` library (run this first after any lib change).
- `npm start` — builds `scuba-physics` then serves `planner` via `ng serve` (dev mode, http://localhost:4200).
- `npm run build` — production build of `planner` into `dist/planner`.
- `npm run start-pwa` — production build of `planner`, then serves `dist/planner` via `http-server` on port `9090` (use this to test service-worker/offline/PWA behavior, which does not work under `ng serve`).
- `npm test` — Vitest unit tests for `planner` (Angular `@angular/build:unit-test` builder, Vitest browser mode in Playwright Chromium; interactive/watch with the Vitest UI).
- `npm run test-lib` — Vitest unit tests for `scuba-physics` (interactive/watch, same setup).
- `npm run test-ci` / `npm run test-lib-ci` — headless, single-run variants with coverage used in CI (Cobertura in `coverage/<project>`, JUnit in `test-results/<project>`).
- `npm run test-performance` — `scuba-physics` `*.performance.spec.ts` (separate `test-performance` target, Chromium with memory measurement flags, see `projects/scuba-physics/vitest-performance.config.mts`).
- Vitest runner settings (spy restore, reporters, module resolution) live in `projects/*/vitest-base.config.mts`, referenced by `runnerConfig` in `angular.json`. Test helpers shared between specs go to `*.testing.ts` files, never export them from a `*.spec.ts` (Vitest would run the exporting spec again in every importing file).
- `npm run lint` — `ng lint` (Angular ESLint) across both projects; the `planner` target also lints the Playwright `e2e/` specs and `playwright.config.ts` (type checked through `e2e/tsconfig.json`).
- `npm run e2e` — Playwright E2E (`playwright-ng-schematics` builder), auto-starts the dev server; single spec currently in `e2e/startupSmoke.spec.ts`.
- Run a single spec file: `ng test planner --no-watch --include='**/foo.spec.ts'` (swap `planner` for `scuba-physics` for library specs).
- Windows PowerShell equivalents of the main build/test flow are in `build/*.ps1`, but the npm scripts above are the primary workflow.

## Architecture

### Workspace layout

Two Angular projects under `projects/`:

- **`scuba-physics`** — framework-agnostic dive-physics/algorithm library, built with `ng-packagr`. Public surface is explicitly re-exported from `projects/scuba-physics/src/public-api.ts`; anything not exported there is internal. Organized by domain, not by layer:
  - `lib/algorithm` — Bühlmann ZHL-16C implementation, compartments, tissues, profile/event calculation.
  - `lib/consumption` — gas consumption, tanks, divers, standard tank definitions.
  - `lib/depths` — dive profile/segment/level modeling.
  - `lib/gases` — gas mixtures, gas properties, gas toxicity, standard gas names.
  - `lib/physics` — unit conversion, pressure/depth conversion, time.
  - `lib/calculators` — standalone calculators (SAC, NDL, CNS/OTU, Nitrox, gas blending, weight, altitude, gas pricing).
  - `lib/common` — shared primitives (precision, feature flags).
- **`planner`** — the standalone-component Angular app (no NgModules). Bootstrapped from `src/main.ts` via `bootstrapApplication(AppComponent, CONFIG)`, where `CONFIG` is assembled in `src/app/app.config.ts`.

### App composition (`app.config.ts` / `app.routes.ts`)

- `app.config.ts` is the single composition root: standalone components are listed in the `STANDALONE` array, injectable services in `SERVICES`, third-party Angular modules and providers (MDB UI Kit, `provideDocsMarkdown()` (ngx-markdown), `ServiceWorkerModule`, etc.) alongside them. When adding a new standalone component or service, register it in the matching array here rather than importing it ad hoc elsewhere.
- `app.routes.ts` defines flat routes per feature/calculator (`KnownViews` enum) plus a catch-all `DashboardComponent` route guarded by `canActivateDashboard`, which redirects an empty-query root navigation back to the last-viewed dashboard view (state tracked in `ViewStates`).

### State & services (`projects/planner/src/app/shared/*`)

Business/state logic is kept out of components and lives in injectable services under `shared/`, e.g. `PlannerService`, `TanksService`, `DepthsService`, `OptionsService`, `DiveSchedules` / `ManagedDiveSchedules`, `PreferencesStore`. The app supports multiple concurrent dive schedules, but only one is displayed at a time; **`ReloadDispatcher`** is the central RxJS event bus that notifies the UI when the *selected* schedule's tanks/depths/options/results change, decoupling multi-schedule state from re-render triggers. Dive plans are shareable via URL — see `PlanUrlSerialization` and `serialization.model.ts` (DTOs) for the (de)serialization format used both for URL sharing and for `PreferencesStore`/local persistence.

### Background computation (Web Workers)

Heavy dive-profile/consumption/decompression math runs off the main thread. `projects/planner/src/app/workers/*.worker.ts` (`profile.worker.ts`, `diveInfo.worker.ts`, `consumption.worker.ts`) wrap `scuba-physics` algorithm calls; `shared/workers.factory.ts` (browser `Worker` instances) implements the `WorkersFactoryCommon` abstraction from `shared/serial.workers.factory.ts` (a synchronous fallback used e.g. in tests/non-worker contexts). Request/response payloads are typed DTOs in `shared/serialization.model.ts`. When changing algorithm inputs/outputs in `scuba-physics`, keep these worker DTOs and both factory implementations in sync.

### Docs / Help

Markdown docs live in `doc/` at the repo root and are copied into the app bundle as `assets/doc` via the `assets` glob of the `build` target in `angular.json` (the `test` target reuses it through `buildTarget`). They're rendered at runtime by `HelpComponent` using `ngx-markdown` (setup and marked renderer overrides in `shared/markdownDocs.ts`; heading anchors from `HeadingSlugger`, compatible with the old marked 4 ids), routed as `/help/:document/:anchor`. ngx-markdown optionally imports `marked-katex-extension`, which is not installed: it is declared in `externalDependencies` of the `build` target and aliased to a stub in `projects/planner/vitest-base.config.mts`.

### CI/CD pipeline (`.github/workflows/main.yml`, `build/*.ps1`)

Tiered, each tier gated on the previous, later tiers restricted to `master`:

1. **Unit tests** (every push) — `build/test.ps1`: installs Playwright Chromium, runs `scuba-physics` Vitest tests, then `build/install-lib.ps1` builds the lib and `npm install`s it from `dist/scuba-physics` (mirrors real consumption, not a workspace link), then `planner` Vitest tests.
2. **E2E** (PRs + `master`, needs #1) — `build/e2e.ps1`: reinstalls the built lib, installs Playwright Chromium, runs `npm run e2e`.
3. **Release** (`master` only, needs #1+#2) — `npx semantic-release` (`.releaserc.json`): derives next version from conventional commits, updates `doc/CHANGELOG.md`, runs `build/bump-version.ps1` to stamp the version into `scuba-physics/package.json` and the `version` field of every PWA manifest (the manifest `id` is a stable `/` and never changes), commits as `chore(release): X.Y.Z`, creates a GitHub release.
4. **Deploy** (after release) — `build/deploy.ps1`: builds lib+app, uses a `git worktree` to update `gh-pages` in place (wipes old build files, copies in `dist/planner`, duplicates `index.html` → `404.html` for SPA routing on GitHub Pages), pushes if changed. `build/wait-for-deploy.ps1` then polls the live `manifest.webmanifest` `version` until it matches the released version (cache-busted, 4 min timeout) before a Playwright smoke test runs against production. On any deploy-stage failure, `build/rollback-deploy.ps1` force-resets `gh-pages` to the pre-deploy SHA — deploys self-heal without manual intervention.

## Workflow (Superpowers plugin)

Use the Superpowers plugin skills for feature and bug-fix work:

1. `superpowers:brainstorming` — clarify the feature and get the design/spec approved before planning.
2. `superpowers:writing-plans` — write the implementation plan into `.claude/plans/` (not the skill's default `docs/superpowers/plans/`); all plans live there. Give every task a `- [ ] Status` checkbox.
3. `superpowers:executing-plans` (or `superpowers:subagent-driven-development`) — implement all tasks of the plan continuously: for each task run its verification (tests + `npm run lint`), tick each of its step checkboxes as the step is done and its `- [ ] Status` checkbox when the task is done, commit it, then continue with the next task without stopping.
4. After the last task, run the final whole-branch review with `superpowers:requesting-code-review`: dispatch a fresh code-reviewer subagent on the most capable model (this explicitly authorizes the subagent) over the range from the branch's merge-base with `master` to `HEAD`, passing the plan, its Review Focus section and the ledger's rulings. Fix its Critical and Important findings test-first, then STOP for my review.
   Don't run `superpowers:finishing-a-development-branch` (push, PR, merge) without my explicit go-ahead.
5. Use `superpowers:systematic-debugging` for bugs and test failures, and `superpowers:verification-before-completion` before claiming anything works.

The project rules in this file take precedence over the Superpowers skills where they conflict.

## Conventions

- Keep new UI/state code in the standalone-component style (no NgModules); don't reintroduce them.
- The app runs zoneless (`provideZonelessChangeDetection()`, no zone.js). State changed outside Angular template events (web worker messages, timers, promises, third-party callbacks like Plotly events) must notify Angular: services keep such UI state in signals (`signal()` exposed through the existing getters, e.g. `DiveResults`, `TankBound` consumption), so templates reading it are refreshed. Components call `ChangeDetectorRef.markForCheck()` only for third-party callbacks changing their own state. Replace arrays/records kept in a signal instead of mutating them, and don't put signals into value-like classes copied and compared by tests (e.g. `WayPoint`), keep the state in the owning service instead (see `SelectedWaypoint`). Test it with `renderOnPush` (`projects/planner/src/testing/onPush.testing.ts`): change the state outside template events and `await fixture.whenStable()`.
- All components use the Angular 22 default `ChangeDetectionStrategy.OnPush`: don't set `changeDetection` (`@angular-eslint/prefer-on-push-component-change-detection` reports `Eager`). An OnPush component is refreshed only by its own template events, changed input references or signals it reads. So pass a new object instead of mutating an input (e.g. a new `GasToxicity` after options changed). State edited in place is tracked by a `_version` signal of the owning service or wrapper, increased by each write and read by each getter (see `TankBound`, `DepthsService`, `OptionsService`). A component rebuilding its own form controls on a `ReloadDispatcher` event calls `markForCheck()` (see `depths-complex`). Reactive form controls refresh their host component by themselves.
- Don't put multiple commands on one line. Don't pass a method call as a parameter of another call, assign its result to a local variable first and then use the variable (e.g. `const profile = createProfile(input);` followed by `calculate(profile);`, not `calculate(createProfile(input));`).
- Keep methods simple and short: at most 2 `if` statements in one method (to limit its cyclomatic complexity) and less than 20 lines. Extract another method when a method would exceed either limit.
- Use the ternary operator only in a method whose single statement is that condition (e.g. `return isMetric ? meters : feet;`). In methods with more statements use `if` or extract the ternary into its own method.
- Keep files at most 300 lines long. Split the file by responsibility when it would grow over.
- Push logic into `scuba-physics` wherever it's pure computation/domain logic — keep `planner` focused on UI, routing, and orchestration.
- Use test-driven development as defined by the `superpowers:test-driven-development` skill (failing test first, then minimal code to pass, then refactor) for every feature and bug fix. Write the tests as component tests for `planner` app code and as unit tests for library (`scuba-physics`) code.
- Add E2E coverage only for the happy path of a key scenario when introducing a new page — not for every case.
- Prefer Angular MDbootstrap library classes over custom CSS/SCSS where possible (note: current UI relies on `mdb-angular-ui-kit`).
- Don't edit generated output in `dist/`, `.angular/`, or `coverage/`.
- ESLint enforces 4-space indent, single quotes, required semicolons, 140-char line length, and Angular-specific rules (`app` element/attribute prefix, kebab-case component selectors, camelCase directive selectors); run `npm run lint` before considering a change done.
- Before changing a file, first fix all its existing lint issues (check with `npx eslint <file>`), including the ones not caused by your change, and commit that cleanup separately (`style:` or `refactor:`) before the change itself.
- Implement layouts for both desktop and mobile using the existing `col-12 col-sm-* col-md-*...` Bootstrap/MDB grid pattern (see `diveoptions.component.html`) — mobile is the `sm` breakpoint and below (<768px, i.e. no `col-md`-or-larger override applies). Don't introduce custom media queries for this.
- Keep component minimum code inside the angular component by putting only formatting (e.g. Precision.round for display), form accessors, component initialization, validation wiring, and thin event handlers that delegate a single UI value or action to a service call with no computation of their own (see diveoptions.component.ts). Extract anything that computes or derives a value into the separate service.
- Always provide validation of inputs: apply [class.is-invalid] to the control when out of the UnitConversion range, and show a message in a sibling element immediately below it (see the O2 % field in oxygen-dropdown.component.html).
- Localize user-facing text with `ngx-translate` (configured in `app.config.ts` via `provideTranslateService`): use the `translate` pipe in .html templates with keys grouped per feature (e.g. `gasBlender.*`), never build or store the text in component TypeScript. Add every new key to `projects/planner/src/assets/i18n/en.json` and to all other locale files there (cs, de, es, fr, ru, zh), using the English text as a fallback when no translation is available. Keys reused across components can live in a shared class like `TextConstants` (see shared/TextConstants.ts).
- When creating custom scripts use typescript or powershell.
- Update the UI immediately after fields are changed.
- Write commit messages in Conventional Commits format (`type(scope): summary`, e.g. `fix: weight calculator wrong usage of consumed amount`), since `semantic-release` on `master` parses commit types to decide the next version: `fix` → patch, `feat` → minor, `docs` → patch (custom rule in `.releaserc.json`), a `BREAKING CHANGE:` footer (or `!` after type) → major, other types (`chore`, `ci`, `refactor`, `test`, …) do not trigger a release by default. See [CI/CD pipeline](#cicd-pipeline-githubworkflowsmainyml-buildps1) above. If the current branch name contains a GitHub ticket/issue number, prefix the summary with it as `#<number>` right before the summary text, e.g. `fix: #123 weight calculator wrong usage of consumed amount`.
- Always start implementing new feature in new branch checkout from latest clean master.
