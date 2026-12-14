# Agent harness course: design

Date: 2026-12-13. Status: approved by the owner on 2026-12-13. Changes made after approval are
listed in section 17.
Companion file: `docs/syllabus.md` (the 130 lessons).

Statements marked **(my call)** are choices the author of this document made and the owner has
not yet confirmed. Everything under "Decisions the owner made" is theirs.

## 1. Intent

The owner is a working software engineer who wants to learn AI agents and agent harness
engineering properly: from what a model call is, through every part of the harness, to running
agent systems in production, with the main frameworks included.

They learn well from two kinds of material and want both in one place:

- Step-through animated explainers, where you watch a system work one event at a time. Their
  references are the Protocol Explorer site (protocol-explorer-alpha.vercel.app) and Designed to
  Scale (designedtoscale.app).
- A thorough, plainly written course. Their reference is a 72-lesson system design course they
  built earlier as a claude.ai artifact.

The course is for their own study first. They chose to keep it vendor-neutral so that it stays
open: it should be shareable with other engineers without reading as one vendor's material.

## 2. What the references taught us

Full reports were produced by research agents on 2026-12-13 and are saved in `research/recon/`:
`system-design-course.md`, `protocol-explorer.md`, `designed-to-scale.md` and
`landscape-2026-12.md`. The system design course itself is the owner's artifact at
https://claude.ai/artifact/51S96rxmSMhWTByjMkDZyv and can be read with the artifact tools; it is
the reference for voice and depth (section 7.4). The points that shape this design:

**System design course (the owner's own).** One data-driven template made 72 uniform lessons cheap
to write. Its limits: a single diagram idiom (boxes on a grid with a moving dot) used for every
topic, labs in only 5 of 72 lessons, recall-only quizzes that are not scored or stored, no code,
no links between lessons, and one 530 KB file that is 90% lesson text.

**Protocol Explorer.** One stage and one set of controls for all 39 lessons. Every event is shown
three ways at once: moving on the diagram, as a row appended to a capture table, and in a short
caption. Any row opens to a field-by-field decode. Values are concrete and plausible throughout.
Limits: no exercises, no learner-controlled what-ifs, no deep links, one happy path per topic, and
a stage that only suits message passing.

**Designed to Scale.** Same family, with additions: continuous traffic at a set rate so load is
visible, a strip of metric chips that update per step, a "what changed" list per step, state drawn
on the nodes (fill gauges, down states), steps tagged by role (problem, technique, solution,
trade-off, insight), named steps, a link per step, and step-level search. Each step is a complete
declarative scene and the engine animates the difference. Limits: metrics are authored constants,
nothing is adjustable, nodes cannot be opened, completion means reaching the last step. Only 3 of
its 40 lessons are free; the analysis covers those plus its source.

**Both sites** are plain JavaScript with inline SVG and no framework or animation library, and
both keep lessons as data drawn by one engine.

**Landscape scan (December 2026).** Supplied the vocabulary (framework, runtime, harness), topic
gaps now in the syllabus, a framework table, protocol status, benchmark status, and a set of
production incidents. About a third of its claims came from search summaries that were not opened.
Nothing from it is treated as verified until the lesson that uses it is researched (section 12).

## 3. Decisions the owner made

1. **Delivery.** A multi-file claude.ai artifact, with the source in a local folder under git.
   The animations must be rich and interactive.
2. **Code.** A companion repository in Python that the learner can run.
3. **Vendor stance.** Neutral.
4. **Size.** All 130 lessons, arranged in a hierarchy.
5. **Starting point.** Begin with the foundations as planned. Part 1 stays in full.
6. **Labs.** Scripted simulations only. Live model calls from the course are out for now; whether
   the artifact runtime allows them is to be checked later.

## 4. Goals

- Teach the 130 lessons in `docs/syllabus.md`: 6 parts, 19 modules.
- Give every lesson an animated, steppable stage chosen to fit the topic, with synced views of
  the same run.
- Make the learner act: what-if switches, labs with adjustable inputs, and checks that require
  thinking. A lesson counts as done when its check is passed.
- Tie concepts to running code through a Python harness the learner grows from one model call to
  a deployable service.
- Cover production engineering in every lesson: failure modes, cost, trade-offs, and how to
  detect the problem.
- Stay current-able: facts that date quickly are isolated so they can be refreshed without
  rewriting lessons.

## 5. Non-goals

- Live model calls from the course page.
- Accounts, or progress that follows the learner across devices.
- Translations.
- A full tutorial for each framework. Frameworks are compared and mapped to concepts.
- Model training, fine-tuning or ML theory.
- Video or audio narration.
- A phone-first layout. The course must be usable at phone width and is tuned for a laptop.

## 6. Anti-goals

The course has failed, even if it works, when any of these is true:

- Topics are forced into one diagram idiom that does not fit them.
- A learner can complete it passively by pressing Next.
- An animation moves without teaching anything a still picture would not.
- Illustrative numbers are presented as measurements. Every number is either sourced or labelled
  as an example.
- A dated fact about a product, a version or a benchmark is written as if it were permanent.
- It reads as one vendor's course.
- Lesson code differs from code that actually runs.
- The source collapses back into one giant file.
- It copies text, artwork or layout from the reference sites. Patterns are borrowed; nothing else.

## 7. The course

### 7.1 Hierarchy

**(my call: this is how "all 130 with hierarchy" is read.)** The hierarchy has three parts.

- **Structure:** part, module, lesson, step. Parts and modules are in the syllabus.
- **Tiers:** every lesson is Core (64), Depth (45) or Specialist (21). Core is a complete course
  on its own. The home page and sidebar can filter by tier, and progress is reported for the Core
  path first, then overall.
- **Prerequisites:** each lesson lists the lessons it depends on. The course shows them and warns,
  without blocking, when one is not done.

### 7.2 Thesis and through-line

An agent is a model plus a harness. The course follows one running agent and exposes one more
layer of its harness in each module. One recurring scenario is used wherever it fits **(my
call)**: an agent working in a small code repository, because it exercises tools, context,
permissions, sub-agents and evals naturally. Modules whose topic does not fit (voice, support,
payments) use their own scenario.

### 7.3 Lesson template

Every lesson has these sections, in this order. A section may be omitted only where the syllabus
marks it as not applicable (for example, no build step).

1. **The problem.** A concrete failure this piece of the harness exists to prevent.
2. **Watch it run.** The stage (section 8), with caption, metrics strip and what-changed list.
3. **Under the hood.** The actual messages and the code, highlighted in sync with the stage.
4. **Try it.** A what-if switch or a lab.
5. **In production.** Failure modes, numbers, trade-offs, and a real incident where a
   primary-sourced one exists.
6. **In the frameworks.** How at least three frameworks from different vendors express the idea,
   each entry dated.
7. **Check.** See section 8.5.
8. **Build step.** What this lesson adds to the companion harness, with the command to run it.

Each lesson also carries: a one-sentence summary, tier, minutes, prerequisites, key terms (which
feed the glossary) and a source list with links.

Lessons run 7 to 12 minutes and 6 to 10 steps.

### 7.4 Voice

Plain, declarative, concrete numbers, no hype, honest about trade-offs. Terms are defined when
first used. This matches the system design course, which the owner named as the standard for
"informative".

### 7.5 Vendor neutrality

**(my call on how neutrality is carried out.)**

- Lessons use neutral names (tool call, instruction file, sub-agent). A glossary table maps each
  neutral term to each vendor's name for it.
- Wherever a wire format is shown, the inspector offers a dialect switch across at least three
  provider APIs. No dialect is the default; the last one chosen is remembered.
- "In the frameworks" always shows at least three entries from different vendors, in
  alphabetical order.
- Framework and teardown lessons are ordered alphabetically and written to one shared template so
  none gets more depth by default.
- The companion harness runs against any of several providers and against none (section 9).
- Source lists draw on more than one organisation per topic where sources exist.

### 7.6 Reference pages

Glossary (generated from key terms, with the vendor-term mapping), a "numbers to know" page
(token prices, context sizes, latency figures, all dated and sourced), a framework map, and a
sources page.

## 8. Stages, panels, labs and checks

### 8.1 One player

Every stage is driven by one shared player: step back and forward, play and pause, speed, replay
step, named and clickable step dots, full keyboard control, and a link for every step. The learner
learns the controls once.

### 8.2 Steps are states

Each step declares the complete scene state. The engine animates the difference between the
previous state and the new one. Jumping to any step, or stepping backward, therefore needs no
replay. Within a step, an ordered list of events (a message travelling, a block being added)
plays in sequence.

Every step has: a name, a role tag (problem, technique, solution, trade-off, insight), a caption,
metric values, and the events that occur in it. The what-changed list is computed from the state
difference and can be overridden by the author.

### 8.3 Stage renderers

Six renderers. In "Watch it run" a lesson uses one as its main stage and may place a second beside
it. "Under the hood" has its own code view and inspector. All of them follow the same step and
event clock, so highlighting a line of code and moving a message on the stage happen together.

| Renderer | Shows | Used for |
|---|---|---|
| sequence | Lanes with messages travelling between them | The loop, tool calls, protocol exchanges, handoffs |
| window | The context window as a stack of blocks with sizes, a fill gauge and cache boundaries | Context growth, compaction, caching, tool-result size |
| graph | Nodes and edges with state on the nodes; one-shot packets or continuous flows at a rate; grid, tree and left-to-right layouts | Architecture, decision flows, agent trees, fleets under load |
| timeline | Lanes with bars over time | Parallel calls, trace spans, latency, checkpoints |
| chart | Line, area and bar charts with a marker that moves per step | Cost curves, cache savings, eval variance |
| code | Source with lines highlighted and diffs shown per step | The build track |

### 8.4 Panels

Panels sit beside or below a stage and stay in sync with it.

- **Caption.** Step name, role tag and a short explanation.
- **Metrics strip.** Chips such as turns, tokens in window, cost and latency. Chips that changed
  on this step are marked.
- **What changed.** Added, changed and removed lines for the step.
- **Ledger.** A table that gains one row per event (who, to whom, kind, size, time). It is the
  text equivalent of the animation and the entry point to the inspector.
- **Inspector.** The actual message or state behind a ledger row or a stage element, with a plain
  note on each field and the dialect switch.

Colour carries the same meaning in every renderer and panel: one fixed colour each for user input,
model output, tool call, tool result, system content and error.

### 8.5 What-ifs, labs and checks

- **What-if switch.** A control on a stage that swaps in an authored alternative run, for example
  "fail the tool" or "deny the permission". Every Core lesson has at least one, or a lab.
- **Lab.** Adjustable inputs driving a small deterministic model written as a pure function, with
  the stage or a chart redrawing as inputs change. Target: at least 40 across the course. Examples
  are listed in the syllabus. Every lab states what its model simplifies.
- **Check.** Several question forms, chosen per lesson:
  - choose one or several, with an explanation after answering
  - put the steps in order
  - predict the next step: the stage pauses and asks what happens next
  - find the fault: click the line in a transcript where the run went wrong
  - estimate a number within a tolerance

  A lesson is done when its check is passed. Attempts are unlimited. Results are stored.

All labs and stages are scripted and deterministic. Randomness, where a lab needs it (eval
variance), uses a seeded generator.

### 8.6 Motion

User-driven, never looping without the learner starting it, except continuous flows on a graph
stage, which can be paused. `prefers-reduced-motion` is honoured: state changes apply without
travel animation. Animation uses SVG, `requestAnimationFrame` and the Web Animations API.

### 8.7 Look

**(my call, to be judged at the vertical slice.)** The course gets its own identity and does not
imitate the isometric blueprint look of the two reference sites. Direction: flat, precise
instrument-panel drawing; one display face, one text face, one monospace face for wire formats and
code; light and dark themes built from tokens. The builder proposes the concrete design in the
slice and the owner judges it there.

## 9. Companion harness

- **Language and tooling.** Python 3.12 or later, managed with `uv`, tested with `pytest`.
- **Location (my call).** The same repository as the course, under `harness/`.
- **Stages.** v0 to v10, as listed in the syllabus. Each stage is a complete, runnable snapshot in
  its own folder, so a learner can read one stage whole or diff two adjacent stages. Each stage
  stays small enough to read in one sitting.
- **Providers.** A thin adapter interface with implementations for at least three hosted provider
  APIs and one for OpenAI-compatible local endpoints. Adapters are written against the HTTP APIs
  **(my call)** so the wire format the lessons teach is visible in the code. The builder verifies
  each adapter against the provider's current documentation when writing it.
- **Scripted provider.** A provider that replays responses from fixture files. With it, every
  stage and every test runs offline, without an API key and with the same result each time. It is
  the default.
- **Where fixtures come from (my call, pending the owner's answer on keys).** A fixture is either
  recorded from a real provider with a small recording tool, or written by hand in the same
  format. Each fixture file says which. Hand-written fixtures are examples and are labelled as
  such wherever a lesson shows them. Recording and live adapter tests run only when the matching
  API key is present in the environment; without a key they are skipped and the README lists that
  adapter as unverified. The plan must not assume any key exists or that any money may be spent
  until the owner says so.
- **Trace format.** The harness writes each run as a JSONL trace of typed events (model request,
  model response, tool call, tool result, compaction, permission decision, sub-agent start and
  end, and so on). The course's stage scripts use the same event vocabulary, so a lesson's run and
  a real run have the same shape.
- **One source of code.** Code shown in lessons is extracted from the harness folders at build
  time by named regions. Lesson code is never typed separately.
- **Pieces before stages.** Where a lesson is written before its harness stage exists, its code
  comes from a standalone, tested piece (for example a compaction function or a permission rule
  matcher) under `harness/pieces/`. When the stage is built it absorbs the piece and the lesson's
  regions are repointed. The lesson's build step says which stage the piece lands in.
- **Safety.** From v2 onward the tools can read files and run commands. Until permissions and the
  sandbox arrive in v8, tools are confined to a throwaway workspace directory and command
  execution is limited to an allowlist. The harness README says so.
- **Later, not in the first plans.** A page in the course that loads a trace file produced by the
  learner's own harness and plays it on the stage. It needs no live calls and fits decision 6, but
  it is not required for any lesson.

## 10. Technical shape

### 10.1 Repository layout (my call)

```
course/
  src/        engine, renderers, panels, labs, styles (plain JavaScript and CSS)
  lessons/    one folder per module, one source file per lesson
  volatile/   dated facts: framework entries, versions, prices, benchmark figures
  build/      the build script
  dist/       build output; this is what gets published
harness/      the companion harness (section 9)
research/     one brief per module with its sources
docs/         this design, the syllabus, plans
```

### 10.2 Lesson source format (my call)

One Markdown file per lesson with YAML front matter for metadata, prose sections in Markdown, and
fenced data blocks for stage scripts, labs and checks. The build script, written in Python so the
repository has one toolchain, does the following:

- validates every lesson against a schema, including that prerequisites, glossary terms, lab names
  and code regions exist
- renders Markdown to HTML and highlights code at build time
- pulls code regions from `harness/`
- emits one JSON bundle per lesson, a course index (titles, tiers, prerequisites for all
  lessons), a step-level search index, the glossary and the page shell into `course/dist/`
- reports sizes against budgets and fails the build when one is exceeded

Budgets, in uncompressed bytes: each lesson bundle under 60 KB, the course index under 100 KB, the
page shell with the engine under 200 KB. These are starting figures. The vertical slice measures
real lessons and the owner is told if a budget has to move.

### 10.3 Runtime

Plain JavaScript modules, inline SVG, CSS custom properties. No framework and no runtime library.
The page shell loads the engine and the course index; a lesson's bundle is fetched from the
artifact's own files when the lesson is opened, and the search index on first search. Each renderer implements one interface: mount into an element with a scene, apply a step
state with or without animation, and tear down.

Lab models are pure functions with unit tests, run with Node's built-in test runner and no
packages.

### 10.4 Artifact constraints that shape the build

From the artifact publishing rules read on 2026-12-13:

- The page may load its own files by relative path. Requests to other hosts are blocked. Fonts may
  come from Google Fonts or the allowed CDNs.
- Only a plain `#name` survives in the URL: letters, digits and hyphens. Routes are therefore
  `#<lesson-slug>` and `#<lesson-slug>-s<step>`, and avoid the reserved names.
- `localStorage` works per browser and may throw. Progress and preferences are stored there under
  a versioned key, wrapped in try/catch, and the course works without it.
- No downloads, clipboard reads, `alert` or `window.open`. File inputs work.
- The theme arrives as `data-theme` on the root element or through `prefers-color-scheme`. Both
  are supported.
- A publish call carries at most 256 files. The build stays far below that.

Unverified, to be settled in the vertical slice: whether `<script type="module">` with relative
imports loads inside the artifact frame. If it does not, the build concatenates the engine into
one classic script. Lesson source and the renderer interface are unaffected either way.

### 10.5 Navigation and state

- Home: the course map by part and module with tier filter, Core-path progress, overall progress,
  and a "continue" button.
- Sidebar: parts, modules, lessons with done marks; collapses to a drawer on narrow screens.
- Search palette over lessons, steps and glossary terms; results open at the step.
- Lesson pager, prerequisites shown at the top, "next in Core path" at the end.
- Stored per browser: lessons passed, last position, theme, speed, dialect.

### 10.6 Accessibility

Full keyboard operation, visible focus, captions announced through a live region, the ledger as a
text equivalent for every animation, reduced-motion support, and colour never the only carrier of
a state (state also has a label or a shape).

## 11. Approaches considered

**Where the course runs**

| Approach | Trade-off |
|---|---|
| One-file artifact, like the system design course | Simplest to publish. Already at 530 KB for 72 simpler lessons; 130 richer ones would be unmanageable to edit and too large for the artifact read tools. |
| Standalone site with a framework and a host | Free choice of libraries and a normal build. Needs hosting and a heavier toolchain, and neither reference site needed a framework to get its animations. |
| **Multi-file artifact, source in git, static build (chosen by the owner)** | Private by default, no hosting, source is reviewable and testable, and the static output can be hosted elsewhere later. Works within the artifact's content rules. |

**How lessons are authored**

| Approach | Trade-off |
|---|---|
| JavaScript data calls with HTML in template strings, as before | No build. No validation, awkward escaping, poor diffs. |
| One JSON file per lesson | Strict and easy to validate. Long prose inside JSON strings is hard to read and review. |
| **Markdown with front matter and fenced data blocks, compiled by a build script (my call)** | Readable in review, validated, code pulled from the harness. Needs a build step. |

**How animation is produced**

| Approach | Trade-off |
|---|---|
| One generic box-and-arrow engine | Cheap. This is the main weakness of the previous course. |
| A bespoke animation per lesson | Best fit per topic. Does not scale to 130 lessons or stay consistent. |
| **Six renderers and shared panels, driven by declarative step states (my call)** | Each topic gets a fitting stage, authors write data, the learner sees one set of controls. Renderer work is front-loaded. |

## 12. How content gets written and kept honest

Per module:

1. A research agent writes a brief in `research/` from primary sources, each with a URL and date,
   and marks which claims it verified by opening the source.
2. Lessons are written from the brief. A claim with no opened source is either checked or cut.
3. A separate reviewer agent fact-checks the lessons against the brief's sources and the build
   output, and reports claims it could not confirm.
4. The owner reviews the rendered module.

Facts that date quickly (versions, product features, prices, benchmark scores, framework status)
live only in `course/volatile/`, each with a date and a source. Lessons reference them by key.
The rendered course shows the date beside each one. Refreshing the course means editing those
files.

Incidents are told as real only when a primary source exists; otherwise they are labelled as
illustrative.

## 13. Order of work

This is several projects that depend on one another: the engine, the content, and the harness.
They are built in phases, and each phase gets its own implementation plan. The first plan covers
phase 1 only.

1. **Vertical slice.** Repository and build pipeline; page shell, player, navigation, progress;
   four renderers (sequence, window, graph, code) and all five panels including the dialect
   switch; published as a new artifact. Four lessons, each complete against the template in
   section 7.3:
   - 01.3 Tool calls on the wire (sequence, inspector, dialects; harness v0)
   - 02.2 From one call to a loop (sequence and window; what-if "fail a tool"; harness v1)
   - 04.5 Compaction (window; the context budget lab; code from a standalone compaction piece)
   - 10.2 Allow and deny rules (graph as a decision flow; the rules lab; code from a standalone
     rule-matcher piece)

   That is one what-if switch, two labs and at least two check forms. The harness has v0 and v1
   with the scripted provider, plus the two pieces. One hosted adapter is included only if the
   owner supplies a key for it. The owner judges the feel, the look and the lesson depth before
   anything else is written.
2. **Parts 1 and 2**, the remaining renderers (timeline, chart), the remaining provider adapters,
   harness v2 to v4.
3. **Parts 3 and 4**, harness v5 to v8.
4. **Part 5**, harness v9 and v10.
5. **Part 6**, with fresh research, because it dates fastest.

The vertical slice exists to test the risky assumptions early: that the artifact runtime carries a
multi-file engine, that six renderers on one player feel coherent, and that the lesson template
holds at the depth the owner wants.

## 14. Left to the builder

- The concrete visual design, within section 8.7, shown in the slice.
- Layout algorithms and internals of each renderer.
- The exact schema of lesson files and trace events, provided sections 8.2 and 9 hold.
- Which three hosted providers the adapters cover, and the default local endpoint.
- Internal module structure of the engine and the harness.
- The course's name. "Agent harness course" is a working title; the owner may name it at any time.

## 15. Provider keys

Answered by the owner on 2026-12-13: there are no provider API keys at the moment. Until that
changes, nothing in the build calls a model provider or spends money. The model's replies in every
lesson run are hand-written fixtures, labelled as such in the course. Hosted adapters, when they
are written, ship unverified against the live APIs and say so.

## 16. Open items for later

- Whether the artifact runtime can make live model calls, and whether any lab should use them
  (owner's decision 6).
- Whether progress should move to storage that follows the learner across devices.
- The "play your own trace" page (section 9).

## 17. Changes after approval

Made on 2026-12-13 while writing the first implementation plan. Each is flagged to the owner.

1. **Phase 1 is built under two plans.** The first plan ends when one complete lesson (02.2) is
   published, so the owner can judge the feel and the look before the other three slice lessons
   are built. The second plan finishes the slice and is written after that review.
2. **Harness stages share plumbing.** Section 9 says each stage is a complete snapshot in its own
   folder. Refined: each stage folder holds all of that stage's teaching code and runs on its own,
   and imports unchanging plumbing (message types, the scripted provider, the trace writer) from
   `harness/shared/`. Copying that plumbing into eleven folders would make every fix an
   eleven-file change and add nothing to read.
3. **The inspector opens on the course's own neutral format.** Section 7.5 says no dialect is the
   default. Made concrete: the first tab shows the event in the course's neutral vocabulary, and
   the provider dialects follow as further tabs in alphabetical order. The last tab chosen is
   remembered.
4. **Lesson runs come from the harness.** Where a lesson's run is backed by harness code, the
   stage plays the trace file the harness itself wrote from a fixture, and the lesson only groups
   those events into steps and captions them. Token counts in such runs are computed by the
   harness with a stated estimate of four characters per token.

Made on 2026-12-14 from the owner's decisions after reviewing the first lesson and the redesign
research. They are implemented by `docs/superpowers/plans/2026-12-14-strip-board.md`; the
sections named below are not rewritten, this list overrides them where they differ.

5. **The look is the Strip Board.** The harness is a board in three-quarter perspective (CSS 3D
   on HTML); every message is a printed strip with a kind code (USR, MDL, CALL, RSLT, SYS, ERR);
   the context window is the rack, the model a slot that reads a copied bundle and wipes, the
   tool a printer; stations the step touches are lit and the others dim, as state. This settles
   section 8.7's "builder proposes the concrete design". Consequences in the plan: section 8.4's
   metrics strip moves onto the stations' name plates and the "what changed" list is dropped
   (new strips are marked instead); the inspector opens as the turned-over back of a ledger row,
   keeping the neutral-format tab of entry 3; section 10.5's sidebar becomes a drawer at every
   width, and the home page is the strip-board course map plus the plain lesson list.
6. **Section 8.7 stays as written.** The board is not isometric and does not take the reference
   sites' blueprint look; no change to 8.7 beyond entry 5.
7. **A new renderer, `board`.** Section 8.3's table gains `board`, which replaces `sequence` and
   `window` on the lesson stage; the plan retires those two, and later renderers (graph,
   timeline, chart, code) will be drawn in the board's language. No `Run` or `StepSnap` field is
   added: the board derives everything (for example a request's bundle, the leading window
   blocks that sum to its `tokens_in`) from existing snapshots. The build accepts exactly the
   renderer names the runtime registers.
8. **Size.** Section 10.2's budgets are unchanged, including 200,000 bytes for the page shell
   with the engine, now measured on a build that strips comments and whitespace from JavaScript
   and CSS. If the shell still exceeds it, the owner is asked.
9. **Stage keys.** Section 8.1's "full keyboard control" and 10.6 are refined: stage keys act
   only when focus is inside the stage or the stage is at least 30 percent visible; otherwise
   the page keeps them and Space scrolls. Keys never act in form fields, Space never on a focused
   button or link, and scrollers that own their arrow keys keep them.
10. **Lesson length.** Section 7.3's template stays, and lessons are shorter than 02.2's first
    version (about 2,800 words), including everything important, written concisely. About 1,500
    to 2,000 words is a guide, not a cap.
11. **v0 on a tool-call reply.** Section 9's trace format: `run.end` may carry the reason
    `tool_call`, meaning the run ended on a reply asking for a tool call the stage does not run.
    v0 ends there and shows the requested call unanswered instead of failing.
12. **Fonts, name and themes are fixed.** "Agent harness course"; Barlow Condensed, Instrument
    Sans (with its width axis) and Red Hat Mono. Section 14's open name and section 8.7's open
    faces are closed. Light and dark get equal care and follow the host: colours are
    `light-dark()` tokens with `color-scheme`, and a host `data-theme` (section 10.4) only sets
    the scheme. There is no theme switch, so section 10.5 no longer stores a theme.
13. **Reviews are coarse.** Only blockers and should-fix findings go back to a builder; nits are
    logged; a small fix is checked from its diff and tests, and only a fix that changes logic is
    reviewed again. This is process; no section of this design changes.
