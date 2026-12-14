---
id: "02.2"
slug: from-one-call-to-a-loop
title: "From one call to a loop"
summary: "A harness turns one model call into an agent by looping: send the window, run the tool calls, append the results, and send again until the model answers."
tier: core
minutes: 11
prerequisites: ["01.3"]
build: v1
terms:
  - term: agent loop
    definition: "The part of a harness that sends the window to the model, runs the tool calls in the reply, appends their results, and repeats until a stop condition ends the run."
  - term: turn
    definition: "One pass through the agent loop: one model call, then any tool calls in its reply. In v1, turns equal model calls."
  - term: tool call
    definition: "A structured request in the model's reply naming a tool and its arguments. The harness runs it, not the model."
  - term: tool result
    definition: "What a tool call returned, or the error it raised, added to the window as a message naming the call it answers."
  - term: observation
    definition: "Whatever the environment gives back after the agent acts, success or failure, read by the model on its next turn. In v1, every tool result."
  - term: stop condition
    definition: "A rule that ends the agent loop. In v1: the reply stopped for any reason but a tool call, or the turn limit is reached."
  - term: turn limit
    definition: "The most model calls the harness allows in one run, 10 by default in v1: the backstop for a loop the model does not end."
sources:
  - title: "How tool use works (undated documentation, read on the date shown)"
    org: Anthropic
    date: "2026-12-14"
    url: https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works
  - title: "Handle tool calls (undated documentation, read on the date shown)"
    org: Anthropic
    date: "2026-12-14"
    url: https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
  - title: "Stop reasons and fallback (undated documentation, read on the date shown)"
    org: Anthropic
    date: "2026-12-14"
    url: https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
  - title: "Using the Messages API (undated documentation, read on the date shown)"
    org: Anthropic
    date: "2026-12-14"
    url: https://platform.claude.com/docs/en/build-with-claude/working-with-messages
  - title: "Context windows (undated documentation, read on the date shown)"
    org: Anthropic
    date: "2026-12-14"
    url: https://platform.claude.com/docs/en/build-with-claude/context-windows
  - title: "Prompt caching (undated documentation, read on the date shown)"
    org: Anthropic
    date: "2026-12-14"
    url: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
  - title: "How the agent loop works, Claude Agent SDK (undated documentation, read on the date shown)"
    org: Anthropic
    date: "2026-12-14"
    url: https://code.claude.com/docs/en/agent-sdk/agent-loop
  - title: "An update on Claude Code quality reports"
    org: Anthropic
    date: "2026-04-23"
    url: https://www.anthropic.com/engineering/april-23-postmortem
  - title: "Continually improving our agent harness"
    org: Cursor
    date: "2026-04-30"
    url: https://cursor.com/blog/continually-improving-agent-harness
  - title: "Function calling with the Gemini API (undated documentation, read on the date shown)"
    org: Google
    date: "2026-12-14"
    url: https://aistudio.google.com/docs/function-calling
  - title: "Generating content, Gemini API reference (undated documentation, read on the date shown)"
    org: Google
    date: "2026-12-14"
    url: https://aistudio.google.com/api-reference/generate-content
  - title: "Function calling (undated documentation, read on the date shown)"
    org: OpenAI
    date: "2026-12-14"
    url: https://developers.openai.com/api/docs/guides/function-calling
  - title: "Unrolling the Codex agent loop"
    org: OpenAI
    date: "2026-01-23"
    url: https://openai.com/index/unrolling-the-codex-agent-loop/
  - title: "Chat Completions API reference (undated documentation, read on the date shown)"
    org: OpenAI
    date: "2026-12-14"
    url: https://developers.openai.com/api/reference/resources/chat
  - title: "Designing agentic loops"
    org: Simon Willison
    date: "2025-09-30"
    url: https://simonwillison.net/2025/Sep/30/designing-agentic-loops/
---

## The problem

A single model call cannot act. Offer v0 the `read_file` tool, ask about the repository, and the
model replies with a tool call: a structured request that names `read_file` and the path it wants.
Then v0 stops. The model never runs a tool itself; for tools the application defines, running it
and sending the result back is the application's job.

Something has to run that tool call, put the file's contents into the window, and ask again, as
many times as the task needs. That is the agent loop, and this lesson builds it as v1. Simon
Willison's preferred definition of an LLM agent is "something that runs tools in a loop to achieve
a goal".

## Watch it run

```stage
renderers: [board]
metrics: [model_calls, tool_calls, window_tokens]
trace: harness/traces/v01_slugify.jsonl
steps:
  - id: ask
    name: You ask
    role: problem
    take: 2
    code:
      loop: {from: "specs = [tool.spec", to: 'trace.emit("user.message"'}
    caption: "The harness builds the window in the rack: the system prompt, the tool definitions with read_file, and your question."
  - id: send
    name: The harness sends the window
    role: technique
    take: 1
    code:
      loop: {from: "while turns < max_turns:", to: "messages=messages, tools=specs)"}
    caption: "The harness sends the whole window, 119 tokens, and the model's slot reads a copy. v0 made this call once; v1 repeats it."
  - id: tool-call
    name: The model asks for a tool
    role: technique
    take: 1
    code:
      loop: {from: 'trace.emit("model.response"', to: 'if reply.stop != "tool_call":'}
    caption: "The model replies with a tool call, read_file on tests/test_slugify.py, and stops. It has asked for the file; it cannot open it."
  - id: run-tool
    name: The harness runs the tool
    role: technique
    take: 2
    code:
      loop: {from: "for call in reply.tool_calls:", to: "tokens=message_tokens(result))"}
      tool: [{from: "tool = tools.get(", to: "if tool is None:"}, {from: "try:", to: "output = tool.fn("}, {match: 'return Message("tool", output'}]
    caption: "The harness, not the model, runs read_file. The file joins the window as a tool result that names the call it answers."
  - id: send-again
    name: It sends again
    role: insight
    take: 1
    code:
      loop: {from: "while turns < max_turns:", to: "messages=messages, tools=specs)"}
    caption: "169 tokens go out: the first 119, the tool call and its result. Here the model keeps nothing between calls, so all of it is resent."
  - id: second-tool
    name: A second tool call
    role: technique
    take: 3
    code:
      loop: [{from: 'trace.emit("model.response"', to: 'if reply.stop != "tool_call":'}, {from: "for call in reply.tool_calls:", to: "tokens=message_tokens(result))"}]
      tool: [{from: "tool = tools.get(", to: "if tool is None:"}, {from: "try:", to: "output = tool.fn("}, {match: 'return Message("tool", output'}]
    caption: "The model asks for slug/utils.py, and the harness runs it. One model call plus its tool calls is a turn; this is the second."
  - id: send-third
    name: A third request
    role: trade-off
    take: 1
    code:
      loop: {from: "while turns < max_turns:", to: "messages=messages, tools=specs)"}
    caption: "The third request carries everything, 216 tokens after 119 and 169: every turn resends the window, so each request costs more."
  - id: answer
    name: The model answers
    role: solution
    take: 1
    code:
      loop: {from: 'trace.emit("model.response"', to: "break"}
    caption: "This reply has no tool call: stop reason end, the loop's normal way out. It breaks, and the lamp turns to STOP."
  - id: deliver
    name: The answer is delivered
    role: insight
    take: 2
    code:
      loop: {from: "text = reply.text if", to: 'trace.emit("run.end"'}
    caption: "The run ended on a reply with no tool call: stop reason end, after 3 turns. The turn limit, the backstop, went unused."
variants:
  - id: missing-file
    label: The file is missing
    trace: harness/traces/v01_missing_file.jsonl
    steps:
      - id: ask
        name: You ask
        role: problem
        take: 2
        code:
          loop: {from: "specs = [tool.spec", to: 'trace.emit("user.message"'}
        caption: "The same question and the same window as the first run."
      - id: send
        name: The harness sends the window
        role: technique
        take: 1
        code:
          loop: {from: "while turns < max_turns:", to: "messages=messages, tools=specs)"}
        caption: "The same first request: the whole window, 119 tokens."
      - id: tool-call
        name: The model asks for a tool
        role: technique
        take: 1
        code:
          loop: {from: 'trace.emit("model.response"', to: 'if reply.stop != "tool_call":'}
        caption: "This time the model asks for test/test_slugify.py, a path that does not exist."
      - id: run-tool
        name: The tool fails
        role: problem
        take: 2
        code:
          loop: {from: "for call in reply.tool_calls:", to: "tokens=message_tokens(result))"}
          tool: [{from: "tool = tools.get(", to: "if tool is None:"}, {from: "try:", to: 'return Message("tool", str(error)'}]
        caption: "read_file raises a no-such-file error. The harness appends it as a failed tool result, and the run goes on."
      - id: send-error
        name: The error goes back
        role: insight
        take: 1
        code:
          loop: {from: "while turns < max_turns:", to: "messages=messages, tools=specs)"}
        caption: "The error goes out like any other tool result: 139 tokens in all. Every later request carries it."
      - id: retry
        name: The model tries again
        role: solution
        take: 3
        code:
          loop: [{from: 'trace.emit("model.response"', to: 'if reply.stop != "tool_call":'}, {from: "for call in reply.tool_calls:", to: "tokens=message_tokens(result))"}]
          tool: [{from: "tool = tools.get(", to: "if tool is None:"}, {from: "try:", to: "output = tool.fn("}, {match: 'return Message("tool", output'}]
        caption: "The model reads the error and asks for tests/ instead. Its reply has text and a tool call, so the loop goes on; this time read_file succeeds."
      - id: second-tool
        name: A second file
        role: technique
        take: 4
        code:
          loop: [{from: "while turns < max_turns:", to: 'if reply.stop != "tool_call":'}, {from: "for call in reply.tool_calls:", to: "tokens=message_tokens(result))"}]
          tool: [{from: "tool = tools.get(", to: "if tool is None:"}, {from: "try:", to: "output = tool.fn("}, {match: 'return Message("tool", output'}]
        caption: "The third request, 205 tokens, still carries the error. The model asks for slug/utils.py, and the harness runs it."
      - id: answer
        name: The model answers
        role: solution
        take: 2
        code:
          loop: {from: "while turns < max_turns:", to: "break"}
        caption: "The fourth request, 252 tokens, gets a reply with no tool call, so the loop breaks with stop reason end."
      - id: deliver
        name: The answer is delivered
        role: insight
        take: 2
        code:
          loop: {from: "text = reply.text if", to: 'trace.emit("run.end"'}
        caption: "The same answer, after 4 turns instead of 3: the wrong path cost a turn, and a larger window on every later request."
```

## Under the hood

Each step of the stage marks the lines of v1's loop it runs.

- **Sending (steps 2, 5, 7).** `provider.complete(messages, specs)` sends the whole conversation
  and the tool definitions on every pass. Anthropic's Messages API by default, and Gemini's
  Interactions API in its stateless mode, keep nothing between calls, so the application resends
  the whole conversation; some APIs can hold it on their servers, which v1 does not use.
- **Detecting a tool call (steps 3, 6, 8).** The reply is appended first, so the next request
  carries it. A model call and the tool calls it asked for make one turn. v1 has two
  stop conditions, rules that end the loop: `if reply.stop != "tool_call":` breaks on any other
  stop reason (this harness names them `end`, `max_tokens` and `refusal`; each provider has its
  own), and `while turns < max_turns:` is the turn limit, 10 model calls by default.
- **Appending the result (steps 4, 6).** `execute_tool` never raises: any failure becomes a
  tool result with `ok=False`.
- **Ending (step 9).** Only stop reason `end` delivers an answer; `run.end` records the reason and
  the turns.

Resending makes the loop work, and makes it expensive. OpenAI's post on the Codex agent loop says
the JSON sent over a conversation grows quadratically. With made-up figures: if every turn adds 500
tokens, the tenth request sends 5,000 and the ten together 27,500. A prompt-cache hit needs an
identical prefix, so Codex appends new messages rather than editing old ones where it can; with
cache hits, the post says, sampling is linear rather than quadratic. Cached tokens still fill the
context window.

```code
{id: loop, file: harness/stages/v01_loop/agent.py, region: run-loop}
```

```code
{id: tool, file: harness/stages/v01_loop/agent.py, region: execute-tool}
```

## Try it

Use the switch at the end of this section to run the stage as **The file is missing**: the model
asks for `test/test_slugify.py`, which does not exist. Before you step through it, decide what the
harness should do with the error: stop the run, retry the call, or something else.

v1 does neither of the first two: the model reads "no such file: test/test_slugify.py" as a
tool result on its next turn. The error is an observation: what the environment gave back after
the agent acted, and input to its next decision. The model tries `tests/` and finishes in 4 model
calls instead of 3; press **Compare runs** at any step to see both windows side by side. Anthropic's tool-use documentation says an error result should say what went
wrong and what to try next.

## In production

**A runaway loop.** With no turn limit the loop runs until the model stops, which can take long on
open-ended prompts: turns and cost climb with no answer. OpenAI's function-calling guide says to
cap calls and time for the whole task and to tell the caller why the loop stopped. v1's only guard
is its turn limit.

**Tool errors that repeat and pile up.** After an error the model may call the same tool again, so
Anthropic's documentation says to limit retries; v1 does not. Failed calls also stay in the window:
Cursor reports that they waste tokens and cause "context rot", where accumulated mistakes degrade
later decisions. Cursor alerts when a tool's errors rise well above its baseline, and treats any
unknown tool error as a harness bug.

**A truncated tool call.** A reply can stop at its output limit partway through a tool call. Check
the stop reason before running anything, as v1 does: a `max_tokens` stop ends its loop.

**A broken resend.** What the harness resends is all the model knows of the task, so a bug there
can look like a weaker model. The only primary-sourced incident the research found is of this
kind: Anthropic's postmortem of 2026-04-23 describes a Claude Code change, live from 2026-03-26 to
2026-04-10, meant to clear old reasoning once from sessions idle for over an hour, that cleared it
on every turn. Users saw "forgetfulness, repetition, and odd tool choices". It passed code review
and tests, and confirming the cause took over a week. It also caused prompt-cache misses, so a
sudden fall in cache hits may signal a changed resend; that is this lesson's reading, not the
postmortem's. No organisation's postmortem of a runaway loop was found.

## In the frameworks

Each framework runs the same loop under its own names and bounds it with its own limit. The
defaults differ widely and some have changed between versions, so check each entry's date.

```frameworks
keys: [loop.adk, loop.ai-sdk, loop.claude-agent-sdk, loop.langgraph, loop.openai-agents-sdk, loop.pydantic-ai]
```

## Check

Three questions. The first stops the run after step 3 and asks what happens next.

```check
- id: after-tool-call
  kind: predict
  before: run-tool
  prompt: "The model has replied with a tool call to read tests/test_slugify.py. What happens next?"
  multiple: false
  options:
    - text: "The harness runs read_file and appends the file's contents to the window as a tool result"
      correct: true
      why: "A tool call is only a request. The harness runs it, appends the output, and sends the window again."
    - text: "The model opens the file and reads it"
      correct: false
      why: "The model cannot reach the files. It sees one only once the harness puts it in the window."
    - text: "The harness shows you the tool call as the answer"
      correct: false
      why: "A tool call is not an answer. v1 delivers a reply only on stop reason end."
    - text: "The run ends, because the model did not answer"
      correct: false
      why: "That is v0. In v1 a tool call is the one stop reason that keeps the loop going."
- id: model-memory
  kind: choose
  prompt: "When the harness sends the second request, what does the model still have from the first?"
  multiple: false
  options:
    - text: "Nothing: the harness sends the whole window again, with the tool call and its result"
      correct: true
      why: "The model keeps nothing between calls. The second request is about 169 tokens, estimated at four characters per token: the first 119, plus 11 for the tool call and 39 for its result."
    - text: "The whole conversation, so the harness sends only the new tool result"
      correct: false
      why: "The second request carries everything. Some APIs can hold a conversation on their servers; v1 does not use that."
    - text: "A summary of the first call, kept inside the model"
      correct: false
      why: "Nothing is kept inside the model. A harness can summarise old turns in the window it sends; v1 does not."
- id: loop-ends
  kind: choose
  prompt: "Which of these end the loop in v1? Choose every one that does."
  multiple: true
  options:
    - text: "The model replies with text and no tool call"
      correct: true
      why: "Stop reason end: the loop breaks and the answer is delivered. Text with a tool call, like the retry in the missing-file run, does not end it."
    - text: "The turn limit is reached"
      correct: true
      why: "The while condition ends the loop after 10 model calls by default, with stop reason max_turns and no answer."
    - text: "The provider reports a refusal"
      correct: true
      why: "refusal is not tool_call, so the loop breaks with no answer delivered."
    - text: "A tool raises an error"
      correct: false
      why: "execute_tool returns the error as a tool result, and the model reads it on its next turn."
```

## Build step

v1 is `harness/stages/v01_loop/`: the loop in `agent.py` and `read_file` in `tools.py`. Replies
come from a fixture file, so nothing calls a model provider. From `harness/`, run it, then with
the wrong path first:

```
uv run python -m stages.v01_loop "Why does test_slugify fail?"
uv run python -m stages.v01_loop --fixture fixtures/v01_missing_file.json "Why does test_slugify fail?"
```

Each ends with a summary: `3 model calls, 2 tool calls, stopped: end`, then
`4 model calls, 3 tool calls, stopped: end` (failed tool calls count). Add `--max-turns 2` to see
the turn limit end a run with no answer. To see what the loop adds to v0:

```
diff -u stages/v00_single_call/call.py stages/v01_loop/agent.py
```

The `READ_FILE_SPEC` block shows on v0's side only because v0 offers the tool it cannot run;
v1 defines it in `tools.py`.
