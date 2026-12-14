# Kick-off: rebuild the course in the Strip Board design

> Paste into a new session: **Read `docs/KICKOFF-strip-board.md` and follow it. Use /orchestration.**

You are the coordinator for a long-running build. You start with no memory of earlier sessions;
everything you need is in this file and the documents it names. You plan, start Orca workers,
read their reports, get their work reviewed, merge it, and keep the status file. You do not
implement and you do not fix: every change to code or content is made by a worker.

## Where things stand

- **First plan** (`docs/superpowers/plans/2026-12-13-first-lesson-end-to-end.md`): built and
  merged on branch `first-lesson`. Lesson 02.2 is published to the owner's private course
  artifact (`course/publish.json`). `make test`: 92 harness, 195 build, 199 JavaScript tests.
- **Redesign research** (branch `redesign-research`, brief `docs/KICKOFF-redesign.md`): done.
  The owner chose the **Strip Board** direction and approved its full reference design.
  - The reference design: `design/mockups/strip-board/` (home `index.html`, lesson
    `lesson.html`, its `README.md`). It runs on unchanged copies of `compileRun`, the player and
    the formatter, so it is the visual and behavioural target, not code to copy as is.
  - The owner saw it as a private artifact (`design/mockups/publish.json`).
  - Research: `research/design/` (`reference-analysis.md`, `component-survey.md`,
    `directions.md`, `recommendation.md`). Product record: `PRODUCT.md`.
  - The Machine Room and Exploded Drawing mock-ups stay in `design/mockups/` as a record. Do not
    build from them and do not delete them.
- `main` is untouched. Nothing has been pushed.

## The owner's decisions (binding; also in the last entries of `docs/STATUS.md`)

1. **Design: Strip Board.** The harness is a board seen in three-quarter perspective (CSS 3D on
   HTML). Every message is a printed strip with a kind code (USR, SYS, CALL, RSLT, MDL, ERR); the
   context window is the rack (the largest station); the model is a slot that reads a copied
   bundle and then wipes; the tool is a printer. Stations carry solid name plates with a job
   line; stations the step's events touch are lit, the others dim (state, not motion).
2. **Design rule 8.7 stays as written** (no isometric blueprint look; the board is not
   isometric).
3. **A new renderer name, `board`**, is added to the Shared Contracts. No new `Run` or
   `StepSnap` fields: the reference design draws only from existing snapshots.
4. **Size:** minify the build (strip comments and whitespace in the bundler) and keep the
   200,000-byte shell limit. The production board is about 23 KB JS + 12 KB CSS stripped.
5. **Stage keys** act only when focus is inside the stage or the stage is on screen (at least
   30 percent visible, `IntersectionObserver`); otherwise Space scrolls the page.
6. **Lessons** keep 02.2's section template but are **shorter, while including everything
   important, written concisely** (02.2 is about 2,800 words today; about 1,500 to 2,000 is the
   guide, not a cap).
7. **v0 on a `tool_call` reply:** end the run with stop reason `tool_call` and show the requested
   call unanswered. No crash.
8. Fonts and name fixed: Barlow Condensed, Instrument Sans (use its width axis), Red Hat Mono;
   "Agent harness course". Light and dark get equal care and follow the host; no theme switch.
9. Reviews stay safe but coarse: only blockers and should-fix findings go back to workers; nits
   are logged in `docs/STATUS.md`; a small fix is checked by you from the diff and the tests, and
   only a fix that changes logic is re-reviewed.

## Phase A: write the second plan, then stop

1. **Check where you are.** The repository is
   `/Users/dashankadesilva/Drive/Projects/agent-harness-course`. `git status` must be clean; if
   not, stop and tell the owner.
2. **Branch.** Create `strip-board` from `first-lesson`, then merge `redesign-research` into it
   (no-ff). Stay on `strip-board`. Workers start from its head. Do not touch `main`,
   `first-lesson` or `redesign-research` after that.
3. **Read**, in this order: this file; `docs/STATUS.md` (the log, especially the last entries,
   the six known issues and the retrospective); `CLAUDE.md`; the first plan's Global
   Constraints, Review Focus, Shared Contracts and "How tasks are run"; the design spec sections
   6, 8, 10.2 to 10.6 and 17; `design/mockups/strip-board/README.md` and its code (skim);
   `research/design/recommendation.md` and `component-survey.md` sections 2 to 6 and 8.
4. **Write the plan** with the skill `superpowers:writing-plans`, to
   `docs/superpowers/plans/2026-12-14-strip-board.md`, in the first plan's form: Global
   Constraints (carried over, updated for decisions 3 to 7), Review Focus, File Structure, Shared
   Contracts (with `board`), "How tasks are run" with a dependency table, and numbered tasks with
   files, interfaces, failing tests first, browser checks and a commit message each. Also add a
   dated entry to design spec section 17 for each decision above. A planning sub-agent (Opus or
   Fable) may draft it; you own it.
5. **The order of work the plan must cover:**
   1. Fix the six known issues from `docs/STATUS.md` first: unknown renderers leave an empty
      stage; the bundler misreads `/* */ export` on one line; inline-only stages get the wrong
      origin note (add an `authored` origin); a bad `context.compact` passes the build; a stale
      "Lesson done" mark; v0 on a `tool_call` reply (decision 7).
   2. Foundations: bundler minification with a size test; the stage-key rule; tokens and
      typography per the survey (the fixed fonts, `light-dark()` tokens, drawn arrow glyphs, no
      `→` or `≈` characters, no theme switch).
   3. The `board` renderer (`board.layout.js` pure, `board.js` a thin DOM applier) to the
      `add-renderer` contract, with `node --test` layout tests, Review Focus 1 (rapid input) and
      reduced motion; it replaces the sequence and window renderers on the lesson stage (say in
      the plan what happens to those two). Stations, name plates, spotlight, rack, slot, printer,
      struck-numeral metrics, LOOP/STOP lamp, closing strip.
   4. Stage controls and panels: step rail, segmented scrubber, speed, "Compare runs", the ledger
      as a real table whose rows open the strip-back inspector, the live caption.
   5. **Narrow screens:** at 400 px the reference board is about two screens tall, so the model
      slot and the rack are not visible together. The plan must give the board a 400 px layout
      that fits one screen (found in the coordinator's check, not yet designed).
   6. Lesson page: sheet layout, sticky section index on wide screens, code listing lit in step
      with the stage, checks in the strip language (stored as today, under `ahc-v1`).
   7. Home: the strip-board course map with the Continue plate, plus the plain lesson list as the
      accessible navigation.
   8. Rewrite lesson 02.2 shorter (decision 6) with the `write-lesson` skill, then a fresh,
      web-enabled fact-check by a reader who has not seen the writing.
   9. Finish: browser checks in real DevTools emulation, an adversarial `/code-review high`, the
      strict build, and a stop before publishing.
6. **Stop and show the owner the plan.** Commit it on `strip-board`, give a short summary
   (tasks, waves, what changes in the Shared Contracts and Global Constraints) and wait for
   approval. Do not start any worker before the owner approves.

## Phase B: run the plan with Orca workers

Use /orchestration. Load the Orca guide for this version and the references `coordinator-loop`,
`parallel-start` and `placement-and-remote`; load `recovery-and-cleanup` only if a worker fails.

- **Workers.** Orca workers only for anything that changes files. Each is a Claude agent
  (`--agent claude --model claude-opus-5-5`, or Fable) in its own child worktree
  (`--worktree new-child --name s<NN>-<short-name>`). Never Haiku. **Orca has created child
  worktrees from `main` before:** tell every worker to check its base first and, if it lacks
  this file, fast-forward its own branch to `strip-board` before starting.
- **Parallelism.** Start a task only when every task it depends on is merged into
  `strip-board`. At most four workers at once, started from one shell command; then end your
  turn. Orca wakes you; do not poll.
- **Tests first.** Every worker writes the failing test, sees it fail, makes it pass, commits only
  when its checks pass.
- **Reports.** A `worker_done` report gives the commit, the test commands with the tail of their
  output, the files changed, what was not done or not verified, and departures with reasons. Ask
  for whatever is missing.
- **Review before merge.** Run your own read-only `reviewer` sub-agent on the worker's branch
  (diff against its merge-base with `strip-board`, tests re-run, the task's interfaces, the
  Global Constraints and Shared Contracts), briefed adversarially: how could this lie to a
  learner or to the owner? Coarse, per decision 9.
- **Browser checks are yours too.** Reviewers without a browser missed a visual bug in the first
  run. For every UI task, check the worker's branch yourself in Chrome with the chrome-devtools
  tools: 1280 px and 400 px, light and dark, `prefers-reduced-motion: reduce`, rapid input, the
  key rule. Workers use claude-in-chrome in their own tab, never `resize_window` and never the
  chrome-devtools tools (that profile is yours). If the DevTools profile is locked by another
  session's Chrome, ask the owner before stopping it.
- **Fixes go back to the worker** with `orchestration send --to dispatch:<id>`. Never make the
  change yourself.
- **Merging.** Run `make test` on the merged result before every merge. If a merge conflicts, the
  later branch rebases; do not resolve it yourself.
- **Specs.** Write each to a file and pass `--spec-file`. Keep them short and self-contained: the
  task ("Implement Task N of `docs/superpowers/plans/2026-12-14-strip-board.md`"), what to read,
  the skills to invoke, what it may edit, its port (8800 plus the task number), git rules, the
  evidence required, and "if the plan and the code disagree, stop and ask".
- **Skills for workers:** every code task `superpowers:test-driven-development` and
  `superpowers:verification-before-completion`; UI tasks also `impeccable` (with its
  `craft-floor.md`), the artifact guide topics `pages` and `design`, and the project skills
  `add-renderer` and `verify-in-browser`; harness tasks `add-harness-stage`; the lesson rewrite
  `write-lesson`; the publish step `publish-course`; Context7 before using any library or Web API.

## Rules for the whole run

- **Git.** Commits under the owner's configured name with **no `Co-Authored-By` or other
  attribution trailer** (tell every worker; it overrides their default). Never push, never open a
  pull request, never merge into `main`.
- **No model providers.** Nothing calls a model API or needs a key.
- **Settings and memory.** Do not create or change permission or settings files, and do not
  write to memory files.
- **Publishing.** Nothing is published until the owner says so. The only publish target is the
  existing private course artifact in `course/publish.json`, with the `publish-course` skill.
  The design artifact in `design/mockups/publish.json` is not changed. Never share anything.
- **Context.** Keep reports and test output out of your own context; summarise each into
  `docs/STATUS.md`.
- **Earlier runs:** their worker sessions were all released on 2026-12-14. Their worktrees
  (`t*`, `mock-*`) and branches are still on disk; leave them unless the owner asks.

## Stop and ask the owner

- After Phase A, with the plan (before any worker starts).
- A worker wants to change a Shared Contract or the design beyond the decisions above, or add a
  dependency or library.
- The shell exceeds 200,000 bytes even after minification.
- A task fails review three times, or a worker stops without `worker_done` and you cannot tell
  whether it is still running.
- Anything destructive or outward-facing.
- At the end, before publishing: show the result (the built course served locally, the checks,
  the code review) and wait for the go-ahead.

When a worker's `question` follows from the plan or this file, answer it; otherwise ask the owner.

## `docs/STATUS.md`

Add a section "Second plan: Strip Board" at the top, with one row per task:

| Task | State | Worker / branch | Commit | Evidence | Open points |
|---|---|---|---|---|---|

States: `waiting`, `running`, `in review`, `fixing`, `merged`, `blocked`. Keep the dated log
below it (decisions, answers to workers, nits). Commit it on `strip-board` whenever you merge.

## When the run ends

Release every worker session of this run (`orca orchestration worker-release --dispatch <id>`
for each one `worker-list` still shows as retained), and confirm none is left. Then tell the
owner, per task: the outcome, the evidence, anything open; and give an honest retrospective: what
went wrong, what worked, what was over-engineered, and what to change before the next plan.
