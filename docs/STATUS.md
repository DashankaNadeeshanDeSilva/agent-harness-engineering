# Build status

## Second plan: Strip Board

Plan: `docs/superpowers/plans/2026-12-14-strip-board.md`. Brief: `docs/KICKOFF-strip-board.md`.
Branch: `strip-board` (from `first-lesson`, with `redesign-research` merged at 23278ce). Baseline
`make test`: 92 harness, 195 build, 199 JS.

| Task | State | Worker / branch | Commit | Evidence | Open points |
|---|---|---|---|---|---|
| 1 Stage honesty fixes (a, c, d) | merged | ctx_530572274fca / s01-stage-honesty | 378ca23, ca12881 | tests red→green; make test 98/209/209 on the merge; worker browser check on 8801: [data-stage-error] shown, stage still steps; reviewer probed compaction against run.js windowAfter | review round 1 FINDINGS (1 should-fix), round 2 checked by coordinator from the diff |
| 2 Bundler comment fix and minifier (b) | merged | ctx_6207b87f18ab / s02-minifier | 568e005 | tests red→green; make test 98/234/209 on the merge; shell 145,241 B minified (was 176,460+); node --check ok; reviewer: 30+ JS and CSS probes identical before/after, suite-on-minified test mutation-checked | review CLEAN (round 1) |
| 3 Lesson-done mark (e) | merged | ctx_0c3e899da14b / s03-lesson-done | 682a29e | tests red→green; make test 98/195/203 on the merge; worker browser check on 8803: done, reopened note, passed time unchanged | review CLEAN (round 1); no coordinator DevTools check (no layout change) |
| 4 v0 on a tool-call reply (f) | merged | ctx_af1ab3797b50 / s04-v0-tool-call | 3da341f | tests red→green; make test 98/195/199; reviewer re-ran v0 with `--offer-read-file`: golden trace byte-identical; single-call region md5 unchanged | review CLEAN (round 1) |
| 5 Stage-key rule | merged | ctx_fe600d15aef5 / s05-stage-keys | edabdda, 4179f54 | tests red→green; make test 98/234/253; worker real-key browser check on 8805: Space off screen scrolls (4749→6381, step 1), on screen steps/plays without scrolling, own-keys scrollers keep arrows, Space on Next presses once | review round 1 FINDINGS (1 should-fix), round 2 from the diff; coordinator DevTools check PASS (see log) |
| 6 Tokens and typography | merged | ctx_48367d84ebae / s06-tokens | 31fda06 | tests red→green (16 JS + fonts + glyph); make test 98/236/258; worker browser check on 8806: light/dark follow the system, all six font faces load, no glyphs, no overflow; reviewer computed contrast of every token pair in both schemes | review CLEAN of blockers; 2 should-fix deferred by coordinator to Tasks 8 and 14 (files they replace) |
| 7 Board layout and flat rack | merged | ctx_9b7ff1455b36 / s07-board-layout | 2e32922, 5a03c26 | tests red→green, 6 mutations caught; reviewer computed every step of both 02.2 runs: rack = window blocks, bundles sum to tokens_in, plates = metrics | review round 1 FINDINGS (2 should-fix), round 2 checked by coordinator from the diff |
| 8 Board renderer, switch to it | merged | ctx_19f689ab7bb9 / s08-board | 616e7d9 | tests red→green; strict build ok; coordinator DevTools (port 8908): snapshot equality after rapid input, 0 animations under reduced motion, light/dark 1280/400; reviewer traced state-first in apply() | review round 1: 1 should-fix (predict flat racks unstyled) covered by Task 9's flat-rack styles, checked at Task 9 rebase |
| 9 Controls, caption, Compare runs | merged | ctx_d00678e97242 (follow-ups ctx_b1bdce135d39, ctx_7124c2af188d) / s09-stage-controls | 0dcb84c, 02ec707 | tests red→green; make test 98/239/274 on the merge; shell 178,685 B; coordinator DevTools 400 light: Compare at s4 racks SYS SYS USR CALL RSLT / ... ERR, diff line computed, board hidden, no overflow, 0 animations under reduced motion; 1280 dark controls | review round 1: 2 should-fix (rebase-tied); round 2 by coordinator (diff, tests, DevTools) |
| 10 Ledger and strip-back inspector | merged | ctx_f3dddcce9b35 (follow-up ctx_6a5790dbae7c) / s10-ledger | 4cbaadb, 6489d0b | tests red→green; make test 98/239/297 on the merge; shell 181,883 B; coordinator DevTools 400 dark + reduced motion: every step of both runs ledger ids and board strips equal the snapshot, 0 animations; one ledger, none in Check; e3 opens with est. | review round 1: 1 should-fix closed by the rebase; round 2 by coordinator (tests, DevTools) |
| 11 The board at 400 px | merged | ctx_273488455264 / s11-narrow-board | 35bf049 | tests red→green; make test 98/239/305 on the merge; shell 186,625 B; coordinator DevTools 400x800 light and dark: fit script [] on every step of both runs (largest station span 540 of 560), strips + '+N' = blocks, no overflow, 0 animations; board, controls and caption on one screen | review CLEAN (round 1) |
| 12 Lesson page | merged | ctx_974dcf2dd64c (follow-up ctx_f99c28449198) / s12-lesson-page | e19f3b9, 8b3ac92 | tests red→green; make test 98/239/329 on the merge; shell 193,569 B; coordinator DevTools 1280 light/dark, 400 dark: hot lines, status line, section index, keys off past Try it, chips uncut, no overflow, 0 animations | round 1 FINDINGS (caption off screen); round 2 by coordinator: **fix ineffective in a real viewport** (lesson.js:340 measures `boardCol.firstElementChild`, not the stage; `--pin-top` stays 46 px; caption bottom 932 > 860 at missing-file step 9). Carried to Task 17 Step 5 (two-review rule) |
| 13 Checks in the strip language | merged | ctx_bd2ea20e8d93 (follow-up ctx_2a248cbe690b) / s13-checks | 06c3970, 6d3b110 | tests red→green; make test 98/239/314 on the merge; shell 188,117 B; coordinator DevTools 1280 light, real Enter on a focused checkbox: wrong, verdicts and reasons, focus on Try again | review round 1: 1 should-fix (focus); round 2 by coordinator (tests, DevTools). Open: focus falls to body after a RIGHT answer submitted from an input (for Task 17's review round) |
| 14 Home, header and drawer | merged | ctx_da77f4a54aed / s14-home | 3339df9, 6068361 | tests red→green; coordinator DevTools: 1280 dark Continue to -s4, 02.2 current, bay 02 current; 400 light after fold: page 6,014 px (was ~20,300), only bay 02 open, fold buttons aria-expanded, state said once, no overflow | review round 1 FINDINGS (home.css) + coordinator's 400 px finding; round 2 by coordinator DevTools + diff |
| 15 Rewrite 02.2 shorter | merged | ctx_d39cc1cca7cf / s15-rewrite-02-2 | 5ac8d2c, 5695d8f | length test red→green; 2,149 learner words (was 2,823); strict build ok; captions ≤ 2 lines at 600 px; coordinator read-through of all 9 captions against the trace | round 1 = Task 16 fact-check + coordinator read-through; round 2 coordinator diff check (Gemini claim matches brief L73/L76, source 17) |
| 16 Fact-check 02.2 | done | coordinator's fresh web-enabled reader | (n/a) | 17 sources opened, ~80 claims; both Build-step commands and both fixtures re-run byte-identical; all six framework entries on their one linked page; 6 vendors alphabetical | FINDINGS: 1 should-fix + 4 nits, sent to Task 15 | | | |
| 17 Finish: docs, checks, review, stop | stopped for owner | ctx_461a5903fb25 / s17-finish (Steps 1-3); coordinator Steps 4-7 | fb0f995 (+ carried fixes 13: check-ui focus, 12: d3f8a50) | make test 98/241/332; strict build: shell 193,442 / 200,000, 02-2 47,852, index 23,890; docs check 0; no glyphs; DevTools at true 1280x860 and 400x800, light/dark, reduced motion, rapid input, fit script [], key rule with real keys, bad links, requests localhost + Google Fonts only | owner: Space while pinned (code review); publishing to the artifact; GitHub release choices |

### Log

- 2026-12-14: Phase A. `strip-board` created; baseline green. Plan drafted by an Opus planning
  sub-agent, reviewed and owned by the coordinator; spec section 17 entries 5 to 13 added.
- 2026-12-14: **Owner instructions.** (1) Review twice only: at most two review rounds per task,
  then ask the owner. (2) Workers may run their own sub-agents in parallel (Opus or Fable),
  editing only their task's files, never committing; they tell the coordinator first and list
  them in `worker_done`. (3) **The owner approved the plan in advance** ("I trust you on the
  plan; go ahead with development; only stop and ask if there is a critical thing"). Phase B
  starts without a separate approval stop.
- 2026-12-14: Coordinator settled the plan's eight open questions (see the plan's last section):
  whole-stage `authored` label; sequence and window deleted; no "what changed" list (`data-new`
  instead); a passed lesson stays passed when an item is added; sheet 520 px; four speeds kept;
  rack cap 8 at 400 px; length test "shorter than today", guide checked at review.

- 2026-12-14: Plan committed (fb35d4e). Orca Run run_6f1dd2538a92. Wave 1 started from
  `strip-board`: Tasks 1 to 4 (agent claude, claude-opus-5-5, child worktrees with
  `--base-branch strip-board`).
- 2026-12-14: Task 4 review CLEAN, merged; `make test` 98/195/199 on the merge. Nits logged:
  (a) the v0 tool-call fixture run without `--offer-read-file` writes a trace where the model
  calls `read_file` with no tools offered (ScriptedProvider does not check offered tools);
  (b) for Task 15: the lesson's suggested `diff -u` of v0 and v1 now also shows the
  `READ_FILE_SPEC` block as v0-only noise.
- 2026-12-14: Task 3 review CLEAN, merged. Worker departure accepted: on re-finishing a reopened
  lesson, `onPassed` fires (not `markPassed`) so the head gets its Done mark; fires at most once.
  Nits logged: no node test for the head Done mark in lesson.js (browser only); reopened note
  reuses `.chk-tally`; a lesson whose checks were all removed loses its head mark while home
  still shows it passed (plan's rule); note says "a check was added" even for a rename.
- 2026-12-14: Task 1 review: one should-fix sent back (follow-up ctx_d5a3249eaac2): the
  variant-origin check was skipped whenever either run had an inline step, so two traces of
  different origins could share a stage. Fix (compare the traces' own origins whenever both runs
  read a trace, 3 new tests) checked by the coordinator from the diff; merged. Nits logged:
  `.stage-error` unstyled; a renderer that throws in `create` still breaks the whole stage
  (pre-existing); `registry` option arrives in Task 8.
- 2026-12-14: Task 5 started (depends on Task 1). Task 7 in review.
- 2026-12-14: Task 2 review CLEAN, merged. Shell 145,241 of 200,000 B on the merge (budget is
  measured on the minified files). Nits logged: **a regex literal straight after `)`
  (`if (x) /a  b/.test(s)`) is read as division and silently changes behaviour; rule for every
  later JS task: assign such a regex to a `const` first** (Task 17 puts it in add-renderer);
  `o.in / 2` fails closed as "unterminated regex"; CSS: escaped newline in a string loses its
  indent, `url(a/*b.png)` unquoted eats the file, unterminated CSS comment not reported; the
  suite-on-minified test hides node output.
- 2026-12-14: Task 7 review: two should-fix, settled by coordinator decisions (plan gaps):
  (1) `bundleOf` returns `{slices, exact}`; an inexact bundle (recorded or authored traces) takes
  leading blocks up to the first whose running total reaches `tokens_in`, and **Task 8 shows a
  visible "slices not to scale" note when `reading.exact` is false**; (2) the lamp stays LOOP while
  the slot reads an unanswered request; `run.end` forces STOP. Fix checked from the diff; merged.
  Interface change for Task 8: `bundleOf(...)` is an object, `reading.slices`/`reading.exact`.
  Nits logged: printer `args` joins values only (nested args print `[object Object]`);
  `callBlock` and `max` untested; turn-limit test fakes its own `run.end`.
- 2026-12-14: The chrome-devtools profile is held by a Chrome (pid 73701) started at 15:38 by
  another session's chrome-devtools-mcp (pid 61085). Not stopped: asked the owner.
- 2026-12-14: Task 5 review: one should-fix sent back: Space toggled play on a focused link,
  role=link or role=checkbox (the rule says links too). Fixed (interactive roles and `a[href]`
  keep Space; observer made in try/catch before the listener), checked from the diff, merged.
  Nits logged: for Task 11, `intersectionRatio` is of the view's own area, so a view taller than
  about 3.3 viewports can never reach 0.3 (keys then need focus); for Task 14, visibility ignores
  overlays (drawer open over a visible stage still takes arrows); help line says "on screen" but
  focus inside also works. Task 6 started.
- 2026-12-14: Task 6 review: two should-fix, **deferred by coordinator decision** because the
  files are replaced in this wave: (1) the old window view's `.win-mark` labels fall to 2.97:1
  (tool call) and 4.43:1 (tool result) in light mode (window view deleted by Task 8); (2)
  `shell.css` still overrides the new base type (16px/1.55, `::selection`, kbd size;
  `stage.css .keys kbd`), so the new type is not yet on screen (Task 14 must drop those lines;
  Task 9 the `.keys kbd` rule). Merged. Notes for later tasks: light `--k-toolcall` is 2.97:1 on
  `--page` and 2.49:1 on `--board` (kind colour as a swatch only on `--stock`, text on a kind
  uses its `-ink`); Instrument Sans turns `->` into an arrow (lesson has `-> str`): prose and
  listings must set `font-variant-ligatures: no-common-ligatures no-contextual` where code text
  appears (Tasks 10, 12); glyph test does not scan index.html or CSS escapes (none present);
  `changed.js` comment still shows an arrow; `color-mix(--accent ...)` hovers are now no-ops.
- 2026-12-14: Wave 3 started from c16906e: Tasks 8, 9, 10, 14 (merge order 8, 9, 10 for stage.js).
- 2026-12-14: Owner allowed stopping the leftover DevTools Chrome (pid 73701, its MCP 61085);
  both stopped. Coordinator DevTools check of Task 5 on strip-board c16906e: 1280x860 dark +
  reduced motion: off screen, Space scrolls (4855 to 5694), player stays paused at step 1; on
  screen, Right Right steps without scroll and Space plays (dwell per step is long, about 8 s);
  400x800 light: data-keys off at top, on at the view (1,102 px tall), no sideways overflow;
  40 animated gotos then goto(6) leave step 6; 0 animations under reduced motion; console only
  the favicon 404 (pre-existing).
- 2026-12-14: Answered Task 9: `build_site` checked the budgets on the unminified test build too
  (201,583 B there; 161,672 B minified). Task 9 may edit site.py and test_site.py for one change:
  budgets are checked on the minified build only (the plan's rule). Task 9 also drops the dead
  sequence/window styles and the old ledger/inspector rules from stage.css.
- 2026-12-14: Task 10 reported (03243fa). Review: one should-fix, the predict item's mini stage
  now shows a visible, focusable second ledger (its `.stage-books` hiding rule no longer
  matches). Task 8 replaces that mini stage with flat racks, so the coordinator holds Task 10
  until its rebase onto Tasks 8 and 9, then checks: no second `[data-ledger-row]` set on the
  page; if any remains, the fix goes back. With the rebase: add `tabpanel` to the Space roles
  (Space on the back view's panel plays the stage). Nits logged: `.bv-text` scrolls but is not
  focusable; `createLedger` without a run crashes on open (stage always sets one); `setRun` does
  not move focus off a removed row; rows-follow test compares ids only (cells rebuilt by
  signature).
- 2026-12-14: Task 8 asked for the same site.py budget change; allowed (Task 8 merges first, its
  version lands; Task 9 takes it at rebase) and a new `course/src/renderers/board.test.js` for a
  pure `slotText(state)`. Task 9 reported (07fc245, minified shell 152,115 B) and Task 14
  reported (3339df9, 154,036 B); both in review. Task 9's current dispatch is ctx_b1bdce135d39.
- 2026-12-14: Coordinator DevTools look at Task 14 (port 8914): 400x800 light, no progress:
  Start plate to `#from-one-call-to-a-loop`, 19 bays, 130 strips (129 blank, 1 written), 130 list
  rows, no overflow; 1280x860 dark after step 4: Continue plate to `-s4`, strip 02.2 current, bay
  02 current. Notes: at 400 px the map is about 8,600 px tall and the plain list then repeats all
  130 rows; the current strip's text reads "Current lesson, current lesson" (doubled label).
- 2026-12-14: Task 8 reported (616e7d9, minified shell 170,046 B). Coordinator DevTools check on
  a copy of its build (port 8908): 1280x860 light step 4: strips system tools e2 e4 e6(new), lit
  window+tool, slot empty, lamp loop, plates 169!/1/1!; 40 animated gotos then goto(6): strips
  equal `run.steps[5].window.blocks`, plates equal metrics, 0 running animations and 0 ghosts
  after 3 s; 400x800 dark + reduced motion: 0 animations on each of 8 animated steps, lamp STOP
  and RUN END at step 9, no sideways overflow; board 1,028 px tall, stations span 984 px (Task
  11 fits it). Task 14 sent back: home.css split, bays fold below 620 px (coordinator decision:
  the 400 px home was ~8,600 px of map plus 130 list rows), doubled "Current lesson" text.
- 2026-12-14: Task 9 review: logic CLEAN (compareText checked at every step of both runs, chip
  clicks apply once with no history entry, scrubber does not double-step, speed pref saved, no
  glyphs, budgets enforced on the real build). Two should-fix tied to the rebase: merge 8, 9, 10
  back to back (Task 9 alone leaves the old ledger unstyled), and a test that a what-if switch
  during Compare keeps the board hidden. Sent with the rebase once Task 8 merges, plus two small
  nits (modifier clicks on chips; "the same number of tokens est." wording).
- 2026-12-14: Answered Task 14: folding the map alone gives 0.71 of the 400 px page (the list is
  ~11,400 px of 20,278); chose option B: below 620 px the plain list also folds by module (button
  with aria-expanded and counts, current or Start module open, tier filter still applies).
- 2026-12-14: Task 14 merged after the coordinator's round-2 check. Task 8 merged; shell 180,654
  of 200,000 B on strip-board (Tasks 9 and 10 still to come: watch the budget). Task 8 nits, for
  Task 11 (which edits board.js): the slot's "reading N", "last read N" and tick labels lack
  "est."; slot scale, tick positions and "+N" are computed in board.js without tests (ticks a
  few px off the slices); focus falls to body when a focused strip leaves the rack on step back.
  Other nits: a flipped strip resets on a run switch; if `play()` throws, caption and ledger are
  not updated; verify-in-browser still lists removed hooks (Task 17).
- 2026-12-14: Answered Task 13: new `ck-` class names, and it may delete the old check rules in
  lesson.css (lines 114-171, incl. dead `.chk-stage`); Task 12 rebases onto it.
- 2026-12-14: Task 9 merged after rebase onto Task 8. Flat racks now styled everywhere (Task 8's
  should-fix closed: the predict item's racks are styled). Note for Task 12: the step-chip rail
  scrolls sideways and clips a chip mid-label even at 1280 ("el asks for a tool"); in the 640 px
  stage column chips must not be cut mid-label. The stage is ~2,060 px tall at 1280 before Task
  12's pinned layout.
- 2026-12-14: Task 10 sent its rebase with the review items (follow-up ctx_6a5790dbae7c). Task 11
  started from e48ae04, also carrying Task 8's slot nits (est. labels, tested tick arithmetic,
  focus when a strip leaves the rack).
- 2026-12-14: Task 10 merged after its rebase. Lesson for checks: a DevTools page kept a stale
  app.js across a same-URL navigation even with ignoreCache; always hard-reload after a rebuild
  and confirm a hook unique to the new build before trusting a check. Task 13 reported
  (06c3970, shell 182,107 B before Task 10); in review. Task 12 started.
- 2026-12-14: Task 13 review: one should-fix sent back: focus moves to Try again only when the
  submit button had focus (Enter on a radio, or Safari, drops focus to body). With it: restore
  `accent-color` on inputs; one announcement per answer. Nits logged: `explain`'s wrong title is
  unused and contradicts Try again; wrong unchosen options show no verdict (plan allows).
- 2026-12-14: Task 11 merged. Reviewer computed every step of both runs: only system/tools are
  ever hidden (missing-file steps 7 to 9), never a new or event-touched strip; plate total counts
  all blocks; ticks fit the 72 px well. Nits logged: strip faces show bare token counts ("est."
  on the plate only); `.bd-delta` 12.5 px; "+N" row counts as a list item; a dead flex rule;
  tick test partly repeats its formula; `.bd-view { overflow-x: clip }` could hide in-board
  overflow from the scrollWidth test (screenshots showed no clipped plates beyond the planned
  ellipsis on job lines).
- 2026-12-14: Task 13 merged; shell 188,117 of 200,000 B with only Task 12 (lesson page) still
  to change the shell. Open point carried to Task 17 Step 5: after a RIGHT answer submitted with
  Enter from a focused input, the inputs lock and focus falls to body (same class as the fixed
  wrong-answer case). Not sent back now: Task 13 has used its two review rounds.
- 2026-12-14: Answered Task 12 (pinned stage was 1,005 px at 1280x860; reference 781): may edit
  stage.css, stage.js and stage.test.js to drop the old 1180 px lesson width, show chips as
  numbers with only the current chip named (no sideways scroller), put the controls on one row,
  add `originEl` and `keyHelp` options, and join the caption head into one line. board.css
  untouched. Shell on its branch 193,443 B.
- 2026-12-14: **Owner restated: two reviews in total per task.** Applied as: round 1 = reviewer
  + coordinator browser check together; round 2 = coordinator's check of the fix (diff, tests,
  browser); nothing goes back a third time (leftovers are logged or carried to Task 17).
- 2026-12-14: Task 12 round 1 (reviewer + coordinator DevTools 1280 light and 400 dark): one
  should-fix, the pinned stage (773 to 946 px at 1280x860) pushes the caption off screen on long
  steps (whole caption hidden at missing-file step 9). Fix sent: sticky top from a pure
  `stickyTop(viewportH, stageH)` via ResizeObserver. Nits logged: sections without content keep
  headings but lose index buttons; "stop condition" never marked as a first use (Task 15);
  `pq-n` lost its CSS; no test that frameworks are sorted.
- 2026-12-14: Task 12 merged after its second round. Open, carried to Task 17 Step 5: the
  pinned stage's sticky offset never changes in a real viewport because `pin()` measures
  `boardCol.firstElementChild` (not `[data-stage]`), so long steps still push the caption below
  the screen (the worker's iframe check did not catch it). One-line fix.
- 2026-12-14: **Owner request: publish as open source on GitHub.** Decisions: prepare now, publish
  only after the build ends and on the owner's OK; public repo
  `DashankaNadeeshanDeSilva/agent-harness-engineering`; MIT; full `strip-board` history with
  author/committer emails rewritten to the GitHub noreply address in the published copy only;
  a public README. A sub-agent prepares it in a separate clone in the scratchpad (audit for
  secrets, personal data and artifact slugs; README, LICENSE, a repeatable PUBLISH procedure);
  it creates and pushes nothing, and does not touch this repository or the workers.
- 2026-12-14: Publish copy prepared (scratchpad/publish: rehearsal clone, LICENSE, README,
  PUBLISH.md); 196 commits, tree identical, only the noreply email. Owner to decide at the end:
  redact artifact slugs and local paths (tree only or history too), keep or trim run ids.
  **GitHub Pages: later, at the end** (owner), not part of the first publish.
- 2026-12-14: Task 15 reported (5ac8d2c): 2,121 learner-facing words (baseline 2,823; guide
  1,500 to 2,000, accepted: nothing important cut), captions one or two lines at 600 px, strict
  build ok, bundle 47,658 B. Its round 1 review is Task 16's fresh fact-check plus the
  coordinator's read-through; round 2 is the coordinator's check of the fixes.
- 2026-12-14: Task 16 fact-check: no blockers. Sent to Task 15 (one batch, text only): the
  Check `why` "169 tokens" without "est."; the step 5 caption's unqualified "The model kept
  nothing" (coordinator's read-through; the brief's qualified wording); "the model never runs a
  tool itself" (providers also run server tools); Willison's "LLM agent" wording; statelessness
  named for one vendor only (Anthropic is 8 of 15 sources); "no answer" vs CLI printing refusal
  text.
- 2026-12-14: Task 15 merged after the fact-check fixes. Task 17 started (worker for Steps 1 to
  3; coordinator Steps 4 to 7). Step 5 `/code-review high` on first-lesson...strip-board started
  in parallel (code unaffected by the docs step).
- 2026-12-14: Task 17 Steps 1 to 3 merged (fb0f995): legacy token aliases removed (inverse guard
  test), CLAUDE.md 98 lines on the strip-board plan, docs index, check_project_docs extended,
  verify-in-browser / add-renderer / write-lesson rewritten; checked by the coordinator from the
  diff, `make test` 98/241/329, docs check exit 0. Allowed edits: tokens.test.js (inverse test),
  test_site.py marker `--bg` to `--page`. Not done: skill pressure tests.
- 2026-12-14: Task 17 Step 5 `/code-review high` (first-lesson...strip-board), adversarial brief:
  one important finding: on wide screens, while the board is pinned beside "Under the hood" and
  "Try it", Space plays the board instead of scrolling the page (the pinned board is always at
  least 30 percent visible). This is the behaviour of owner decision 5 and of the approved
  reference design, so it is **put to the owner** at the stop, not changed. The two carried
  findings sent in one round: Task 12's worker (pinned offset measures `firstElementChild`) and
  Task 13's worker (focus to body after a right answer).
- 2026-12-14: Task 13 carried fix merged: after a right answer focus goes to the item's legend
  (tabindex -1), one status announcement, nothing focused on mount; 2 tests (first red before);
  worker real-key check. Checked by the coordinator from the diff and tests.
- 2026-12-14: Task 12 carried fix merged (d3f8a50: `pinStage` measures `[data-stage]` and re-pins
  synchronously on each step). **Coordinator error found:** the DevTools tab was at 90 percent
  browser zoom (devicePixelRatio 0.9), so every coordinator "1280x860" check this run was really
  1422x955 CSS px and "400x800" about 444x889. The reported Task 12 round-2 "failure" (caption
  932 > 860) was a measuring error: the real viewport was 955 and the pin of 46 was correct; the
  worker was right. Verified at a true 1280x860 (emulation 1152x774 at 0.9 zoom): every step of
  both runs keeps the caption on screen (tops 46...24 and 46...-94). Step 4's full pass is
  re-run at true sizes, including the 400x800 fit.
- 2026-12-14: Step 4 coordinator DevTools pass at TRUE sizes (zoom compensated): 400x800 light
  and dark, reduced motion: fit script [] on all 18 steps (largest span 540 of 560), rack and
  ledger equal the snapshot, no overflow, 0 animations, rapid input exact at step 6; bad links
  `#nope` and an unwritten slug go home, `-s99` clamps to 9; requests only localhost and
  fonts.googleapis.com; 1280x860: real Space off screen scrolls (5018 to 5809, paused), on screen
  Right then Space steps and plays without scrolling; pinned captions on screen at every step.
  Step 6: `make test` 98/241/332, strict build passes. All 16 retained workers released; none
  left. **Run stopped at Task 17 Step 7 for the owner.** Nothing published.
- 2026-12-14: **Owner decisions at the stop.** (1) Space while the board is pinned: keep as it
  is. (2) Publish to the private course artifact: go. (3) GitHub release: as recommended:
  redact the artifact slugs and local paths in a final commit of the public copy only (history
  keeps them), keep the Orca run ids, full history with the noreply email, MIT, public repo
  `agent-harness-engineering`; Pages later.
- 2026-12-14: **Published** to the private course artifact (publish-course skill): version
  1797275426-5aed, replace mode, five files matching the build by sha256, read mode owner. The
  published page checked in the owner's Chrome at step 4 (board, ledger, caption, dark theme).
  Recorded in `course/publish.json` and `docs/artifact-runtime-notes.md`.
- 2026-12-14: **Open-source release published** by a sub-agent from a fresh clone:
  https://github.com/DashankaNadeeshanDeSilva/agent-harness-engineering, public, `main`, MIT
  detected. 214 commits rewritten to the GitHub noreply email (tree identical to 9755cfb) plus
  765c073 "Add licence and public README, and blank private links" (artifact slugs/URLs and
  local paths blanked in the tree only; history keeps them, owner's choice; run ids kept).
  Coordinator confirmed visibility, branch, licence and the head commit's email with `gh`. This
  repository has no remote and is untouched. Public history has different commit ids from this
  one. GitHub Pages: later.

# Build status: first lesson

Plan: `docs/superpowers/plans/2026-12-13-first-lesson-end-to-end.md`. Brief: `docs/KICKOFF.md`.
Branch: `first-lesson` (from `main` at e6f4e84). Coordinator updates this file after every report,
review and merge.

| Task | State | Worker / branch | Commit | Evidence | Open points |
|---|---|---|---|---|---|
| 0 Project instructions and skills | merged | ctx_51f3ae1aae59 / t00-project-docs | 25ec0cc, 95f00fa | checker red (7 missing) → exit 0; mutation test of checker (13 defects caught); CLAUDE.md 75 lines; skill bodies 63-116 lines | skill pressure tests not run (no sub-agents for workers); T20 must strip 'which task builds it' notes |
| 1 Scaffold and runtime probe | merged | ctx_d463b9192425 / t01-scaffold-probe | ba93fdf | make test red→green (3 suites); probe: script, module, fetch, storage, hash all ok; artifact private, v1797235442-f27a | make build fails until T10 (expected) |
| 2 Research brief | merged | ctx_ae72a56cb266 / t02-research-brief | 1dc3e9e, 53f85e2, 959d006 | 34 sources (32 opened, 9 orgs); 6 frameworks from 6 vendors; every framework default and the incident re-checked at the source by the reviewer; no topic claim cites a not-opened source | grammar nit at L262 (Claims not confirmed); only one primary incident found (Anthropic) |
| 3 Harness plumbing | merged | ctx_dca763cf35e7 / t03-harness-plumbing | 011899d | make test-harness red (import) → 69 passed | message_tokens estimates the concatenation; TraceWriter truncates on creation |
| 4 Harness v0 | merged | ctx_2fee13b3d636 / t04-harness-v0 | 72701d8, 2639012 | test_v00 red → 5 passed; golden trace re-run byte-identical; tokens 28+6=34 | a `tool_call` reply fails run.end schema validation (no reason value; not mapped, as instructed) |
| 5 Harness v1 | merged | ctx_7825bcba1469 / t05-harness-v1 | 27b0fe4, 6d39f10 | test_v01 red → 18 passed (92 harness after fixes); traces 14 and 18 events, regenerate byte-identical; CLI summaries 3/2/end, 4/3/end | 9 design choices listed for review; README's v0 section unverified on its branch |
| 6 Syllabus and index | merged | ctx_6bfafe031c83 / t06-syllabus-index | c4708aa | make test-build red (import) → 11 passed; YAML cross-checked against syllabus.md (130 rows) | extra rule: ids must be quoted strings; course title taken from CLAUDE.md |
| 7 Lesson parser | merged | ctx_170ff0e8b50c / t07-lesson-parser | ac3e88e, b61422d | make test-build red → 97 passed after fixes; 10 mutation breaks caught | 5 rules added beyond the plan's table, under review |
| 8 Stage compiler | merged | ctx_9fab508b2daa / t08-stage-compiler | 5d90bcc, a6b9810 | make test-build red (import) → 133 passed after fixes; main 9 steps [2,1,1,2,1,3,1,1,2]; variant 9 steps, 18 events | 5 decisions beyond the plan under review |
| 9 Code regions | merged | ctx_b36a32c7ceed / t09-code-regions | 85cf39f | make test-build red → 160 passed; refs on all 9 main and 9 variant steps, checked against trace events by a test | provides `compile_lesson_stage` for T10; extra guards (nested markers, empty region, files outside harness/) |
| 10 Bundler and build | merged | ctx_2da409a03d2c / t10-bundler-build | 5bd9504 | make test-build red → 191 passed; build: 02-2.json 32,208 B, index 23,889 B, shell 4,427 B; browser check on 8710: title, '130 lessons', no console errors, failure message | 9 decisions/departures under review |
| 11 Run compiler | merged | ctx_45a6c60df6de / t11-run-compiler | 0747617, a3ed2f0 | make test-js red → 91 tests pass; real-bundle accounting holds both runs (main 119…291, variant 119…327; 12 and 16 ledger rows) | `cached_tokens` is 0 in all data, so no block is ever shown cached; worker choices under review |
| 12 Player, router, store, format | merged | ctx_e14fa58570c9 / t12-player-router-store | ed78877, 4ea2418 | make test-js red → 70 tests pass; 8 mutation breaks each caught; re-review all FIXED | choices where plan is silent listed in report |
| 13 Visual system and shell | merged | ctx_44562e0c8e84 / t13-visual-shell | d964e74, 4920c09 | make test-js red → 103 pass; shell 49,904 of 200,000 B; browser check on 8713 light/dark, 1280/400: 130 entries, Core filter 64, routes never blank, failed-bundle Retry works, no overflow | impeccable full flow not run (needs PRODUCT.md, outside files); reduced motion not emulated |
| 14 Stage and sequence renderer | merged | ctx_fac339f5fadc / t14-stage-sequence | 078241f, d93efba | 122 JS tests; reviewer drove the real stage headless: Step 7 loop and held ArrowRight leave exactly the current step, stale animations cancelled; worker's browser Steps 6-7 by DOM query | reduced motion and 400px not verified in a real browser; Space scope is an owner decision |
| 15 Window renderer | merged | ctx_ff68c9640703 / t15-window-renderer | 49ee3f5, 992b466 | 136 JS tests; browser on 8715: both runs every step, chip = block sum, gauge ok, rapid input leaves step 6's blocks | reduced motion not verified in a real browser; 400px measured with CSS zoom |
| 16 Ledger and inspector | merged | ctx_72de18246aa5 / t16-ledger-inspector | 0265a9d, 011f3dd, e7e4190 | 176 JS tests after merge; browser on 8716: Step 5, rapid input, held ArrowRight by DOM query, no console errors | 400px via iframe; remembered-tab pref not done (one tab); copies sequence kind names |
| 17 Lesson page, code view, what-if | merged | ctx_acec3000267c / t17-lesson-page | 344992f, d3c5068 | 153 JS tests; browser on 8717: Step 5 by DOM query incl. rapid input and page not scrolling with a code block | 16-row ledger check deferred (T16 not merged); 400px via iframe; reduced motion not verified |
| 18 Checks and progress | merged | ctx_8decb0cb76ae / t18-checks-progress | 9831559, fae3f50 | 199 JS, 193 build tests; browser on 8718: wrong/right, predict plays step 4, Lesson done, 1 of 64 on home, survives reload, hash/main step/last unchanged by predict stage, rapid input exact | shell 176,140 of 200,000 B; header gauge reads '1 / 64'; reduced motion not verified |
| 19 Write lesson 02.2 | merged | ctx_81c6fec55d39 / t19-write-lesson | 27c13e1, 7d45563, 28b43af | make test 92/195/199; strict build passes, 02-2.json 50,991 of 60,000 B; browser read-through on 8719, checks wrong then right to Lesson done | edited test_site.py and test_lesson.py beyond its list; minutes 11; run.end has no stage row |
| 20 Fact-check, publish, hand over | merged; stopped for owner | ctx_c131a0f3892b / t20-publish | 7971693 | fact-check and /code-review high by coordinator; make test 92/195/199; strict build 02-2.json 51,567 B, shell 176,460 B; published v1797246098-87a9, read owner, 5 files matching dist by sha256; published page checked through the cross-origin frame | passed mark after reload not separately seen; console on published page not tracked from load; owner's browser holds test progress (ahc-v1) |

## Log

- 2026-12-14: Pre-start checks done. Repo root confirmed, `main` clean at e6f4e84. Branch
  `first-lesson` created. Toolchain: uv 0.11.7, Python 3.13.5, Node 22.18.0. Orca 1.4.304.
  Workers: Orca agent `claude`, model `claude-opus-5-5`, each in a child worktree based on
  `first-lesson`.
- 2026-12-14: Orca Run run_1d779cab7a7f. Wave 0 started: T0 (ctx_51f3ae1aae59), T1
  (ctx_d463b9192425). T1 authorised to also add `uv.lock` files and a root `.gitignore`
  (dist, venvs, caches), which the plan's file list leaves out.
- 2026-12-14: T1 reported. Artifact slug <private artifact>, read mode owner
  (checked with get_artifact). Runtime: classic script, ES modules, fetch, localStorage and hash
  routing all work in the artifact frame.
- 2026-12-14: T1 review CLEAN, merged (9b646c3); `make test` green on first-lesson. Nits kept
  for later: (a) `node --test` with a glob that matches nothing exits 0, so `make test-js` can
  pass with zero JS tests (plan's own command; watch in later tasks); (b) the probe writes and
  removes a temporary `ahc-probe` key; the probe is deleted in T20.
- 2026-12-14: T0 review: FINDINGS (no blockers). Sent back (follow-up ctx_0422b5f8c0a4):
  rebase onto first-lesson; write-lesson's "before removing draft" order contradicted Tasks
  19/20 (strict build needs draft gone; fact-check is T20); name `docs/artifact-runtime-notes.md`
  in the index; two over-general statements in write-lesson and add-harness-stage. Left as is:
  checker substring match for "never push", fenced paths, screenshot default.
- 2026-12-14: T0 re-review CLEAN (all findings FIXED; rebase dropped nothing), merged
  (9a45863); `make test` and `check_project_docs.py` green on first-lesson. Nits for T20 Step 6:
  publish-course should confirm the T20 fact-check ran before publishing (rule only stated in
  write-lesson); write-lesson body is at 119 of 120 lines.
- 2026-12-14: Wave 1 started from first-lesson 47af582: T2, T3, T6, T12. T3 told to keep
  `jsonschema` a dev dependency as the plan says (`uv run` installs the dev group by default).
  T6 told to stop and ask if docs/syllabus.md disagrees with the plan's counts.
- 2026-12-14: T6 review CLEAN, merged (f01da54); `make test` green. Reviewer re-derived all 130
  rows independently: 0 differences. Nits logged, not sent back: `stage` given as a bare string
  would load as a tuple of characters; a missing field raises a bare KeyError without the lesson
  id. Revisit if a later task edits `course/syllabus.yaml` by hand.
- 2026-12-14: T7 started (depends only on T6).
- 2026-12-14: T3 review CLEAN, merged (c0caafe); `make test` green (69 harness tests).
  Reviewer confirmed per-message token rounding makes the window accounting add up exactly.
  Nits logged: schema `integer` accepts 1.0; `messages`/`tools` items unconstrained;
  `cached_tokens > tokens_in` accepted; `emit` validates per-branch (would break if a later
  schema uses `$ref`).
- 2026-12-14: T4 and T5 started. Both told not to touch `harness/shared/`, conftest or schema;
  told how to emit token fields so the accounting holds. T4 told to ask, not invent, if it must
  map `stop: tool_call` to a `run.end` reason (the enum has none).
- 2026-12-14: T12 review FINDINGS. Sent back (follow-up ctx_16f640667d64): `replay()` reset to
  step 1 but Task 14 defines "Replay step" (should-fix); guard non-JSON prefs; huge step numbers
  should clamp, not reset; `#home` always routes home. Coordinator slip: this follow-up made five
  workers active at once (T2, T4, T5, T7 + T12 fix) against the limit of four. It is a small fix;
  no new worker starts until the count is back under four.
- 2026-12-14: T12 re-review CLEAN (all four FIXED), merged (625a718); `make test` green, 70 JS
  tests. Nit logged: `#home-s2` would open a lesson whose slug is `home` (none exists).
- 2026-12-14: T4 review CLEAN. Sent back one teaching fix (follow-up ctx_2d92b4437056): a
  comment in the `single-call` region explaining why `model.request` is recorded after the call.
  T5 sent the same note for its `run-loop` region.
- **Plan question for the owner:** v0's `single_call` passes a reply's `stop` straight to
  `run.end.reason`, and the reason enum has no value for `tool_call`. A v0 fixture that asks for a
  tool therefore fails schema validation mid-run. No v0 fixture does this; left as is.
- 2026-12-14: T2 review uses a general-purpose agent with web access, under strict read-only
  instructions, because checking a research brief means opening its sources; the `reviewer`
  sub-agent has no web tools.
- 2026-12-14: T4 re-review FIXED, merged; `make test` green (74 harness tests).
- 2026-12-14: T2 fact-check (sources re-opened with the reviewer's own fetches): all framework
  defaults CONFIRMED, including LangGraph 10,007 from 1.1.4. FINDINGS sent back (follow-up
  ctx_6bac0e169285): cache price stated without its exceptions; incident cause and remedy
  misattributed; two detection claims were inference presented as sourced; stop vocabulary from
  one provider only (vendor bias), and one more search for a non-Anthropic primary incident;
  missing versions for AI SDK and LangGraph names/defaults; four nits.
- 2026-12-14: T7 review FINDINGS sent back (follow-up ctx_5eaa243ac155): invalid dates crash
  with a traceback; `as_of` not validated as a real date and URL `$` anchoring; a non-draft
  lesson parses with no stage block; prerequisites not checked against the syllabus (design
  10.2); float minutes. Note for T8: draft front matter must include `summary`, `terms: []`,
  `sources: []`.
- 2026-12-14: T5 review: traces fit the nine-step grouping exactly; accounting holds; merges
  cleanly. Sent back: **coordinator decision** to widen the `run-loop` region from "the while
  loop" to the whole run (message setup through `run.end`), because otherwise lesson steps `ask`
  and `deliver` have no lines to point at in Task 9 and `stop` reads as dead code. The loop is
  still inside the region and Task 9's region test still holds. Also: a directory now gives
  `not a file: <path>` instead of the false `no such file`.
- 2026-12-14: T5 re-review CLEAN (both FIXED; traces unchanged), merged; `make test` green
  (92 harness, 11 build, 70 JS).
- 2026-12-14: T7 re-review CLEAN (all five FIXED), merged (62f9e2c); `make test` green (92
  harness, 97 build, 70 JS). Accepted the worker's choice: a lesson source `date` may be
  YYYY-MM-DD, YYYY-MM or YYYY; `as_of` must be a full real date.
- 2026-12-14: T8 started.
- 2026-12-14: T2 re-review: 9 of 10 FIXED, sources 29-34 confirmed at the pages, six framework
  entries confirmed. Second round sent back: L73 "model keeps nothing between calls" cites a
  Gemini page where server-held state is the default (should-fix); which Gemini API each claim
  is about; Responses API tool-call item. This is T2's second review round (limit: three).
- 2026-12-14: T2 second re-review: A, B, C FIXED. Merged after two review rounds. Left: a
  grammar nit at L262 in `## Claims not confirmed` (no lesson cites it). For T19: step 5's
  "keeps nothing between calls" must use the brief's qualified per-API wording at L73.
- 2026-12-14: T8 review: grouping, variant story, contract keys, error tests all confirmed;
  all five worker decisions accepted (implied by the contract or harmless). Sent back: the
  `send-again` working caption's unqualified "model keeps nothing between calls" (contradicts the
  merged brief); require `run.start` first and at least one step; strict digit check on label
  keys; tests for the worker's own extra rules and for origin copied from a `recorded` trace.
- 2026-12-14: T8 re-review CLEAN (all four FIXED; captions rescoped to this run and harness),
  merged; `make test` green (92 harness, 133 build, 70 JS). T9 started.
- 2026-12-14: T9 review CLEAN, merged; `make test` green (92, 160, 70). Reviewer re-derived every
  step's highlighted lines against its events: all match. Nits logged for later: near-miss region
  markers (e.g. `# endregion: r`) are silently treated as code; `to` is not searched after `from`;
  the lesson test checks required lines are highlighted but not that extra lines are not (watch
  when T19 edits refs). T10 started.
- 2026-12-14: T10 review CLEAN, merged (635fb80); `make test` green (92, 191, 70). Reviewer's
  bundler probes all correct (name collisions, shared modules run once, ../ paths, refusals).
  Nits logged: the bundler reads line by line, so an `import`/`export` line inside a template
  literal or block comment yields a broken app.js that `build_site` does not catch (no
  `node --check` in the build; workers now told to avoid it and run `node --check`);
  `export const a = 1, b = 2` and destructured exports refused with a misleading message;
  budget boundary not tested at exactly N; `SEARCH_DESCRIPTION` overclaims (T13 may change it,
  T20 must check it). All nine worker decisions accepted.
- 2026-12-14: T11 and T13 started in parallel. T13 allowed to change `GOOGLE_FONT_FAMILIES` and
  `SEARCH_DESCRIPTION` in site.py.
- 2026-12-14: T11 review: all hand-derived numbers match; deep freeze confirmed. Sent back:
  "changed" decided on raw values while the formatted value is shown (`Window used 0% → 0%`
  marked as a change); empty state's fill null; singular "1 token"; compact replacing nothing
  should throw.
- 2026-12-14: T11 re-review CLEAN (all three FIXED), merged; `make test` green (92, 191, 91 JS).
- 2026-12-14: T13 review: no injection paths; routes, storage, failed-bundle path and token
  test confirmed. Sent back: Core lamp "written" vs "passed" by colour alone (should-fix);
  focus lost and sidebar rebuilt on every navigation (should-fix); empty part headings under a
  filter; hash steps swallowed while loading; SEARCH_DESCRIPTION to say "planned". For T14: the
  load-time `setLast` writes `step: null` for `#slug`, replacing a saved step; T14 owns setLast.
- 2026-12-14: T13 re-review CLEAN (all FIXED; passed lamps carry a check, ~15:1 and ~18:1
  against the lit fill), merged; `make test` green (92, 191, 103 JS). Look chosen by the worker
  for the owner to judge: bench-instrument faceplate, lamp-panel course map, Barlow Condensed /
  Instrument Sans / Red Hat Mono. Nit logged: in the narrow drawer, choosing the link for the
  view already on screen fires no hashchange, so focus stays on a hidden link. T14 started.
- 2026-12-14: Answered T14: may edit one assertion in course/build/tests/test_site.py (T10's "player.js not reachable yet" becomes "stage.js and player.js are reachable; no .test.js module is bundled").
- 2026-12-14: T14 browser gaps (reduced motion only stubbed via matchMedia; 400px measured in iframes). Coordinator tried to run them with the DevTools tools: blocked, because a Chrome holding the chrome-devtools-mcp profile (pid 43944, started by another session, probably T13's worker) is still running. Not stopped (not the coordinator's process). Owner to decide; until then reduced motion and true 400px windows are unverified in a real browser.
- 2026-12-14: T14 review CLEAN on Review Focus 1; departures accepted. Sent back three nits
  (held Space scrolls; modifier keys not ignored; one history entry per step). **Owner
  decision pending:** per the plan, Space toggles Play wherever focus is outside a form field,
  so Space-to-scroll while reading the lesson starts autoplay off-screen. Option: act on stage
  keys only when focus is in the stage or the stage is on screen.
- 2026-12-14: T14 re-review CLEAN (held Space, modifiers, history entries FIXED; Review Focus 1
  re-checked), merged; `make test` green (92, 191, 122 JS). Space-scope decision still with the
  owner; plan rule kept.
- 2026-12-14: Wave 8 started from first-lesson 049b453: T15, T16, T17 in parallel. T15 and T16
  both touch stage.js/stage.css; the second to finish rebases.
- 2026-12-14: Answered T17: option A, may edit shell/shell.js limited to showLesson's head (minimal loading head; lesson.js renders the plan's full head), keeping T13's focus, error and sidebar behaviour. Noted: T14's stage.setRun keeps the current step rather than going to step 1 as the plan says; T17 calls goto(1) after setRun instead of editing stage.js.
- 2026-12-14: **Merged bug found by T15's browser check, confirmed by coordinator:** in T14's
  stage.css, `.seq-row { --k: var(--ink) }` (line 39) has the same specificity as the `.k-*` role
  rules (lines 16-22) and comes later, so every sequence arrow is drawn in ink: the colour roles
  are lost on the sequence (kind still carried by shape and text). Missed by both T14 reviews (no
  browser). Fix goes back to the T14 worker after T15 merges (T15/T16 edit stage.css now).
- 2026-12-14: T15 review: behaviour correct on every step of both runs and under rapid input.
  **Coordinator decisions (flag to owner), resolving plan text vs Global Constraints:** (1) the
  window note "The numbers are exact." (plan wording) becomes "Block heights have a minimum, so
  they are not to scale. Token counts are estimates at four characters per token."; (2) a
  computed label says the column is scaled to the run's largest window, not to the capacity,
  because the column fills while the gauge reads ~0.15%. Nit: column grows beyond 18 blocks.
- 2026-12-14: T15 re-review CLEAN (note, scale label, column growth FIXED), merged; `make test`
  green (92, 191, 136 JS). T16 must now rebase onto first-lesson (shared stage.js/stage.css).
  Sequence colour fix sent to T14's worker.
- 2026-12-14: T16 review: behaviour confirmed headless (rapid input, inspector focus and closing,
  no innerHTML, no listener leaks). Sent back with a rebase onto T15: `cached_tokens` note false
  for this harness (scripted provider has no cache; not an estimate); `capacity` note; ledger
  caption; "not counted" for screen readers; row click target not relying on `position:
  relative` on `<tr>`; focusable narrow-width scroller. Logged for later: kind names and marks
  copied in three places (sequence, ledger, window) with no shared module; arrow keys vs a future
  provider tab list.
- 2026-12-14: T17 review: head, sections, hot lines, no page scroll, what-if (16/12 rows), no
  leaks, T13 behaviour intact, all confirmed in jsdom. **Coordinator decision (keyboard clash,
  design 10.6):** focusable scrollers (code view, narrow ledger) lost their arrow keys to the
  stage. Elements that need their own keys carry `data-own-keys`; the stage's `keyCommand`
  ignores keys inside them (to T14's worker after its colour fix merges). T17 and T16 add the
  attribute. This does not settle the owner's wider question on stage-key scope. T17 also: clean
  up on a failed render.
- 2026-12-14: T14 colour fix verified (cascade, guard test fails on the old CSS) and merged
  (4c0a27b); `make test` green (92, 191, 138 JS). `data-own-keys` change sent to T14's worker.
  Nit logged: T15's `.win-block` reads `var(--k)` with no fallback.
- 2026-12-14: T14 `data-own-keys` change reviewed CLEAN and merged; `make test` green (92, 191,
  140 JS). Scrollers in T16 and T17 add the attribute on their branches.
- 2026-12-14: T16 (81470f3) and T17 (d3c5068) report fixes, rebased onto first-lesson with data-own-keys; both in re-review. T17 leftover logged: a listener leak if createStage itself throws after adding its listener (stage.js).
- 2026-12-14: T16 re-review: all six FIXED. New should-fix traced to a **coordinator error**: the
  `data-own-keys` rule I specified ("inside" the element, via `closest`) also swallows stage keys
  on the ledger's row buttons, so after inspecting an event the learner cannot step. Corrected
  rule: only when the focused element itself carries `data-own-keys`. Sent to T14's worker; T16
  needs no change and merges after it.
- 2026-12-14: T17 re-review CLEAN, merged (965bc3e); `make test` green (92, 191, 153 JS). The
  createStage listener leak (stage.js) added to T14's current fix. T16 merges after T14's key
  correction.
- 2026-12-14: T14 own-keys correction and createStage leak fix reviewed CLEAN, merged (35b2272);
  `make test` green (92, 191, 156 JS).
- 2026-12-14: Merging T16 on top (ffdeecf) broke one test: T14's new stage tests use a fake DOM
  without `contains`, which T16's ledger calls. Semantic conflict, no textual one. Coordinator
  reset first-lesson back to 35b2272 (local, unpushed merge commit; T16's work is intact on its
  branch) and sent T16 back to rebase and extend the fake, per the "later branch rebases" rule.
- 2026-12-14: T16 rebased (fake DOM gained contains/insertBefore/activeElement only), final check
  CLEAN, merged; `make test` green (92, 191, 176 JS). Wave 8 complete. T18 started.
- 2026-12-14: Answered T18: may add a `route` option to createStage (stage.js + stage.test.js), false skips setLast and the hash write, for the predict item's frozen stage; default unchanged. May update test_site.py bundle-shape test for the placeholder items.
- 2026-12-14: Answered T18: may edit one assertion in course/build/tests/test_lesson_02_2.py (check_items now the two placeholders).
- 2026-12-14: **Owner decisions.** (1) Reviews: keep them safe but coarser. Only blockers and
  should-fix findings go back to workers; nits are logged here. A fix is re-reviewed only when it
  changes logic; small fixes are checked by the coordinator from the diff and the tests.
  (2) The leftover DevTools Chrome (pid 43944) was stopped with the owner's permission; the
  chrome-devtools profile is free again for reduced-motion and 400px checks.
- 2026-12-14: Owner confirmed: no provider API keys for now (owner will supply them later); nothing in this plan needs them. The stage-key scope question stays open; the plan's rule stays in place.
- 2026-12-14: T18 review: grading, store calls, reload, predict stage isolation, route default,
  site rule confirmed. Sent back two should-fix: a lesson whose items are all done but not passed
  stays stuck (pass on mount); DOM tests for check-ui incl. the "null" regression. Nit logged: a
  stale wrong result stays after an empty re-check. Size: shell 176,140 of 200,000 B (T18 added
  ~15.8 KB). T19 told to use new check ids.
- 2026-12-14: T18 fix (pass on mount via shared passIfDone; 9 DOM tests incl. the null
  regression) checked by the coordinator from the diff and the tests (new rule: no full re-review
  for small fixes), merged; `make test` green (92, 193, 199 JS). T19 started.
- 2026-12-14: T19 review: caption numbers, captions vs events, sources, incident, checks,
  frameworks, build-step commands, code refs and strict build confirmed; departures accepted
  (test edits needed for the strict build; minutes 11). Sent back: three framework entries link
  a page that does not hold their number; an undated framework default in prose; "never edit"
  stronger than its source; step 5 caption opening with the flat statelessness line. Logged
  nits: "stop reason" used before defined; Willison's "LLM agent" wording; token figures in one
  `why` outside the stage's estimate note; source org label; a refusal's text is still printed
  by the CLI though no answer is delivered.
- 2026-12-14: T19 fixes checked from the diff (text only; T20 fact-check covers the whole
  lesson), merged (f0d0c0d). `make test` green; strict build passes; shell 176,405 of 200,000 B.
  OpenAI entry no longer states a default of 10 (its linked page does not hold it).
- 2026-12-14: T20 Steps 1-2 run by the coordinator before starting the T20 worker: fresh
  web-enabled read-only fact-checker (has not seen the writing), and `/code-review high` on
  first-lesson vs main. Findings go to the workers who wrote the work.
- 2026-12-14: T20 Step 1 fact-check (fresh, web): no blockers; all numbers match the traces; all
  prose claims on their linked pages; Build-step commands confirmed. Should-fix (to be batched to
  T19's worker with the code-review findings): ADK and LangGraph entry descriptions not on the
  linked page; "In AI SDK 7" not on the linked page; "this harness reduces them to..." implies a
  provider adapter that does not exist; tool-error advice cites only Anthropic (brief has
  OpenAI [12], [15]). Nits logged: Willison "LLM agent"; Cursor paraphrase; postmortem "for the
  rest of the session"; token figures in one `why`; main-run step numbers in prose; "no answer is
  delivered" vs CLI printing refusal text; "never raises" vs BaseException.
- 2026-12-14: T20 Step 2 `/code-review high` (main...first-lesson): six findings, all latent for
  lesson 02.2 (checked: no comment-then-code line in course/src; the lesson uses only sequence and
  window; no compact or inline events). **Fix first in the second plan:** (1) build accepts
  `graph`/`code` renderers the runtime lacks and `mount()` skips unknown names silently (empty
  stage); (2) bundler treats `/* */ export ...` on one line as a comment, leaving raw
  import/export in app.js (blank page); (3) inline-only stages get origin hand-written and the
  note claims "harness steps are real output" (plan text; needs an `authored` origin); (4)
  `context.compact` with bad `replaced` passes the build, then fails in the browser as "did not
  load"; (5) a passed lesson keeps "Lesson done" after an item is added while the tally shows
  open items; (6) v0 `single_call` crashes on a `tool_call` reply (owner's open plan question).
  Fact-check should-fix items sent to T19's worker (follow-up ctx_88d981abbc9c).
- 2026-12-14: Fact-check fixes checked from the diff (each framework entry now states only what
  its one linked page says; the AI SDK one-step default dropped because the live page no longer
  says it; tool-error advice also cites OpenAI [12]), merged. T20 worker started for Steps 3-7.
- 2026-12-14: T20 merged (beda1cb). Coordinator confirmed get_artifact: v1797246098-87a9, read
  owner, title unchanged; docs check exit 0; probe removed; `make test` green. SEARCH_DESCRIPTION
  now says one lesson is written. Left: docs/README.md still calls the runtime notes "probed by
  Task 1" (nit). **Run stopped at Task 20 Step 8 for the owner's review.** Second plan not started.
- 2026-12-14: Redesign research (branch `redesign-research`, brief `docs/KICKOFF-redesign.md`):
  reference analysis, component survey, three directions with working mock-ups (Machine Room,
  Strip Board, Exploded Drawing) and a recommendation (Machine Room) in `research/design/`;
  mock-ups in `design/mockups/`, shown to the owner as a private artifact (`design/mockups/
  publish.json`). Owner confirmed: audience is engineers new to agents; light and dark equal,
  following the system; course name and fonts fixed (`PRODUCT.md`).
- 2026-12-14: **Owner decision: the Strip Board direction** (design B), over the recommended
  Machine Room. A late Machine Room rework (station prominence) was cancelled and is not merged.
  Consequences from `research/design/recommendation.md`: design 8.7 needs no change; the Shared
  Contract gains a renderer name (`board`); the size budget needs minification or a separate
  renderer file (production renderer about 24 KB JS + 13 KB CSS against 23.5 KB left). Still
  open: size approach, lesson depth and length, the template for the other 129 lessons, stage-key
  scope, the v0 tool-call question. Second plan not started.
- 2026-12-14: **Owner decisions for the second plan.** (1) Size: minify the build (strip comments
  and whitespace in the bundler; keep the 200 KB shell limit). (2) Stage keys act only when focus
  is inside the stage or the stage is on screen; Space scrolls the page otherwise. (3) Lessons
  keep 02.2's section template but are shorter than 02.2's ~2,800 words, while still including
  everything important, written concisely. (4) v0 on a `tool_call` reply: end the run with stop
  reason `tool_call` and show the requested call unanswered (no crash). The Machine Room rework
  was stopped at the owner's request; nothing from it is merged. Next: refine the Strip Board
  design into the full reference design for the second plan.
- 2026-12-14: Strip Board taken to a full reference design (merged): lit stations with name
  plates, step spotlight, compare runs, the owner's key rule, the whole 02.2 page (code listing
  in sync, ledger, checks, frameworks, sources). Checked in real DevTools emulation (1280 light,
  400 dark + reduced motion, key rule, rapid input). Artifact republished as version
  1797264717-ba1d. For the second plan: at 400 px the board is about two screens tall, so the
  model slot and the rack are not visible together.
- 2026-12-14: Kick-off for the second plan written: `docs/KICKOFF-strip-board.md` (Phase A: write
  the plan and stop for approval; Phase B: build with Orca workers; stop before publishing). At the
  owner's request all worker sessions of the first build and of the redesign run were released
  (none left retained); their worktrees and branches remain.
