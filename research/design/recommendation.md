# Recommendation

**Decision, 2026-12-14: the owner chose B, Strip Board.** The recommendation below is kept as
written for the record; the constraint table's B column and the cost row for B now apply.

For the owner, 2026-12-14. Inputs: `reference-analysis.md`, `component-survey.md`, `directions.md`
and the three mock-ups under `design/mockups/` (recordings in `design/mockups/recordings/`).

## Recommend: A, Machine Room, with two things taken from the others

**Why A.** It is the only direction that answers the owner's first point directly: the stage is a
place with objects, the run moves through it, and a camera frames what matters. It also teaches
the lesson's three ideas without a caption: the model is a booth that goes dark and empty after
every reply (statelessness), the whole stack rides to the booth on every request with ghosts of
the earlier trips beside it (cost grows per turn), and the cabinet, not the booth, runs the tool
(the harness acts). In the mock-up all nine steps of both runs work from real `compileRun`
snapshots, and the home page opens on the room itself, which is the most memorable first view of
the three.

**Take from C, Exploded Drawing:** the parts list. Numbered balloons on the window's tiles that
match rows in a ruled table make the ledger and the stage one thing; it is the clearest
text-equivalent of the three.

**Take from B, Strip Board:** printed kind codes (USR, MDL, CALL, RSLT, SYS, ERR) on every card
and tile, so kind never depends on colour, and struck numerals for metrics (snap, no counting).

**What B and C do better, honestly.** B is the most legible at a glance and the most tactile; its
home page (a board of lesson strips) is the best course map of the three. C is the most "edited"
and the best at showing the window as an assembly; it is the safest fit for later context
lessons (compaction, caching). If the owner prefers either, both are complete enough to build
from.

## What it costs

| | A Machine Room | B Strip Board | C Exploded Drawing |
|---|---|---|---|
| Mock-up's own JS + CSS, unminified | 77,225 B | 75,378 B | 74,059 B |
| What a production renderer keeps (workers' measure) | about 34 KB JS stripped + 2.4 KB CSS | about 24 KB JS + 13 KB CSS | about 22-25 KB stripped |
| My estimate in `directions.md` | 20-26 KB | 12-16 KB | 16-20 KB |

My estimates were low for all three. Against the shell budget (176,460 of 200,000 today; 23,540
left), A's renderer alone does not fit unless the build changes. The cheapest fix is the one the
survey found: the build does not minify, and stripping comments and indentation frees about
31 KB. With that, A fits with about 20 KB to spare; without it, it does not. The longer-term fix
is to load renderers as their own file when a lesson opens, with their own budget. Either way the
owner decides (design 10.2).

No direction needs a library. All three are plain SVG or HTML, CSS and the Web Animations API.

## Constraint changes each direction needs (owner's decision)

| Change | A | B | C |
|---|---|---|---|
| Design 8.7: allow an isometric or axonometric scene with the course's own artwork (and keep ruling out the blueprint palette) | yes | no | yes |
| Shared Contract: a new renderer name | `room` | `board` | `assembly` |
| Size: minify the build, or a separate renderer file with its own budget | needed | advisable | advisable |
| Optional authored `camera` per step (otherwise derived from the step's actors, as in the mock-up) | optional | no | no |

None needs a new field in `Run` or `StepSnap`: every mock-up draws only from existing snapshots.

## Risks

- **Familiarity.** A is the closest to the reference the owner showed. The difference is the
  material (lit solids, one light, no outlines, furniture not network gear) and the subject; no
  artwork, text or layout is taken. The owner should judge whether it is distinct enough.
- **Cost per new lesson type.** Each new actor (memory store, sub-agent, permission gate, MCP
  server) is a new station to draw in A. The mock-up's `iso.js` box builder keeps that to
  composing boxes, but it is real work for each of the 129 lessons that need new actors.
- **Narrow screens.** At 400 px the camera has to frame tightly; the mock-up clipped two labels
  there; the fix moves labels inside the frame, but at 400 px the loop signal's icon now overlaps
  the "l" of "loop" (logged, not fixed). The stage needs a narrow-screen framing rule, not only
  scaling.
- **Motion length.** References run 4 to 14 seconds a step; the mock-ups run 1 to 2.5. Keep it
  short, with Play as the narrated mode.

## Keep from the current build

The build pipeline, the harness, `compileRun`, the player, the store, the router and all their
tests stay as they are. The mock-ups prove it: each drives its stage from unchanged copies of
`course/src/core/run.js`, `format.js` and `player.js`. What changes: the renderers (the room
replaces the sequence renderer's place; the window becomes the tray and the parts list), the
styles, the shell and home, and the lesson page layout.

## Order of work (if A is chosen)

1. Fix the six known issues below first (they are latent bugs, not design).
2. Turn on minification in the bundler (or split renderers into their own file), with a size test.
3. Tokens and typography: the survey's settings for the three fixed fonts, light and dark tokens
   with `light-dark()`, drawn arrow glyphs, no theme switch.
4. `iso.js` and the `room` renderer to the add-renderer contract, with layout tests in
   `node --test`, Review Focus 1 (rapid input) and reduced-motion checks.
5. The parts-list ledger with balloons, kind codes on cards, struck-numeral metrics, the
   segmented scrubber and step rail.
6. Lesson page and home (the room as the opening view, the floor-slab course map plus the plain
   list).
7. Browser check at 1280 and 400, both themes, reduced motion, in real DevTools emulation; then
   publish only with the owner's go-ahead.

## Known issues the second plan must fix first (from `docs/STATUS.md`)

1. The build accepts `graph` and `code` renderers the runtime lacks, and `mount()` skips unknown
   names silently, leaving an empty stage.
2. The bundler treats `/* */ export ...` on one line as a comment, leaving raw import/export in
   `app.js` (blank page).
3. Inline-only stages get origin `hand-written` and the note claims "harness steps are real
   output"; they need an `authored` origin.
4. `context.compact` with a bad `replaced` passes the build, then fails in the browser as "did not
   load".
5. A passed lesson keeps "Lesson done" after an item is added while the tally shows open items.
6. v0 `single_call` crashes on a `tool_call` reply (also an open owner question).

## Still open for the owner (not decided here)

- Lesson depth and length: is 02.2's about 2,800 words and 11 minutes right?
- Should 02.2's lesson template be the template for the other 129 lessons?
- Stage keyboard shortcuts: act only when the stage has focus (or is on screen), or anywhere, as
  the plan says today (Space-to-scroll starts autoplay off-screen)?
- The v0 tool-call question in `docs/STATUS.md`: what should v0 do when the reply is a tool call?
- The constraint changes in the table above, for whichever direction is chosen.
