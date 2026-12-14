---
name: add-renderer
description: Use when adding a stage renderer to the course runtime (sequence, window, graph, timeline, chart or code), or when changing how an existing renderer lays out, draws, colours or animates a step.
---

# Add or change a renderer

Rests on: plan Global Constraints, Shared Contracts ("Run", "Event meaning", "DOM hooks") and
Tasks 10, 11, 13, 14 and 15 in `docs/superpowers/plans/2026-12-13-first-lesson-end-to-end.md`;
spec sections 8.2 to 8.6 and 10.3 in
`docs/superpowers/specs/2026-12-13-agent-harness-course-design.md`.

## The contract

A renderer is two modules and a test:

| File | What it is |
|---|---|
| `course/src/renderers/<name>.layout.js` | Pure functions from a `Run` or a `StepSnap` to numbers and strings. No DOM. |
| `course/src/renderers/<name>.layout.test.js` | `node --test` tests of the layout, no packages. |
| `course/src/renderers/<name>.js` | A thin DOM applier: `create<Name>(el, run)` returns `{ apply(prev, snap, {animate, speed, reduced}), destroy() }`. |

Register it in `RENDERERS` in `course/src/lesson/stage.js`, today
`{ sequence: createSequence, window: createWindow }`. Styles go in
`course/src/styles/stage.css`, colours only through the tokens in `course/src/styles/tokens.css`.

The build accepts exactly the renderers the runtime registers: `RENDERERS` in
`course/build/coursebuild/stage.py`, today `("sequence", "window")`, equals the keys of `RENDERERS`
in `stage.js`, and a test in `course/build/tests/test_stage.py` holds the two equal. Any other name
is refused with `unknown renderer 'graph': the course runtime has sequence, window`. A new renderer
goes into both lists in the same change. If a stage still names a renderer the runtime lacks,
`createStage` shows one visible `[data-stage-error]` message per missing name in the view area,
and the controls, caption and ledger keep working. A new renderer name (`graph`, `timeline`,
`chart`) changes a Shared Contract: ask before adding it.

## The stage that hosts it

`createStage(el, { run, store, slug, initialStep, controls, route, onStep })` in
`course/src/lesson/stage.js` mounts every renderer the run names and returns
`{ goto, step, setRun, player, destroy }`. The lesson page makes one with the defaults.

- `route: false` makes a stage that keeps no position: it never calls `store.setLast` and never
  writes the hash. A predict check's frozen stage (`course/src/lesson/check-ui.js`) uses it with
  `controls: false`. Any second stage on a page needs it, or it fights the lesson's route.
- `controls: false` leaves out the buttons and the document key listener.
- Keys: ArrowLeft and ArrowRight step, Space plays or pauses, `R` replays, a digit 1 to 9 jumps. A key
  with a modifier, in a form field, or with focus on an element that carries `data-own-keys` is
  left alone. Put `data-own-keys` on a focusable scroller that needs its own arrow keys (the code
  view's and the ledger's do). Only the focused element is checked, not its ancestors, so a
  button inside such a scroller still steps the stage.

## State first, motion second

`apply(prev, snap, opts)`, every call, in this order:

1. Cancel every animation still running from the previous call.
2. Set the final DOM state for `snap` synchronously: attributes, positions, text. After this line
   the DOM is correct even if nothing animates.
3. Only if `opts.animate` is true, start Web Animations API animations from the `prev` look to
   the new one, scaled by `opts.speed`. Keep their handles for step 1 of the next call.

`destroy()` cancels animations and removes what the renderer added. The stage passes
`animate: true` only for a move forward by exactly one step or a replay, and never when reduced
motion is on. Draw what never changes once, at mount; `apply` only updates it.

Why: the learner presses Next or a number key while an animation runs (Review Focus 1). The stage
must always show exactly the snapshot for the current step. Never set final state in an
animation's `finish` handler.

## Reading the run

- Read only the `StepSnap` fields (`sequence`, `window`, `ledger`, `metrics`, `code`). Every
  snapshot holds the complete state up to its step, so jumping or going back needs no replay.
- Snapshots are deeply frozen. Copy before sorting or changing.
- Use `eventKind`, `eventActors` and `defaultLabel` from `course/src/core/run.js` for
  colour roles, lanes and labels. Do not re-derive the event meaning table.
- A renderer that needs a field the `Run` does not have is a Shared Contract change: ask.

## Colour roles

Six roles, one meaning everywhere: user, model, tool call, tool result, system, error. Tokens
`--k-user --k-model --k-toolcall --k-toolresult --k-system --k-error` in `tokens.css`; `transport` is
plain ink. Every mark carries its kind as a class **and** a text or shape mark, so that state is
never carried by colour alone (spec 10.6).

## Module rules (the build lints them, `course/build/coursebuild/bundle.py`)

- Imports: `import { a, b } from './relative.js';` only.
- Exports: `export function`, `export const` or `export class` only.
- No default export, no `import *`, no `export { }`, no bare specifier, no dynamic `import()`.
- No framework and no runtime library. Inline SVG, CSS custom properties, Web Animations API.

## DOM hooks

Keep every hook in Shared Contracts "DOM hooks" that your renderer owns, for example
`[data-seq-row="e3"][data-state]`, `[data-win-block="e4"]`, `[data-win-gauge]`. Browser checks and
later tasks query them.

## Tests

1. Write the layout test first, against the real lesson: `make build`, then compile
   `course/dist/data/lessons/02-2.json` with `compileRun` in the test. Also small inline runs for
   edge cases (no traffic on a lane, a single block, the largest step).
2. `make test-js` and see it fail, implement the layout, see it pass.
3. Write the applier; check it with the `verify-in-browser` skill, including the rapid-input
   check and reduced motion.

Example of the shape, from `course/src/renderers/sequence.layout.js`:

```js
export function layoutSequence(run, { width = 560, top = 44, rowGap = 34, inset = 6 } = {})
// -> { width, height, lanes: [{id, label, x}], rows: [{eventId, step, y, x1, x2, dir, kind, label}] }
export function rowStates(layout, stepNumber)   // Map eventId -> 'past' | 'now' | 'future'
```

## Common mistakes

- Computing positions inside the applier, where no test can reach them.
- Animating first and setting state on `finish`: rapid input then leaves stale state.
- Forgetting to cancel animations in `destroy()` or at the start of `apply`.
- Colour as the only difference between a tool call and a tool result.
- Movement that starts without the learner acting.
