# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: the owner, a working software engineer, studying the course first. Then other engineers
it is shared with. Both are strong software engineers who are new to LLMs, agents and agent
harnesses (confirmed 2026-12-14). They know servers, queues, packets, logs and tests; they do not
need hand-holding on code. They study on a laptop; the course must be usable at phone width.

## Product Purpose

A vendor-neutral course of 130 lessons (6 parts, 19 modules) on AI agents and agent harness
engineering, from what a model call is to running agent systems in production. Each lesson pairs
plain, thorough prose with an animated, steppable stage driven by real traces from a runnable
Python companion harness. Success: a learner can explain and build each part of a harness, and a
lesson counts as done only when its check is passed, not by pressing Next.

## Positioning

The stage shows what the companion code really did: every event on screen comes from a harness
trace compiled by `compileRun`, every number is computed, sourced or labelled as an example. The
references (Protocol Explorer, Designed to Scale) animate authored stories; this course animates
runs that its own code produces, and lets the learner switch to an authored alternative run
(what-if) and check their understanding.

## Operating Context

Delivered as a private multi-file claude.ai artifact, built from Markdown lesson files. Studied
step by step with keyboard or mouse: Next, Back, Play, step links (`#slug-sN`), a ledger and an
inspector beside the stage, a code view of the harness, checks at the end.

## Capabilities and Constraints

- Plain JavaScript modules, inline SVG, CSS custom properties. No framework, no runtime library
  (a change needs the owner's approval).
- Artifact rules: own files by relative path only, no requests to other hosts, fonts from Google
  Fonts, `localStorage` may throw, no `alert`/`confirm`/`prompt`/`window.open`/downloads.
- Size budget: `index.html` + `app.js` + `styles.css` under 200,000 bytes (176,460 today); each
  lesson bundle under 60,000.
- Renderer contract: `apply(prev, snap, {animate, speed, reduced})`, state first, motion second;
  any step reached by any path shows exactly that step's state.
- Six colour roles with one meaning everywhere: user, model, tool call, tool result, system,
  error. State is never carried by colour alone.
- Terminology: tool call, tool result, instruction file, sub-agent, context window, harness.

## Brand Commitments

- Name: "Agent harness course" (fixed, confirmed 2026-12-14).
- Fonts: Barlow Condensed (display), Instrument Sans (text), Red Hat Mono (code and wire formats)
  (fixed, confirmed 2026-12-14).
- Vendor-neutral: no vendor's product is the default example.
- Nothing copied from protocol-explorer-alpha.vercel.app or designedtoscale.app: no text,
  artwork or layout. Patterns may be borrowed.
- Everything else visual is open for the redesign (confirmed 2026-12-14).

## Evidence on Hand

- Lesson 02.2 "From one call to a loop": written, fact-checked, compiled to
  `course/dist/data/lessons/02-2.json` (9 steps, plus the "file is missing" run).
- Real harness traces under `harness/` (scripted provider replaying fixtures; the model's
  replies in 02.2 are hand-written, the harness steps are real output).
- The syllabus of 130 lessons in `docs/syllabus.md`.
- No testimonials, learner numbers or measurements exist; none may be invented.

## Product Principles

1. Show the real run: animation never invents an event or a number.
2. Make the learner act: steps, what-ifs, labs and checks, not passive viewing.
3. One stage grammar learned once, reused across 130 lessons.
4. Plain files: small, inspectable, no dependencies.
5. Honest about what is simplified, estimated or hand-written.

## Accessibility & Inclusion

Full keyboard use, visible focus, captions announced through a live region, the ledger as the
text equivalent of every animation, `prefers-reduced-motion` honoured (state changes with no
travel), colour never the only carrier of state. Light and dark themes get equal care and follow
the system setting (confirmed 2026-12-14).
