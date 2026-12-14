# Direction B: Strip Board (mock-up)

A design proposal for the owner to judge, built from `research/design/directions.md`, Direction B.
It is not course code. Serve this folder and open `index.html` (home) or `lesson.html` (lesson 02.2):

```sh
python3 -m http.server 8802 -d design/mockups/strip-board
```

`check.html` shows `lesson.html` at 1280 px and 400 px, plus 400 px dark with reduced motion.
Query hooks for checking only: `?theme=dark|light`, `?motion=reduce`, `#s4` (start at step 4).

## What it is

The harness is a control board seen in three-quarter perspective (CSS 3D transforms on HTML).
Every message is a printed strip: a slab with a visible edge and a cast shadow, with a
role-coloured header band and a printed code (USR, MDL, CALL, RSLT, SYS, ERR). The rack in the
middle is the context window; "You" is a writing pad on the left; the model is a dark slot on
the right with a token scale on its side; the tool is a printer at the foot.

- **Rack**: one strip per `snap.window.blocks` entry, in order. The rack's counter is
  `snap.window.total`, as a struck numeral.
- **Slot**: a request (`snap.ledger` row harness to model) copies the leading strips whose
  tokens add up to the request's size and slides them in as one bundle; the slot reads
  "reading 119". The bundle's slices are sized by tokens. Ticks on the slot's side mark the
  earlier bundles (119, then 119 and 169). When the reply comes out the slot wipes: "empty",
  with "last read N" under it.
- **Printer**: the tool call strip lifts and feeds into the printer; the printer feeds the
  result strip out and it slides up into the rack. The printer's display names the last tool
  call and its argument (from the `tool.call` event).
- **Lamp**: LOOP or STOP, each with its text label and a filled or hollow bulb; STOP lights when
  the last reply has no tool call.
- **Closing strip**: "RUN END · 3 TURNS" from the run's `run.end` event (4 turns in the what-if).
- **Strips**: hover or focus lifts a strip (`translateZ`) and shows its message text (the
  event's text, tool call arguments or tool output). Pressing it turns it over: the back lists
  block id, kind, tokens, cached, event type and the step it entered. "Turn back" or Escape
  turns it back, and focus follows.
- **Metrics**: model calls, tool calls, tokens in window (est.). Struck numerals: the new value
  snaps in, the old one, struck through, fades out in one beat. A changed value keeps a marker
  underline and a delta for the whole step, so the change does not depend on motion.

## Done, by step

All 9 steps of the main run, and all 9 of "The file is missing" (button with `aria-pressed`).

| Step | Board |
|---|---|
| 1 | Board tilts in (on replay); two SYS strips drop into the rack; the USR strip is written at the pad and slides in; counter 119 |
| 2 | The rack's three strips fan, lift and slide as one bundle into the slot: "reading 119" |
| 3 | CALL strip comes out of the slot into the rack; the slot wipes: "empty", "last read 119" |
| 4 | CALL lifts and feeds into the printer; RSLT (39) feeds out and racks. What-if: ERR (9) with a cut corner |
| 5 | Bundle of 169 into the slot; tick at 119 |
| 6 | CALL out of the slot, into the printer, RSLT back. Slot wipes |
| 7 | Bundle of 216; ticks at 119 and 169 |
| 8 | MDL (75) out; the lamp switches to STOP |
| 9 | The MDL strip is copied to the pad; the closing strip RUN END · 3 TURNS |

What-if: from step 5 every bundle includes the red ERR strip; the ticks read 119, 139, 205 and
step 8's slot says "last read 252" (in this run steps 7 and 8 send and answer within one step, so
the 205 and 252 bundles show in motion and then as ticks and "last read").

Controls: Back, Play/Pause, Next, Replay step; a segmented scrubber (native range, snaps to whole
steps, one segment per step); the step readout; speed 0.5×, 1×, 2×; a rail of named step chips
(current one `aria-current="step"`, the step you left flagged). Keys when focus is not in a form
field: Left and Right step, Space plays or pauses (not when a button or link has focus, where
Space presses it), 1 to 9 jump. Play advances on its own (the core player's timing) and stops at
the last step. A compact ledger ("What happened so far") is the text equivalent.

Home: the course map from the real `data/index.json`: 6 parts, 19 bays (modules), 130 lesson
strips. Passed lessons are printed and stamped PASSED, 02.2 is lifted as current (and is the one
link), every other lesson is blank stock: an unprinted outline strip with its title in pencil.

## Contract

`board.js` exports `createBoard(el, run)` returning `{ apply(prev, snap, {animate, speed, reduced}), destroy() }`.
`board.layout.js` is the pure part (no DOM): `indexRun`, `boardState`, `bundleOf`, `blockText`.
`apply` cancels every running animation and removes every ghost, sets the step's final DOM
synchronously, then animates only when `animate` is true and `reduced` is false. Strips that
arrive are the real rack strips animated with `fill: backwards` from where they came from;
copies (the bundle, the strip fed to the printer, the answer copied to the pad, the slot's
wipe) are ghosts in a `.fly` layer that carry no data hooks and are removed when they finish or
are cancelled. No final state is set in a `finish` handler. The page passes `animate` only for
a move forward by exactly one step or a replay, never with reduced motion.

Motion: phased per event in trace order, about 300 ms lift or exit, 600 to 700 ms travel, a
small settle (the strip dips 2 px in depth and seats), `cubic-bezier(0.16, 1, 0.3, 1)`, scaled
by speed. Only on learner action. With `prefers-reduced-motion: reduce` or `?motion=reduce`,
state changes apply with no travel and the tilt-in becomes a cut; hover and flip transitions
are off.

DOM hooks: `[data-stage][data-step]`, `[data-win-block]`, `[data-ledger-row]`,
`[data-metric][data-changed]`, plus `[data-slot]`, `[data-tick]`, `[data-lamp]`,
`[data-run-end]`, `[data-delivered]`. `window.__board.goto(n, {animate})` for checks.

## Narrow screens

Under 620 px the board reflows: the pad and the slot sit side by side at the top, the rack runs
full width with the lamp beside it, the printer spans the foot; the tilt drops from 20° to 12°
and the slot's scale shortens. The board pivots at its bottom edge, so the projection never
spills onto the caption. Step chips scroll sideways; the scrubber takes its own row. At 400 px
there is no horizontal overflow on either page.

On wide screens (1100 px and up) the lesson is a briefing sheet on the left (head, the opening
of "The problem", "Watch it run", the ledger) and the board column on the right, sticky.

## Mock-up: what is not real

- Home progress is sample data: 01.1 to 01.6 and 02.1 are shown as passed and printed, though
  only 02.2 is written. The course has no such home page.
- The board renderer is a proposal; the course does not use it. Only the top of the lesson page
  is here.
- As in the lesson itself, the model's replies are hand-written and the harness steps are real.
  Token counts are estimates at about four characters per token (said on the page).
- The bundle's contents are derived, not recorded: the leading window blocks whose tokens add up
  to the request's `tokens_in` (exact for both runs of 02.2, since the window only grows).

## Checks run (Claude in Chrome, through `check.html`)

- Rapid input: 40 animated `goto` calls then `goto(4, {animate:true})`, DOM read at once: step 4,
  blocks system, tools, e2, e4, e6 (SYS SYS USR CALL RSLT), ledger e2 to e6, slot empty, no
  ticks, lamp LOOP, printer `read_file tests/test_slugify.py`, metrics 1, 1, 169 with tool calls
  and tokens changed, chip 4 current. Pass. It found one bug, now fixed: the caption cross-fade
  was not cancelled and 42 had stacked up.
- Back, Next, keys (Right Right Left, 8, Back, 1, Space): steps 3, 2, 8, 7, then playing. Play
  from 8 stops at 9 with the button back to "Play". Pass.
- What-if at step 4: ERR strip with a clip-path cut corner, note "no such file:
  test/test_slugify.py"; step 8 ticks 119, 139, 205, "last read 252"; step 9 RUN END · 4 TURNS.
  Off again: 8 blocks. Pass.
- Flip: `aria-expanded` true, focus on "Turn back", fields listed; turning back returns focus.
- Reduced motion frame (400 px, dark): `document.getAnimations().length` is 0 after each step.
- Widths: no horizontal overflow at 1280 or 400 px on either page; the board never overlaps its
  caption (gap 30 px wide, 36 px narrow, at steps 1, 5 and 9).
- Both themes via `?theme=`; palette contrast computed for every text pair: ink 7.6 to 14.9,
  muted 5.4 to 7.8 (muted is never used on rails, where it would be 3.55 in light), band codes
  5.2 to 8.8.
- Console: no errors through a full animated walk of both runs and the home page. Requests:
  localhost, fonts.googleapis.com, fonts.gstatic.com only. Ghosts and animations clear to 0
  after a step's motion ends.
- Not checked: the system dark preference path (`prefers-color-scheme`) and the system reduced
  motion preference, since this browser tool cannot emulate media features; the `data-theme` and
  `?motion=reduce` paths it shares CSS and code with were checked.

## Detector

`detect.mjs` ran degraded (its HTML/CSS parser modules are not installed, so it used regex
matching and did not compute contrast). Fixed: a `height` transition on the strip flip. Left:
"overused font: Instrument Sans", which the owner fixed; the countermeasure is the width axis
(87.5 for chrome, 100 for prose, 80 in the pad's answer).

## Bytes

Own JS 43,219 and CSS 32,159, 75,378 in all, unminified with comments (not counting
`course-core/` and `data/`). A production `board` renderer would keep `board.layout.js` (5.0 KB)
and most of `board.js` (19.1 KB, less the `h` helper the shell already has), and about 13 KB of
`board.css` (the board, strips, slot, printer, lamp). The page layout, controls, metrics and
ledger CSS (about 8 KB) and `lesson.js` would replace or restyle the shell's existing ones
rather than add to them. That is above the direction's estimate of 12 to 16 KB JS and 8 to 10 KB
CSS; minifying would bring it to about that range.

## What did not work as written, and what I did instead

- "Ticks from the second request on": followed exactly (ticks are the earlier requests), but in
  the what-if steps 7 and 8 the bundle never rests in the slot, so the slot also shows
  "last read N" to keep that number visible without motion.
- "The board grows downwards as the window grows, so cost is visible as rack height": strips
  have one fixed height so their print stays legible (a 7-token strip at token scale would be
  2 px). Cost as height lives in the slot instead, where the bundle's slices are token-scaled.
- "The rack stays" while its strips are copied: the copy is a ghost group cloned from the rack,
  so the rack never empties.
- Hover lift with the message text: the text shows on a plate under the lifted strip, which
  overlaps the strips below while lifted; that reads as lifting a strip out of the rack.
- Not built: drag a strip in the predict check, the side-by-side compare toggle, the follow
  camera (the board is one fixed view; only the tilt-in on step 1 moves the camera).
