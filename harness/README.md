# Companion harness

A small agent harness, built in stages, that the course's lessons are drawn from. Each stage
under `stages/` is a complete, runnable snapshot in its own folder, so you can read one stage
whole or diff two adjacent ones. The plumbing every stage shares (message types, the provider
interface, the scripted provider, the trace writer and token estimates) lives in `shared/`.

| Stage | Folder | What it adds |
|---|---|---|
| v0 | `stages/v00_single_call/` | one model call: a prompt in, a reply out |
| v1 | `stages/v01_loop/` | the loop: the model asks for tools, the harness runs them and sends the results back, until the model answers or a turn limit is reached |

## Running

You need Python 3.12 or later and [uv](https://docs.astral.sh/uv/). From this folder:

```sh
uv run python -m stages.v00_single_call "What does slugify do?"
uv run python -m stages.v01_loop "Why does test_slugify fail?"
uv run pytest -q
```

Both stages take `--fixture PATH` (the scripted replies to play) and `--trace PATH` (write the
run's events as JSON Lines). v1 also takes `--max-turns N` (default 10). v1 prints the answer,
then a summary line such as `3 model calls, 2 tool calls, stopped: end`. If a fixture runs out of
replies, or does not fit the conversation, the stage prints the reason and exits with status 2.

v0 also takes `--offer-read-file`, which offers the model v1's `read_file` tool. v0 has no loop and
runs no tools, so if the reply asks for one the stage prints the reply text (if any), one line per
call such as `Unanswered tool call: read_file {"path": "slug/utils.py"}`, then `stopped: tool_call`,
and exits with status 0. The trace's `run.end` then gives the reason `tool_call`.

```sh
uv run python -m stages.v00_single_call --fixture fixtures/v00_tool_call.json --offer-read-file "What does slugify do?"
uv run python -m stages.v01_loop --fixture fixtures/v01_missing_file.json "Why does test_slugify fail?"
uv run python -m stages.v01_loop --fixture fixtures/v01_never_stops.json --max-turns 3 "Why does test_slugify fail?"
```

## Where the replies come from

Nothing here calls a model provider, and no API key is needed. Every reply comes from a fixture
file in `fixtures/`, played back by the scripted provider in `shared/scripted.py`. Each fixture
says where its replies came from in its `origin` field. All the fixtures so far are
`hand-written`: they are examples of what a model might reply, not recordings of a real model.
The replies are fixed, so changing the prompt does not change them; ask for more replies than a
fixture holds and the run stops with a message naming the fixture.

## Token counts are estimates

Every token count in a trace is an estimate at four characters per token
(`shared/tokens.py`), not a count from any model's tokenizer. Real counts differ by model.

## Traces

`traces/` holds golden traces: the events of a run, one JSON object per line, in the format
defined by `../schema/trace-events.schema.json`. They are written by running a stage with
`--trace`, never by hand, and the tests check that a run still produces them exactly. The
course's lessons play these traces.

## What the tools can touch

v1 has one tool, `read_file`. It reads files only inside `workspace_sample/`, a small repository
with one failing test, made for the agent to work in. It resolves every path it is given,
following `..` and symbolic links, and refuses any path whose real location is outside that
folder. A refused path, a missing file, an unknown tool name or a tool that fails becomes a tool
result marked as an error, which the model reads on its next turn. No stage writes files in the
workspace or runs commands.
