# Agent harness course

A vendor-neutral course on AI agents and agent harness engineering: 130 lessons with animated,
steppable stages, built from Markdown source into a private multi-file claude.ai artifact, with a
runnable Python companion harness. It is for the owner, a working software engineer, to study
first, and is written so that it can be shared with other engineers.

Where everything is: `docs/README.md`. The design is
`docs/superpowers/specs/2026-12-13-agent-harness-course-design.md`. The current plan is
`docs/superpowers/plans/2026-12-14-strip-board.md`; its "Global Constraints" and "Shared
Contracts" are the full rules (where it is silent, the first plan's still hold). The visual
target is `design/mockups/strip-board/`, a design, not code to copy. If the plan and the code
disagree, stop and ask.

## Commands (from the repository root)

| Command | Does |
|---|---|
| `make test` | runs the three suites below |
| `make test-harness` | `cd harness && uv run pytest -q` |
| `make test-build` | `cd course/build && uv run pytest -q` |
| `make test-js` | `make build`, then `node --test "course/src/**/*.test.js"` |
| `make build` | `cd course/build && uv run python -m coursebuild build --root ../..` writes `course/dist/` (minified) and prints the sizes |
| `make serve` | `python3 -m http.server 8765 -d course/dist` |

The strict build, the only one that may be published, fails on any `draft` lesson:
`cd course/build && uv run python -m coursebuild build --root ../.. --strict`. Check these
instructions and the project skills with `python3 tools/check_project_docs.py`.

## Hard rules

- **Vendor-neutral wording:** tool call, tool result, instruction file, sub-agent. No vendor's
  product is the default example. "In the frameworks" shows at least three vendors, in
  alphabetical order by name.
- **No runtime library.** The course runtime in `course/src/` is plain JavaScript, HTML, inline
  SVG and CSS (custom properties, 3D transforms), with no framework. JavaScript tests use
  `node --test` and no packages.
- **No model providers.** Nothing calls a model API or needs a key. The scripted provider, which
  replays fixture files, is the only provider.
- **Lesson code comes only from harness regions** (`# region: <name>` … `# endregion` in
  `harness/`). Code is never typed into a lesson file.
- **Dated facts live only in `course/volatile/`**, each with `as_of` and `source`: versions,
  product features, prices, framework status.
- **Every number shown to a learner** is computed by harness code, sourced with a link, or
  labelled as an example. Token counts are estimates at four characters per token, and say so.
- **No glyph shortcuts:** no `→` or `≈` reaches a learner (`app.js`, `styles.css`, lesson
  bundles; a build test fails). Arrows are inline SVG with a visually hidden "to"; ranges read
  "lines 3 to 4"; estimates say "est." or "about"; key names are words in `<kbd>`.
- **Themes follow the host.** Every colour token is `light-dark()` in the one `:root` block of
  `course/src/styles/tokens.css`, which sets `color-scheme: light dark`; the
  `:root[data-theme="light|dark"]` rules set only `color-scheme`. No theme switch, no stored
  theme, no `prefers-color-scheme` block. Light and dark get equal care.
- **Stage keys** act only when focus is inside the stage or its view is at least 30 percent
  visible; otherwise the page keeps them and Space scrolls. Never in form fields, never with a
  modifier, Space never on a focused button, link or summary, and an element with
  `data-own-keys` keeps its arrows.
- **The hash belongs to the router.** In-page navigation uses buttons and `scrollIntoView`, never
  `href="#…"` other than a route.
- **Nothing is copied** from protocol-explorer-alpha.vercel.app or designedtoscale.app: no text,
  artwork or layout.
- **State first, motion second.** A renderer's `apply()` cancels motion still running, sets the
  final DOM state for the snapshot synchronously, then may animate. Motion starts only when the
  learner acts; with `prefers-reduced-motion: reduce` state changes apply with no travel.
- **Routes:** `#home`, `#<slug>`, `#<slug>-s<n>` (n is the 1-based step). A slug matches
  `^[a-z0-9]+(-[a-z0-9]+)*$`, does not end in `-s<digits>`, and is none of `settings`,
  `sidebar`, `customize`, `upgrade`, `downloads`, or anything starting `comment-`.
- **Storage:** one `localStorage` key, `ahc-v1`, always inside try/catch. The course works with
  storage missing, throwing or corrupt.
- **Artifact runtime:** no `alert`, `confirm`, `prompt`, `window.open`, downloads, or requests to
  other hosts. Fonts come from Google Fonts.
- **Size budgets** (uncompressed bytes, measured on the minified build that `make build` writes):
  each lesson bundle under 60,000; `data/index.json` under 100,000; `index.html` + `app.js` +
  `styles.css` together under 200,000. A change that would reach 200,000 stops for the owner.
- **Library and tool APIs** (uv, pytest, markdown-it-py, PyYAML, Pygments, jsonschema, Node's test
  runner, Web APIs such as IntersectionObserver, Web Animations, `light-dark()`): look each one up
  with Context7 before using it.
- **Settings:** do not create or change permission or settings files.

## Git

- Work on your task's branch. Workers branch from `strip-board`; the coordinator merges into
  `strip-board`; the owner merges into `main`.
- Commit when the checks pass, with the commit message the plan gives, under the configured git
  user, with no `Co-Authored-By` trailer and no other attribution trailer.
- Never push, never open a pull request, never merge into `main`.

## Publishing

Only to the private artifact named in `course/publish.json`, only on the owner's word, only with
the `publish-course` skill.

## Project skills (`.claude/skills/`)

- `write-lesson`: writing or editing a lesson file, its research brief, or its stage block.
- `verify-in-browser`: any browser check of the built course.
- `add-renderer`: changing how the board lays out, draws or animates, or a new stage renderer.
- `add-harness-stage`: a new harness stage, piece, fixture or golden trace.
- `publish-course`: publishing `course/dist/` to the course artifact.
