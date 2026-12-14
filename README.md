# Agent harness engineering

A vendor-neutral course on AI agents and agent harness engineering, written for software
engineers who are new to LLMs and agents. It goes from what a single model call is, through
every part of the harness (the agent loop, tools, context, memory, sub-agents, permissions,
evals, observability, a durable runtime), to running agent systems in production.

The syllabus plans 130 lessons in 6 parts and 19 modules (`docs/syllabus.md`). **One lesson is
written so far**: 02.2, "From one call to a loop". The rest of this repository is the machinery
that lesson is built with, and that the next lessons will reuse.

## What is different about it

- **The stage replays real runs.** Each lesson pairs plain prose with an animated, steppable
  stage. The stage does not play an authored story: every event on it comes from a trace written
  by a small, runnable Python companion harness in `harness/`, and every number on it is
  computed from that trace, linked to a source, or labelled as an example.
- **No model API key needed.** Nothing in the repository calls a model provider. The harness
  uses a scripted provider that replays the model's replies from fixture files
  (`harness/fixtures/`). The fixtures say where their replies came from; all of them so far are
  hand-written examples, and the harness steps around them are real output.
- **The Strip Board.** The stage draws the harness as a control board: every message is a
  printed strip (USR, MDL, CALL, RSLT, SYS, ERR), and the context window is the rack of strips
  the harness keeps. You watch the rack being copied to the model, tool calls going out to the
  tool, tool results coming back, and the rack growing turn by turn. Roles are never shown by
  colour alone. The reference design is in `design/mockups/strip-board/`.
- **Lesson code comes from the harness.** Code shown in a lesson is cut from marked regions
  (`# region: <name>` ... `# endregion`) in the harness source, never typed into the lesson, so
  the code you read is the code that ran.
- **Plain files.** The course runtime in `course/src/` is plain JavaScript, inline SVG and CSS
  custom properties, with no framework and no runtime packages. JavaScript tests use Node's
  built-in test runner.

## Quick start

Prerequisites: Python 3.12 or later, [uv](https://docs.astral.sh/uv/), and Node 22 or later.

From the repository root:

```sh
make test     # harness tests, build tests, then a build and the JavaScript tests
make build    # build the course into course/dist/
make serve    # serve course/dist/ at http://localhost:8765
```

Run a harness stage yourself (from `harness/`):

```sh
cd harness
uv run python -m stages.v00_single_call "What does slugify do?"
uv run python -m stages.v01_loop "Why does test_slugify fail?"
uv run python -m stages.v01_loop --fixture fixtures/v01_missing_file.json "Why does test_slugify fail?"
uv run python -m stages.v01_loop --fixture fixtures/v01_never_stops.json --max-turns 3 "Why does test_slugify fail?"
```

Add `--trace PATH` to write the run's events as JSON Lines. `harness/README.md` explains the
stages, the fixtures and what the tools are allowed to touch.

The strict build, which fails on any lesson still marked `draft`:

```sh
cd course/build && uv run python -m coursebuild build --root ../.. --strict
```

## Repository layout

```
harness/            the companion harness: shared plumbing, one folder per stage,
                    fixtures (scripted model replies) and golden traces
schema/             the trace event schema, shared by the harness and the build
course/
  lessons/          lesson source files in Markdown, one folder per module
  volatile/         dated facts (versions, product features, framework status)
  build/            the Python build (coursebuild): lessons, traces and code regions
                    into lesson bundles and a static site
  src/              the plain-JavaScript course runtime and its tests
  syllabus.yaml     the lesson list the build reads
design/mockups/     the three design directions explored, and the chosen Strip Board
docs/               design spec, plans, syllabus, build status and notes
research/           research briefs that lessons are written from, and recon reports
tools/              project checks
```

`docs/README.md` says what each document is and when to read it.

## How lessons are kept honest

- **Sources.** Each lesson lists its sources with dates in its front matter, and each module has
  a research brief under `research/` that its lessons are written and fact-checked from.
- **Dated facts live in one place.** Anything that goes stale (versions, product features,
  framework behaviour) lives only in `course/volatile/`, and every entry carries `as_of` and
  `source`. A lesson's "In the frameworks" section is filled from these entries by key.
- **Token counts are estimates**, at four characters per token (`harness/shared/tokens.py`), and
  the course labels them as estimates. Real counts differ by model and tokenizer.
- **Vendor-neutral wording.** The course says tool call, tool result, instruction file and
  sub-agent, and no vendor's product is the default example. Where a lesson shows how
  frameworks do something, it shows at least three, in alphabetical order by name.
- **Golden traces are tested.** The traces in `harness/traces/` are written by running a stage,
  never by hand, and the tests check that a run still produces them exactly.
- **Draft lessons cannot ship.** The strict build fails while any lesson is marked `draft`.
- **Budgets.** The build checks size budgets for each lesson bundle, the lesson index and the
  application shell.

## Project status

Early and in progress.

- Written: lesson 02.2, "From one call to a loop", with two runs on its stage (the main run and
  a run where the requested file is missing) and checks at the end.
- Harness: stages v0 (one model call) and v1 (the agent loop with a turn limit).
- Runtime: the home page (course map), the lesson page, the Strip Board stage, a ledger and
  inspector beside it, run comparison and checks.
- Not done: the other 129 lessons, and harness stages v2 onward. The syllabus
  (`docs/syllabus.md`) is a draft and may change.

The project is built with the help of AI coding agents. `CLAUDE.md` is the instruction file they
follow, `.claude/skills/` holds the project's procedures, and `docs/STATUS.md` and the plans in
`docs/superpowers/` record how the work was planned, run and reviewed.

## Contributing

Issues are welcome, especially corrections: a wrong fact, a stale entry in `course/volatile/`,
a source that does not say what a lesson claims, or a stage step that misstates what the
harness did. For larger changes, please open an issue first. Before sending a change, run
`make test`, and read the hard rules in `CLAUDE.md`; they apply to human contributors too.

## Licence

MIT. See `LICENSE`.
