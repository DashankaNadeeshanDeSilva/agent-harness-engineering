# Agent harness course

An interactive course that teaches how an agent harness works, from a single model call to a
full agent loop, by stepping through real traces written by a small companion harness. It is
built from source into a static site and published as one private claude.ai artifact.

## Commands

Run from the repository root.

| Command | Does |
|---|---|
| `make test` | runs the three suites below |
| `make test-harness` | `cd harness && uv run pytest -q` |
| `make test-build` | `cd course/build && uv run pytest -q` |
| `make test-js` | `node --test "course/src/**/*.test.js"` |
| `make build` | `cd course/build && uv run python -m coursebuild build --root ../..` writes `course/dist/` |
| `make serve` | `python3 -m http.server 8765 -d course/dist` |

Needs Python 3.12 or later with `uv`, and Node 22 or later.

## Folders

```
harness/          Python companion harness: shared plumbing, one folder per teaching stage,
                  scripted model replies (fixtures) and the golden traces the stages write
schema/           the trace event schema, shared by the harness and the build
course/
  build/          Python build script (coursebuild): lessons, traces and code regions to bundles and a site
  lessons/        lesson source files in Markdown
  volatile/       dated facts, each with as_of and source
  src/            the plain-JavaScript course runtime and its tests
  probe/          the artifact runtime probe page
  publish.json    the private artifact the course is published to
  dist/           build output (not in git)
docs/             design, plans, syllabus and notes
research/         recon reports and research briefs
```
