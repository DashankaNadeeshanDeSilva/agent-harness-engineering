---
name: verify-in-browser
description: Use when a task has a browser check of the built course in course/dist/, when confirming in Chrome that a change to the shell, board, stage, ledger, checks or lesson page works, or when a worker reported its browser check as not done.
---

# Verify in the browser

Rests on: "How tasks are run", Shared Contracts "DOM hooks (for browser checks)", Review Focus,
and the browser steps of Tasks 5, 8, 11 and 17 in `docs/superpowers/plans/2026-12-14-strip-board.md`.

## Rules

- **Your own port:** 8800 plus your task number (Task 11 uses 8811). `make serve` (port 8765) is
  for a person working alone, never for a worker.
- **Your own tab** with claude-in-chrome: open a new tab, touch no other tab, close yours when done.
  Workers never call `resize_window` and never use the chrome-devtools tools (that profile is the
  coordinator's).
- **Fresh build only.** After every rebuild, hard-reload the tab (ignore cache), then confirm
  something only the new build has (a hook, a text or a class you just added) before trusting any
  check. A cached `app.js` from the previous build passes or fails checks for the wrong reason.
- **DOM queries are the evidence,** screenshots are not. Take at most the number the task names.
- **Never trigger a dialog.** The course must not call `alert`, `confirm` or `prompt`.
- **No browser tools:** report the check as "not done: no browser tools". Do not claim it.

## Steps

1. `make build` from your own worktree; it must exit 0.
2. Serve in the background and note the process: `python3 -m http.server <8800 + task> -d course/dist`
3. Invoke the `claude-in-chrome` skill, load its tools in one ToolSearch call, `tabs_context_mcp`,
   `tabs_create_mcp`, navigate to `http://localhost:<port>/#<route>`, and confirm the new build.
4. Check each expected item with `javascript_tool`, one query per item; keep query and result.
5. Run the general checks below that apply to what your task changed.
6. Close your tab with `tabs_close_mcp` and stop the server you started.

## DOM hooks

The full list is Shared Contracts "DOM hooks" in the plan; the ones most checks read:
`#app[data-view]` (`home`, `lesson`); `[data-stage][data-step]` and `[data-stage][data-keys]`
(`on`, `off`); `[data-board]`; `[data-station][data-lit]`; `[data-strip][data-kind]`;
`[data-rack-more]`; `[data-slot]` (`empty`, `reading`); `[data-lamp]` (`loop`, `stop`);
`[data-metric][data-changed]` with the value in `[data-metric-value]`; `[data-step-chip][aria-current]`;
`[data-ctl]`; `[data-ledger-row]`; `[data-code-line][data-hot]`; `[data-check][data-result]`;
`[data-whatif] [data-variant]` (`""` is the run as written); `window.__ahc` (`{store, stage}`).
Gone, never query them: `[data-seq-row]`, `[data-win-block]`, `[data-win-gauge]`,
`[data-inspector]`, step dots, the sidebar and the header's progress gauge.

## General checks

- **Rapid input and the snapshot walk** (Review Focus 1 and 9; plan Task 8 Step 6), at 1280 px.
  Run `for (let i = 0; i < 40; i++) __ahc.stage.goto(1 + (i * 7) % 9, {animate: true});
  __ahc.stage.goto(4, {animate: true});` and read the DOM at once, without waiting: exactly the
  step 4 state. Then run the walk in plan Task 8 Step 6 for both runs and expect `[]`.
- **The key rule** (Review Focus 6, Task 5), with real key presses (`computer` key actions, not
  synthetic events): scroll to "In the frameworks", click blank page, press Space: `scrollY`
  grows, `data-step` unchanged, not playing. Scroll the stage into view (`data-keys="on"`):
  Right Right gives step 3; Space plays and `scrollY` does not change. Focus a `data-own-keys`
  scroller (code listing, ledger): Right does not step. Space on a focused button presses only it.
- **400 x 800** (Review Focus 7). Load the build in a same-origin `<iframe>` 400 px wide and
  800 px tall on a page of your own server, and run this in the frame's window; expect `[]`:

  ```js
  const fails = [];
  for (const v of ['', 'missing-file']) {
    document.querySelector(`[data-whatif] [data-variant="${v}"]`).click();
    for (let s = 1; s <= __ahc.stage.run.steps.length; s++) {
      __ahc.stage.goto(s);
      const board = document.querySelector('[data-board]');
      board.scrollIntoView({block: 'start'});
      const r = [...board.querySelectorAll('[data-station], [data-lamp]')].map(e => e.getBoundingClientRect());
      const top = Math.min(...r.map(x => x.top)), bottom = Math.max(...r.map(x => x.bottom));
      if (bottom - top > 560 || top < 0 || bottom > innerHeight) fails.push([v, s, Math.round(bottom - top)]);
      if (board.querySelectorAll('[data-strip]').length > 8) fails.push([v, s, 'strips']);
      if (document.documentElement.scrollWidth > innerWidth) fails.push([v, s, 'overflow']);
    }
  }
  fails
  ```

  Never report 400 px from a wider window. The coordinator runs the same script under DevTools
  `emulate` with viewport `400x800x1`.
- **Light and dark.** The page follows the host's scheme; there is no theme switch. Where
  DevTools is available (the coordinator), use `emulate` with `colorScheme` `light` and `dark`.
  In claude-in-chrome, set `document.documentElement.dataset.theme` to `"light"` and `"dark"`
  (the host's attribute) and check each view reads; say which way you used.
- **Reduced motion.** With `prefers-reduced-motion: reduce`, stepping changes state with no
  travel: `document.getAnimations().length` is 0 after stepping. Claude in Chrome cannot emulate
  it; DevTools `emulate` can. A worker reports it as not verified, with that reason.
- **Bad links** (Review Focus 3): `#nope`, `#from-one-call-to-a-loop-s99` and
  `#tokens-and-the-context-window` (an unwritten lesson) give the home view or a clamped step, never a blank page.
- **Load failure** (Review Focus 5): move a lesson bundle in `course/dist/` aside, reload,
  confirm the message, the Retry button and a working Lessons drawer, then put the file back.
- **Glyphs:** no `→` or `≈` on screen; key names are words in `<kbd>`.
- **Requests and console:** only localhost and the two Google Fonts hosts
  (`read_network_requests`); `read_console_messages` with `onlyErrors: true`: none.

## The published artifact

The course runs in a frame on another origin, so `javascript_tool`, `find` and `read_page` see
only claude.ai's page around it, and the frame's storage cannot be cleared from the tab. Read the
step from the top page's `location.hash` (the stage's route is copied there). To press a control,
click a non-focusable spot in the course to set where focus starts, then use a Tab count rehearsed
on the local build in a same-origin iframe of the frame's size. The counts in
`docs/artifact-runtime-notes.md` were rehearsed on the first plan's layout: rehearse them again.

## Report

For each expected item: the query, the result, and pass or fail. Then the general checks you ran,
how you confirmed the build was fresh, and every check not done with its reason.

## Common mistakes

- Trusting a check before a hard reload and a new-build hook: a stale `app.js` fooled a check.
- Reusing a tab or port from another task, or leaving the server running.
- Taking a screenshot to prove a state a DOM query could prove.
- Waiting after the rapid-input loop before reading the DOM: that hides the bug it looks for.
- Synthetic `KeyboardEvent`s for the key rule: they do not scroll the page, so the check proves nothing.
