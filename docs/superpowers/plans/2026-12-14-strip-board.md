# Strip Board Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the course's look, stage and pages in the owner's chosen Strip Board design, fix the six known issues from the first plan's review, and bring lesson 02.2 to the shorter length the owner asked for, ending at a stop before publishing.

**Architecture:** The pipeline, the harness, `compileRun`, the player, the router and the store stay. One new renderer, `board`, replaces `sequence` and `window`: a pure `board.layout.js` derives everything the board shows from existing `Run` snapshots, and a thin `board.js` applies it to HTML in CSS three-quarter perspective, state first and motion second. The stage host, ledger, lesson page and home are rebuilt around it; the bundler gains a comment-and-whitespace minifier so the shell stays under 200,000 bytes.

**Tech Stack:** Python 3.12+, uv, pytest, markdown-it-py, PyYAML, Pygments, jsonschema. Plain JavaScript (ES modules in source, one classic script in the build), HTML with CSS 3D transforms, inline SVG, Web Animations API, IntersectionObserver, CSS custom properties with `light-dark()`. Node 22 built-in test runner with no packages.

**Spec:** `docs/superpowers/specs/2026-12-13-agent-harness-course-design.md`; section 17 entries 5 to 13 record the owner's decisions this plan implements. Binding brief: `docs/KICKOFF-strip-board.md`. Visual and behavioural target: `design/mockups/strip-board/` (`README.md` first). Earlier plan, whose contracts this one updates: `docs/superpowers/plans/2026-12-13-first-lesson-end-to-end.md`.

**Scope:** Tasks 1 to 17. It ends at an owner review before publishing. Not in scope: the other three slice lessons (01.3, 04.5, 10.2), provider dialects, labs, the graph renderer, search and the glossary page; they move to the next plan.

## Global Constraints

Carried over from the first plan unless marked new or changed.

- Python 3.12 or later, managed with `uv`, tested with `pytest`. Before using any library, tool or Web API (uv, pytest, markdown-it-py, PyYAML, Pygments, jsonschema, Node's test runner, IntersectionObserver, `light-dark()`, `color-scheme`, CSS 3D transforms, Web Animations API, Google Fonts css2), look it up with Context7.
- The course runtime uses no framework and no runtime library. JavaScript tests use `node --test` and no packages.
- No code calls a model provider or needs an API key. The scripted provider is the only provider.
- Vendor-neutral wording everywhere: tool call, tool result, instruction file, sub-agent. No vendor's product is the default example.
- Every number shown to a learner is produced by harness code, sourced with a link, or labelled as an example. Token counts are estimates at four characters per token and the course says so ("est.").
- Code shown in a lesson comes only from named regions in `harness/`.
- Dated facts live only in `course/volatile/`, each with `as_of` and `source`.
- A lesson has 6 to 10 steps and takes 7 to 12 minutes. "In the frameworks" shows at least three entries from different vendors, in alphabetical order by name.
- **Changed, lesson length:** a lesson keeps 02.2's section template and includes everything important, written concisely; about 1,500 to 2,000 learner-facing words is the guide, not a cap.
- **Changed, size:** budgets in uncompressed bytes are unchanged: each lesson bundle under 60,000; `data/index.json` under 100,000; `index.html` + `app.js` + `styles.css` together under 200,000, measured on the minified build. The build strips comments and whitespace from JS and CSS (Task 2). Every UI task reports the shell size. If a task would take the shell to 200,000 or more, the worker stops and the coordinator asks the owner.
- Routes are `#home`, `#<slug>` and `#<slug>-s<n>`. A slug matches `^[a-z0-9]+(-[a-z0-9]+)*$`, does not end in `-s<digits>`, and is none of: `settings`, `sidebar`, `customize`, `upgrade`, `downloads`, or anything starting `comment-`.
- **New:** the hash belongs to the router. In-page navigation (section index, term links, "turn over") uses buttons and `scrollIntoView`, never `href="#…"` other than a route.
- Browser storage: one `localStorage` key, `ahc-v1`, always inside try/catch; the stored shape is unchanged. The course works with storage missing, throwing or corrupt.
- Never use `alert`, `confirm`, `prompt`, `window.open`, downloads, or requests to other hosts. Fonts come from Google Fonts.
- **Changed, themes:** every colour token is `light-dark(<light>, <dark>)` in one `:root` block that sets `color-scheme: light dark`. Two rules, `:root[data-theme="light"] { color-scheme: light; }` and `:root[data-theme="dark"] { color-scheme: dark; }`, stay only because the artifact host may deliver its theme as `data-theme` (spec 10.4); they set nothing else. No theme switch and no stored theme. Light and dark get equal care.
- **New, fonts and name:** "Agent harness course". Barlow Condensed (600 titles and plates, 500 readouts), Instrument Sans with its width axis (100 for prose, 87.5 for chrome, 80 in tight table cells), Red Hat Mono 400/500 only for code, fields and token counts, with `font-variant-ligatures: no-contextual` in wire-format views. Tabular figures wherever numbers change. No tracked capitals, no eyebrows.
- **New, glyphs:** no `→` or `≈` reaches a learner (built `app.js`, `styles.css`, lesson bundles). Arrows are drawn inline SVG with a visually hidden "to"; ranges read "lines 3 to 4"; estimates say "est." or "about". Key names are words in `<kbd>` (Left, Right, Space).
- Motion is started by the learner. With `prefers-reduced-motion: reduce`, state changes apply with no travel animation.
- Six colour roles mean the same thing everywhere: user, model, tool call, tool result, system, error. Every strip also carries its printed code (USR, MDL, CALL, RSLT, SYS, ERR), so state is never carried by colour alone.
- **New, design rule 8.7 stays:** the board is CSS perspective on HTML, not an isometric drawing.
- **New, renderers:** the runtime registers exactly the renderers the build accepts (today only `board`); a test holds the two lists equal.
- **New, stage keys:** stage keys act only when focus is inside the stage (its view, controls or ledger) or the stage's view is at least 30 percent visible (IntersectionObserver); otherwise the page keeps them and Space scrolls. Keys never act in form fields or with a modifier; Space never acts on a focused button, link or summary; a focused element with `data-own-keys` keeps its arrows.
- **New, the reference design is a target, not code:** do not ship its checking hooks (`?theme=`, `?motion=`, `#s4`, `window.__board`, `data-motion`), its sample progress, or any of its files without the tests this plan gives.
- Nothing is copied from protocol-explorer-alpha.vercel.app or designedtoscale.app.
- Renderers follow "state first, motion second": `apply()` cancels running motion, sets the final DOM for the snapshot synchronously, then may animate. Final state is never set in a `finish` handler.
- Git: commit after each task under the configured git user, with the commit message the task gives, and **no `Co-Authored-By` or any other attribution trailer**. Never push, never open a pull request, never merge into `main`.

## Review Focus

Failure modes most likely to bite a learner or the owner. Each has a test or a named check in the task given.

1. Pressing Next, a chip or a number key repeatedly while motion runs: the board, ledger, code listing and caption must show exactly the current step's snapshot. (Task 8 Step 6, Task 9 Step 6, Task 17 Step 4)
2. The harness asks the scripted provider for more replies than the fixture holds: a clear message naming the fixture and the count. (Unchanged; first plan Tasks 3 and 5. Task 4 adds the `tool_call` stop to v0 without a crash.)
3. A stale or mistyped link: unknown slug, step past the end, unwritten lesson. Home or a clamped step, never a blank page. (Task 17 Step 4)
4. Storage missing, throwing, corrupt or older: the course runs and keeps progress in memory. (Unchanged store; Task 3 and Task 14 reuse it.)
5. A lesson bundle fails to load: a visible message with Retry, and the Lessons drawer still works. (Task 14 Step 6)
6. **The key rule:** Space with the stage off screen scrolls the page and does not play; with the stage on screen it plays and the page does not scroll; keys in form fields, on focused buttons and in `data-own-keys` scrollers behave as the browser does. (Task 5 Steps 1 and 6)
7. **Narrow screens:** at a 400 × 800 viewport, for every step of both runs, the board's five stations (pad, rack, slot, printer, lamp) fit inside one viewport-height box, the rack shows the newest strips with an overflow count, and nothing overflows sideways. (Task 11 Steps 1 and 6)
8. **Minifier correctness:** strings, template literals (multi-line and nested), regex literals (with `/` inside a class or escaped), URLs and `/* */` inside strings, and `i++ / 2` all survive minification; the whole JavaScript suite passes on minified sources. (Task 2 Step 1)
9. **The board never shows a state the snapshot does not hold:** rack strips equal `snap.window.blocks`; the slot reads only between a request and its response, and its bundle sums to the request's `tokens_in`; the lamp shows STOP once `run.end` is reached, including a run that ends on a tool call or the turn limit; plate numbers equal `snap.metrics`; a metric with no plate is shown, not dropped. (Task 7 Step 1, Task 8 Step 6)
10. **A stage the runtime cannot draw:** an unknown renderer name is refused by the build and, if it reaches the browser, shows a visible message, never an empty stage. (Task 1 Step 1)

## File Structure

```
schema/trace-events.schema.json        changed: run.end reason gains tool_call (Task 4)
harness/
  stages/v00_single_call/   call.py __main__.py           changed (Task 4)
  fixtures/v00_tool_call.json  traces/v00_tool_call.jsonl  new (Task 4)
course/build/coursebuild/
  minify.py                 new: JS scanner, comment blanking, JS and CSS minifiers (Task 2)
  bundle.py site.py         changed (Tasks 2, 6)
  stage.py                  changed: renderer list, authored origin, compaction check (Tasks 1, 8)
course/src/
  core/        run.js (changed text only, Task 6)  player.js router.js store.js format.js dom.js
  renderers/   board.layout.js board.js                    new (Tasks 7, 8, 11)
               sequence*.js window*.js                     deleted (Task 8)
  panels/      rack.js (new, Task 7)  compare.js (new, Task 9)  caption.js (Task 9)
               ledger.js inspector.js (Task 10)  json-lines.js field-notes.js (kept)
               metrics.js changed.js                       deleted (Task 9)
  lesson/      stage.js (Tasks 1, 5, 8, 9, 10)  lesson.js model.js code-view.js (Task 12)
               terms.js (new, Task 12)  checks.js check-ui.js (Tasks 3, 8, 13)  whatif.js
  shell/       shell.js model.js (Task 14)  map.js (new, Task 14)
  styles/      tokens.css (Task 6)  board.css (new, Tasks 8, 11)  stage.css (Task 9)
               ledger.css (new, Task 10)  lesson.css code.css (Task 12)  checks.css (new, Task 13)
               shell.css home.css (Task 14; home.css new)
course/lessons/m02/02-2-from-one-call-to-a-loop.md         changed (Tasks 8, 15)
.claude/skills/  add-renderer write-lesson verify-in-browser   changed (Tasks 1, 8, 17)
CLAUDE.md  docs/README.md  tools/check_project_docs.py      changed (Task 17)
```

`styles.css` is `tokens.css` first, then the other files alphabetically (unchanged rule).

## Shared Contracts

Every task's requirements include this section. It replaces the first plan's Shared Contracts; what is not mentioned is unchanged.

### Trace events

As in the first plan, with one change (owner decision 7, approved): `run.end.reason` is one of `end`, `tool_call`, `max_turns`, `max_tokens`, `refusal`, `error`. `tool_call` means the run ended on a reply that asked for a tool call the harness does not run (v0). `run.start.origin` stays one of `hand-written`, `recorded`, `live`.

### Compiled stage

```json
{"renderers": ["board"], "origin": "hand-written", "metrics": ["model_calls", "tool_calls", "window_tokens"],
 "steps": [{"id": "ask", "name": "You ask", "role": "problem", "caption": "…", "events": [],
            "labels": {}, "values": {}, "changed": null, "code": {"loop": [[3, 7]]}}],
 "variants": [{"id": "missing-file", "label": "The file is missing", "steps": []}]}
```

- `renderers` holds one or two names from the runtime registry; today that is only `board`. `stage.py` `RENDERERS` equals the keys of `RENDERERS` in `course/src/lesson/stage.js` (test in Task 1).
- `origin` is one of `hand-written`, `recorded`, `live`, **`authored`**. It is the trace's `run.start.origin` when every step of the stage and of every variant takes its events from a trace; it is `authored` when any step anywhere gives inline `events:`. An inline `run.start`'s own `origin` field does not decide it.
- A `context.compact` event's `replaced` is a non-empty list of ids of blocks in the window at that point; the build refuses anything else (Task 1).

### Run (what `compileRun` returns)

Unchanged fields (owner decision 3: no new `Run` or `StepSnap` fields). `Run.origin` can now be `authored`. `StepSnap.changed` lines read `~ <metric label> <old> to <new>` (the word "to", not an arrow glyph; Task 6). `sequence`, `window`, `ledger`, `metrics`, `changedMetrics`, `code` are as before; the board reads `window`, `sequence`, `ledger`, `metrics`, `changedMetrics` and `events`.

### Event meaning

Unchanged. The "sequence arrow" column is now read as each event's actors (`eventActors`): the board lights the stations of both actors, with `harness` lit as the Context window station.

### Renderer registry and interface

- `RENDERERS` in `course/src/lesson/stage.js` is `{ board: createBoard }`.
- A renderer is `create<Name>(el, run) -> { apply(prev, snap, { animate, speed, reduced }), destroy() }`.
- `createStage(el, { run, store, slug, initialStep = 1, controls = true, route = true, onStep, compare = null, ledgerEl = null, registry = RENDERERS })` returns `{ goto(stepNumber, { animate = false } = {}), step(), setRun(run), run (getter: the Run on screen), player (getter), destroy() }`. `compare` is `{ a: { label, run }, b: { label, run } }` or null. `ledgerEl` is where the ledger goes (default: inside the stage after the caption). `registry` exists for tests.

### Origin notes (under the stage)

| `origin` | Note |
|---|---|
| `hand-written` | "Example run. The model's replies were written by hand. The harness steps are real output from the companion code. Token counts are estimates at four characters per token." |
| `authored` | "Example run, written by hand for this lesson. Some or all of its steps did not come from the companion code, and their numbers are examples." |
| `recorded`, `live` | none yet |

### Tokens (Task 6; used by every style file)

Surfaces: `--page --board --rail --rail-deep --stock --stock-back --stock-edge --ink --muted --line --slot --slot-ink --slot-sub --mark --lamp-on --shadow`. Kinds: `--k-user --k-model --k-toolcall --k-toolresult --k-system --k-error`, each with an `-ink` partner (`--k-user-ink` …) for text on that colour. `[data-kind="user|model|tool-call|tool-result|system|error|transport"]` sets `--k` and `--k-ink`; only those rules, in `tokens.css`, set `--k` (test in Task 9). Tiers `--tier-core --tier-depth --tier-specialist`; roles `--role-problem --role-technique --role-solution --role-tradeoff --role-insight`; fonts `--font-display --font-text --font-mono`; `--ease: cubic-bezier(0.16, 1, 0.3, 1)`; widths `--wdth-prose: 100; --wdth-chrome: 87.5; --wdth-tight: 80`. Every colour except `--shadow` is `light-dark()` of two six-digit hex colours.

### DOM hooks (for browser checks)

| Hook | Meaning |
|---|---|
| `#app[data-view]` | `home` or `lesson` |
| `[data-stage][data-step]` | the 1-based step on screen |
| `[data-stage][data-keys]` | `on` while the stage's view is at least 30 percent visible, else `off` |
| `[data-stage-error]` | the visible message for a renderer the runtime lacks |
| `[data-board]` | the board root |
| `[data-station="you\|window\|model\|tool"]`, `[data-lit]` | a station; `data-lit` present when the step's events touch it |
| `[data-strip="e4"][data-kind]` | one per rack strip shown, in window order; `[data-new]` when it first appears this step; `[data-flipped]` when turned over |
| `[data-rack-more]` | "+N earlier strips" when the rack hides older strips |
| `[data-slot]` | `empty` or `reading`; `[data-slice="e2"]` one per copied block in the bundle |
| `[data-lamp]` | `loop` or `stop` |
| `[data-printer]`, `[data-ran]` | the tool station; `data-ran` once a tool call has run |
| `[data-delivered="e13"]` | the answer on the pad |
| `[data-run-end="e14"]` | the closing "RUN END" strip |
| `[data-metric="window_tokens"][data-changed]` | a struck numeral on a plate (or in the extra readouts line); its value in `[data-metric-value]` |
| `[data-step-chip="4"][aria-current="step"]` | the step chips; `[data-left]` on the step just left |
| `[data-ctl="back\|play\|next\|replay\|scrub\|speed"]` | the controls |
| `[data-run-plate]` | which run the board shows |
| `[data-compare-toggle][aria-pressed]`, `[data-compare]`, `[data-rack-strip]`, `[data-compare-diff]` | Compare runs |
| `[data-ledger-row="e3"]`, `[data-ledger-open="e3"][aria-expanded]`, `[data-ledger-back="e3"]` | ledger row, its button, its turned-over view |
| `[data-code-line="5"][data-hot]`, `[data-code-status]` | code listing |
| `[data-section-link="watch"][aria-current="location"]` | section index |
| `[data-check="after-tool-call"][data-result]` | `right` or `wrong`; `[data-lesson-done]`, `[data-lesson-reopened]` |
| `[data-map]`, `[data-bay="02"]`, `[data-map-strip="02.2"][data-state]` | home map; state `passed`, `current`, `written`, `blank` |
| `[data-continue]` | the Continue (or Start) plate |
| `[data-lesson="02.2"]` | a row of the plain lesson list |
| `window.__ahc` | `{ store, stage }` |

Removed: `[data-seq-row]`, `[data-win-block]`, `[data-win-gauge]`, `[data-inspector]`, the step dots.

## How tasks are run

- **Coordinator and workers.** The coordinator plans, starts Orca workers, reads reports, reviews, merges and keeps `docs/STATUS.md`; it never edits code or content. Every change to files is made by an Orca worker: a Claude agent on Opus 5.5 or Fable, never Haiku, in its own child worktree `--worktree new-child --name s<NN>-<short-name>` (the name is given in each task).
- **Base check.** Orca has created child worktrees from `main` before. Each worker first checks that its worktree contains `docs/KICKOFF-strip-board.md` and this plan; if not, it fast-forwards its own branch to `strip-board` before starting. `CLAUDE.md`'s Git section still names `first-lesson`: for this plan, read it as `strip-board` (Task 17 updates it).
- **Order.** A task starts only when every task it depends on is merged into `strip-board`. At most four workers run at once, started from one shell command.
- **Skills.** Every code task invokes `superpowers:test-driven-development` and `superpowers:verification-before-completion`. UI tasks (8 to 14) also invoke `impeccable` (with its `craft-floor.md`), read the artifact guide topics `pages` and `design`, and use the project skills `add-renderer` and `verify-in-browser`. Harness tasks invoke `add-harness-stage`. The lesson rewrite invokes `write-lesson`. Context7 before any library or Web API.
- **Tests first.** Every worker writes the failing test, runs it and sees it fail, makes it pass, and commits only when `make test` passes.
- **Ports.** A task's browser check serves its own build: `python3 -m http.server <8800 + task number> -d course/dist` (Task 8 uses 8808), in its own tab, closed afterwards.
- **Browser checks.** Workers use claude-in-chrome in their own tab, never `resize_window` and never the chrome-devtools tools (that profile is the coordinator's). For 400 px they load the build in a same-origin `<iframe>` 400 px wide, as `verify-in-browser` describes. For every UI task the coordinator also checks the worker's branch in real DevTools emulation: 1280 px and 400 px, light and dark (`colorScheme`), `prefers-reduced-motion: reduce`, rapid input and the key rule. If the DevTools profile is locked by another session's Chrome, the coordinator asks the owner before stopping it.
- **Sub-agents inside a worker.** A worker may run its own sub-agents in parallel in its own worktree for independent parts of its task (Opus or Fable, never Haiku), provided: they edit only files in the task's file list and no two edit the same file; they never commit, branch, push or merge (the worker integrates, runs the checks and makes the commits); before starting them the worker sends the coordinator a short status message naming each sub-agent, its scope and its files; the `worker_done` report lists every sub-agent and what it did. Reviewer sub-agents inside a worker are allowed and do not replace the coordinator's review.
- **Reports.** `worker_done` gives the commit, the test commands with the tail of their output, the shell size (UI tasks), the files changed, what was not done or not verified, departures with reasons, and the sub-agents used.
- **Review.** Before merging, the coordinator runs a read-only `reviewer` sub-agent on the worker's branch: the diff against its merge-base with `strip-board`, the tests re-run, this task's interfaces, the Global Constraints and Shared Contracts, briefed adversarially ("how could this lie to a learner or to the owner?"). Only blockers and should-fix findings go back to the worker; nits are logged in `docs/STATUS.md`.
- **Review twice only.** Each task gets at most two review rounds: the review, and one re-review of fixes that change logic. Small non-logic fixes are checked by the coordinator from the diff and the tests, not re-reviewed. If blockers remain after the second round, the coordinator stops and asks the owner.
- **Fixes** go back to the worker with `orchestration send --to dispatch:<id>`.
- **Merging.** `make test` on the merged result before every merge. If a merge conflicts, the later branch rebases onto `strip-board`; the coordinator does not resolve it.
- **Stop and ask the owner** when a worker wants to change a Shared Contract or the design beyond this plan, add a dependency, or when the shell would reach 200,000 bytes; and when the plan and the code disagree.
- **Publishing** is not part of any task. At the end the coordinator stops and shows the owner the result; publishing happens only on the owner's word, with `publish-course`, to the artifact in `course/publish.json`.

| Task | Depends on | Can run alongside |
|---|---|---|
| 1 Stage honesty fixes (issues a, c, d) | none | 2, 3, 4 |
| 2 Bundler comment fix and minifier (issue b) | none | 1, 3, 4 |
| 3 Lesson-done mark (issue e) | none | 1, 2, 4 |
| 4 v0 on a tool-call reply (issue f) | none | 1, 2, 3 |
| 5 Stage-key rule | 1 | 7 |
| 6 Tokens and typography | 2, 5 | 7 |
| 7 Board layout and the flat rack | 4 | 5, 6 |
| 8 Board renderer and the switch to it | 1, 3, 5, 6, 7 | 9, 10, 14 |
| 9 Stage controls, caption and Compare runs | 5, 6, 7 | 8, 10, 14 |
| 10 Ledger and the strip-back inspector | 5, 6, 7 | 8, 9, 14 |
| 11 The board at 400 px | 8, 9 | 12, 13 |
| 12 Lesson page | 8, 9, 10, 14 | 11, 13 |
| 13 Checks in the strip language | 3, 6, 7, 8 | 11, 12 |
| 14 Home, header and drawer | 6 | 8, 9, 10 |
| 15 Rewrite lesson 02.2 shorter | 11, 12, 13 | |
| 16 Fact-check 02.2 | 15 | |
| 17 Finish: docs, checks, review, stop | 16 | |

Waves: (1) Tasks 1, 2, 3, 4. (2) Tasks 5 and 7; Task 6 as soon as Task 5 is merged (Task 6's glyph test reads the key help line that Task 5 rewrites). (3) Tasks 8, 9, 10, 14. (4) Tasks 11, 12, 13. (5) Task 15. (6) Task 16. (7) Task 17.

Shared files and merge order:
- `course/src/lesson/stage.js` and `stage.test.js`: Tasks 8, 9 and 10 run side by side. Merge Task 8 first, then 9, then 10; each later one rebases.
- `course/src/panels/ledger.js`: Task 8 changes one import; Task 10 rebases onto it.
- `course/src/lesson/lesson.js`: Task 9 adds the `compare` option; Task 12 rebases onto it.
- `course/src/renderers/board.js` and `styles/board.css`: Task 11 after Task 8 (dependency).
- `course/build/coursebuild/site.py` and `tests/test_site.py`: Task 6 after Task 2 (dependency). `stage.py` and `test_stage.py`: Task 8 after Task 1. `check-ui.js`: Tasks 3, 8, 13 in that order (dependencies).

---

### Task 1: Stage honesty fixes (known issues a, c, d)

Worktree `s01-stage-honesty`, port 8801.

**Files:**
- Modify: `course/build/coursebuild/stage.py`, `course/src/lesson/stage.js`, `.claude/skills/add-renderer/SKILL.md` (the paragraph on what the build accepts)
- Test: `course/build/tests/test_stage.py`, `course/src/lesson/stage.test.js`

**Interfaces:**
- Produces: `RENDERERS = ("sequence", "window")` in `stage.py` (Task 8 makes it `("board",)`); `ORIGINS = ("hand-written", "recorded", "live", "authored")`; `export const ORIGIN_NOTES` in `stage.js` keyed by origin, text from Shared Contracts "Origin notes"; the `[data-stage-error]` element.

Rules:
- The build refuses any renderer not in `RENDERERS`, with `unknown renderer 'graph': the course runtime has sequence, window`.
- `mount()` in `stage.js` shows, in the view area, one `[data-stage-error]` paragraph per name it cannot draw: "This stage needs the renderer 'graph', which this version of the course does not have." The controls, caption and ledger still work.
- Origin is decided as in Shared Contracts. The variant-origin check stays for two traces whose origins differ.
- Compaction check: simulate the window's block ids per run (stage and each variant) in step order, as `run.js` `windowAfter` does: `run.start` adds `system` and `tools` (each only when its tokens are above 0); `user.message`, `model.response`, `tool.result`, `context.append` add `e<seq>`; `context.compact` removes `replaced` and adds `e<seq>`. A `replaced` list that is empty, or names an id not in the window at that point, is a `StageError`.

- [ ] **Step 1: Write the failing tests.**

```python
def test_build_renderers_match_the_runtime_registry():
    js = (ROOT / "course/src/lesson/stage.js").read_text()
    keys = re.search(r"export const RENDERERS = \{([^}]*)\}", js).group(1)
    assert tuple(re.findall(r"(\w+)\s*:", keys)) == RENDERERS

def test_a_renderer_the_runtime_lacks_is_refused():
    rejects(block(renderers=["graph"], trace=SLUGIFY, steps=takes(*NINE)), "unknown renderer 'graph'")

def test_inline_only_stage_is_authored():
    st = compile_stage(block(steps=[step(f"s{i}", events=e) for i, e in enumerate(inline_events())]), root=ROOT, draft=True)
    assert st["origin"] == "authored"

def test_a_trace_stage_with_one_inline_step_is_authored():
    extra = step("extra", events=[{"type": "assistant.deliver", "text": "Again"}])
    assert compile_stage(block(trace=SLUGIFY, steps=[*takes(*NINE), extra]), root=ROOT, draft=True)["origin"] == "authored"

def test_an_inline_variant_makes_the_stage_authored(): ...   # trace stage + a variant with inline steps

def test_compact_must_replace_blocks_in_the_window():
    # inline run: run.start (e1), user.message (e2), model.response (e3), then context.compact (e4)
    for replaced, missing in ((["e2", "e9"], "e9"), (["e1"], "e1"), (["e4"], "e4")):
        rejects(compact_stage(replaced), f"context.compact e4 replaces '{missing}', which is not in the window at that point")
    rejects(compact_stage([]), "context.compact e4 replaces nothing")
    assert compile_stage(compact_stage(["e2", "e3"]), root=ROOT, draft=True)["steps"]
```

`compact_stage(replaced)` is a helper in the test file. Rewrite the existing `test_inline_only_stage_is_hand_written_and_numbered_from_one` to expect `authored`. In `stage.test.js`, with the fake DOM already there: a run whose `renderers` is `['sequence', 'graph']` mounts the sequence view and one `[data-stage-error]` whose text contains `'graph'`; a run with `['graph']` alone still shows the message and working controls; `origin: 'authored'` shows `ORIGIN_NOTES.authored` and `recorded` shows no note.

- [ ] **Step 2: Run `make test-build` and `make test-js`.** Expected: the new tests fail (graph is accepted; origin `hand-written`; compaction passes; no error element).
- [ ] **Step 3: Implement** in `stage.py` and `stage.js`. Update the `add-renderer` skill paragraph that says the build accepts `graph` and `code`.
- [ ] **Step 4: Run `make test`.** Expected: all pass; lesson 02.2 still compiles with origin `hand-written`.
- [ ] **Step 5: Browser check** (port 8801). Edit `course/dist/data/lessons/02-2.json` by hand so `stage.renderers` is `["sequence", "graph"]`, reload `#from-one-call-to-a-loop`: one `[data-stage-error]` naming graph, the sequence view and controls work. Rebuild to restore.
- [ ] **Step 6: Commit.** `git commit -m "Refuse renderers the runtime lacks, add the authored origin, check compaction ids"`

### Task 2: Bundler comment fix and the minifier (known issue b)

Worktree `s02-minify`, port 8802.

**Files:**
- Create: `course/build/coursebuild/minify.py`
- Modify: `course/build/coursebuild/bundle.py`, `site.py`
- Test: `course/build/tests/test_minify.py` (new), `test_bundle.py`, `test_site.py`

**Interfaces:**
- Produces:

```python
# minify.py
js_spans(source: str) -> list[tuple[str, int, int]]   # (kind, start, end) covering all of source; kind in
                                                      # "code", "string", "template", "regex", "comment"
blank_js_comments(source: str) -> str                 # same length and newlines; comment characters become spaces
minify_js(source: str) -> str                         # comments removed; in code spans each line stripped, runs of
                                                      # spaces collapsed, blank lines dropped; newlines kept (ASI);
                                                      # strings, templates (with their ${} parts) and regexes untouched
minify_css(source: str) -> str                        # /* */ removed outside strings, lines stripped, blank lines dropped
# bundle.py
bundle_js(src: Path, entry: str = "main.js", *, minify: bool = False) -> str
# site.py
build_site(root: Path, out: Path, *, strict: bool = False, minify: bool = True) -> dict
```

Rules:
- `_parse` and `_emit` work on `blank_js_comments(source)`, so `/* note */ export function f` is seen as an export and no comment reaches `app.js`. Lint line numbers are unchanged.
- Scanner: a template literal is one span to its closing backtick, tracking `${ … }` depth with nested strings and templates. A `/` starts a regex when the previous significant code is start of input, one of `( , = : [ ! & | ? { } ; + - * % < > ~ ^`, or the keywords `return typeof instanceof in of new delete void throw case do else yield await`, except after `++` or `--`, which make it division. An unterminated string, template, regex or comment raises `ValueError` with its line number.
- `build_site` minifies `app.js` and `styles.css` by default; `styles.css` no longer carries `/* name.css */` headers.
- Keep `node --check` on the built `app.js` in the tests.

- [ ] **Step 1: Write the failing tests.**

```python
def test_comment_then_export_on_one_line(tmp_path):                  # issue b
    write(tmp_path / "a.js", "/* helper */ export function two() { return 2; }\n")
    write(tmp_path / "main.js", "import { two } from './a.js';\nconsole.log(two());\n")
    out = tmp_path / "app.js"; out.write_text(bundle_js(tmp_path))
    assert run_node(out).stdout.strip() == "2"

def test_lint_sees_code_after_a_block_comment(tmp_path):
    write(tmp_path / "a.js", "/* x */ export default 1;\n")
    assert any("default export" in p for p in lint_modules(tmp_path))

TRICKY = r'''
const url = 'https://example.com/a//b'; // trailing comment
const s = "/* not a comment */", q = 'it\'s // fine';
const t = `line one
    indented // kept
${'}'} ${`nested ${1 + 1}`}`;
const re = /\/\/[^/]*\/(x|y)/g, cls = /[/*]+/, two = [/a/, /b/].length;
const d = (10 / 2) / 5;
let i = 4; const f = i++ / 2;
/* block
   comment */
console.log(JSON.stringify([url, s, q, t, re.source, cls.source, two, d, f]));
'''

def test_minify_keeps_strings_templates_regexes_and_urls(tmp_path):
    assert node_eval(tmp_path, minify_js(TRICKY)) == node_eval(tmp_path, TRICKY)
    small = minify_js(TRICKY)
    assert "trailing comment" not in small and "block" not in small and "\n    indented // kept" in small

def test_unterminated_template_is_an_error():
    with pytest.raises(ValueError, match="line 2"): minify_js("const a = 1;\nconst t = `open\n")

def test_minify_css_keeps_strings_and_urls():
    css = "/* c */\n.a::before {\n  content: '/* x */';\n}\n.b { background: url(https://x.test/a.png); }\n"
    assert minify_css(css) == ".a::before {\ncontent: '/* x */';\n}\n.b { background: url(https://x.test/a.png); }"

def test_minified_sources_pass_the_js_suite(tmp_path):
    build_site(ROOT, ROOT / "course/dist")                       # the JS tests read course/dist, as make build does
    mirror = tmp_path / "repo"
    shutil.copytree(ROOT / "course/src", mirror / "course/src")
    for name in ("course/dist", "schema", "harness"):
        (mirror / name).parent.mkdir(parents=True, exist_ok=True); (mirror / name).symlink_to(ROOT / name)
    for path in (mirror / "course/src").rglob("*.js"):
        if not path.name.endswith(".test.js"): path.write_text(minify_js(path.read_text()))
    tests = sorted(str(p) for p in (mirror / "course/src").rglob("*.test.js"))
    assert subprocess.run(["node", "--test", *tests], cwd=mirror).returncode == 0

def test_built_shell_is_minified_and_under_budget(tmp_path):
    report = build_site(ROOT, tmp_path)
    assert sum(report["files"][f] for f in SHELL_FILES) < SHELL_BUDGET
    assert report["files"]["app.js"] < 0.9 * len(bundle_js(ROOT / "course/src").encode())
    assert subprocess.run(["node", "--check", str(tmp_path / "app.js")]).returncode == 0
```

`node_eval(tmp_path, source)` writes the source to a file, runs `node` on it and returns stdout. Update `test_styles_put_tokens_first` to mark files with rules (`.a{}`) instead of comments.

- [ ] **Step 2: Run `make test-build`.** Expected: import error for `minify`, and the issue-b test prints nothing.
- [ ] **Step 3: Implement `minify.py`, then use it in `bundle.py` and `site.py`.**
- [ ] **Step 4: Run `make test`, then `make build`.** Expected: all pass; the size table shows the shell well under 200,000 bytes (report the number, against 176,460 before).
- [ ] **Step 5: Browser check** (port 8802): `#from-one-call-to-a-loop` opens, steps and plays, no console errors.
- [ ] **Step 6: Commit.** `git commit -m "Minify the build and read comments before exports correctly"`

### Task 3: The lesson-done mark follows the current items (known issue e)

Worktree `s03-done-mark`, port 8803.

**Files:**
- Modify: `course/src/lesson/checks.js`, `check-ui.js`, `lesson.js` (the head's Done mark)
- Test: `course/src/lesson/checks.test.js`, `check-ui.test.js`

**Interfaces:**
- Produces: `export function lessonStatus(items, doneIds, passed)` returning `'done'` (at least one item and every item done), `'reopened'` (passed earlier, items now open), or `'open'` (anything else, including no items).

Rules: "Lesson done" (`[data-lesson-done]`) and the head's Done mark show only for `'done'`. For `'reopened'`, `[data-lesson-reopened]` says "You passed this lesson before a check was added. Answer the new one to finish it again." The passed record in the store is kept (home and the Core count keep it); answering the new item does not call `markPassed` again.

- [ ] **Step 1: Write the failing tests.**

```js
test('lessonStatus', () => {
  const two = [item, {...item, id: 'q2'}];
  assert.deepEqual([lessonStatus([item], ['q'], true), lessonStatus([item], ['q'], false),
    lessonStatus(two, ['q'], true), lessonStatus(two, ['q'], false), lessonStatus([], [], true)],
    ['done', 'done', 'reopened', 'open', 'open']);
});
```

In `check-ui.test.js`: a store with `passed: {'02.2': iso}` and `checks: {'02.2': {q: true}}` and items `[q, q2]` renders `[data-lesson-done]` hidden, `[data-lesson-reopened]` shown and the tally "1 of 2 checks answered right"; answering `q2` right shows `[data-lesson-done]`, hides the reopened note and makes no `markPassed` call.

- [ ] **Step 2: Run `make test-js`.** Expected: fails.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `make test`.** Expected: pass.
- [ ] **Step 5: Browser check** (port 8803): answer all three checks, reload, see Lesson done; in the console set `ahc-v1` so one item id is missing from `checks` while `passed` stays, reload: the reopened note shows and the head has no Done mark.
- [ ] **Step 6: Commit.** `git commit -m "Show Lesson done only while every current check is answered"`

### Task 4: v0 on a tool-call reply (known issue f; owner decision 7)

Worktree `s04-v0-tool-call`. No browser check.

**Files:**
- Modify: `schema/trace-events.schema.json`, `harness/stages/v00_single_call/call.py` (a module constant only; the `single-call` region is unchanged), `__main__.py`, `harness/README.md`, `course/src/panels/field-notes.js` (the `run.end.reason` note)
- Create: `harness/fixtures/v00_tool_call.json`, `harness/traces/v00_tool_call.jsonl`
- Test: `harness/tests/test_v00.py`, `test_schema.py`

**Interfaces:**
- Produces: `READ_FILE_SPEC: ToolSpec` in `call.py` (name `read_file`, one string parameter `path`, the same description as v1's `read_file`); the CLI flag `--offer-read-file`; the golden trace `harness/traces/v00_tool_call.jsonl` with five events: `run.start` (tools_tokens above 0), `user.message`, `model.request`, `model.response` (`stop` `tool_call`, one call `read_file {"path": "slug/utils.py"}`), `run.end` (`reason` `tool_call`, `turns` 1). Task 7 reads this trace.

Rules: the fixture is hand-written and its `note` says so. On a `tool_call` reply the CLI prints the reply text if any, then one line per call, `Unanswered tool call: read_file {"path": "slug/utils.py"}`, then `stopped: tool_call`, and exits 0. The `run.end.reason` field note adds "or the reply asked for a tool call this stage does not run".

- [ ] **Step 1: Write the failing tests.**

```python
def test_tool_call_reply_ends_the_run_with_stop_reason_tool_call():
    t = TraceWriter()
    r = single_call(ScriptedProvider(FIXTURES / "v00_tool_call.json"), PROMPT, tools=(READ_FILE_SPEC,), trace=t)
    assert r.stop == "tool_call" and r.tool_calls[0].name == "read_file"
    assert t.events[-1] == {"seq": 5, "type": "run.end", "reason": "tool_call", "turns": 1}
    assert t.events == load_trace(TRACES / "v00_tool_call.jsonl")

def test_cli_shows_the_requested_call_unanswered(capsys):
    assert main(["--fixture", str(FIXTURES / "v00_tool_call.json"), "--offer-read-file", PROMPT]) == 0
    out = capsys.readouterr().out
    assert 'Unanswered tool call: read_file {"path": "slug/utils.py"}' in out and out.rstrip().endswith("stopped: tool_call")
```

In `test_schema.py`: a `run.end` with `reason: "tool_call"` validates; `reason: "tool"` does not.

- [ ] **Step 2: Run `cd harness && uv run pytest tests/test_v00.py tests/test_schema.py -q`.** Expected: fails (schema rejects the reason; fixture missing).
- [ ] **Step 3: Change the schema, write the fixture, add `READ_FILE_SPEC` and the CLI behaviour.**
- [ ] **Step 4: Write the golden trace** with `uv run python -m stages.v00_single_call --fixture fixtures/v00_tool_call.json --offer-read-file --trace traces/v00_tool_call.jsonl "What does slugify do?"`, then run `make test`. Expected: all pass (the course build validates traces with the same schema).
- [ ] **Step 5: Update `harness/README.md`** with the command and what it shows.
- [ ] **Step 6: Commit.** `git commit -m "End v0 with stop reason tool_call and show the unanswered call"`

### Task 5: The stage-key rule (owner decision 5)

Worktree `s05-stage-keys`, port 8805.

**Files:**
- Modify: `course/src/lesson/stage.js`
- Test: `course/src/lesson/stage.test.js`

**Interfaces:**
- Consumes: `keyCommand(e, count)` (unchanged), `createStage` (Task 1).
- Produces: `export const KEYS_MIN_VISIBLE = 0.3`; `export function keysLive({ focusInside, ratio })` returning `focusInside || ratio >= KEYS_MIN_VISIBLE`; `[data-stage][data-keys]`.

Rules: one IntersectionObserver per stage on its view element, thresholds `[0, 0.3, 1]`, disconnected by `destroy`. Without IntersectionObserver the ratio stays 0, so keys work only with focus inside. "Inside" is the stage root, and from Task 10 on also the ledger host when the ledger is placed outside the root. `onKey` returns before `keyCommand` when `keysLive` is false. The key help line uses words: "While the stage is on screen: Left and Right step, Space plays or pauses, R replays, 1 to 9 jump." with `<kbd>` and no arrow or dash glyphs.

- [ ] **Step 1: Write the failing tests.**

```js
test('keysLive', () => {
  assert.equal(keysLive({focusInside: false, ratio: 0.29}), false);
  assert.equal(keysLive({focusInside: false, ratio: 0.3}), true);
  assert.equal(keysLive({focusInside: true, ratio: 0}), true);
});
```

With the fake DOM and a fake `IntersectionObserver` global that the test drives: off screen (ratio 0.1, focus on body) a Space keydown is not `preventDefault`ed and the player does not play; on screen (0.5) ArrowRight moves to step 2 and Space plays; off screen with focus on an element inside the stage, ArrowRight steps; `data-keys` follows the ratio; `destroy` calls `disconnect`. The help line contains none of `←`, `→`, `–`.

- [ ] **Step 2: Run `make test-js`.** Expected: fails.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `make test`.** Expected: pass.
- [ ] **Step 5: Browser check** (port 8805), with real key presses (`computer` key actions, not synthetic events): scroll to "In the frameworks", click blank page, press Space: `scrollY` grows, `data-step` unchanged, not playing. Scroll the stage into view: Right Right gives step 3; Space plays and `scrollY` does not change. Focus the code scroller: Right does not step.
- [ ] **Step 6: Coordinator check** in DevTools at 1280 and 400: the same three cases, plus Space on a focused button presses only that button.
- [ ] **Step 7: Commit.** `git commit -m "Let stage keys act only when the stage is on screen or focused"`

### Task 6: Tokens and typography (owner decision 8)

Worktree `s06-tokens`, port 8806.

**Files:**
- Modify: `course/src/styles/tokens.css` (rewrite), `code.css` (token colours as `light-dark()`), `course/build/coursebuild/site.py` (`GOOGLE_FONT_FAMILIES`), `course/src/core/run.js` (changed-line text), `course/src/lesson/model.js` (`lineRanges`), `course/src/lesson/code-view.js` (its range test)
- Test: `course/src/styles/tokens.test.js` (rewrite), `course/src/core/run.test.js`, `course/src/lesson/model.test.js`, `course/build/tests/test_site.py`

**Interfaces:**
- Produces: the token set in Shared Contracts "Tokens"; a **legacy alias block** at the end of `tokens.css`, marked `/* legacy aliases: removed in Task 17 */`, mapping every old name still used (`--bg --surface --soft --rule --accent --accent-ink --face --face-ink --face-muted --face-rule --face-core --face-depth --face-spec`) to a new token, so today's pages still render until Tasks 8 to 14 restyle them; base type (body at Instrument Sans wdth 100, 17.5/29; `::selection`, `caret-color`, `accent-color`, `:focus-visible` ring of 2 px ink with 2 px offset, `<kbd>` in Red Hat Mono 500 at 12 px); the `[data-kind]` rules.
- `fonts_url()` returns exactly `https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600&family=Instrument+Sans:ital,wdth,wght@0,75..100,400..700;1,100,400&family=Red+Hat+Mono:wght@400;500&display=swap`.
- `lineRanges(new Set([2, 3, 4, 7]))` is `'2 to 4, 7'`; `changed` metric lines read `~ Tool calls 0 to 1`.

Colours start from `design/mockups/strip-board/base.css` and are tuned until the tests pass.

- [ ] **Step 1: Write the failing tests.**

```js
// tokens.test.js; parseTokens returns {light: {name: hex}, dark: {name: hex}} from "--x: light-dark(#aaaaaa, #bbbbbb);"
test('every colour token is light-dark() of two six-digit hex colours', ...);       // all but --shadow
test('contrast in both schemes', () => {
  for (const s of ['light', 'dark']) {
    assert.ok(ratio(T[s]['--ink'], T[s]['--page']) >= 7);
    for (const bg of ['--page', '--stock']) assert.ok(ratio(T[s]['--muted'], T[s][bg]) >= 4.5, `${s} muted on ${bg}`);
    assert.ok(ratio(T[s]['--slot-ink'], T[s]['--slot']) >= 7 && ratio(T[s]['--slot-sub'], T[s]['--slot']) >= 4.5);
    for (const k of KINDS) {
      assert.ok(ratio(T[s][k], T[s]['--stock']) >= 3, `${s} ${k}`);
      assert.ok(ratio(T[s][k + '-ink'], T[s][k]) >= 4.5, `${s} ${k}-ink`);
    }
  }
});
test('the six kinds are distinct in each scheme', ...);
test('the scheme follows the host', () => {
  // :root sets color-scheme: light dark; [data-theme="light"] and [data-theme="dark"] rules set only color-scheme;
  // no @media (prefers-color-scheme) block remains
});
test('every var(--x) used in a style file is declared somewhere', ...);
// reads every course/src/styles/*.css; a name counts as declared when some rule declares it, or when it is in the
// test's short allow-list of properties set from JavaScript (such as --n); Task 17 relies on this test
```

```python
def test_fonts_url():
    assert fonts_url() == "https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600&family=Instrument+Sans:ital,wdth,wght@0,75..100,400..700;1,100,400&family=Red+Hat+Mono:wght@400;500&display=swap"

def test_no_arrow_or_approx_glyph_reaches_the_learner(tmp_path):
    build_site(ROOT, tmp_path)
    for path in [tmp_path / "app.js", tmp_path / "styles.css", *sorted((tmp_path / "data").rglob("*.json"))]:
        text = path.read_text(encoding="utf-8")
        for glyph in ("→", "≈", "\\u2192", "\\u2248"): assert glyph not in text, (path.name, glyph)
```

Update the `run.test.js` expectation (`'~ Tool calls 0 to 1'`, `'~ Tokens in window 160 to 163'`), the `lineRanges` test, and the code-token-colour test in `model.test.js` to read `light-dark()` values.

- [ ] **Step 2: Run `make test`.** Expected: the new tests fail; the glyph test names `app.js`.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `make test`.** Expected: pass. (Task 5, merged before this task starts, removed the arrow glyphs from the key help line.)
- [ ] **Step 5: Browser check** (port 8806): home and lesson read in light and dark (set `data-theme`), the three fonts load (`document.fonts.check('600 20px "Barlow Condensed"')` and the two others true), no console errors.
- [ ] **Step 6: Commit.** `git commit -m "Set the Strip Board tokens with light-dark() and the fixed type"`

### Task 7: Board layout and the flat rack (pure)

Worktree `s07-board-layout`. No browser check.

**Files:**
- Create: `course/src/renderers/board.layout.js`, `course/src/panels/rack.js`
- Test: `course/src/renderers/board.layout.test.js`, `course/src/panels/rack.test.js`

**Interfaces:**
- Consumes: `eventActors` from `core/run.js`, `fmtInt` from `core/format.js`; `course/dist/data/lessons/02-2.json`; `harness/traces/v00_tool_call.jsonl` (Task 4).
- Produces:

```js
// renderers/board.layout.js
export const CODE        // {user:'USR', model:'MDL', 'tool-call':'CALL', 'tool-result':'RSLT', system:'SYS', error:'ERR'}
export const KIND_NAME   // {user:'user', model:'model', 'tool-call':'tool call', 'tool-result':'tool result', system:'system', error:'error'}
export const STATIONS    // ['you', 'window', 'model', 'tool']
export function indexRun(run)          // -> {run, events: Map<eventId, {event, step}>, firstStep: Map<blockId, step>,
                                       //     callBlock: Map<callId, eventId>, firstRequest, runEnd: {event, step} | null, max}
export function blockText(ix, block)   // -> the text printed on a strip (system prompt, tool list, message, output, reply and calls)
export function bundleOf(blocks, tokens)   // -> the leading blocks whose running total reaches tokens
export function boardState(ix, snap)   // -> BoardState, below
export function activeStations(snap)   // -> Set of STATIONS ids touched by the step's events (harness is 'window');
                                       //    {'window'} when no event has actors
export function plateMetrics(metricsDef)   // -> {window: [ids], model: [ids], tool: [ids], extra: [ids]}
export function rackView(blocks, max)  // -> {shown: the newest `max` blocks in window order, hidden: count left out}
export function eventDetail(ix, row)   // -> {text, fields: [[name, value]]} for a ledger row: event, kind, tokens, step
export function lampText(state)        // -> the lamp's sentence for screen readers
// BoardState = {step, total, blocks: [{id, kind, label, tokens, cached, code, step, isNew}],
//   requests: [{eventId, tokens, step}], reading: {eventId, tokens, step, slices} | null, ticks: [number],
//   lastRead: number | null, lamp: 'loop' | 'stop', printer: {eventId, name, args} | null,
//   delivered: {eventId, text} | null, runEnd: {eventId, reason, turns} | null}
// panels/rack.js
export function rackItems(snap)        // -> [{id, kind, code, label, tokens}] in window order
export function createFlatRack(snap, { title, job })   // -> element: a plate (title, job line, "N tokens est.") and
                                       //    one [data-rack-strip="<id>"][data-kind] row per block
```

Rules (start from `design/mockups/strip-board/board.layout.js`; these change it):
- `lamp` is `'stop'` when `runEnd` is set or the latest `model.response` so far has no tool call; otherwise `'loop'`. A run that ends on a tool call or the turn limit shows STOP.
- `reading` is set only when the latest `model.request` has no `model.response` after it. `isNew` is true for blocks first seen at this step.
- `plateMetrics` puts `window_tokens` on `window`, `model_calls` on `model`, `tool_calls` on `tool`, every other metric id in `extra`, in `metricsDef` order.
- `lampText`: loop "Loop lamp: LOOP is lit, the loop goes on."; stop without `runEnd` "Loop lamp: STOP is lit, the last reply had no tool call."; with `runEnd` "Loop lamp: STOP is lit, the run ended with stop reason <reason>."
- `eventDetail` for a `model.request` reads "N messages and M tool definition(s), sent whole."; for the `transport` kind the kind field is "window copy". No text uses `→` or `≈`.

- [ ] **Step 1: Write the failing tests.**

```js
const MAIN = compileRun(STAGE_02_2), MISS = compileRun(STAGE_02_2, 'missing-file');
test('step 4 of the main run', () => {
  const st = boardState(indexRun(MAIN), MAIN.steps[3]);
  assert.deepEqual(st.blocks.map(b => b.id), ['system', 'tools', 'e2', 'e4', 'e6']);
  assert.equal(st.total, 169);
  assert.deepEqual(st.blocks.filter(b => b.isNew).map(b => b.id), ['e6']);
  assert.equal(st.reading, null); assert.equal(st.lamp, 'loop');
  assert.deepEqual(st.printer, {eventId: 'e5', name: 'read_file', args: 'tests/test_slugify.py'});
  assert.deepEqual([...activeStations(MAIN.steps[3])].sort(), ['tool', 'window']);
});
test('the slot reads only between a request and its response, and its bundle holds exactly what was sent', () => {
  for (const run of [MAIN, MISS]) {
    const ix = indexRun(run);
    for (const snap of run.steps) {
      const st = boardState(ix, snap), types = snap.events.map(e => e.type);
      assert.equal(st.reading !== null, types.includes('model.request') && !types.includes('model.response'), snap.id);
      if (st.reading) assert.equal(st.reading.slices.reduce((n, b) => n + b.tokens, 0), st.reading.tokens);
    }
  }
});
test('the last step: STOP, the run end and the delivered answer', () => {
  const st = boardState(indexRun(MAIN), MAIN.steps[8]);
  assert.equal(st.lamp, 'stop');
  assert.deepEqual(st.runEnd, {eventId: 'e14', reason: 'end', turns: 3});
  assert.equal(st.delivered.eventId, 'e13');
  assert.equal(st.ticks.length, 2); assert.equal(st.lastRead, MAIN.steps[8].ledger.filter(r => r.to === 'model').at(-1).tokens);
});
test('a run that ends on a tool call shows STOP and leaves the call unanswered', () => {
  const run = compileRun(stageFromTrace('harness/traces/v00_tool_call.jsonl', [2, 1, 1, 1]));
  const st = boardState(indexRun(run), run.steps.at(-1));
  assert.equal(st.lamp, 'stop'); assert.equal(st.runEnd.reason, 'tool_call');
  assert.equal(st.printer, null); assert.equal(st.blocks.at(-1).kind, 'tool-call');
});
test('plateMetrics keeps every metric', () => assert.deepEqual(
  plateMetrics([{id: 'model_calls'}, {id: 'tool_calls'}, {id: 'window_tokens'}, {id: 'window_fill'}, {id: 'cost'}]),
  {window: ['window_tokens'], model: ['model_calls'], tool: ['tool_calls'], extra: ['window_fill', 'cost']}));
test('rackView', () => {
  const blocks = MISS.steps.at(-1).window.blocks;
  assert.deepEqual(rackView(blocks, 3), {shown: blocks.slice(-3), hidden: blocks.length - 3});
  assert.deepEqual(rackView(blocks.slice(0, 2), 8), {shown: blocks.slice(0, 2), hidden: 0});
});
test('eventDetail of the first request', () => {
  const ix = indexRun(MAIN), row = MAIN.steps[1].ledger.find(r => r.eventId === 'e3');
  assert.equal(eventDetail(ix, row).text, '2 messages and 1 tool definition, sent whole.');
});
test('no board text uses an arrow or approx glyph', ...);   // blockText, eventDetail, lampText over every row and block of both runs
test('rackItems', () => assert.deepEqual(rackItems(MAIN.steps[3]).map(r => r.code), ['SYS', 'SYS', 'USR', 'CALL', 'RSLT']));
```

`stageFromTrace(path, takes)` is a helper in the test file that resolves the path from the repository root with `import.meta.url`, reads the JSONL and builds a compiled-stage object with one step per group.

- [ ] **Step 2: Run `make build && make test-js`.** Expected: fails, module not found.
- [ ] **Step 3: Implement both modules.**
- [ ] **Step 4: Run `make test`.** Expected: pass.
- [ ] **Step 5: Commit.** `git commit -m "Add the board layout and the flat rack"`

### Task 8: The board renderer, and the stage switches to it

Worktree `s08-board`, port 8808.

**Files:**
- Create: `course/src/renderers/board.js`, `course/src/styles/board.css`
- Modify: `course/src/lesson/stage.js` (registry `{ board: createBoard }`, the `registry` option, the `run` getter), `course/src/lesson/check-ui.js` (the predict item shows flat racks), `course/src/panels/ledger.js` (its own actor labels instead of importing `ACTORS`), `course/build/coursebuild/stage.py` (`RENDERERS = ("board",)`), `course/lessons/m02/02-2-from-one-call-to-a-loop.md` (`renderers: [board]`), `.claude/skills/add-renderer/SKILL.md`, `.claude/skills/write-lesson/SKILL.md` (the renderers line)
- Delete: `course/src/renderers/sequence.js`, `sequence.layout.js`, `sequence.layout.test.js`, `window.js`, `window.layout.js`, `window.layout.test.js`
- Test: `course/src/lesson/stage.test.js`, `check-ui.test.js`, `course/build/tests/test_stage.py`, `test_lesson_02_2.py`

**Interfaces:**
- Consumes: Task 7 (`boardState`, `activeStations`, `plateMetrics`, `blockText`, `bundleOf`, `CODE`, `KIND_NAME`, `lampText`, `createFlatRack`), `fmtInt`, `fmtMetric`, `h`, `svg`.
- Produces: `createBoard(el, run) -> { apply(prev, snap, { animate, speed, reduced }), destroy() }` and the board's DOM hooks in Shared Contracts.

Decision recorded here: `sequence` and `window` are deleted, not kept dormant. The board shows everything both showed (the window as the rack, every message as a strip, the bundle per request), the shell budget needs the bytes, and later renderers will be drawn in the board's language. Spec section 17 entry 7 records it; the add-renderer skill is rewritten around `board`.

Rules (the reference is `design/mockups/strip-board/board.js` and the board part of `stage.css`):
- Four stations in a grid on a board in three-quarter perspective (CSS 3D on HTML), each with a solid name plate (Barlow Condensed 600) and a job line: You "asks, reads the answer" (the pad); Context window "kept by the harness" (the rack, the largest station); Model "reads the window, keeps nothing" (the dark slot); Tool, whose job line is the run's tool names or "no tools offered" (the printer). The LOOP/STOP lamp beside the rack.
- Lit and dim: `data-lit` from `activeStations`, set in `apply` with no transition. A dim station's drawing goes to 45 percent and desaturates; plates, labels and numbers stay at full contrast (no text under a dimmed ancestor).
- Metrics are struck numerals on the plates (`plateMetrics`): tokens on Context window with "tokens est.", model calls on Model, tool calls on Tool. `extra` metrics go in one readouts line inside `[data-board]`, under the stations, with the same markup, so no metric is dropped. A changed value keeps a marker underline and a "+N" for the whole step.
- Strips: one per shown block, band with its code, label, tokens, step tag; `data-new` adds a visible "new" tag. Hover or focus lifts a strip to show its text; pressing it turns it over (fields: block, kind, tokens est., cached, event, step); Escape or "Turn back" returns focus to the strip. A turned-over strip stays turned over across steps while it exists.
- Slot: the copied bundle (`[data-slice]`, heights scaled by `slotScale` to the run's largest window), ticks at earlier bundle sizes, "reading N", "N strips copied", or "last read N" when empty. Printer: tool name and args. Pad: the delivered answer. Closing strip "RUN END · N TURNS" with the reason.
- Motion only when `animate`: per event, about 300 ms lift, 600 to 700 ms travel, a settle, ease `var(--ease)`, durations divided by `speed`. Ghosts live in a fly layer with no data hooks and are removed when cancelled. No resize listener on `window`; use a ResizeObserver on the slot well if present.
- `createStage` tests inject a stub renderer through `registry`, so they test the stage, not the board.
- The predict item in `check-ui.js` shows `createFlatRack(run.steps[freezeAt - 1])` under "The run, stopped after step N: <name>", and after a right answer adds `createFlatRack(run.steps[reveal - 1])`; it no longer mounts a second stage.

- [ ] **Step 1: Write the failing tests.**

```js
test('the registry holds only the board', () => assert.deepEqual(Object.keys(RENDERERS), ['board']));
test('createStage mounts what the registry gives it', () => { /* registry: {board: stub}; stub.apply called with step 1's snapshot */ });
test('the predict item shows the window frozen before the asked step, then the step itself', () => {
  /* rows [data-rack-strip] equal MAIN.steps[2].window.blocks ids; after a right answer a second rack equals MAIN.steps[3] */
});
```

```python
def test_lesson_02_2_uses_the_board():
    st = compile_stage(lesson.stage_block, root=ROOT)
    assert st["renderers"] == ["board"] and st["origin"] == "hand-written"
```

Update `test_stage.py` fixtures from `sequence`/`window` to `board`; Task 1's registry test now expects `("board",)`.

- [ ] **Step 2: Run `make test`.** Expected: fails.
- [ ] **Step 3: Implement `board.js` and `board.css`; switch the registry, the build list and the lesson; delete the two renderers; update the predict item and the two skills.**
- [ ] **Step 4: Run `make test`.** Expected: pass. Report the shell size.
- [ ] **Step 5: Browser check** (port 8808) at `#from-one-call-to-a-loop-s4`: `[data-board]`; strips `system, tools, e2, e4, e6`; `[data-station][data-lit]` is window and tool; `[data-slot="empty"]`; `[data-lamp="loop"]`; `[data-metric="window_tokens"] [data-metric-value]` reads 169 and `[data-metric="tool_calls"][data-changed]`. At step 9: `[data-lamp="stop"]`, `[data-run-end="e14"]`, `[data-delivered="e13"]`. Turn strip `e2` over with the keyboard and back with Escape; focus returns to it. With the what-if switch on "The file is missing", step 4 shows an `ERR` strip.
- [ ] **Step 6: Rapid input and the snapshot walk.** Run `for (let i = 0; i < 40; i++) __ahc.stage.goto(1 + (i * 7) % 9, {animate: true}); __ahc.stage.goto(4, {animate: true});` and read the DOM at once: exactly the step 4 state of Step 5. Then run this walk (`[data-metric-value]` holds only the current value, not the struck-out one) and expect `[]`:

```js
const out = [];
for (const v of ['', 'missing-file']) {
  document.querySelector(`[data-whatif] [data-variant="${v}"]`).click();
  const run = __ahc.stage.run;
  for (let n = 1; n <= run.steps.length; n++) {
    __ahc.stage.goto(n, {animate: true});
    const snap = run.steps[n - 1], types = snap.events.map(e => e.type);
    const ids = [...document.querySelectorAll('[data-board] [data-strip]')].map(e => e.dataset.strip);
    if (ids.join() !== snap.window.blocks.map(b => b.id).join()) out.push([v, n, 'strips', ids]);
    for (const [id, val] of Object.entries(snap.metrics)) {
      const el = document.querySelector(`[data-board] [data-metric="${id}"] [data-metric-value]`);
      if (!el || el.textContent !== val.toLocaleString('en-US')) out.push([v, n, id]);
    }
    const reading = types.includes('model.request') && !types.includes('model.response');
    if ((document.querySelector('[data-slot]').dataset.slot === 'reading') !== reading) out.push([v, n, 'slot']);
    const ended = run.steps.slice(0, n).some(s => s.events.some(e => e.type === 'run.end'));
    if (ended && document.querySelector('[data-lamp]').dataset.lamp !== 'stop') out.push([v, n, 'lamp']);
  }
}
out
```

- [ ] **Step 7: Coordinator check** in DevTools: 1280 light and dark, reduced motion (`document.getAnimations().length` is 0 after each of 8 Next presses), rapid input, the walk above, no console errors, contrast of plates and labels on dim stations.
- [ ] **Step 8: Commit.** `git commit -m "Add the board renderer and retire the sequence and window renderers"`

### Task 9: Stage controls, caption and Compare runs

Worktree `s09-stage-controls`, port 8809.

**Files:**
- Create: `course/src/panels/compare.js`
- Modify: `course/src/lesson/stage.js` (the controls, the stage layout, removal of the metrics strip and what-changed panel), `course/src/panels/caption.js`, `course/src/lesson/lesson.js` (passes `compare`), `course/src/styles/stage.css` (rewrite)
- Delete: `course/src/panels/metrics.js`, `course/src/panels/changed.js`
- Test: `course/src/panels/compare.test.js` (new), `course/src/lesson/stage.test.js`, `course/src/styles/stage-css.test.js` (retarget)

**Interfaces:**
- Consumes: `createFlatRack` (Task 7), `createPlayer`, `SPEEDS`, `formatHash`, the store's `speed` pref.
- Produces:

```js
// panels/compare.js
export function compareText(a, b, stepNumber, labelB)   // a, b: StepSnaps -> "At step 4, the file is missing holds the
                                                         //   same number of strips and 30 fewer tokens est."
export function createCompare(el)                        // -> { update({label, snap}, {label, snap}, stepNumber), destroy() }
// lesson/stage.js
export function stepChips(count, index, leftIndex)       // -> [{n, state: 'past'|'now'|'future', left: boolean}]
```

Rules (the reference is `design/mockups/strip-board/stage.js`):
- Order: the run plate and the named step chips; the board (or the compare racks); the controls (Back, Play/Pause, Next, Replay with drawn SVG icons; a segmented scrubber; speed; Compare runs); the caption; the origin note.
- Chips are `<a href="#<slug>-s<n>">` with the step number and name; a click calls `goto(n, {animate: true})` and prevents the default. `aria-current="step"` on the current one, `data-left` on the one just left.
- The scrubber is `<input type="range" data-ctl="scrub" min="1" max="N" step="1">` with `aria-valuetext` "Step 4 of 9: The harness runs the tool", over one segment per step (`aria-hidden`), current segment in ink.
- Speed is a radio group over `SPEEDS`, labels like "1×", saved as the `speed` pref.
- The caption is `aria-live="polite"`: "4 / 9", the step name (Barlow Condensed 500), the role as a drawn shape plus its word, the caption text.
- The metrics strip and the what-changed list are removed; the board carries the metrics. `StepSnap.changed` stays in the contract.
- Compare runs: shown only when `compare` is given; `aria-pressed` toggle; while on, the board's host is hidden (it still receives `apply` with `animate: false`), and two flat racks side by side ("As written" and the variant's label) at the current step, clamped to each run's length, with the `compareText` line in `[data-compare-diff]`. `lesson.js` passes `{a: {label: 'As written', run: main}, b: {label, run}}` for the first variant.
- `stage-css.test.js` becomes: across every file in `course/src/styles/`, the only rules that set `--k` are the seven `[data-kind="…"]` rules in `tokens.css`.

- [ ] **Step 1: Write the failing tests.**

```js
test('compareText at step 4', () => assert.equal(compareText(MAIN.steps[3], MISS.steps[3], 4, 'The file is missing'),
  'At step 4, the file is missing holds the same number of strips and 30 fewer tokens est.'));
test('compareText counts one strip in the singular', ...);   // built inline: one more block -> "1 more strip"
test('stepChips', () => assert.deepEqual(stepChips(4, 2, 0), [
  {n: 1, state: 'past', left: true}, {n: 2, state: 'past', left: false}, {n: 3, state: 'now', left: false}, {n: 4, state: 'future', left: false}]));
```

In `stage.test.js` (stub renderer): the scrubber's `input` event moves to its value; the speed radio sets the player's speed and the pref; with `compare` given, pressing the toggle sets `aria-pressed="true"` and renders two `[data-rack-strip]` groups; without it there is no toggle.

- [ ] **Step 2: Run `make test-js`.** Expected: fails.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `make test`.** Expected: pass. Report the shell size.
- [ ] **Step 5: Browser check** (port 8809): nine `[data-step-chip]`; clicking chip 6 gives `data-step="6"` and hash `-s6`; the scrubber's `aria-valuetext` follows; Compare at step 4 shows `SYS SYS USR CALL RSLT` beside `SYS SYS USR CALL ERR` and the diff line above; no `[data-metric]` outside `[data-board]`.
- [ ] **Step 6: Coordinator check** in DevTools at 1280 and 400, light and dark, reduced motion, rapid input through chips and the scrubber, the key rule with focus on the scrubber (arrows move the range, not twice).
- [ ] **Step 7: Commit.** `git commit -m "Rebuild the stage controls and caption, and add Compare runs"`

### Task 10: The ledger and the strip-back inspector

Worktree `s10-ledger`, port 8810.

**Files:**
- Create: `course/src/styles/ledger.css`
- Modify: `course/src/panels/ledger.js` (rewrite), `course/src/panels/inspector.js` (becomes the back view), `course/src/lesson/stage.js` (the `ledgerEl` option; remove the old inspector wiring)
- Test: `course/src/panels/ledger.test.js`, `course/src/lesson/stage.test.js`

**Interfaces:**
- Consumes: `eventDetail`, `CODE`, `KIND_NAME`, `indexRun` (Task 7); `jsonLines`, `FIELD_NOTES` (unchanged).
- Produces:

```js
// panels/ledger.js
export function ledgerView(snap)       // unchanged
export function ledgerCells(row)       // -> {n, from: 'Harness', to: 'Model', code: 'WIN', kind: 'window copy', message, tokens: '152' | ''}
export function createLedger(el, { run }) // -> { update(snap), setRun(run), destroy() }
// panels/inspector.js
export function createBackView(ix, row, event) // -> element: kind band, eventDetail fields and text, then a tab row
                                               //    whose first tab is "Neutral format": the event as jsonLines with notes
```

Rules:
- A real `<table>` with `<caption class="vh">Messages up to this step</caption>` and `<th scope="col">`: #, From, to (drawn arrow with a hidden "to"), Kind (code and word), Message (a button), Tokens est. Rows of this step are marked in words and weight, not colour alone. Actor labels You, Harness, Model, Tool live in `ledger.js`.
- The Message button (`[data-ledger-open][aria-expanded]`) opens a full-width row under it, `[data-ledger-back]`, with `createBackView`. Several may be open. Each stays open across steps while its row exists; a step back past it closes it. Escape inside a back view closes it and focuses its button.
- Data cells in Red Hat Mono with tabular figures; summaries at wdth 80 to 87.5. The scroller keeps `data-own-keys`.
- `createStage` puts the ledger in `ledgerEl` when given; key "inside" includes it (Task 5).

- [ ] **Step 1: Write the failing tests.**

```js
test('ledgerCells of the first request', () => assert.deepEqual(
  ledgerCells(MAIN.steps[1].ledger.find(r => r.eventId === 'e3')),
  {n: 2, from: 'Harness', to: 'Model', code: 'WIN', kind: 'window copy', message: MAIN.steps[1].ledger[1].label,
   tokens: fmtInt(MAIN.steps[1].ledger[1].tokens)}));
test('ledgerCells with no token count is an empty cell', ...);
```

Fake-DOM tests: opening `e3` at step 2 shows `[data-ledger-back="e3"]` containing "sent whole" and `"tokens_in"` with its note; it is still open after `update` with step 6; after `update` with step 1 it is gone; Escape in it focuses `[data-ledger-open="e3"]`.

- [ ] **Step 2: Run `make test-js`.** Expected: fails.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `make test`.** Expected: pass. Report the shell size.
- [ ] **Step 5: Browser check** (port 8810): at step 4, five `[data-ledger-row]`, two marked as this step; open `e3` with the keyboard: "2 messages and 1 tool definition, sent whole." and the Neutral format lines; step to 6: still open; Escape returns focus; Right with focus on the row button steps the stage.
- [ ] **Step 6: Coordinator check** in DevTools at 1280 and 400 (the table scrolls inside its region, the page does not overflow), light and dark, rapid input (rows equal the step's `ledger`).
- [ ] **Step 7: Commit.** `git commit -m "Rebuild the ledger as a table whose rows turn over to the message"`

### Task 11: The board at 400 px

Worktree `s11-narrow-board`, port 8811.

**Files:**
- Modify: `course/src/styles/board.css` (the narrow layout), `course/src/renderers/board.js` (rack cap and the overflow row), `course/src/renderers/board.layout.js` (`RACK_MAX`), `course/src/styles/stage.css` (narrow block only)
- Test: `course/src/renderers/board.layout.test.js` (the cap constants)

**Interfaces:**
- Consumes: `rackView` (Task 7), `createBoard` (Task 8).
- Produces: `export const RACK_MAX = { wide: 16, narrow: 8 }` in `board.layout.js`; `[data-rack-more]` "+N earlier strips".

The reference board at 400 px is about two screens tall, so the slot and the rack are never seen together. The proposed layout, which the worker may refine as long as the acceptance below holds:
- Below 620 px: a flatter view (`rotateX(8deg)`, no Z rotation, perspective about 1100 px).
- Grid rows: pad and slot side by side; the rack full width; the printer as one line with the lamp beside it as two small LOOP and STOP pills.
- Plates at 18 px with one-line job lines (ellipsis); the pad's delivered answer clamped to three lines (its full text is on the reply strip and in the ledger); the slot's well about 72 px.
- Compact strips about 26 px tall: band code, label, tokens (the step tag and the lifted note hidden); the rack shows the newest `RACK_MAX.narrow` strips and a `[data-rack-more]` row "+N earlier strips" above them when it hides any. The slot's bundle still draws every copied block.

Acceptance (a 400 × 800 viewport): for every step of both runs, the union of the rects of the four `[data-station]` elements and `[data-lamp]` is at most 560 px tall and inside the viewport once the board is scrolled to the top; at most 8 `[data-strip]`; `scrollWidth <= innerWidth`. At 1280 nothing changes.

- [ ] **Step 1: Write the failing test.** `RACK_MAX` deep-equals `{wide: 16, narrow: 8}`, and `rackView(MISS.steps.at(-1).window.blocks, RACK_MAX.narrow).hidden` equals that step's block count minus 8 (or 0).
- [ ] **Step 2: Run `make test-js`.** Expected: fails.
- [ ] **Step 3: Implement** the cap in `board.js` (`matchMedia('(max-width: 620px)')`, re-applied on change) and the layout in `board.css`.
- [ ] **Step 4: Run `make test`.** Expected: pass. Report the shell size.
- [ ] **Step 5: Browser check** (port 8811) in a same-origin iframe 400 × 800: run this inside the frame and expect `[]`.

```js
const fails = [];
for (const v of ['', 'missing-file']) {
  document.querySelector(`[data-whatif] [data-variant="${v}"]`).click();
  for (let s = 1; s <= __ahc.stage.run.steps.length; s++) {
    __ahc.stage.goto(s);
    const board = document.querySelector('[data-board]');
    board.scrollIntoView({block: 'start'});
    const r = [...board.querySelectorAll('[data-station], [data-lamp]')].map(e => e.getBoundingClientRect());
    const top = Math.min(...r.map(x => x.top)), bottom = Math.max(...r.map(x => x.bottom));
    if (bottom - top > 560 || top < 0 || bottom > innerHeight) fails.push([v, s, Math.round(bottom - top)]);
    if (board.querySelectorAll('[data-strip]').length > 8) fails.push([v, s, 'strips']);
    if (document.documentElement.scrollWidth > innerWidth) fails.push([v, s, 'overflow']);
  }
}
fails
```

- [ ] **Step 6: Coordinator check** in DevTools with `emulate` viewport `400x800x1`, light and dark: the script above returns `[]`; one screenshot of step 6 of each run; then 1280 unchanged.
- [ ] **Step 7: Commit.** `git commit -m "Fit the board on one screen at 400 px"`

### Task 12: The lesson page

Worktree `s12-lesson-page`, port 8812.

**Files:**
- Create: `course/src/lesson/terms.js`
- Modify: `course/src/lesson/lesson.js`, `course/src/lesson/model.js`, `course/src/lesson/code-view.js`, `course/src/styles/lesson.css` (rewrite), `course/src/styles/code.css` (the listing)
- Test: `course/src/lesson/model.test.js`, `course/src/lesson/terms.test.js` (new)

**Interfaces:**
- Consumes: `createStage` with `compare` and `ledgerEl`, `createWhatIf`, `createChecks`, `createCodeView`.
- Produces:

```js
// lesson/model.js
export function hotStatus(snap, blockId)   // -> "Step 4, The harness runs the tool: lines 23 to 28." or
                                           //    "Step 1, You ask: no lines in this region."
export function linkText(url)              // -> host without www, plus path without its trailing slash
export function sectionList(bundle)        // -> [[key, label]] for the sections the bundle has, then ['sources', 'Sources']
// lesson/terms.js
export function firstUse(text, term)       // -> {index, length} of the first whole-word use (plural s allowed), or null
export function markTerms(root, terms)     // wraps the first use of each term (longest first) in a button.term
```

Rules (the reference is `design/mockups/strip-board/lesson.js`, `sections.js` and `sheet.css`):
- At 1100 px and up: one sticky section index line across the top (`nav[data-section-index]`, buttons `[data-section-link]` that scroll to their section; `aria-current="location"` on the section in view, from an IntersectionObserver); a 520 px sheet column; the stage column on the right, pinned (sticky) only while "Watch it run", "Under the hood" and "Try it" are in view, so it scrolls away for the later sections; the terms box beside the head and "The problem". The ledger sits in the sheet column under "Watch it run". Below 1100 px everything is one column in reading order.
- "Watch it run" adds two lines of help above the stage: what the stations are, and the key line.
- "Under the hood": each code block as a printed listing (file, region, Red Hat Mono, `data-own-keys` scroller), its hot lines from the step and `[data-code-status]` from `hotStatus`. Code stays text from tokens, never `innerHTML`.
- "Try it" ends with the what-if switch. Switching run keeps the current step (clamped), as the reference does, so Compare and the board line up.
- "In the frameworks": sorted by name, vendor, text, "Read <as_of>:" and the link shown as `linkText`. Sources: title, org and date, link as `linkText`.
- Terms: the first use of each term in the prose is a `button.term` that scrolls to and focuses its definition in the terms box. No `#term-` or `#sec-` hrefs anywhere.
- The breadcrumb's part links to `#home`; the head keeps tier, minutes, steps, prerequisites, the Draft tag and the Done mark (Task 3); the pager stays.
- At 1280 × 860 the pinned stage is at most 800 px tall.

- [ ] **Step 1: Write the failing tests.**

```js
test('hotStatus', () => {
  assert.equal(hotStatus({index: 3, name: 'The harness runs the tool', code: {loop: [[23, 28]]}}, 'loop'),
    'Step 4, The harness runs the tool: lines 23 to 28.');
  assert.equal(hotStatus({index: 0, name: 'You ask', code: {loop: [[5, 5]], tool: [[3, 4], [6, 6]]}}, 'tool'),
    'Step 1, You ask: lines 3 to 4, 6.');
  assert.equal(hotStatus({index: 0, name: 'You ask', code: {}}, 'loop'), 'Step 1, You ask: no lines in this region.');
});
test('linkText', () => assert.equal(linkText('https://www.example.com/docs/a/'), 'example.com/docs/a'));
test('sectionList for 02.2', () => assert.deepEqual(sectionList(BUNDLE_02_2).map(s => s[0]),
  ['problem', 'watch', 'hood', 'try', 'production', 'frameworks', 'check', 'build', 'sources']));
test('firstUse', () => {
  assert.deepEqual(firstUse('Each turn, and turns after', 'turn'), {index: 5, length: 4});
  assert.equal(firstUse('a returning value', 'turn'), null);
  assert.deepEqual(firstUse('Tool calls run', 'tool call'), {index: 0, length: 10});
});
```

- [ ] **Step 2: Run `make test-js`.** Expected: fails.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `make test`.** Expected: pass. Report the shell size.
- [ ] **Step 5: Browser check** (port 8812), in a same-origin iframe 1280 × 860: eight section headings in order plus Sources; scrolling "Under the hood" into view marks its index button `aria-current="location"` and the stage's top stays within 120 px of the viewport top; scrolled to "In the frameworks", the stage's bottom is above the viewport; at step 4 `[data-code-status]` reads "Step 4, The harness runs the tool: lines 23 to 28." and loop lines 23 to 28 carry `data-hot`; activating the first term button focuses its definition and the hash is unchanged; no `a[href^="#"]` other than routes (`#home`, `#<slug>`, `#<slug>-s<n>`).
- [ ] **Step 6: Coordinator check** in DevTools at 1280 × 860 and 400 × 800, light and dark, reduced motion, the key rule (Task 5 cases on the real page), no overflow at 400.
- [ ] **Step 7: Commit.** `git commit -m "Lay out the lesson as a briefing sheet beside the board"`

### Task 13: Checks in the strip language

Worktree `s13-checks`, port 8813.

**Files:**
- Create: `course/src/styles/checks.css`
- Modify: `course/src/lesson/check-ui.js`
- Test: `course/src/lesson/check-ui.test.js`

**Interfaces:**
- Consumes: `grade`, `explain`, `lessonStatus`, `predictSteps` (`checks.js`), `createFlatRack`, the store.
- Produces: unchanged `createChecks(el, { items, stage, store, lessonId, onPassed })`.

Rules (the reference is `createCheck` in `design/mockups/strip-board/sections.js`): each item is a `<form>` with a `<fieldset>`, its legend a strip band "Q1" plus the prompt; whole-row choice cards with native radios or checkboxes; "Check my answer"; after grading every relevant option shows a drawn mark and a word, Right, Not right or Also right (was "Missed"), with its reason; the result in a `role="status"` region. A wrong answer offers "Try again", which clears the marks and the choice. A right answer is stored with `markCheck` and the item settles as today; stored state, the reopened note (Task 3) and "Lesson done" are unchanged. The predict item keeps its flat racks (Task 8).

- [ ] **Step 1: Write the failing tests.** A missed right option's tag reads "Also right"; after a wrong answer "Try again" is shown, and pressing it unchecks every input, clears every tag and removes `data-result`; a right answer hides "Try again".
- [ ] **Step 2: Run `make test-js`.** Expected: fails.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `make test`.** Expected: pass. Report the shell size.
- [ ] **Step 5: Browser check** (port 8813): the predict item graded wrong shows Not right and Also right with reasons, Try again resets it, graded right shows the step 4 rack; all three right gives `[data-lesson-done]` and survives a reload.
- [ ] **Step 6: Coordinator check** in DevTools at 1280 and 400, light and dark; arrows inside a radio group move the choice and do not step the stage.
- [ ] **Step 7: Commit.** `git commit -m "Restyle the checks as strips with drawn verdicts"`

### Task 14: Home, header and drawer

Worktree `s14-home`, port 8814.

**Files:**
- Create: `course/src/shell/map.js`, `course/src/styles/home.css`
- Modify: `course/src/shell/shell.js`, `course/src/shell/model.js`, `course/src/styles/shell.css` (rewrite)
- Test: `course/src/shell/model.test.js`

**Interfaces:**
- Consumes: the index, the store, `homeModel`.
- Produces: `homeModel(index, store, tier)` adds to each lesson `state: 'current' | 'passed' | 'written' | 'blank'` (current is the resume lesson; then passed; then available), to each module `current: boolean`, and at the top `start: {slug, title, id} | null` (the first available lesson in course order, used when there is no resume); `createCourseMap(model) -> element` in `map.js`.

Rules (the reference is `design/mockups/strip-board/home.js` and the home part of `base.css`):
- Header: the course name linking to `#home`, a "Lessons" button that opens the lesson drawer at every width (the sidebar no longer sits beside the page, so the lesson sheet and board fit at 1280), and "Core path N of 64" as text.
- Home: the title, a lead whose numbers come from the index ("130 lessons … in 6 parts and 19 modules"), the Continue plate (`[data-continue]`, a link to `#<slug>-s<n>` with its part and module) from `resume`, or a Start plate from `start` when there is no progress.
- The map (`[data-map]`): one section per part, one bay per module (`[data-bay]`, a plate with its id and title, a foot "N lessons, N written"), one strip per lesson (`[data-map-strip][data-state]`: stamped PASSED, lifted with "Current lesson", written, or blank stock), written lessons as links. The current module's bay has the solid ink plate. A legend explains the states and tier marks in words. No sample progress.
- Below it, the plain lesson list (the current list rows, `[data-lesson]`) as the accessible navigation, with the tier filter (pref `tier`) applying to the list only.

- [ ] **Step 1: Write the failing tests.**

```js
test('map states', () => {
  const m = homeModel(INDEX, storeWith({passed: {'02.2': 'x'}, last: {slug: 'from-one-call-to-a-loop', step: 4}}), 'all');
  assert.equal(find(m, '02.2').state, 'current');
  assert.equal(find(m, '01.1').state, 'blank');
  assert.equal(m.parts.flatMap(p => p.modules).find(x => x.id === '02').current, true);
  const fresh = homeModel(INDEX, storeWith({}), 'all');
  assert.equal(find(fresh, '02.2').state, 'written');
  assert.deepEqual(fresh.start, {slug: 'from-one-call-to-a-loop', title: 'From one call to a loop', id: '02.2'});
  assert.equal(fresh.parts.length, 6);
  assert.equal(fresh.parts.flatMap(p => p.modules).length, 19);
});
```

- [ ] **Step 2: Run `make test-js`.** Expected: fails.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `make test`.** Expected: pass. Report the shell size.
- [ ] **Step 5: Browser check** (port 8814): `#app[data-view="home"]`; 130 `[data-map-strip]`, 19 `[data-bay]`; with no progress a Start plate; after visiting step 4 of 02.2 and returning, a Continue plate to `#from-one-call-to-a-loop-s4` and `[data-map-strip="02.2"][data-state="current"]`; the Core filter leaves 64 list rows; the Lessons drawer opens and closes with Escape at 1280; `#nope` gives home.
- [ ] **Step 6: Load failure** (Review Focus 5): move `course/dist/data/lessons/02-2.json` aside, open the lesson: the message, Retry, and a working Lessons drawer; restore the file.
- [ ] **Step 7: Coordinator check** in DevTools at 1280 and 400, light and dark, no overflow at 400.
- [ ] **Step 8: Commit.** `git commit -m "Draw the course map as a strip board, with the lesson list and drawer"`

### Task 15: Rewrite lesson 02.2 shorter (owner decision 6)

Worktree `s15-rewrite-02-2`, port 8815.

**Files:**
- Modify: `course/lessons/m02/02-2-from-one-call-to-a-loop.md`, `course/volatile/frameworks.yaml` (only if an entry's text is cut)
- Test: `course/build/tests/test_lesson_02_2.py`

**Interfaces:**
- Consumes: `research/m02.md`, the harness v1 code and traces, the lesson as it is.
- Produces: the shorter lesson, not a draft.

The writer invokes `write-lesson` and reads spec 7.3 to 7.5 and `research/recon/system-design-course.md` first. Every requirement of the first plan's Task 19 content table still holds (the problem; nine captions with step 5 on statelessness, step 7 on resending, step 9 on why the loop ended; the code mapping; the what-if question; three to five failure modes; at least three framework entries; the three checks; the build step; the seven terms). Step ids, `take` counts and code refs do not change. Check item ids do not change unless the question's meaning changes. Prose speaks of what the learner sees: the board, its rack, slot, printer and lamp, the ledger, Compare runs; it never mentions lanes, arrows, dots, a metrics strip or a what-changed list.

- [ ] **Step 1: Write the failing test.** Add `learner_words(bundle)` to the test file: words in the section HTML (tags stripped), every caption of every run, every check prompt, option text and `why`, every term definition and every framework text. Run it on a build of the lesson as it is now and write the number into the test as `BASELINE` (about 2,800), with a comment giving the date and commit it was measured at.

```python
def test_lesson_02_2_is_shorter_and_complete(tmp_path):
    build_site(ROOT, tmp_path)                   # test-build runs before make build, so build here
    bundle = json.loads((tmp_path / "data/lessons/02-2.json").read_text())
    assert learner_words(bundle) < BASELINE
    assert bundle["draft"] is False and [c["kind"] for c in bundle["checks"]] == ["predict", "choose", "choose"]
    assert [s["id"] for s in bundle["stage"]["steps"]] == ["ask", "send", "tool-call", "run-tool", "send-again", "second-tool", "send-third", "answer", "deliver"]
    assert not re.search(r"\blanes?\b|\barrows?\b|metrics strip|what[- ]changed", json.dumps(bundle["sections"]), re.I)
```

- [ ] **Step 2: Run `make build && make test-build`.** Expected: the new test fails (not shorter yet).
- [ ] **Step 3: Rewrite the lesson.** Aim at 1,500 to 2,000 learner-facing words; keep everything the content table requires.
- [ ] **Step 4: Run `make test` and the strict build** (`cd course/build && uv run python -m coursebuild build --root ../.. --strict`). Expected: pass; report `learner_words` against the guide.
- [ ] **Step 5: Read the lesson in a browser from top to bottom** (port 8815), stepping both runs, using Compare and completing the checks. Fix anything that reads wrongly against what the board shows.
- [ ] **Step 6: Commit.** `git commit -m "Rewrite lesson 02.2 shorter"`

### Task 16: Fact-check lesson 02.2

Run by the coordinator; fixes by Task 15's worker. No worktree of its own.

- [ ] **Step 1: Fact-check with a fresh, web-enabled reader** (a read-only general-purpose sub-agent on Opus or Fable that has not seen the writing). It gets `research/m02.md`, the lesson file, `course/volatile/frameworks.yaml`, the harness code and the built bundle, and reports every claim it cannot tie to an opened source or to the code, every number that is neither computed, sourced nor labelled, every place the prose disagrees with what the trace and the board show, and every framework entry whose text is not on its linked page.
- [ ] **Step 2: Send blockers and should-fix findings to Task 15's worker;** log nits in `docs/STATUS.md`.
- [ ] **Step 3: Check the fixes** from the diff and the tests (a logic-free text change is not re-reviewed), then `make test` and the strict build. Expected: pass.
- [ ] **Step 4: Commit** (worker). `git commit -m "Fix the fact-check findings in lesson 02.2"`

### Task 17: Finish: docs, checks, review, stop

Worktree `s17-finish` for Steps 1 to 3; Steps 4 to 7 are the coordinator's.

**Files:**
- Modify: `CLAUDE.md`, `docs/README.md`, `tools/check_project_docs.py`, `.claude/skills/verify-in-browser/SKILL.md`, `.claude/skills/add-renderer/SKILL.md`, `.claude/skills/write-lesson/SKILL.md`, `course/src/styles/tokens.css` (remove the legacy alias block)

- [ ] **Step 1: Remove the legacy aliases** from `tokens.css` and run `make test-js`. Expected: Task 6's "every `var()` is declared" test passes, which proves no style still uses an old name. If it fails, the failing names point at the file whose task left them; send that back rather than re-adding an alias.
- [ ] **Step 2: Bring the instructions up to date.** `CLAUDE.md`: this plan as the current plan, `strip-board` in the Git section, the key rule, the glyph rule, the themes rule and the minified size budget (at most 100 lines). `docs/README.md`: this plan, the reference design and `docs/KICKOFF-strip-board.md`. `tools/check_project_docs.py`: require this plan's path. `verify-in-browser`: ports 8800 plus the task number, the DOM hooks from Shared Contracts, the key-rule check, the 400 × 800 fit script from Task 11, `colorScheme` emulation instead of setting `data-theme` where DevTools is available. `add-renderer` and `write-lesson`: the board, the length guide. Run `python3 tools/check_project_docs.py`. Expected: exit 0.
- [ ] **Step 3: Commit** (worker). `git commit -m "Bring the project instructions up to date for the Strip Board"`
- [ ] **Step 4: Coordinator browser checks** of the merged `strip-board` build in DevTools: 1280 × 860 and 400 × 800, light and dark (`colorScheme`), `prefers-reduced-motion: reduce` (`document.getAnimations().length` 0 after stepping), rapid input (Task 8 Step 6 walk returns `[]`), the 400 px fit script (`[]`), the key rule (Task 5 cases), bad links (`#nope`, `#from-one-call-to-a-loop-s99`, `#tokens-and-the-context-window`), requests only to localhost and the two Google Fonts hosts, no console errors. At most three screenshots.
- [ ] **Step 5: Adversarial review.** `/code-review high` on `first-lesson...strip-board`, briefed: "How does this lie to a learner or to the owner?" (a board state the snapshot does not hold, a number neither computed nor labelled, a check that passes without the learner acting, a key that hijacks the page, a size budget passed only on paper). Findings go back to the workers who wrote the code, under the review-twice rule.
- [ ] **Step 6: Run `make test` and the strict build.** Expected: pass; record the shell size against 200,000.
- [ ] **Step 7: Stop for the owner.** Do not publish. Report: the built course served locally, the checks and their results, the code review, the shell size, what was not verified, and the settled questions below for the owner to confirm. Publishing happens only on the owner's word, with `publish-course`, to the artifact in `course/publish.json`.

---

## Open questions, settled by the coordinator

The owner delegated the plan on 2026-12-14 ("go ahead; stop only for critical things"). The
coordinator settled these; each is logged in `docs/STATUS.md` and can be reopened by the owner.

1. **Mixed stages:** keep the whole-stage `authored` label. It never overclaims; per-step labels
   would need a `StepSnap` field, which decision 3 rules out.
2. **Sequence and window are deleted** (Task 8). Spec 8.3's table becomes `board` plus the four
   not yet built, each to be drawn in the board's language.
3. **No "What changed" list:** dropped; strips new to the step carry `data-new` and a "new" tag,
   and changed plate numbers show "+N".
4. **A passed lesson whose check gains an item** keeps its passed record; the lesson page says it
   was passed before a check was added (Task 3). Progress is never taken away.
5. **Sheet width** stays 520 px above 1280 px, as in the reference.
6. **Speed options:** the player's four speeds (0.5, 1, 1.5, 2) stay; the player contract does
   not change for a cosmetic difference.
7. **Rack cap at 400 px:** newest 8 strips and "+N earlier strips", as proposed.
8. **Lesson length:** the test enforces "shorter than today"; the 1,500 to 2,000 guide is checked
   by the coordinator at review.
