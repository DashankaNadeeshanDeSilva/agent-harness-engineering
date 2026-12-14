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
    definition: "The part of a harness that sends the window to the model, runs the tool calls in the reply, appends their results, and sends again, until a stop condition ends the run."
  - term: turn
    definition: "One pass through the agent loop: one model call, then the tool calls in its reply, if there are any. In v1 the number of turns is the number of model calls."
  - term: tool call
    definition: "A structured request in the model's reply that names a tool and gives its arguments. The model does not run it; the harness does."
  - term: tool result
    definition: "What running a tool call returned, or the error it raised, added to the window as a message that names the call it answers."
  - term: observation
    definition: "Whatever the environment gives back after the agent acts, success or failure, which the model reads on its next turn. In v1 every tool result is an observation."
  - term: stop condition
    definition: "A rule that ends the agent loop. In v1: the reply has no tool call, the provider stopped the reply for another reason such as a refusal, or the turn limit is reached."
  - term: turn limit
    definition: "The most model calls the harness allows in one run, 10 by default in v1. It is the backstop that ends a loop the model does not end."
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

A single model call cannot act. v0 sent one window and got one reply; asked about the
repository, the model could only guess, because it had never seen a file. Give that call a
`read_file` tool and the reply changes, but not enough: the model sends back a tool call, a
structured request that names `read_file` and the path it wants, and the call is over. For a tool
like this one, running the operation and sending the result back is the application's job.

So something has to run that tool call, put the file's contents into the window, and ask again,
as many times as the task needs. That something is the agent loop, and this lesson builds it as
v1. Simon Willison defines an agent as "something that runs tools in a loop to achieve a goal".

## Watch it run

```stage
renderers: [sequence, window]
metrics: [model_calls, tool_calls, window_tokens]
trace: harness/traces/v01_slugify.jsonl
steps:
  - id: ask
    name: You ask
    role: problem
    take: 2
    code:
      loop: {from: "specs = [tool.spec", to: 'trace.emit("user.message"'}
    caption: "Before anything is sent, the harness builds the window: the system prompt and the read_file definition, then your question. The window is a list the harness keeps; the model has seen none of it yet."
  - id: send
    name: The harness sends the window
    role: technique
    take: 1
    code:
      loop: {from: "while turns < max_turns:", to: "messages=messages, tools=specs)"}
    caption: "The harness sends the whole window, 119 tokens, to the model. This is the one call v0 made; v1 makes it as many times as the task needs."
  - id: tool-call
    name: The model asks for a tool
    role: technique
    take: 1
    code:
      loop: {from: 'trace.emit("model.response"', to: 'if reply.stop != "tool_call":'}
    caption: "The model does not answer yet. It replies with a tool call, read_file on tests/test_slugify.py, and stops: it has asked for the file, but it cannot open it."
  - id: run-tool
    name: The harness runs the tool
    role: technique
    take: 2
    code:
      loop: {from: "for call in reply.tool_calls:", to: "tokens=message_tokens(result))"}
      tool: [{from: "tool = tools.get(", to: "if tool is None:"}, {from: "try:", to: "output = tool.fn("}, {match: 'return Message("tool", output'}]
    caption: "The harness, not the model, runs read_file and appends the file's contents to the window as a tool result that names the call it answers. Without this step a tool call is only text."
  - id: send-again
    name: It sends again
    role: insight
    take: 1
    code:
      loop: {from: "while turns < max_turns:", to: "messages=messages, tools=specs)"}
    caption: "The window goes out again, now 169 tokens: the first 119, the tool call and its result. On an API that holds no conversation state, as in this harness, the model keeps nothing between calls, so the harness resends the whole conversation every time; some APIs can hold it on their servers instead."
  - id: second-tool
    name: A second tool call
    role: technique
    take: 3
    code:
      loop: [{from: 'trace.emit("model.response"', to: 'if reply.stop != "tool_call":'}, {from: "for call in reply.tool_calls:", to: "tokens=message_tokens(result))"}]
      tool: [{from: "tool = tools.get(", to: "if tool is None:"}, {from: "try:", to: "output = tool.fn("}, {match: 'return Message("tool", output'}]
    caption: "With the test in view, the model asks for slug/utils.py, and the harness runs that tool call and appends its result the same way. A model call plus the tool calls it asked for is one turn; this is the second."
  - id: send-third
    name: A third request
    role: trade-off
    take: 1
    code:
      loop: {from: "while turns < max_turns:", to: "messages=messages, tools=specs)"}
    caption: "The third request carries everything so far: 216 tokens, after 119 and 169. Every turn resends the whole window, so each request costs more than the one before, and the cost keeps growing with every turn the run takes."
  - id: answer
    name: The model answers
    role: solution
    take: 1
    code:
      loop: {from: 'trace.emit("model.response"', to: "break"}
    caption: "This time the reply has no tool call: the model answers, with stop reason end. A reply with no tool call is the loop's normal stop condition, so the loop breaks."
  - id: deliver
    name: The answer is delivered
    role: insight
    take: 2
    code:
      loop: {from: "text = reply.text if", to: 'trace.emit("run.end"'}
    caption: "The harness hands you the answer, and its trace records why the run ended: stop reason end, after 3 turns. Had the model kept asking for tools, the turn limit, 10 model calls in v1, would have ended the run with no answer; it is the backstop, not the plan."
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
        caption: "The same question, and the same window: the system prompt and the read_file definition, then your question."
      - id: send
        name: The harness sends the window
        role: technique
        take: 1
        code:
          loop: {from: "while turns < max_turns:", to: "messages=messages, tools=specs)"}
        caption: "The harness sends the whole window, 119 tokens, as in the first run."
      - id: tool-call
        name: The model asks for a tool
        role: technique
        take: 1
        code:
          loop: {from: 'trace.emit("model.response"', to: 'if reply.stop != "tool_call":'}
        caption: "This time the model asks to read test/test_slugify.py, a path that does not exist in the workspace."
      - id: run-tool
        name: The tool fails
        role: problem
        take: 2
        code:
          loop: {from: "for call in reply.tool_calls:", to: "tokens=message_tokens(result))"}
          tool: [{from: "tool = tools.get(", to: "if tool is None:"}, {from: "try:", to: 'return Message("tool", str(error)'}]
        caption: "read_file raises a no-such-file error. The harness catches it and appends the message as a failed tool result, and the run goes on: the error is something the model can read."
      - id: send-error
        name: The error goes back
        role: insight
        take: 1
        code:
          loop: {from: "while turns < max_turns:", to: "messages=messages, tools=specs)"}
        caption: "The error goes out in the next request like any other tool result, 139 tokens in all. It is short, but it stays in the window for every request after this one."
      - id: retry
        name: The model tries again
        role: solution
        take: 3
        code:
          loop: [{from: 'trace.emit("model.response"', to: 'if reply.stop != "tool_call":'}, {from: "for call in reply.tool_calls:", to: "tokens=message_tokens(result))"}]
          tool: [{from: "tool = tools.get(", to: "if tool is None:"}, {from: "try:", to: "output = tool.fn("}, {match: 'return Message("tool", output'}]
        caption: "The model reads the error, says the tests may be under tests/, and asks for that path. Its reply has text and a tool call, so the loop goes on, and this time read_file succeeds."
      - id: second-tool
        name: A second file
        role: technique
        take: 4
        code:
          loop: [{from: "while turns < max_turns:", to: 'if reply.stop != "tool_call":'}, {from: "for call in reply.tool_calls:", to: "tokens=message_tokens(result))"}]
          tool: [{from: "tool = tools.get(", to: "if tool is None:"}, {from: "try:", to: "output = tool.fn("}, {match: 'return Message("tool", output'}]
        caption: "The third request, 205 tokens, still carries the failed call and its error. The model asks for slug/utils.py, and the harness runs that tool call too."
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
        caption: "The answer is the same as in the first run, delivered after 4 turns instead of 3. The wrong path cost one turn, and a larger window on every request after it."
```

## Under the hood

The two regions below are the whole of v1's loop, and each step of the stage highlights the lines
it runs.

- **Sending the window (steps 2, 5 and 7).** `messages` holds the system prompt, your question
  and everything since; the tool definitions, `specs`, go beside it. `provider.complete(messages,
  specs)` sends the whole list every time, inside `while turns < max_turns:`, the turn limit.
- **Detecting a tool call (steps 3, 6 and 8).** The reply is appended to `messages` first, so the
  next request carries the model's own tool call. Then `if reply.stop != "tool_call":` checks why
  the reply ended, and any other reason breaks the loop. Each provider API reports that reason in
  its own field and values. This harness defines four stop values, `end`, `tool_call`,
  `max_tokens` and `refusal`; a provider adapter, not built yet, would map each provider's values
  onto them.
- **Appending the result (steps 4 and 6).** `for call in reply.tool_calls:` runs each call through
  `execute_tool` and appends what comes back, which the next pass sends. `execute_tool` never
  raises: an unknown tool, a `ToolError` or any other exception becomes a tool result with
  `ok=False`.
- **Ending (step 9).** An answer is delivered only when the stop reason is `end`, and `run.end`
  records the reason and the number of turns.

Resending everything is what makes the loop work, and what makes it expensive. OpenAI's post on
the Codex agent loop says the JSON sent to the API over a conversation grows quadratically. An
example with made-up figures: if every turn adds 500 tokens, the tenth request sends 5,000, and
the ten together send 27,500. Prompt caching softens this, but a cache hit needs an identical
prefix: the same post says Codex appends new messages instead of changing earlier ones where it
can, so the old prompt stays an exact prefix of the new one, and that with cache hits, sampling
is linear rather than quadratic.
Cached tokens still fill the context window.

```code
{id: loop, file: harness/stages/v01_loop/agent.py, region: run-loop}
```

```code
{id: tool, file: harness/stages/v01_loop/agent.py, region: execute-tool}
```

## Try it

Use the switch at the end of this section to run the stage above as **The file is missing**: the
model asks for `test/test_slugify.py`, which does not exist, and `read_file` raises an error.
Before you step through it, decide what the harness should do with that error: stop the run and
show it to you, retry the same call, or something else.

v1 does neither of the first two. `execute_tool` turns the error into a tool result, the loop goes
on, and the model reads "no such file: test/test_slugify.py" on its next turn as it would read a
file's contents. The error is an observation: what the environment gave back after the agent
acted, and input to its next decision. Here the model tries `tests/` and finishes in 4 model calls
and 3 tool calls instead of 3 and 2. Anthropic's tool-use documentation says to send a failed call
back as a tool result marked as an error, saying what went wrong and what to try next. OpenAI's
function-calling guide leaves the format of a tool's output string to the developer, error codes
included, and the model interprets it.

## In production

Four ways the loop goes wrong, what each looks like, and how to detect it.

**A runaway loop.** With no turn limit, the loop runs until the model stops, which can take a long
time on open-ended prompts. Turns and cost climb with no answer. Detect it with limits that end
the run with a named reason: OpenAI's function-calling guide says to cap calls and time for the
whole task and tell the caller why the loop stopped. v1's only guard is its turn limit.

**Tool errors that repeat and pile up.** After an error result the model may call the same tool
again, so Anthropic's documentation says to limit retries, and OpenAI's function-calling guide
says to count each call against a maximum for the whole task before running it; v1 has neither. Failed calls also
stay in the window: Cursor reports that they waste tokens and cause what it calls "context rot".
It looks like a session making worse choices the longer it runs. Cursor alerts when a tool's errors rise well
above its baseline, and treats any unknown tool error as a harness bug.

**A truncated tool call.** A response can stop at its output limit partway through a tool call,
with cut-off arguments. Detect it by checking the stop reason before running any tool. v1 does: a
reply that stopped at `max_tokens` ends the loop instead of being run.

**A broken resend.** What the harness resends is all the model knows of the task, so a bug there
can look like a weaker model. The only primary-sourced incident the research for this lesson
found is of this kind, and it is Anthropic's own report. Its postmortem of 2026-04-23 describes a
Claude Code change, live from 2026-03-26 to 2026-04-10, meant to clear old reasoning once from
sessions idle for over an hour, that cleared it on every turn instead. Users saw "forgetfulness,
repetition, and odd tool choices". The change had passed code review, tests and internal use, and
confirming the root cause took over a week. It also caused prompt-cache misses, so a sudden fall
in cache hits within a session may signal a changed resend; that is a reading of the sources, not
the postmortem's claim. No organisation's own postmortem of a runaway loop was found.

## In the frameworks

Each framework below runs the same loop under its own names and bounds it with its own limit. The
defaults differ widely and some have changed between versions, so check each entry's date.

```frameworks
keys: [loop.adk, loop.ai-sdk, loop.claude-agent-sdk, loop.langgraph, loop.openai-agents-sdk, loop.pydantic-ai]
```

## Check

Three questions. The first shows the run stopped after step 3 and asks what happens next.

```check
- id: after-tool-call
  kind: predict
  before: run-tool
  prompt: "The model has replied with a tool call asking to read tests/test_slugify.py. What happens next?"
  multiple: false
  options:
    - text: "The harness runs read_file and appends the file's contents to the window as a tool result"
      correct: true
      why: "A tool call is only a request. The harness runs it, appends the output as a tool result, and sends the window again on the next pass of the loop."
    - text: "The model opens the file and reads it"
      correct: false
      why: "The model cannot reach the files. It can only ask; it sees the file once the harness has put its contents in the window."
    - text: "The harness shows you the tool call as the answer"
      correct: false
      why: "A tool call is not an answer. v1 delivers a reply only when it has no tool call and its stop reason is end."
    - text: "The run ends, because the model did not answer"
      correct: false
      why: "A tool call is the one stop reason that keeps the loop going. The loop ends on any other reason, or at the turn limit."
- id: model-memory
  kind: choose
  prompt: "When the harness sends the second request, what does the model still have from the first?"
  multiple: false
  options:
    - text: "Nothing: the harness sends the whole window again, with the tool call and its result"
      correct: true
      why: "In this harness the model keeps nothing between calls. The second request is 169 tokens: the 119 of the first, plus 11 for the tool call and 39 for its result."
    - text: "The whole conversation, so the harness sends only the new tool result"
      correct: false
      why: "In this harness the second request carries everything, and is larger than the first by exactly the tool call and its result. Some APIs can hold a conversation on their servers; v1 does not use that."
    - text: "A summary of the first call, kept inside the model"
      correct: false
      why: "Nothing is kept inside the model between calls. Summarising old turns is something a harness can do to the window it sends, and v1 does not."
- id: loop-ends
  kind: choose
  prompt: "Which of these end the loop in v1? Choose every one that does."
  multiple: true
  options:
    - text: "The model replies with text and no tool call"
      correct: true
      why: "Its stop reason is end, not tool_call, so the loop breaks and the answer is delivered. A reply with text and a tool call, like the retry in the missing-file run, does not end it."
    - text: "The turn limit is reached"
      correct: true
      why: "The while condition ends the loop after 10 model calls by default, with stop reason max_turns and no answer."
    - text: "The provider reports a refusal"
      correct: true
      why: "refusal is a stop reason other than tool_call, so the loop breaks; run.end records it, and no answer is delivered."
    - text: "A tool raises an error"
      correct: false
      why: "execute_tool catches the error and returns it as a tool result. The loop goes on, and the model reads the error on its next turn, as in the missing-file run."
```

## Build step

v1 is `harness/stages/v01_loop/`: the loop in `agent.py`, and one tool, `read_file`, in
`tools.py`. Replies come from a fixture file, so nothing calls a model provider. From `harness/`,
run it as written, then with the fixture in which the model first asks for the wrong path:

```
uv run python -m stages.v01_loop "Why does test_slugify fail?"
uv run python -m stages.v01_loop --fixture fixtures/v01_missing_file.json "Why does test_slugify fail?"
```

Each prints the answer, then a one-line summary: `3 model calls, 2 tool calls, stopped: end`, and
`4 model calls, 3 tool calls, stopped: end`. Model calls are turns; tool calls count the tool
results appended, failed ones included; `stopped` is why the loop ended: `end`, `max_turns`, or
the provider's `max_tokens` or `refusal`. Add `--max-turns 2` to see the turn limit end a run with
no answer. To see what the loop adds to v0, compare the two files from `harness/`:

```
diff -u stages/v00_single_call/call.py stages/v01_loop/agent.py
```
