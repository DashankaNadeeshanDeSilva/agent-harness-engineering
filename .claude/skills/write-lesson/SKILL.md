---
name: write-lesson
description: Use when writing, editing or fact-checking a course lesson file under course/lessons/, its stage block, check items or framework entries, when writing a module research brief under research/, or before removing draft from a lesson.
---

# Write a lesson

Rests on: spec 7.3 to 7.5 and 12 (`docs/superpowers/specs/2026-12-13-agent-harness-course-design.md`),
Global Constraints and Tasks 15 and 16 of `docs/superpowers/plans/2026-12-14-strip-board.md`.
Code: `course/build/coursebuild/` (`lesson.py`, `stage.py`, `regions.py`, `site.py`).

## Order of work

1. **Research brief first** (spec 12), one file per module, such as research/m02.md.
   Headings, in order: `## Sources` (numbered: title, organisation, date, URL, `opened` or
   `not opened`), the topic sections, `## Frameworks`, `## Claims not confirmed`.
   - Open every source; a `not opened` source supports no claim. Every factual sentence in a
     topic section ends with a source number.
   - Sources from at least three organisations. An incident only from an opened primary source.
   - Frameworks: at least four, from four vendors, each with vendor, name, the API that runs and
     bounds the idea, two sentences, documentation URL, date read.
   - `research/recon/landscape-2026-12.md` is a starting point only: every item in it is unverified.
2. **Lesson from the brief.** A claim with no opened source is checked or cut.
3. **Fresh fact-check** by a reviewer who did not write it, then the owner reads it.

## The lesson file

One file per lesson, like `course/lessons/m02/02-2-from-one-call-to-a-loop.md`: YAML front matter, then `##` sections.

Front matter: `id` (quoted, `"02.2"`), `slug`, `title`, `summary`, `tier`, `minutes`, `prerequisites`,
`build`, optional `draft`, `terms: [{term, definition}]`, `sources: [{title, org, date, url}]`.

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
unknown framework key; a check item with no correct option, or several correct without
`multiple: true`. Raw HTML in prose is escaped.

Check items: `{id, kind: choose, prompt, multiple, options: [{text, correct, why}]}`, or
`kind: predict` with `before: <step id>` (not the first step). Every option has a `why`.

Framework entries live in `course/volatile/frameworks.yaml`, never in the lesson:
`key: {vendor, name, text, as_of: YYYY-MM-DD, source: https://…}`. Lesson 02.2's keys start
with `loop.`. Entries are shown sorted by `name`.

## The stage block

```yaml
renderers: [board]                      # the runtime has only board; the build refuses any other name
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
- Traces come from the harness (`add-harness-stage`), never by hand when harness code backs the
  run. `origin` is copied from the trace; `hand-written` runs are labelled as examples.
- Optional per step: `labels: {"<seq>": "text"}`, `values` for custom metrics. Leave out
  `changed`: it is still accepted, but no panel shows a what-changed list any more.
- Inline `events:` in any step make the whole stage `authored` (its numbers shown as examples).

## Code refs

Code comes only from regions in `harness/` (`# region: <name>` … `# endregion`), declared under
"Under the hood": `{id: loop, file: harness/stages/v01_loop/agent.py, region: run-loop}`. In a
step: `code: {loop: {match: "text"}}`, `{from: "text", to: "text"}`, or a list of those; each text
matches exactly one line of the region.

## Template and voice (spec 7.3 to 7.5)

- Length: keep the section template and everything important, written concisely. About 1,500 to
  2,000 learner-facing words is the guide, not a cap; 7 to 12 minutes.
- The problem: a concrete failure this part of the harness prevents.
- Watch it run: each caption says what moved and why it matters, in at most two lines at a
  600 px width, or it pushes the board off a phone screen. Detail goes in the prose or the ledger.
- Try it: a what-if switch or a lab; ask the learner to predict before they press it.
- In production: failure modes, how each shows up, how to detect it; numbers sourced or labelled.
- Voice: plain, declarative, concrete numbers, no hype, honest about trade-offs. Define each term
  the first time it is used.
- Every entry in `terms` appears in the prose (whole word, any case, plural s allowed): the
  page turns its first use into a button to the definition. An unused term has none.
- No `→` or `≈` anywhere a learner reads (a build test fails): write "to", "lines 3 to 4",
  "est." or "about". Key names are words: Left, Right, Space.
- Neutral terms (tool call, tool result, instruction file, sub-agent); no vendor is the default.
- Every number is computed by the harness, sourced, or labelled as an example; token counts are
  estimates at four characters per token ("est.").

## Draft, and removing it

`draft: true` skips only: sources, check items, framework entries, empty section bodies, the
6-to-10 step count. The strict build fails on any draft. In this order:

1. Write the lesson in full, then remove `draft`.
2. `make test` passes, and the strict build exits 0 with every bundle under 60,000 bytes:
   `cd course/build && uv run python -m coursebuild build --root ../.. --strict`.
3. Read the lesson top to bottom in the browser (`verify-in-browser`), stepping through every run
   and completing every check. Fix prose that disagrees with what the stage shows.
4. Before publishing, a fresh reviewer who did not write the lesson fact-checks it against the
   brief and the code. Fix or cut every finding. A lesson is never published without this check;
   `publish-course` confirms it before every publish.

## Common mistakes

- Citing the landscape scan or a `not opened` source as evidence.
- Writing a version, price or product feature into prose instead of `course/volatile/`.
- Pasting code into the lesson instead of naming a region.
- A caption that describes an event the step does not contain.
- Editing a golden trace by hand. Change the fixture or the harness and let the stage write it.
