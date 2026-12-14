# Direction A: Machine Room (mock-up)

A standalone proposal for the owner to judge, not course code. It builds Direction A from
`research/design/directions.md`: the run happens in a small isometric room drawn in plain SVG. A
desk for you, the harness as a long workbench whose tray holds the context window as a stack of
tiles, the model as a sealed booth, the tool as a cabinet of drawers. Messages travel as cards
along recessed floor tracks, and a directed camera frames the stations each step touches.

## Run it

```sh
python3 -m http.server 8801 -d design/mockups/machine-room
```

- `index.html`: home. The idle room with the course name, then the course map as a cut-away of
  six floor slabs (parts), modules as rooms, lessons as floor tiles, beside the plain lesson list.
- `lesson.html`: the top of lesson 02.2 and the "Watch it run" stage. `#step-4` opens a step.
- `check.html`: the lesson in three same-origin frames (1280 px, 400 px, 400 px dark with reduced
  motion). `check.html?page=index.html` does the same for the home page.
- Query parameters for checking: `?theme=dark|light`, `?motion=reduce`.
- Layout tests: `node --test design/mockups/machine-room/room.layout.test.js` (7 tests, against the
  real lesson data).

## Files

| File | What it is |
|---|---|
| `iso.js` | Projection `iso(x, y, z)`, box faces, cast shadows, role shape marks, an SVG helper. |
| `room.layout.js` | Pure layout: scene geometry, tile heights, what each station shows for a snapshot, camera framing, track routes. No DOM. |
| `room.js` | The renderer: `createRoom(el, run)` returns `{ apply(prev, snap, {animate, speed, reduced}), destroy(), resize() }`. Also `buildRoom` for the home page's idle room. |
| `lesson.js` | Lesson page: header from the lesson data, player, controls, keys, what-if, metrics, ledger. |
| `home.js` | Home: idle room, the cut-away map, the lesson list. |
| `base.css`, `stage.css`, `home.css` | Tokens (light, dark by system, dark by `data-theme`), type, page, stage, room drawing. |
| `course-core/` | Unchanged copies of `course/src/core/run.js`, `format.js`, `player.js`. |
| `data/` | Copies of `course/dist/data/index.json` and `lessons/02-2.json` (from `make build`). |

## What the stage does, by step

Everything on the stage comes from `compileRun(lesson.stage)` (or `'missing-file'`). Tiles are
`snap.window.blocks`; request bars, the booth's held copy, the open drawer, the answer card and the
signal each carry the `eventId` of a `snap.sequence.messages` entry (`data-msg`). The run log plate
reads the run's own `run.end` event. Captions are the lesson's text.

| Step | Final state | Motion (forward one step only) |
|---|---|---|
| 1 You ask | Tray holds System prompt 48, Tool definitions 64, Your message 7, labelled "estimate, 4 characters per token". | The question card rides the desk track into the tray, breaks into 7 four-character pieces (`Why·`, `does`, ...) that settle into one tile. |
| 2 Sends the window | Booth lit, "holding 119 tokens", its side port shows the held copy as role-coloured strips; request bar 119 by the booth. | A copy of the whole stack lifts off the tray and rides the track into the intake slot; the booth lights. The tray keeps its stack. |
| 3 Model asks for a tool | Booth dark, "empty, keeps nothing"; amber "Tool call: read_file 11" tile on the stack. | The booth goes dark as the call card rides back and drops onto the stack. |
| 4 Runs the tool | Drawer open, labelled `read_file tests/test_slugify.py`, its front lit green; result tile 39 on the stack. | Call card to the cabinet, drawer slides out, the result tile rides back to the tray. |
| 5 Sends again | Booth holding 169; bars 119 (ghost outline) and 169. | Copy of the 169 stack rides to the booth with a ghost outline of the 119 stack beside it. |
| 6 Second tool call | Second drawer open (`slug/utils.py`); tiles 9 and 38 added. | Call tile arrives from the booth, call card to the cabinet, result back. |
| 7 Third request | Booth holding 216; bars 119, 169 (ghosts) and 216, labelled. | The 216 copy rides with both ghosts beside it. |
| 8 The model answers | Violet "Model reply 75" tile; the floor signal reads "stop" (with a square mark) instead of "loop" (ring-arrow mark). | Reply rides back; the signal flips. |
| 9 Delivered | Answer card on your desk; run log plate reads "end · 3 turns". | The answer rides the desk track back; the plate prints. |

**The file is missing** (`aria-pressed` button): the same nine steps from the what-if run. At step 4
the result tile is red with a notched corner and reads "Tool error 9 · no such file" (the text is
the head of the tool's own output), the drawer front is lit red, and the red tile stays in every
later stack (139, 205, 252). By step 8 the row by the booth has four bars, and the run log reads
"end · 4 turns".

Camera: the frame is derived from `eventActors` of the step's events (the stations they touch,
always including the harness), fitted with padding and a minimum frame width so it never zooms in
too far; a transform on one camera group, 950 ms ease-in-out, cancelled by the next `apply`, a cut
with reduced motion. Trips run as beats per event from about 40% of the camera move, roughly
600-900 ms travel with `cubic-bezier(0.16, 1, 0.3, 1)`-family ease-outs, scaled by speed; a step
with many events is compressed to about 2.6 s.

Controls: Back, Play/Pause (accessible name changes), Next, a segmented scrubber (native range
snapping to whole steps, `aria-valuetext` names the step), speed 0.5x/1x/2x, a rail of named
step links (`aria-current="step"`), keys ArrowLeft, ArrowRight, Space, 1-9 outside form fields.
The caption is an `aria-live="polite"` region; the compact ledger below is the text record; the
SVG has a `role="img"` label that states the tray, booth, signal, drawer and run log for the step.

## Narrow screens (400 px)

The stage keeps the room and lets the camera do the work: it frames only the stations the step
touches, so the scene stays legible at about scale 0.8 to 1.1. Labels keep a constant 13 px on
screen whatever the zoom. Tile labels shorten to kind mark and token count (the ledger gives the
names), the estimate note wraps to three lines, the step rail scrolls sideways, and the caption
and metrics stack. On the home page the map scales to the width with its type held readable, the
written lesson's callout shortens to "02.2", and the list follows the map.

## Not real (also listed on each page)

- Only the top of the lesson page and the stage are built; the rest of the lesson is not.
- Tile heights follow tokens with a minimum, so they are not to scale; the request bars by the
  booth are at half that scale. Token counts are estimates at 4 characters per token.
- The model's replies in this run are hand-written; the harness steps are real trace output
  (`stage.origin` is `hand-written`).
- Home shows no progress: the direction's "tiles light when passed" is not built, and nothing is
  tracked. The idle room on the home page is a drawing, not a run.

## Not done

- Hover or focus on a station to light its ledger rows; the inspector; drag-to-predict check.
- `R` replay key and Home/End keys.
- A "Follow camera / Whole scene" toggle (survey 3e).
- The sequence renderer as a "diagram" view toggle.

## Where I departed from the direction as written

- The booth's status ("holding 216 tokens", "empty, keeps nothing") sits above the booth, under
  its name, not on its face: on the face it collided with the signal word at every width.
- The plaque is a row of half-scale bars by the booth from the first request on, not only at
  step 7: the step-7 plaque and the ghosts are the same data, so it builds up as requests happen.
- The tool call has no card resting in the cabinet: after its trip the call is shown as the open
  drawer labelled with the call (`read_file <path>`), which is the message's on-screen form.
- The direction's step 5 "wide shot" is not wide: the brief asks for framing derived from the
  step's actors, which for a request is bench and booth.
- The station layout moved during checking (booth further right, cabinet beside the bench) so the
  tile labels, booth, signal, plaque and drawer text never overlap at 1280 or 400 px.

## Checks run (Chrome, through `check.html`)

- Rapid input: 40 `__mr.goto(1 + (i * 7) % 9, {animate: true})` calls then `goto(4)`, read at once:
  step 4, blocks `system,tools,e2,e4,e6` (equal to the snapshot), 5 tile labels, drawer `e5`, booth
  empty, signal loop, one request bar (119), 5 ledger rows of 5, metrics 1 / 1* / 169*, rail
  current step 4. After 3.5 s the same state and no running animations.
- Back, Next, keys (synthetic keydown): Back to 3, Next twice to 5, ArrowLeft 4, `8` 8, ArrowRight 9,
  ArrowRight at the end stays 9 with Next disabled, `1` to 1 with Back disabled, a digit with focus
  in the range input is ignored.
- Play at 2x from step 8 reaches 9 in 4.2 s and stops (label back to "Play").
- Reduced motion (`?motion=reduce`): `document.getAnimations().length` is 0 after each of 8 Next
  presses and after a forced `goto(3, {animate: true})`. The real `prefers-reduced-motion` media
  query path was not emulated (no devtools emulation in this check).
- What-if: `aria-pressed` toggles; step 4 tile `e6` kind error with a notched face; label
  "Tool error 9 · no such file"; step 8 bars 119, 139, 205 (ghosts), 252; run log "end · 4 turns".
- Layout: for every step of both runs at 1280 and 400 px, no two scene labels overlap, no label
  of an in-frame station is cut by the frame or hidden under a volume (`elementFromPoint`). Home at
  400 px: 6 slabs, 130 tiles, 130 list rows (1 link, 129 "not written yet"), no label cut or
  overlapping. No horizontal overflow at 400 px on either page.
- Themes: light by default, dark by system and by `?theme=dark`. Contrast from the tokens (WCAG):
  ink on every surface 9.6:1 or more in both themes; muted text 5.0:1 or more; every role colour
  3:1 or more against the floor and all three faces in both themes.
- Console: no errors. Requests: only this folder on localhost and Google Fonts.

## Size

Own JavaScript and CSS (excluding `course-core/`, `data/`, the test and `check.html`): 77,225
bytes. JavaScript 57,358 (`room.js` 26,944, `room.layout.js` 8,991, `lesson.js` 9,406, `home.js`
7,547, `iso.js` 4,470); CSS 19,867.

A production renderer would keep `iso.js`, `room.layout.js` and `room.js` (40,405 bytes as
written, about 33,600 with comments and indentation stripped) and about 2.4 KB of room CSS. That
is more than the direction's 20-26 KB estimate; the token break-up, ghosts, port strips and label
spreading are where it went. `lesson.js`, `home.js` and the page CSS would be replaced by the
course's own shell.

## Detector

`detect.mjs` ran in degraded (regex-only) mode because its parser modules are not installed. It
reported one finding twice: Instrument Sans as an overused font. The owner fixed the fonts, so it
stays; the countermeasures are the width axis (labels at 87.5), distinct weight steps, tabular
figures and drawn arrows.
