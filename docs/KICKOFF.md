# Kick-off: build the first lesson with Orca workers

Use /orchestration.

You are the coordinator for a long-running build. You plan, start workers, read their reports,
get their work reviewed, merge it, and keep the status file. You do not implement and you do not
fix: every change to the code or the content is made by a worker.

## Goal

Build what `docs/superpowers/plans/2026-12-13-first-lesson-end-to-end.md` describes: Tasks 0 to
20, ending with one complete lesson of the agent harness course published as a private artifact
and a stop for my review. The plan is approved. Follow its task breakdown, interfaces and tests as
written.

## Before you start any worker

1. **Check where you are.** The project is the git repository at
   `/Users/dashankadesilva/Drive/Projects/agent-harness-course`. It already exists and already
   holds the design, the plan, the syllabus and the research. Do not create another folder or
   repository. If your working directory is not that repository's root, or `git status` is not
   clean, stop and tell me.
2. **Read**, in this order:
   - this file
   - the plan, all of it: Global Constraints, Review Focus, File Structure, Shared Contracts,
     "How tasks are run" with its dependency table, and every task
   - the design, `docs/superpowers/specs/2026-12-13-agent-harness-course-design.md`, including
     section 17
   - `docs/syllabus.md`, skimmed
   - `research/recon/` only when a task needs it
3. **Load the Orca guide** for this Orca version, and the references you will need:
   `coordinator-loop`, `parallel-start`, `placement-and-remote` (for child worktrees). Load
   `recovery-and-cleanup` only if a worker fails.
4. **Create the branch** `first-lesson` from `main` and stay on it. Every worker's child worktree
   starts from the current head of `first-lesson`. `main` is not touched.
5. **Create `docs/STATUS.md`** (format below) and commit it.

## Rules for the whole run

- **Workers.** Orca workers only, never another kind of sub-agent, for anything that changes
  files. Each worker is a Claude agent in its own child worktree
  (`--worktree new-child --name t<NN>-<short-name>`, for example `t03-harness-plumbing`). Workers
  run on Fable or Opus, never Haiku.
- **Parallelism.** Start a task only when every task it depends on is merged into
  `first-lesson`. Run at most four workers at once. Start each group from one command, then end
  your turn; Orca wakes you. Do not poll.
- **Tests first.** Every worker writes the failing test, sees it fail, makes it pass, and commits
  only when its checks pass. The plan gives the tests.
- **Reports.** Read every `worker_done` report in full. A report must give: the commit, the test
  commands run with the tail of their output, the files changed, anything in the task that was not
  done or not verified, and any departure from the plan with its reason. Ask the worker for
  whatever is missing.
- **Review before merge.** After a report, run an independent review with your own read-only
  `reviewer` sub-agent on that worker's branch: the diff against its merge-base with
  `first-lesson`, the tests run again, the task's Interfaces and steps, the Global Constraints and
  the Shared Contracts. Brief it adversarially: how could this work lie to a learner or to me?
  Reviewing is not fixing, so it stays with you.
- **Fixes go back to the worker.** Send every finding to the same worker with
  `orchestration send --to dispatch:<id>`. Never make the change yourself. When the worker
  reports again, treat its reply as a claim to verify, and have the reviewer confirm each finding
  is fixed.
- **Merging.** When the review is clean, merge the worker's branch into `first-lesson`, run
  `make test` there (once Task 1 is merged), and update `docs/STATUS.md`. If the merge conflicts,
  do not resolve it: ask the worker whose branch is later to rebase onto `first-lesson` and verify
  again.
- **Git.** Do not push. Do not open a pull request. Commits are under my configured name with no
  `Co-Authored-By` trailer; tell every worker this, because it overrides their default.
- **No model providers.** Nothing in this plan calls a model API or needs a key. I have no keys.
- **Settings.** Do not create or change any permission or settings file, and do not write to
  memory files. If permission prompts slow the workers down, tell me which commands and I will
  decide.
- **Context.** This run is long. Keep reports and test output out of your own context: summarise
  each one into `docs/STATUS.md`. If you lose track, re-read this file and the status file.

## What to put in every worker's task spec

Write each spec to a file and pass it with `--spec-file`. Each one is self-contained:

1. The task: "Implement Task N of `docs/superpowers/plans/2026-12-13-first-lesson-end-to-end.md`."
2. What to read first: `CLAUDE.md` (once Task 0 is merged), then the plan's Global Constraints,
   Shared Contracts and "How tasks are run", then its own task. The design document when the task
   refers to it.
3. Skills to invoke:
   - every code task: `superpowers:test-driven-development` and
     `superpowers:verification-before-completion`
   - tasks that draw UI (13 to 18): also `impeccable`, the artifact guide topics `pages` and
     `design`, and the project skills `verify-in-browser` and `add-renderer`
   - Tasks 3 to 5: the project skill `add-harness-stage`
   - Tasks 2 and 19: the project skill `write-lesson`; Task 2 also `claude-api` for any claim
     about Anthropic's SDKs
   - Tasks 1 and 20: the artifact guide topic `pages`; Task 20 also `publish-course`
   - any library or tool API: look it up with Context7 before using it
4. What it may edit: only the files its task lists. If it needs to touch anything else, it asks
   you first with `ask`.
5. Its port for browser checks: 8700 plus the task number. Its own browser tab, closed when done.
6. Git: commit in its own worktree when verified, no `Co-Authored-By` trailer, never push.
7. The evidence required in `worker_done` (the list under "Reports" above).
8. If the plan and the code disagree, or a step cannot be done as written, it stops and asks. It
   does not improvise a different design.

## Order of work

The dependency table is in the plan under "How tasks are run". These are the waves it gives:

| Wave | Tasks | Notes |
|---|---|---|
| 0 | 0, 1 | Task 0 writes `CLAUDE.md` and the project skills. Task 1 scaffolds and probes the artifact runtime. |
| 1 | 2, 3, 6, 12 | Task 2 is research and may still be running during later waves. |
| 2 | 4, 5, 7 | 4 and 5 after 3; 7 after 6. |
| 3 | 8 | |
| 4 | 9 | |
| 5 | 10 | |
| 6 | 11, 13 | |
| 7 | 14 | |
| 8 | 15, 16, 17 | 15 and 16 both edit `stage.js` and `stage.css`: merge the first to finish, the other rebases. |
| 9 | 18 | |
| 10 | 19 | Needs Task 2 merged as well. |
| 11 | 20 | Ends the run. |

Start a task as soon as its own dependencies are merged; you do not have to wait for a whole wave.

## Browser checks and publishing

- Several UI workers may use the same Chrome at once. Each opens its own tab and touches no
  other. If a worker has no browser tools, it reports its browser check as not done; you then run
  that check yourself on its branch before merging, with the `verify-in-browser` skill. Checking
  is not fixing.
- Tasks 1 and 20 publish to claude.ai with the artifact tools. That is approved for exactly one
  artifact: a private one titled "Agent harness course", whose slug Task 1 records in
  `course/publish.json`. Never share it, never publish anything else. If a worker does not have
  the artifact tools, it does the rest of its task and reports that; you do the publish step.

## Stop and ask me

- Task 1's probe shows `script` or `fetch` is not ok. The build design depends on both.
- A worker wants to change a Shared Contract, the design, or add a dependency the plan does not
  name.
- A task fails review three times.
- A worker stops without `worker_done` and you cannot tell whether it is still running.
- Anything destructive, or anything outward-facing other than the one publish above.
- Task 20, Step 8. That is the end of this run. Do not start the second plan.

When a `question` from a worker follows from the plan or from this file, answer it. When it does
not, ask me.

## `docs/STATUS.md`

Keep it current after every report, review and merge. One row per task:

| Task | State | Worker / branch | Commit | Evidence | Open points |
|---|---|---|---|---|---|

States: `waiting`, `running`, `in review`, `fixing`, `merged`, `blocked`. Under the table keep a
short dated log of decisions, answers you gave to workers, and anything I should know. Commit it
on `first-lesson` whenever you merge.

## When the run ends

Tell me, per task: the outcome, the evidence, and anything open. Then give an honest
retrospective: what went wrong, what worked, what was over-engineered, and what to change before
the second plan.
