# Direction C mock-up: Exploded Drawing

A standalone mock-up of "Direction C: Exploded Drawing" from `research/design/directions.md`. It
is a proposal to judge, not course code. The context window is the hero: an axonometric assembly
of plates on a vellum drafting sheet (graphite in dark), with balloons and leader lines, a parts
list, dimension lines for each request, the model as a housing drawn in section, the tool opened
in detail circle B, and "You" as a plain block.

Run it: `python3 -m http.server 8803 -d design/mockups/exploded-drawing`, then open
`http://localhost:8803/` (home) or `lesson.html`. `check.html` shows the lesson at 1280 px, at
400 px, and at 400 px with `?theme=dark&motion=reduce`.

URL options, for checking: `?theme=dark|light`, `?motion=reduce`, `?step=1..9`, `?whatif=1`,
`?explode=1`. From the console, `__ahc.stage.goto(step, {animate})` takes a 1-based step.

## Files

| File | What it is |
|---|---|
| `index.html`, `home.js`, `home.css` | Home: the sheet index on a cell grid, and the plain lesson list. |
| `lesson.html`, `lesson.js`, `stage.css` | Top of lesson 02.2 and the "Watch it run" stage, controls and trace ledger. |
| `assembly.layout.js` | Pure layout: projection, plates, balloons, dimensions, housing load, detail B, stamps, camera. No DOM. |
| `assembly.js` | The renderer: `createAssembly(el, run, meta)` returns `{ apply(prev, snap, {animate, speed, reduced}), setExploded(on, {reduced}), exploded, destroy() }`. |
| `base.css` | Tokens for both themes, page type, buttons, the reduced-motion rule. |
| `course-core/` | Unchanged copies of `course/src/core/run.js`, `format.js`, `player.js`. |
| `data/` | Copies of `course/dist/data/index.json` and `course/dist/data/lessons/02-2.json` (from `make build`). |

## What the stage does, step by step (main run)

Every plate is a `snap.window.blocks` entry; every travelling tag or copy is a
`snap.sequence.messages` entry; every dimension is a ledger row that goes to the model. Nothing
else moves.

| Step | Final state (what `apply` sets) | Motion (forward by one step only) |
|---|---|---|
| 1 You ask | Plates 1 to 3 (system 48, tool definitions 64, your message 7) on the harness bench; balloons 1 to 3; parts list of 3 rows; housing empty, "no state kept". | The message plate flies in from the You block and seats; its balloon and parts row fade in. |
| 2 Sends the window | Dimension "119"; a copy of the window (side-view bars, "window · 119 tokens") inside the housing section. | The collapsed copy shrinks and travels along the dimension into the housing; the dimension draws in. |
| 3 Model asks for a tool | Plate 4 (tool call, 11) seated; housing empty again. | The housing's copy fades out; the call plate is ejected from the housing and seats on the assembly. |
| 4 Runs the tool | Detail B open: the `read_file` call going in, the tool result (39) coming out; plate 5 seated. | Detail B opens from the callout on the tool; a `read_file` tag travels to the tool; the result plate travels back and seats. |
| 5 Sends again | Dimension "169"; "119" stays as a faint dashed construction line; housing holds a 169-token copy. | The assembly explodes vertically (plates part, balloons follow, plate labels appear), collapses, then the copy travels in. |
| 6 Second tool call | Plates 6 and 7 (call 9, result 38) seated; detail B shows the second call. | Call plate from the housing; tag into the tool; result plate back. |
| 7 Third request | Dimension "216" above faint "119" and "169". | Explode, collapse, travel. |
| 8 The model answers | Plate 8 (model reply, 75) seated; title block stamp "stop: end". | The reply plate is ejected from the housing and seats. |
| 9 Delivered | A dashed leader from the assembly to You with the "answer" tag; stamps "stop: end" and "run complete · 3 turns". | The "answer" tag travels to You. |

The stamps are read from the events of the steps so far (`model.response.stop`, `run.end`), so
the what-if run stamps "run complete · 4 turns", which is what its data says.

**"The file is missing" (what-if)**, a button with `aria-pressed`: rebuilds the run with
`compileRun(lesson.stage, 'missing-file')` and keeps the step. The error plate is red with a
drafting break line and the label "no such file: test/test_slugify.py", taken from the tool
result's output; it stays in the assembly, and detail B shows it coming out of the tool. The
dimensions read 119, 139, 205, 252: this run makes four requests (the direction listed the
last three).

All 9 steps of both runs are done.

## Controls and interaction

- Back, Play/Pause, Next; a counter; Play advances on its own (the player's `autoDelayMs`) and
  stops at the last step.
- The rail: a snapping segmented scrubber (native range input, `aria-valuetext` names the step;
  hatched segments are behind you, the ink one is current) and one named chip per step, the
  current one with `aria-current="step"`, steps seen in ink, the step you left flagged with a
  dashed border.
- Keys: Left and Right arrows, Space, 1 to 9, E (explode). Left alone in form fields (the
  scrubber keeps its own arrows), with modifiers, or on `data-own-keys`.
- "Explode view" button (`aria-pressed`) and E: explodes or collapses the assembly at any step,
  state first (exploded view shows each plate's label beside it).
- Hover a balloon, plate, leader or parts-list row: all of them light together.
- Caption in an `aria-live="polite"` region; metrics strip with a persistent drawn caret and a
  marker on values that changed this step; tokens marked "est." with the four-characters rule on
  the sheet and in the mock-up note.
- Every kind carries a drawn shape as well as colour: system square, user disc, model diamond,
  tool call triangle up, tool result triangle down, error cross. Balloons, parts list, ledger and
  tags all show it; the parts list and ledger also name the kind in words.

## Motion

State first, motion second: `apply` cancels every running animation and clears the effects
layer, sets the final scene synchronously, and only then animates from `prev` with the Web
Animations API (`fill: 'backwards'` on delayed entrances, temporary travellers removed when they
finish, never final state in a finish handler). Phases follow the grammar: exit of what the
previous step showed (300 ms), then each message of the step in order (moves of 650 to 720 ms,
seats with ease-out `cubic-bezier(0.16, 1, 0.3, 1)`), the explode-collapse prelude 1,300 ms, all
scaled by speed. `animate` is true only for a step forward by one (Next, Play, a digit or the
scrubber one step on) or a forced console goto.

Camera: on narrow screens (at most 720 px) the drawing is a portrait window onto the sheet that
pans and zooms to where the step's work lands (bench, housing, tool and detail B, or You); the
grid layer and the construction layer lag the parts by 18% and 8% of the move, so the layers
part slightly while the sheet pans. On wide screens the whole sheet is shown and does not move.

Reduced motion (`prefers-reduced-motion: reduce` or `?motion=reduce`): no Web Animations, no CSS
transitions, the camera cuts.

## How it adapts at 400 px

The sheet stacks: drawing, then parts list, then the title block as a two-column grid. The
drawing switches to a 480 by 560 portrait viewBox and the camera follows the active actor
(scale up to 1.6), so labels render at about 17 px and the smallest notes and zone marks at
about 9 px. The metrics strip fills the width, the step chips scroll sideways with the current
chip kept in view, and the trace ledger scrolls inside its own box. Nothing overflows the page
(checked: `scrollWidth` 380 at `innerWidth` 400).

## Home

A sheet index on a visible construction grid at the cell pitch (30 px): six bands, one per part,
each a row of lesson cells sitting exactly on the grid, with a heavy rule at every module
boundary (19). Cell states are real classes: `s-current`, `s-written`, `s-passed`, `s-none`
(not written yet), each a different drawn treatment (solid ink, ink outline, hatched, dashed),
not colour alone. A title block gives the counts from `index.json`. The plain lesson list below
(130 items by part and module) is the accessible navigation; the grid is `aria-hidden`, and its
one written cell is a mouse shortcut to the lesson.

## Mock-up: what is not real

- Home progress is sample data: 01.1, 01.2, 01.3 and 02.1 are shown as passed and 02.2 as
  current. None of those four lessons is written.
- The lesson page shows only its top and the stage; checks and progress are left out.
- The model's replies in this run are hand-written (the harness steps are real output), as the
  lesson data says (`origin: hand-written`).
- Token counts are estimates at four characters per token.
- The step chips are buttons, not `#slug-sN` links; `?step=` stands in for the route.

## Not done

- Drag to explode by hand: explode is a button and the E key only.
- "Open a detail view on any plate to see its message": not built (hover linking is).
- No speed control in the UI (the player supports it; `apply` scales by `speed`).
- No "locked by prerequisite" cell state: `index.json` has prerequisites only for written
  lessons, so it could not be shown honestly.
- Per-section title blocks appear on "Watch it run" only, not before every section.

## Where the direction did not work as written, and what I did

- The model housing is a sectional elevation (a 2D section A-A with hatched walls), not an
  axonometric cutaway: an iso cutaway hid the cavity behind its own lid at this size, and the
  point of the drawing is seeing the cavity empty.
- "The assembly travels into the housing": the harness keeps the window, so the bench keeps its
  assembly and a collapsed copy travels; the housing shows that copy while the request is out
  and is empty again ("empty between calls, no state kept") once the reply comes. This follows
  the snapshot (the last message of the step went to the model) and makes the statelessness
  visible.
- The explode-then-send prelude runs on every request after the first (steps 5 and 7, and the
  what-if's later requests), not only step 5, so the grammar is the same each time.
- A slight camera zoom on wide screens cut the sheet's frame and read as a layout error, so wide
  screens show the whole sheet; camera pans and parallax happen on narrow screens.
- The parts list is the window as a bill of materials (one row per plate, as step 1 of the
  direction describes); the event ledger is a separate compact table below the stage.
- Title blocks use sentence case rather than capitals, to keep the no-tracked-capitals rule.
- The title block runs along the bottom of the sheet (a drawing's usual place), which also keeps
  the parts-list column short.

## Checks (Chrome via `check.html`, DOM queries)

- Rapid input: `goto` 40 times with `animate: true`, then `goto(4, {animate: true})`, read at
  once, at 1280 and 400 px: `data-step="4"`, plates `system, tools, e2, e4, e6` equal to the
  snapshot's blocks, parts rows and ledger rows equal, dimension `e3` only, housing empty, detail
  B open, metrics `1, 1*, 169*`, scrubber 4, current chip 4. Pass.
- Back/Next/keys: ArrowRight, ArrowRight, ArrowLeft, 7, 1, Next, Back gave steps 2, 3, 2, 7, 1,
  2, 1; Back is disabled at step 1; E toggles `aria-pressed` and the exploded class; a digit typed
  in the scrubber is left alone. Pass.
- Play from step 8: label "Pause", then stops at step 9 with "Play". Pass.
- Every step animated, both runs: plates match the snapshot at all 16 steps; no errors; the
  effects layer is empty and no animation is running afterwards. Pass.
- Reduced motion (`?motion=reduce`, dark, 400 px): `document.getAnimations().length` is 0 after
  every Next, Back, Explode, what-if, ArrowRight, 9 and E. Pass (a first run found 2 CSS
  transitions after Explode; transitions are now off under reduced motion).
- Themes: dark via `?theme=dark` and the system setting, light via `?theme=light`; sheet
  background `#17191B` in dark. Contrast, all text pairs: light lowest 5.15:1 (tool result on
  vellum), dark lowest 6.31:1 (ink on the marker). The hatch line colour from the direction
  (`#8A939B`) is 2.83:1 on light vellum; it is used only for line work, never as the only carrier
  of state.
- Console errors: none. Requests: only `localhost:8803`, `fonts.googleapis.com` and
  `fonts.gstatic.com`.
- Home at 1280 and 400 px: 130 cells, 6 bands, 19 module boundaries, states 1 current, 4 passed
  (sample), 125 not written; 130 list items, one link (02.2); no horizontal overflow.
- Screenshots: none in the shared Chrome window. Four renders from a separate headless Chrome
  process were used while designing the drawing.

## Detector

`detect.mjs --json` found only "overused font: Instrument Sans" on both pages. The font is fixed
by the owner, so it stays. The detector ran degraded (its HTML parser modules were missing, so it
fell back to regex matching and did not evaluate custom properties or computed contrast); the
contrast above was computed separately.

## Size

Own JavaScript and CSS (excluding `course-core/` and `data/`): 74,059 bytes, unminified with
comments.

| File | Bytes | A production renderer would keep |
|---|---|---|
| `assembly.js` | 27,951 | most of it, about 24 KB (the parts list and title block markup would move to the ledger panel) |
| `assembly.layout.js` | 8,471 | all of it |
| `stage.css` | 13,713 | the drawing, parts list and rail rules, about 9 KB |
| `lesson.js` | 9,627 | little: the course shell already has the player, keys and panels |
| `base.css` | 5,763 | the tokens, about 2.5 KB |
| `home.js`, `home.css` | 8,534 | the cell-grid map, about 5 KB, if the home page is rebuilt this way |

So about 41 KB unminified for the renderer and its styles, roughly 22 to 25 KB after the
comment and whitespace stripping the component survey proposes. That is above the direction's
16 to 20 KB JavaScript estimate.
