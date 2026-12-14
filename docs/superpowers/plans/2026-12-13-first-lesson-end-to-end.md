# First Lesson End to End Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publish one complete lesson of the agent harness course (02.2, "From one call to a loop") as a private claude.ai artifact, built from source by a pipeline that the other 129 lessons will reuse, so the owner can judge the feel, the look and the depth.

**Architecture:** A Python companion harness writes a JSONL trace of each run. A Python build script compiles Markdown lesson files, those traces and harness code regions into JSON bundles and a static site. A plain-JavaScript engine turns a bundle into an immutable list of step snapshots (`Run`) with pure functions, and thin SVG/DOM renderers draw each snapshot: state is applied first, motion is layered on top.

**Tech Stack:** Python 3.12+, uv, pytest, markdown-it-py, PyYAML, Pygments, jsonschema. Plain JavaScript (ES modules in source, one classic script in the build), inline SVG, Web Animations API, CSS custom properties. Node 22 built-in test runner with no packages.

**Spec:** `docs/superpowers/specs/2026-12-13-agent-harness-course-design.md` (read it first; section 17 lists changes made while writing this plan). Lessons: `docs/syllabus.md`. Background: `research/recon/`.

**Scope:** This is the first of two plans for phase 1 of the spec. It ends at an owner review (Task 20). The second plan (three more lessons, the graph renderer, labs, provider dialects, search, glossary) is written after that review. Its outline is at the end of this file so that the interfaces here leave room for it.

## Global Constraints

- Python 3.12 or later, managed with `uv`, tested with `pytest`. Before using any tool or library API (uv, markdown-it-py, PyYAML, Pygments, jsonschema, pytest), look up its current documentation with Context7.
- The course runtime uses no framework and no runtime library. JavaScript tests use `node --test` and no packages.
- No code in this plan calls a model provider or needs an API key. The scripted provider is the only provider.
- Vendor-neutral wording everywhere: tool call, tool result, instruction file, sub-agent. No vendor's product is the default example.
- Every number shown to a learner is either produced by harness code, sourced with a link, or labelled as an example. Token counts are estimates at four characters per token and the course says so.
- Code shown in a lesson comes only from named regions in `harness/`. It is never typed into a lesson file.
- Facts that date (versions, product features, framework status) live only in `course/volatile/`, each with `as_of` and `source`.
- A lesson has 6 to 10 steps and takes 7 to 12 minutes. "In the frameworks" shows at least three entries from different vendors, in alphabetical order by name.
- Size budgets in uncompressed bytes: each lesson bundle under 60,000; `data/index.json` under 100,000; `index.html` + `app.js` + `styles.css` together under 200,000.
- Routes are `#home`, `#<slug>` and `#<slug>-s<n>` (n is the 1-based step). A slug matches `^[a-z0-9]+(-[a-z0-9]+)*$`, does not end in `-s<digits>`, and is none of: `settings`, `sidebar`, `customize`, `upgrade`, `downloads`, or anything starting `comment-`.
- Browser storage: one `localStorage` key, `ahc-v1`, always inside try/catch. The course works with storage missing.
- Never use `alert`, `confirm`, `prompt`, `window.open`, downloads, or requests to other hosts. Fonts come from Google Fonts.
- Themes: the full light palette in bare `:root`, dark under `@media (prefers-color-scheme: dark)` guarded by `:root:not([data-theme="light"])`, and again under `:root[data-theme="dark"]`.
- Motion is started by the learner. With `prefers-reduced-motion: reduce`, state changes apply with no travel animation.
- Six colour roles mean the same thing everywhere: user, model, tool call, tool result, system, error. State is never carried by colour alone.
- Nothing is copied from protocol-explorer-alpha.vercel.app or designedtoscale.app: no text, artwork or layout.
- Git: commit after each task under the owner's configured name, with no `Co-Authored-By` trailer. Never push.
- Renderers follow "state first, motion second": `apply()` sets the final DOM state for the snapshot synchronously, then may start animations, and cancels any still running from the previous call.

## Review Focus

Failure modes the spec implies that are most likely to bite a learner. Each has a test in the task named.

1. Pressing Next or a number key repeatedly while an animation runs: the stage must always show exactly the snapshot for the current step. (Task 14, Step 7)
2. The learner changes the prompt or a tool and the harness asks the scripted provider for more replies than the fixture holds: a clear message naming the fixture and the count, not an `IndexError`. (Task 3, Task 5)
3. A stale or mistyped link: unknown slug, step number past the end, a lesson that is not written yet. The course opens the home view or clamps the step and never shows a blank page. (Task 12, Task 13)
4. Storage that is missing, throws, holds corrupt JSON or an older version: the course runs and keeps progress in memory. (Task 12)
5. A lesson bundle that fails to load: a visible message with a retry button, and the sidebar still works. (Task 13)

## File Structure

```
Makefile  README.md
schema/trace-events.schema.json        one definition of trace events, used by harness and build
harness/
  pyproject.toml  README.md
  shared/   types.py provider.py scripted.py trace.py tokens.py     unchanging plumbing
  stages/v00_single_call/   call.py __main__.py                     teaching code, one folder per stage
  stages/v01_loop/          agent.py tools.py __main__.py
  workspace_sample/         slug/utils.py tests/test_slugify.py     the small repository the agent works in
  fixtures/*.json           scripted model replies
  traces/*.jsonl            golden traces written by the stages
  tests/
course/
  package.json  syllabus.yaml  publish.json
  build/pyproject.toml
  build/coursebuild/  syllabus.py volatile.py lesson.py stage.py regions.py bundle.py site.py budgets.py __main__.py
  build/tests/
  lessons/m02/02-2-from-one-call-to-a-loop.md
  volatile/frameworks.yaml
  src/main.js
  src/core/      run.js player.js router.js store.js format.js dom.js
  src/renderers/ sequence.layout.js sequence.js window.layout.js window.js
  src/panels/    caption.js metrics.js changed.js ledger.js inspector.js json-lines.js field-notes.js
  src/lesson/    lesson.js model.js stage.js code-view.js whatif.js checks.js check-ui.js
  src/shell/     shell.js model.js
  src/styles/    tokens.css shell.css lesson.css stage.css code.css
  probe/         the runtime probe page (Task 1)
  dist/          build output, ignored by git
research/m02.md
```

Commands that must work from the repository root once Task 1 is done:

| Command | Does |
|---|---|
| `make test` | runs the three suites below |
| `make test-harness` | `cd harness && uv run pytest -q` |
| `make test-build` | `cd course/build && uv run pytest -q` |
| `make test-js` | `node --test "course/src/**/*.test.js"` |
| `make build` | `cd course/build && uv run python -m coursebuild build --root ../..` writes `course/dist/` |
| `make serve` | `python3 -m http.server 8765 -d course/dist` |

## Shared Contracts

Every task's requirements include this section.

### Trace events

One JSON object per line. Every event has `seq` (integer from 1) and `type`. No other fields than those listed.

| type | fields |
|---|---|
| `run.start` | `system_tokens` int, `tools_tokens` int, `capacity` int, `origin` one of `hand-written`, `recorded`, `live` |
| `user.message` | `text` str, `tokens` int |
| `model.request` | `tokens_in` int, `cached_tokens` int, `messages` array, `tools` array |
| `model.response` | `stop` one of `end`, `tool_call`, `max_tokens`, `refusal`; `text` str; `tool_calls` array of `{id, name, args}`; `tokens_out` int |
| `tool.call` | `id` str, `name` str, `args` object |
| `tool.result` | `id` str, `ok` bool, `output` str, `tokens` int |
| `assistant.deliver` | `text` str |
| `run.end` | `reason` one of `end`, `max_turns`, `max_tokens`, `refusal`, `error`; `turns` int |
| `context.append` | `kind` (a colour role), `label` str, `tokens` int |
| `context.compact` | `replaced` array of event ids, `summary_tokens` int |
| `permission.decision` | `tool` str, `input` str, `decision` one of `allow`, `ask`, `deny`; `rule` str or null |

The last three are not emitted by any code in this plan. They are in the schema so the second plan does not change it.

### Compiled stage (inside a lesson bundle)

```json
{
  "renderers": ["sequence", "window"],
  "origin": "hand-written",
  "metrics": ["model_calls", "tool_calls", "window_tokens"],
  "steps": [
    {"id": "ask", "name": "You ask", "role": "problem", "caption": "…",
     "events": [{"seq": 1, "type": "run.start", "…": "…"}],
     "labels": {"3": "window"}, "values": {}, "changed": null,
     "code": {"loop": [[3, 7]]}}
  ],
  "variants": [{"id": "missing-file", "label": "The file is missing", "steps": []}]
}
```

`role` is one of `problem`, `technique`, `solution`, `trade-off`, `insight`. `renderers` holds one or two of `sequence`, `window`, `graph`, `code`. `metrics` entries are a built-in id (`model_calls`, `tool_calls`, `window_tokens`, `window_fill`) or `{id, label, format}` with `format` one of `int`, `pct`, `usd`; a custom metric's value comes from `values` and carries forward. `code` maps a code block id to 1-based inclusive line ranges inside that block.

### Run (what `compileRun` returns)

```
Run      = { renderers, origin, metricsDef: [{id,label,format}], capacity, steps: StepSnap[] }
StepSnap = { index, id, name, role, caption, events, code,
             metrics: {id: number}, changedMetrics: [id], changed: [string],
             sequence: { messages: [{eventId, step, from, to, kind, label}] },
             window:   { capacity, total, blocks: [{id, kind, label, tokens, cached, summary}] },
             ledger:   [{n, step, eventId, from, to, kind, label, tokens}] }
```

Event id is `"e" + seq`. Every snapshot holds the complete state up to and including its step.

### Event meaning

| type | sequence arrow | colour role | window effect |
|---|---|---|---|
| `run.start` | none | system | blocks `system` ("System prompt") and `tools` ("Tool definitions"), each omitted when 0 tokens; sets capacity |
| `user.message` | user → harness | user | append "Your message" |
| `model.request` | harness → model | transport (plain ink) | sets every block's `cached` flag: true for leading blocks while their running total is at most `cached_tokens`. Flags stay until the next request |
| `model.response` | model → harness | `tool-call` if it has tool calls, `error` if `stop` is `refusal` or `max_tokens`, else `model` | append "Tool call: <names>" or "Model reply" with `tokens_out` |
| `tool.call` | harness → tool | tool-call | none |
| `tool.result` | tool → harness | `tool-result`, or `error` when `ok` is false | append "Tool result" or "Tool error" |
| `assistant.deliver` | harness → user | model | none |
| `context.append` | none | its `kind` | append its `label` |
| `context.compact` | none | system | remove `replaced`; insert a `summary` block "Summary" where the first one was |
| `permission.decision`, `run.end` | none | system | none |

Default arrow labels: `user.message` "message"; `model.request` "window · N tokens"; `model.response` "tool call: NAME" or "reply"; `tool.call` NAME; `tool.result` "result · N tokens" or "error"; `assistant.deliver` "answer". A step's `labels` overrides by `seq`. Numbers use thousands separators.

### DOM hooks (for browser checks)

`#app[data-view]` is `home` or `lesson`. `[data-stage][data-step]` holds the 1-based step. Sequence rows: `[data-seq-row="e3"][data-state]` is `past`, `now` or `future`. Window: `[data-win-block="e4"]`, `[data-win-gauge]` is `ok`, `warn` or `hot`. Ledger: `[data-ledger-row="e3"]`. Metrics: `[data-metric="window_tokens"][data-changed]`. Code: `[data-code-line="5"][data-hot]`. Checks: `[data-check="who-runs"][data-result]` is `right` or `wrong`. `window.__ahc` exposes `{store, stage}` for checks from the console.

## How tasks are run

- Implementation tasks: the implementer invokes `superpowers:test-driven-development` and `superpowers:verification-before-completion`. Tasks that draw UI also invoke `impeccable` and read the artifact guide topics `pages` and `design` (`mcp__claude-artifacts__guide`). Tasks with a browser check invoke `claude-in-chrome`.
- All work happens on a branch named `first-lesson`, created from `main` before Task 0. The owner merges it; nothing is pushed.
- Each task is reviewed by a fresh adversarial reviewer before it is merged into `first-lesson`.
- A task may start once every task it depends on is merged. At most four run at once.
- Browser checks in a task serve the build with `python3 -m http.server <8700 + task number> -d course/dist` from that task's own checkout, open their own browser tab and close it afterwards. `make serve` (port 8765) is for a person working alone.
- `docs/KICKOFF.md` holds the orchestration brief for running this plan with Orca workers.

| Task | Depends on | Can run alongside |
|---|---|---|
| 0 Project instructions and skills | none | 1 |
| 1 Scaffold and runtime probe | none | 0 |
| 2 Research brief | 0, 1 | 3, 6, 12 |
| 3 Harness plumbing | 0, 1 | 2, 6, 12 |
| 4 Harness v0 | 3 | 5, 7 |
| 5 Harness v1 | 3 | 4, 7 |
| 6 Syllabus and index | 0, 1 | 2, 3, 12 |
| 7 Lesson parser | 6 | 4, 5 |
| 8 Stage compiler | 3, 5, 7 | |
| 9 Code regions | 4, 5, 8 | |
| 10 Bundler and build | 9 | |
| 11 Run compiler | 10 | 13 |
| 12 Player, router, store, format | 0, 1 | 2, 3, 6 |
| 13 Visual system and shell | 10, 12 | 11 |
| 14 Stage and sequence renderer | 11, 12, 13 | |
| 15 Window renderer | 14 | 16, 17 |
| 16 Ledger and inspector | 14 | 15, 17 |
| 17 Lesson page, code view, what-if | 14 | 15, 16 |
| 18 Checks and progress | 15, 16, 17 | |
| 19 Write lesson 02.2 | 2, 18 | |
| 20 Fact-check, publish, hand over | 19 | |

Tasks 15 and 16 both edit `course/src/lesson/stage.js` and `course/src/styles/stage.css`. Merge whichever finishes first; the other rebases onto `first-lesson` before it is merged.

---

### Task 0: Project instructions and skills

**Files:**
- Create: `CLAUDE.md`, `docs/README.md`, `tools/check_project_docs.py`
- Create: `.claude/skills/write-lesson/SKILL.md`, `.claude/skills/verify-in-browser/SKILL.md`, `.claude/skills/add-renderer/SKILL.md`, `.claude/skills/add-harness-stage/SKILL.md`, `.claude/skills/publish-course/SKILL.md`

**Interfaces:**
- Produces: the instructions every later worker reads first, and five project skills that later tasks name.

The worker invokes `superpowers:writing-skills` for the skills and `claude-md-audit` for `CLAUDE.md`. It reads this plan and the spec in full first. It does not create or change any permission or settings file.

`CLAUDE.md` holds only what is true, stable, not derivable from the code, and needed often, in at most 100 lines:
- what the project is, in two sentences, and who it is for
- the command table from this plan
- the hard rules, compressed from Global Constraints: vendor-neutral wording; no runtime library; no provider calls or keys; lesson code only from harness regions; dated facts only in `course/volatile/`; every number computed, sourced or labelled; nothing copied from the reference sites; "state first, motion second"; the route and storage rules; the size budgets
- git rules: work on the task's branch, commit when verified, no `Co-Authored-By` trailer, never push
- a pointer to `docs/README.md` for where everything is, and to each skill by name

`docs/README.md` is an index: one line per document in `docs/` and `research/` saying what it is and when to read it.

Each skill has front matter with `name` (equal to its folder) and a `description` that says when to use it, and a body of at most 120 lines that cites the plan or spec section it rests on. Where the code it describes does not exist yet, it states the contract from this plan and says which task builds it. No invented commands.

| Skill | Covers |
|---|---|
| `write-lesson` | The lesson template (spec 7.3), voice (7.4), neutrality rules (7.5), the lesson file format (Task 7), stage blocks and traces (Task 8), code refs (Task 9), the research brief format and source rules (spec 12, Task 2), and the read-through and fact-check before a lesson loses `draft` |
| `verify-in-browser` | Build, serve on the task's own port, the DOM hooks, the rapid-input check, reduced motion, 1280px and 400px, light and dark, console errors, screenshot limits, closing the tab |
| `add-renderer` | The renderer contract: a pure layout function with tests, a thin DOM applier, state first and motion second, the registry, colour roles with a non-colour mark |
| `add-harness-stage` | A stage folder, shared plumbing, fixtures and their `origin`, golden traces, region markers, the trace schema, the README |
| `publish-course` | Strict build, reading the live version, publishing in replace mode to the one private artifact in `course/publish.json`, checking the published page, recording the version; never publishing a draft; never sharing |

- [ ] **Step 1: Write `tools/check_project_docs.py`** (standard library only; exit status 1 with one line per problem). It checks: `CLAUDE.md` exists, has at most 100 lines, contains each of the six `make` commands and the words `never push`; `docs/README.md` mentions the spec, this plan, `docs/syllabus.md`, `docs/KICKOFF.md` and `research/recon/`; each of the five skill folders has a `SKILL.md` whose front matter `name` equals the folder, whose `description` is at least 40 characters, and whose body is at most 120 lines; every path in backticks beginning `docs/` or `research/` in any of these files exists.
- [ ] **Step 2: Run `python3 tools/check_project_docs.py`.** Expected: fails, listing the missing files.
- [ ] **Step 3: Write `CLAUDE.md`, `docs/README.md` and the five skills.**
- [ ] **Step 4: Run `python3 tools/check_project_docs.py`.** Expected: exit status 0.
- [ ] **Step 5: Commit.** `git commit -m "Add project instructions, docs index and project skills"`

### Task 1: Repository scaffold and artifact runtime probe

**Files:**
- Create: `Makefile`, `README.md`, `harness/pyproject.toml`, `harness/tests/test_smoke.py`, `course/package.json`, `course/build/pyproject.toml`, `course/build/coursebuild/__init__.py`, `course/build/tests/test_smoke.py`, `course/src/smoke.test.js`
- Create: `course/probe/index.html`, `course/probe/app.js`, `course/probe/mod.js`, `course/probe/data/x.json`, `course/publish.json`, `docs/artifact-runtime-notes.md`

**Interfaces:**
- Produces: the six `make` commands in the table above; `course/publish.json` as `{"slug": "<uuid>", "url": "https://claude.ai/artifact/…", "title": "Agent harness course"}`.

- [ ] **Step 1: Write the three smoke tests.** `test_smoke.py` in each Python project asserts `sys.version_info >= (3, 12)`. `smoke.test.js` asserts `Number(process.versions.node.split('.')[0]) >= 22`.
- [ ] **Step 2: Run `make test`.** Expected: fails, no Makefile.
- [ ] **Step 3: Create the two uv projects, `course/package.json` (`{"private": true, "type": "module"}`) and the Makefile.** Both Python projects set pytest `testpaths = ["tests"]` and `pythonpath = ["."]`. `harness` has no runtime dependencies; dev dependencies `pytest`, `jsonschema`. `course/build` depends on `markdown-it-py`, `PyYAML`, `Pygments`, `jsonschema`; dev dependency `pytest`.
- [ ] **Step 4: Run `make test`.** Expected: three suites pass.
- [ ] **Step 5: Write the probe page.** `index.html` loads `app.js` as a classic script and `mod.js` as `type="module"`. `app.js` writes one line each into a visible list: `script: ok`; `fetch: ok` after `fetch('data/x.json')` returns `{"ok": true}`, else `fetch: failed <reason>`; `storage: ok` or `storage: unavailable` from a guarded `localStorage` write and read; `hash: ok` after setting `location.hash = 'probe-s2'` and seeing `hashchange`. `mod.js` writes `module: ok`. The page title is "Agent harness course" and carries the `claude:search` meta tag.
- [ ] **Step 6: Publish the probe.** Read the artifact guide topic `pages`, then publish the four files with `mcp__claude-artifacts__publish_files` (title "Agent harness course", icon "book", paths `index.html`, `app.js`, `mod.js`, `data/x.json`). Write the returned slug and url to `course/publish.json`.
- [ ] **Step 7: Read the result in the browser.** Open the url with the Chrome tools and take one screenshot. Expected: `script: ok`, `fetch: ok`, `hash: ok`, and a storage line. Record all five lines in `docs/artifact-runtime-notes.md`. **If `script` or `fetch` is not ok, stop and report: the build design depends on both.** The `module` line is information only.
- [ ] **Step 8: Write `README.md`** with the purpose in two sentences, the command table and the folder map.
- [ ] **Step 9: Commit.** `git commit -m "Scaffold projects and probe the artifact runtime"`

### Task 2: Research brief for the agent loop

**Files:**
- Create: `research/m02.md`

**Interfaces:**
- Produces: the sourced material Task 19 writes from. Headings, in order: `## Sources` (numbered: title, organisation, date, URL, and `opened` or `not opened`), `## The loop` , `## Stop conditions`, `## Tool errors`, `## Cost of resending`, `## Production failures`, `## Frameworks`, `## Claims not confirmed`.

This is a research task for a general-purpose agent with web search. It invokes `claude-api` for any claim about Anthropic's SDKs and uses Context7 for other frameworks' APIs. It starts from `research/recon/landscape-2026-12.md` and treats every item there as unverified.

- [ ] **Step 1: Collect primary sources** on the agent loop from at least three organisations. Open each one. A source that was not opened is listed as `not opened` and supports no claim.
- [ ] **Step 2: Write the five topic sections.** Every factual sentence ends with a source number. `## Production failures` includes an incident only when a primary source was opened; otherwise it says none was found.
- [ ] **Step 3: Write `## Frameworks`.** At least four frameworks from at least four vendors. For each: vendor, name, the API a developer uses to run the loop and to bound it, two sentences on how it expresses the loop, the documentation URL, and the date read.
- [ ] **Step 4: Verify.** Run `grep -c "not opened" research/m02.md` and confirm no claim in the topic sections cites a `not opened` source. List anything unconfirmed under the last heading.
- [ ] **Step 5: Commit.** `git commit -m "Add research brief for the agent loop"`

### Task 3: Harness plumbing and the trace schema

**Files:**
- Create: `schema/trace-events.schema.json`, `harness/shared/__init__.py`, `types.py`, `provider.py`, `scripted.py`, `trace.py`, `tokens.py`, `harness/stages/__init__.py` (empty, so Tasks 4 and 5 can run side by side)
- Test: `harness/tests/conftest.py` (the fixture helpers `write_fixture`, `reply`, `tool_reply`), `test_tokens.py`, `test_scripted.py`, `test_trace.py`

**Interfaces:**
- Produces:

```python
# shared/types.py  (all frozen dataclasses)
ToolCall(id: str, name: str, args: dict)
Message(role: Literal["system", "user", "assistant", "tool"], text: str = "",
        tool_calls: tuple[ToolCall, ...] = (), tool_call_id: str | None = None, ok: bool = True)
ToolSpec(name: str, description: str, parameters: dict)
ModelResponse(stop: Literal["end", "tool_call", "max_tokens", "refusal"], text: str,
              tool_calls: tuple[ToolCall, ...], tokens_in: int, tokens_out: int, cached_tokens: int = 0)
# shared/provider.py
class Provider(Protocol):
    context_window: int
    origin: str
    def complete(self, messages: Sequence[Message], tools: Sequence[ToolSpec] = ()) -> ModelResponse: ...
# shared/tokens.py
estimate_tokens(text: str) -> int          # ceil(len(text) / 4)
message_tokens(message: Message) -> int    # text + each tool call's name + json.dumps(args, sort_keys=True)
tools_tokens(tools: Sequence[ToolSpec]) -> int   # sum over json.dumps(asdict(tool), sort_keys=True)
# shared/scripted.py
class ScriptExhausted(Exception); class ScriptMismatch(Exception)
ScriptedProvider(path: Path)               # .context_window, .origin, .complete(...)
# shared/trace.py
TraceWriter(path: Path | None = None)      # .emit(type: str, **fields) -> dict ; .events: list[dict]
load_trace(path: Path) -> list[dict]
to_jsonable(obj) -> Any                    # dataclasses and tuples to plain JSON values
```

Fixture file format: `{"origin": "hand-written", "note": str, "context_window": 200000, "responses": [{"expect_last_role": "user" | "tool" (optional), "stop": …, "text": …, "tool_calls": [{"id", "name", "args"}]}]}`. The provider computes `tokens_in` as `message_tokens` over all messages plus `tools_tokens`, and `tokens_out` as `message_tokens` of the reply.

- [ ] **Step 1: Write the failing tests.**

```python
def test_estimate_tokens():
    assert [estimate_tokens(s) for s in ("", "abcd", "abcde")] == [0, 1, 2]

def test_scripted_replies_in_order_and_counts_tokens(tmp_path):
    p = ScriptedProvider(write_fixture(tmp_path, [reply("end", "hello there")]))
    r = p.complete([Message("user", "abcdefgh")])
    assert (r.stop, r.text, r.tokens_in, r.tokens_out) == ("end", "hello there", 2, 3)
    assert p.origin == "hand-written" and p.context_window == 200000

def test_scripted_exhausted_names_fixture_and_count(tmp_path):
    p = ScriptedProvider(write_fixture(tmp_path, [reply("end", "x")], name="one.json"))
    p.complete([Message("user", "a")])
    with pytest.raises(ScriptExhausted, match=r"one\.json has 1 repl(y|ies); the harness asked for reply 2"):
        p.complete([Message("user", "a")])

def test_scripted_mismatch(tmp_path):
    p = ScriptedProvider(write_fixture(tmp_path, [reply("end", "x", expect_last_role="tool")]))
    with pytest.raises(ScriptMismatch, match="expected the last message to be from 'tool', got 'user'"):
        p.complete([Message("user", "a")])

def test_trace_numbers_events_and_validates(tmp_path):
    t = TraceWriter(tmp_path / "t.jsonl")
    t.emit("user.message", text="hi", tokens=1)
    assert load_trace(tmp_path / "t.jsonl") == [{"seq": 1, "type": "user.message", "text": "hi", "tokens": 1}]
    with pytest.raises(ValueError, match="user.message"):
        t.emit("user.message", text="hi")            # missing tokens
    with pytest.raises(ValueError, match="unknown event type"):
        t.emit("nope")
```

Add one schema test that builds a valid sample of each of the eleven event types and validates it, and one that an extra field is rejected.

- [ ] **Step 2: Run `make test-harness`.** Expected: import errors.
- [ ] **Step 3: Write the schema** as JSON Schema 2020-12 with one `oneOf` branch per type and `additionalProperties: false`, from the trace events table.
- [ ] **Step 4: Implement the five modules** to the signatures above. `TraceWriter.emit` validates against the schema file found at `<repo>/schema/trace-events.schema.json`, appends to `.events`, and writes one compact JSON line when a path was given. It writes no timestamps.
- [ ] **Step 5: Run `make test-harness`.** Expected: all pass.
- [ ] **Step 6: Commit.** `git commit -m "Add harness plumbing and the trace event schema"`

### Task 4: Harness stage v0, a single model call

**Files:**
- Create: `harness/stages/v00_single_call/__init__.py`, `call.py`, `__main__.py`, `harness/fixtures/v00_single_call.json`, `harness/traces/v00_single_call.jsonl`
- Test: `harness/tests/test_v00.py`

**Interfaces:**
- Consumes: Task 3.
- Produces: `single_call(provider: Provider, prompt: str, *, system: str = SYSTEM, tools: Sequence[ToolSpec] = (), trace: TraceWriter | None = None) -> ModelResponse`. It emits, in order, `run.start`, `user.message`, `model.request`, `model.response`, `run.end` (reason from the reply's `stop`, turns 1). `SYSTEM` is a module constant of two or three plain sentences telling the model it answers questions about a small code repository.

- [ ] **Step 1: Write the failing tests.**

```python
def test_single_call_returns_reply_and_emits_five_events():
    t = TraceWriter()
    r = single_call(ScriptedProvider(FIXTURES / "v00_single_call.json"), PROMPT, trace=t)
    assert r.stop == "end" and r.text
    assert [e["type"] for e in t.events] == ["run.start", "user.message", "model.request", "model.response", "run.end"]
    assert t.events[2]["tokens_in"] == t.events[0]["system_tokens"] + t.events[1]["tokens"]

def test_golden_trace_matches():
    t = TraceWriter()
    single_call(ScriptedProvider(FIXTURES / "v00_single_call.json"), PROMPT, trace=t)
    assert t.events == load_trace(TRACES / "v00_single_call.jsonl")
```

`PROMPT` is `"What does slugify do?"`.

- [ ] **Step 2: Run `cd harness && uv run pytest tests/test_v00.py -q`.** Expected: fails on import.
- [ ] **Step 3: Write the fixture** (one hand-written reply, two sentences, `stop` `end`) and implement `single_call`. Mark the body with `# region: single-call` and `# endregion`.
- [ ] **Step 4: Implement the command line.** `uv run python -m stages.v00_single_call [--fixture PATH] [--trace PATH] "prompt"` prints the reply text. `ScriptExhausted` and `ScriptMismatch` print their message to stderr and exit with status 2.
- [ ] **Step 5: Write the golden trace** by running the command with `--trace traces/v00_single_call.jsonl`, then run the tests. Expected: pass.
- [ ] **Step 6: Commit.** `git commit -m "Add harness stage v0: a single model call"`

### Task 5: Harness stage v1, the loop

**Files:**
- Create: `harness/stages/v01_loop/__init__.py`, `agent.py`, `tools.py`, `__main__.py`
- Create: `harness/workspace_sample/README.md`, `slug/__init__.py`, `slug/utils.py`, `tests/test_slugify.py`
- Create: `harness/fixtures/v01_slugify.json`, `v01_missing_file.json`, `v01_never_stops.json`; `harness/traces/v01_slugify.jsonl`, `v01_missing_file.jsonl`
- Create: `harness/README.md`
- Test: `harness/tests/test_v01.py`

**Interfaces:**
- Consumes: Task 3.
- Produces:

```python
# stages/v01_loop/tools.py
class ToolError(Exception)
@dataclass(frozen=True)
class Tool: spec: ToolSpec; fn: Callable[..., str]
read_file_tool(workspace: Path) -> Tool      # tool name "read_file", one string parameter "path"
# stages/v01_loop/agent.py
@dataclass(frozen=True)
class RunResult: text: str; stop: str; turns: int; messages: tuple[Message, ...]
run_agent(provider: Provider, tools: Mapping[str, Tool], prompt: str, *,
          system: str = SYSTEM, max_turns: int = 10, trace: TraceWriter | None = None) -> RunResult
# stages/v01_loop/__main__.py
main(argv: list[str] | None = None) -> int     # the exit status; 2 for a provider error
```

Every file in `workspace_sample/` is under 30 lines, so that traces and lesson bundles stay small.

Behaviour the tests pin:
- One turn is one `model.request` and its `model.response`. Tool calls in a reply run in order; each emits `tool.call` then `tool.result`.
- A tool that raises, an unknown tool name, and a path outside the workspace all become a tool message with `ok=False` whose text is the error. The loop continues.
- The loop ends when a reply has `stop` other than `tool_call`, or after `max_turns` turns. On `end` it emits `assistant.deliver` then `run.end`. Otherwise it emits `run.end` only, with that reason.
- `read_file` resolves the path against the workspace and refuses anything that is not inside it with `ToolError("path is outside the workspace: <path>")`; a missing file raises `ToolError("no such file: <path>")`.

The sample repository has a `slugify` that lowercases and replaces spaces with dashes but does not collapse repeated dashes, and one test that fails because of it.

Golden runs, both for the prompt `"Why does test_slugify fail?"`:
- `v01_slugify`: reads `tests/test_slugify.py`, reads `slug/utils.py`, then answers. 14 events: `run.start`, `user.message`, then (`model.request`, `model.response`, `tool.call`, `tool.result`) twice, `model.request`, `model.response`, `assistant.deliver`, `run.end`.
- `v01_missing_file`: first asks for `test/test_slugify.py`, gets an error, then proceeds as above. 18 events.

- [ ] **Step 1: Write the failing tests.**

```python
def run(fixture, **kw):
    t = TraceWriter()
    tools = {"read_file": read_file_tool(WORKSPACE)}
    return run_agent(ScriptedProvider(FIXTURES / fixture), tools, PROMPT, trace=t, **kw), t

def test_happy_path_matches_golden():
    r, t = run("v01_slugify.json")
    assert (r.stop, r.turns) == ("end", 3) and "dash" in r.text
    assert t.events == load_trace(TRACES / "v01_slugify.jsonl") and len(t.events) == 14

def test_tool_error_is_an_observation_and_the_run_recovers():
    r, t = run("v01_missing_file.json")
    results = [e for e in t.events if e["type"] == "tool.result"]
    assert results[0]["ok"] is False and "no such file" in results[0]["output"]
    assert r.stop == "end" and t.events == load_trace(TRACES / "v01_missing_file.jsonl")

def test_turn_limit_stops_the_loop():
    r, t = run("v01_never_stops.json", max_turns=3)
    assert (r.stop, r.turns) == ("max_turns", 3)
    assert t.events[-1] == {"seq": t.events[-1]["seq"], "type": "run.end", "reason": "max_turns", "turns": 3}
    assert not [e for e in t.events if e["type"] == "assistant.deliver"]

def test_window_accounting_is_consistent():
    _, t = run("v01_slugify.json")
    total = t.events[0]["system_tokens"] + t.events[0]["tools_tokens"]
    for e in t.events[1:]:
        if e["type"] == "model.request": assert e["tokens_in"] == total
        total += {"user.message": e.get("tokens"), "model.response": e.get("tokens_out"),
                  "tool.result": e.get("tokens")}.get(e["type"]) or 0

def test_path_outside_workspace_and_unknown_tool_are_observations(tmp_path):
    fx = write_fixture(tmp_path, [tool_reply("read_file", {"path": "../../etc/passwd"}),
                                  tool_reply("delete_all", {}), reply("end", "done")])
    t = TraceWriter()
    run_agent(ScriptedProvider(fx), {"read_file": read_file_tool(WORKSPACE)}, PROMPT, trace=t)
    results = [e for e in t.events if e["type"] == "tool.result"]
    assert [res["ok"] for res in results] == [False, False]
    assert "outside the workspace" in results[0]["output"] and "unknown tool: delete_all" in results[1]["output"]

def test_exhausted_fixture_exits_cleanly(tmp_path, capsys):
    fx = write_fixture(tmp_path, [tool_reply("read_file", {"path": "slug/utils.py"})])
    assert main(["--fixture", str(fx), PROMPT]) == 2
    assert "asked for reply 2" in capsys.readouterr().err
```

`write_fixture`, `reply` and `tool_reply` are helpers in `harness/tests/conftest.py`, shared with Task 3's tests.

- [ ] **Step 2: Run `cd harness && uv run pytest tests/test_v01.py -q`.** Expected: fails on import.
- [ ] **Step 3: Write the sample repository and the three fixtures.** `v01_never_stops.json` holds ten replies that each ask for `slug/utils.py`.
- [ ] **Step 4: Implement `tools.py` and `agent.py`.** Mark the `while` loop with `# region: run-loop` and the function that runs one tool call and returns the tool `Message` with `# region: execute-tool`.
- [ ] **Step 5: Implement the command line.** `uv run python -m stages.v01_loop [--fixture PATH] [--trace PATH] [--max-turns N] "prompt"`, default fixture `fixtures/v01_slugify.json`, workspace `workspace_sample/`. It prints the answer, then one line: `3 model calls, 2 tool calls, stopped: end`. Provider errors exit with status 2 as in Task 4.
- [ ] **Step 6: Write both golden traces** with `--trace`, then run `make test-harness`. Expected: all pass.
- [ ] **Step 7: Write `harness/README.md`:** what the harness is, how to run v0 and v1, that replies come from fixtures and no key is needed, that token counts are estimates, and that `read_file` is confined to `workspace_sample/`.
- [ ] **Step 8: Commit.** `git commit -m "Add harness stage v1: the agent loop"`

### Task 6: Syllabus data and the course index

**Files:**
- Create: `course/syllabus.yaml`, `course/build/coursebuild/syllabus.py`
- Modify: `docs/syllabus.md` (add one line under the title: "The machine-readable source is `course/syllabus.yaml`. If the two disagree, the YAML is right.")
- Test: `course/build/tests/test_syllabus.py`

**Interfaces:**
- Produces:

```python
@dataclass(frozen=True)
class LessonRef: id: str; title: str; tier: str; stage: tuple[str, ...]; lab: str | None; build: str | None
@dataclass(frozen=True)
class Module: id: str; title: str; lessons: tuple[LessonRef, ...]
@dataclass(frozen=True)
class Part: n: int; title: str; modules: tuple[Module, ...]
@dataclass(frozen=True)
class Syllabus: title: str; parts: tuple[Part, ...]
    def lesson(self, id: str) -> LessonRef          # KeyError when absent
load_syllabus(path: Path) -> Syllabus
build_index(syllabus: Syllabus, written: Mapping[str, dict]) -> dict
```

`written` maps a lesson id to `{slug, summary, minutes, prerequisites, draft}`. `build_index` returns `{"title", "counts": {"lessons", "core", "depth", "specialist"}, "parts": [{"n", "title", "modules": [{"id", "title", "lessons": [{"id", "title", "tier", "available", "slug", "summary", "minutes", "prerequisites", "draft", "bundle"}]}]}]}`. For a lesson not in `written`: `available` false and the other fields null (prerequisites `[]`). `bundle` is `data/lessons/02-2.json` for id `02.2`. Tier values are lowercase.

- [ ] **Step 1: Write the failing tests.**

```python
def test_counts():
    s = load_syllabus(ROOT / "course/syllabus.yaml")
    lessons = [l for p in s.parts for m in p.modules for l in m.lessons]
    assert len(lessons) == 130 and len({l.id for l in lessons}) == 130
    assert Counter(l.tier for l in lessons) == {"core": 64, "depth": 45, "specialist": 21}
    assert [len(m.lessons) for p in s.parts for m in p.modules] == [6,6,8,9,7,5,7,7,5,6,6,8,5,7,6,7,10,7,8]

def test_yaml_matches_the_syllabus_document():
    doc = re.findall(r"^\| (\d\d\.\d+) \| (.+?) \| (Core|Depth|Specialist) \|", (ROOT / "docs/syllabus.md").read_text(), re.M)
    assert [(l.id, l.title, l.tier.capitalize()) for l in all_lessons()] == doc

def test_index_marks_written_lessons():
    idx = build_index(s, {"02.2": {"slug": "from-one-call-to-a-loop", "summary": "x", "minutes": 10, "prerequisites": ["01.3"], "draft": False}})
    l = find(idx, "02.2")
    assert (l["available"], l["bundle"]) == (True, "data/lessons/02-2.json")
    assert find(idx, "01.3")["available"] is False and idx["counts"]["lessons"] == 130
```

`s`, `all_lessons()` and `find(index, id)` are helpers in the test file.

- [ ] **Step 2: Run `make test-build`.** Expected: fails on import.
- [ ] **Step 3: Write `course/syllabus.yaml`** from the tables in `docs/syllabus.md`: every row, with `stage` split on " + " into a list and the parenthesised layout dropped (`graph (decision)` becomes `graph`).
- [ ] **Step 4: Implement `syllabus.py`.** `load_syllabus` raises `ValueError` naming the lesson for a duplicate id, an id whose module prefix is wrong, or a tier outside the three.
- [ ] **Step 5: Run `make test-build`.** Expected: pass.
- [ ] **Step 6: Commit.** `git commit -m "Add machine-readable syllabus and course index builder"`

### Task 7: Lesson file parser

**Files:**
- Create: `course/build/coursebuild/lesson.py`, `volatile.py`, `course/volatile/frameworks.yaml` (an empty mapping for now)
- Test: `course/build/tests/test_lesson.py`, fixtures under `course/build/tests/fixtures/lessons/` and `fixtures/volatile/`

**Interfaces:**
- Consumes: `Syllabus` from Task 6.
- Produces:

```python
class LessonError(Exception):     # str() is "<path>: <message>"
@dataclass
class Lesson:
    id: str; slug: str; title: str; summary: str; tier: str; minutes: int
    prerequisites: list[str]; build: str | None; draft: bool
    terms: list[dict]; sources: list[dict]
    sections: dict[str, str]          # section key -> rendered HTML, fenced data blocks removed
    stage_block: dict | None; code_blocks: list[dict]; check_items: list[dict]; framework_keys: list[str]
parse_lesson(path: Path, syllabus: Syllabus, frameworks: Mapping[str, dict]) -> Lesson
load_frameworks(path: Path) -> dict[str, dict]     # volatile.py
```

A lesson file is YAML front matter (`id`, `slug`, `title`, `summary`, `tier`, `minutes`, `prerequisites`, `build`, optional `draft`, `terms` as `[{term, definition}]`, `sources` as `[{title, org, date, url}]`) followed by these `##` sections in this order, with these keys:

| Heading | Key | Data block it may hold |
|---|---|---|
| The problem | `problem` | |
| Watch it run | `watch` | one fenced `stage` block (YAML) |
| Under the hood | `hood` | fenced `code` blocks, each YAML `{id, file, region}` |
| Try it | `try` | |
| In production | `production` | |
| In the frameworks | `frameworks` | one fenced `frameworks` block, YAML `{keys: [...]}` |
| Check | `check` | one fenced `check` block, a YAML list |
| Build step | `build` | |

A check item is `{id, kind: "choose", prompt, multiple: bool, options: [{text, correct, why}]}` or the same with `kind: "predict"` and `before: <step id>`. A frameworks entry in `volatile/frameworks.yaml` is `key: {vendor, name, text, as_of: YYYY-MM-DD, source: https://…}`.

Markdown is rendered with raw HTML disabled. Fenced blocks in any other language stay in the prose as code.

- [ ] **Step 1: Write fixture lessons and the failing tests.** One valid fixture (`good.md`), then one test per rule, each asserting a `LessonError` whose message contains the quoted text:

| Broken input | Message contains |
|---|---|
| `title` differs from the syllabus | `title does not match the syllabus` |
| `tier: depth` for a core lesson | `tier does not match the syllabus` |
| slug `From_One` | `slug must match` |
| slug `loop-s2` | `slug must not end in -s<number>` |
| slug `settings` | `slug is reserved` |
| `minutes: 20` | `minutes must be between 7 and 12` |
| summary of 200 characters | `summary must be at most 160 characters` |
| "In production" before "Try it" | `sections out of order` |
| "Check" missing | `missing section: Check` |
| "Build step" present when the syllabus has no build | `Build step is not allowed` |
| no sources | `at least one source` |
| a source with an `http://` url | `source url must be https` |
| two framework keys from one vendor plus one other | `at least three vendors` |
| unknown framework key | `unknown framework key` |
| a choose item with no correct option | `needs a correct option` |
| `<script>` in the prose | assert the rendered HTML contains `&lt;script&gt;` and no `<script` |

Also: `good.md` parses with eight section keys, `framework_keys` returned sorted by the entry's `name`, and a `draft: true` copy of a file with no sources, no check items and no framework keys parses without error.

- [ ] **Step 2: Run `make test-build`.** Expected: fails on import.
- [ ] **Step 3: Implement `volatile.py` and `lesson.py`.** Validate front matter with a JSON Schema held in `lesson.py`. With `draft: true`, skip only these rules: sources, check items, framework entries, and empty section bodies.
- [ ] **Step 4: Run `make test-build`.** Expected: pass.
- [ ] **Step 5: Commit.** `git commit -m "Add lesson file parser and validation"`

### Task 8: Stage compiler and the draft of lesson 02.2

**Files:**
- Create: `course/build/coursebuild/stage.py`, `course/lessons/m02/02-2-from-one-call-to-a-loop.md`
- Test: `course/build/tests/test_stage.py`, `test_lesson_02_2.py`

**Interfaces:**
- Consumes: `load_trace` format from Task 3 (re-read here with `json`, no import from `harness`), the schema file, golden traces from Task 5.
- Produces: `compile_stage(block: dict, *, root: Path, draft: bool = False) -> dict` returning the compiled stage defined in Shared Contracts, with `code` refs left as authored (Task 9 resolves them). Raises `StageError(message)`.

Authored `stage` block:

```yaml
renderers: [sequence, window]
metrics: [model_calls, tool_calls, window_tokens]
trace: harness/traces/v01_slugify.jsonl
steps:
  - {id: ask, name: You ask, role: problem, take: 2, caption: "…"}
variants:
  - id: missing-file
    label: The file is missing
    trace: harness/traces/v01_missing_file.jsonl
    steps: [...]
```

A step has `take: N` (the next N events of the trace) or an inline `events:` list (given `seq` numbers continuing from the last). `origin` is copied from the trace's `run.start`; a stage with only inline events has origin `hand-written`.

- [ ] **Step 1: Write the failing tests.**

```python
def test_take_consumes_the_trace_in_order():
    rest = [step(f"s{i}", take=n) for i, n in enumerate([1, 2, 1, 3, 1, 1, 2])]      # 11 more events, 14 in all
    st = compile_stage(block(trace="harness/traces/v01_slugify.jsonl", steps=[step("a", take=2), step("b", take=1), *rest]), root=ROOT)
    assert [e["seq"] for e in st["steps"][0]["events"]] == [1, 2] and st["steps"][1]["events"][0]["type"] == "model.request"
    assert st["origin"] == "hand-written"
```

One test per error, asserting `StageError` containing: `takes 3 events but only 2 remain`; `2 events of the trace are not used`; `unknown role 'fix'`; `duplicate step id 'a'`; `a stage has 6 to 10 steps, this one has 4` (not raised with `draft=True`); `unknown renderer 'chart3d'`; `at most two renderers`; `unknown metric 'speed'`; `event 4 is not valid: …` for an inline event missing a field; `variant 'x': …` prefixing any error inside a variant; `trace not found`.

```python
def test_lesson_02_2_draft_compiles():
    lesson = parse_lesson(ROOT / "course/lessons/m02/02-2-from-one-call-to-a-loop.md", syllabus, {})
    st = compile_stage(lesson.stage_block, root=ROOT, draft=lesson.draft)
    assert [s["id"] for s in st["steps"]] == ["ask", "send", "tool-call", "run-tool", "send-again", "second-tool", "send-third", "answer", "deliver"]
    assert [len(s["events"]) for s in st["steps"]] == [2, 1, 1, 2, 1, 3, 1, 1, 2]
    assert st["variants"][0]["id"] == "missing-file" and sum(len(s["events"]) for s in st["variants"][0]["steps"]) == 18
```

- [ ] **Step 2: Run `make test-build`.** Expected: fails on import.
- [ ] **Step 3: Implement `compile_stage`.**
- [ ] **Step 4: Write the draft lesson file.** Front matter: `id: "02.2"`, `slug: from-one-call-to-a-loop`, the syllabus title, `tier: core`, `minutes: 10`, `prerequisites: ["01.3"]`, `build: v1`, `draft: true`. All eight headings. The `stage` block is real and final in structure: the nine steps above with roles `problem, technique, technique, technique, insight, technique, trade-off, solution, insight`, one-sentence working captions, and the `missing-file` variant with 6 to 10 steps of its own, one of which has id `run-tool`. Every other section body is the single line `Draft. Written in Task 19.` No code, check or frameworks blocks yet.
- [ ] **Step 5: Run `make test-build`.** Expected: pass.
- [ ] **Step 6: Commit.** `git commit -m "Add stage compiler and the draft of lesson 02.2"`

### Task 9: Code regions and highlighting

**Files:**
- Create: `course/build/coursebuild/regions.py`
- Modify: `course/build/coursebuild/stage.py` (resolve `code` refs), `course/lessons/m02/02-2-from-one-call-to-a-loop.md` (add the code block and refs)
- Test: `course/build/tests/test_regions.py`

**Interfaces:**
- Consumes: region markers from Tasks 4 and 5.
- Produces:

```python
class RegionError(Exception)
extract_region(path: Path, name: str) -> list[str]         # dedented, markers removed
highlight_lines(lines: list[str], language: str) -> list[str]   # one HTML string per line, Pygments classes
resolve_lines(lines: list[str], ref) -> list[list[int]]    # 1-based inclusive ranges
build_code_block(block: dict, *, root: Path) -> dict       # {id, file, region, language, lines: [html]}
resolve_stage_code(stage: dict, code: Mapping[str, list[str]]) -> dict   # stage with numeric code refs
```

A ref is `{match: "text"}` (the one line containing it), `{from: "text", to: "text"}` (inclusive), or a list of those. In a step: `code: {loop: {from: "while", to: "provider.complete("}}`.

- [ ] **Step 1: Write the failing tests.**

```python
def test_extract_dedents_and_drops_markers(tmp_path):
    f = tmp_path / "a.py"; f.write_text("def f():\n    # region: body\n    x = 1\n    return x\n    # endregion\n")
    assert extract_region(f, "body") == ["x = 1", "return x"]

def test_resolve():
    lines = ["a = 1", "while True:", "    r = call()", "    break"]
    assert resolve_lines(lines, {"match": "call()"}) == [[3, 3]]
    assert resolve_lines(lines, {"from": "while", "to": "break"}) == [[2, 4]]
    assert resolve_lines(lines, [{"match": "a = 1"}, {"match": "break"}]) == [[1, 1], [4, 4]]

def test_real_regions_exist():
    assert any("provider.complete(" in l for l in extract_region(ROOT / "harness/stages/v01_loop/agent.py", "run-loop"))
    assert extract_region(ROOT / "harness/stages/v01_loop/agent.py", "execute-tool")
```

One test per error, `RegionError` containing: `region 'x' not found in`; `region 'body' appears 2 times`; `region 'body' is never closed`; `'call()' matches 2 lines` ; `'nope' matches no line`; `'to' comes before 'from'`. One test that `highlight_lines(["x = 1"], "python")` returns one string containing a `<span class=` and no `style=`. One test that a step referring to an unknown code block id fails with `unknown code block 'zzz'`.

- [ ] **Step 2: Run `make test-build`.** Expected: fails on import.
- [ ] **Step 3: Implement `regions.py`** and call `resolve_stage_code` from the lesson build path. Language comes from the file extension (`.py` is `python`).
- [ ] **Step 4: Add to the draft lesson** a `code` block `{id: loop, file: harness/stages/v01_loop/agent.py, region: run-loop}` and one `{id: tool, file: harness/stages/v01_loop/agent.py, region: execute-tool}` under "Under the hood", and a `code` ref on each of the nine steps pointing at the lines that step exercises.
- [ ] **Step 5: Run `make test-build`.** Expected: pass, including `test_lesson_02_2_draft_compiles`.
- [ ] **Step 6: Commit.** `git commit -m "Add code region extraction, highlighting and line references"`

### Task 10: JavaScript bundler, site assembly and the build command

**Files:**
- Create: `course/build/coursebuild/bundle.py`, `site.py`, `budgets.py`, `__main__.py`, `course/src/main.js`, `course/src/core/dom.js`, `course/src/styles/tokens.css` (a stub with only `--bg` and `--ink`)
- Modify: `Makefile`
- Test: `course/build/tests/test_bundle.py`, `test_site.py`

**Interfaces:**
- Consumes: Tasks 6 to 9.
- Produces:

```python
lint_modules(src: Path) -> list[str]            # problems, empty when clean
bundle_js(src: Path, entry: str = "main.js") -> str
check_budgets(out: Path) -> list[str]           # problems, empty when within budget
class BuildError(Exception)                     # str() is every problem, one "path: message" per line
build_site(root: Path, out: Path, *, strict: bool = False) -> dict   # {"files": {relpath: bytes}, "lessons": [ids]}
```

Also modify `Makefile` in this task so that `test-js` depends on `build`: from here on the JavaScript tests read real bundles from `course/dist/`.

Command: `python -m coursebuild build --root PATH [--out PATH] [--strict]`. It prints one `path: message` line per problem and exits 1, or prints a size table and exits 0. `--strict` also fails on any lesson with `draft: true`.

Output: `index.html`, `app.js`, `styles.css`, `data/index.json`, `data/lessons/<id with dash>.json`.

Lesson bundle: `{id, slug, title, summary, tier, minutes, prerequisites, build, draft, terms, sources, sections: {key: html}, stage, code: {id: {file, region, language, lines}}, checks: [...], frameworks: [{vendor, name, text, as_of, source}]}`.

Module rules that `lint_modules` enforces on `course/src/**/*.js` (files ending `.test.js` are skipped everywhere): imports are `import { a, b } from './relative.js';` only, on one line or several; exports are `export function`, `export const` or `export class` only; no default exports, no `import *`, no `export { }`, no bare specifiers, no dynamic `import()`.

Bundling algorithm: resolve each import relative to its file; order modules so each comes after what it imports (a cycle is an error naming the files); emit one classic script:

```js
(function () { 'use strict'; const __m = {};
__m['core/dom.js'] = (function () { /* body, import lines replaced by: const { a, b } = __m['x.js']; and the word export removed */ return { h, svg }; })();
/* …one per module… */
})();
```

`index.html` has the title "Agent harness course", the `claude:search` meta tag, the Google Fonts link, `<link rel="stylesheet" href="styles.css">`, `<div id="app"></div>` and `<script src="app.js" defer></script>`. `styles.css` is the files in `course/src/styles/` joined in this order: `tokens.css`, then the rest alphabetically.

`main.js` for now: fetch `data/index.json` and render the course title and "130 lessons" into `#app`; on failure render "The course data did not load." `dom.js` exports `h(tag, attrs, ...children)`, `svg(tag, attrs, ...children)` and `clear(el)`.

- [ ] **Step 1: Write the failing tests.**

```python
def test_bundle_runs_under_node(tmp_path):
    write(tmp_path / "a.js", "export function two() { return 2; }\n")
    write(tmp_path / "sub/b.js", "import { two } from '../a.js';\nconst hidden = 1;\nexport const four = two() * 2;\n")
    write(tmp_path / "main.js", "import { four } from './sub/b.js';\nconst hidden = 9;\nconsole.log(four + hidden);\n")
    write(tmp_path / "a.test.js", "throw new Error('tests must not be bundled');\n")
    out = tmp_path / "app.js"; out.write_text(bundle_js(tmp_path))
    assert subprocess.run(["node", str(out)], capture_output=True, text=True).stdout.strip() == "13"
```

Lint tests, each expecting one problem containing: `default export`; `import *`; `bare import 'lodash'`; `dynamic import`; `export { }`. A cycle test expecting `ValueError` containing `import cycle`. A budget test: a 61,000-byte file at `data/lessons/x.json` gives a problem containing `over budget`.

```python
def test_build_site(tmp_path):
    report = build_site(ROOT, tmp_path)
    index = json.loads((tmp_path / "data/index.json").read_text())
    assert index["counts"]["lessons"] == 130
    bundle = json.loads((tmp_path / "data/lessons/02-2.json").read_text())
    assert bundle["draft"] is True and len(bundle["stage"]["steps"]) == 9 and bundle["code"]["loop"]["lines"]
    html = (tmp_path / "index.html").read_text()
    assert '<meta name="claude:search"' in html and 'src="app.js"' in html
    assert subprocess.run(["node", "--check", str(tmp_path / "app.js")]).returncode == 0

def test_strict_refuses_drafts(tmp_path):
    with pytest.raises(BuildError, match="02.2 is a draft"): build_site(ROOT, tmp_path, strict=True)
```

- [ ] **Step 2: Run `make test-build`.** Expected: fails on import.
- [ ] **Step 3: Implement `bundle.py`, `budgets.py`, `site.py`, `__main__.py`, `main.js`, `dom.js`.**
- [ ] **Step 4: Run `make test-build`, then `make build`.** Expected: tests pass; the build prints a size table and exits 0.
- [ ] **Step 5: Check in a browser.** `make serve`, open `http://localhost:8765/`. Expected: the course title and "130 lessons", and no console errors. Stop the server.
- [ ] **Step 6: Commit.** `git commit -m "Add JavaScript bundler, site assembly and the build command"`

### Task 11: The Run compiler

**Files:**
- Create: `course/src/core/run.js`
- Test: `course/src/core/run.test.js`

**Interfaces:**
- Consumes: the compiled stage format; `course/dist/data/lessons/02-2.json` from `make build`.
- Produces:

```js
export function compileRun(stage, variantId = null)   // -> Run, deeply frozen
export function eventKind(event)       // 'user'|'model'|'tool-call'|'tool-result'|'system'|'error'|'transport'
export function eventActors(event)     // {from, to} with ids 'user'|'harness'|'model'|'tool', or null
export function defaultLabel(event)    // string
export const BUILTIN_METRICS           // {model_calls: {label: 'Model calls', format: 'int'}, tool_calls: {label: 'Tool calls', …},
                                       //  window_tokens: {label: 'Tokens in window', …}, window_fill: {label: 'Window used', format: 'pct'}}
```

`changed` lines, in this order: `+ <label> (<N> tokens)` for each block added; `− <label>` for each removed; `~ <metric label> <old> → <new>` for each metric that changed. A step's authored `changed` replaces the computed list. For step 1 the previous state is empty.

- [ ] **Step 1: Write the failing tests** with small stages written inline in the test file.

```js
test('window follows the events', () => {
  const run = compileRun(stage([
    [ev('run.start', {system_tokens: 100, tools_tokens: 50, capacity: 1000, origin: 'hand-written'}), ev('user.message', {text: 'hi', tokens: 2})],
    [ev('model.request', {tokens_in: 152, cached_tokens: 150, messages: [], tools: []})],
    [ev('model.response', {stop: 'tool_call', text: '', tool_calls: [{id: 'c1', name: 'read_file', args: {}}], tokens_out: 8})],
    [ev('tool.call', {id: 'c1', name: 'read_file', args: {}}), ev('tool.result', {id: 'c1', ok: false, output: 'no such file', tokens: 3})],
  ]));
  assert.deepEqual(run.steps[0].window.blocks.map(b => [b.id, b.kind, b.tokens]), [['system', 'system', 100], ['tools', 'system', 50], ['e2', 'user', 2]]);
  assert.deepEqual(run.steps[1].window.blocks.map(b => b.cached), [true, true, false]);
  assert.equal(run.steps[3].window.total, 163);
  assert.deepEqual(run.steps[3].window.blocks.at(-1), {id: 'e6', kind: 'error', label: 'Tool error', tokens: 3, cached: false, summary: false});
  assert.deepEqual(run.steps[3].metrics, {model_calls: 1, tool_calls: 1, window_tokens: 163});
  assert.deepEqual(run.steps[3].changedMetrics, ['tool_calls', 'window_tokens']);
  assert.deepEqual(run.steps[3].changed, ['+ Tool error (3 tokens)', '~ Tool calls 0 → 1', '~ Tokens in window 160 → 163']);
  assert.equal(run.capacity, 1000);
});
```

Further tests, one each:
- sequence: after step 3, `messages` has three entries with `step` values `[1, 2, 3]`, `from`/`to` per the event meaning table, kinds `['user', 'transport', 'tool-call']`, labels `['message', 'window · 152 tokens', 'tool call: read_file']`; `run.start` adds no message.
- `labels: {"3": "window"}` on a step overrides that event's label.
- ledger: every event except `run.start` and `run.end` gives one row; `n` counts from 1; `tokens` is `tokens`, `tokens_in` or `tokens_out`, whichever the event has, else null.
- `context.compact` with `replaced: ['e2', 'e4']` removes those blocks and inserts `{kind: 'system', label: 'Summary', summary: true}` at the first one's position; the `changed` list has two `−` lines and one `+` line.
- a custom metric `{id: 'cost', label: 'Cost', format: 'usd'}` takes `values.cost` when a step gives it and carries forward otherwise.
- `compileRun(stage, 'missing-file')` uses the variant's steps; an unknown variant id throws `Error` containing `unknown variant`.
- the result is frozen: assigning to `run.steps[0].window.blocks[0].tokens` throws in strict mode.
- real bundle: read `course/dist/data/lessons/02-2.json`; `compileRun` gives 9 steps. The course's window agrees with the harness's own accounting: for every `model.request` event, the tokens of the final snapshot's blocks that existed before it (ids `system`, `tools`, and `e<n>` with n below the event's `seq`) sum to its `tokens_in`. The same holds for the `missing-file` variant.

- [ ] **Step 2: Run `make build && make test-js`.** Expected: fails, module not found.
- [ ] **Step 3: Implement `run.js`** as one fold over the steps, producing a new state object per step.
- [ ] **Step 4: Run `make test-js`.** Expected: pass.
- [ ] **Step 5: Commit.** `git commit -m "Add the Run compiler: stage events to step snapshots"`

### Task 12: Player, router, store and number formatting

**Files:**
- Create: `course/src/core/player.js`, `router.js`, `store.js`, `format.js`
- Test: `course/src/core/player.test.js`, `router.test.js`, `store.test.js`, `format.test.js`

**Interfaces:**
- Produces:

```js
// player.js
export const SPEEDS                       // [0.5, 1, 1.5, 2]
export function autoDelayMs(snap, speed)  // clamp(1400 + 40*caption.length + 600*events.length, 2000, 12000) / speed
export function createPlayer({ steps, onChange, setTimer = setTimeout, clearTimer = clearTimeout })
// -> { state(): {index, playing, speed}, next(), back(), goto(i), play(), pause(), toggle(), replay(), setSpeed(s), destroy() }
// onChange(state, reason) with reason 'next'|'back'|'goto'|'replay'|'auto'|'play'|'pause'|'speed'
// router.js
export function parseHash(hash, slugs)    // {view:'home'} | {view:'lesson', slug, step: number|null}
export function formatHash(route)         // 'home' | '<slug>' | '<slug>-s<n>'   (no leading #)
// store.js
export const STORE_KEY                    // 'ahc-v1'
export function createStore(storage)      // storage may be null
// -> { state(), markCheck(lessonId, itemId), checksDone(lessonId): string[], markPassed(lessonId, iso), isPassed(lessonId),
//      setLast(slug, step), last(), setPref(key, value), pref(key, fallback) }
// format.js
export function fmtInt(n)  export function fmtPct(x)  export function fmtUsd(x)  export function fmtMetric(value, format)
```

Stored shape: `{v: 1, passed: {id: iso}, checks: {id: {itemId: true}}, last: {slug, step} | null, prefs: {}}`.

Player rules: `index` is 0-based and stays within `0 … steps.length − 1`; `next` at the end and `back` at the start change nothing and do not call `onChange`; `play` at the last step restarts from index 0; while playing, each step schedules the next with `autoDelayMs`; reaching the last step stops playing; any of `next`, `back`, `goto`, `replay` stops playing; `goto` with a non-integer or out-of-range value clamps.

- [ ] **Step 1: Write the failing tests.**

```js
test('parseHash', () => {
  const slugs = ['from-one-call-to-a-loop'];
  assert.deepEqual(parseHash('#from-one-call-to-a-loop-s4', slugs), {view: 'lesson', slug: 'from-one-call-to-a-loop', step: 4});
  assert.deepEqual(parseHash('#from-one-call-to-a-loop', slugs), {view: 'lesson', slug: 'from-one-call-to-a-loop', step: null});
  assert.deepEqual(parseHash('#from-one-call-to-a-loop-s0', slugs), {view: 'lesson', slug: 'from-one-call-to-a-loop', step: null});
  assert.deepEqual(parseHash('#from-one-call-to-a-loop-s99', slugs).step, 99);      // the stage clamps it, Task 14
  for (const h of ['', '#', '#home', '#nope', '#nope-s3', '#settings', '#/x?y=1', '#FROM-ONE-CALL-TO-A-LOOP'])
    assert.deepEqual(parseHash(h, slugs), {view: 'home'}, h);
  assert.equal(formatHash({view: 'lesson', slug: 'from-one-call-to-a-loop', step: 4}), 'from-one-call-to-a-loop-s4');
});
test('store survives bad storage', () => {
  const throwing = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  for (const storage of [null, throwing, fake({'ahc-v1': '{not json'}), fake({'ahc-v1': '{"v":0,"passed":{"x":1}}'}), fake({'ahc-v1': '[]'})]) {
    const s = createStore(storage);
    assert.deepEqual(s.state().passed, {});
    s.markPassed('02.2', '2026-12-13T00:00:00Z');
    assert.equal(s.isPassed('02.2'), true);
  }
});
test('store round-trips', () => {
  const f = fake({}); createStore(f).markCheck('02.2', 'who-runs');
  assert.deepEqual(createStore(f).checksDone('02.2'), ['who-runs']);
});
test('format', () => {
  assert.deepEqual([fmtInt(1900), fmtInt(0), fmtPct(0.314), fmtUsd(0.0123), fmtUsd(12)], ['1,900', '0', '31%', '$0.012', '$12.00']);
});
```

Player tests with a fake timer that records `(fn, ms)`: the rules above, one assertion each; `autoDelayMs({caption: 'x'.repeat(50), events: [1, 2]}, 2)` is `2300`; a very long caption clamps to `12000` at speed 1.

- [ ] **Step 2: Run `make test-js`.** Expected: fails, modules not found.
- [ ] **Step 3: Implement the four modules.** `fmtUsd` shows three decimals under one dollar and two otherwise.
- [ ] **Step 4: Run `make test-js`.** Expected: pass.
- [ ] **Step 5: Commit.** `git commit -m "Add player, router, store and number formatting"`

### Task 13: Visual system, shell and home view

**Files:**
- Create: `course/src/styles/tokens.css` (replace the stub), `shell.css`, `course/src/shell/shell.js`, `model.js`
- Modify: `course/src/main.js`
- Test: `course/src/styles/tokens.test.js`, `course/src/shell/model.test.js`

**Interfaces:**
- Consumes: Tasks 10 and 12.
- Produces:

```js
// shell/model.js
export function homeModel(index, store, tier)   // tier: 'all'|'core'|'depth'|'specialist'
// -> { parts: [{n, title, modules: [{id, title, lessons: [{…index fields, passed, shown}]}]}],
//      progress: {corePassed, coreTotal, passed, total}, resume: {slug, step, title} | null }
export function lessonBySlug(index, slug)       // index lesson entry or null
// shell/shell.js
export function createShell(root, { index, store, onNavigate })
// -> { showHome(), showLesson(entry, renderInto), showError(message, onRetry), refreshProgress() }
```

Token names that later tasks use: `--bg --surface --soft --rule --ink --muted --accent`; colour roles `--k-user --k-model --k-toolcall --k-toolresult --k-system --k-error`; `--tier-core --tier-depth --tier-specialist`; `--role-problem --role-technique --role-solution --role-tradeoff --role-insight`; `--font-display --font-text --font-mono`.

The look is the implementer's to design within spec section 8.7: flat, precise, instrument-panel drawing, its own identity, one display face, one text face, one monospace face. Follow the artifact `design` guide, including its list of generic looks to avoid.

`main.js`: load the index; on `hashchange` and at start, `parseHash`; home view, or fetch the lesson's bundle and show it (for now: title, summary and the section HTML in order); an unavailable lesson's slug is not in the slug list, so it routes home; set `window.__ahc = {store}`. A bundle that fails to load calls `showError("This lesson did not load.", retry)`.

- [ ] **Step 1: Write the failing tests.**

```js
test('every token is defined in light, dark media and dark attribute blocks', () => {
  const t = parseTokens(readFileSync('course/src/styles/tokens.css', 'utf8'));   // helper in the test file
  for (const name of REQUIRED) { assert.ok(t.light[name], name); assert.equal(t.darkMedia[name], t.darkAttr[name], name); }
});
test('contrast', () => {
  for (const theme of ['light', 'darkAttr']) {
    assert.ok(ratio(t[theme]['--ink'], t[theme]['--bg']) >= 7);
    assert.ok(ratio(t[theme]['--muted'], t[theme]['--bg']) >= 4.5);
    for (const k of ['--k-user', '--k-model', '--k-toolcall', '--k-toolresult', '--k-system', '--k-error'])
      assert.ok(ratio(t[theme][k], t[theme]['--surface']) >= 3, `${theme} ${k}`);
  }
});
test('the six role colours are distinct', () => { /* no two --k-* values equal in either theme */ });
test('homeModel', () => {
  const m = homeModel(INDEX, storeWith({passed: {'02.2': 'x'}, last: {slug: 'from-one-call-to-a-loop', step: 4}}), 'core');
  assert.deepEqual(m.progress, {corePassed: 1, coreTotal: 64, passed: 1, total: 130});
  assert.equal(m.resume.slug, 'from-one-call-to-a-loop');
  assert.equal(m.parts[0].modules[0].lessons.filter(l => l.shown).length, 4);     // module 01 has four core lessons
  assert.equal(homeModel(INDEX, storeWith({}), 'all').resume, null);
});
```

`INDEX` is read from `course/dist/data/index.json`. Colours in `tokens.css` are written as six-digit hex so the test can compute contrast.

- [ ] **Step 2: Run `make build && make test-js`.** Expected: fails.
- [ ] **Step 3: Design and write `tokens.css` and `shell.css`; implement `model.js`, `shell.js` and `main.js`.** The shell has a header (course title, Core-path progress), a sidebar (parts, modules, lessons; a tier mark with a text label; a done mark; unwritten lessons shown but not links, labelled "Not written yet"), and a home view (the course map by part and module, a tier filter of four buttons whose choice is saved as pref `tier`, overall progress, and a "Continue" button when there is a last position). The sidebar becomes a drawer below 900px.
- [ ] **Step 4: Run `make test-js`.** Expected: pass.
- [ ] **Step 5: Check in a browser** at `http://localhost:8765/` after `make build && make serve`, in light and dark, at 1280px and 400px wide. Expected, each confirmed by a DOM query: `#app[data-view="home"]`; 130 lesson entries; the Core filter leaves 64 shown; `#from-one-call-to-a-loop` gives `data-view="lesson"`; `#nope`, `#from-one-call-to-a-loop-s99` and `#tokens-and-the-context-window` do not leave a blank page (home, the lesson, home); `document.documentElement.scrollWidth <= innerWidth` at 400px; no console errors. Then rename `course/dist/data/lessons/02-2.json` aside, reload the lesson, and confirm the message, the Retry button and a working sidebar; restore the file. Take at most two screenshots.
- [ ] **Step 6: Commit.** `git commit -m "Add visual system, shell and home view"`

### Task 14: Stage controller, sequence renderer and the step panels

**Files:**
- Create: `course/src/lesson/stage.js`, `course/src/renderers/sequence.layout.js`, `sequence.js`, `course/src/panels/caption.js`, `metrics.js`, `changed.js`, `course/src/styles/stage.css`
- Modify: `course/src/main.js` (mount the stage in the "Watch it run" section, set `window.__ahc.stage`)
- Test: `course/src/renderers/sequence.layout.test.js`, `course/src/lesson/stage.test.js`

**Interfaces:**
- Consumes: `Run` from Task 11, `createPlayer` from Task 12.
- Produces:

```js
// renderers/sequence.layout.js
export const ACTORS       // [{id:'user',label:'You'},{id:'harness',label:'Harness'},{id:'model',label:'Model'},{id:'tool',label:'Tool'}]
export function layoutSequence(run, { width = 560, top = 44, rowGap = 34, inset = 6 } = {})
// -> { width, height, lanes: [{id, label, x}], rows: [{eventId, step, y, x1, x2, dir, kind, label}] }
export function rowStates(layout, stepNumber)      // Map eventId -> 'past'|'now'|'future'
// every renderer
export function createSequence(el, run)            // -> { apply(prev, snap, {animate, speed, reduced}), destroy() }
// lesson/stage.js
export const RENDERERS                             // { sequence: createSequence }   (Task 15 adds window)
export function stepFromKey(key, count)            // '1'..'9' -> index or null
export function createStage(el, { run, store, slug, initialStep = 1, controls = true, onStep })
// -> { goto(stepNumber, {animate = false} = {}), step(), setRun(run), player, destroy() }
```

Layout rules: only lanes that some event uses are drawn, in `ACTORS` order, spread evenly across `width`; each arrow event gets one row in trace order across the whole run, `y = top + rowGap * (rowIndex + 1)`; `x1` and `x2` are the lane positions pulled in by `inset`; `dir` is `1` left to right, `-1` otherwise.

Stage rules:
- Layout: the renderers side by side (stacked below 820px), then the caption panel with the controls, the metrics strip and the what-changed list.
- Controls: Back, Next, Play/Pause, a speed select with `SPEEDS`, Replay step, and one named dot per step; the current dot has `aria-current="step"`.
- Keys, when focus is not in a form field: `ArrowLeft`, `ArrowRight`, `Space` (play or pause), `r` (replay), `1`–`9`.
- `main.js` treats a hash change to the lesson already on screen as a step change only: it calls `stage.goto(step)` when the step differs and never rebuilds the page. A step number past the end is clamped to the last step.
- On each step change: `renderer.apply(prev, snap, {animate})` where `animate` is true only for a move forward by exactly one step, or a replay, and never when reduced motion is on; update panels; set `data-step`; call `store.setLast(slug, n)`; set `location.hash` to `formatHash({view:'lesson', slug, step: n})`; call `onStep(n)`.
- The caption panel is an `aria-live="polite"` region showing the step name, its role as a labelled tag, and the caption. Metric chips that are in `changedMetrics` get `data-changed`.
- A stage with `origin` `hand-written` shows this line under the stage: "Example run. The model's replies were written by hand. The harness steps are real output from the companion code. Token counts are estimates at four characters per token."

- [ ] **Step 1: Write the failing tests.**

```js
test('layout', () => {
  const L = layoutSequence(RUN_02_2);                       // compiled from course/dist/data/lessons/02-2.json
  assert.deepEqual(L.lanes.map(l => l.id), ['user', 'harness', 'model', 'tool']);
  assert.equal(L.rows.length, 12);                           // 14 events minus run.start and run.end
  assert.deepEqual(L.rows.slice(0, 3).map(r => r.dir), [1, 1, -1]);
  assert.ok(L.rows.every((r, i) => i === 0 || r.y > L.rows[i - 1].y));
  assert.ok(L.height >= L.rows.at(-1).y);
});
test('lanes with no traffic are left out', () => {
  assert.deepEqual(layoutSequence(RUN_NO_TOOLS).lanes.map(l => l.id), ['user', 'harness', 'model']);
});
test('rowStates', () => {
  const s = rowStates(layoutSequence(RUN_02_2), 4);          // step 4 holds tool.call and tool.result
  assert.deepEqual([...s.values()].filter(v => v === 'now').length, 2);
  assert.equal([...s.values()].filter(v => v === 'past').length, 3);
});
test('stepFromKey', () => { assert.deepEqual(['1', '9', '0', 'a'].map(k => stepFromKey(k, 9)), [0, 8, null, null]); assert.equal(stepFromKey('9', 5), null); });
```

- [ ] **Step 2: Run `make build && make test-js`.** Expected: fails.
- [ ] **Step 3: Implement the layout, `rowStates` and `stepFromKey`.** Run the tests. Expected: pass.
- [ ] **Step 4: Implement `sequence.js`.** Draw every row once at mount. `apply` sets each row's `data-state` from `rowStates` first. Then, when `animate` is true, it moves one dot along each `now` row in turn (650 ms divided by `speed`, ease-out) with the Web Animations API, and cancels those animations at the start of the next `apply`. Each arrow carries its kind as a class and as a small text or shape mark, so that kind does not depend on colour.
- [ ] **Step 5: Implement the three panels and `stage.js`; mount it from `main.js`.**
- [ ] **Step 6: Check in a browser** at `#from-one-call-to-a-loop`. Expected by DOM query: `[data-stage][data-step="1"]`; 12 `[data-seq-row]`; after pressing `ArrowRight` three times, `data-step="4"`, two rows `now`, three `past`, seven `future`, and the hash ends `-s4`; reloading that URL opens at step 4; Play advances by itself and stops at step 9; the metrics strip shows three chips; with reduced motion emulated, stepping changes state with no moving dot.
- [ ] **Step 7: Check rapid input.** In the console run `for (let i = 0; i < 40; i++) __ahc.stage.goto(1 + (i * 7) % 9, {animate: true}); __ahc.stage.goto(6, {animate: true});` and then, without waiting, read the DOM. Expected: `data-step="6"`, and the set of `[data-state="now"]` rows equals `rowStates(layout, 6)`. Repeat by holding `ArrowRight`.
- [ ] **Step 8: Commit.** `git commit -m "Add stage controller, sequence renderer and step panels"`

### Task 15: Window renderer

**Files:**
- Create: `course/src/renderers/window.layout.js`, `window.js`
- Modify: `course/src/lesson/stage.js` (register `window`), `course/src/styles/stage.css`
- Test: `course/src/renderers/window.layout.test.js`

**Interfaces:**
- Consumes: `StepSnap.window`.
- Produces:

```js
export function gaugeLevel(fill)                 // 'ok' below 0.6, 'warn' below 0.85, else 'hot'
export function windowScale(run)                 // { scaleTokens: largest window.total in the run, maxBlocks: most blocks in any step }
export function layoutWindow(win, { height = 360, minBlock = 18, gap = 2, scaleTokens, maxBlocks })
// -> { blocks: [{id, y, h, kind, label, tokens, cached, summary}], fill, gauge, used }
export function createWindow(el, run)            // renderer interface from Task 14
```

Height rule: `spare = height − maxBlocks * (minBlock + gap)`; each block's `h = minBlock + spare * tokens / scaleTokens`; blocks stack from the top with `gap` between. `fill = total / capacity`. `used` is the string "N of CAPACITY tokens" with separators.

- [ ] **Step 1: Write the failing tests.**

```js
test('gauge thresholds', () => assert.deepEqual([0, 0.59, 0.6, 0.84, 0.85, 1.2].map(gaugeLevel), ['ok', 'ok', 'warn', 'warn', 'hot', 'hot']));
test('blocks fit and keep a minimum', () => {
  const scale = windowScale(RUN_02_2);
  for (const snap of RUN_02_2.steps) {
    const L = layoutWindow(snap.window, {...scale});
    assert.ok(L.blocks.every(b => b.h >= 18));
    const last = L.blocks.at(-1); assert.ok(last.y + last.h <= 360 + 1e-6);
    assert.ok(L.blocks.every((b, i) => i === 0 || b.y >= L.blocks[i - 1].y + L.blocks[i - 1].h));
  }
});
test('bigger blocks are taller', () => { /* two blocks, 100 and 1,000 tokens: second h > first h */ });
test('used text', () => assert.equal(layoutWindow({capacity: 200000, total: 1234, blocks: []}, {scaleTokens: 1, maxBlocks: 1}).used, '1,234 of 200,000 tokens'));
```

- [ ] **Step 2: Run `make test-js`.** Expected: fails.
- [ ] **Step 3: Implement the layout.** Run the tests. Expected: pass.
- [ ] **Step 4: Implement `window.js`.** It draws a labelled column of blocks keyed by id, each showing its label and token count and coloured by role with a text mark; a fill gauge with `data-win-gauge` and the `used` text; a `cached` block carries a "cached" label; a note under the column: "Block heights have a minimum. The numbers are exact." `apply` sets the final positions first, then animates blocks that are new (fade and slide in), removed, or moved, cancelling at the next call.
- [ ] **Step 5: Check in a browser.** Expected: at step 1 three blocks (`system`, `tools`, `e2`); at step 9 eight blocks (those three, three model replies and two tool results); `[data-win-gauge="ok"]`; the tokens chip equals the sum of the block numbers shown; the rapid-input check from Task 14 Step 7 leaves exactly the blocks of step 6.
- [ ] **Step 6: Commit.** `git commit -m "Add the context window renderer"`

### Task 16: Ledger and inspector

**Files:**
- Create: `course/src/panels/ledger.js`, `inspector.js`, `json-lines.js`, `field-notes.js`
- Modify: `course/src/lesson/stage.js`, `course/src/styles/stage.css`
- Test: `course/src/panels/json-lines.test.js`, `ledger.test.js`

**Interfaces:**
- Consumes: `StepSnap.ledger`, event objects.
- Produces:

```js
// json-lines.js
export function jsonLines(value, notes = {})   // -> [{depth, text, path, note}]  ; path like 'tool_calls[0].name'
// field-notes.js
export const FIELD_NOTES                        // { 'model.request': { messages: '…', tokens_in: '…' }, … } one plain sentence per field
// ledger.js
export function ledgerView(snap)                // -> [{...row, state: 'past'|'now'}] rows up to this step only
export function createLedger(el, { onSelect }) // -> { update(snap), select(eventId) }
// inspector.js
export function createInspector(el)            // -> { show(event), hide() }
```

`jsonLines` pretty-prints with two-space depth: an object or array opens and closes on its own lines, keys keep insertion order, strings longer than 160 characters are cut with `…` and the full length in the note. `FIELD_NOTES` has an entry for every field of the eight event types this plan emits.

The ledger is a table with columns No., From, To, Kind, What, Tokens. Rows of the current step are marked. A row is a button; choosing it opens the inspector on that event, showing the event type, the event as JSON with the note beside each field, and a "Neutral format" tab label. The tab row is built so the second plan can add provider tabs.

- [ ] **Step 1: Write the failing tests.**

```js
test('jsonLines', () => {
  const lines = jsonLines({stop: 'tool_call', tool_calls: [{name: 'read_file'}]}, {stop: 'Why the model stopped.', 'tool_calls[0].name': 'Which tool.'});
  assert.deepEqual(lines.map(l => [l.depth, l.text, l.path, l.note]), [
    [0, '{', '', null], [1, '"stop": "tool_call",', 'stop', 'Why the model stopped.'],
    [1, '"tool_calls": [', 'tool_calls', null], [2, '{', 'tool_calls[0]', null],
    [3, '"name": "read_file"', 'tool_calls[0].name', 'Which tool.'], [2, '}', 'tool_calls[0]', null], [1, ']', 'tool_calls', null], [0, '}', '', null]]);
});
test('long strings are cut', () => { /* a 500-char string: text ends with …" and note contains '500 characters' */ });
test('ledgerView', () => {
  const v = ledgerView(RUN_02_2.steps[3]);
  assert.equal(v.length, 5); assert.deepEqual(v.map(r => r.state), ['past', 'past', 'past', 'now', 'now']);
});
test('every emitted field has a note', () => { /* for each event in both 02.2 runs, every key except seq and type is in FIELD_NOTES[type] */ });
```

- [ ] **Step 2: Run `make test-js`.** Expected: fails.
- [ ] **Step 3: Implement the four modules and add both panels to the stage** below the step panels.
- [ ] **Step 4: Run `make test-js`.** Expected: pass.
- [ ] **Step 5: Check in a browser.** Expected: at step 4, five `[data-ledger-row]`; activating row `e3` with the keyboard opens the inspector showing `"tokens_in"` with its note; `Escape` closes it and returns focus to the row; nothing overflows at 400px.
- [ ] **Step 6: Commit.** `git commit -m "Add the ledger and the message inspector"`

### Task 17: Lesson page, code view and the what-if switch

**Files:**
- Create: `course/src/lesson/lesson.js`, `model.js`, `code-view.js`, `whatif.js`, `course/src/styles/lesson.css`, `code.css`
- Modify: `course/src/main.js` (delegate lesson rendering to `lesson.js`)
- Test: `course/src/lesson/model.test.js`

**Interfaces:**
- Consumes: lesson bundle, `createStage`, `compileRun`, shell.
- Produces:

```js
// lesson/model.js
export function prereqStatus(bundle, index, store)   // -> [{id, title, available, passed, slug}]
export function pager(bundle, index)                 // -> {prev, next, nextCore}: index lesson entries (available ones only) or null
export function hotLines(snap, blockId)              // -> Set of 1-based line numbers from snap.code
// lesson/code-view.js
export function createCodeView(el, block)            // -> { highlight(lineSet) }
// lesson/whatif.js
export function createWhatIf(el, { variants, onChoose })   // onChoose(variantId | null)
// lesson/lesson.js
export function renderLesson(el, { bundle, index, store, initialStep, onProgress })   // -> { destroy() }
```

Page order: breadcrumb (part, module, "lesson n of m"), title, summary, a line with tier, minutes and step count, prerequisites with their status, then the eight sections with their headings, then sources, then the pager.

- "Under the hood" shows each code block with its file path and region name above it. On every step the lines in `hotLines` get `data-hot` and the first one scrolls into view inside the block, not the page.
- "Try it" shows the what-if switch when the stage has variants: a labelled group of buttons, "As written" plus one per variant. Choosing one calls `stage.setRun(compileRun(stage, id))`, which goes to step 1 and rebuilds the step dots.
- "In the frameworks" lists each entry as name, vendor, text, and "As of <date>" with a link to its source.
- A prerequisite that is not written shows "Not written yet"; one that is written but not passed shows "Not done yet" with a link. Neither blocks the lesson.
- A draft bundle shows a "Draft" tag beside the title.

- [ ] **Step 1: Write the failing tests.**

```js
test('prereqStatus', () => assert.deepEqual(prereqStatus(BUNDLE_02_2, INDEX, storeWith({})), [{id: '01.3', title: 'Tool calls on the wire', available: false, passed: false, slug: null}]));
test('pager skips lessons that are not written', () => assert.deepEqual(pager(BUNDLE_02_2, INDEX), {prev: null, next: null, nextCore: null}));
test('hotLines', () => assert.deepEqual([...hotLines({code: {loop: [[2, 4], [7, 7]]}}, 'loop')], [2, 3, 4, 7]));
test('hotLines for a block the step does not mention', () => assert.equal(hotLines({code: {}}, 'loop').size, 0));
```

- [ ] **Step 2: Run `make test-js`.** Expected: fails.
- [ ] **Step 3: Implement the modules and styles.** Code token colours come from theme tokens in `code.css`, in both themes.
- [ ] **Step 4: Run `make test-js`.** Expected: pass.
- [ ] **Step 5: Check in a browser.** Expected: eight section headings in order; stepping changes which `[data-code-line][data-hot]` lines are marked; choosing "The file is missing" resets to step 1 and the ledger at the end holds 16 rows; choosing "As written" returns to 12; the page does not scroll when a code line scrolls into view.
- [ ] **Step 6: Commit.** `git commit -m "Add the lesson page, code view and what-if switch"`

### Task 18: Checks and progress

**Files:**
- Create: `course/src/lesson/checks.js`, `check-ui.js`
- Modify: `course/src/lesson/lesson.js`, `course/src/shell/shell.js` (refresh on progress), `course/src/styles/lesson.css`
- Test: `course/src/lesson/checks.test.js`

**Interfaces:**
- Consumes: bundle `checks`, `createStage` (with `controls: false`), store.
- Produces:

```js
// checks.js
export function grade(item, chosen)            // chosen: array of option indexes -> { right: boolean, feedback: [{index, correct, why}] }
export function lessonPassed(items, doneIds)   // true when every item id is in doneIds and there is at least one item
export function predictSteps(run, item)        // -> { freezeAt, reveal }: 1-based step numbers; throws when `before` names no step or the first step
// check-ui.js
export function createChecks(el, { items, stage: stageDef, store, lessonId, onPassed })
```

Rules: `grade` is right only when the chosen set equals the set of correct options. Feedback lists the chosen options, plus any correct option that was missed. Attempts are unlimited; a wrong attempt shows the feedback and lets the learner change the answer. A right answer calls `store.markCheck`. When `lessonPassed` first becomes true, call `store.markPassed(lessonId, new Date().toISOString())` and `onPassed()`; the lesson shows "Lesson done" and the sidebar mark updates. Items already done show as done after a reload.

A `predict` item shows a small stage with no controls frozen at `freezeAt`, the prompt and the options. After a right answer it plays `reveal` with `stage.goto(reveal, {animate: true})`.

- [ ] **Step 1: Write the failing tests.**

```js
const item = {id: 'q', kind: 'choose', multiple: true, options: [{text: 'a', correct: true, why: 'A'}, {text: 'b', correct: false, why: 'B'}, {text: 'c', correct: true, why: 'C'}]};
test('grade', () => {
  assert.equal(grade(item, [0, 2]).right, true);
  assert.deepEqual(grade(item, [0, 1]), {right: false, feedback: [{index: 0, correct: true, why: 'A'}, {index: 1, correct: false, why: 'B'}, {index: 2, correct: true, why: 'C'}]});
  assert.equal(grade(item, []).right, false);
});
test('lessonPassed', () => assert.deepEqual([lessonPassed([item], ['q']), lessonPassed([item], []), lessonPassed([], [])], [true, false, false]));
test('predictSteps', () => {
  assert.deepEqual(predictSteps(RUN_02_2, {before: 'run-tool'}), {freezeAt: 3, reveal: 4});
  assert.throws(() => predictSteps(RUN_02_2, {before: 'ask'}), /first step/);
  assert.throws(() => predictSteps(RUN_02_2, {before: 'nope'}), /no step/);
});
```

- [ ] **Step 2: Run `make test-js`.** Expected: fails.
- [ ] **Step 3: Implement `checks.js` and `check-ui.js`; wire them into the lesson page.** Add to `build_site` in `course/build/coursebuild/site.py` a rule that a `predict` item's `before` names a step of the lesson's stage and not its first step, with a test in `course/build/tests/test_site.py` expecting `BuildError` containing `predict item 'q': no step 'nope'`.
- [ ] **Step 4: Run `make test`.** Expected: all three suites pass.
- [ ] **Step 5: Check in a browser** with two temporary check items added to the draft lesson (one `choose`, one `predict` before `run-tool`). Expected: a wrong answer sets `[data-check][data-result="wrong"]` and shows why; a right answer sets `right`; the predict item plays step 4 after the right answer; when both are right the lesson shows "Lesson done", the header progress reads 1 of 64, and both survive a reload. Leave the two items in place for Task 19 to replace.
- [ ] **Step 6: Commit.** `git commit -m "Add checks and lesson progress"`

### Task 19: Write lesson 02.2

**Files:**
- Modify: `course/lessons/m02/02-2-from-one-call-to-a-loop.md`, `course/volatile/frameworks.yaml`
- Test: `course/build/tests/test_lesson_02_2.py`

**Interfaces:**
- Consumes: `research/m02.md`, the harness v1 code and traces, the lesson format.
- Produces: the finished lesson, with `draft` removed.

This is a writing task. The writer reads the spec sections 7.3 to 7.5, `research/m02.md`, `research/recon/system-design-course.md` (for voice) and the harness code first. Every factual claim comes from the research brief and is cited in the front matter `sources`.

Content requirements:

| Section | Must contain |
|---|---|
| The problem | A single call cannot act. It returns a request to read a file and stops. Something has to run it and ask again. 80 to 140 words. |
| Watch it run | The nine steps, each caption one to three sentences saying what moved and why it matters. Step 5 says the model keeps nothing between calls. Step 7 says each turn resends everything, so cost grows with every turn. Step 9 says why the loop ended and names the turn limit as the backstop. |
| Under the hood | How the loop in `agent.py` maps to the steps: where the window is sent, where a tool call is detected, where the result is appended. The two code blocks. |
| Try it | Introduces the "The file is missing" variant and asks the learner to say, before pressing it, what the harness should do with the error. Then explains errors as observations in two or three sentences. |
| In production | Three to five failure modes from the research brief, each with what it looks like and how to detect it. An incident only if the brief has a primary-sourced one. |
| In the frameworks | At least three entries from at least three vendors, taken from the brief, added to `course/volatile/frameworks.yaml` with keys starting `loop.`, each with today's date as `as_of` and the documentation URL. |
| Check | `predict` before `run-tool` (right answer: the harness runs the tool and appends the result). `choose`, single: what the model remembers between calls (nothing; the harness sends the whole window again). `choose`, multiple: which of these end the loop in v1 (the model replies with text: yes; the turn limit is reached: yes; the provider reports a refusal: yes; a tool raises an error: no). Each option has a `why`. |
| Build step | The two commands to run v1 as written and with the missing-file fixture, what the one-line summary means, and how to compare `v00_single_call/call.py` with `v01_loop/agent.py`. |

Terms: agent loop, turn, tool call, tool result, observation, stop condition, turn limit.

- [ ] **Step 1: Extend the test.**

```python
def test_lesson_02_2_is_complete():
    lesson = parse_lesson(PATH, syllabus, load_frameworks(ROOT / "course/volatile/frameworks.yaml"))
    assert lesson.draft is False and len(lesson.framework_keys) >= 3 and len(lesson.sources) >= 3
    assert [c["kind"] for c in lesson.check_items] == ["predict", "choose", "choose"]
    assert {t["term"] for t in lesson.terms} >= {"agent loop", "turn", "tool call", "tool result", "observation", "stop condition", "turn limit"}
    assert "Draft" not in "".join(lesson.sections.values())
```

- [ ] **Step 2: Run `make test-build`.** Expected: this test fails.
- [ ] **Step 3: Write the lesson.**
- [ ] **Step 4: Run `make test && cd course/build && uv run python -m coursebuild build --root ../.. --strict`.** Expected: all pass, the strict build succeeds, and the size table shows `data/lessons/02-2.json` under 60,000 bytes.
- [ ] **Step 5: Read the lesson in a browser from top to bottom**, stepping through both runs and completing the checks. Fix anything that reads wrongly against what the stage shows.
- [ ] **Step 6: Commit.** `git commit -m "Write lesson 02.2: From one call to a loop"`

### Task 20: Fact-check, publish and hand to the owner

**Files:**
- Modify: `course/publish.json`, `docs/artifact-runtime-notes.md`
- Delete: `course/probe/`

- [ ] **Step 1: Fact-check with a fresh reviewer agent** that has not seen the writing. It gets `research/m02.md`, the lesson file, `course/volatile/frameworks.yaml` and the harness code, and reports every claim it cannot tie to an opened source or to the code, every number that is neither computed, sourced nor labelled, and every place the prose disagrees with what the trace shows. Fix each finding or cut the claim.
- [ ] **Step 2: Run the whole-branch review** with `/code-review high`, briefed adversarially: how could this lie to a learner or to the owner?
- [ ] **Step 3: Run `make test` and the strict build.** Expected: all pass.
- [ ] **Step 4: Publish.** Read the current version with `mcp__claude-artifacts__get_artifact` using the slug in `course/publish.json`, then publish every file in `course/dist/` with `mcp__claude-artifacts__publish_files` in `replace` mode with that `base_version`, keeping each file's path under `dist/` as its served path. Record the new version in `course/publish.json`.
- [ ] **Step 5: Check the published artifact in the browser.** Open the url. Expected: the home view with 130 lessons; lesson 02.2 opens, steps, plays, switches variant and completes its checks; a reload keeps progress when the storage line in the runtime notes was `ok`. Take at most three screenshots. Record what was confirmed in `docs/artifact-runtime-notes.md`.
- [ ] **Step 6: Bring the project instructions up to date.** Re-read `CLAUDE.md` and the five project skills against the code that now exists, correct anything that no longer matches, remove every "which task builds it" note, and run `python3 tools/check_project_docs.py`. Expected: exit status 0.
- [ ] **Step 7: Remove `course/probe/` and commit.** `git commit -m "Publish the first lesson and record the runtime results"`
- [ ] **Step 8: Stop for the owner.** Report: the artifact url; what works; what was not verified; sizes against budgets; and the questions for them: the look, the feel of stepping, the depth and length of the lesson, and the lesson template. Do not start the second plan until they answer.

---

## What the second plan will cover

Written after the owner's review, and shaped by it. Listed here so this plan's interfaces leave room.

- Provider dialects: request builders and response parsers for three provider APIs as pure functions, dialect payloads rendered from the golden traces, and provider tabs in the inspector. Lesson 01.3, with a v0 round trip.
- The graph renderer with a decision-flow layout; the permission rule matcher as a harness piece with test vectors shared between Python and JavaScript; the labs framework and the rules lab. Lesson 10.2.
- The compaction piece with shared test vectors; the context budget lab. Lesson 04.5.
- Step-level search, the glossary page with the vendor-term table, and an accessibility pass.
- The final slice publish and review.

Hooks already in place for it: the trace schema includes `context.append`, `context.compact` and `permission.decision`; `compileRun` already reduces the two context events; the compiled stage allows `graph` and `code` renderers; `RENDERERS` is a registry; the inspector has a tab row; the store has a `prefs` map.
