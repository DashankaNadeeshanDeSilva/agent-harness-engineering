---
name: add-harness-stage
description: Use when adding or changing a companion harness stage under harness/stages/, a scripted fixture, a golden trace, a region marker that a lesson shows, the shared harness plumbing, or the trace event schema.
---

# Add or change a harness stage

Rests on: spec section 9 (companion harness) and 17.2 and 17.4 (shared plumbing; lesson runs
come from the harness) in `docs/superpowers/specs/2026-12-13-agent-harness-course-design.md`;
plan Global Constraints, Shared Contracts "Trace events", and Tasks 3, 4 and 5 in
`docs/superpowers/plans/2026-12-13-first-lesson-end-to-end.md`.
Built by: plumbing and schema in Task 3, v0 in Task 4, v1 in Task 5. Until those are merged, the
contracts below are the plan's.

## Layout

```
schema/trace-events.schema.json        one definition of trace events, used by harness and build
harness/shared/                        types.py provider.py scripted.py trace.py tokens.py
harness/stages/v<NN>_<name>/           __init__.py, the teaching modules, __main__.py
harness/workspace_sample/              the small repository the agent works in
harness/fixtures/<name>.json           scripted model replies
harness/traces/<name>.jsonl            golden traces written by the stages
harness/tests/test_v<NN>.py
```

A stage folder holds all of that stage's teaching code and runs on its own. It imports the
unchanging plumbing from `harness/shared/` and never copies it (spec 17.2). Each stage stays small
enough to read in one sitting, and two adjacent stages can be diffed.

## Plumbing you use (Task 3)

- Types: `ToolCall`, `Message`, `ToolSpec`, `ModelResponse` (frozen dataclasses, `shared/types.py`).
- `Provider` protocol: `context_window`, `origin`, `complete(messages, tools=()) -> ModelResponse`.
- `ScriptedProvider(path)` replays a fixture. It raises `ScriptExhausted` ("<file> has N replies;
  the harness asked for reply N+1") and `ScriptMismatch` (wrong last role).
- `TraceWriter(path=None).emit(type, **fields)` validates each event against the schema and
  numbers it; `load_trace(path)`; `to_jsonable(obj)`.
- `estimate_tokens(text)` is `ceil(len(text) / 4)`; `message_tokens`, `tools_tokens`.

No stage calls a model provider or reads a key. The scripted provider is the only provider.

## Fixtures

```json
{"origin": "hand-written", "note": "…", "context_window": 200000,
 "responses": [{"expect_last_role": "user", "stop": "tool_call", "text": "",
                "tool_calls": [{"id": "c1", "name": "read_file", "args": {"path": "slug/utils.py"}}]}]}
```

- `origin` is `hand-written`, `recorded` or `live`. Every fixture in this plan is `hand-written`,
  and the course labels such runs as examples. Never mark a hand-written fixture `recorded`.
- `note` says what the fixture shows. `expect_last_role` is optional (`user` or `tool`).
- Asking for more replies than the fixture holds must give the clear `ScriptExhausted` message,
  never an `IndexError` (Review Focus 2). The command line prints provider errors to stderr and
  exits with status 2.

## Trace events

One JSON object per line, `seq` from 1 and `type`, and only the fields in the Shared Contracts
table. No timestamps. The schema is JSON Schema 2020-12, one `oneOf` branch per type, with
`additionalProperties: false`. Changing the schema, or adding a type or a field, changes a Shared
Contract: ask first. `context.append`, `context.compact` and `permission.decision` are in the
schema for the second plan; nothing in this plan emits them.

## Golden traces

Write them by running the stage with `--trace`, from `harness/`, for example
`uv run python -m stages.v01_loop --fixture fixtures/v01_missing_file.json --trace traces/v01_missing_file.jsonl "Why does test_slugify fail?"`.
The test then asserts `t.events == load_trace(TRACES / "<name>.jsonl")`.

- Never edit a golden trace by hand. Change the fixture or the code, and write it again.
- Lessons play these traces. Their stage blocks count events with `take`, so a change in the
  number or order of events breaks the lesson's stage compile (Task 8 test). Run `make test` and
  update the lesson's steps in the same task, or ask.

## Region markers

```python
    # region: run-loop
    while ...:
        ...
    # endregion
```

- A region name is unique in its file and is closed. Lessons name regions, never line numbers
  (Task 9), so renaming or removing a region breaks a lesson: search `course/lessons/` first.
- Regions so far: `single-call` in v0; `run-loop` and `execute-tool` in v1, which lesson
  02.2 shows.

## Safety

Tools are confined to a throwaway workspace directory (spec 9); v1's `read_file` is confined to
`harness/workspace_sample/` (Task 5). A path outside the workspace, an unknown tool, or a tool
that raises becomes a tool result with `ok` false, and the loop continues.
Files in `workspace_sample/` stay under 30 lines so traces and bundles stay small. Until
permissions and the sandbox arrive in v8, command execution is limited to an allowlist (spec 9).

## Checklist

1. Write `harness/tests/test_v<NN>.py` first; `cd harness && uv run pytest tests/test_v<NN>.py -q`
   fails on import.
2. Write the fixture, the stage, its region markers and its command line.
3. Write the golden traces with `--trace`; run `make test-harness`; all pass.
4. Update `harness/README.md`: how to run the stage, that replies come from fixtures and need no
   key, that token counts are estimates, and what the tools are confined to.

## Common mistakes

- Copying plumbing into the stage folder instead of importing it from `harness/shared/`.
- Adding a timestamp or an extra field to an event.
- Regenerating golden traces to make a failing test pass without reading the diff.
- A token count shown to a learner without saying it is an estimate.
