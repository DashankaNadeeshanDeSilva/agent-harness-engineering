# Artifact runtime notes

What the claude.ai artifact runtime allows, as read from the probe page (Task 1 of
`docs/superpowers/plans/2026-12-13-first-lesson-end-to-end.md`). The probe source is in
`course/probe/`; the artifact it was published to is recorded in `course/publish.json`.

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
