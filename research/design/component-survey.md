# Component and visual-language survey for the redesign

Date: 2026-12-14. Branch: `redesign-research`. Written by the design-research worker for the
coordinator. This is research only: nothing here is installed, and no project file is changed.

## 0. What I used, and what I found before starting

**Sources consulted**

- `impeccable` skill: `craft-floor.md` (quality floor and refusals), `typeset.md`, `animate.md`,
  `colorize.md`, and the saturated-pattern and font-default rules in `new-work.md`. Its context
  script reports no PRODUCT.md or DESIGN.md in this repo. This survey does not write either.
- `ui-ux-pro-max` skill: I ran `search.py` for the design system, plus the `style`, `typography`,
  `color`, `ux` and `google-fonts` domains. I checked font axes against its `google-fonts.csv`.
- `ckm:design` (token layering, icon-style table) and `ckm:ui-styling` (shadcn accessibility
  reference: keyboard models for tabs, menus, the command palette and live regions).
- `mcp__claude-artifacts__guide` topic `design`: the page rules (400 px and 700 px widths,
  `.stack` tables, 44 px targets) and its own list of things to leave out.
- shadcn MCP. Only the `@shadcn` registry is configured. `@kibo-ui`, `@originui`, `@magicui` and
  `@reui` returned NOT_CONFIGURED, and I did not add them, because that would change project
  files. `@shadcn` has no timeline, stepper or media-player item. "step" matches only chart blocks.
  The items whose anatomy I took are listed in each section. The newer `@shadcn` primitives worth
  knowing about are `item`, `empty`, `field`, `kbd`, `button-group`, `spinner`, `marker`,
  `message` and `bubble`.
- Context7 (`/mdn/content`) for the popover API, interest invokers, CSS anchor positioning,
  `light-dark()`, and `offset-path` with the Web Animations API.
- Project: spec §6, §7.1–7.4, §8 and §10.3–10.6; `course/src/styles/*.css` (tokens); and
  `course/src/shell/shell.js` (home: `panel()`, `drawHome()`).

**Findings that change the brief**

1. **The spec forbids the look the owner now asks for.** §8.7 says the course "does not imitate
   the isometric blueprint look of the two reference sites" and asks for "flat, precise
   instrument-panel drawing". The owner's new verdict asks for a 3D-like, isometric stage. This
   needs a §17 change entry before anyone builds it. To keep the identity distinct, I suggest the
   change allow **isometric projection** but rule out the **blueprint palette** (cyan or white
   lines on blue). All four languages below follow that.
2. **The typefaces are fixed by the owner** (decided 2026-12-14): Barlow Condensed for display,
   Instrument Sans for text, and Red Hat Mono for code and wire formats. The course name, "Agent
   harness course", is fixed too.
   - impeccable lists Instrument Sans among its training-data defaults.
   - ui-ux-pro-max files Barlow Condensed under its "Sports/Fitness" pairing.
   - So the faces alone will not make the course look distinctive. How they are set has to: §2
     says how.
   - I checked the three fonts as Google Fonts serves them (Latin subset) with fontTools. Two
     things matter:
     - **Instrument Sans has a width axis (wdth 75–100)** that the build doesn't use.
     - **None of the three has `→` or `≈` mapped as a character**, so those characters currently
       fall back to a system font.

   Audience (from the coordinator): strong software engineers who are new to agents. Light and
   dark get equal care, and both follow the system setting.
3. **There is byte headroom we are not using.** The budget is 200,000 bytes and the build is
   176,460, which leaves 23,540. The bundles are not minified. Comments take 16,815 bytes of
   `app.js` and 4,478 of `styles.css`; leading indentation takes 9,136 and 1,109. Stripping
   comments and indentation at build time would free about 31 KB. Separately, `tokens.css`
   repeats the dark palette twice (once for the media query, once for `data-theme`). Using
   `light-dark()` would remove one copy and save about 1.5 KB. These two changes come before any
   cost estimate below. The budget is a project rule, so the owner decides.
4. **The artifact guide says to leave out theme switches.** The viewer already sets
   `data-theme`. Spec §10.5 stores "theme" per browser. Suggest dropping the in-course switch and
   following the host.

Costs below are **uncompressed bytes of plain CSS or JS written in the current house style**
(readable, not minified), so they can be compared with the 200,000-byte budget. "Exists" means
the build already has a version of it, so the cost is a restyle, not new code.

---

## 1. Course map and home page

Today's home is a heading, a lede, a grid of "lamps" (one dot per lesson, columns by module), a
tier filter, two readouts, then every part and module as row lists. The lamp grid is an abstract
dot matrix. It means nothing until you read the key, and it reads as a heatmap costume.

### 1a. Route map (the strongest candidate)

- **What it is.** The course drawn as a transit diagram, used as the hero picture. Each part is a
  line, each of the 19 modules is an interchange, and each lesson is a stop. The **Core path is
  one continuous highlighted route** through the map, running across part lines. That shows
  §7.1's "Core is a complete course on its own" as a single picture. Tier is carried by stop
  shape: Core is a filled disc, Depth a ring, Specialist a short tick. Progress is carried by
  fill: passed stops are solid, written ones ringed, unwritten ones pale. A "You are here" marker
  sits on the resume lesson.
- **Source.** My own judgment, drawing on two things. The `ui-ux-pro-max` "Drill-Down Analytics"
  style (summary to detail, context kept, breadcrumbs). And the impeccable new-work method, which
  asks for "visual systems the audience knows by heart" (transit diagrams), not a card grid.
- **Why it fits.** The thesis is "follow one running agent, one more layer each module", which is
  a route. Engineers read network diagrams by reflex. It replaces a generic card or dot grid with
  one picture taken from the subject. **Risk:** "learning journey map" is a known edtech trope. It
  stays honest only if every stop is real data from `index.json` and the lines are drawn
  precisely: 0, 45 and 90 degrees only, with fixed station spacing.
- **How to build it.**
  - A pure layout function `routeLayout(index) -> {stops:[{id,x,y,shape}], lines:[path d]}`.
    Parts take rows, modules take columns, and the Core route is a polyline through the Core
    stops. It is unit-tested with `node --test`, like `sequence.layout.js`.
  - One `<svg viewBox>` drawn at the container's width (`ResizeObserver`). Under 640 px the map
    turns vertical, with parts as columns.
  - Accessibility: the SVG is `aria-hidden="true"`. The existing per-part `<ol>` lists stay as
    the real navigation and the text equivalent.
  - Interaction is a progressive layer. Stops are `<a href="#slug">` inside the SVG, with
    `tabindex="-1"` except one roving stop. Left and Right move along a line, Up and Down jump
    between parts, Enter opens the lesson. A hover or focus card shows the title, tier, minutes
    and state (see 4f).
- **Cost.** Layout JS about 2.2 KB, render and roving focus about 1.6 KB, CSS about 1.2 KB. That
  is about 5 KB new, offset by deleting `panel()` and its lamp CSS (about 2.5 KB).

### 1b. Isometric campus

- **What it is.** The course drawn as one isometric building. Each part is a floor, each module a
  room, and lit windows are passed lessons. It reuses the stage's isometric primitives.
- **Source.** My own judgment, following the owner's 3D direction.
- **Why it fits, and why not.** It ties the home page to the stage visually. But it is decoration
  standing in for information: 130 windows are hard to label, and the metaphor (building =
  course) teaches nothing. This is impeccable's "geometric metaphor standing in for content".
  Keep it in reserve.
- **How to build it.** It shares `iso.js`: the `box(x,y,z,w,d,h)` primitive that draws three
  polygons with `--iso-top`, `--iso-left` and `--iso-right`.
- **Cost.** About 3 KB beyond the shared isometric code.

### 1c. Contents page set like a manual

- **What it is.** Below the hero, the part and module lists are typeset like the contents page
  of a good technical manual. The part title is set large in the display face. Modules are run-in
  heads. Lessons sit on one line each: title, dot leader, minutes (tabular figures), and a tier
  glyph drawn as inline SVG. Passed lessons get a check in the margin. Module blocks flow in two
  columns at 1100 px and above (`columns: 2; break-inside: avoid`).
- **Source.** The ui-ux-pro-max "Editorial Grid" style (print-inspired, column layout, minus its
  drop caps and parallax) and the impeccable typeset rules.
- **Why it fits.** It looks edited rather than generated because its craft is all typographic:
  leaders, aligned figures, hanging tier glyphs. It costs almost nothing. It is the list that
  sits under 1a, not a replacement for it.
- **How to build it.**
  - Restyle the existing `mapRow()` markup.
  - For the leaders, use `.lt` with `display: flex`, `::after { flex: 1; border-bottom: 1px
    dotted var(--rule); margin: 0 .4em .3em; }`.
  - Set `font-variant-numeric: tabular-nums` on minutes.
  - Use `text-wrap: balance` on part titles.
- **Cost.** About 1.2 KB of CSS, replacing current home CSS of a similar size.

### 1d. The rest of the home and navigation

**Continue strip** (exists; restyle).

- A single row: "Continue" button, then the lesson title, then "step 4 of 8: The tool result
  returns", then that lesson's step dots in miniature.
- It is not a card and not the hero-metric template.
- Cost: about 0.6 KB.

**Progress readouts** (exist).

- Keep "Core path 3 of 64" as a sentence-weight readout next to the route map's legend, not as
  big numbers.
- impeccable refuses "big number, small label, supporting stats".

**Sidebar.**

- Source: shadcn `sidebar` and blocks `sidebar-11` (collapsible tree) and `sidebar-07` (collapses
  to icons). Anatomy: SidebarGroup → GroupLabel → Menu → MenuItem → MenuButton (`isActive`) →
  MenuSub inside Collapsible, plus MenuBadge and Rail.
- Plain build: `<nav aria-label="Course">`, then `<ol>` of parts, each module a native
  `<details><summary>` (zero JS, keyboard and screen reader for free), lessons as
  `<a aria-current="page">`.
- Set `[open]` on the current module only.
- The narrow drawer becomes a `<dialog>` opened with `showModal()`, which gives the focus trap,
  Esc to close and an inert background with no JS. This replaces the current scrim plus
  `data-drawer`.
- Cost: CSS about 1.5 KB (exists, restyle). JS drops by about 0.4 KB, because the dialog handles
  focus.

**Search palette.**

- Source: shadcn `command` and `command-dialog`. Anatomy: CommandInput, CommandList,
  CommandEmpty, CommandGroup (heading), CommandItem, CommandShortcut.
- Plain build: a `<dialog>` holding `<input role="combobox" aria-expanded aria-controls
  aria-activedescendant>` and `<ul role="listbox">`, with `<li role="presentation">` group
  headings ("Lessons", "Steps", "Glossary").
- Keys: Up and Down move the active option, Enter opens it, Esc closes.
- Open it with the `/` key and with Ctrl or Cmd + K, both shown as `<kbd>` (shadcn
  `kbd`/`KbdGroup` styling: 20 px tall, 1 px border, mono 12 px).
- Results open at the step (`#slug-sN`).
- Cost: JS about 2.6 KB, CSS about 1.1 KB.

**Breadcrumb at the lesson head.**

- Source: shadcn `breadcrumb` and `breadcrumb-dropdown`.
- Markup: `<nav aria-label="Breadcrumb"><ol>`, showing Part 2 › M05 Tools ▾ › lesson
  (`aria-current="page"`).
- The module crumb is a `<button popovertarget>` that opens a `popover="auto"` list of sibling
  lessons. The popover attribute is Baseline 2024: light dismiss and Esc for free. Position it
  with JS (`getBoundingClientRect`). CSS anchor positioning (`position-area: bottom`) is only an
  enhancement, because support is not yet universal.
- The ▾ is drawn SVG, not a glyph.
- Cost: about 0.9 KB.

**Lesson pager.**

- Source: shadcn `pagination`.
- Two links at the foot, "Previous: title" and "Next: title", plus a separate "Next in Core path"
  when that differs from the next lesson.
- Cost: about 0.4 KB (exists).

---

## 2. Lesson page typography and rhythm

**Target.** A Read surface in impeccable's terms: comprehension first, then make reading worth
staying for. Prose measure is **64 to 70 characters**. On wide screens the stage breaks out of
the measure.

**How to make long technical prose look edited, not generated:**

1. **Headings state their point.** "One call cannot use a tool's answer", not "The problem".
   Keep the eight template section names as small headings, with the claim as the main heading
   under each.
2. **No eyebrow above headings, and no 01/02/03 section numbers.** impeccable bans the eyebrow
   outright, and the artifact guide bans both. The eight sections have a fixed order the reader
   doesn't need numbered.
3. **Real typography from the build.** Curly quotes, en dashes in ranges ("7–12 minutes"), and a
   non-breaking space between a number and its unit ("40 labs", "4 chars"). markdown-it-py has
   a `typographer` option with smartquotes. Look it up with Context7 before relying on it (project
   rule).
4. **Paragraphs separated by space, not indents.** Use 0.9em between paragraphs (impeccable: not
   both). Use `text-wrap: pretty` on paragraphs and `text-wrap: balance` on headings.
5. **Margin notes for sources and dated facts.** At 1180 px and wider, a 220 px right column
   holds sidenotes: source links, the `as_of` stamps from `course/volatile/`, and "example
   number" labels. Below that width each note collapses into a numbered inline toggle (a
   `<button aria-expanded>` and a `<span hidden>`). This is the strongest single signal of an
   *edited* page, and it keeps honesty labels out of the prose. Cost: CSS about 0.9 KB, JS about
   0.4 KB.
6. **Defined terms.** At first use, a term is set in the text face at weight 600 with a 1 px
   dotted underline. It opens a glossary hover card (4f). Do not use small caps.
7. **Number honesty in type.** Estimates carry a visible "about" or "est." in the metrics strip
   (not "≈", which none of the fixed fonts has) and
   the ledger, with the four-characters-per-token note in the hover card. Example numbers carry
   a small "example" tag in the text face, not mono.
8. **Theme the browser surfaces** (impeccable "browser surfaces"): `::selection` in the marker
   colour, `caret-color`, `accent-color` on native inputs, thin scrollbars on code
   (`scrollbar-width: thin; scrollbar-color`), `text-underline-offset: .2em`, and a
   `:focus-visible` ring of 2 px ink plus 2 px offset.
The scale and the exact settings for each role are in the table under "Setting the fixed trio" below. Nothing goes below 13 px, and labels are sentence case.

**Code and wire formats.**

- Red Hat Mono 400 at 14.5 / 23, with `font-variant-ligatures: no-contextual` in wire-format
  views (craft rule 6 below), so the exact characters show.
- Line numbers in muted tabular figures with `user-select: none`.
- JSON keys and roles take the kind colours only where the key *is* a kind (`"role": "tool"`);
  everything else stays in ink.
- An **annotated listing** for "Under the hood": code on the left, plain-language notes on the
  right on wide screens. Each note is tied to a line range, and hovering or focusing a note tints
  that range with `--code-hot`. Below 900 px the notes become numbered markers under the code.
- Cost: CSS about 1.2 KB, JS about 0.6 KB. This extends `code-view.js`.

### Setting the fixed trio with more craft

These are the facts that matter, from fontTools on the files Google Fonts serves (Latin subset,
2026-12-14).

| Face | What the font gives | Metrics (per 1000 units per em) |
|---|---|---|
| Barlow Condensed | Static weights 100–900 with italics; no variable axes. Features `tnum`, `pnum`, `frac`, `numr`, `dnom`, `liga`, `kern`. No `case`, no stylistic sets. | x-height 511, cap height 700 |
| Instrument Sans | Variable: **wdth 75–100** and wght 400–700, with italics. Features `tnum`, `pnum`, `liga`, `kern`. **`liga` turns `->` and `<-` into arrows** and also ligates `fi`, `fl` and `www`. | x-height 510, cap height 720 |
| Red Hat Mono | Variable wght 300–700 with italics. Features `calt` (contextual chaining), `frac`. No `liga`. | x-height 488 (smaller than the text face), cap height 700 |

**Roles.** One face per job. Contrast comes from width and weight, not from more families.

| Role | Setting |
|---|---|
| Lesson title (h1) | Barlow Condensed 600, `clamp(36px, 4.6vw, 54px)` / 1.02, `letter-spacing: -0.005em`, `text-wrap: balance`, one colour. |
| Section claim (h2) | Barlow Condensed 600, 30 / 32. |
| Section name above it ("Watch it run") | **Not an eyebrow.** It is the h2. The claim is a lead sentence in Instrument Sans 500, 20 / 29. |
| Stage step name | Barlow Condensed 500, 22 / 26. |
| Big readout figures (metrics strip, the "3 / 8" counter) | Barlow Condensed 500 with `tnum`, 24 / 1. Condensed figures read like instrument digits and stay narrow. |
| Body | Instrument Sans 400, **wdth 100**, 17.5 / 29 (1.65), measure 66ch. |
| Lead sentence (lesson summary) | Instrument Sans 400, 21 / 31, wdth 100, `--ink`, not muted. |
| UI labels, chips, buttons, ledger summaries, captions under figures | Instrument Sans **wdth 87.5**, 500–600, 14 / 20. The narrower width makes chrome visibly different from prose without a fourth face, and fits more into chips and table cells. |
| Metadata (minutes, tier, dates) | Instrument Sans wdth 87.5, 400, 14 / 20, `--muted`, `tnum`. |
| Code, wire formats, ledger data cells | Red Hat Mono 400, 14.5 / 23; 500 for the highlighted line. |
| Inline code in prose | Red Hat Mono 400 at **0.94em**. Its x-height (488) is smaller than Instrument Sans's (510), so the usual 0.875em makes it look shrunken. Use a `--soft` background, a 3 px radius and 0.1em 0.3em padding, and no border. |

**Craft rules.**

1. **Use the width axis.**
   - Prose at wdth 100; all chrome at 87.5.
   - Table cells under 600 px at 80. Never go below 75, the axis minimum.
   - The family request must include the axis: `family=Instrument+Sans:wdth,wght@75..100,400..700`.
     Today's URL asks only for `wght@400;600`.
   - Cost: zero bytes in CSS terms, a slightly larger font file.
2. **Weight steps that differ clearly.**
   - Instrument Sans: 400 for prose, 600 for emphasis and labels. Skip 500 in prose, where it is
     too close to 400 to read as a step.
   - Barlow Condensed: 600 for headings, 500 for readouts. Don't use 700–900: the heavy condensed
     cuts are what give it the sports-poster feel.
   - Dark theme: light text on a dark ground looks heavier and tighter. The weight axis stops at
     400, so prose stays at 400, and leading goes up to 1.7 with +0.005em tracking. Headings stay
     the same.
3. **Tracking.**
   - Barlow Condensed titles at −0.005em: it is already tight.
   - Instrument Sans body at 0.
   - Labels at wdth 87.5 get +0.005em.
   - **No tracked capitals anywhere.**
4. **Figures.**
   - `font-variant-numeric: tabular-nums` on every number that changes or sits in a column:
     metrics, ledger, minutes, step counter, scrubber readout.
   - `proportional-nums` (the default) in prose.
   - Barlow's `frac` for "1/2" in readouts if one ever appears.
5. **Arrows and "approximately".**
   - None of the three fonts maps `→` or `≈`, so they fall back to a system font with a different
     weight and height. That inconsistency is an "assembled, not built" tell.
   - For from and to in the ledger and captions, draw the arrow as a 10 px inline SVG
     (`currentColor`, 1.5 px stroke) with an accessible "to" (`aria-label` on the cell or
     `<span class="vh">to</span>`).
   - Do not rely on Instrument Sans's `->` ligature: it copies as `->` and would also fire inside
     prose that quotes code.
   - Replace `≈` with the word "about", or with "est." after the number.
6. **Ligatures.**
   - Instrument Sans in prose keeps `liga` on for `fi` and `fl`. Turn it off
     (`font-variant-ligatures: no-common-ligatures`) in any text-face element that may hold
     operators: captions, ledger summaries, inspector notes. There `->` must stay `->`.
   - Red Hat Mono: set `font-variant-ligatures: no-contextual` (turns off `calt`) in wire-format
     and JSON views, so every character renders as typed. Check that `calt` does nothing to
     JSON, then decide whether to keep it on in source code.
7. **Measure and rhythm.**
   - Prose at 66ch, about 690 px at 17.5 px.
   - Space between paragraphs: 0.9em.
   - Above h2: 2.6em. Below: 0.5em, so the heading belongs to what follows.
   - Lists keep the body leading, with 0.35em between items.
   - `text-wrap: pretty` on paragraphs and `text-wrap: balance` on h1 and h2.
   - `hanging-punctuation: first` where supported (Safari) for opening quotes.
8. **Fallbacks with matched metrics.** One `@font-face` per role on a local fallback, so swap
   does not reflow:
   - Barlow Condensed on "Arial Narrow" with `size-adjust` about 100%.
   - Instrument Sans on Arial with `size-adjust` about 98% and `ascent-override: 97%`.
   - Red Hat Mono on Menlo or Consolas.
   - Tune the values against the measured metrics above.
   - Cost: about 0.4 KB.
9. **Theme the browser surfaces** in the same faces:
   - `::selection` in the marker colour.
   - `caret-color: var(--ink)`.
   - `accent-color` on native inputs.
   - `<kbd>` in Red Hat Mono 500 at 12 px, with a 1 px border and a 2 px bottom border.

**Loading.** One `css2` URL with `display=swap`:
`family=Barlow+Condensed:wght@500;600&family=Instrument+Sans:ital,wdth,wght@0,75..100,400..700;1,100,400&family=Red+Hat+Mono:wght@400;500`.
Font bytes are not counted in the 200 KB budget.

## 3. Stage controls: play bar, scrubber, step chips, speed

The spec's single player (§8.1) already has back, forward, play and pause, speed, replay step,
step dots, keyboard control and a link per step. The task is anatomy and craft, not new
behaviour. **No shadcn item is a media player**, so this is assembled from `button-group`,
`toggle`, `toggle-group`, `slider`, `kbd` and `tooltip`.

### 3a. Transport bar

- **What it is.** One toolbar under the stage, in this order:
  - step back, play/pause, step forward, replay step;
  - the scrubber (3b), which takes the remaining width;
  - the "3 / 8" readout (tabular figures);
  - the speed control (3d);
  - the follow camera toggle (3e).
- **Source.** shadcn `button-group` (joined borders: adjacent buttons share a 1 px edge, outer
  radius only), `toggle` for play/pause, and `kbd-tooltip` for key hints.
- **How to build it.**
  - `<div role="toolbar" aria-label="Stage controls" aria-controls="stage-id">` with roving
    tabindex: one tab stop; Left and Right move within it; Home and End go to the ends.
  - The play button changes its accessible name ("Play" or "Pause") instead of using
    `aria-pressed`, because the icon also changes.
  - Icons are authored SVG: one 1.75 px stroke, round joins, 20 px box. No Unicode ▶ ⏸ glyphs
    (impeccable).
  - Targets are 44 × 44 px; the visual button can be 36 px with a padded hit area.
  - Pressed feedback is a 100 ms background step, not a scale bounce.
  - Global keys when focus is inside the lesson stage region:
    - Space: play or pause.
    - ← and →: step.
    - Home and End: first or last step.
    - 1–9: jump to that step.
    - `[` and `]`: speed.
    - R: replay.
    - Esc: pause.
  - Key hints appear in tooltips ("Step forward →").
- **Cost.** CSS about 1.6 KB (restyle of existing). Roving-focus JS about 0.5 KB.

### 3b. Segmented scrubber (the strongest candidate)

- **What it is.** A track split into one segment per step, with small ticks inside each segment
  for the step's events. The thumb snaps to step boundaries. While playing, the current segment
  fills in proportion to event progress, so the learner sees where a message is within the step.
  Segment colour is neutral; only the current segment gets ink.
- **Source.** shadcn `slider` (Radix model: `role=slider`, arrows, PageUp/PageDown, Home/End),
  `progress` for the in-segment fill, and the ui-ux-pro-max `multi-step-progress` rule.
- **Why it fits.** Steps are states (§8.2), so a continuous scrubber would lie about what is
  addressable. A segmented one shows exactly the steps that have links.
- **How to build it.**
  - A native `<input type="range" min="1" max="N" step="1">` gives keyboard support and
    `role=slider` for free.
  - Set `aria-valuetext="Step 3 of 8: The model asks for a tool"`.
  - Style it with `appearance: none`, `::-webkit-slider-thumb` and `::-moz-range-thumb`.
  - Segments are a sibling `<div class="segs" aria-hidden="true">` with N flex children. The fill
    is a `--p` custom property set per animation frame on the current segment only
    (`background: linear-gradient(to right, var(--ink) calc(var(--p)*100%), transparent 0)`).
- **Cost.** CSS about 1.1 KB, JS about 0.5 KB.

### 3c. Named step chips

- **What it is.** An ordered row of chips such as "1 · Send request", one per step. The role tag
  is shown as a small drawn shape (problem: triangle; technique: square; solution: disc;
  trade-off: diamond; insight: ring), so colour is not the only carrier.
  - Current step: ink fill with white text.
  - Visited: 1 px ink ring.
  - Not visited: muted text.
  - Overflow: horizontal scroll with `scroll-snap-type: x proximity`, a gradient mask at the
    edges (`mask-image`), and the current chip scrolled into view (`scrollIntoView({inline:
    'nearest'})`).
  - Under 560 px it collapses to one button, "3 / 8 · Send request ▾", that opens a
    `popover="auto"` list.
- **Source.** shadcn `tabs` anatomy for the visual (TabsList, Trigger with `data-state=active`).
  But the semantics are links, not tabs, because each step has a URL.
- **How to build it.** `<ol class="chips">` of `<a href="#slug-s3" aria-current="step">`. Do not
  use `role=tablist`: the content is not a set of tab panels, and links keep middle-click and
  copy-link.
- **Cost.** CSS about 1.2 KB, JS about 0.4 KB. This replaces the current dots.

### 3d. Speed

- **What it is.** A segmented control: 0.5×, 1×, 2×.
- **Source.** shadcn `toggle-group` with `type="single"`, `variant="outline"`.
- **How to build it.**
  - `<fieldset class="seg"><legend class="vh">Speed</legend>`, then three
    `<label><input type="radio" name="speed" value="0.5">0.5×</label>` elements.
  - Native radios give arrow-key movement and one tab stop.
  - Style with `:has(input:checked)`.
  - Store the choice under `ahc-v1`.
- **Cost.** CSS about 0.5 KB.

### 3e. Follow camera toggle (new; supports the isometric stage)

- **What it is.** A toggle, "Follow" or "Whole scene". With Follow on, the camera frames the two
  devices in the current exchange and pans as the message travels. With it off, the whole scene
  is shown.
- **Source.** Borrowed pattern: the directed camera the owner liked. No artwork is copied.
- **Why it fits.** It answers spec §6's "animation must teach": the camera directs attention to
  the exchange the caption is talking about.
- **How to build it.**
  - The scene is in a `<g class="cam">` and the camera transforms that group, not the `viewBox`.
    The transform is computed from the bounding box of the focused devices.
  - The motion is a Web Animations API animation on `transform`, 450–600 ms,
    `cubic-bezier(0.16, 1, 0.3, 1)`, and is interruptible (cancel the previous animation per the
    project's "state first" rule).
  - With reduced motion the transform jumps with no travel.
  - `<button aria-pressed>`.
- **Cost.** Toggle about 0.2 KB, camera logic about 1.2 KB (in the renderer).

### Isometric stage primitives

This is not one of the six areas, but every language below depends on it.

- **`iso.js`.** A pure projection `iso(x,y,z) -> [ (x−y)·cos30°, (x+y)·sin30° − z ]` and
  `box()`, `slab()` and `pipe()` builders that return polygons. Each solid gets a top, a left and
  a right face (`--iso-top`, `--iso-left`, `--iso-right`, with one light direction, top-left), a
  1.5 px ink edge on outer silhouettes only, and a flat cast-shadow polygon offset along +x.
  - Do not use `filter: drop-shadow` on anything that moves: the artifact guide says never to
    animate filtered elements.
  - Messages are small solid tokens (a capsule or envelope prism) moving along a drawn conduit
    with `offset-path: path(...)`, `offsetDistance` animated through `element.animate()` (per
    MDN), or a per-frame position along `getPointAtLength()`.
  - Labels are HTML or SVG `<text>` set upright, never skewed onto faces, so they stay readable.
- **Cost.** About 3.5–4.5 KB of JS for the primitives and about 1 KB of CSS for the shading
  tokens. It replaces much of the flat drawing in `sequence.js` (about 5.9 KB), so the net cost
  is small if the sequence renderer is rebuilt on it.

---

## 4. Panels: caption, metrics strip, ledger, inspector

### 4a. Caption

- **Anatomy.**
  - Step name: display, 20 px.
  - Role tag: a small outline badge with the drawn role shape and the word (shadcn `badge`,
    `variant="outline"`).
  - Explanation: text face, 17 px, at most 60 characters a line.
  - Cross-fade of 150 ms on change, with no slide.
- **Accessibility.** The caption container is `aria-live="polite" aria-atomic="true"`. This
  exists and should stay. Avoid a coloured left border, which impeccable refuses above 1 px.
- **Cost.** About 0.6 KB (restyle).

### 4b. Metrics strip

- **What it is.** A `<dl>` row of readouts, for example "Turns 2", "In window 1,840 tokens
  est.", "Cost example $0.004", "Latency example 1.2 s".
  - Label: 13–14 px muted, sentence case.
  - Value: 20 px tabular figures.
  - A delta line under any value that changed: "+412".
- **Changed state.** On change the value's background flashes `--mark` for 600 ms and fades to
  nothing. A **persistent** small drawn caret beside the value stays for the whole step, so the
  state does not depend on motion.
- **Source.** The impeccable craft floor (no hero-metric template, so keep it compact) and the
  ui-ux-pro-max `number-tabular` rule.
- **How to build it.**
  - Each `<div>` has `data-changed`.
  - `.v { font-variant-numeric: tabular-nums; }`.
  - Every estimate and example label is part of the visible text, not hover-only.
  - A hover card on "est." explains the four-characters-per-token rule.
- **Cost.** CSS about 0.9 KB, JS about 0.3 KB.

### 4c. Ledger (event table)

- **What it is.** The text equivalent of the animation (§8.4). Columns: #, time (ms, tabular),
  from → to, kind (drawn swatch shape plus the word), size (tokens, est.), and a one-line
  summary.
- **Source.** shadcn `table` anatomy: Table, Header, Body, Row (`data-state="selected"`), Cell,
  and Caption. Also the artifact guide's `.stack` pattern for phones.
- **How to build it.**
  - A real `<table>` with `<caption class="vh">` and `<th scope="col">`.
  - Opening the inspector uses a `<button>` in the summary cell, not `role=button` on the
    `<tr>`.
  - The current row gets a `--soft` background and a bold number.
  - Future rows are not rendered at all (the ledger "gains one row per event"). A new row enters
    with a 200 ms `--mark` flash.
  - Header: `position: sticky; top: 0`.
  - The table sits in an `overflow-x: auto` wrapper. Below 600 px it switches to the `.stack`
    layout (the cell label comes from the header).
  - **Linked highlighting.** Hovering or focusing a row sets `data-hot` on the matching stage
    token, and the reverse, so the table and the picture prove they are the same data.
  - Font: Red Hat Mono 400 for data cells (fixed widths keep columns aligned), and Instrument Sans at
    wdth 80–87.5 for summaries. The from → to arrow is drawn SVG (§2 craft rule 5).
- **Cost.** CSS about 1.4 KB (exists, restyle). Linking JS about 0.6 KB.

### 4d. Inspector (message detail)

- **What it is.** The actual message behind a ledger row or stage token.
  - **Header:** kind badge, from → to, step and time.
  - **Tabs:** "Annotated" (default) and "Raw".
  - **Dialect switch:** a segmented control listing at least three vendor dialects in
    alphabetical order.
  - **Annotated view:** a JSON tree where every field has a plain note on its right, joined by a
    thin leader line on hover or focus. Nested objects are native `<details>`.
- **Source.**
  - shadcn `tabs` (keyboard: Left and Right, Home and End, automatic activation).
  - shadcn `sheet` (side panel) and `drawer` (bottom sheet with a handle).
  - shadcn `toggle-group` for the dialect switch.
  - shadcn `item` for field rows (ItemContent, Title, Description, Actions).
  - shadcn `message` and `bubble` exist for chat transcripts, but they are chat-app anatomy
    (avatar plus bubble). For a harness course a transcript should look like a log, so do not
    use them.
- **How to build it.**
  - Wide screens (1180 px and up): the inspector is the right column of the stage grid
    (`grid-template-columns: minmax(0,1fr) 360px`), always present, with an empty state (6).
  - Narrow screens: a `<dialog>` styled as a bottom sheet (`margin: auto 0 0; width: 100%;
    max-height: 80dvh`), opened by `showModal()`, closed with Esc, with focus returned to the
    calling row.
  - Tabs: `role="tablist"`, `role="tab"` with `aria-selected` and `aria-controls`, and
    `role="tabpanel"`.
  - Dialect switch: the same radio segmented control as speed (3d).
- **Cost.** CSS about 1.8 KB, JS about 1.6 KB (tabs plus dialog plus leaders; the inspector
  exists at 3.7 KB of source).
- **Resizable split** (shadcn `resizable`: `role="separator"` with `aria-valuenow`, arrow keys
  resize). This is **not recommended**: about 1 KB for little teaching value.

### 4e. What changed

- **What it is.** Added, changed and removed lines with drawn markers: + is a filled square, ~ a
  half square, − an outline square. The marker shapes repeat the kind of change, so colour is
  not the only carrier. Values are in mono.
- **Cost.** About 0.4 KB (restyle).

### 4f. Hover card and tooltip (glossary, metrics, map stops)

- **Source.** shadcn `hover-card` and `tooltip`.
- **How to build it.**
  - `popover="manual"`, shown on `pointerenter` and `focus` after 300 ms and hidden after 150 ms,
    with Esc to dismiss. Positioned in JS (`getBoundingClientRect` plus flip). Content stays
    reachable with the keyboard.
  - `popover="hint"` with `interestfor` and `position-area` exist (MDN, via Context7). They are
    progressive enhancement only, because cross-browser support is incomplete.
  - Tooltip text is never the only place information lives (ui-ux-pro-max `tooltip-keyboard`).
- **Cost.** About 1.2 KB of JS and CSS, shared by every use.

---

## 5. Checks (choose, order, predict, find-the-fault, estimate)

These rules apply to all five forms:

- `<form>` with `<fieldset><legend>`.
- One "Check answer" button.
- The result is announced in `role="status"`, and focus moves to the result heading.
- An explanation sits under *each* option.
- Attempts are unlimited, with a "Try again" that keeps the explanations folded.
- No confetti and no score theatre. "Passed" is a quiet state in the lesson footer and on the
  sidebar mark.

Source for all five: shadcn `field` (FieldSet, Legend, Field, FieldLabel, FieldDescription,
FieldError) and `field-choice-card`.

**Choose one or several.**

- Whole-row choice cards: the label wraps both the native radio or checkbox and a title plus a
  description, as in `field-choice-card`.
- Checked state: `:has(:checked)` with a 1.5 px ink ring.
- After checking, each option shows a drawn check or cross, the word "Correct" or "Not this
  one", and its explanation.
- Cost: CSS about 1 KB (exists, restyle).

**Order the steps.**

- A list of items, each with a grip and **Move up / Move down buttons** as the keyboard and
  screen-reader route. ui-ux-pro-max `keyboard-shortcuts` says to "offer keyboard alternatives
  for drag-and-drop".
- Pointer drag uses Pointer Events with a 4 px threshold (`drag-threshold`). The others reflow
  with FLIP (`element.animate` on transform, 200 ms).
- Announce "Moved 'Run the tool' to position 3 of 5" in a live region.
- Cost: JS about 2.2 KB, CSS about 0.8 KB.

**Predict the next step (the most distinctive check).**

- The stage pauses on a step, and the candidate next moves are drawn **in the scene** as
  translucent ghost tokens on their routes, for example a ghost token model → tool and another
  model → user.
- The learner answers by choosing a ghost on the stage, or the same options in a radio list
  under it. That list is the keyboard and screen-reader route, and it is also the source of
  truth.
- Then the real step plays.
- This turns the check into part of "Watch it run". It also answers anti-goal §6 ("completable
  by pressing Next").
- No modal: impeccable refuses a modal that needs no protected focus.
- Cost: JS about 1.4 KB and CSS about 0.5 KB on top of the renderer.

**Find the fault.**

- The transcript is rendered with the ledger's styles. Each line is an option in a radio group,
  where the native radio is visually hidden and the whole line is the label.
- Selected line: `--soft` background and an ink outline.
- After checking: the right line shows a drawn marker and a note, and a wrong pick shows why it
  is plausible but wrong.
- Cost: about 0.8 KB (reuses the ledger CSS).

**Estimate a number.**

- `<input inputmode="decimal">` inside an input group with a unit suffix ("tokens"; shadcn
  `input-group` with InputGroupAddon `align="inline-end"`), paired with a range slider for coarse
  entry.
- The result is a **number line**: an HTML row with a %-positioned tolerance band, your mark and
  the true mark, each labelled in place. The artifact guide says bars and timelines should be
  HTML rows with % widths.
- The tolerance is stated before answering ("within ±10%").
- Cost: JS about 0.8 KB, CSS about 0.8 KB.

---

## 6. Empty, loading and error states

Source: shadcn `empty` (Empty → Header → Media `variant="icon"` → Title → Description →
Content), `spinner-empty`, `skeleton`, and `alert`. impeccable's floor requires every state. The
artifact guide says "the first view is a designed empty state".

| State | What it shows | Build |
|---|---|---|
| Lesson not written yet | The lesson's stop on the route map (a cropped 1a), its one-line summary if present, its prerequisites as links, and "Nearest written lesson: …" | `<section>` using the Empty anatomy without a big icon blob. About 0.5 KB. |
| Lesson bundle loading | The heading stays (exists). The stage area shows a **skeleton shaped like the stage**: the floor plate outline in `--rule`, with no text bars. It appears only after 150 ms, to avoid a flash. The shimmer is a single sweep under 1.5 s, and static with reduced motion. | About 0.5 KB CSS. |
| Bundle failed | `role="alert"`: "This lesson didn't load (network error). Your progress is safe." plus a **Retry** button (exists: `showError`). | Restyle about 0.3 KB. |
| Storage blocked or corrupt | A one-line `role="status"` note near the progress readout: "Progress isn't being saved in this browser. Everything else works." It never blocks. | About 0.2 KB. |
| Search, no results | "No lesson, step or term matches 'xyz'." plus three glossary suggestions. Uses CommandEmpty. | About 0.2 KB. |
| Ledger before the first event | "No events yet. Press Play or → to start.", with `<kbd>`. | About 0.1 KB. |
| Inspector with nothing selected | "Select a row in the ledger or a message on the stage to see the message itself." | About 0.1 KB. |
| Check not tried | No empty state: the form is its own first view. | n/a |

Spinner (shadcn `spinner`): only inline in a button that is waiting. It is an SVG arc rotating at
0.8 s per turn and a static arc with reduced motion. About 0.2 KB.

**Total for section 6:** about 2.2 KB, about 1 KB of it already present.

---

## 7. Visual languages

All four meet these conditions:

- They keep the six fixed kind colours (user input, model output, tool call, tool result,
  system, error), re-tuned per language, and add a shape for each.
- They follow the host's theme.
- They avoid the blueprint palette.
- Contrast was computed with the WCAG formula for every text pair listed; `tokens.test.js`
  should confirm.

Isometric solids use three shade planes. The plane fills are decorative; the ink edges carry the
3:1 boundary.

### L1. Exploded view (technical-illustration sheet). My pick.

- **World.** The isometric technical illustration of service manuals and assembly sheets. Its
  native home *is* isometric projection, so the stage is in its own world rather than in a
  costume.
- **Colour strategy.**
  - Restrained: white paper, ink, and three neutral greys for the solids.
  - **The only saturated things on screen are the six kinds of message**, so colour equals data
    travelling through the harness.
  - The UI accent is ink itself: black primary buttons.
  - One marker yellow is used only as a highlight slab, behind the current ledger row, a changed
    metric, or selected text.
- **Type (fixed trio).** Barlow Condensed 600 titles, set large and tight. Instrument Sans at
  wdth 100 for prose and 87.5 for every label. Red Hat Mono for wire formats. Callouts on the
  stage are Instrument Sans 600 at wdth 80, set horizontally like the labels on an assembly
  sheet.
- **Surfaces.** No cards. Hairline rules (1 px `--rule`) divide areas. Stage objects carry 1.5 px
  ink silhouettes. Corners are 2 px. Shadows are flat polygons cast to the lower right; there are
  no blur shadows anywhere.
- **Motion character.** "Assembly":
  - Parts slide along the isometric axes.
  - Context-window blocks explode apart and settle.
  - Message tokens travel along drawn conduits at constant speed with short eased ends.
  - The camera eases out (`cubic-bezier(0.16,1,0.3,1)`, 450–600 ms).
  - No bounce.

| Token | Light | Dark |
|---|---|---|
| `--bg` | #FFFFFF | #121418 |
| `--stage` (floor) | #F1F2F4 | #191C21 |
| `--iso-top` / `--iso-left` / `--iso-right` | #FFFFFF / #E3E5E9 / #C9CDD4 | #2A2E35 / #20242A / #171A1E |
| `--ink` | #121418 (18.4 on bg) | #ECEEF1 (15.9) |
| `--muted` | #545A63 (7.0) | #A3A9B2 (7.8) |
| `--rule` | #D5D8DD | #2E333A |
| `--mark` (slab; ink text on it) | #FFE14D (ink 14.2) | #FFE14D at 28% over bg, ink text |
| user / model | #0B67A8 / #A62D86 | #5CB8F5 / #EB86D2 |
| tool call / tool result | #A04B00 / #1D7433 (≥5.2 on stage) | #F5A253 / #6CCB7E |
| system / error | #5B6472 / #CC1F1A | #A3ADBB / #FF6B5E |

**Honest risk.** White, ink and grey can read as plain if the stage illustration is weak. The
whole look depends on the isometric drawing being excellent: true proportions, inner edges and
consistent light.

### L2. Test bench (instrument hardware)

- **World.** Bench instruments and modular synth hardware: anodised panels, engraved labels, a
  few vivid function keys.
- **Colour strategy.** Committed: an aluminium-grey ground owns the page, white panels are
  inset, and one signal orange is used for "the thing that is running now" (the current device
  and the play button). Orange is a fill only, always with ink text and an ink outline, because
  it is 2.6:1 against the ground.
- **Type (fixed trio).** Barlow Condensed 500 for engraved panel labels and readout figures
  (`tnum`, 24 px and up, like instrument digits). Instrument Sans at wdth 75–80 600 for
  small key legends. Red Hat Mono 500 inside the recessed wells.
- **Surfaces.**
  - Panels have 6 px radius.
  - Recessed wells (`inset 0 1px 0 #0000001a`) hold the ledger and code.
  - Raised devices on stage have a soft single-direction shadow (`0 2px 0 var(--iso-right), 0 8px
    16px -8px #0003`), offset and blurred, per impeccable.
- **Motion character.** Mechanical detents:
  - Toggles snap in 120 ms.
  - The scrubber thumb clicks into steps.
  - Message tokens are lit cartridges sliding in slots.
  - The camera is slower and heavier (600 ms).

| Token | Light | Dark |
|---|---|---|
| `--bg` | #E9EAEC | #1A1B1D |
| `--panel` | #FFFFFF | #232528 |
| `--well` | #DADCDF | #141517 |
| `--ink` | #0E0F11 (15.9 on bg) | #EDEEF0 (14.8) |
| `--muted` | #4E535A (6.4) | #A0A5AD (7.0) |
| `--rule` | #C3C6CB | #34373C |
| `--signal` (fill) | #FF5B14 (ink 6.2) | #FF6A26 |
| `--link` | #1F48D6 (5.9) | #7C9BFF (6.6) |

Kinds: reuse the L1 hues, darkened about 5% for the grey ground.

**Honest risk.** This is the closest of the four to the current "faceplate" idea, and to a
well-known hardware brand's look. Orange on graphite in dark mode drifts towards the "black with
amber" look the artifact guide bans.

### L3. Interchange (transit diagram)

- **World.** Metro diagrams and station wayfinding. The home page route map (1a) is the hero, and
  the stage borrows the diagram's discipline: lanes become platforms and messages travel between
  them on 45-degree routes, with isometric platforms raised off the ground.
- **Colour strategy.**
  - Full palette in a disciplined way: ink lines everywhere.
  - **The Core path is the one coloured route** (cobalt), so the most important path is
    literally the line you follow.
  - The kind colours appear only on the stage. User input moves to teal so it does not clash
    with the cobalt.
- **Type (fixed trio).** Barlow Condensed 600 for station and route names, which is how
  condensed grotesks are used on wayfinding signs. Instrument Sans for prose. Red Hat Mono for
  lesson IDs on the map (M05, L05.2) and for wire formats.
- **Surfaces.**
  - Pure white ground.
  - Thick 4–6 px route strokes with round caps.
  - Stations are rounded rectangles with a 3 px ink border.
  - No shadows except under the isometric platforms.
- **Motion character.** Rail-like:
  - Tokens accelerate out of a station and decelerate in (ease-in-out, 500–700 ms per hop).
  - The camera tracks along the line.
  - Stops on the map "light" in sequence when progress loads, a stagger capped at 400 ms in
    total.

| Token | Light | Dark |
|---|---|---|
| `--bg` | #FFFFFF | #111416 |
| `--ink` | #0F1A24 (17.6) | #E9EDF0 (15.7) |
| `--muted` | #4F5B66 (7.0) | #9AA5AF (7.4) |
| `--rule` | #D9DEE3 | #2B3136 |
| `--core-route` | #0B3BE0 (7.7) | #7D97FF (6.8) |
| user (teal) | #007C89 (4.9) | #4FC3CF (8.8) |

The other kinds are as in L1.

**Honest risk.** The "learning journey" trope. Also, two colour systems (the route and the kinds)
must never meet in one view, or §8.4's "colour carries the same meaning" weakens.

### L4. Marker and slate (whiteboard by day, chalkboard by night)

- **World.** The engineer's whiteboard: architecture sketches, boxes and arrows, the system design
  interview. Light is a whiteboard and dark is a slate chalkboard, the same idea at night.
- **Colour strategy.**
  - The six kinds become the marker set (blue, purple, orange, green, grey, red), and **the
    whole stage is drawn in them**.
  - The UI chrome stays ink.
  - The board's aluminium frame (#C9CCCF) edges the stage.
- **Type (fixed trio).** Barlow Condensed 600 for board headings, written large like a marker
  title. Instrument Sans 600 italic at wdth 87.5 for the on-stage annotations: the italic
  supplies the "written beside the drawing" voice without a script face. Red Hat Mono for
  code.
- **Surfaces.**
  - No cards.
  - The stage is a framed board with 2 px radius and a 6 px aluminium edge.
  - Isometric solids are drawn as clean marker outlines with a single flat hatch on the shadow
    plane (`<pattern>` diagonal lines, 0.6 opacity), not filled greys.
  - Strictly no rough.js wobble or sketchy jitter.
- **Motion character.** "Being drawn":
  - Edges and arrows draw on with `stroke-dashoffset` (300–500 ms) when a step introduces them.
  - Tokens then travel.
  - Stepping backward erases with a quick wipe (`clip-path` inset, 200 ms), which is faster than
    the draw, per impeccable's "exit faster than entrance".
  - With reduced motion everything appears drawn.

| Token | Light (board) | Dark (slate) |
|---|---|---|
| `--bg` | #FBFBFA | #22282D |
| `--ink` | #1A1C1E (16.5) | #F1F0EA (13.0) |
| `--muted` | #575C62 (6.5) | #AEB4B9 (7.1) |
| `--frame` | #C9CCCF | #3A4249 |
| user / model | #1F4FD1 / #7B3FB5 | #7FC4FF / #D7A6FF |
| tool call / tool result | #A84C00 / #1E7D3A | #FFB866 / #8FE39B |
| system / error | #5F6670 / #C62828 | #B7BEC5 / #FF8A80 |

**Honest risk.** "Hand-drawn" slides into a whiteboard-app clone or into whimsy. The casual axis
has to stay confined to annotations. The fixed trio has no handwritten face; that is a good
thing here, because it keeps the look from turning sketchy.

**Rejected outright:**

- Blueprint (cyan on blue): the spec and the reference sites.
- Near-black with neon and glow (impeccable cluster; artifact-guide ban).
- Cream paper with a serif and rust: impeccable's cluster, flagged as this model's own rendition
  prior.
- Purple gradients.
- Glass panels.

---

## 8. "AI-generated look" tells to avoid

From impeccable (`craft-floor.md` and `new-work.md`):

- An eyebrow or kicker above a heading. This is a hard ban, and it includes tracked-capital or
  monospace labels such as "PART 2 · MODULE 5".
- Same-size cards (icon + heading + text) as the page structure, and cards inside cards.
- The hero-metric template: a big number, a small label and supporting stats.
- Section numbers 01 / 02 / 03 when the sequence carries no information.
- Gradient text. Glass and blur as decoration. Coloured `border-left` above 1 px on callouts or
  list items. Hard offset shadows (`4px 4px 0`) outside a genuinely neobrutalist world.
- Sparklines, progress rings and soft rounded rectangles standing in for content.
- Monospace as a "technical" costume rather than for code, data or measurement.
- Unicode glyphs or emoji standing in for icons. Icons should be authored SVG with one stroke
  weight.
- Light or dark chosen by category rather than by use scene.
- The same fade-and-rise entrance on every section. Bounce or elastic easing by reflex. Motion
  scattered everywhere instead of one authored moment.
- The three clusters:
  - cream + serif display + terracotta;
  - near-black + one neon accent + glowing edges;
  - broadsheet hairlines + italic display serif + tracked mono labels.
- Training-default faces: Instrument Sans, Space Grotesk, IBM Plex, DM Sans, Inter as display,
  Fraunces, Newsreader and others. The owner has fixed Instrument Sans, so the countermeasure is
  §2's craft: the width axis, distinct weight steps, real figures, drawn arrows and tuned
  measure.
- Browser surfaces left at their defaults: selection, caret, scrollbars, focus ring, underline
  offset, and proportional figures in tables.

From the artifact design guide:

- A coloured word in the headline.
- Accent bars on cards.
- Navy or black with amber or neon.
- Bricolage Grotesque.
- Slogans.
- Theme switches.
- Restated numbers.
- Filler.

From my reading of the current build:

- **Lamp grid as the hero.** It is abstract, and it needs a key to mean anything.
- **A "faceplate" header costume.** The instrument metaphor shows in the chrome, not in the
  content.
- **Every row in the same visual weight.** The home page's 130 rows plus 19 module headings have
  no focal point.
- **Muted "Part N" labels and module IDs** used as quasi-eyebrows in the sidebar and headings.

Watch for these in the rewrite:

- **Copy tells.** "Not X, but Y" constructions. Tricolons. Em-dash chains. Title Case headings.
  Microcopy that explains the obvious ("Click here to continue your learning journey").
- **Shape tells.** Uniform 12–16 px radius with a soft shadow on everything. Pills for every
  label. One generic icon set sprinkled on every heading. Pulsing "live" dots. Gradient-mesh
  backgrounds.
- **Layout tells.** Everything centred, every section the same height and padding, and stats in
  a row of three.

---

## 9. Budget summary

| Area | Strongest candidate | New bytes (approx.) |
|---|---|---|
| Home | Route map (1a) + contents-page list (1c), drop lamp panel | +5.0 KB, −2.5 KB |
| Nav | `<details>` sidebar, `<dialog>` drawer, search palette, breadcrumb popover | +3.7 KB (search is most of it) |
| Typography | Margin notes, annotated listing, browser-surface theming, metric fallbacks | +3.5 KB |
| Stage controls | Toolbar restyle, segmented scrubber, link chips, radio speed, follow camera | +3.4 KB |
| Isometric primitives | `iso.js` + shading tokens | +4.5–5.5 KB, offset by rebuilding `sequence.js` |
| Panels | Caption, metrics, ledger linking, inspector tabs/sheet, hover card | +4.5 KB |
| Checks | Order (keyboard + drag), predict-in-scene, find-fault, estimate number line | +7 KB |
| States | Empty, skeleton, alerts, spinner | +1.2 KB |
| **Total** | | **about +33 KB gross, about +28 KB net** |

That is more than the 23.5 KB of headroom. It fits comfortably if the build strips comments and
indentation (about +31 KB headroom) and the dark tokens move to `light-dark()` (about +1.5 KB).
Without those, the order and predict checks would have to move into the per-lesson bundles,
which have their own 60 KB budget and load only when a lesson that uses them opens.
