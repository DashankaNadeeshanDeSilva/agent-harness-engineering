---
id: "02.2"
slug: from-one-call-to-a-loop
title: "From one call to a loop"
summary: "A harness turns one model call into an agent by looping: send the window, run the tool calls, append the results, and send again until the model answers."
tier: core
minutes: 10
prerequisites: ["01.3"]
build: v1
draft: true
terms: []
sources: []
---

## The problem

Draft. Written in Task 19.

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
    caption: "The run starts with the system prompt and tool definitions in the window, and your question is added after them."
  - id: send
    name: The harness sends the window
    role: technique
    take: 1
    code:
      loop: {from: "while turns < max_turns:", to: "messages=messages, tools=specs)"}
    caption: "The harness sends the whole window to the model: system prompt, tool definitions and your message."
  - id: tool-call
    name: The model asks for a tool
    role: technique
    take: 1
    code:
      loop: {from: 'trace.emit("model.response"', to: 'if reply.stop != "tool_call":'}
    caption: "The model does not answer yet; it replies with a tool call asking to read tests/test_slugify.py."
  - id: run-tool
    name: The harness runs the tool
    role: technique
    take: 2
    code:
      loop: {from: "for call in reply.tool_calls:", to: "tokens=message_tokens(result))"}
      tool: [{from: "tool = tools.get(", to: "if tool is None:"}, {from: "try:", to: "output = tool.fn("}, {match: 'return Message("tool", output'}]
    caption: "The harness, not the model, runs read_file and adds the file's contents to the window as a tool result."
  - id: send-again
    name: It sends again
    role: insight
    take: 1
    code:
      loop: {from: "while turns < max_turns:", to: "messages=messages, tools=specs)"}
    caption: "The harness sends the window again, now holding the tool call and its result, because the model sees only what is in the window it is sent."
  - id: second-tool
    name: A second tool call
    role: technique
    take: 3
    code:
      loop: [{from: 'trace.emit("model.response"', to: 'if reply.stop != "tool_call":'}, {from: "for call in reply.tool_calls:", to: "tokens=message_tokens(result))"}]
      tool: [{from: "tool = tools.get(", to: "if tool is None:"}, {from: "try:", to: "output = tool.fn("}, {match: 'return Message("tool", output'}]
    caption: "The model asks to read slug/utils.py, and the harness runs that tool call and appends its result."
  - id: send-third
    name: A third request
    role: trade-off
    take: 1
    code:
      loop: {from: "while turns < max_turns:", to: "messages=messages, tools=specs)"}
    caption: "The third request carries everything so far, so in this run each request is larger than the one before."
  - id: answer
    name: The model answers
    role: solution
    take: 1
    code:
      loop: {from: 'trace.emit("model.response"', to: "break"}
    caption: "This time the model replies with no tool call, and in this harness that ends the loop."
  - id: deliver
    name: The answer is delivered
    role: insight
    take: 2
    code:
      loop: {from: "text = reply.text if", to: 'trace.emit("run.end"'}
    caption: "The harness hands the model's answer to you and records why the run ended."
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
        caption: "The run starts with the system prompt and tool definitions in the window, and your question is added after them."
      - id: send
        name: The harness sends the window
        role: technique
        take: 1
        code:
          loop: {from: "while turns < max_turns:", to: "messages=messages, tools=specs)"}
        caption: "The harness sends the whole window to the model."
      - id: tool-call
        name: The model asks for a tool
        role: technique
        take: 1
        code:
          loop: {from: 'trace.emit("model.response"', to: 'if reply.stop != "tool_call":'}
        caption: "The model asks to read test/test_slugify.py, a path that does not exist in the workspace."
      - id: run-tool
        name: The tool fails
        role: problem
        take: 2
        code:
          loop: {from: "for call in reply.tool_calls:", to: "tokens=message_tokens(result))"}
          tool: [{from: "tool = tools.get(", to: "if tool is None:"}, {from: "try:", to: 'return Message("tool", str(error)'}]
        caption: "The tool call fails, and the harness returns the error as a tool result instead of stopping the run."
      - id: send-error
        name: The error goes back
        role: insight
        take: 1
        code:
          loop: {from: "while turns < max_turns:", to: "messages=messages, tools=specs)"}
        caption: "The error sits in the window like any other tool result, and the harness sends it to the model."
      - id: retry
        name: The model tries again
        role: solution
        take: 3
        code:
          loop: [{from: 'trace.emit("model.response"', to: 'if reply.stop != "tool_call":'}, {from: "for call in reply.tool_calls:", to: "tokens=message_tokens(result))"}]
          tool: [{from: "tool = tools.get(", to: "if tool is None:"}, {from: "try:", to: "output = tool.fn("}, {match: 'return Message("tool", output'}]
        caption: "The model reads the error, says the tests may be under tests/, and the harness runs the new tool call."
      - id: second-tool
        name: A second file
        role: technique
        take: 4
        code:
          loop: [{from: "while turns < max_turns:", to: 'if reply.stop != "tool_call":'}, {from: "for call in reply.tool_calls:", to: "tokens=message_tokens(result))"}]
          tool: [{from: "tool = tools.get(", to: "if tool is None:"}, {from: "try:", to: "output = tool.fn("}, {match: 'return Message("tool", output'}]
        caption: "On the next request the model asks for slug/utils.py, and the harness runs that tool call too."
      - id: answer
        name: The model answers
        role: solution
        take: 2
        code:
          loop: {from: "while turns < max_turns:", to: "break"}
        caption: "The harness sends the window once more, and the model replies with no tool call, so this harness stops the loop."
      - id: deliver
        name: The answer is delivered
        role: insight
        take: 2
        code:
          loop: {from: "text = reply.text if", to: 'trace.emit("run.end"'}
        caption: "The harness hands the model's answer to you and records why the run ended."
```

## Under the hood

Draft. Written in Task 19.

```code
{id: loop, file: harness/stages/v01_loop/agent.py, region: run-loop}
```

```code
{id: tool, file: harness/stages/v01_loop/agent.py, region: execute-tool}
```

## Try it

Draft. Written in Task 19.

## In production

Draft. Written in Task 19.

## In the frameworks

Draft. Written in Task 19.

## Check

Draft. Written in Task 19.

```check
- id: who-runs
  kind: choose
  prompt: "Placeholder: in this run, who runs read_file?"
  multiple: false
  options:
    - text: The model
      correct: false
      why: "The model only replies with a tool call that names read_file and its arguments; it runs nothing."
    - text: The harness
      correct: true
      why: "The harness reads the tool call, runs read_file and adds the output to the window as a tool result."
    - text: The user
      correct: false
      why: "The user asked the question at the start; the harness runs the tool without asking again in this run."
- id: next-step
  kind: predict
  before: run-tool
  prompt: "Placeholder: the model has replied with a tool call. What happens next?"
  multiple: false
  options:
    - text: The harness runs the tool and adds its result to the window
      correct: true
      why: "A tool call is a request; the harness runs read_file and appends the file's contents as a tool result."
    - text: The harness shows the tool call to the user as the answer
      correct: false
      why: "A tool call is not an answer; the harness delivers only a reply that has no tool calls."
    - text: The model reads the file itself
      correct: false
      why: "The model cannot reach the file; it sees only the window the harness sends it."
```

## Build step

Draft. Written in Task 19.
