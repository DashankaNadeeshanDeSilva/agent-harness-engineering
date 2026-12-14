# Strip Board: the reference design

The owner chose the Strip Board (direction B of `research/design/directions.md`). This folder is
the reference design the second plan builds the course from: the home page, the full lesson
02.2 page and the `board` stage renderer. It is a design, not course code.

```sh
python3 -m http.server 8802 -d design/mockups/strip-board
```

- `index.html`: the home page (course map).
- `lesson.html`: lesson 02.2.
- `check.html`: the lesson at 1280 px and 400 px, plus 400 px dark with reduced motion.

Checking hooks only: `?theme=dark|light`, `?motion=reduce`, `#s4` (open at step 4),
`window.__board.goto(n, {animate})`.

## Files

| File | What it is |
|---|---|
| `board.layout.js` | Pure layout, no DOM: `indexRun`, `boardState`, `bundleOf`, `blockText`, `activeStations`, `eventDetail` |
| `board.js` | The renderer: `createBoard(el, run)` returns `{ apply(prev, snap, {animate, speed, reduced}), destroy() }`. Also `h`, `struck`/`setStruck`, `backView` |
| `stage.js` | The stage host: player, controls, step rail, keys, the what-if, compare mode, ledger |
| `sections.js` | Code listing, checks, frameworks, sources, terms |
| `lesson.js`, `home.js`, `page.js` | Page assembly and the two checking hooks |
| `base.css`, `stage.css`, `sheet.css` | Tokens, type and home; the stage; the lesson page |
| `course-core/` | Unchanged copies of `course/src/core/run.js`, `format.js`, `player.js` |
| `data/` | Copies of the built `index.json` and `lessons/02-2.json` |

## The stage

- **The board:** a control board in three-quarter perspective (CSS 3D on HTML).
- **Strips:** every message is a printed slab with a role band and a code: USR, MDL, CALL,
  RSLT, SYS, ERR.
- **Four stations**, each with a solid name plate (Barlow Condensed 600, 20 to 26 px) and a job
  line:
  - You: "asks, reads the answer" (the pad).
  - **Context window**: "kept by the harness". This is the rack, the hero and the largest station.
  - Model: "reads the window, keeps nothing" (the dark slot).
  - Tool: its job line is the run's tool names, `read_file` (the printer).
- **Lit and dim stations:** the stations the step's events touch (`eventActors` in
  `course-core/run.js`) are at full strength. The others dim: their drawing goes to 45 percent
  and is desaturated, while the plate and labels stay at full contrast. This is state, set in
  `apply` with no transition, so it holds under reduced motion. The window is the harness's own
  list, so it is lit whenever the harness acts, which in 02.2 is every step.
- **Metrics live on the plates they count:**
  - Tokens on the Context window plate, "est.".
  - Model calls on the Model plate.
  - Tool calls on the Tool plate.

  Each is a struck numeral: the new value snaps in, and the old one is struck through and fades
  in one beat. A value that changed this step keeps a marker underline and a "+N" delta for the
  whole step. The `[data-metric][data-changed]` hooks are on these.
- **Everything from before is kept:**
  - The bundle copied into the slot, with "reading 119", ticks at earlier bundle sizes, and
    "last read N" when empty.
  - The printer feeding result strips.
  - The LOOP/STOP lamp with its labels.
  - "RUN END · 3 TURNS" from `run.end`.
  - Hover or focus lifts a strip to show its text; pressing it turns it over (fields); Escape or
    "Turn back" returns.
  - All 9 steps of both runs.
- **Compare runs** (button with `aria-pressed`, in the controls): the board gives way to the two
  racks side by side at the current step, "As written" and "The file is missing". Each has its
  own plate, strips and token count, and a line states the computed difference (for example "at
  step 8, the file is missing holds 2 more strips and 36 more tokens est."). I chose two flat
  racks rather than two boards: the comparison is about what the window holds, and two 3D boards
  at 640 px would be too small to read.
- **The what-if switch** is at the end of "Try it", where the lesson's own text puts it ("Use the
  switch at the end of this section"). A run plate at the head of the step rail always says which
  run the board shows.
- **Controls:**
  - Back, Play/Pause, Next and Replay.
  - A segmented scrubber that snaps to whole steps.
  - Speed 0.5×, 1×, 2×.
  - Compare runs.
  - Named step chips, the current one with `aria-current="step"` and the step you left flagged.
  - The caption, in an `aria-live` region.
- **Keys** (owner decision): Left and Right step, Space plays or pauses, and 1 to 9 jump. They
  act only when focus is inside the stage, or when at least 30 percent of the board is on screen
  (IntersectionObserver). Otherwise the page keeps them, so Space scrolls. Keys never act in form
  fields, Space never acts on a focused button or link, and arrows are left to the code and
  ledger scrollers (`data-own-keys`).
- **Contract:** `apply` cancels running motion and ghosts, sets the final DOM synchronously, then
  animates only when asked; final state is never set in a `finish` handler. Motion is phased per
  event: about 300 ms lift, 600 to 700 ms travel, a settle, ease `cubic-bezier(0.16, 1, 0.3, 1)`,
  scaled by speed.

## The lesson page

Wide screens (1100 px and up):
- **Section index:** one quiet, sticky line across the top, with the section in view marked
  (`aria-current="location"`).
- **Briefing sheet:** a 520 px column on the left.
- **Stage column:** on the right, pinned only while "Watch it run", "Under the hood" and "Try it"
  are on screen. It scrolls away for the later sections, so the key rule can work. At 1280 × 860
  the pinned stage is 799 px, which fits.
- **Terms:** the lesson's terms sit beside the head and "The problem".

At 400 px everything is one column in reading order. On the board, the pad and slot sit side by
side, the rack runs full width with the lamp beside it, and the printer spans the foot.

Every section, in order, from `data/02-2.json` with the lesson's own text:
- **The problem**.
- **Watch it run:** two lines of interface help, then the stage. Below it, the ledger, "What
  happened so far": a real `<table>`, in step with the stage. A row's message button turns it
  over: the same back-of-strip view as the board's strips, with event, kind, tokens, step and
  the message text. It stays open across steps while the row exists.
- **Under the hood:** the prose, then both regions, `code.loop` and `code.tool`, as printed
  listings in Red Hat Mono. The lines the current step exercises (each step's `code` ranges) are
  marked, with a status line such as "Step 4, The harness runs the tool: lines 23 to 28."
- **Try it:** ends with the what-if switch.
- **In production**.
- **In the frameworks:** the six entries sorted by name, each with its vendor, text, read date,
  and its link shown as text.
- **Check:** the three items:
  - Predict: shows the window frozen after step 3, and step 4 once answered.
  - Choose-one.
  - Choose-several.

  Each answer marks every option Right, Not right or Also right, with a drawn mark and the
  option's reason. "Try again" resets the item.
- **Build step**.
- **Sources:** all 15, with their links as text.

The first use of each term in the prose links to its definition.

Typography follows the component survey, section 2:
- **Prose:** Instrument Sans at width 100, 17.5/29.
- **Chrome:** width 87.5.
- **Display:** Barlow Condensed 600 for titles and plates, 500 for readouts.
- **Red Hat Mono:** only for code, fields and token counts, with contextual alternates off.
- **Figures:** tabular wherever numbers change.
- **Arrows and ranges:** drawn as SVG; there are no `→` or `≈` glyphs, and ranges read "lines 3
  to 4".
- **Not used:** tracked capitals, eyebrows.

## Home

- **Map:** the strip-board course map from the real index: 6 parts, 19 bays, 130 strips.
- **Continue path:** a solid "Continue" plate (with its part and module) beside the lifted 02.2
  strip, in the same plate language as the stage.
- **Current module:** its bay has the solid ink plate and ink rails.
- **Current lesson:** lifted, with a "Current lesson" tag.

## Mock-up: what is real, faked, not done

- **Real:**
  - Every strip, bundle, tick, number and code highlight comes from `compileRun` snapshots.
  - Every text, term, framework entry, source, code line and check comes from the built lesson
    bundle, unchanged.
  - As in the lesson itself, the model's replies are hand-written and the harness steps are
    real output.
  - Token counts are estimates at about four characters per token, and the page says so.
- **Faked:**
  - Home progress is sample data: 01.1 to 01.6 and 02.1 are shown passed and printed, though
    only 02.2 is written.
  - Check answers are graded on the page and kept in memory only, with no storage.
- **Derived:** a bundle's contents are the leading window blocks whose tokens add up to the
  request's `tokens_in` (exact for both 02.2 runs).
- **Not done:**
  - Glossary hover cards (term links jump to the terms list instead).
  - Dragging a strip in the predict check.
  - A pager to other lessons (none is written).
  - Routes (`#<slug>-s<n>`; the mock uses `#s<n>`).
  - The `ahc-v1` progress store.
  - Metric-matched fallback fonts.
  - A follow camera.
- **Limits:** a run with metrics other than these three would need a readout for them; the
  plates carry only `window_tokens`, `model_calls` and `tool_calls`.

## Checks (Claude in Chrome, my own tab, through `check.html`, all by DOM query)

- **Rapid input:** 40 animated `goto`s, then `goto(4, {animate: true})`, read at once.
  - Step 4.
  - Blocks: system, tools, e2, e4, e6.
  - Ledger e2 to e6, with e5 and e6 marked as this step.
  - Loop lines 23 to 28 and tool lines 3, 4, 6, 7 and 12 hot (exactly the step's `code` ranges).
  - Slot empty, lamp LOOP.
  - Stations: window and tool lit, you and model dim.
  - Metrics 169 and 1 call changed.
  - Chip 4 current.

  Pass.
- **Keys off screen:** scrolled to "In the frameworks" (`onScreen` false), clicked blank page,
  pressed a real Space: the page scrolled from 5493 to 6300, the step stayed 1 and nothing
  played. Pass.
- **Keys on screen:** scrolled to "Under the hood" (board pinned, `onScreen` true), focus on the
  body. Right Right took step 1 to 3 (code lines 15 to 19), Space started play, and the page
  did not scroll. Pass.
- **Reduced motion** (`?motion=reduce`, 400 px dark): `document.getAnimations().length` was 0
  after each of 8 Next presses. Pass.
- **Compare, what-if, ledger, checks:**
  - Compare at step 4 shows SYS SYS USR CALL RSLT (169) beside SYS SYS USR CALL ERR (139).
  - The what-if gives the ERR strip and tool lines 3, 4, 6 to 9.
  - The ledger row e3 opens: "2 messages and 1 tool definition, sent whole", and stays open at
    step 6.
  - The predict item graded wrong (states missed and wrong, reasons shown) and revealed step 4.
  - The several-answers item graded right.
- **Contrast:** computed for every plate, job line, metric, label, chip, caption, strip field,
  listing status, line number, ledger note, crumb, index link and mock-up note, with ancestor
  opacity checked. Light minimum 5.24:1, dark minimum 5.50:1. No text sits under a dimmed
  ancestor.
- **Widths:** no horizontal overflow at 1280 or 400 px, on the lesson (all three frames) or on
  home.
- **Console:** no errors through a tracked load, an animated walk of both runs, and compare.
  Motion and ghosts clear to 0 after.
- **Requests:** localhost, fonts.googleapis.com and fonts.gstatic.com only.
- **Not checked:** the system `prefers-color-scheme` and `prefers-reduced-motion` paths (no media
  emulation in this tool). The `data-theme` and `?motion=reduce` paths, which share the same CSS
  and code, were checked.

Screenshots are outside the repository, in `/private/tmp/claude-501/s/471323151328/scratchpad/sb-ref/`:
- `stage-1280-light.png`
- `stage-1280-dark.png`
- `lesson-400-full-page.png` (11 side-by-side frames of the 400 px page at successive scroll
  offsets)

## Detector

`detect.mjs` (it runs on regex fallback here) found only "overused font: Instrument Sans". The
owner fixed that font. The countermeasure is the width axis: 100 for prose, 87.5 for chrome, 80
in tight places.

## Bytes

Own JS is 61,356 bytes and CSS 44,294, 105,650 in all, unminified with comments (not counting
`course-core/` and `data/`). With comments and whitespace stripped (the owner's chosen build
step), a production `board` renderer keeps:
- `board.layout.js`, about 5.3 KB.
- `board.js`, about 18.1 KB, less `h`, which the shell has.
- The board part of `stage.css`, about 11.9 KB.

That is about 23 KB JS and 12 KB CSS. The stage host, listing, checks, ledger and page CSS
replace the shell's existing player, code view, checks, ledger and lesson styles rather than add
to them.

## Departures, and why

- **Metrics on the plates** instead of a separate metrics strip. It makes the stations more
  prominent, and it was the only way to fit the pinned stage in an 860 px viewport. The DOM
  hooks are unchanged.
- **The what-if switch** moved from the stage to the end of "Try it", where the lesson text says
  it is. The run plate on the stage says which run is shown.
- **Compare** shows two flat racks in place of the board, not two boards (see above).
- **The ledger** opens a row in place, rather than flipping the board's strip. Non-block rows
  (the window copy, the tool call, the delivery) have no strip to flip, and one view for every
  row is simpler.
- **Strips stay one height** for legibility. Cost as height lives in the slot's token-scaled
  bundle and ticks, as before.
- **The sheet column** is 520 px at 1280 (about 60 characters), under the survey's 66. That
  leaves the board column 640 px, so the rack stays the largest station. The sheet stays
  capped at 520 px on wider screens too; widening it there is a choice for the plan.
