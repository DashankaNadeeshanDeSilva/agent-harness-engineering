---
name: add-renderer
description: Use when changing how the board renderer lays out, draws, colours or animates a step, or when adding a new stage renderer (graph, timeline, chart or code) drawn in the board's language.
---

# Change the board, or add a renderer

Rests on: Global Constraints, Shared Contracts ("Run", "Event meaning", "Renderer registry and
interface", "DOM hooks") and Tasks 7, 8 and 11 in
`docs/superpowers/plans/2026-12-14-strip-board.md`; the visual target is
`design/mockups/strip-board/` (`README.md` first), a design, not code to copy.

## The contract

A renderer is a pure layout, a thin applier, and tests:

| File | What it is |
|---|---|
| `course/src/renderers/board.layout.js` | Pure functions from a `Run` or a `StepSnap` to what the board shows (`indexRun`, `boardState`, `activeStations`, `plateMetrics`, `bundleOf`, `blockText`, `lampText`). No DOM. |
| `course/src/renderers/board.layout.test.js` | `node --test` tests of the layout against the real lesson, no packages. |
| `course/src/renderers/board.js` | The applier: `createBoard(el, run)` returns `{ apply(prev, snap, {animate, speed, reduced}), destroy() }`. |
| `course/src/styles/board.css` | The board's styles, colours only through the tokens in `course/src/styles/tokens.css`. |

`RENDERERS` in `course/src/lesson/stage.js` is `{ board: createBoard }`. The build accepts
exactly those names: `RENDERERS` in `course/build/coursebuild/stage.py` is `("board",)`, and a
test in `course/build/tests/test_stage.py` holds the two equal. Any other name is refused with
`unknown renderer 'graph': the course runtime has board`. If a stage still names a renderer the
runtime lacks, `createStage` shows a visible `[data-stage-error]` message and the rest works.
A new renderer name changes a Shared Contract: ask before adding it, and draw it in the
board's language (plates, strips, the six kinds).

## The stage that hosts it

`createStage(el, { run, store, slug, initialStep, controls, route, onStep, compare, ledgerEl,
originEl, keyHelp, registry })` in `course/src/lesson/stage.js` mounts every renderer the run names
from `registry` (default `RENDERERS`) and returns `{ goto, step, setRun, run, player, destroy }`.
Keys belong to the stage only while focus is inside it or its view is at least 30 percent visible
(`KEYS_MIN_VISIBLE`, `[data-keys]`); a renderer never listens for keys itself. Stage tests pass a stub
renderer through `registry`, so they test the stage, not the board. `route: false` makes a stage
that keeps no position; `controls: false` leaves out the controls and the key listener.

## State first, motion second

`apply(prev, snap, opts)`, every call, in this order:

1. Cancel every animation still running from the previous call, and remove every ghost.
2. Set the final DOM state for `snap` synchronously: strips, slot, lamp, printer, pad,
   plates, `data-lit`. After this the DOM is correct even if nothing animates.
3. Only if `opts.animate` is true and `opts.reduced` is false, start Web Animations from the
   step's events, durations divided by `opts.speed`. Keep their handles for step 1.

Moving pieces that are not rack strips are ghosts in the fly layer: no data hooks, removed when
cancelled. Never set final state in a `finish` handler. No `resize` listener on `window` (the
slot uses a ResizeObserver on its well). `destroy()` cancels motion, disconnects the observer
and removes the view. The stage passes `animate: true` only for a learner's move forward by
exactly one step, or a replay.

Web Animations take no `var()`: use `cubic-bezier(0.16, 1, 0.3, 1)`, the curve of `--ease`.

Why: the learner presses Next or a number key while motion runs (Review Focus 1). The stage
must always show exactly the snapshot for the current step.

## Narrow screens (below 620 px)

`board.js` re-applies on `matchMedia('(max-width: 620px)')` change: the rack shows the newest
`RACK_MAX.narrow` (8, else `wide` 16) strips via `rackView`, under a `[data-rack-more]` row "+N
earlier strips". At 400 x 800 pad, rack, slot, printer and lamp fit one screen: after any layout
change, run the fit script in `verify-in-browser`.

## Reading the run

- Read only `StepSnap` fields (`window`, `sequence`, `ledger`, `metrics`, `changedMetrics`,
  `events`). Every snapshot holds the complete state up to its step, so a jump needs no replay.
- Snapshots are deeply frozen. Copy before sorting or changing.
- Use `eventKind`, `eventActors` and `defaultLabel` from `course/src/core/run.js`; do not
  re-derive the event meaning table. A field the `Run` lacks is a Shared Contract change: ask.
- The board never shows a state the snapshot does not hold (Review Focus 9): rack strips are
  `snap.window.blocks`; the slot reads only between a request and its response; a bundle whose
  slices do not add up to the request (`reading.exact` false) says "slices not to scale"; the
  lamp shows STOP once `run.end` is reached; a metric with no plate goes in the readouts line.

## Colour and contrast

Six kinds, one meaning everywhere: user, model, tool call, tool result, system, error. A kind
sets `--k` and `--k-ink` only through the `[data-kind]` rules in `tokens.css`; no other rule
sets `--k`. Kind colours fill bands, slices and edges, and text on a kind colour uses its ink.
Every strip also prints its code (USR, MDL, CALL, RSLT, SYS, ERR), so state is never colour
alone. A dim station dims its drawing only (the `::before` layers, the printer body, the
slices); plates, numerals, labels and strips keep full contrast. Check both schemes.

## Module rules (the build lints them, `course/build/coursebuild/bundle.py`)

- Imports: `import { a, b } from './relative.js';` only. Exports: `export function`,
  `export const` or `export class` only. No default export, no `import *`, no `export { }`,
  no bare specifier, no dynamic `import()`.
- No framework and no runtime library: HTML, inline SVG, CSS custom properties, CSS 3D
  transforms, Web Animations API.
- Never write a regex literal straight after `)`, as in `if (x) /a/.test(s)`: the build's
  minifier reads the `/` as division. Assign the regex to a `const` first.

## DOM hooks

Keep every hook the board owns in Shared Contracts "DOM hooks": `[data-board]`,
`[data-station][data-lit]`, `[data-strip][data-kind][data-new][data-flipped]`, `[data-slot]`,
`[data-slice]`, `[data-lamp]`, `[data-printer][data-ran]`, `[data-delivered]`, `[data-run-end]`,
`[data-metric][data-changed]` with the current value alone in `[data-metric-value]`.

## Tests

1. Write the layout test first, against the real lesson (`make build`, then `compileRun` on
   `course/dist/data/lessons/02-2.json`), plus small inline runs for edge cases.
2. `make test-js`: see it fail, implement, see it pass.
3. `verify-in-browser`: the snapshot walk (Task 8 Step 6), rapid input, the 400 px fit, both schemes.

## Common mistakes

- Computing positions or numbers inside the applier, where no test can reach them.
- Animating first and setting state on `finish`: rapid input then leaves stale state.
- A ghost that carries a `data-strip` hook: the walk then counts it as a rack strip.
- Dimming a station's whole subtree: its plate and numbers lose contrast.
- Colour as the only difference between a tool call and a tool result.
- An `→` or `≈` in a label or caption: arrows are inline SVG with a visually hidden "to",
  estimates say "est." or "about" (a build test fails on either glyph).
- Movement that starts without the learner acting.
