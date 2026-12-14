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
    caption: "The run starts with the system prompt and tool definitions in the window, and your question is added after them."
  - id: send
    name: The harness sends the window
    role: technique
    take: 1
    caption: "The harness sends the whole window to the model: system prompt, tool definitions and your message."
  - id: tool-call
    name: The model asks for a tool
    role: technique
    take: 1
    caption: "The model does not answer yet; it replies with a tool call asking to read tests/test_slugify.py."
  - id: run-tool
    name: The harness runs the tool
    role: technique
    take: 2
    caption: "The harness, not the model, runs read_file and adds the file's contents to the window as a tool result."
  - id: send-again
    name: It sends again
    role: insight
    take: 1
    caption: "The harness sends the window again, now holding the tool call and its result, because the model sees only what is in the window it is sent."
  - id: second-tool
    name: A second tool call
    role: technique
    take: 3
    caption: "The model asks to read slug/utils.py, and the harness runs that tool call and appends its result."
  - id: send-third
    name: A third request
    role: trade-off
    take: 1
    caption: "The third request carries everything so far, so in this run each request is larger than the one before."
  - id: answer
    name: The model answers
    role: solution
    take: 1
    caption: "This time the model replies with no tool call, and in this harness that ends the loop."
  - id: deliver
    name: The answer is delivered
    role: insight
    take: 2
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
        caption: "The run starts with the system prompt and tool definitions in the window, and your question is added after them."
      - id: send
        name: The harness sends the window
        role: technique
        take: 1
        caption: "The harness sends the whole window to the model."
      - id: tool-call
        name: The model asks for a tool
        role: technique
        take: 1
        caption: "The model asks to read test/test_slugify.py, a path that does not exist in the workspace."
      - id: run-tool
        name: The tool fails
        role: problem
        take: 2
        caption: "The tool call fails, and the harness returns the error as a tool result instead of stopping the run."
      - id: send-error
        name: The error goes back
        role: insight
        take: 1
        caption: "The error sits in the window like any other tool result, and the harness sends it to the model."
      - id: retry
        name: The model tries again
        role: solution
        take: 3
        caption: "The model reads the error, says the tests may be under tests/, and the harness runs the new tool call."
      - id: second-tool
        name: A second file
        role: technique
        take: 4
        caption: "On the next request the model asks for slug/utils.py, and the harness runs that tool call too."
      - id: answer
        name: The model answers
        role: solution
        take: 2
        caption: "The harness sends the window once more, and the model replies with no tool call, so this harness stops the loop."
      - id: deliver
        name: The answer is delivered
        role: insight
        take: 2
        caption: "The harness hands the model's answer to you and records why the run ended."
```

## Under the hood

Draft. Written in Task 19.

## Try it

Draft. Written in Task 19.

## In production

Draft. Written in Task 19.

## In the frameworks

Draft. Written in Task 19.

## Check

Draft. Written in Task 19.

## Build step

Draft. Written in Task 19.
