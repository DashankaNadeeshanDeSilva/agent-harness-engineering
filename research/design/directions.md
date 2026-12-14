# Three design directions for the course and its stage

Status: proposal for the owner, 2026-12-14. Nothing here is built into `course/src/`. Mock-ups
live under `design/mockups/<direction>/`. The reference analysis and component survey that feed
this are `reference-analysis.md` and `component-survey.md` in this folder.

## How these were chosen

The owner asked for a stage that feels like Protocol Explorer (3D-like devices, messages that
travel, a directed camera), a page that stops looking generic, and more creative interaction. The
owner confirmed on 2026-12-14: the audience is strong software engineers new to agents; light and
dark get equal care and follow the system; the name and the current fonts stay (Barlow Condensed,
Instrument Sans, Red Hat Mono); nothing else visual is fixed. These are recorded in `PRODUCT.md`.

Method (the `impeccable` skill's new-work flow): list seven visual worlds that engineers know by
heart, ordered by how well they carry this course's mechanism, then let a seeded roll pick which
one is built first, so the result does not default to the most obvious answer. The seven:

1. An isometric machine room: devices as objects, messages travelling between them (the brief's
   literal reading).
2. An exploded axonometric technical drawing: assemblies, callouts, a parts list.
3. Pneumatic tubes in a sorting office: canisters shot between stations.
4. A railway track diagram and signal box: the loop as a track, the stop condition as points.
5. A control-room flight-strip board: every message a printed strip slotted into a rack.
6. A logic analyser: channels, pulses and a time cursor.
7. A terminal multiplexer: panes, scrollback, a typed transcript.

The roll (seed `14ab5318`) assigned **5**. My own top candidate is **1**. The third direction is
**2**, because it answers a different question than the other two: what if the context window,
not the devices, is the scene? Candidates 3, 4, 6 and 7 are left out: 3 and 4 are good metaphors
for the loop but weak for 129 other lessons (memory, evals, deployment); 6 is close to today's
instrument look, which the owner rejected; 7 is the look every developer tool already has.

The roll also dealt six outside "challenger" worlds. Each was weighed against the directions on
two axes, whether the audience recognises it and whether it makes the product clearer. None beat
the directions on both. Four of them each lend one discipline, named in the direction that took
it:

| Challenger | Verdict | What a direction took from it |
|---|---|---|
| Film cutting bench, steps as frames on a perforated rail | competitive (clearer stepping, less familiar) | the step rail that snaps to whole steps and flags where you stopped (all three directions' player) |
| Cathode numeral stack, every value present as a ghost | declined | struck numerals: metrics snap, never count up; the old value decays in one beat (strip board) |
| Noir one-sheet, modelling by cast shadow from one light | declined | one light source, hard cast shadows carry depth instead of gradients (machine room) |
| Alphabet storm, words breaking into matter | declined | text breaks into token pieces as it enters the window (machine room) |
| Grid-built type specimen, the construction grid visible | declined | the course map built on a visible cell grid that is real state (exploded drawing) |
| Drawcord cape | declined | nothing that fits a technical course |

## What every direction keeps

These hold in all three, so the comparison is about the look and the stage, not about the rules.

- The stage is driven only by `compileRun` snapshots. Every card, plate or strip on screen is a
  block in `snap.window.blocks` or a message in `snap.sequence.messages`; nothing is invented.
- State first, motion second: `apply(prev, snap, {animate, speed, reduced})` sets the final scene
  synchronously, then may animate from `prev`. Jumping, going back and rapid keys show exactly
  that step.
- The ledger stays as the text equivalent; every moving thing also has a label and a shape mark
  for its kind (the six roles: user, model, tool call, tool result, system, error).
- Reduced motion: state changes apply with no travel; the camera cuts instead of gliding.
- Plain JavaScript, SVG and CSS. **None of the three needs a library.** A WebGL engine (three.js
  is several hundred kilobytes minified) would break the size budget and the "plain files"
  promise, and buys nothing here that SVG and CSS 3D transforms cannot draw; it is not proposed.
- The fonts stay. What changes is how they are set (component survey section 2): Barlow
  Condensed 600 for titles and 500 for readouts (not the heavy cuts, which read as a sports
  poster); Instrument Sans prose at width 100, 17.5/29, 66 characters, and every label, chip and
  button at width 87.5, so chrome differs from prose without a fourth face; Red Hat Mono only for
  wire formats, tokens and fields; tabular figures on every number that changes. No tracked
  capitals and no eyebrow labels above headings.
- None of the three fonts has `→` or `≈`: arrows are drawn as small inline SVG with an
  accessible "to", and "about" or "est." replaces `≈`.
- No theme switch: the page follows the host's `data-theme` and `prefers-color-scheme`, as the
  artifact guide asks. Mock-ups take `?theme=dark|light` only so they can be checked.
- Player controls in all three borrow the cutting-bench rail: the step chips sit on one rail, the
  scrubber snaps to whole steps (never between them), and the step you left is flagged.

## Direction A: Machine Room (my pick)

**The idea.** The run happens in a small isometric room: a desk for you, the harness as a long
workbench holding the context window as a physical stack of tiles, the model as a sealed booth,
the tool as a cabinet of drawers. Messages travel as cards along recessed floor tracks, and a
directed camera frames only the stations a step needs.

**Why it is not Protocol Explorer.** Same pattern (objects in an isometric scene, travel, camera),
different world: solid matte volumes lit from one light source, with hard cast shadows and no
outline strokes, on a pale concrete floor (light) or a graphite floor (dark). No blueprint navy,
no dashed links, no network devices; the objects are workplace furniture, not hardware. Nothing
of its artwork, text or layout is used.

**The stage for lesson 02.2, main run**

| Step | What the learner sees |
|---|---|
| 1 You ask | Camera close on the desk and the bench. Two tiles already sit in the bench's tray (system prompt 48, tool definitions 64). Your question card leaves the desk, slides along the track and, as it drops into the tray, its text breaks into token pieces that settle as one tile of 7 (labelled "estimate, 4 characters per token"). |
| 2 Sends the window | Camera pulls back to bench and booth. The whole stack (119) lifts off the tray as one block and rides the track into the booth's intake slot; the booth's panel lights. The tray keeps its copy: the harness owns the list. |
| 3 Model asks for a tool | The booth pushes out one amber card "tool call: read_file". As it leaves, the booth's interior empties and its light goes dark: the model keeps nothing. The card drops onto the stack (11). |
| 4 Runs the tool | Camera swings to the cabinet. The bench sends the call card to the cabinet; a drawer opens, a green result card (39) slides out and travels back to the tray. The harness, not the booth, did this. |
| 5 Sends again | Wide shot. The stack, now visibly taller (169), lifts and rides to the booth again. A ghost outline of the first trip's 119 block rides beside it for comparison. |
| 6 Second tool call | Booth emits a second call (9), cabinet opens a second drawer, result (38) returns. The booth goes dark again. |
| 7 Third request | The tallest stack (216) rides out, with the 119 and 169 ghosts beside it in a row: cost grows every turn. A small floor plaque shows the three numbers. |
| 8 The model answers | The booth emits a violet reply card (75) with no amber edge; a floor signal by the track turns from "loop" to "stop" with its label: no tool call, so the loop breaks. |
| 9 Delivered | The reply card travels back to the desk. The bench's run log plate prints "end · 3 turns". Camera returns to the opening framing. |

**"The file is missing" run.** At step 4 the drawer for `test/test_slugify.py` jams: the result
card comes out red with a notched corner (shape mark for error) reading "no such file". It still
travels to the tray, because the error is something the model can read. On steps 5 to 8 the red
card stays in the stack on every trip (139, 205, 252), and the row of ghosts at step 8 has four
blocks instead of three.

**Page and home.** Read mode. The lesson page is a single prose column (Instrument Sans 17.5/1.65,
about 68 characters) with the stage as a full-bleed band between the sections, like a plate in a
book. Titles in Barlow Condensed 600, large and tight; labels in Instrument Sans at width 87.5. The home page opens on the room itself, idle, with the course name set large
across the floor; below it the course map is an isometric cut-away of six floor slabs (one per
part), each holding its modules as rooms and lessons as floor tiles that light when passed. The
plain lesson list stays beside it as the accessible navigation.

**Palette.** Light: floor `#E4E7EA`, grid `#D3D8DD`, object faces top/left/right `#F8F9FA`
`#D8DDE2` `#BEC5CD`, ink `#1A1E23`. Dark: floor `#14171B`, grid `#1F242A`, faces `#323840`
`#252A31` `#1B1F25`, ink `#E7EAEE`. Role colours appear only as lit panels on objects and as card
edges.

**Interaction beyond the stage.** Hover or focus a station to light its ledger rows; click any
card in the tray to open it in the inspector; in the predict check, drag the result card to where
it goes (tray, booth or desk), with buttons as the keyboard equivalent.

**Cost.** About 20 to 26 KB of new JavaScript (isometric projection helper, box builder, four
station drawings built from boxes, camera, card travel, token break-up) and 6 to 8 KB of CSS. It
would replace the sequence renderer (about 8 KB). Net about +20 KB on a shell at 176,460 of
200,000: it fits only just, with no room for later renderers. See "Constraint changes".

**Changes to the contract or plan.** The camera can be derived from each step's events (frame
the actors they touch), so no field is needed; an optional authored `camera` per step would be a
Shared Contract change. A new renderer name (`room`) is a Shared Contract change. The sequence
renderer would stay as a "diagram" view behind a toggle, as the topology-plus-order view.

**Risk.** The most familiar of the three: it is the closest to the reference the owner showed.
It also costs the most per new lesson type: memory stores, sub-agents and permissions each need a
new station drawn.

## Direction B: Strip Board (assigned by the roll)

**The idea.** The harness is a control board. Every message is a printed strip in a holder, and
the context window is the rack of strips the harness keeps; strips are physical slabs that slide,
lift and clack into place on a board seen in three-quarter perspective.

**Why it fits.** Real flight strips are colour-coded by kind and also printed with codes, which is
exactly this course's rule that state is never carried by colour alone. A strip has fields, so the
inspector is the strip turned over. The board grows downwards as the window grows, so cost is
visible as rack height.

**Why it is not either reference.** Neither reference has strips, racks or a tilted board; the 3D
comes from CSS perspective on HTML slabs, not from isometric SVG devices. No artwork or layout is
taken.

**The stage for lesson 02.2, main run**

| Step | What the learner sees |
|---|---|
| 1 You ask | The board tilts in. The rack holds two grey SYS strips (system prompt 48, tool definitions 64). A blue USR strip is written at the "You" pad and slides into the rack (7). The rack's counter strikes 119. |
| 2 Sends the window | The whole rack is copied: its strips fan out and slide as one bundle into the dark "Model" slot at the right; the slot's label reads "reading 119". The rack itself stays: the harness keeps the list. |
| 3 Model asks for a tool | One amber CALL strip comes out of the slot (read_file, 11) and slots into the rack. The slot then wipes: its bundle drops away and the label reads "empty". |
| 4 Runs the tool | The CALL strip lifts and slides to the "Tool" printer at the bottom; the printer feeds out a green RSLT strip (39), which slides up into the rack. |
| 5 Sends again | The rack, taller now (169), is copied into the slot again. The previous bundle's height is marked on the slot's side as a tick at 119. |
| 6 Second tool call | CALL strip (9) out, printer feeds RSLT (38), both racked. Slot wipes. |
| 7 Third request | Bundle of 216 into the slot; ticks at 119 and 169 beside it. |
| 8 The model answers | A violet MDL strip (75) comes out with the printed stop reason "END". The loop lamp beside the rack switches from LOOP to STOP, with its label. |
| 9 Delivered | The MDL strip is copied to the "You" pad. The board prints a closing strip "RUN END · 3 TURNS" at the foot of the rack. |

**"The file is missing" run.** At step 4 the printer feeds a red ERR strip with a cut corner,
"no such file: test/test_slugify.py" (9). It racks like any result. From step 5 on, every bundle
copied into the slot visibly includes the red strip; the side ticks read 139, 205, 252.

**Page and home.** The lesson page reads as a briefing sheet beside the board: the prose column
on the left of wide screens, the board pinned on the right while "Watch it run" is in view; on
narrow screens the board is a full-width block above its caption. Barlow Condensed caps are the
printed lettering on strips and labels; Red Hat Mono for the fields. The home page is itself a
strip board: 19 bays (modules), 130 lesson strips, passed lessons stamped, the current one lifted.
It is the cheapest home of the three because it is HTML and CSS.

**Palette.** Board enamel, light: `#D5DBD4` with rails `#AAB3A9`, strip stock `#F3F5F1`, ink
`#1B211C`. Dark: board `#1C2220`, rails `#323B36`, strip stock `#29302C`, ink `#E5E9E3`. Role
colours as strip header bands with printed codes: USR, MDL, CALL, RSLT, SYS, ERR. Metrics use
struck numerals: the new value snaps in, the old one fades in one beat.

**Interaction beyond the stage.** Hover a strip to lift it and show its message; click to turn it
over (the inspector); drag a strip in the predict check; a "compare" toggle that racks the main
run and the "file is missing" run side by side.

**Cost.** About 12 to 16 KB of JavaScript (board layout, strip slab, bundle copy, printer, slot)
and 8 to 10 KB of CSS. Net about +12 KB after replacing the sequence renderer. Fits the current
budget with some room.

**Changes to the contract or plan.** New renderer name (`board`), a Shared Contract change. No
new fields: strips map one to one onto window blocks and sequence messages.

**Risk.** Less of the "devices as objects" feeling the owner asked for: the stations are modest
consoles, and the drama is in the strips. Flight strips are less familiar to engineers than
servers or diagrams; the idea leans on the board explaining itself.

## Direction C: Exploded Drawing

**The idea.** The context window is the hero: it is drawn as an axonometric assembly of plates,
one per block, and the stage explodes and collapses it like a technical drawing, with numbered
callouts, leader lines and detail views. The other actors are housings the assembly docks into.

**Why it fits.** Engineers read exploded views and parts lists. The window really is an assembly
the harness rebuilds and ships whole on every request, and a cutaway can show that the model's
housing is empty between calls. The parts list is the ledger.

**Why it is not either reference.** It is a drafting world (vellum, hatching, balloons, title
block, parts list) in graphite and coloured washes, not a blueprint network diagram: no navy, no
packet tags, no devices. The 3D is axonometric plates and housings, the camera is detail views
and sheet pans.

**The stage for lesson 02.2, main run**

| Step | What the learner sees |
|---|---|
| 1 You ask | A drawing sheet with the assembly area in the middle. Two plates exist (system 48, tool definitions 64); the blue "your message" plate (7) slides in along a leader line and seats on top. Balloons 1 to 3 label the plates; the parts list gains three rows. |
| 2 Sends the window | The assembly, collapsed, translates along a dimension line "119" into the model housing, drawn in section. |
| 3 Model asks for a tool | The housing ejects an amber "call" plate (11), which seats on the assembly back at the bench. Section A-A of the housing shows it empty, hatched "no state kept". |
| 4 Runs the tool | A detail circle "B" opens on the tool housing: the call plate goes in, a green result plate (39) comes out and seats. |
| 5 Sends again | The assembly explodes vertically to show its five plates with balloons, then collapses and travels in, dimension "169"; the previous dimension "119" stays as a faint construction line. |
| 6 Second tool call | Call (9) and result (38) plates seat via detail B. |
| 7 Third request | Dimension "216" beside the faint "119" and "169": three dimension lines in a row show the growth. |
| 8 The model answers | A violet reply plate (75) seats; a revision note in the title block reads "stop: end". |
| 9 Delivered | A leader carries the reply to the "You" block; the title block is stamped "run complete · 3 turns". |

**"The file is missing" run.** The result plate at step 4 is drawn red with a break line (the
drafting mark for a broken part) and labelled "no such file". It stays in the assembly; the
dimensions read 139, 205, 252.

**Page and home.** The page is a drawing set: each section starts with a small title block
(lesson number, section, step count) in Barlow Condensed caps; prose in Instrument Sans on the
sheet; the parts list (ledger) set in Red Hat Mono with ruled rows. The home page is a sheet index
built on a visible cell grid: 130 lessons as cells in six bands, cells filled as passed; the grid
lines are real state (filled, current, locked by prerequisite) not decoration.

**Palette.** Light: vellum `#F2F4F5`, grid `#DEE3E7`, ink `#22262A`, hatch `#8A939B`. Dark:
graphite sheet `#17191B`, grid `#24282B`, ink `#DCE1E5`, hatch `#6E767D`. Role colours as
translucent washes on plates with solid edges.

**Interaction beyond the stage.** Drag the assembly to explode it by hand (keyboard: E toggles);
hover a balloon to light its parts-list row; open a detail view on any plate to see its message.

**Cost.** About 16 to 20 KB of JavaScript (axonometric plates, explode/collapse, leaders,
balloons, detail views) and 6 to 8 KB of CSS. Net about +14 KB. Fits the current budget with
little room.

**Changes to the contract or plan.** New renderer name (`assembly`), a Shared Contract change. It
draws the window and the actors in one scene, so the two-renderer layout (`sequence` beside
`window`) becomes one renderer for this lesson type.

**Risk.** Line art in axonometric is the nearest of the three to the reference sites' blueprint
style; the vellum, hatching and coloured washes must carry the difference. The devices are
housings, not objects with character, so it is the least "playful" of the three.

## Constraints in tension, and what each direction does

| Constraint | A Machine Room | B Strip Board | C Exploded Drawing |
|---|---|---|---|
| Design 8.7 "does not imitate the isometric blueprint look" | Needs the owner to replace 8.7 with "isometric scenes allowed, own artwork". Uses lit solids, not blueprint line art. | Within 8.7 as written: perspective board, no isometric devices. | Needs 8.7 relaxed for axonometric drawing; vellum and washes, not blueprint. |
| No framework, no runtime library | Plain SVG and Web Animations. No library. | Plain HTML, CSS 3D transforms, Web Animations. No library. | Plain SVG and Web Animations. No library. |
| Size budget (shell 176,460 of 200,000) | +20 KB, about 196 KB. Fits now; the next renderer does not. Recommend splitting renderers into a lazily loaded file or raising the shell budget. | +12 KB, about 189 KB. Fits. | +14 KB, about 191 KB. Fits, tight. |
| Renderer names in the Shared Contract | adds `room` | adds `board` | adds `assembly` |

The component survey found a cheaper first step for all three: the build does not minify, and
stripping comments and indentation frees about 31 KB, with about 1.5 KB more from writing the
dark tokens once with `light-dark()`. That alone covers any of the three directions plus the
survey's component upgrades (about +28 KB net). For the longer run, the cleanest answer is a plan
change: load renderers as their own
file the first time a lesson opens (the artifact may load its own files by relative path), with
their own budget, so the shell's 200,000 stays for the shell. That is the owner's decision
(design 10.2).
