---
id: "02.1"
slug: model-harness-framework-runtime
title: Model, harness, framework and runtime
summary: Four layers, each with its own job.
tier: core
minutes: 8
prerequisites: []
build: null
terms: []
sources:
  - {title: Example source, org: Example Org, date: 2026-11-30, url: "https://example.com/source"}
---

## The problem

Words get mixed up.

## Watch it run

Step through it.

```stage
renderers: [graph]
metrics: []
steps:
  - {id: layers, name: Four layers, role: insight, events: [], caption: "Four layers."}
```

## Under the hood

Four layers.

## Try it

Switch a layer.

## In production

Blame lands on the wrong layer.

## In the frameworks

Three frameworks.

```frameworks
keys: [loop.alpha, loop.bravo, loop.delta]
```

## Check

```check
- id: q1
  kind: choose
  prompt: Which layer runs the loop?
  multiple: false
  options:
    - {text: The harness, correct: true, why: It calls the model and runs tools.}
    - {text: The model, correct: false, why: The model only replies.}
```
