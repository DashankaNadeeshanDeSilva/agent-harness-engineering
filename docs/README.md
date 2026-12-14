# Documents

One line per document in `docs/` and `research/`: what it is, and when to read it. Project rules
for agents are in `CLAUDE.md` at the repository root.

## Design and plans

- `docs/superpowers/specs/2026-12-13-agent-harness-course-design.md`: the approved design (intent,
  lesson template, renderers, harness, build, voice, neutrality). Read before any task; section 17
  lists the changes made after approval.
- `docs/superpowers/plans/2026-12-14-strip-board.md`: the current implementation plan, Tasks 1 to
  17: the Strip Board look, the board renderer, the six known issues and lesson 02.2 shortened,
  ending at an owner review before publishing. Read its Global Constraints, Review Focus, Shared
  Contracts, "How tasks are run" and your own task before starting work.
- `docs/superpowers/plans/2026-12-13-first-lesson-end-to-end.md`: the first plan, Tasks 0 to 20,
  which built lesson 02.2 end to end. Its contracts hold where the current plan does not replace
  them.
- `design/mockups/strip-board/`: the reference design the owner chose (`README.md` first). The
  visual and behavioural target for the current plan; a design, not code to copy.
- `docs/syllabus.md`: the 130 lessons by part and module, with tier, stage, lab and build stage.
  Read when choosing, ordering or writing a lesson.
- `docs/plan-page/index.html`: a one-page visual summary of the course proposal, made for the
  owner with the draft design. Background only; where it differs, the design and the plan are right.

## Running the build

- `docs/KICKOFF-strip-board.md`: the coordinator's brief for the current plan: write it from the
  chosen Strip Board design, stop for approval, then build it with Orca workers. Read when
  coordinating, or to see the rules every worker is given.
- `docs/KICKOFF.md`: the coordinator's brief for the first plan. Background.
- `docs/KICKOFF-redesign.md`: the brief for the design research that produced three directions
  with mock-ups and the owner's choice of the Strip Board. Background.
- `docs/STATUS.md`: the coordinator's status table and log for the current run. Read to see which
  tasks are merged, running or blocked.
- `docs/artifact-runtime-notes.md`: what the claude.ai artifact runtime allowed when probed by
  Task 1. Read before changing how the course loads scripts, data or storage.

## Research

- `research/recon/`: four reconnaissance reports from 2026-12-13. Background for the design; no
  claim in them counts as verified for a lesson.
- `research/recon/system-design-course.md`: structure and voice of the owner's earlier system
  design course. Read before writing lesson prose; it is the reference for voice and depth.
- `research/recon/protocol-explorer.md`: how Protocol Explorer's stage, capture table and
  decode work. Read before designing a renderer or panel. Patterns only; copy nothing.
- `research/recon/designed-to-scale.md`: Designed to Scale's metrics strip, what-changed list and
  step roles. Read before designing a renderer or panel. Patterns only; copy nothing.
- `research/recon/landscape-2026-12.md`: the December 2026 scan of vocabulary, frameworks,
  protocols and incidents. A starting point for research briefs; treat every item as unverified.
- Module research briefs, one per module directly under research/ (the first, m02.md, is written
  by Task 2): the sourced material that module's lessons are written from. Read before writing or
  fact-checking a lesson.
