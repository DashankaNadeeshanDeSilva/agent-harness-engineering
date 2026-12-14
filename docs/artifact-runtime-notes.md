# Artifact runtime notes

What the claude.ai artifact runtime allows, as read from the probe page (Task 1 of
`docs/superpowers/plans/2026-12-13-first-lesson-end-to-end.md`), and what was confirmed on the
first published course (Task 20). The probe page was removed in Task 20; its source is in the git
history of `course/probe/`. The artifact is recorded in `course/publish.json`.

## Probe result

Read on 2026-12-14 in Chrome (desktop) at the artifact url, version `1797235442-f27a`, one
screenshot taken after a six-second wait:

```
script: ok
module: ok
fetch: ok
storage: ok
hash: ok
```

## What each line tested

| Line | Test | Result |
|---|---|---|
| `script` | `app.js` loaded as a classic `<script src>` from the artifact's own files | ok |
| `module` | `mod.js` loaded as `<script type="module">` from the artifact's own files | ok (information only) |
| `fetch` | `fetch('data/x.json')` by relative path returned `{"ok": true}` | ok |
| `storage` | guarded `localStorage` write, read and remove of the key `ahc-probe` | ok |
| `hash` | `location.hash = 'probe-s2'` fired `hashchange` | ok |

## Consequences for the build

- A classic script and relative `fetch` of the artifact's own JSON files both work, so the build
  can ship one classic `app.js` and load lesson bundles from `data/` on demand.
- `localStorage` worked in this read. The page must still work without it (Global Constraints),
  since other viewers or browsers may block it.
- After the hash change the tab's address bar showed the artifact url ending in `#probe-s2`, so a
  plain `#name` route reaches the top-level url on the artifact's own page.

## First course publish (Task 20)

Published on 2026-12-14 with `publish_files` in replace mode over version `1797235442-f27a`
(read mode `owner` before and after). New version `1797246098-87a9`, five files: `index.html`,
`app.js`, `styles.css`, `data/index.json`, `data/lessons/02-2.json`. The probe's `mod.js` and
`data/x.json` are gone. `list_files` after the publish gave the same sha256 for each file as the
strict build in `course/dist/`.

### How the page was checked

Read in Chrome (desktop) at the artifact url, in a tab 614px wide; the course frame is 614 by
683px. The frame is cross-origin to claude.ai, so neither `javascript_tool`, `find` nor
`read_page` can reach the course DOM, and the frame's own `localStorage` cannot be read or
cleared from the tab. Evidence came from three sources instead:

- **The top-level hash.** The stage writes `#<slug>-s<n>` on every step, and the artifact page
  copies it to its own url, so `location.hash` read in the top page gives the step.
- **Keyboard driving.** One click on the header's progress gauge (not focusable) sets the focus
  starting point; a fixed number of Tab presses then reaches a given control. Each sequence was
  first rehearsed on the same build served locally in a 614 by 683px iframe, with
  `document.activeElement` read after each key.
- **Three screenshots**, kept in the session scratchpad: the home view, the what-if switch, the
  checks.

### What was confirmed

| Expectation | How | Result |
|---|---|---|
| Home view with 130 lessons | screenshot 1 | "130 lessons in 6 parts", the map of six parts, gauge 0 / 64 |
| Lesson 02.2 opens | navigate to `#from-one-call-to-a-loop` | hash became `#from-one-call-to-a-loop-s1` |
| It steps | 3 × ArrowRight, then key `2` | hash `-s4`, then `-s2` |
| It plays | Space at step 4, no other input | hash `-s5` after about 16 s, `-s6` after about 26 s |
| Switches to "The file is missing" | Tab × 22 from the gauge at step 3, Enter | hash `-s3` to `-s1`; screenshot 2 shows the button pressed and "The stage now shows “The file is missing”, from step 1." |
| And back | key `3`, Shift+Tab, Enter | hash `-s3` to `-s1` (as rehearsed: "As written" pressed) |
| Checks complete to "Lesson done" | the rehearsed keys: first answer of checks 1 and 2, first three boxes of check 3 | screenshot 3: every answer marked Right, gauge 1 / 64. The "Lesson done" line itself is above the screenshot's view; locally the same keys showed it and all three `data-result="right"` |
| A reload keeps progress | key `7`, real reload of `#home` (navigation type `reload`), gauge click, Tab × 5, Enter | hash `#from-one-call-to-a-loop-s7`: the home view's "Continue … step 7" button exists only when `ahc-v1` was read back |

### Not confirmed

- That the passed mark and the check answers, not only the last step, were read back after the
  reload. They are in the same stored object, but no screenshot was left to show them.
- Console errors on the published page: console tracking started only after the page had loaded.
- Reduced motion, colour schemes and narrow widths on the published page (checked locally in
  earlier tasks).

### Progress left in the owner's browser

The check wrote `ahc-v1` (lesson 02.2 passed, three checks done, last step 7) to the frame's
storage in the owner's Chrome. It could not be cleared from the tab, because the frame is
cross-origin and the course has no reset control. To start fresh, open the artifact, choose the
course frame in DevTools (Console, context drop-down, or Application > Local Storage for the
`frame.claudeusercontent.com` origin) and remove the key `ahc-v1`.

## Strip Board publish (2026-12-14)

Version 1797275426-5aed, published from the strict build of `strip-board` in replace mode: five
files (`index.html`, `app.js`, `styles.css`, `data/index.json`, `data/lessons/02-2.json`), each
matching the local build by sha256 (checked with `list_files`). Read mode `owner`, title "Agent
harness course". Opened in the owner's Chrome at `#from-one-call-to-a-loop-s4`: the lesson page
loads in the host's dark theme, the section index, terms, the pinned board at step 4 (strips SYS
SYS USR CALL RSLT, 169 tokens est., LOOP lit), the ledger rows 1 to 5 with 4 and 5 marked "this
step", the controls and the step 4 caption all render. Not checked in the published frame: the
Tab-count key walk (counts not yet rehearsed on the new layout) and progress across a reload.
