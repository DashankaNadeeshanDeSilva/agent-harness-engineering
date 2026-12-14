---
id: "02.2"
slug: from-one-call-to-a-loop
title: From one call to a loop
summary: One model call cannot use a tool's result. A loop can.
tier: core
minutes: 10
prerequisites: ["01.3"]
build: v1
terms:
  - {term: tool call, definition: A request from the model to run a tool.}
sources:
  - {title: Example source, org: Example Org, date: 2026-11-30, url: "https://example.com/source"}
---

## The problem

A single call stops after one reply.

## Watch it run

Step through the run.

```stage
renderers: [sequence, window]
metrics: [model_calls]
trace: harness/traces/v01_slugify.jsonl
steps:
  - {id: ask, name: You ask, role: problem, take: 2, caption: "You ask."}
```

## Under the hood

The loop lives in one function.

```code
{id: loop, file: harness/stages/v01_loop/agent.py, region: run-loop}
```

```python
print("this stays in the prose")
```

## Try it

Predict, then press the switch.

## In production

Loops that never stop cost money.

## In the frameworks

Three frameworks bound the loop.

```frameworks
keys: [loop.delta, loop.alpha, loop.bravo]
```

## Check

```check
- id: q1
  kind: choose
  prompt: What ends the loop?
  multiple: false
  options:
    - {text: A reply with no tool call, correct: true, why: The model asked for nothing more.}
    - {text: A tool result, correct: false, why: A tool result goes back to the model.}
- id: q2
  kind: predict
  before: run-tool
  prompt: What happens next?
  multiple: true
  options:
    - {text: The tool runs, correct: true, why: The harness runs it.}
    - {text: The result is sent back, correct: true, why: The model needs it.}
```

## Build step

Build the loop in harness stage v1.
