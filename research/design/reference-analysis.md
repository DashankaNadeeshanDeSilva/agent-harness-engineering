# Reference analysis: Protocol Explorer and Designed to Scale

First-hand analysis, 2026-12-14, by two research agents in a real browser (Chrome, with DevTools
emulation for widths, colour scheme and reduced motion), plus reading each site's shipped
JavaScript and CSS. Claims are marked [B] observed in the browser or [S] read in source. It
replaces nothing in `research/recon/`; it corrects and deepens those notes. Screenshots were taken
for reference only and are not in the repository. Nothing here is to be copied: no artwork, SVG,
text or layout. Patterns only.

## What this means for the redesign (coordinator's synthesis)

1. **The "3D" is cheap, and both sites build it the same way.** Boxes are computed in JS: three
   polygons per solid (top, left, right), each a shade of one colour lit from the upper left, an
   outline stroke, an offset shadow, back-to-front order, upright flat labels. Protocol Explorer
   uses true 30 degree isometric; Designed to Scale uses 2:1 dimetric and puts raster pictures of
   devices on top of vector blocks. A plain-SVG `iso.js` of a few kilobytes reproduces the
   technique; no library is needed. Our own world must differ in material (see `directions.md`).
2. **The camera is the feeling the owner liked.** Protocol Explorer animates the SVG viewBox to
   fit the devices a step names, plus padding, with a minimum frame width, 1100 ms ease-in-out
   (880 ms for jumps), and new devices drop in from 45 percent of the move, 200 ms apart. Designed
   to Scale pans only when content drifts out of frame. Our camera can be derived from the actors
   each step's events touch, with no new data.
3. **Motion is long and passive at 1x.** Protocol Explorer's steps run 4 to 14 seconds (messages
   at a constant 0.21 units/ms with 140 ms pauses at each hop). Designed to Scale's step transition
   is phased: exit 330 ms, move 700 ms, enter 570 ms with a 95 ms stagger, links drawn over 480 ms,
   then traffic. For engineers, a step should finish in about 1 to 2 seconds at 1x, and Play
   should be the slow, narrated mode.
4. **Both already use our rule: state first, motion second.** Protocol Explorer applies all
   earlier events at once on a jump, then animates from the old picture. Neither leaves the stage
   between states on rapid input; both settle within about 2 seconds.
5. **Neither honours reduced motion on the stage**, neither announces changes to screen readers,
   both carry some state by colour alone, and neither lets you click anything on the stage
   (Designed to Scale) or opens to a decode only from the table (Protocol Explorer). These are
   the places this course can be clearly better, and the redesign keeps our existing ledger,
   inspector, live caption and reduced-motion path.
6. **Narrow screens:** both stack into one column; Designed to Scale adds a sticky Back/Next bar
   and a sideways-scrolling metric row; Protocol Explorer enlarges labels up to 1.8x with a halo.
   Both patterns are worth taking.

---

# Part 1: Protocol Explorer

### 0. Evidence basis

**[B] observed in a browser.** All operation was done in a dedicated Chrome DevTools page at 1440 x 834 CSS px
(DPR 1), with fresh localStorage, plus emulated 400 x 860 (DPR 2, touch) and 768 x 1024 viewports,
`prefers-reduced-motion: reduce`, and light and dark colour schemes. Instrumentation was injected
into the live page: a wrapper around `Element.prototype.animate` (logs every WAAPI call with keyframes and
timing), MutationObservers on the stage SVG's `viewBox`, packet layer, table body and step panel, and a 50 ms
poller (and in two runs a per-frame `requestAnimationFrame` sampler) that recorded the step title, visible nodes,
active lanes, packets in flight, callout notes, table rows and camera `viewBox` with timestamps.

Lessons operated end to end: **HTTP** (5 steps, 1x, twice), **TCP** (6 steps, 1x, twice), **WireGuard**
(6 steps, 1x), **DNS** (5 steps, 2x). I also tried step-dot jumps, rapid repeated jumps, pause mid-packet, the single-event
step, the sequence view, the packet inspector, the speed keys, 400 px and 768 px layouts, reduced motion and the light theme.

A Claude-in-Chrome tab was also opened. Because it sat in a background tab of a shared window, the page's
`requestAnimationFrame` clock was frozen there, so nothing moved. It was used for one Step click and a DOM read,
then closed. That fact is itself a finding: the engine's clock only advances while frames are painted (§6).

**[S] read from the shipped source.** There is one bundle, `assets/index-*.js` (504,716 bytes). I read its minified
source for the engine: tween primitive, easing functions, camera fit, packet travel, event queue, timing constants
and lesson data shapes. Numbers marked [S] are constants from that source; numbers marked [B] were measured.

Unexplained once: during the first unattended TCP run the lesson jumped back from step 3 to step 2
(as if the "2" key had been pressed) and replayed about 11.6 s. A second identical run did not do this. I treat it as
a tooling artefact and not a site behaviour.

Corrections to the earlier recon:
- At rest the packet table is **pre-filled with the whole capture** as a preview, not empty. It clears to
  "no packets yet" only when Play starts, then rows return one by one [B].
- "About 9 s per step" is an average. At 1x, HTTP steps took 7.4, 10.4, 13.7, 8.1 and 3.7 s [B]. Step length is
  the sum of its events (§3), not a fixed tick.
- Motion is not limited to WAAPI and CSS. **All stage motion (camera, packets, node entrances, lanes) is a single
  custom `requestAnimationFrame` tween**, not `.animate()` [B, S]. WAAPI is used only for panel and table UI.
- `prefers-reduced-motion` is only *partly* respected: CSS and WAAPI UI motion is cut to 0.001 ms, but the stage's
  rAF motion (camera pans, travelling packets) runs at full length [B] (§8).

### 1. Per-lesson walk-throughs

Each lesson runs as one queue of events (a focus or camera move, a packet, a note, and so on). Play runs the queue.
The sidebar step list, the step panel ("Step n of N" with a short explanation and 3 facts), the packet card and the
table all follow the queue. Timings below are at 1x unless stated.

### HTTP (5 steps, 43.2 s from Play to the outro) [B]
1. *Client request* (7.4 s). The camera tweens in on the laptop alone and the other devices leave. A URL bar
   pops up above the laptop and "types" the address with a blinking caret. The router then drops in and the camera
   frames laptop and router. Teaches: it starts with something you do, on your own machine.
2. *DNS resolution* (10.4 s). The camera widens to take in the internet cloud and resolver, which drop in.
   A blue query packet goes laptop → router → cloud → resolver, then a reply comes back on the opposite-direction
   lanes. A still image cannot show that the reply must arrive *before* anything else can happen.
3. *TCP connection* (13.7 s). The web server appears and the camera widens again. Three green packets (SYN, SYN-ACK, ACK)
   go back and forth, each about 3.0 s. Their rhythm teaches "a round trip before any data".
4. *HTTP exchange* (8.1 s). An amber request with a payload card goes out and a violet response comes back.
5. *Page rendering* (3.7 s). The camera returns to the laptop. Lines of a page draw one by one on the laptop
   screen and the URL bar gets a drawn check mark. The outro panel then gives summary facts.

Camera rest frames (viewBox x y w h, SVG units): overview `59 31 851 560`, then laptop `-41 284 470 310`,
then laptop + router `59 242 485 319`, then all five devices `59 80 775 510`, then laptop (outro).

### TCP (6 steps; about 58.6 s at 1x once the accidental replay is removed) [B]
1. *Open connection* (16.3 s): the shared intro (laptop alone, URL bar shown for about 1.9 s) and one camera move out to
   four devices, then a three-packet handshake.
2. *Send data* (8.0 s): a numbered data packet and its ACK.
3. *Two segments back* (7.4 s): a **stream** event. Two DATA packets leave the server about 0.8 s apart. The first
   is lost part-way: it stops at 55 % of the lossy lane, falls and fades, a cross marks the spot, and an amber callout
   pinned to the laptop says the segment was lost. The callout stays up for 2.1 s.
4. *A gap is noticed* (4.4 s): a duplicate ACK.
5. *Resend the gap* (8.1 s): a resend packet and an ACK.
6. *Close connection* (14.3 s): four packets (FIN, ACK, FIN, ACK).
There is only one camera move in the whole lesson. TCP is about rhythm and order, not about where things are.

### WireGuard (6 steps, 38.3 s) [B]
1. *Set up once*: the shared intro, then the VPN server is revealed. A callout over the laptop gives its tunnel address.
2. *Handshake*: two packets, an initiation and a response, laptop ↔ VPN server.
3. *Into the tunnel*: one data packet whose tag carries a lock glyph to show it is encrypted.
4. *Out to the web*: the step opens with a camera move (`full` frame) that brings in a site server that has been
   **relabelled** for this lesson. TCP packets then travel only between the VPN server and the site (green, "beyond the VPN"),
   on lanes that never touch the laptop. The picture alone shows that the site sees the VPN's address and not yours.
5. *The way back*: one sealed packet back to the laptop.
6. *Keeping it open*: a camera move to the laptop-to-VPN frame and a slate keepalive packet.
Teaching device: the colour legend changes per lesson (teal for encrypted, green for clear TCP, slate for keepalive), so
colour encodes "sealed or not" here, not protocol type.

### DNS (5 steps, 26.5 s at 2x, so about 53 s at 1x) [B]
A **growing world**: each step adds one server (root, then TLD, then authoritative) with a drop-in, and the camera
zooms out by one notch to fit it. Rest widths go 470 → 775 → 976 → 1051 units. The resolver's query and referral
pairs repeat with the same shape each time, so by the third pair the learner predicts the pattern. Two callouts frame
the story: one when the resolver has no cached answer, and one at the end when the answer is cached with its time to live.

### 2. Pattern catalogue

Each entry gives what moves, what it teaches, how the learner controls it, its timing, and how it is built.

### P1. Travelling message token
- **Moves:** a token made of a halo disc (r 13, 18 % opacity), a solid core dot (r 6, with a stroke in the panel colour so it
  reads as cut out) and a **tag** above it. The tag has a coloured header bar with an uppercase label and, optionally, a white
  body with 1–3 payload lines. Behind the token run 3 **trail dots** (r 3.6, 2.6 and 1.6; opacity .45, .33 and .21) at
  10, 20 and 30 units back along the lane: a comet tail that shows direction even in a still frame [S, B].
- **Teaches:** who sends what to whom, in what order, and what is inside. A still diagram shows the topology but not
  causality ("the reply only exists after the query arrives").
- **Control:** Play/Pause (Space), single event (S), step jumps (←/→, 1–9, sidebar), speed 0.5/1/1.5/2x ([ and ]).
- **Timing [S, B]:** spawns with a 220 ms pop (overshoot ease, scale 0.94 → 1.02 → 1.0). Travels at a constant
  **0.21 SVG units/ms** (210 units/s) at 1x with linear easing: measured steps of 19.3 units per 100 ms. Each lane takes
  length ÷ speed. At an intermediate device it pauses **140 ms**, the device does a 5-unit sine "bob" over 340 ms, and the
  token resumes from the next lane's start; the device body hides the jump. On arrival a ring expands (r 14 → 60,
  opacity .6 → 0, 700 ms) and the token shrinks to about 0.53 over 180 ms and is removed. A 3-hop trip took 3.03–3.15 s.
  "Quick" packets move 2.4x faster with a 40 ms dwell.
- **Build:** `<g class="packet" transform="translate(x y) scale(s)">`, written once per frame. The tag size comes from a
  character-count estimate (7.6 units per label character, 6.2 per payload character), and the drawn text length is
  then checked. Tokens live in a packet layer drawn after all devices, so they are never hidden by a device.

### P2. Directed parallel lanes that light up
- **Moves:** each link is drawn as **two straight one-way lanes**, about 27 units apart (A→B and B→A), dashed (6/5) with
  arrowheads. A lane in use turns the packet's colour, thickens from 2 to 2.4, gets a coloured arrowhead marker and
  "marches" (dash offset −11 per 0.55 s, linear, infinite). Lanes draw in from source to target as a growing path
  (520 ms ease-out cubic) when both end devices are visible, and retract in 300 ms [S, B].
- **Teaches:** direction and duplex: requests and replies use different paths. Before a packet moves you already see
  the whole route it will take (every lane on the path lights at spawn).
- **Build:** reference-counted "active" state per lane, so overlapping packets keep a lane lit. Lane endpoints stop at
  device edges, not centres.

### P3. Directed camera (the biggest "feel" contributor)
- **Moves:** the SVG `viewBox`. Each lesson names **frames**, and a frame is a list of device ids (for example
  laptop; laptop + router; the lookup chain; the path to the server; everything). The camera fits the union of
  those devices' bounding boxes plus **14 units** of padding into the stage, using `scale = min(stageW/boxW,
  availableH/boxH, stageW/470)`. Zoom is therefore capped: the frame is never narrower than **470 units**, so a lone
  laptop fills the stage without turning into a blur of oversized line art [S, B].
- It also **avoids its own chrome**: if a framed device would sit under the floating view switch in the stage's top
  left, the fit is redone with a top inset below that overlay [S].
- **Timing:** **1100 ms, ease-in-out cubic** (`t<.5 ? 4t³ : 1-(-2t+2)³/2`). This is confirmed by sampling every frame: progress was
  0.047 at 25 %, 0.376 at 45 %, 0.943 at 76 % [B, S]. A jump between distant states uses 880 ms (0.8x) [S]. A
  ResizeObserver refits instantly with no tween [S].
- **Triggers:** `focus` and `camera` events in the lesson script. A focus starts the camera move, and at **45 % of the
  move** (about 495 ms) the incoming devices begin to drop in, staggered by 200 ms, so they land while the frame settles [S, B].
- **Teaches:** scope. The beginner is never shown all 21 devices of the shared world. Each step shows only the actors that
  matter, and zooming out when a new actor joins says "the world just got bigger" (DNS).
- **Weak spot:** the outro frame at desktop size cut off half the router (seen in HTTP) [B].

### P4. Cast entrances and exits
- **Entrance:** the device's opacity goes 0 → 1, reaching 1 at about 42 % (`min(1, 2.4t)`), while it **drops 46 units from above**
  with an overshoot ease (`1 + 2.2(t−1)³ + 1.2(t−1)²`) over **650 ms**. Then a navy ring pulses once (700 ms) [S].
- **Exit:** it rises 30 units and fades with an ease-in cubic over **380 ms**. Several exits are staggered by 70 ms
  (52 ms gaps were measured) [S, B].
- **Lesson intro (shared by all lessons)** [B]: all devices leave except the laptop, the camera zooms to the laptop
  (1.1 s), a URL bar pops in and types, it leaves after about 1.9 s, then the router, cloud and server drop in at about 200 ms
  intervals as the camera pulls back. This gives every lesson the same opening grammar.

### P5. Bookends: typed input and rendered result
- A URL bar (rounded rect with a globe or padlock, the text, a caret blinking 0.9 s `steps(1)`) scales in from 0.8
  (450 ms, ease-out). A dashed leader line joins it to the laptop. When the page arrives a check mark draws itself
  (dash offset, 400 ms) and the laptop screen fills with page lines, drawn one after another at 240 ms each [S, B].
- **Teaches:** the journey starts with the learner's own action and ends with a visible payoff.

### P6. Arrival ring and device bob (receipt feedback)
- When a token reaches its target, a ring in its colour expands from the target device. When a token passes through
  a device, or a note attaches to one, the device bobs 5 units. These are small signals that tie an event to an actor [S].

### P7. Pinned callout notes
- A rounded label with a pointer and a coloured dot (navy, green or amber tone) pinned above or beside a device. It pops in with
  the overshoot ease over 320 ms, holds 1500 ms, then shrinks 30 % and fades over 200 ms. Total measured: 2.0–2.1 s [S, B].
- **Teaches:** a state change that is not a message ("not cached", "segment lost", "cached for an hour"). The note
  also appears in the sequence view at the same point in time.

### P8. Failure as a scripted beat
- A packet with `lost:true` travels to 55 % of the first lane that touches the internet cloud, then falls 26 units,
  shrinks to 0.6 and fades over 520 ms while a grey X pops in. The X stays 500 ms and fades over 250 ms. Its table row
  is greyed [S, B]. Teaches: where loss happens and what the protocol does next (the following steps show the recovery).

### P9. Stream of packets
- One event that sends several tokens on the same path with a stagger (about 0.8 s apart at 1x in the network view [B];
  160 ms in the sequence view [S]). The table gets one row per token. Used for TCP segments, media frames and similar.

### P10. Capture table in lockstep
- When a token spawns, its row fades up 10 px over 360 ms (ease-out expo `cubic-bezier(.16,1,.3,1)`) and becomes
  *current*: tinted, with a 3 px inset bar on the left. Earlier rows stay; later rows are hidden. Timestamps in the table
  come from per-link latencies declared in the lesson data and are computed, not hand-typed [S, B]. Clicking a row (or
  focusing it and pressing a key; rows have `tabindex=0`) opens the inspector (P13).

### P11. Step panel and packet card
- At a step change the panel text slides out 24 px left over 160 ms (ease-in) and in from 24 px right over 300 ms
  (ease-out expo). The "packet in flight" card opens by animating height (0 → about 90 px, 420 ms) and changes its
  contents about 160 ms after each token spawns. That card lag can be seen in screenshots [B].

### P12. Twin view: sequence diagram of the same queue
- Press V. Actors become columns, with only the endpoints (no router or cloud). Each message is a sloped arrow whose
  vertical drop comes from the timestamps. Arrows draw by dash offset over 620 ms (ease-out expo), the arrowhead fades in at 434 ms
  and the label at 186 ms. Steps get divider rows and notes become boxed labels [B, S]. Sequence-mode gaps are shorter:
  260 ms between events, 650 ms between steps and 80 ms between quick events [S]. Teaches timing and order without geography.

### P13. Packet inspector
- It replaces the stage and **pauses playback** (the token stops where it is; closing does not resume) [B]. It shows a
  proportional layer bar, a field-by-field decode with a one-line plain note, and a hex/ASCII dump in which hovering a field
  highlights its bytes. Prev and next arrows move through packets. Teaches that each cartoon token is real, countable bytes.

### P14. Relabelling the cast
- A `label` event renames a device for the lesson (for example a generic server becomes the site's name). The new
  text fades in over 260 ms [S, B]. One set of world art serves every lesson.

### P15. Transport and keyboard
- Space plays or pauses. ← and → jump a whole step (mirrored for right-to-left languages). S plays exactly one event. 1–9 jump to a step.
  [ and ] change speed (0.5, 1, 1.5, 2x). Esc resets. V switches the view. N and P change lesson. / opens search, ? opens
  shortcuts. Handlers sit on `window` keydown, skip auto-repeat and ignore typing in inputs [S, B].
- "Previous" goes to the start of the previous step, not the start of the current one. On a finished lesson it goes to
  the last step [S].
- Speed is a **global clock multiplier**: every rAF tween adds `elapsed × speed`, and the few WAAPI animations the stage
  owns get `playbackRate = speed`. Pause freezes that clock without cancelling anything, so a paused packet holds its exact
  position (confirmed: identical transform 1 s apart) [S, B]. Exception: the CSS "marching" dashes on active lanes keep
  moving while paused [B].

### 3. Timing model (all at 1x)

| Item | Value | Basis |
|---|---|---|
| Gap between two events in the same step | 450 ms (about 620–650 ms measured from arrival-removal to next spawn) | S, B |
| Gap before the first event of a new step | 1100 ms (about 1.25–1.3 s measured) | S, B |
| Gap between consecutive "quick" events | 120 ms | S |
| Camera move | 1100 ms ease-in-out cubic; 880 ms on jumps | S, B |
| Token speed | 0.21 units/ms, linear; dwell 140 ms per intermediate device | S, B |
| Token spawn and arrival | 220 ms overshoot pop; 700 ms ring; 180 ms shrink | S, B |
| Device enter / exit | 650 ms drop of 46 units with overshoot / 380 ms rise of 30 units with ease-in | S |
| Lane draw / retract | 520 ms ease-out cubic / 300 ms ease-in cubic | S |
| Callout | 320 ms in, 1500 ms hold, 200 ms out | S, B |
| Loss | 520 ms fall, X held 500 ms, 250 ms fade | S |
| UI text swap | 120–160 ms out (ease-in `cubic-bezier(.5,0,.75,0)`), 240–300 ms in (ease-out expo `cubic-bezier(.16,1,.3,1)`) | B |
| Table row in | 360 ms, 10 px rise, ease-out expo | B |
| Desktop panel relayout | 460 ms `cubic-bezier(.4,0,.2,1)` on grid tracks | S |
| Whole lessons | HTTP 43.2 s; WireGuard 38.3 s; TCP about 58.6 s; DNS about 53 s | B |

A step's length is therefore *derived*, not set: the sum of its event durations plus gaps. Three-hop packets dominate (about
3 s each).

### 4. How the 3D (isometric) look is built [B, S]

Everything is a single inline `<svg>` (about 930–940 elements for the world), with no canvas, WebGL or 3D CSS.

1. **True isometric projection at 30 degrees.** The background grid is an SVG `<pattern>` 62.354 x 36 units containing the two
   diagonals of the tile. 36 ÷ 62.354 = tan 30°, so the grid lines run at ±30° (2:√3 tiles, not the 2:1 "pixel-art" ratio).
   A radial gradient in the panel colour (opacity 0 at the centre, 0.4 at 60 %, 1 at the edge) is laid over the grid, so
   the floor fades out towards the stage edges (a vignette).
2. **Devices are computed boxes, not drawn illustrations.** Corner coordinates such as `446.93` (= 440 + 8 cos 30°)
   show that a small JS projector turns box dimensions (width, depth, height) into screen points:
   screen x = origin x + (u − v)·cos 30°, screen y = origin y + (u + v)·sin 30° − z. A device is a stack of such boxes. A router is
   one slab with an antenna. A server rack is a chassis plus three stacked unit slabs drawn bottom-up. A laptop is a
   tilted lid on a base. Fine details (LEDs, vents, drive bays, ports) are small parallelograms and polylines projected onto
   the box faces, so they inherit the perspective.
3. **Three-tone face shading.** Each box is three polygons: top, left and right. Each face is filled with its own diagonal linear
   gradient (`x1=0 y1=0 x2=1 y2=1`). In light mode the top is lightest (#f8fbff → #e6eefc), the left is mid and the right is darkest
   (#e0eafc → #c7d7f6), which reads as light from the upper left. All faces share one ink stroke (#1b3fae light, #6585e7 dark)
   of 1.7–2.2 units with `stroke-linejoin: round`. The thick, even outline gives the "technical illustration" look. In dark mode
   the tokens are remapped so the faces are deep navy and the order flips (the right face is lightest), a rim-light effect.
4. **Contact shadows.** Each device has an "iso-shadow" polygon: its footprint shifted down and to the right along the iso
   axes, filled with a linear gradient from 30 % to 0 % of a shadow colour, so the shadow fades away from the object.
   The cloud uses a radial-gradient ellipse instead.
5. **The cloud** is 10 overlapping circles with a heavy outline (4.6 units), then the same circles clipped and offset
   (+3, −4) in a lighter fill on top. This gives a soft highlight crescent without any path work. A globe icon sits in front.
6. **Depth sorting is static.** The world layout is fixed (21 devices at hand-placed coordinates, roughly x 214–1186, y 180–571)
   and spaced so devices never overlap. DOM order is: grid, lanes, pulse rings, devices, packets, notes. Packets and
   notes are always on top, so they are never hidden. There is no per-frame z-sort.
7. **Labels stay flat.** Device names and IPs are plain upright text (15–15.5 px equivalent, heavy weight) anchored to a
   corner of each device. They are not projected, which keeps them readable. On narrow screens labels and tags are
   counter-scaled: `g = min(1.8, 700/stageWidthPx)`, labels scale by up to 1.8x and tags by `1 + 0.6(g − 1)`, and a halo
   in the panel colour (`paint-order: stroke`, 6 px) is added so text stays legible over lines.
8. **Theming by token remap.** Every colour is a custom property named after its light-mode hex value (for example `--k-fill-f8fbff`),
   and `[data-theme=dark]` redefines the whole set. The art never branches on theme.

The look is about 80 % of the 3D "feel". The rest comes from motion along the iso axes: lanes and tokens run at ±30°, and
devices drop in vertically.

### 5. Sync model: how text, stage, table and inspector stay together [S, B]

- **One flat event queue per lesson.** It is built from an opening focus plus every step's events, each tagged with its step index.
  A cursor `r` (next event) and `i` (running event) define everything. A pure `state()` function derives: which step is
  active, each step's status (todo, active, done), each packet's status (past, current, future), current device labels and note
  states. Every change schedules **one** render via `queueMicrotask`, so all panels update together from the same
  snapshot. The sidebar ticks, step panel, packet card, table rows and sequence view all read from it.
- **Running an event** = `await stage.run(event, cancelToken)`, then wait for the gap (450, 1100 or 120 ms), then the next
  event while playing. Every tween checks a shared cancel token each frame.
- **Jumping** (step dot, ←/→, 1–9, palette) = cancel everything, set the cursor to the first event of the target step,
  then (a) **instantly apply** all earlier events to the stage with no motion (state first) and (b) **morph** from the
  pre-jump snapshot: the camera tweens from the old view (880 ms), devices that left exit with a 60 ms stagger, new ones
  drop in after 250 ms plus 110 ms each, lanes draw after the devices, then play resumes. Backwards jumps use the same path,
  so there is no special undo logic.
- **Rapid repeated jumps** (4 step clicks at 150 ms intervals, observed): each click cancels the previous rebuild. The panel
  showed each intermediate title briefly, no stray tokens were left, and the stage settled on the last-clicked step's
  frame within about 1.8 s [B].
- **Sequence mode** uses the same queue with shorter gaps. Switching views mid-event finishes the event instantly in the
  new view.
- **The inspector** pauses the queue. Closing it leaves the lesson paused.
- **Accessibility hook:** the step panel body is `aria-live="polite"`, so step text (and the packet card inside it) is announced.

### 6. Performance feel [B]

- Desktop HTTP playback: 464 frames in 8 s (about 58 fps), median frame 16.7 ms, p95 17.6 ms, 5 frames over 33 ms, 2 long tasks
  (around jumps). It felt smooth, with no visible jank.
- Per frame, the stage writes only a few attributes (one `viewBox`, one token transform, 3 trail dots, maybe a lane `d`). Up to
  27 WAAPI or CSS animations ran at once, mostly CSS (marching lanes, sidebar step-number pulses).
- About 4,400 DOM elements in the page, 940 in the stage SVG. Hidden devices stay in the DOM at opacity 0.
- The clock only advances in painted frames. In a background tab everything simply stops and resumes later, so a learner
  never "misses" a step.

### 7. Narrow screens, theme

**400 x 860 (phone layout)** [B]: one stacked column: top bar with menu, logo, language and theme; search; stage (374 x 382
CSS px); step panel; packet table. Transport controls are in a **fixed bottom bar** (speed, previous, a large
Play/Pause, Step, reset, 63 px tall). The sidebar moves behind a menu button. The camera still frames correctly, because the
fit uses the stage's real aspect. The square stage makes the frames taller (viewBox about 868 x 887), so the devices are small and
the counter-scaled labels (1.8x) and tags (about 1.48x) carry legibility. The packet table keeps an 820 px minimum width and
scrolls sideways. The stage and the step text cannot both be fully seen without scrolling.

**768 x 1024 ("narrow")** [B]: same stack. The stage is 734 x 558 and comfortable, the step panel sits below and the table
is off-screen. Controls are still a fixed bottom bar.

Layout tiers from source: wide ≥1440, medium ≥1100, tablet ≥900, narrow ≥640, phone below 640 [S].

**Theme** [B]: it follows `prefers-color-scheme` until the learner picks one, and the choice is then saved. Dark is navy (#0b1020) with light-blue
line art. Light is near-white with cobalt ink, where the face shading and drop shadows are clearer. The theme switch uses a
View Transition circular reveal from the button, skipped under reduced motion [S].

### 8. Reduced motion [B, S]

With `prefers-reduced-motion: reduce`, CSS sets every animation and transition to 0.001 ms, and UI text swaps and the theme
reveal are skipped. **But the stage is unchanged**: camera tweens still ran about 1 s and tokens still travelled about 3.1 s
per trip [B]. The rAF tween primitive never checks the preference. For our course this is a gap to avoid. Under reduced
motion, the stage should cut to each final state (camera jump-cut, token shown at its destination, row appears) and keep
the pacing gaps, so the learner still gets the order.

### 9. Weaknesses for a beginner, and accessibility gaps

Beginner experience:
- **Long, passive steps.** 3-hop packets take about 3 s each, so a 4-packet step is 13–14 s of watching with no question or
  checkpoint. Speed helps, but nothing asks the learner to predict the next packet.
- **No "what if".** Loss is scripted and cannot be triggered by the learner.
- **Dense monospace panels.** Step text is 11–12 px monospace at desktop size, and three panels change at once (stage, card,
  table), which splits attention. A beginner does not know which to watch.
- **Repetition without variation.** Every lesson opens with the same roughly 3 s intro (laptop zoom, URL bar). That is good
  grammar but slow on the tenth lesson, and it cannot be skipped except by jumping.
- **Framing slips.** The final frame clipped a device at desktop size, and the packet card lags the token by about 160 ms.
- **No deep links.** The URL stays `/`. Progress lives only in localStorage.

Accessibility:
- The stage SVG has `aria-label="Network diagram"` but no `role="img"`. All 21 device labels, including hidden
  (opacity 0) ones, are exposed to the accessibility tree, so a screen reader hears devices that are not in the lesson.
- There is no text alternative for each event other than the aria-live step panel, and it re-announces whenever the packet
  card changes, which can be chatty.
- Single-key global shortcuts (s, v, d, l, f, t, n, p, digits) with no way to turn them off (WCAG 2.1.4).
- Focus rings exist on step buttons, rows and protocol rows. Table rows are focusable. The sidebar step buttons do not use
  `aria-current`.
- Reduced motion is not honoured on the stage (§8). Lane dashes keep moving while paused.

### 10. Designed to Scale: narrow and reduced-motion check only

Lesson checked: "The Web Request Lifecycle" (steps 1–3), DevTools emulation 400 x 860, DPR 2, touch [B].
- **Layout at 400 px:** a single column. Lesson header, then a stage card about 356 px wide: a row of metric chips at the top
  scrolls sideways (474 px of content in 336 px, so the 4th chip is cut off), the isometric stage, a legend, and restart, pause and
  fullscreen buttons inside the card. Below are a row of 10 numbered step dots with the current step name, then the step text card
  ("Step n / 10" with a category badge). A **sticky bottom bar** holds Back and "Next: <next step name>". No page-level
  horizontal scroll (document width 400 px). The step text starts below the fold, under the stage.
- **Reduced motion:** **not honoured for the stage.** With `reduce` emulated, SVG attributes kept changing every 100 ms for
  about 3 s after "Next" (tokens moving along paths, JS-driven), and CSS animations still ran at full length (`chip-flash`
  1500 ms, `spot` 1500 ms, `fx-pop` 450 ms, a width transition of 700 ms). Behaviour was identical with reduced motion off. Its stylesheet has
  reduced-motion rules only for minor items (a speaking icon, an upgrade celebration and a busy indicator).

### 11. Patterns worth borrowing for an agent-harness "Watch it run" stage

Mapping key: **user** (laptop), **harness** (the hub everything passes through, like the router), **model** (the far
server across a boundary, with latency), **tools** (a cluster that is revealed when first used, like the DNS servers),
**context window** (a stacked device whose slabs fill up), **messages** (travelling tokens with tags).

1. **Isometric box projector + three-tone faces + contact shadow** (§4). A tiny plain-JS `iso(u,v,z)` and a `box()`
   helper, with three gradient-filled polygons, one round-joined ink stroke and a fading footprint shadow. Every actor is
   built from boxes: user = laptop, harness = a wide low hub with ports for "tools in / model out", model = a tall
   server tower, tools = small blocks (file, shell, search), context window = a **stack of slabs**, one per message, coloured by role,
   that grows taller as the conversation grows and visibly shrinks on compaction. All colours come from custom
   properties so dark and light need no separate art.
2. **Travelling message token with a tag** (P1). Header = role or kind (USER, ASSISTANT, TOOL CALL, TOOL RESULT), body =
   1–2 payload lines (tool name + arguments, or a token estimate labelled "≈ tokens, estimate"). The comet trail makes direction
   clear in the snapshot state too. Constant speed in world units makes the far model visibly "farther" (latency
   felt without numbers).
3. **Two one-way lanes per link that light up** (P2). user ⇄ harness, harness ⇄ model, harness ⇄ each tool. The lit
   route shows in advance that every tool call goes model → harness → tool → harness → model, never model → tool
   directly. That is the key misconception to fix.
4. **Directed camera over named frames** (P3). Frames such as `user`, `user-harness`, `harness-model`, `harness-tools`,
   `context`, `all`. Fit the bounding box plus padding, cap the zoom, 1100 ms ease-in-out cubic, refit on resize. Zoom into the
   context-window stack when it fills; pull out to `all` for the agent loop.
5. **Progressive cast** (P4). Start with the user alone. The harness drops in, then the model, and tools appear the first time
   one is called. The DNS-style "growing world" fits the agent loop well: each new tool widens the frame by one notch.
6. **Bookends** (P5). The user types a prompt into a bubble that "types" (caret), and the run ends with the final answer
   rendering on the user's screen. This anchors the abstract loop in a familiar action.
7. **Arrival ring + device bob** (P6). Ring on the harness when a tool result returns, and bob the context stack each time
   a slab is appended.
8. **Pinned callouts** (P7). Callouts for state that is not a message: "context ≈ 78 % full (estimate)", "max turns
   reached", "approval required". Pinned to the harness or the context stack.
9. **Scripted failure beat** (P8). A tool call that times out or errors: the token falls part-way with an X, then the
   next step shows the harness's retry or the error flowing back to the model as a tool result.
10. **Stream** (P9). Streaming output as a stream of small tokens model → harness → user, staggered.
11. **Trace table in lockstep** (P10). Our harness trace events become the rows (time, from, to, kind, summary, size as
    estimated tokens), with timestamps computed by the harness and not typed into the lesson. The current row is highlighted and
    future rows are hidden. At rest, show the whole trace as a preview.
12. **Twin sequence view** (P12). Columns for user, harness, model and tools. The same queue drives both views.
13. **Message inspector** (P13). Click a row to see the message JSON, with a proportional bar (system prompt / tool
    definitions / history / new message, estimated tokens) instead of the Ethernet/IP/TCP layer bar. It pauses playback.
14. **The engine shape** (§5): one flat event queue per lesson, a derived-state function, one microtask-batched render,
    cancel tokens, a global clock with a speed multiplier and pause, and **jump = apply earlier events instantly, then morph**.
    This already matches our "state first, motion second" rule. Improve on it: under reduced motion, skip the stage tweens
    (PE does not); stop the marching-lane CSS animation on pause; give the SVG `role="img"`, keep hidden actors out of the
    accessibility tree (`aria-hidden` or `display:none`), and add a one-line text announcement per event. Make every step
    routable (`#<slug>-s<n>`), which PE cannot do.
15. **Pacing.** Keep PE's gap constants (450 ms within a step, 1100 ms between steps) but shorten short-hop travel: our
    links are fewer and shorter. Aim for about 0.8–1.5 s per message trip at 1x and add a "predict the next message" pause point
    to answer PE's main beginner weakness.

Not worth borrowing: the dense four-panel dashboard at beginner level, 11–12 px monospace body text, the unskippable
shared intro, and the 500 KB single bundle (our size budgets rule it out; the stage technique itself is small).

---

# Part 2: Designed to Scale

### 0. Evidence basis

- **[B] observed in the browser.** Claude in Chrome, one new tab, viewport 3440 × 1318 CSS px, light theme, then dark, then light again. I walked every step of all three lessons (10 + 10 + 9). At each step I sampled the DOM every 40–200 ms: the SVG `viewBox`, entity opacity and transforms, the packet layer, the HUD chips and the guide panel. I timed animations with `document.getAnimations()` and its effect timing. I also used the stage controls for real: double-click, drag, `0`, `Space`, `R`, the timeline dots, and the theme toggle.
- **[S] read from the shipped source.** The one classroom module (`/assets/classroom-*.js`, 200 KB unminified size) and its stylesheet (`/assets/classroom-*.css`, 57 KB), fetched inside the page and searched with regexes. I read constants and control flow. Copying is not the purpose, and no art paths are reproduced here.
- **Corrections to the earlier recon** (`research/recon/designed-to-scale.md`):
  1. The camera is not framed once per lesson. It pans when the content drifts; the zoom stays the same. Lesson 1 pans at step 5 and lesson 2 at step 6. [B][S]
  2. The device, server, globe and database glyphs are raster WebP images (about 48 × 48 units) placed on vector blocks; avatars are 20 × 23 units. Only the blocks, slabs, cylinders, links, pills and packets are vector. [B]
  3. The free lessons do not respect `prefers-reduced-motion`. The only reduced-motion checks are the theme reveal and the read-aloud button's icon. [S] (The other agent checks this in practice.)
  4. Lesson 3 has 9 steps. A deep link past the last step, such as `/10`, clamps to step 9 and leaves the URL as it is. [B]
  5. Packet density does not grow in proportion to the rate it stands for (§3, P3). [B]

### 1. Lesson walk-throughs (paraphrased)

The anatomy is the same in every lesson. A stage in the centre has metric chips at the top left, tools at the top right (Fit, Replay step, Pause/Play, Full screen) and a packet legend at the bottom left that lists only the kinds in the current lesson. A timeline of numbered, named step dots runs beneath it. The guide panel on the right holds the step number and a coloured chapter tag, a title, two short paragraphs, at most one callout, a "What changed" list, Back/Next and a key hint. Under the guide is a "You'll learn" checklist.

### Lesson 1: Web request lifecycle (10 steps)
| # | Chapter | What the stage does | HUD |
|---|---|---|---|
| 1 | Problem | A single laptop on a cream slab, a URL pill above it, a "you" pill below. No traffic. | 5 chips, all "—" |
| 2 | Technique | A DNS block (amber) drops in. A two-headed link draws. One query packet goes out about every 1.2 s, comes back, and a green ring pops at the sender. A pill shows the answer. | DNS 24 ms, Total 24 ms flash |
| 3 | Technique | A web server block (blue) enters. The DNS link turns dashed grey with a "cached · 5 min" tag. Ping-type packets (white with a green ring) bounce twice to show the handshake. | Connect 60 ms |
| 4 | Technique | A request packet goes out with a label pill on the link. A CPU gauge pill (30 %) appears over the server. | Request + server 40 ms |
| 5 | Technique | A database cylinder enters and the camera pans about 260 units right. Packets now take a 2-hop route: they hide for 0.16 s at the server, carry on to the DB and come back green. | +15 ms |
| 6 | Solution | Labels swap to show the page is ready and the HTML size. | Download 20, Total 159 |
| 7 | Technique | Many concurrent requests (up to 13 on screen, about 5 spawned per second) show multiplexing. | Download 140, Total 279 |
| 8 | Problem (a "Case:" step) | The DB turns into a warning: a red-tinted tag and a warm glow. Packets **park** at the DB for about 1.2 s with a pulsing outline before they return. | Request + server 440, Total 544 |
| 9 | Problem (a "Case:" step) | A location tag is added to each end, plus a per-round-trip tag. | Connect 400, Total 709 |
| 10 | Recap | Pills become a breakdown of where the time went. A summary card docks on the stage, and the "Coming up" callout names the next lesson. | Back to the baseline values |

### Lesson 2: Latency and throughput (10 steps)
| # | Chapter | Stage | HUD |
|---|---|---|---|
| 1 | Setup | A crowd of avatars on a slab and one App Server. About 1 packet/s, each one there and back. | p50 120, p99 180, 50 req/s, 10 % |
| 2 | Problem | The crowd grows (avatar count tweens). Amber queue dots line up on the link at the server. A docked chart card (latency vs. utilisation) appears. | 7,000 users, 70 % |
| 3 | Problem | Queue of 6. The server block turns heat-tinted with a red-orange halo (glow filter, 56 % opacity) and a pulsing outline (1.3 s loop). Red × bursts show failures. Chip values turn red. The chart marker moves to 96 %. | p99 4.2 s, 96 % |
| 4 | Insight | Back to 70 %. Now and then a slow (amber, 0.32× speed) packet shows the tail. | p99 600 ms |
| 5 | Solution | The queue dots fade out one by one and the gauge counts down to 35 %. | p99 190, 35 % |
| 6 | Insight | The server moves away and the camera pans. Longer links make every dot visibly slower. | p50 195 |
| 7 | Insight | A pill shows the in-flight count (Little's Law). | — |
| 8 | Problem | Fan-out: six index blocks enter on a 95 ms stagger. Each request sends one packet down every route at once, and one block is tinted "slow this time". The card shows the worked probability. | p50 380, p99 900 |
| 9 | Trade-off | A DB is added. Big orange squares (heavy, 0.7× speed) stand for batched writes, next to small request dots. | 40,000 req/s |
| 10 | Recap | A takeaways list. | Baseline |

### Lesson 3: Capacity estimation (9 steps)
| # | Chapter | Stage | HUD |
|---|---|---|---|
| 1 | Problem | One server, a crowd, a "enough?" tag and a card. | 1 value given; 4 chips read **"?"** |
| 2 | Technique | Traffic rises and the gauge reads 80 %. | Avg req/s fills in |
| 3 | Insight | Gauge at 100 % and × fail bursts (4 in 3 s). | Peak fills in |
| 4 | Solution | A dashed floor zone appears with its label written in perspective on the floor. Ten server blocks drop in staggered, and traffic spreads across them. | Servers 10 |
| 5 | Technique | A storage zone with four DB cylinders. | Storage/year |
| 6 | Technique | A CDN block. "push"-type green packets run the cache fill, and the egress rate shows on a link pill. | — |
| 7 | Technique | A cache block with a size tag. | — |
| 8 | Insight | A reference table in the guide; the stage does not change. | — |
| 9 | Recap | Summary card ("the estimate") and a green-check takeaways list. The final Next button becomes the upsell. | All filled |

**Structure.** Each lesson follows one concrete scenario and one set of numbers all the way through, as a story: Problem → Technique → Solution → Insight/Trade-off → "Case:" what-ifs → Recap. Each step has two short paragraphs, roughly 25–45 words each.

### 2. Pattern catalogue

For each pattern: what moves; what it teaches that a still image cannot; how the learner controls it; its timing.

**P1. Diffed scene transition (exit → move → enter → draw → settle).** [S][B]
- *What moves:* each step is a full declarative scene, and the engine animates only the difference. Removed entities fade out and lift 22 units up. Moved entities slide. New entities drop in from above with a small overshoot, then the new links draw themselves.
- *Teaches:* which parts are new in this step, because only they move. The learner's eye lands on the delta.
- *Timing [S, matched by B]:* exit 330 ms with ease-in-out cubic. Move 700 ms with ease-in-out cubic; it starts at 55 % of the exit. Enter 570 ms with ease-out cubic on opacity and a "back" ease on the lift (1.35 overshoot); it starts at 75 % of the move, staggered 95 ms per entity in depth order. Lift heights are 120 units by default, 40 for devices and 26 for crowds. Each link draws over 480 ms as a stroke-dashoffset wipe; it starts 60 ms after both its endpoints have landed, plus 90 ms per extra link. Its arrowheads appear only when the line is more than 97 % drawn. A removed link fades over 300 ms. On the fan-out step, 6 blocks finished entering in about 1.5 s. [B]
- *Label swaps* cross-fade: the old text fades out over the first 42 % of the tween and the new text fades in from 55 % to 95 %, so the two never overlap. Docked cards resize between 24 % and 72 % of the tween while their content fades. [S]
- *Settle:* traffic for the new step starts only once all motion has finished. The flow accumulator is pre-seeded at 0.6, so the first packet arrives quickly. A green "spot" ring then scales from 0.75× to 1.4× and fades over 1.5 s under each entity that entered or changed. [S][B: spot animation started 1.04 s after the click]

**P2. Continuous traffic flows (steady state, not one-shot).** [S][B]
- *What moves:* packets spawn without stopping on each declared route. Spawning uses an accumulator: `acc += dt × rate`, and a packet spawns each time it passes 1. Packets move at 155 units/s, times a per-kind factor (heavy 0.7, ping 0.85, slow 0.32). Each frame's dt is capped at 50 ms, so a background tab never makes them jump. At each intermediate hop a packet hides for 0.16 s, which reads as "processing". A packet with `bounce` turns round at the end and changes class to `--back` (the fill goes from orange-peach to green), so a response is the same dot coming home. A packet with `hold` parks at the far node with its stroke pulsing (1.5 → 3.4 px, 0.8 s loop). Each link has a failure probability; a failed packet is replaced by a red × burst (scales 0.7 → 2.3 over 0.65 s). A completed round trip pops a small green ring (0.45 s). Routes can be weighted or round-robin, and a fan-out sends one packet down every route at once.
- *Teaches:* rate, concurrency, waiting and loss, which are about time and cannot be drawn in a single picture.
- *Control:* Space pauses, and the packets freeze exactly where they are. The other CSS loops keep running while paused. [B]

**P3. Density stands for rate, but compressed.** [B]
Spawns counted in 3 s windows on lesson 2: 50 req/s gave 3, 350 gave 10–11, 480 gave 15. The real rates grow 1 : 7 : 9.6; the shown spawns grow about 1 : 3.5 : 5. Most of the per-step contrast comes from the queue dots, the heat tint and the × bursts. **Lesson for us:** say in words, or in a small "1 dot ≈ N" key, that the rate is not literal.

**P4. A metrics HUD that counts.** [B]
- When a value changes, the chip counts to it over about 850 ms (ease-out). On the step 2 → 3 change, p99 ran 600 ms → 1.1 → 1.9 → … → 4.2 s. Counting starts the moment you click, not when the stage settles.
- Each chip has a level (`good`, `warn`, `bad`, or none). The level sets the value's colour and a coloured left bar, and it switches at once while the number is still counting.
- Changed chips play a 1.5 s "flash": they rise 2 px and a ring expands from 0 to 10 px.
- Lesson 3 begins with "?" chips and fills one in per step. This turns the HUD into a progress bar for the reasoning.

**P5. The "What changed" diff.** [B]
Each step lists 1–5 items marked `+` (added), `~` (changed) or `−` (removed), with before → after values. It is the written mirror of P1. The callout before it has a type: key idea (violet), good to know (green), watch out (red), or coming up.

**P6. State painted onto the nodes.** [B][S]
- A CPU gauge pill (an icon, a bar and a %) tweens with the move phase, so 35 → 70 % counts up over about 600 ms.
- Heat is shown by a tint change, a blurred red-orange halo beneath the block and a pulsing outline overlay.
- Tags on nodes show state: cached, scanning, slow this time.
- Queue length is the number of dots lined up on the link, and the count is tweened, so dots appear or leave one at a time.

**P7. A packet vocabulary.** [S]
Shape and colour encode the kind of packet: request (a peach circle that turns green coming back), ping/handshake (white with a green ring), slow (amber), heavy/batched (a large rounded square), write, msg, poison, push, kill, empty, mine. Every packet has a dark outline of 1.5 px.

**P8. Docked cards and a chart.** [B][S]
A card on the stage (a worked sum, a chart, or a summary) docks in whichever corner is free. The planner checks the corners in the order tr, br, tl, bl and skips any that overlaps content. Its content changes per step, and the chart's marker moves.

**P9. A sticky camera with hysteresis.** [S][B]
- The engine plans a camera for each step from the previous step's plan. It keeps the current frame unless the new content's centre has drifted more than 12–18 % of the frame, or the dock corner is blocked.
- Zoom never changes between steps; only the pan does, over 700 ms ease-in-out.
- HUD scale follows stage width (from 0.86 to 1.16 times a 780 px baseline).
- Double-click zooms 2× around the cursor. Drag pans. Touch supports pinch and two-finger pan.
- A Fit button appears only while zoomed; `0` returns to the step camera with an eased move.

**P10. Guide panel choreography.** [B][S]
- The old content becomes a "ghost" that fades out over 150 ms (ease-in).
- The new blocks slide in over 360 ms with `cubic-bezier(.2,.7,.2,1)`, staggered 30 ms apart: title at 130 ms, body at 160, callout at 190, changes at 220.
- The slide is 36 px and follows the direction of travel: from the right going forward, from the left going back.
- The chapter tag slides 14 px only when the chapter changes.

**P11. Replay (R).** [B]
Replay fades out the in-flight packets, re-runs the step's transition from the previous step's state (the queue went 6 → 3 → 6), and then the traffic ramps from empty to steady state at about 1 packet per 200 ms. Showing the ramp-up teaches how the system reaches steady state.

**P12. Controls.** [B]
- Arrow keys step through the lesson, R replays, Space pauses or plays, and 0 fits.
- You can click any timeline dot, and the label under it names the step.
- Each step has its own URL, `#/<lesson>/<n>`.
- Nothing on the stage itself can be clicked.

### 3. How the 3D look is built [S][B]

- **Projection:** 2:1 dimetric. A grid point (x, y, z) maps to screen (14·(x+y), 7·(x−y) − z), so one grid unit is 14 px across and 7 px down, and height goes straight up. The floor is a repeating diamond pattern 28 × 14 units, stroked at 0.8 px and 26 % opacity.
- **Block recipe.** Painted back to front:
  1. A soft drop shadow: the silhouette offset 9 units down, a warm brown at 26 % opacity (black in dark mode), blurred with σ = 6.5.
  2. The side faces as one silhouette filled with a vertical gradient (about 6 % lightness range).
  3. The right-hand face darkened with a 5 % dark overlay. Light comes from the left, which separates the two faces.
  4. The top face as a diagonal gradient, a little lighter than the sides.
  5. A white blurred gloss on the top at 22 % (σ = 2.2).
  6. A white rim line 1.4 units below the top edge and a darker lip line 3.4 units below it, which give a bevel.
  7. A 1.9 px outline with round joins around everything, in near-black (cream in dark mode).

  The silhouette is a hexagon whose corners are rounded with quadratic curves (about 8-unit radius), which is what makes the blocks look "chunky".
- **Colour roles:** paired top/side gradients exist for orange, green, blue, yellow, purple, slab and store. Cylinders get a sheen gradient; screens get a glare gradient.
- **Glyphs:** a raster WebP sits on the top face. Text labels on the block face stay upright. Zone labels are set on the floor with an iso skew transform (shear −0.5, or a matrix `1 .5 −1 .5` for the top plane).
- **Depth order:** the painter's algorithm, sorted by (x − y) of the entity's centre. Zones and rings always go to the back, queues just above them, panels always on top. The engine re-sorts the DOM order only when a tween moves something.
- **Links:** polylines along the grid axes (Manhattan routing in iso space) with corners rounded at a radius of 9. Each end is clipped 3–4 units outside the entity's silhouette so arrowheads never sink into a block. Styles: solid 1.9 px; dashed; "off" (grey, 4/5 dash, muted arrow); "beat" (green dotted heartbeat); "cut" (red 7/6 dash).
- **Packets:** one `<g>` per packet, positioned each frame from `getPointAtLength` on the link path. One `requestAnimationFrame` loop handles the camera, the tweens and the packets together.
- **Pills and tags:** a dark rectangle offset about 1.5 px behind a light rectangle gives a hard "sticker" shadow, with an icon and mono 10.5 px bold text. Chapter tags and tool buttons use the same hard offset shadow.
- **SVG layers,** bottom to top: defs, grid, floor (zones, spot rings), links, packets, entities, overlay (pills, gauges), HUD (cards).

### 4. How the panels stay in sync [B][S]

- The route is the single source of truth. On a step change the app does the following, in the same task:
  1. updates the hash;
  2. rewrites the guide (ghost out, new content in);
  3. sets the SVG's `aria-label` to "lesson — step title";
  4. starts the HUD chip tweens towards the step's authored values;
  5. moves the timeline's `is-current` and `is-done`;
  6. updates the checklist;
  7. hands the new scene to the stage.
- **Rapid dot clicks** [B]. I clicked 2, 5, 3, 8, 9, 4 at 60 ms intervals. Straight away the hash, step number, title and chapter tag showed step 4. Chips were mid-count (one throughput reading was 33,787). One extra entity from step 9 was still fading out, and the previous ghost was briefly in the DOM. After 2.5 s everything matched step 4 exactly. The engine calls `finish()` on any running transition, snapping it to its end state, before planning the next one. Interrupted chip tweens start from whatever value they were showing.
- **Going backwards** [B]. It uses the same diff with no special case. On 5 → 4 the queue dots fade back in one at a time, the gauge counts 35 → 70 % in about 600 ms, and the chips count back. The guide slides in from the left.
- **Checklist** [B]. It shows the goals up to the current step. Going back to step 1 un-ticks the later goals, so it is not a record of what you have seen. A lesson counts as done (`sdt:done`) once you reach the last step.

### 5. Themes and typography [B][S]

- **Light:** warm paper `#f4ebe0`, a guide card in `#f7efe4`, ink `#1d1b18`.
- **Dark:** page `#211e1a`, ink `#efe6d6`. The stage is a dark slate-teal with the same iso grid. Block faces become deep, desaturated versions of their light colours (for example blue `#374c65` to `#29394c`). The outline turns cream and the drop shadow turns black.
- **Retheming the stage:** the gradient defs are regenerated and every entity is re-rendered; nothing is cross-faded.
- **Theme reveal:** uses `document.startViewTransition`. `::view-transition-new(root)` is animated with `clip-path: circle()`, growing from radius 0 at the toggle's centre to the distance to the farthest corner (3,539 px measured), over 560 ms with `cubic-bezier(0.4, 0, 0.2, 1)`. With reduced motion, or without the View Transitions API, the theme simply swaps.
- **Type:** JetBrains Mono for everything, self-hosted as variable woff2 with per-script subsets.

  | Element | Size / line height | Weight | Notes |
  |---|---|---|---|
  | Lesson h1 | 19 px / 26.6 | 800 | tracking −0.57 |
  | Guide title | 19 px / 23.75 | 800 | tracking −0.19 |
  | Guide body | 12.8 px / 21.1 (1.65) | 400 | measured column 314 px, about 40 mono characters per line, two paragraphs |
  | Eyebrows (callout title, "What changed") | 10–12.5 px | 700–800 | uppercase, tracked 0.25–0.6 px |
  | Chip label | 9.5 px | 700 | uppercase, muted |
  | Chip value | 15 px | 800 | coloured by level |
  | Stage pills | 10.5 px | 800 | |
  | Timeline labels | 11.5 px | 400 | |

  Key terms are bold, with a "highlighter" underlay: a linear gradient fills the bottom 42 % of the line in translucent green. Inline values are tinted code chips with a 4 px radius.
- **Why it feels crafted:**
  - one typeface used at a tight, deliberate scale;
  - uppercase eyebrows and tag pills with hard offset shadows that echo the stage's stickers;
  - the short measure, generous line height and only two paragraphs per step;
  - each callout is labelled by its role;
  - concrete numbers in every step, all from one running scenario;
  - titles that say what happens in the step rather than naming a topic;
  - the same easing `cubic-bezier(.2,.7,.2,1)` across the UI, with a springy `(.34,1.56,.64,1)` for small pops.

### 6. Weaknesses and accessibility gaps

- **Reduced motion is ignored on the stage** [S]. Packets, pulses, staggered drops, the camera pan and the chip flashes all run regardless.
- **Colour carries meaning on its own** [B]. Good/warn/bad on chips is only colour, plus the coloured bar. Request vs. response is only fill colour (orange vs. green) on the same shape. Heat is only tint and glow. The chapter tag at least has a text label.
- **Screen readers** [B]:
  - The stage is `role="img"` whose label is only the lesson and step title. The node labels, packet activity and card contents are not exposed in any accessible form.
  - The only live region is a toast. Guide and HUD changes are not announced.
  - The timeline's current step is shown with a class, not `aria-current`.
  - The HUD is a group labelled "Example metrics", which is good.
- **Focus** [B]. Timeline dots and Next fall back to the browser's default ring. The header has custom `:focus-visible` rings. Nothing on the stage itself can be focused.
- **The learner is passive** [B]. Nothing on a node can be clicked or inspected. There are no learner-set parameters and no predictions. The animation illustrates the point; it does not simulate it. Dot rates are compressed (P3) and hold times are symbolic.
- **Visual nits** [B]. Raster glyphs can overlap the face text on the server block. Raster art will soften at 2× zoom.
- **Deep links** [B]. An out-of-range step number clamps silently and leaves the URL as it is.
- **Access** [B]. Only 3 of the 40 lessons are free, and the final Next of the free set becomes an upsell.

### 7. Patterns worth borrowing for an agent-harness stage

Here is how to apply them to a stage of user, harness, model, tools, context window and messages.

1. **Diffed scenes with exit → move → enter → draw → settle.** Author each step as a full scene of entities and links; the renderer animates only the difference. New pieces (a tool block, a sub-agent) drop in on a 95 ms stagger with a small overshoot. A link draws as a dashoffset wipe once its endpoints have landed, and its arrowhead appears last. Start traffic only once everything has settled, then show a green spot ring under each new piece. This fits our rule that state comes first and motion second: `apply()` sets the final scene for the snapshot synchronously, and the tween is only decoration.
2. **One dot that changes colour on the way home.** A tool call leaves the harness as one colour and the same dot comes back as the tool result in another. A model call does the same between harness and model. Show it in shape or an icon as well as colour (§6). Use `hold` with a pulsing outline for a slow tool or a pending permission. Use a red × burst for a denied or failed call, and a small ring pop when a turn completes.
3. **Hide the dot briefly at each hop to mean "processing".** It disappears inside the harness for about 0.16 s between model and tool. That one detail makes the harness read as the loop's centre without any text.
4. **Steady-state flows for loops and fan-out.** Show the agent loop as a route that keeps circulating: user → harness → model → harness → tool → harness → model. Show parallel sub-agents as a fan-out that waits for the slowest. Pause freezes the dots in place; replay ramps up from empty. If the dot rate is compressed, label it as illustrative.
5. **A context window as a block that fills.** A fill gauge (bar and %) on the context-window block tweens with the move phase. Messages appear as stacked items, entering one per tween with the count tween. Past about 80 % the block gets a heat tint, a halo and a pulsing outline. On the compaction step the stack drops and the gauge counts down. Give the level a text form as well ("72 % · ok", "91 % · near limit"), not only a colour.
6. **A HUD that counts and starts at "?".** Chips for turns, input/output tokens (estimated at 4 characters per token and labelled as an estimate), tool calls and elapsed time. Each counts to its new value over about 850 ms ease-out when you click, and changed chips flash once. For a "work it out" lesson, start the chips at "?" and fill one per step. Every value must come from harness traces, which our numbers rule requires.
7. **A typed "What changed" list mirroring the stage.** `+ tool result appended (≈420 tokens)`, `~ context 38 % → 52 %`, `− 6 old messages summarised`. It is the text version of the scene diff and our best screen-reader channel. Put it in an `aria-live="polite"` region, which they do not.
8. **A sticky camera with fixed zoom.** Pan only when the scene drifts more than about 15 % of the frame. Never zoom between steps, so blocks keep their size and the learner's spatial memory holds. Dock any card in the first free corner. Double-click zooms 2×, drag pans, `0` fits.
9. **Iso blocks built from cheap SVG layers.** 2:1 dimetric (14/7 units). A hexagonal silhouette with rounded corners. A side gradient, plus a 5 % darker right face. A lighter top gradient with a 22 % blurred gloss, a rim line and a lip line. A 1.9 px round-join outline. A blurred offset shadow. Depth sorted by x − y. All of it can be done with CSS custom properties for colour, which suits our no-library rule. Draw our own vector glyphs inline rather than raster art: it keeps us inside the size budgets and stays crisp at zoom. Write labels on zones in floor perspective with an iso skew.
10. **Guide choreography.** Fade the old content out over 150 ms; bring the new content in over 360 ms with a 30 ms stagger. Slide ±36 px by direction of travel. Two short paragraphs, one typed callout, bold terms with a marker underlay, uppercase eyebrows, a column of about 40 characters. Do not copy their typeface choice or layout.
11. **The route as the single source of truth, and `finish()` before re-planning.** On rapid step clicks, snap any running transition to its end state, then plan the next one from there. Chips tween from whatever value they show. Going back runs the same diff with the slide reversed. This matches our `#<slug>-s<n>` routes and the rule that `apply()` cancels any animation still running.
12. **Do better than they do on accessibility and agency.**
    - Honour `prefers-reduced-motion`: no travel, no pulses, state applied at once.
    - Put `aria-current="step"` on the timeline.
    - Make the "What changed" list live.
    - Give every colour state a shape or text twin.
    - Let the learner click a block (the context window, a message) to see the trace event behind it.

**Their timing constants, for reference** (all in ms):

| Exit | Move | Enter | Stagger | Draw | Link fade | Hop dwell | Spot | Chip count | Chip flash | Guide in / out | Theme reveal |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 330 | 700 | 570 | 95 | 480 | 300 | 160 | 1,500 | ≈850 | 1,500 | 360 / 150 | 560 |
