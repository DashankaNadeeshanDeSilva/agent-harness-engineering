# Build status: first lesson

Plan: `docs/superpowers/plans/2026-12-13-first-lesson-end-to-end.md`. Brief: `docs/KICKOFF.md`.
Branch: `first-lesson` (from `main` at e6f4e84). Coordinator updates this file after every report,
review and merge.

| Task | State | Worker / branch | Commit | Evidence | Open points |
|---|---|---|---|---|---|
| 0 Project instructions and skills | merged | ctx_51f3ae1aae59 / t00-project-docs | 25ec0cc, 95f00fa | checker red (7 missing) → exit 0; mutation test of checker (13 defects caught); CLAUDE.md 75 lines; skill bodies 63-116 lines | skill pressure tests not run (no sub-agents for workers); T20 must strip 'which task builds it' notes |
| 1 Scaffold and runtime probe | merged | ctx_d463b9192425 / t01-scaffold-probe | ba93fdf | make test red→green (3 suites); probe: script, module, fetch, storage, hash all ok; artifact private, v1797235442-f27a | make build fails until T10 (expected) |
| 2 Research brief | running | ctx_ae72a56cb266 / t02-research-brief | | | |
| 3 Harness plumbing | in review | ctx_dca763cf35e7 / t03-harness-plumbing | 011899d | make test-harness red (import) → 69 passed | message_tokens estimates the concatenation; TraceWriter truncates on creation |
| 4 Harness v0 | waiting | | | | |
| 5 Harness v1 | waiting | | | | |
| 6 Syllabus and index | merged | ctx_6bfafe031c83 / t06-syllabus-index | c4708aa | make test-build red (import) → 11 passed; YAML cross-checked against syllabus.md (130 rows) | extra rule: ids must be quoted strings; course title taken from CLAUDE.md |
| 7 Lesson parser | running | ctx_170ff0e8b50c / t07-lesson-parser | | | |
| 8 Stage compiler | waiting | | | | |
| 9 Code regions | waiting | | | | |
| 10 Bundler and build | waiting | | | | |
| 11 Run compiler | waiting | | | | |
| 12 Player, router, store, format | in review | ctx_e14fa58570c9 / t12-player-router-store | a438100 | make test-js red → 65 tests pass; 8 mutation breaks each caught | choices where plan is silent listed in report |
| 13 Visual system and shell | waiting | | | | |
| 14 Stage and sequence renderer | waiting | | | | |
| 15 Window renderer | waiting | | | | |
| 16 Ledger and inspector | waiting | | | | |
| 17 Lesson page, code view, what-if | waiting | | | | |
| 18 Checks and progress | waiting | | | | |
| 19 Write lesson 02.2 | waiting | | | | |
| 20 Fact-check, publish, hand over | waiting | | | | |

## Log

- 2026-12-14: Pre-start checks done. Repo root confirmed, `main` clean at e6f4e84. Branch
  `first-lesson` created. Toolchain: uv 0.11.7, Python 3.13.5, Node 22.18.0. Orca 1.4.304.
  Workers: Orca agent `claude`, model `claude-opus-5-5`, each in a child worktree based on
  `first-lesson`.
- 2026-12-14: Orca Run run_1d779cab7a7f. Wave 0 started: T0 (ctx_51f3ae1aae59), T1
  (ctx_d463b9192425). T1 authorised to also add `uv.lock` files and a root `.gitignore`
  (dist, venvs, caches), which the plan's file list leaves out.
- 2026-12-14: T1 reported. Artifact slug 2080f559-2dc9-4d81-bdec-531492320089, read mode owner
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
