---
name: publish-course
description: Use when publishing or republishing the built course from course/dist/ to its claude.ai artifact, when checking which version of the course is live, or when anything asks to share, rename or create a course artifact.
---

# Publish the course

Rests on: plan Task 1 Steps 6 and 7 and Task 20 Steps 3 to 5 in
`docs/superpowers/plans/2026-12-13-first-lesson-end-to-end.md`; the "Browser checks and
publishing" section of `docs/KICKOFF.md`; spec section 10.4 (artifact constraints).
Task 1 creates the artifact and writes `course/publish.json`; Task 20 makes the first course
publish. Until Task 1 is merged there is nothing to publish to.

## The one artifact

Publishing is approved for exactly one artifact: private, titled "Agent harness course", whose
slug is in `course/publish.json` (`{"slug": "<uuid>", "url": "https://claude.ai/artifact/…",
"title": "Agent harness course"}`, written by Task 1).

- **Never share it** or change who can see it. These tools cannot change sharing anyway; if
  asked, say so and leave it to the owner.
- **Never publish anything else**, and never create a new artifact. If `course/publish.json` is
  missing or has no slug, stop and ask.
- **Never publish a draft.** Only a strict build, which fails on any lesson with `draft: true`,
  may be published.
- **Never delete it**, and never pass a title: the title stays "Agent harness course".

## Steps

1. **Test and build strictly**, from the repository root:
   `make test`, then `cd course/build && uv run python -m coursebuild build --root ../.. --strict`.
   Both exit 0, and the size table shows every file within budget (lesson bundles under 60,000
   bytes, `data/index.json` under 100,000, `index.html` + `app.js` + `styles.css` under 200,000).
   Any failure: stop, do not publish.
2. **Read the publishing rules:** `mcp__claude-artifacts__guide` with topic `pages`, once per
   session before the first publish.
3. **Read the live version:** `mcp__claude-artifacts__get_artifact` with the slug. Confirm the
   title is "Agent harness course" and the read mode is `owner`. If the read mode is anything else,
   stop and ask: someone shared it, and publishing over a shared page is the owner's call.
4. **List its files:** `mcp__claude-artifacts__list_files` with the slug, as `publish_files`
   requires before it changes an existing artifact.
5. **Publish:** `mcp__claude-artifacts__publish_files` with `slug`, `base_version` (the version from
   step 3), `mode: "replace"`, and one entry per file in `course/dist/`: `as` is the file's path
   relative to `course/dist/` (`index.html`, `app.js`, `styles.css`, `data/index.json`,
   `data/lessons/02-2.json`, …) and `path` is its absolute path. Replace mode removes files the
   build no longer makes, such as the probe's. On a version conflict, go back to step 3.
6. **Check the published page** with the `verify-in-browser` skill, at the url in
   `course/publish.json`, in your own tab. Expected (Task 20 Step 5): the home view with 130
   lessons; lesson 02.2 opens, steps, plays, switches variant and completes its checks; a reload
   keeps progress when storage was `ok` in `docs/artifact-runtime-notes.md`. At most three screenshots.
7. **Record it:** write the new version id into `course/publish.json` (Task 20 Step 4), and what
   was confirmed in the browser into `docs/artifact-runtime-notes.md`, then commit.

## The probe (Task 1 only)

Task 1 creates the artifact by publishing the probe page with `publish_files` and no slug (title
"Agent harness course", icon "book", files `index.html`, `app.js`, `mod.js`, `data/x.json`), then
writes the returned slug and url to `course/publish.json`. That is the only time an artifact is
created. Its `script` and `fetch` lines must be ok; if either is not, stop and report.

## Common mistakes

- Publishing from a non-strict build, which can carry a draft lesson.
- Publishing with `publish_version`, which sends one HTML document, not the built files.
- Using an old `base_version` from memory instead of reading it in step 3.
- Calling the publish done without opening the published page.
- Passing `shared_live` to make a conflict go away: it only states the current sharing.
