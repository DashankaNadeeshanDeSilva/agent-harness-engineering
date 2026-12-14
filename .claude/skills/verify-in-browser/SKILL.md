---
name: verify-in-browser
description: Use when a task has a browser check of the built course in course/dist/, when confirming in Chrome that a change to the shell, stage, renderers, panels or lesson page works, or when a worker reported its browser check as not done.
---

# Verify in the browser

Rests on: plan "How tasks are run", Shared Contracts "DOM hooks for browser checks", Review Focus,
and the browser steps of Tasks 13 to 20 in
`docs/superpowers/plans/2026-12-13-first-lesson-end-to-end.md`; spec sections 8.6 (motion) and
10.6 (accessibility).

## Rules

- **Your own port:** 8700 plus your task number (Task 14 uses 8714). `make serve` (port 8765) is
  for a person working alone, never for a worker.
- **Your own tab:** open a new tab, touch no other tab, close yours when done.
- **DOM queries are the evidence,** screenshots are not. Take at most the number of screenshots
  the task names (one or two when it names none).
- **Never trigger a dialog.** The course must not call `alert`, `confirm` or `prompt`.
- **No browser tools:** report the check as "not done: no browser tools". Do not claim it.

## Steps

1. **Build** from your own worktree: `make build`. It must exit 0.
2. **Serve** in the background, and note the process so you can stop it:
   `python3 -m http.server <8700 + task number> -d course/dist`
3. **Open a tab.** Invoke the `claude-in-chrome` skill, load its tools in one ToolSearch call, call
   `tabs_context_mcp`, then `tabs_create_mcp`, and navigate to `http://localhost:<port>/#<route>`.
4. **Check each expected item** of your task with `javascript_tool`, one query per item, and keep
   the query and its result for the report.
5. **Run the general checks** below that apply to what your task built.
6. **Clean up:** close your tab with `tabs_close_mcp` and stop the server you started.

## DOM hooks (Shared Contracts)

| Hook | Values |
|---|---|
| `#app[data-view]` | `home` or `lesson` |
| `[data-stage][data-step]` | 1-based step |
| `[data-seq-row="e3"][data-state]` | `past`, `now`, `future` |
| `[data-win-block="e4"]`, `[data-win-gauge]` | gauge `ok`, `warn`, `hot` |
| `[data-ledger-row="e3"]` | one per ledger row |
| `[data-metric="window_tokens"][data-changed]` | present on chips that changed this step |
| `[data-code-line="5"][data-hot]` | lines the step exercises |
| `[data-check="who-runs"][data-result]` | `right` or `wrong` |
| `window.__ahc` | `{store, stage}` for console checks |

## General checks

- **Rapid input** (Review Focus 1, Task 14 Step 7). Run, then read the DOM without waiting:

  ```js
  for (let i = 0; i < 40; i++) __ahc.stage.goto(1 + (i * 7) % 9, {animate: true});
  __ahc.stage.goto(6, {animate: true});
  ```

  Expected: `data-step="6"`, and the rows marked `now`, and every renderer's state (window blocks,
  ledger rows), are exactly those of step 6. Repeat by holding `ArrowRight`.
- **Bad links** (Review Focus 3): an unknown slug, a step past the end and an unwritten lesson
  each give the home view or a clamped step, never a blank page.
- **Load failure** (Review Focus 5, Task 13 Step 5): move a lesson bundle in `course/dist/` aside,
  reload, confirm the message, the Retry button and a working sidebar, then put the file back.
- **Reduced motion:** stepping with `prefers-reduced-motion: reduce` changes state with no moving
  element. Claude in Chrome cannot emulate this media feature; the chrome-devtools tools can
  (`new_page`, then `emulate` with `prefersReducedMotion: "reduce"`, then `close_page`). Their
  browser profile can be left locked by another session's browser: then report reduced motion as
  not verified, with that reason.
- **Widths 1280px and 400px:** `resize_window` may stop short of 400px (the window has a minimum
  width). Read `innerWidth` after resizing; if it is not 400, measure another way and say which:
  the chrome-devtools `emulate` with `viewport: "400x800x1"`, or the build loaded in a
  same-origin `<iframe>` 400px wide. At 400px, `document.documentElement.scrollWidth <= innerWidth`
  must be true. Never report 400px from a wider window.
- **Light and dark:** set `document.documentElement.dataset.theme` to `"light"` and to `"dark"`,
  and check each view still reads. The chrome-devtools `emulate` with `colorScheme` covers the
  media query path.
- **Keys:** the stage leaves a key alone when the focused element carries `data-own-keys` (the
  code view's and the ledger's scrollers), so arrows scroll there; a button inside them still
  steps the stage. Check both when you change key handling.
- **Console errors:** `read_console_messages` with `onlyErrors: true` and a pattern; expect none.

## The published artifact

The course runs in a frame on another origin, so `javascript_tool`, `find` and `read_page` see
only claude.ai's page around it, and the frame's storage cannot be cleared from the tab. Read
the step from the top page's `location.hash` (the stage's route is copied there). To press a
control, click the header's progress gauge, then use a Tab count rehearsed on the local build in
a same-origin iframe of the frame's size. `docs/artifact-runtime-notes.md` records the counts.

## Report

For each expected item: the query, the result, and pass or fail. Then the general checks you ran,
and every check not done with its reason (no browser tools, no emulation, not built yet).

## Common mistakes

- Reusing a tab or port from another task, or leaving the server running.
- Taking a screenshot to prove a state a DOM query could prove.
- Checking `course/dist/` from another worktree, or a stale build.
- Waiting after the rapid-input loop before reading the DOM: that hides the bug it looks for.
