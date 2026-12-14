---
name: write-lesson
description: Use when writing, editing or fact-checking a course lesson file under course/lessons/, its stage block, check items or framework entries, when writing a module research brief under research/, or before removing draft from a lesson.
---

# Write a lesson

Rests on: spec sections 7.3 (template), 7.4 (voice), 7.5 (neutrality), 12 (research and
fact-checking) in `docs/superpowers/specs/2026-12-13-agent-harness-course-design.md`, and plan
Tasks 2, 7, 8, 9, 19 and 20 in `docs/superpowers/plans/2026-12-13-first-lesson-end-to-end.md`.
The parser (`course/build/coursebuild/lesson.py`) is built by Task 7, the stage compiler by
Task 8, code refs by Task 9. Until they are merged, the contracts below are the plan's.

## Order of work

1. **Research brief first** (spec 12, Task 2), one file per module, such as research/m02.md.
   Headings, in order: `## Sources` (numbered: title, organisation, date, URL, `opened` or
   `not opened`), the topic sections, `## Frameworks`, `## Claims not confirmed`.
   - Open every source. A `not opened` source supports no claim.
   - Every factual sentence in a topic section ends with a source number.
   - Sources from at least three organisations. An incident only when a primary source was opened;
     otherwise say none was found.
   - Frameworks: at least four, from four vendors, each with vendor, name, the API that runs and
     bounds the idea, two sentences, documentation URL, date read.
   - `research/recon/landscape-2026-12.md` is a starting point only: every item in it is unverified.
2. **Lesson from the brief.** A claim with no opened source is checked or cut.
3. **Fresh fact-check** by a reviewer who did not write it (Task 20 Step 1), then the owner reads it.

## The lesson file (Task 7)

One file per lesson under `course/lessons/m<NN>/`, named like
`course/lessons/m02/02-2-from-one-call-to-a-loop.md`: YAML front matter, then `##` sections.

Front matter: `id` (quoted, `"02.2"`), `slug`, `title`, `summary`, `tier`, `minutes`,
`prerequisites`, `build`, optional `draft`, `terms: [{term, definition}]`,
`sources: [{title, org, date, url}]`.

| Heading, in this order | Key | Data block |
|---|---|---|
| The problem | `problem` | |
| Watch it run | `watch` | one fenced `stage` block (YAML) |
| Under the hood | `hood` | fenced `code` blocks, each `{id, file, region}` |
| Try it | `try` | |
| In production | `production` | |
| In the frameworks | `frameworks` | one fenced `frameworks` block, `{keys: [...]}` |
| Check | `check` | one fenced `check` block, a YAML list |
| Build step | `build` | only when the syllabus gives the lesson a build stage |

The parser rejects: title or tier not matching `course/syllabus.yaml`; a slug outside the route
rules in `CLAUDE.md`; minutes outside 7 to 12; a summary over 160 characters; sections out of
order or missing; no sources; a non-https source; frameworks from fewer than three vendors; an
unknown framework key; a `choose` item with no correct option. Raw HTML in prose is escaped.

Check items: `{id, kind: choose, prompt, multiple, options: [{text, correct, why}]}`, or
`kind: predict` with `before: <step id>` (not the first step). Every option has a `why`.

Framework entries live in `course/volatile/frameworks.yaml`, never in the lesson:
`key: {vendor, name, text, as_of: YYYY-MM-DD, source: https://…}`. Lesson 02.2's keys start
with `loop.` (Task 19). Entries are shown sorted by `name`.

## The stage block (Task 8)

```yaml
renderers: [sequence, window]           # one or two of sequence, window, graph, code
metrics: [model_calls, tool_calls, window_tokens]
trace: harness/traces/v01_slugify.jsonl
steps:
  - {id: ask, name: You ask, role: problem, take: 2, caption: "…"}
variants:
  - {id: missing-file, label: The file is missing, trace: harness/traces/v01_missing_file.jsonl, steps: [...]}
```

- 6 to 10 steps. `role` is `problem`, `technique`, `solution`, `trade-off` or `insight`.
- `take: N` consumes the next N trace events. Every event of the trace must be used. A step may
  instead give inline `events:`; their `seq` continues from the last.
- Traces come from the harness (`add-harness-stage`), never written by hand when harness code
  backs the run. `origin` is copied from the trace; the course labels `hand-written` runs as
  examples.
- Optional per step: `labels: {"<seq>": "text"}`, `values` for custom metrics, `changed` to
  override the computed what-changed list.

## Code refs (Task 9)

Code is shown only from regions in `harness/` (`# region: <name>` … `# endregion`). Declare a
block under "Under the hood": `{id: loop, file: harness/stages/v01_loop/agent.py, region: run-loop}`.
In a step: `code: {loop: {match: "text"}}`, `{from: "text", to: "text"}`, or a list of those. Each
text must match exactly one line of the region.

## Template and voice (spec 7.3 to 7.5)

- The problem: a concrete failure this part of the harness prevents.
- Watch it run: each caption one to three sentences, saying what moved and why it matters.
- Try it: a what-if switch or a lab; ask the learner to predict before they press it.
- In production: failure modes, how each shows up, how to detect it; numbers sourced or labelled.
- Voice: plain, declarative, concrete numbers, no hype, honest about trade-offs. Define each term
  the first time it is used.
- Neutral terms only: tool call, tool result, instruction file, sub-agent. No vendor's product
  is the default example. More than one organisation in the sources where they exist.
- Every number is computed by the harness, sourced, or labelled as an example. Token counts are
  estimates at four characters per token.

## Draft, and removing it

`draft: true` skips only: sources, check items, framework entries, empty section bodies, and the
6-to-10 step count. The strict build fails on any draft, so it can pass only after `draft` is
removed. In this order (Tasks 19 and 20):

1. Write the lesson in full, then remove `draft`.
2. `make test` passes, and the strict build exits 0 with every bundle under 60,000 bytes:
   `cd course/build && uv run python -m coursebuild build --root ../.. --strict` (Task 19 Step 4).
3. Read the lesson top to bottom in the browser (`verify-in-browser`), stepping through every run
   and completing every check. Fix prose that disagrees with what the stage shows (Task 19 Step 5).
4. Before publishing, a fresh reviewer who did not write the lesson fact-checks it against the
   brief and the code (Task 20 Step 1). Fix or cut every finding. A lesson is never published
   without this check.

## Common mistakes

- Citing the landscape scan or a `not opened` source as evidence.
- Writing a version, price or product feature into prose instead of `course/volatile/`.
- Pasting code into the lesson instead of naming a region.
- A caption that describes an event the step does not contain.
- Editing a golden trace by hand. Change the fixture or the harness and let the stage write it.
